package com.thearcadeshelf.app;

import android.annotation.SuppressLint;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.media.AudioDeviceCallback;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.KeyEvent;

import org.json.JSONObject;

/**
 * How loud the device is in kid mode. Parents can switch its volume buttons off, and say how loud it may get at most. A button
 * is only one of the ways (there are headsets, and Android keeps a volume of its own for each of them), so every change is
 * looked at once more, whoever made it.
 */
final class Sound extends BroadcastReceiver {
    private static final int MUSIC = AudioManager.STREAM_MUSIC;
    private final Context context;
    private final AudioManager audio;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final Runnable look = this::look, told;
    private final AudioDeviceCallback plugs = new AudioDeviceCallback() {
        @Override public void onAudioDevicesAdded(AudioDeviceInfo[] some) { soon(); }
        @Override public void onAudioDevicesRemoved(AudioDeviceInfo[] some) { soon(); }
    };
    private boolean listening, on, keys = true;
    private int loud = 100, before = -1;              // before: the volume to go back to after a parent has tried another one

    /** "told" hears a moment later that the volume has changed. */
    Sound(Context context, Runnable told) {
        this.context = context;
        this.told = told;
        audio = context.getSystemService(AudioManager.class);
    }

    /** In percent, or -1 on a device whose volume no app can change. */
    int now() { return audio.isVolumeFixed() ? -1 : Math.round(100f * level() / most()); }

    /** What parents allow. "loud": the loudest volume, or with the buttons off the only one. Then -1 is the one of now. */
    void rule(boolean on, boolean keys, int loud) {
        this.on = on;
        this.keys = keys;
        this.loud = loud < 0 ? now() : loud;
        look();
    }

    /** The same, as the shelf keeps it. */
    void rule(JSONObject kid) {
        boolean keys = kid == null || kid.optBoolean("keys", true);
        rule(kid != null && kid.optBoolean("on"), keys, kid == null ? 100 : keys ? kid.optInt("loud", 100) : kid.optInt("vol", -1));
    }

    /** Is there a rule at all? Without one, the buttons and the display of Android itself do what they always do. */
    boolean ruled() { return on && (!keys || loud < 100) && !audio.isVolumeFixed(); }
    boolean keys() { return keys; }

    /** One step up or down, as far as it is allowed. */
    void step(int by) { set(Math.max(0, Math.min(at(loud), level() + by))); }

    /** A parent tries a volume, or no longer (-1). */
    void taste(int percent) {
        if (percent >= 0) { if (before < 0) before = level(); set(at(percent)); return; }
        int back = before;
        before = -1;
        if (back >= 0) set(back);
        look();
    }

    int level() { return audio.getStreamVolume(MUSIC); }

    void set(int level) {
        if (level != level()) try { audio.setStreamVolume(MUSIC, level, 0); } catch (SecurityException ignored) { /* "Do not disturb" is on, so it is silent anyway */ }
    }

    private int most() { return Math.max(1, audio.getStreamMaxVolume(MUSIC)); }
    private int at(int percent) { return percent <= 0 ? 0 : Math.max(1, Math.round(most() * Math.min(100, percent) / 100f)); }

    private void look() {
        if (!listening || !ruled() || before >= 0) return;
        set(keys ? Math.min(level(), at(loud)) : at(loud));
    }

    /** New headphones bring their own volume, a moment later. */
    private void soon() { for (int ms : new int[] { 100, 700, 2500 }) ui.postDelayed(look, ms); }

    @Override public void onReceive(Context c, Intent i) {
        look();
        ui.removeCallbacks(told);
        ui.postDelayed(told, 200);
    }

    /** Whatever plays in another app stands still. */
    static void hush(Context c) {
        AudioManager a = c.getSystemService(AudioManager.class);
        long now = SystemClock.uptimeMillis();
        if (a.isMusicActive()) for (int what : new int[] { KeyEvent.ACTION_DOWN, KeyEvent.ACTION_UP }) a.dispatchMediaKeyEvent(new KeyEvent(now, now, what, KeyEvent.KEYCODE_MEDIA_PAUSE, 0));
    }

    /** Only while the app is in front, or looks after the children in another one (Watch). */
    @SuppressLint("UnspecifiedRegisterReceiverFlag") void listen(boolean on) {
        if (on == listening) return;
        listening = on;
        if (on) {
            IntentFilter f = new IntentFilter("android.media.VOLUME_CHANGED_ACTION");
            if (Build.VERSION.SDK_INT >= 33) context.registerReceiver(this, f, Context.RECEIVER_NOT_EXPORTED); else context.registerReceiver(this, f);
            audio.registerAudioDeviceCallback(plugs, ui);
            look();
        } else {
            if (before >= 0) taste(-1);
            context.unregisterReceiver(this);
            audio.unregisterAudioDeviceCallback(plugs);
            ui.removeCallbacks(look);
            ui.removeCallbacks(told);
        }
    }
}
