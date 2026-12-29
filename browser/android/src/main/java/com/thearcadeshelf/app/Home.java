package com.thearcadeshelf.app;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;

/**
 * The home button, if parents have chosen "Home button leads here". In kid mode it opens the shelf, else (or if the shelf
 * keeps crashing) the home screen that the device had before. It stays behind them as an empty screen, because Android
 * starts a home screen that ends itself again and again.
 */
public final class Home extends Activity {
    static final String ACTION = "home";
    static int running;                                   // how many of it, so 1 or 0
    static boolean old;                                   // since this one started, the device's own home screen has been opened (Main.homeFirst)
    static volatile String apart;                         // two apps have shared the display until now, and this one of them is not allowed, or "" (Watch.lead)
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final Runnable look = this::look, lead = this::lead;
    private int tries;
    private static long held;                             // since when, although nothing is to hold the device. With the lock Android also ends this window and starts it anew

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        running++;
        old = false;
    }

    @Override protected void onDestroy() {
        running--;
        super.onDestroy();
    }

    @Override protected void onResume() {
        super.onResume();
        tries = 6;
        // Not at once: Android 10 also resumes a screen that it only wants to stop, and by then a parent may have opened something else.
        // And Android lets go of two apps that share the display only after this screen has really been seen. Any sooner, and it brings both back, even beside the shelf.
        ui.postDelayed(lead, apart == null ? 0 : 600);
    }

    @Override protected void onPause() {
        super.onPause();
        ui.removeCallbacks(lead);
        ui.removeCallbacks(look);
        apart = null;
    }

    /** Something that was in front of it is gone, like a question of Android. */
    @Override public void onWindowFocusChanged(boolean on) {
        super.onWindowFocusChanged(on);
        if (!on) return;
        tries = 6;
        ui.removeCallbacks(look);
        ui.postDelayed(look, 1000);
    }

    /** Still in front? For some seconds after a pinned app has ended, Android starts nothing. (And it does not always say when something else has come in front: "resumed" is not enough here.) */
    private void look() { if (hasWindowFocus()) lead(); else again(); }

    private void again() { if (--tries > 0) ui.postDelayed(look, 2000); }

    private void lead() {
        Intent shelf = new Intent(this, Main.class).setAction(ACTION).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION);
        long now = SystemClock.uptimeMillis();
        boolean there = Guard.kid(this) && !Guard.broken(this) || Main.asks();
        // Still held, although nothing is to hold the device? Then no other home screen opens, and this one is empty. The shelf
        // may have ended before it could let go. Without the permission, Android ends the lock of all windows of this app.
        // Should that ever not be enough, the shelf has to come: it can end its own lock.
        if (there || !Guard.locked(this)) held = 0;
        else { Guard.loose(this); if (held == 0) held = now; there = now - held > 5000; }
        if (there && apart != null) shelf.setAction(Watch.BACK).putExtra("from", apart);
        apart = null;
        if (there) Guard.go(this, shelf); else { old = true; Guard.go(this, Guard.launcher(this), shelf); }
        again();
    }
}
