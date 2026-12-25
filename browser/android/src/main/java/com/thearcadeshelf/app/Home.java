package com.thearcadeshelf.app;

import android.app.Activity;
import android.content.Intent;

/**
 * The home button, if parents have chosen "Home button leads here". In kid mode it opens the shelf, else (or if the shelf
 * keeps crashing) the home screen that the device had before. It stays behind them as an empty screen, because Android
 * starts a home screen that ends itself again and again.
 */
public final class Home extends Activity {
    static final String ACTION = "home";

    @Override protected void onResume() {
        super.onResume();
        Intent shelf = new Intent(this, Main.class).setAction(ACTION).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION);
        if (Guard.kid(this) && !Guard.broken(this)) Guard.go(this, shelf); else Guard.go(this, Guard.launcher(this), shelf);
    }
}
