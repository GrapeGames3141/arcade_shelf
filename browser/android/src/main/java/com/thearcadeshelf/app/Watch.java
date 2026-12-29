package com.thearcadeshelf.app;

import android.annotation.SuppressLint;
import android.app.AlarmManager;
import android.app.KeyguardManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStatsManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.util.Log;

import org.json.JSONObject;

import java.util.LinkedHashSet;
import java.util.Set;

/**
 * Looks after the children while another app is in front (browser/README.md, "Other apps"). It looks twice a second at what
 * Android says about the screens that opened and closed. As soon as one is there that parents have not allowed, the shelf comes
 * back. It also counts the time in the other apps, and keeps the volume where parents want it.
 *
 * Under the full lock Android itself keeps everything else out, and only the time and the volume are left to do.
 */
public final class Watch extends Service {
    /** What the shelf is opened with when it comes back over another app. */
    static final String BACK = "back";
    /** The list of open apps, as Android shows it if this app is the home screen. */
    private static final String LIST = "RecentsActivity";
    private static final boolean HINT = Build.VERSION.SDK_INT >= 31 && Build.VERSION.SDK_INT <= 33;
    private static final int EVERY = 400, LOCKED = 1000, ASLEEP = 3000, TICK = 15_000, NOTE = 1;
    private static volatile Watch running;

