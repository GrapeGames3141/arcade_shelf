package com.thearcadeshelf.app;

import android.annotation.SuppressLint;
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

/**
 * Holds the device in this app, in three steps that parents choose (browser/README.md, "Parental controls"):
 * Android's own screen pinning (Main.stay), this app as the home screen (Home), and the full lock of a device that was
 * handed to this app with a computer. Android calls that a "device owner", and this class is the receiver it asks for.
 */
public final class Guard extends DeviceAdminReceiver {
    private static final String KID = "kid", LAUNCHER = "launcher", STARTS = "starts", LAST = "last", BOOT = "boot", TASK = "task";
    private static final String[] RULES = { UserManager.DISALLOW_SAFE_BOOT, UserManager.DISALLOW_ADD_USER };     // never "no factory reset": that is the last way out

    private static SharedPreferences notes(Context c) { return c.getSharedPreferences("guard", Context.MODE_PRIVATE); }
    private static ComponentName me(Context c) { return new ComponentName(c, Guard.class); }
    private static ComponentName home(Context c) { return new ComponentName(c, Home.class); }
    private static Intent homes() { return new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME); }

    /** Kept apart from the other settings, because the home button asks before anything else of the app runs. */
    static void kid(Context c, boolean on) { if (kid(c) != on) notes(c).edit().putBoolean(KID, on).apply(); }
    static boolean kid(Context c) { return notes(c).getBoolean(KID, false); }

    /**
     * Starts in a row, one right after the other, in which the shelf did not run for ten seconds. After four of them the app lets
     * go of the device, and the home button leads to the other home screen: a fault in this app must not keep a family out of its
     * own device. Returns false if Android has only started the app again in its old place, after it had ended there.
     */
    @SuppressLint("ApplySharedPref") static boolean began(Activity a) {
        SharedPreferences p = notes(a);
        int boot = Settings.Global.getInt(a.getContentResolver(), Settings.Global.BOOT_COUNT, 0), task = a.getTaskId();
        long now = SystemClock.elapsedRealtime();
        boolean same = p.getInt(BOOT, -1) == boot, again = same && now - p.getLong(LAST, 0) < 60_000, fresh = !same || p.getInt(TASK, -1) != task;
        p.edit().putInt(BOOT, boot).putInt(TASK, task).putLong(LAST, now).putInt(STARTS, again ? p.getInt(STARTS, 0) + 1 : 1).commit();       // now, not a moment later
        return fresh;
    }
    static void works(Context c) { notes(c).edit().putInt(STARTS, 0).apply(); }
    static boolean broken(Context c) { return notes(c).getInt(STARTS, 0) > 3; }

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

    /** While kid mode holds the device, nothing but this app can be in front, also after a restart. Without the full lock this does nothing. */
    static void hold(Context c, boolean on) {
        if (!owner(c)) return;
        DevicePolicyManager d = c.getSystemService(DevicePolicyManager.class);
        ComponentName me = me(c);
        d.setLockTaskPackages(me, on ? new String[] { c.getPackageName() } : new String[0]);
        if (Build.VERSION.SDK_INT >= 28) d.setLockTaskFeatures(me, DevicePolicyManager.LOCK_TASK_FEATURE_SYSTEM_INFO | DevicePolicyManager.LOCK_TASK_FEATURE_GLOBAL_ACTIONS);
        for (String rule : RULES) if (on) d.addUserRestriction(me, rule); else d.clearUserRestriction(me, rule);
        d.clearPackagePersistentPreferredActivities(me, c.getPackageName());
        if (!on) { if (!isHome(c)) offerHome(c, false); return; }
        offerHome(c, true);
        IntentFilter f = new IntentFilter(Intent.ACTION_MAIN);
        f.addCategory(Intent.CATEGORY_HOME);
        f.addCategory(Intent.CATEGORY_DEFAULT);
        d.addPersistentPreferredActivity(me, f, home(c));
    }

    /**
     * Under the full lock only this app can open screens. Android's own question for a parent belongs to another package, so that
     * one is let in until it is answered. null: this app alone again.
     */
    static void guest(Context c, Intent i) {
        if (!owner(c)) return;
        String it = i == null ? null : i.getComponent() != null ? i.getComponent().getPackageName() : i.getPackage();
        c.getSystemService(DevicePolicyManager.class).setLockTaskPackages(me(c), it == null ? new String[] { c.getPackageName() } : new String[] { c.getPackageName(), it });
    }

    /** Give the device back. Only a computer can hand it over again. */
    @SuppressWarnings("deprecation") static void free(Context c) {
        if (!owner(c)) return;
        hold(c, false);
        offerHome(c, false);
        c.getSystemService(DevicePolicyManager.class).clearDeviceOwnerApp(c.getPackageName());
    }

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
