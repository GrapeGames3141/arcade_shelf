package com.thearcadeshelf.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * The last way out, for a parent with a computer who has lost the PIN and the recovery code (browser/README.md, "Ways out").
 * Only a computer with USB debugging can send this: Android gives no other app the permission that the manifest asks for.
 */
public final class Free extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        Main m = Main.running();
        if (m != null) m.release(true); else Guard.release(c, true);
        setResultData(c.getString(R.string.freed));
    }
}
