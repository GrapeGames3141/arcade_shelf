package com.thearcadeshelf.app;

import android.app.AppOpsManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Process;
import android.os.UserManager;
import android.provider.Settings;
import android.telecom.TelecomManager;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * The other apps of this device that parents allow in kid mode: which ones there are, which ones may be open, and what else of
 * Android may come in front of them for a moment (browser/README.md, "Other apps"). The parents' choices come from the shelf.
 */
final class Apps {
    /** The screen on which Android asks for a permission. Its package has another name on some devices. */
    private static final String ASKS = "android.content.pm.action.REQUEST_PERMISSIONS";
    private static final int ICON = 144;

    private static volatile Rules rules;
    /** Android's own question that this app has just opened (a parent's screen lock, a file to pick), so it may be in front. */
    private static volatile String guest = "", part = "";

    /** What the shelf has saved in kid.out: the apps, those of them that use up no time, and the screens that may come in between. */
    private static final class Rules {
        final Set<String> apps = new HashSet<>(), free = new HashSet<>();
        final List<String> pass = new ArrayList<>();
        final String key;

        Rules(JSONObject kid) {
            JSONObject out = kid != null && kid.optBoolean("on") && kid.optBoolean("stay") ? kid.optJSONObject("out") : null;
            key = String.valueOf(out);
            if (out == null) return;
            apps.addAll(Main.list(out.optJSONArray("apps")));
            free.addAll(Main.list(out.optJSONArray("free")));
            pass.addAll(Main.list(out.optJSONArray("pass")));
        }
    }

    /** The choices have changed, or are read for the first time. Returns true if they are others than before. */
    static boolean keep(JSONObject kid) {
        Rules old = rules, now = new Rules(kid);
        rules = now;
        return old == null || !old.key.equals(now.key);
    }

    private static Rules rules(Context c) {
        if (rules == null) { JSONObject lib = Store.state(c); keep(lib == null ? null : lib.optJSONObject("kid")); }
        return rules;
    }

    /** Do parents allow any other app while the device is locked? */
    static boolean any(Context c) { return !rules(c).apps.isEmpty(); }
    static boolean allowed(Context c, String app) { return rules(c).apps.contains(app); }
    static boolean free(Context c, String app) { return rules(c).free.contains(app); }

    /**
     * 2: this version of Android lets the home screen come back to the front by itself, so the ordinary lock can hold children in
     * other apps. 1: Android 10 and 11 let only the full lock do that.
     */
    static int can() { return Build.VERSION.SDK_INT == 29 || Build.VERSION.SDK_INT == 30 ? 1 : 2; }

    /** Is the device to be held without Android's own screen pinning, which lets nobody into another app? (Watch) */
    static boolean open(Context c) { return can() == 2 && any(c) && !Guard.owner(c) && Guard.isHome(c) && seen(c); }

