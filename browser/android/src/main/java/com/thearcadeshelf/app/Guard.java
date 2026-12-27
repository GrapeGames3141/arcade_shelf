package com.thearcadeshelf.app;

import android.Manifest;
import android.app.Activity;
import android.app.ActivityManager;
import android.app.KeyguardManager;
import android.app.admin.DeviceAdminReceiver;
import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.ActivityInfo;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.os.Build;
import android.os.SystemClock;
import android.os.UserManager;
import android.provider.Settings;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.IOException;
import java.io.RandomAccessFile;
import java.nio.ByteBuffer;

/**
 * Holds the device in this app, in three steps that parents choose (browser/README.md, "Parental controls"):
 * Android's own screen pinning (Main.stay), this app as the home screen (Home), and the full lock of a device that was
 * handed to this app with a computer. Android calls that a "device owner", and this class is the receiver it asks for.
 * It also knows a parent and lets go of the device without any page (Exit, Free).
 */
public final class Guard extends DeviceAdminReceiver {
    private static final String KID = "kid", LAUNCHER = "launcher", TRIES = "tries", WAIT = "wait", TRIED = "tried", POWER = "power", WEAK = "weak";
    /** Under the full lock, the part of Android that asks "Allow USB debugging?" must be able to do so: a parent who has lost the codes may need a computer that the device does not know yet. */
    private static final String SYSTEM = "com.android.systemui";
    private static final int[] PAUSES = { 0, 0, 0, 0, 0, 1, 2, 5, 10, 15 };                                       // minutes after so many wrong PINs in a row, as in parents.js
    private static final String[] RULES = { UserManager.DISALLOW_SAFE_BOOT, UserManager.DISALLOW_ADD_USER };     // never "no factory reset": that is the last way out