    private final Handler ui = new Handler(Looper.getMainLooper());
    private final Runnable look = this::look;
    /** Every screen that is in front, as "app/screen". There are two of them if the display is split. */
    private final Set<String> up = new LinkedHashSet<>();
    private HandlerThread thread;
    private Handler hand;
    private PowerManager power;
    private KeyguardManager lock;
    private Sound sound;
    private long stamp, alarmed, checked;             // the time of the last event, of the alarm below, and of the look at the permission
    private int same;                                 // so many events with exactly that time are done
    private boolean seen;                             // Apps.seen
    private String app = "";                          // the app whose time is counted
    private long beat, spent;                         // up to when, and how much of it nobody has heard yet
    private String opened = "";                       // the app that the shelf has opened last
    private long since, left = -1, used;              // when, how much time the children had for it (-1: no limit), and how much of that is gone
    private long begun;                               // the same moment as Android writes it next to what has opened
    private boolean own, anew;                        // since then a screen of that app itself has been in front, and it has been started from its first screen
    private long led;                                 // when the shelf was called the last time
    private int tries;                                // so often, without that it came
    private boolean due;                              // the shelf wants to be in front, because the time is up, and is not there yet
    private boolean two;                              // two apps share the display
    private long pair;                                // since when
    private long wish, alone;                         // the children have tapped an app, and Android has opened it together with another one: when. And since when the shelf is in front again. Then it opens that app once more
    private boolean twice;                            // it has done so
    private long list, quiet;                         // since when the list of open apps is there, and since when Android names nothing that is in front
    /** Android 12 and 13 do not name the list of open apps. But they tell everybody that somebody has asked for it. */
    private final BroadcastReceiver asked = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) {
            if ("recentapps".equals(i.getStringExtra("reason"))) hand.post(() -> { if (list == 0 && !Main.front()) list = SystemClock.elapsedRealtime(); });
        }
    };

    static boolean on() { return running != null; }

    /** Only while the shelf is in front: from the background, Android starts nothing like this. */
    static void start(Context c) {
        if (running == null) try { c.startService(new Intent(c, Watch.class).setAction(BACK)); } catch (RuntimeException ignored) { /* the next time, then */ }
    }

    /** Nothing leads the children back any more: kid mode is over, or a parent uses the device. */
    static void stop(Context c) {
        Watch w = running;
        running = null;
        if (w != null) w.ui.post(() -> w.sound.listen(false));
        c.stopService(new Intent(c, Watch.class));
        alarm(c, false);
    }

    /** The shelf is in front and looks after the volume itself, or it is not. An app can jump in front again right after that, and then its time starts anew. */
    static void front(boolean on) {
        Watch w = running;
        if (w == null) return;
        w.sound.listen(!on);
        if (on) w.hand.post(() -> { w.count(""); w.there(); });
    }
    private void there() { due = two = false; pair = list = quiet = 0; }
    static void loud(JSONObject kid) { Watch w = running; if (w != null) w.sound.rule(kid); }

    /** The shelf opens this app now. */
    static void opening(String app, long left) {
        Watch w = running;
        long now = System.currentTimeMillis();
        if (w == null) return;
        w.hand.post(() -> {
            w.count("");
            w.opened = app;
            w.left = left;
            w.used = 0;
            w.own = w.anew = w.twice = false;
            w.wish = 0;
            w.begun = now;
            w.since = SystemClock.elapsedRealtime();
            w.there();
        });
    }

    /** The shelf wants to be in front, because the time is up. */
    static void back() { Watch w = running; if (w != null) w.hand.post(() -> { if (!Main.front()) { w.due = true; w.lead(""); } }); }

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public void onCreate() {
        super.onCreate();
        power = getSystemService(PowerManager.class);
        lock = getSystemService(KeyguardManager.class);
        sound = new Sound(this, () -> { });
        JSONObject lib = Store.state(this);
        sound.rule(lib == null ? null : lib.optJSONObject("kid"));
        thread = new HandlerThread("other apps");
        thread.start();
        hand = new Handler(thread.getLooper());
        if (HINT) listen();
    }

    @SuppressLint("UnspecifiedRegisterReceiverFlag") private void listen() {
        IntentFilter f = new IntentFilter(Intent.ACTION_CLOSE_SYSTEM_DIALOGS);
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(asked, f, Context.RECEIVER_NOT_EXPORTED); else registerReceiver(asked, f);
    }

    @Override public int onStartCommand(Intent i, int flags, int id) {
        // Without an intent it was Android that has started this again, after the app had ended. Then nobody knows what is in front.
        boolean again = i == null;
        if (!Guard.kid(this) || Guard.broken(this)) { stopSelf(); return START_NOT_STICKY; }
        try {
            if (Build.VERSION.SDK_INT >= 34) startForeground(NOTE, note(), ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE); else startForeground(NOTE, note());
        } catch (RuntimeException e) {                // not any more: the shelf is not in front, and will start this again as soon as it is
            if (again) shelf(this, "");
            stopSelf();
            return START_NOT_STICKY;
        }
        if (again && !Main.front()) shelf(this, "");
        if (running == this) return START_STICKY;
        running = this;
        stamp = System.currentTimeMillis() - 2000;
        sound.listen(!Main.front());
        hand.post(look);
        Main m = Main.running();
        if (m != null) m.held();
        return START_STICKY;
    }

    @Override public void onDestroy() {
        if (running == this) running = null;
        if (HINT) unregisterReceiver(asked);
        sound.listen(false);
        thread.quit();
        super.onDestroy();
    }

    /** Somebody has wiped the shelf out of the list of open apps. */
    @Override public void onTaskRemoved(Intent i) { if (running == this) shelf(this, ""); }

    // ---------- what is in front ----------

    private void look() {
        if (running != this) return;
        boolean awake = power.isInteractive(), locked = awake && lock.isKeyguardLocked();
        hand.postDelayed(look, !awake ? ASLEEP : locked ? LOCKED : EVERY);
        // If this app fell over here, Android would forget its home screen. So the shelf comes back, and the next look comes soon.
        try { look(awake, locked, SystemClock.elapsedRealtime()); } catch (RuntimeException e) {
            Log.w("Kidigator", "other apps", e);
            if (awake && !locked && !Main.front()) lead("");
        }
    }

    private void look(boolean awake, boolean locked, long now) {
        if (awake && now - alarmed > 5000) { alarmed = now; alarm(this, true); }
        if (!Guard.kid(this)) { ui.post(() -> stop(this)); return; }
        if (now - checked > 5000 || checked == 0) { checked = now; seen = Apps.seen(this); }
        boolean front = Main.front(), split = front && Main.split();
        if (front && !split) {
            up.clear();
            stamp = System.currentTimeMillis() - 2000;
            same = 0;
            count("");
            tries = 0;
            there();
            if (wish != 0) wish(now);
            return;
        }
        alone = 0;
        if (!awake || locked) { count(""); quiet = 0; return; }
        String bad = null, is = "", last = "";
        two = split;
        if (seen) {
            read(split);
            for (String s : up) {
                int cut = s.indexOf('/');
                String a = s.substring(0, cut);
                if (s.endsWith("DreamActivity")) { count(""); quiet = 0; return; }       // Android's screen saver
                if (s.endsWith(LIST)) continue;
                if (!last.isEmpty() && !last.equals(a)) two = true;
                last = a;
                if (!Apps.may(this, a, s.substring(cut + 1))) bad = a; else if (Apps.allowed(this, a)) is = a;
            }
            if (!two) pair = 0; else if (pair == 0) pair = now;
            if (is.isEmpty() && !up.isEmpty()) is = app;             // a question of Android in front of it
            if (!up.isEmpty()) quiet = 0; else if (quiet == 0) quiet = now;
            // The list of open apps. While it still opens, the shelf would end up under it. And Android does not always say that it is in front, or that it still is.
            if (bad == null && (list != 0 && now - list > 900 || quiet != 0 && now - quiet > 8000)) { count(""); lead(""); return; }
        } else if (Guard.owner(this)) is = opened;                   // Android itself keeps everything else out
        else bad = "";                                               // nobody can look after the children any more
        count(is);
        if (bad != null) stray(bad);
        // The shelf counts the time and calls the children back. Should it not, because it hangs, this does.
        else if (due || !is.isEmpty() && left >= 0 && used > left + 30_000 && !Apps.free(this, is)) lead("");
    }

    /** The other app is gone, and the one that the children want can open alone now. */
    private void wish(long now) {
        if (alone == 0) alone = now;
        if (now - alone < 600) return;
        Intent i = now - wish < 8000 && Apps.allowed(this, opened) ? Apps.start(this, opened, false) : null;
        wish = 0;
        if (i != null) try { startActivity(i); } catch (RuntimeException ignored) { /* they tap it again, then */ }
    }

    /** What has opened and closed since the last look. */
    private void read(boolean split) {
        long end = System.currentTimeMillis() + 1000;
        if (stamp > end) { stamp = end - 5000; same = 0; }           // the clock of the device has been set back
        UsageEvents all = getSystemService(UsageStatsManager.class).queryEvents(stamp, end);
        if (all == null) return;
        UsageEvents.Event e = new UsageEvents.Event();
        for (int skip = same; all.getNextEvent(e); ) {
            if (e.getTimeStamp() == stamp && skip-- > 0) continue;
            if (e.getTimeStamp() > stamp) { stamp = e.getTimeStamp(); same = 0; }
            same++;
            if (e.getPackageName() == null) continue;
            String s = e.getPackageName() + "/" + e.getClassName();
            // Not "stopped": it comes late, when a second screen of the same name may be in front already.
            if (e.getEventType() == UsageEvents.Event.MOVE_TO_BACKGROUND) up.remove(s);
            else if (e.getEventType() == UsageEvents.Event.MOVE_TO_FOREGROUND) {
                if (e.getPackageName().equals(getPackageName()) && !split) up.clear();
                if (e.getPackageName().equals(opened) && e.getTimeStamp() >= begun) own = true;
                if (s.endsWith(LIST) && list == 0) list = SystemClock.elapsedRealtime();
                up.remove(s);
                up.add(s);
            }
        }
    }

    /** The children are where they must not be. */
    private void stray(String to) {
        long now = SystemClock.elapsedRealtime();
        if (now - led < 1500) return;
        // The app may still have a page of another one on top of it from the last time, and nobody could get past that. So it starts anew, once.
        // Whoever has seen a screen of the app itself has left it, and lands on the shelf.
        Intent i = own || anew || now - since > 10_000 || opened.isEmpty() || to.isEmpty() || to.equals(opened) ? null : Apps.start(this, opened, true);
        if (i != null && !two) {
            anew = true;
            led = now - 700;
            up.clear();
            try { startActivity(i); return; } catch (RuntimeException ignored) { /* back to the shelf, then */ }
        }
        lead(to);
    }

    private void lead(String from) {
        long now = SystemClock.elapsedRealtime();
        if (now - led < 1500) return;
        // The children have tapped one app, and Android has opened the two that shared the display before.
        boolean both = two && !opened.isEmpty() && now - since < 10_000 && (!own || pair - since < 4000);
        // Android still opens them. Should the home screen come right into that, Android does not notice that they are gone, and opens both again with every tap.
        if (two && now - pair < (both ? 1500 : 700)) return;
        led = now;
        if (Guard.broken(this)) { ui.post(() -> stop(this)); return; }
        if (++tries == 4) Guard.weak(this, true);                    // Android has not let the shelf come to the front, so parents have to hear that this lock does not hold here
        // Android remembers two apps that share the display, and would open both of them again as soon as the children open one. Behind the home screen it lets go of them.
        if (two) {
            if (both && !twice) { twice = true; wish = now; from = ""; }
            Home.apart = from;
            try { startActivity(Guard.homes().addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION)); return; } catch (RuntimeException e) { Home.apart = null; }
        }
        shelf(this, from);
    }

    /** The shelf comes to the front. Android allows this to the home screen and to the full lock only (Apps.can). */
    private static void shelf(Context c, String from) {
        try { c.startActivity(new Intent(c, Main.class).setAction(BACK).putExtra("from", from).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION)); } catch (RuntimeException ignored) { /* the next time, then */ }
    }

    // ---------- the time ----------

    /** This app is in front now, or "" for none. The time goes to the one that was there until now. */
    private void count(String is) {
        long now = SystemClock.elapsedRealtime();
        if (!app.isEmpty()) {
            long ms = Math.min(now - beat, 2000);
            spent += ms;
            if (!Apps.free(this, app)) used += ms;
        }
        beat = now;
        boolean other = !is.equals(app);
        if (!app.isEmpty() && (other || spent >= TICK)) { tell(app, spent, other); spent = 0; }
        app = is;
        if (other && !is.isEmpty()) tell(is, 0, false);              // so that the shelf can say at once that its time is up
    }

    private void tell(String app, long ms, boolean end) { ui.post(() -> Main.outside(app, ms, end)); }

    // ---------- if this ends ----------

    /** Whoever looks at the list of active apps (Android 13 and newer) can stop this one there. Some seconds later this brings the shelf back. */
    public static final class Again extends BroadcastReceiver {
        @Override public void onReceive(Context c, Intent i) { if (running == null && !Main.front() && Guard.kid(c) && !Guard.broken(c)) shelf(c, ""); }
    }

    private static void alarm(Context c, boolean on) {
        PendingIntent i = PendingIntent.getBroadcast(c, 0, new Intent(c, Again.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        AlarmManager a = c.getSystemService(AlarmManager.class);
        long now = SystemClock.elapsedRealtime();
        if (!on) a.cancel(i);
        else if (Build.VERSION.SDK_INT < 31 || a.canScheduleExactAlarms()) a.setExactAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME, now + 11_000, i);
        else a.set(AlarmManager.ELAPSED_REALTIME, now + 30_000, i);          // Android 12 wants a permission for the other one, and has no such list yet
    }

    @SuppressWarnings("deprecation") private Notification note() {
        String name = getString(R.string.kid_on);
        if (Build.VERSION.SDK_INT >= 26) getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel(BACK, name, NotificationManager.IMPORTANCE_LOW));
        Notification.Builder n = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, BACK) : new Notification.Builder(this);
        n.setSmallIcon(R.drawable.icon_one).setContentTitle(name).setContentText(getString(R.string.leads_back, getString(R.string.app_name))).setColor(getColor(R.color.back)).setOngoing(true).setShowWhen(false);
        return n.setContentIntent(PendingIntent.getActivity(this, 0, new Intent(this, Main.class).setAction(BACK).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT)).build();
    }
}