    /** May this app see which app is in front? Parents allow it in Android's settings, and Android calls it "usage access". */
    @SuppressWarnings("deprecation") static boolean seen(Context c) {
        AppOpsManager ops = c.getSystemService(AppOpsManager.class);
        int may = Build.VERSION.SDK_INT >= 29 ? ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), c.getPackageName()) : ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), c.getPackageName());
        return may == AppOpsManager.MODE_ALLOWED || may == AppOpsManager.MODE_DEFAULT && c.checkCallingOrSelfPermission(android.Manifest.permission.PACKAGE_USAGE_STATS) == PackageManager.PERMISSION_GRANTED;
    }

    // ---------- what may be in front ----------

    /** This app opens a screen of Android and waits for the answer. null: it has it. Of the settings, only the question itself is let in. Returns whose screen it is. */
    static String guest(Context c, Intent i) {
        ResolveInfo r = i == null ? null : c.getPackageManager().resolveActivity(i, 0);
        String app = r != null ? r.activityInfo.packageName : i == null || i.getPackage() == null ? "" : i.getPackage();
        part = !settings(c).contains(app) ? "" : r == null ? "?" : r.activityInfo.name;
        guest = app;
        return app.isEmpty() ? null : app;
    }

    /** May this screen be in front of the children? */
    static boolean may(Context c, String app, String screen) {
        Rules r = rules(c);
        if (app.equals(c.getPackageName()) || r.apps.contains(app)) return true;
        if (app.equals(guest) && (part.isEmpty() || part.equals(screen) || screen.matches(".*(Confirm|Credential|Password|Pattern|Pin)[^.]*"))) return true;
        for (String p : r.pass) {                     // "app", "app/EndOfTheScreen", and * for any app, or for the rest of its name
            int cut = p.indexOf('/');
            String of = cut < 0 ? p : p.substring(0, cut);
            if ((of.endsWith("*") ? app.startsWith(of.substring(0, of.length() - 1)) : app.equals(of)) && (cut < 0 || screen.endsWith(p.substring(cut + 1)))) return true;
        }
        // Somebody calls, or is on the phone.
        int mode = c.getSystemService(AudioManager.class).getMode();
        return (mode == AudioManager.MODE_RINGTONE || mode == AudioManager.MODE_IN_CALL || mode == AudioManager.MODE_IN_COMMUNICATION) && (screen.contains("InCall") || app.equals(phone(c)));
    }

    /** The app for calls, or null. Many tablets have none. */
    private static String phone(Context c) { try { return c.getSystemService(TelecomManager.class).getDefaultDialerPackage(); } catch (RuntimeException e) { return null; } }

    /** For the full lock, where Android itself decides by the names of the apps. */
    static String[] held(Context c, String... also) {
        Rules r = rules(c);
        Set<String> all = new HashSet<>(r.apps);
        for (String s : also) if (s != null) all.add(s);
        all.add(c.getPackageName());
        if (r.apps.isEmpty()) return all.toArray(new String[0]);
        for (String p : r.pass) { String of = p.split("/", 2)[0]; if (!of.endsWith("*") && !of.equals("android")) all.add(of); }
        ResolveInfo asks = c.getPackageManager().resolveActivity(new Intent(ASKS), 0);
        if (asks != null) all.add(asks.activityInfo.packageName);
        return all.toArray(new String[0]);
    }

    // ---------- the apps of this device ----------

    private static Set<String> of(Context c, Intent i) {
        Set<String> all = new HashSet<>();
        for (ResolveInfo r : c.getPackageManager().queryIntentActivities(i, PackageManager.MATCH_ALL)) all.add(r.activityInfo.packageName);
        return all;
    }

    private static Set<String> settings(Context c) { return of(c, new Intent(Settings.ACTION_SETTINGS)); }

    /**
     * Every app with an icon on the home screen, for the page where parents choose. "k": what kind of app it says it is. "w": it
     * is a browser. "s": it is a store for apps. The settings and other home screens are not offered: from there, everything opens.
     */
    static JSONArray all(Context c) {
        PackageManager m = c.getPackageManager();
        Set<String> done = settings(c), web = of(c, new Intent(Intent.ACTION_VIEW, Uri.parse("https://example.com/")).addCategory(Intent.CATEGORY_BROWSABLE)), store = of(c, new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + c.getPackageName())));
        done.add(c.getPackageName());
        done.addAll(of(c, Guard.homes()));
        JSONArray all = new JSONArray();
        for (ResolveInfo r : m.queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0)) try {
            String p = r.activityInfo.packageName;
            if (!done.add(p)) continue;
            all.put(new JSONObject().put("p", p).put("n", String.valueOf(r.loadLabel(m))).put("k", kind(r.activityInfo.applicationInfo)).put("w", web.contains(p)).put("s", store.contains(p)));
        } catch (JSONException e) { throw new IllegalStateException(e); }
        return all;
    }

    /** As Android counts them: 0 a game, 1 music, 2 movies and videos, up to 8. -1: it does not say. */
    @SuppressWarnings("deprecation") private static int kind(ApplicationInfo a) {
        if (Build.VERSION.SDK_INT >= 26 && a.category >= 0) return a.category;
        return (a.flags & ApplicationInfo.FLAG_IS_GAME) != 0 ? 0 : -1;
    }

    /** Those of the parents' choice that are not on this device (any more). */
    static JSONArray lack(Context c) {
        JSONArray all = new JSONArray();
        for (String p : rules(c).apps) if (c.getPackageManager().getLaunchIntentForPackage(p) == null) all.put(p);
        return all;
    }

    /** Can somebody change to another user of this device, where this app holds nothing? */
    static boolean users(Context c) { return UserManager.supportsMultipleUsers() && !(Build.VERSION.SDK_INT >= 28 && c.getSystemService(UserManager.class).hasUserRestriction(UserManager.DISALLOW_USER_SWITCH)); }

    static String name(Context c, String app) {
        PackageManager m = c.getPackageManager();
        try { return String.valueOf(m.getApplicationLabel(m.getApplicationInfo(app, 0))); } catch (PackageManager.NameNotFoundException e) { return app; }
    }

    /** The icon of an app as a picture for the shelf, or null if the app is not there. It belongs to somebody else, so anything can be wrong with it, and an exception here would end this app. */
    static byte[] icon(Context c, String app) {
        try {
            Drawable d = c.getPackageManager().getApplicationIcon(app);
            Bitmap b = Bitmap.createBitmap(ICON, ICON, Bitmap.Config.ARGB_8888);
            d.setBounds(0, 0, ICON, ICON);
            d.draw(new Canvas(b));
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            b.compress(Bitmap.CompressFormat.PNG, 100, o);
            b.recycle();
            return o.toByteArray();
        } catch (PackageManager.NameNotFoundException | RuntimeException | OutOfMemoryError e) { return null; }         // then the shelf shows its first letter
    }

    /** Open it where it was, as a home screen does. Or "anew", from its first screen. null: it is not there. */
    static Intent start(Context c, String app, boolean anew) {
        Intent i = c.getPackageManager().getLaunchIntentForPackage(app);
        return i == null ? null : i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | (anew ? Intent.FLAG_ACTIVITY_CLEAR_TASK : Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED));
    }
}