    private static SharedPreferences notes(Context c) { return c.getSharedPreferences("guard", Context.MODE_PRIVATE); }
    private static ComponentName me(Context c) { return new ComponentName(c, Guard.class); }
    private static ComponentName home(Context c) { return new ComponentName(c, Home.class); }
    static Intent homes() { return new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME); }

    /** Kept apart from the other settings, because the home button asks before anything else of the app runs. */
    static void kid(Context c, boolean on) { if (kid(c) != on) notes(c).edit().putBoolean(KID, on).apply(); }
    static boolean kid(Context c) { return notes(c).getBoolean(KID, false); }

    /**
     * Starts in a row, one right after the other, in which the shelf did not run for ten seconds. After four of them the app lets
     * go of the device, and the home button leads to the other home screen: a fault in this app must not keep a family out of its
     * own device. Returns false if Android has only started the app again in its old place, after it had ended there.
     */
    static boolean began(Activity a) {
        long boot = Settings.Global.getInt(a.getContentResolver(), Settings.Global.BOOT_COUNT, 0), task = a.getTaskId(), now = SystemClock.elapsedRealtime();
        long[] was = starts(a);
        boolean same = was[0] == boot, again = same && now - was[2] < 60_000;
        starts(a, boot, task, now, again ? was[3] + 1 : 1);
        return !same || was[1] != task;
    }
    static void works(Context c) { long[] s = starts(c); starts(c, s[0], s[1], s[2], 0); }
    static boolean broken(Context c) { return starts(c)[3] > 3; }

    /**
     * What is known about the last start: how often the device had started, the task, the time, and the starts in a row. It has a small
     * file of its own that is written over in its place, at once. That also works on a device whose storage is full, and nothing else does.
     */
    private static long[] starts(Context c, long... now) {
        byte[] b = new byte[32];
        try (RandomAccessFile f = new RandomAccessFile(new File(c.getFilesDir(), "starts"), "rw")) {
            if (now.length == 0) { if (f.length() == b.length) f.readFully(b); } else f.write(ByteBuffer.wrap(b).putLong(now[0]).putLong(now[1]).putLong(now[2]).putLong(now[3]).array());
        } catch (IOException ignored) { /* as if there had been none */ }
        ByteBuffer all = ByteBuffer.wrap(b);
        return new long[] { all.getLong(), all.getLong(), all.getLong(), all.getLong() };
    }

    // ---------- the home screen ----------

    static boolean isHome(Context c) {
        ResolveInfo r = c.getPackageManager().resolveActivity(homes(), PackageManager.MATCH_DEFAULT_ONLY);
        return r != null && r.activityInfo.packageName.equals(c.getPackageName());
    }

    /** Offer this app as a home screen, or no longer. Android then asks the person, or goes back to the old one by itself. */
    static void offerHome(Context c, boolean on) {
        if (on && !isHome(c)) {
            ResolveInfo old = c.getPackageManager().resolveActivity(homes(), PackageManager.MATCH_DEFAULT_ONLY);
            if (old != null && !"android".equals(old.activityInfo.packageName)) notes(c).edit().putString(LAUNCHER, name(old.activityInfo).flattenToString()).apply();
        }
        c.getPackageManager().setComponentEnabledSetting(home(c), on ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED : PackageManager.COMPONENT_ENABLED_STATE_DEFAULT, PackageManager.DONT_KILL_APP);
    }

    /** The device's own home screen: the one that was in use before, else the first that is there. */
    static Intent launcher(Context c) {
        ComponentName old = ComponentName.unflattenFromString(notes(c).getString(LAUNCHER, "")), first = null;
        for (ResolveInfo r : c.getPackageManager().queryIntentActivities(homes(), 0)) {
            ComponentName n = name(r.activityInfo);
            // The settings have a home screen too, an empty one for the moment after a restart.
            if (n.getPackageName().equals(c.getPackageName()) || r.priority < 0 || n.getClassName().endsWith("FallbackHome")) continue;
            if (first == null || n.equals(old)) first = n;
        }
        return first == null ? null : homes().setComponent(first).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION);
    }

    private static ComponentName name(ActivityInfo a) { return new ComponentName(a.packageName, a.name); }

    // ---------- the full lock ----------

    static boolean owner(Context c) { return c.getSystemService(DevicePolicyManager.class).isDeviceOwnerApp(c.getPackageName()); }

    /** Is the device held in an app right now? Android says so only a moment after a start, and a moment after the end. */
    static boolean locked(Context c) { return c.getSystemService(ActivityManager.class).getLockTaskModeState() != ActivityManager.LOCK_TASK_MODE_NONE; }

    /** Under the full lock Android itself locks this app at each start. Not after it has let go: hold() asks for it again. */
    static void loose(Context c) { if (owner(c)) c.getSystemService(DevicePolicyManager.class).setLockTaskPackages(me(c), new String[0]); }

    /** While kid mode holds the device, nothing but this app (and the other apps that parents allow) can be in front, also after a restart. Without the full lock this does nothing. */
    static void hold(Context c, boolean on) {
        if (!owner(c)) return;
        DevicePolicyManager d = c.getSystemService(DevicePolicyManager.class);
        ComponentName me = me(c);
        d.setLockTaskPackages(me, on ? Apps.held(c, SYSTEM) : new String[0]);
        features(c);
        for (String rule : RULES) if (on) d.addUserRestriction(me, rule); else d.clearUserRestriction(me, rule);
        d.clearPackagePersistentPreferredActivities(me, c.getPackageName());
        if (!on) { if (!isHome(c)) offerHome(c, false); return; }
        offerHome(c, true);
        IntentFilter f = new IntentFilter(Intent.ACTION_MAIN);
        f.addCategory(Intent.CATEGORY_HOME);
        f.addCategory(Intent.CATEGORY_DEFAULT);
        d.addPersistentPreferredActivity(me, f, home(c));
        // Else nobody would see "5 minutes left" in another app.
        if (Apps.any(c) && Build.VERSION.SDK_INT >= 33) d.setPermissionGrantState(me, c.getPackageName(), Manifest.permission.POST_NOTIFICATIONS, DevicePolicyManager.PERMISSION_GRANT_STATE_GRANTED);
    }

    /** Parents have changed which other apps may open, while the full lock holds the device. */
    static void apps(Context c) {
        if (!owner(c)) return;
        c.getSystemService(DevicePolicyManager.class).setLockTaskPackages(me(c), Apps.held(c, SYSTEM));
        features(c);
    }

    /**
     * Only this app can open screens while it holds the device. Android's own question for a parent belongs to another package, so
     * that one is let in until it is answered. null: it is.
     */
    static void guest(Context c, Intent i) {
        String it = Apps.guest(c, i);
        if (owner(c)) c.getSystemService(DevicePolicyManager.class).setLockTaskPackages(me(c), Apps.held(c, SYSTEM, it));
    }

    /** Under the full lock, parents can also take the menu of the power button away. */
    static void power(Context c, boolean menu) {
        if (notes(c).getBoolean(POWER, true) == menu) return;
        notes(c).edit().putBoolean(POWER, menu).apply();
        features(c);
    }

    private static void features(Context c) {
        if (Build.VERSION.SDK_INT < 28 || !owner(c)) return;
        int some = DevicePolicyManager.LOCK_TASK_FEATURE_SYSTEM_INFO | (notes(c).getBoolean(POWER, true) ? DevicePolicyManager.LOCK_TASK_FEATURE_GLOBAL_ACTIONS : 0);
        // From another app the home button leads back to the shelf. And without the second one, such an app could open a page of any other app inside of its own.
        if (Apps.any(c)) some |= DevicePolicyManager.LOCK_TASK_FEATURE_HOME | (Build.VERSION.SDK_INT >= 30 ? DevicePolicyManager.LOCK_TASK_FEATURE_BLOCK_ACTIVITY_START_IN_TASK : 0);
        c.getSystemService(DevicePolicyManager.class).setLockTaskFeatures(me(c), some);
    }

    /** Give the device back. Only a computer can hand it over again. */
    @SuppressWarnings("deprecation") static void free(Context c) {
        if (!owner(c)) return;
        hold(c, false);
        offerHome(c, false);
        c.getSystemService(DevicePolicyManager.class).clearDeviceOwnerApp(c.getPackageName());
    }

    // ---------- the ways out ----------

    /**
     * The PIN or the recovery code, as the shelf keeps them. -1: right. 0: wrong. Else the minutes to wait, which hold for the PIN only:
     * a child who tries PINs must not be able to keep a parent out. For the same reason this counts apart from the shelf.
     */
    static int check(Context c, JSONObject kid, String code) {
        SharedPreferences p = notes(c);
        long now = System.currentTimeMillis(), wait = p.getLong(WAIT, 0) - now;
        if (wait > 900_000) p.edit().putLong(WAIT, now + (wait = 900_000)).apply();                    // the clock has been set back
        boolean none = kid == null || kid.isNull("pin"), right = none || fits(kid, "rescue", code) || wait <= 0 && fits(kid, "pin", code);
        if (right) { p.edit().remove(TRIES).remove(WAIT).apply(); return -1; }
        if (wait > 0) return (int) ((wait + 59_999) / 60_000);
        int n = p.getInt(TRIES, 0) + 1, pause = PAUSES[Math.min(PAUSES.length - 1, n)];
        p.edit().putInt(TRIES, n).putLong(WAIT, now + pause * 60_000L).apply();
        return pause;
    }

    private static boolean fits(JSONObject kid, String what, String code) {
        JSONObject lock = kid.optJSONObject(what);
        return lock != null && Store.sha(lock.optString("salt") + ":" + code).equals(lock.optString("hash"));
    }

    /**
     * Kid mode ends and nothing holds the device any more, whatever the pages are doing. "all": also forget the PIN and give
     * back the full lock, for a parent who has lost both codes.
     */
    static void release(Context c, boolean all) {
        JSONObject lib = Store.state(c), k = lib == null ? null : lib.optJSONObject("kid");
        if (k != null) try {
            k.put("on", false).put("shut", false);
            if (all) k.put("pin", JSONObject.NULL).put("rescue", JSONObject.NULL).put("tries", 0).put("wait", 0).put("ways", new JSONArray()).put("stay", false);
            Store.state(c, lib);
        } catch (JSONException e) { throw new IllegalStateException(e); }
        kid(c, false);
        Watch.stop(c);
        hold(c, false);
        if (!all) return;
        notes(c).edit().remove(TRIES).remove(WAIT).apply();
        free(c);
        offerHome(c, false);
    }

    /** Has a parent tried on this device how to get out? 1: yes. 2: it has no volume buttons for that. Not kept with the settings, because those can move to another device. */
    static int tried(Context c) { return notes(c).getInt(TRIED, 0); }
    static void tried(Context c, int how) { notes(c).edit().putInt(TRIED, how).apply(); }

    /** This device did not let the shelf come back over another app, so parents have to know that only the full lock holds here (Watch.lead). */
    static boolean weak(Context c) { return notes(c).getBoolean(WEAK, false); }
    static void weak(Context c, boolean on) { if (weak(c) != on) notes(c).edit().putBoolean(WEAK, on).apply(); }

    // ---------- other ways to know a parent ----------

    /**
     * A screen of Android itself that says yes only to a parent, or null if this device has none.
     * "device": its screen lock. "parents": the PIN of its own parental controls, which other apps may ask for since Android 17.
     */
    @SuppressWarnings("deprecation") static Intent ask(Context c, String how) {
        if (how.equals("device")) return c.getSystemService(KeyguardManager.class).createConfirmDeviceCredentialIntent(c.getString(R.string.parents), c.getString(R.string.parents_why));
        if (!how.equals("parents") || Build.VERSION.SDK_INT < 37) return null;
        Intent i = new Intent("android.app.supervision.action.CONFIRM_SUPERVISION_CREDENTIALS").putExtra("force_confirmation", true);
        ResolveInfo r = c.getPackageManager().resolveActivity(i, 0);
        if (r == null || (r.activityInfo.applicationInfo.flags & ApplicationInfo.FLAG_SYSTEM) == 0) return null;           // only Android's own screen can be trusted
        return i.setComponent(name(r.activityInfo));
    }

    static boolean secure(Context c) { return c.getSystemService(KeyguardManager.class).isDeviceSecure(); }

    /** Go to another screen of the device, if there is one. */
    static boolean go(Activity a, Intent... some) {
        for (Intent i : some) if (i != null) try { a.startActivity(i); return true; } catch (RuntimeException ignored) { /* not on this device, or not for us */ }
        return false;
    }
}
