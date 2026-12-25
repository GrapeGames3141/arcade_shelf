package com.thearcadeshelf.app;

import android.app.Activity;
import android.content.Intent;
import android.os.Handler;
import android.os.Looper;

/**
 * The home button, if parents have chosen "Home button leads here". In kid mode it opens the shelf, else (or if the shelf
 * keeps crashing) the home screen that the device had before. It stays behind them as an empty screen, because Android
 * starts a home screen that ends itself again and again.
 */
public final class Home extends Activity {
    static final String ACTION = "home";
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final Runnable lead = this::lead;
    private int tries;

    @Override protected void onResume() {
        super.onResume();
        tries = 6;
        lead();
    }

    @Override protected void onPause() {
        super.onPause();
        ui.removeCallbacks(lead);
    }

    private void lead() {
        Intent shelf = new Intent(this, Main.class).setAction(ACTION).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION);
        if (Guard.kid(this) && !Guard.broken(this)) Guard.go(this, shelf); else Guard.go(this, Guard.launcher(this), shelf);
        if (--tries > 0) ui.postDelayed(lead, 2000);          // still in front? For some seconds after a pinned app has ended, Android starts nothing
    }
}
