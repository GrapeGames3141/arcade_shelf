package com.thearcadeshelf.app;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;

/**
 * The home button, if parents have chosen "Home button leads here". It shows nothing itself: in kid mode it opens the
 * shelf, else (or if the shelf keeps crashing) the home screen that the device had before.
 */
public final class Home extends Activity {
    static final String ACTION = "home";

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        Intent shelf = new Intent(this, Main.class).setAction(ACTION).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        if (Guard.kid(this) && !Guard.broken(this)) Guard.go(this, shelf); else Guard.go(this, Guard.launcher(this), shelf);
        finish();
    }
}
