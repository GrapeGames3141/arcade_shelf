package com.thearcadeshelf.app;

import android.Manifest;
import android.app.Activity;
import android.app.ActivityManager;
import android.app.ActivityOptions;
import android.app.AlertDialog;
import android.app.NotificationManager;
import android.app.admin.DevicePolicyManager;
import android.app.role.RoleManager;
import android.content.ActivityNotFoundException;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.ShortcutInfo;
import android.content.pm.ShortcutManager;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Insets;
import android.graphics.Paint;
import android.graphics.Rect;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.Icon;
import android.media.AudioManager;
import android.net.ConnectivityManager;
import android.net.LinkProperties;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.os.Process;
import android.os.SystemClock;
import android.provider.MediaStore;
import android.provider.Settings;
import android.text.InputType;
import android.util.Base64;
import android.view.ActionMode;
import android.view.Display;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.Menu;
import android.view.MenuItem;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.view.inputmethod.InputMethodManager;
import android.view.inspector.WindowInspector;
import android.view.textclassifier.TextClassifier;
import android.webkit.JsPromptResult;
import android.webkit.JsResult;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.SafeBrowsingResponse;
import android.webkit.ServiceWorkerClient;
import android.webkit.ServiceWorkerController;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import androidx.annotation.RequiresApi;
import androidx.webkit.ProxyConfig;
import androidx.webkit.ProxyController;
import androidx.webkit.ScriptHandler;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import androidx.webkit.WebViewRenderProcess;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.IOException;
import java.io.OutputStream;
import java.lang.ref.WeakReference;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.WeakHashMap;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

/**
 * The gaming browser on Android: one web view with the library and, over it, one with the running game.
 *
 * Nothing is decided here. The library page (browser/shelf) says what to fetch and what to start; this class does what
 * a page cannot do. The messages between them are listed in browser/README.md.
 */
public final class Main extends Activity {
    private static final int FILL = ViewGroup.LayoutParams.MATCH_PARENT, WRAP = ViewGroup.LayoutParams.WRAP_CONTENT, PICK_FILE = 1, WRITE_FILE = 2, UNLOCK = 3, HOME = 4, NOTES = 5, TICK = 15_000, HOLD = 3000;
    private static final int NO_SHARING = WebSettings.MENU_ITEM_SHARE | WebSettings.MENU_ITEM_WEB_SEARCH | WebSettings.MENU_ITEM_PROCESS_TEXT;
    private static final String LAYER = "window.__shelfPlay&&__shelfPlay.", LOST = "lost";
    /** No menu over chosen text: "Share" and "Translate" lead to other apps. */
    private static final ActionMode.Callback NO_MENU = new ActionMode.Callback() {
        @Override public boolean onCreateActionMode(ActionMode mode, Menu menu) { return false; }
        @Override public boolean onPrepareActionMode(ActionMode mode, Menu menu) { return false; }
        @Override public boolean onActionItemClicked(ActionMode mode, MenuItem item) { return false; }
        @Override public void onDestroyActionMode(ActionMode mode) { }
    };

    private final Handler ui = new Handler(Looper.getMainLooper());
    private final ExecutorService lanes = Executors.newFixedThreadPool(6), writer = Executors.newSingleThreadExecutor();
    /** Events for the library that came before it was ready. */
    private final List<JSONObject> waiting = new ArrayList<>();

    private Store store;
    private FrameLayout root;
    private WebView library;
    private Game game;
    private boolean ready, alive, active, stay, picking, choosing, declined, led, noted, bare; // bare: the shelf hides the bar at the bottom. choosing: Android asks which home screen to use. led: homeFirst. noted: Android was asked for notifications
    private volatile boolean kid;
    private int covered;                              // so often, another screen has come in front of this one
    private final Gate gate = new Gate();             // every connection of a page from another site leads through it
    private int through;                              // the door that the web engine uses for it now. 0: none
    private long beat;                                // up to when the time of the children is counted
    private final Runnable pulse = this::pulse;
    private String asked = "";                        // the way in which Android was asked for a parent
    private JSONObject rules;                         // what parents have set, as the shelf saved it last
    private Sound sound;
    private int light;                                // how bright the screen is in kid mode, in percent. 0: as the device has it
    private Exit exit;                                // the way out, while it is open
    private boolean trying, over, proving, tasting;   // a parent tries the way out before the first lock. A parent has unlocked, and the shelf does not know it yet. Android's own question belongs to the way out. A parent chooses how bright it shall be
    private TextView hint;                            // a word about the volume buttons
    private long pressed = -1;                        // when the volume button went down that is held now
    private int level = -1;                           // the volume then, until the number pad has opened
    private boolean ours;                             // and whether this app has kept that press to itself
    private final Runnable way = this::way, longer = () -> hint(getString(R.string.keep_holding), 2600), unhint = () -> hint(null, 0), shut = this::shut;
    private long gone = -5000;                        // when a parent has left for another place of the device
    /** Time that the children have spent in other apps, and that the shelf has not heard of. */
    private static final Map<String, Long> late = new HashMap<>();
    private static WeakReference<Main> latest = new WeakReference<>(null);
    private static volatile boolean watched, front;   // this app is in front, in kid mode. This app is in front
    private static volatile long answered;
    static { watch(); }
    private View trouble;                             // the notice that the library does not open
    private int rate;
    private String lost;                              // a game that crashed, until the library knows
    private View fullView;                            // a part of a page that asked for the full screen
    private WebChromeClient.CustomViewCallback fullDone;
    private ValueCallback<Uri[]> chosen;
    private byte[] toWrite;
    private float sideX = -1, sideY;                  // where a swipe for the menu began
    private long swiped;
    private boolean swallow;
    private AlertDialog asking;                       // a question about the game in front, from the app or from the game itself
    private final List<JsResult> questions = new ArrayList<>();       // those of pages that came while the number pad was open
    private final Set<View> windows = Collections.newSetFromMap(new WeakHashMap<>());      // of the web engine, where the volume buttons are known already

    private static final class Game {
        String id, charset = "utf-8";
        boolean own, apart, shown, site, begun;       // apart: a parent opened it with the search, and it remembers nothing for the kids. site: a website that parents allow. begun: a page of it is there
        String only = "", at = "", blocked = "", say = "", why = "";     // the sites that were allowed when its page began, this page, the last one that did not open, and what to say on the next page. why: that this was why the last one did not open
        boolean failed;                               // a page of it did not come just now, and it is about to go back from there
        int boxes;                                    // questions of its pages that came right after each other
        long replied;                                 // when the last one of them got its answer
        long asked;                                   // when it was asked for its menu, 0 as soon as it has answered
        Store.Pack pack;
        WebView view;
        ScriptHandler layer;
        int turn = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED;
    }

    // ---------- the life of the app ----------

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(null);
        watched = Guard.kid(this);
        boolean fresh = Guard.began(this);
        if (Guard.broken(this)) let();
        latest = new WeakReference<>(this);
        choosing = Boolean.TRUE.equals(getLastNonConfigurationInstance());
        sound = new Sound(this, this::held);
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
        String agent;
        try {
            agent = WebSettings.getDefaultUserAgent(this);
            if (!WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT) || !WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) { noEngine(false); return; }
        } catch (RuntimeException e) { noEngine(true); return; }
        // Developer tools only on devices where somebody switched on USB debugging.
        WebView.setWebContentsDebuggingEnabled(Settings.Global.getInt(getContentResolver(), Settings.Global.ADB_ENABLED, 0) == 1);
        // The games' own offline worker is not needed here, the app keeps the games.
        ServiceWorkerController.getInstance().setServiceWorkerClient(new ServiceWorkerClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebResourceRequest r) { return Store.missing(); }
        });
        store = new Store(this, agent);
        writer.execute(store::tidy);
        byte[] id = Store.bytes(new File(getFilesDir(), LOST));
        if (id != null) { lost = Store.text(id); deleteFile(LOST); }    // the app has ended itself (watch), because this game hung
        JSONObject lib = Store.state(this), k = lib == null ? null : lib.optJSONObject("kid");
        if (k != null && k.optBoolean("on") && k.optBoolean("stay") && !Guard.kid(this) && Guard.tried(this) == 0) try {
            Store.state(this, lib.put("kid", k.put("stay", false)));     // the settings of another device: here, nobody has tried the way out yet
        } catch (JSONException e) { throw new IllegalStateException(e); }
        remember(lib);
        stay = kid && k != null && k.optBoolean("stay");                // from the first moment on, before the library is there

        root = new FrameLayout(this);
        root.setBackgroundColor(getColor(R.color.back));
        setContentView(root);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowManager.LayoutParams p = getWindow().getAttributes();
            p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS;
            getWindow().setAttributes(p);
            root.setOnApplyWindowInsetsListener((v, in) -> {
                // Games get the whole screen except the camera hole. The library stays clear of the bars. Both make room for the keyboard.
                Insets a = in.getInsets(playing() ? WindowInsets.Type.displayCutout() : WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                v.setPadding(a.left, a.top, a.right, Math.max(a.bottom, in.getInsets(WindowInsets.Type.ime()).bottom));
                return WindowInsets.CONSUMED;
            });
        }
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::backKey);
        root.addOnLayoutChangeListener((v, l, t, r, b, ol, ot, or, ob) -> edges());
        openLibrary();
        if (saved == null && fresh) arrived(getIntent());               // not the same game again after it has brought the app down
        if (choosing) later("area");                                    // where the parent was
    }

    /**
     * With another home screen, Android 10 may also change its bar, and then starts all windows anew. That happens while a parent
     * chooses, so the new window has to know about it.
     */
    @SuppressWarnings("deprecation") @Override public Object onRetainNonConfigurationInstance() { return choosing; }

    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        if (store != null) arrived(i);
    }

    /** A game's icon on the home screen, or an address shared from another browser. */
    private void arrived(Intent i) {
        if (i == null || i.getAction() == null) return;
        if (i.getAction().equals(Home.ACTION)) { if (kid && playing()) leave(true, ""); }
        else if (i.getAction().equals(Watch.BACK)) {                    // from another app that is not on the list of the parents
            String from = i.getStringExtra("from");
            if (from != null) Guard.weak(this, false);                  // Android lets the shelf come to the front, so this lock holds
            ui.postDelayed(sure, 1500);
            if (kid && from != null && !from.isEmpty()) later("strayed", "n", Apps.name(this, from));
        }
        else if (i.getAction().equals("play") && i.getStringExtra("id") != null) later("launch", "id", i.getStringExtra("id"));
        else if (i.getAction().equals(Intent.ACTION_SEND) && i.getStringExtra(Intent.EXTRA_TEXT) != null && !kid) {
            if (playing()) leave(true, "");
            later("shared", "text", i.getStringExtra(Intent.EXTRA_TEXT));
        }
    }

    /** The shelf has come over the list of open apps, but Android can still show that one and give it every tap. Then the home screen ends it. */
    private final Runnable sure = () -> { if (active && Watch.on() && !hasWindowFocus() && exit == null && Guard.isHome(this)) Guard.go(this, Guard.homes().addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION)); };

    /** Back from the settings: the web engine may be there now. */
    @Override protected void onRestart() {
        super.onRestart();
        if (store == null) recreate();
    }

    @Override protected void onResume() {
        super.onResume();
        active = front = true;
        watched = Guard.kid(this);
        if (store == null || root == null) return;
        Watch.front(true);
        sound.listen(true);
        if (playing()) { game.view.onResume(); game.view.requestFocus(); bars(false); }
        beat = SystemClock.elapsedRealtime();
        pulse();
        if (choosing) ui.postDelayed(decided, 500);     // a window that Android starts anew behind its question is resumed too, for a moment
        held();
    }

    /** Another app is in front: stop the game and show its menu, so that nobody comes back into a running fight. */
    @Override protected void onPause() {
        super.onPause();
        tick(true);
        active = watched = front = false;
        covered++;
        ui.removeCallbacks(pulse);
        released();
        if (!proving) shut();
        sound.listen(false);
        Watch.front(false);
        if (!playing() || picking) return;
        rest();
        game.view.onPause();
    }

    /** The game stands still behind its menu. */
    private void rest() {
        if (!playing()) return;
        Game g = game;
        long at = g.asked = SystemClock.uptimeMillis();
        g.view.evaluateJavascript("window.__shelfPlay&&(__shelfPlay.state().open||__shelfPlay.menu())", r -> { if (g.asked == at) g.asked = 0; });
    }

    @Override public void onWindowFocusChanged(boolean on) {
        super.onWindowFocusChanged(on);
        if (!on) windows(false);
        if (on && playing()) bars(false);
        // Android asks before it holds the device in this app, in front of this window. "No thanks" is not up to the children.
        if (on && ready) ui.postDelayed(() -> { if (hasWindowFocus()) { stay(); held(); } }, 700);
    }

    @Override protected void onDestroy() {
        if (latest.get() == this) latest = new WeakReference<>(null);
        close();
        if (library != null) library.destroy();
        library = null;
        lanes.shutdown();
        writer.shutdown();
        super.onDestroy();
    }

    private boolean playing() { return game != null && game.shown; }

    /** A notice in place of the shelf, with buttons: a text and what it does, in turns. The device is never held behind one. */
    private View notice(int text, Object... buttons) {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        box.setBackgroundColor(getColor(R.color.back));
        box.setClickable(true);
        int gap = (int) (28 * getResources().getDisplayMetrics().density);
        box.setPadding(gap, gap, gap, gap);
        TextView say = new TextView(this);
        say.setText(text);
        say.setTextSize(18);
        say.setGravity(Gravity.CENTER);
        say.setPadding(0, 0, 0, gap);
        box.addView(say);
        for (int i = 0; i < buttons.length; i += 2) {
            Button go = new Button(this);
            go.setText((int) buttons[i]);
            go.setAllCaps(false);
            Runnable then = (Runnable) buttons[i + 1];
            go.setOnClickListener(v -> let(then));                       // once more: right after a start it was too early
            box.addView(go, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        }
        let();
        return box;
    }

    /** Games and pages need Android's own web engine. It is separate from Chrome, but it can be too old, or somebody has switched it off. */
    private void noEngine(boolean none) {
        String engine = "com.google.android.webview";
        boolean off = false;
        for (String p : new String[] { "com.android.webview", engine }) try { if (none && !getPackageManager().getApplicationInfo(p, 0).enabled) { off = true; engine = p; } } catch (PackageManager.NameNotFoundException ignored) { /* the other one, then */ }
        Uri u = Uri.parse(off ? "package:" + engine : "market://details?id=" + engine), site = Uri.parse("https://play.google.com/store/apps/details?id=" + engine);
        Runnable fix = off ? () -> Guard.go(this, new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, u)) : () -> Guard.go(this, new Intent(Intent.ACTION_VIEW, u), new Intent(Intent.ACTION_VIEW, site));
        setContentView(notice(off ? R.string.engine_off : R.string.too_old, off ? R.string.switch_on : R.string.update, fix, R.string.home_screen, (Runnable) this::out));
    }

    // ---------- the library ----------

    private void openLibrary() {
        ready = alive = false;
        store.chooseScreens();
        WebView w = library = view(null);
        w.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return store.forLibrary(r.getUrl()); }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) { if (r.isForMainFrame()) noShelf(v); }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { gone(v); return true; }
        });
        WebViewCompat.addWebMessageListener(w, "shelfHost", Collections.singleton("https://" + Store.APP_HOST), (v, m, from, top, reply) -> { if (v == library) hear(m.getData()); });
        root.addView(w, 0, new FrameLayout.LayoutParams(FILL, FILL));
        if (playing()) w.setVisibility(View.INVISIBLE);
        w.loadUrl("https://" + Store.APP_HOST + "/shelf.html");
        // New screens from the site that never answer: go back to the ones this app came with.
        ui.postDelayed(() -> { if (w == library && !alive && store.screensFail()) reopen(); }, 12_000);
        ui.postDelayed(() -> { if (!alive) noShelf(w); }, 20_000);
    }

    /**
     * A new shelf in place of the old one, as soon as nothing of that one is left. Else an older web engine goes on with the same
     * process. If that one still waits for the answer to a question of a page that is gone, it is deaf to every touch.
     */
    private void reopen() {
        if (library != null) remove(library);
        library = null;
        ready = false;
        ui.postDelayed(() -> { if (library == null && !isDestroyed()) openLibrary(); }, 200);
    }

    /** Not even those: another program keeps the web engine from showing them, most likely the parental controls of the device. */
    private void noShelf(WebView w) {
        if (w != library || ready || trouble != null || playing()) return;
        trouble = notice(R.string.no_shelf, R.string.again, (Runnable) () -> { calm(); reopen(); }, R.string.home_screen, (Runnable) this::out);
        root.addView(trouble, new FrameLayout.LayoutParams(FILL, FILL));
    }

    private void calm() {
        if (trouble != null) root.removeView(trouble);
        trouble = null;
    }

    private void hear(String text) {
        JSONObject m;
        try { m = new JSONObject(text); } catch (JSONException e) { return; }
        String id = m.optString("id"), v = m.optString("v"), url = m.optString("url");
        switch (m.optString("cmd")) {
            case "hello": hello(); break;
            case "save":
                JSONObject lib = m.optJSONObject("lib");
                if (lib == null) break;
                if (!alive) { alive = true; store.screensWork(); ui.postDelayed(this::works, 10_000); }
                if (over) over = still(lib);
                remember(lib);
                writer.execute(() -> Store.state(this, lib));
                break;
            case "get": lanes.execute(() -> get(id, v, m.optLong("z"))); break;
            case "drop": store.drop(id); tell("dropped", "id", id); break;
            case "keep": lanes.execute(() -> { String css = store.keep(url); ui.post(() -> tell("kept", "url", url, "text", css)); }); break;
            case "play": play(m, true); break;
            case "open": play(m, false); break;
            case "app": app(m.optString("p"), m.optLong("left", -1), true); break;
            case "apps": lanes.execute(() -> { JSONArray all = Apps.all(this); ui.post(() -> tell("installed", "list", all)); }); break;
            case "front":
                if (playing()) leave(true, "");
                if (!active) Watch.back();            // another app is in front
                if (m.optBoolean("hush")) Sound.hush(this);
                break;
            case "tip": tip(m.optString("text")); break;
            case "stay": stay = m.optBoolean("on") && !over; stay(); if (!stay) Guard.hold(this, false); held(); break;
            case "try":                               // the way out, before the device is locked for the first time
                trying = m.optBoolean("on");
                if (m.optBoolean("none")) { Guard.tried(this, 2); held(); }
                break;
            case "level":                             // a parent chooses how loud and how bright it shall be, and hears and sees it. Without "light": no longer
                tasting = m.has("light");
                sound.taste(m.optInt("loud", -1));
                dim(tasting ? m.optInt("light") : kid ? light : 0);
                break;
            case "home": home(m.optBoolean("on")); break;
            case "free": let(); Guard.free(this); stay(); held(); break;
            case "unlock": unlock(m.optString("how")); break;
            case "page": page(m.optString("name")); break;
            case "pin": pin(id, m.optString("name")); break;
            case "link": link(Uri.parse(url)); break;
            case "check":                             // what is known about a site, before a parent allows it
                List<Gate.Service> ask = services(m.optJSONArray("ask"));
                lanes.execute(() -> { String why = gate.look(host(url), ask); ui.post(() -> tell("checked", "url", url, "why", why)); });
                break;
            case "safety": safety(); break;
            case "quit": moveTaskToBack(true); break;
            default: break;
        }
    }

    private void hello() {
        String engine = "", version = "";
        int code = 0;
        PackageInfo web = WebViewCompat.getCurrentWebViewPackage(this);
        if (web != null) engine = "Chromium " + web.versionName;
        try {
            PackageInfo me = getPackageManager().getPackageInfo(getPackageName(), 0);
            version = me.versionName;
            code = (int) (Build.VERSION.SDK_INT >= 28 ? me.getLongVersionCode() : me.versionCode);
        } catch (PackageManager.NameNotFoundException ignored) { /* this app is always there */ }
        float hz = 60;
        for (Display.Mode m : getWindowManager().getDefaultDisplay().getSupportedModes()) hz = Math.max(hz, m.getRefreshRate());
        boolean pins = Build.VERSION.SDK_INT >= 26 && getSystemService(ShortcutManager.class).isRequestPinShortcutSupported();
        over = trying = tasting = false;              // this page starts with what is on the disk, where kid mode is off by now, and nobody is trying anything on it yet
        sound.taste(-1);
        dim(kid ? light : 0);
        tell("state", "kind", "android", "name", getString(R.string.app_name), "ver", version, "code", code, "needs", Store.NEEDS, "engine", engine, "hz", Math.round(hz), "app", store.screens, "pins", pins,
                "have", new JSONObject(store.have), "lib", Store.state(this), "live", game == null ? null : game.id, "guard", 2, "gate", WebViewFeature.isFeatureSupported(WebViewFeature.PROXY_OVERRIDE) ? 1 : 0, "apart", WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE) ? 1 : 0, "apps", Apps.can());
        ready = true;
        calm();
        held();
        outside("", 0, true);
        for (JSONObject e : waiting) tell(e);
        waiting.clear();
        report();
    }

    /** The parts of the settings that matter here. */
    private void remember(JSONObject lib) {
        JSONObject k = lib == null ? null : lib.optJSONObject("kid"), s = lib == null ? null : lib.optJSONObject("set");
        boolean was = kid;
        rules = k;
        kid = k != null && k.optBoolean("on");
        gate.rules(rules(kid, k == null ? null : k.optJSONArray("hosts"), lib == null ? null : lib.optJSONObject("gate")));
        if (active) watched = kid;
        Guard.kid(this, kid);
        Guard.power(this, k == null || k.optBoolean("power", true));
        sound.rule(k);
        Watch.loud(k);
        if (Apps.keep(k) && kid && active && ready) { if (locked()) Guard.apps(this); stay(); }
        light = k == null ? 0 : k.optInt("light");
        if (!tasting) dim(kid ? light : 0);
        rate = s == null ? 0 : s.optInt("rate");
        if (kid != was && library != null) library.getSettings().setDisabledActionModeMenuItems(kid ? NO_SHARING : 0);
    }

    // ---------- for parents ----------

    static List<String> list(JSONArray some) {
        List<String> all = new ArrayList<>();
        for (int i = 0; some != null && i < some.length(); i++) all.add(some.optString(i));
        return all;
    }

    private static List<Gate.Service> services(JSONArray some) {
        List<Gate.Service> all = new ArrayList<>();
        for (int i = 0; some != null && i < some.length(); i++) {
            JSONObject a = some.optJSONObject(i), signs = a == null ? null : a.optJSONObject("s");
            if (signs == null) continue;
            Gate.Service s = new Gate.Service(a.optString("u"), a.optBoolean("main"), a.optBoolean("h2"));
            for (Iterator<String> k = signs.keys(); k.hasNext(); ) { String sign = k.next(); s.signs.put(sign, signs.optString(sign)); }
            all.add(s);
        }
        return all;
    }

    /** The rules of the gate, as web.js in browser/shelf writes them. Without any, only the list of the parents counts. */
    private static Gate.Rules rules(boolean kid, JSONArray hosts, JSONObject g) {
        Gate.Rules r = new Gate.Rules();
        r.key = kid + "" + hosts + g;
        r.kid = kid;
        r.reach = kid ? 0 : 3;
        r.hosts.addAll(list(hosts));
        if (g == null) return r;
        if (kid) r.reach = Math.min(2, g.optInt("reach"));
        r.home = g.optBoolean("home");
        r.plain = g.optBoolean("plain");
        r.ok.addAll(list(g.optJSONArray("ok")));
        r.trust.addAll(list(g.optJSONArray("trust")));
        JSONObject no = g.optJSONObject("no");
        if (no != null) for (Iterator<String> k = no.keys(); k.hasNext(); ) { String why = k.next(); r.no.put(why, list(no.optJSONArray(why))); }
        JSONArray to = g.optJSONArray("to");
        for (int i = 0; to != null && i < to.length(); i++) { List<String> t = list(to.optJSONArray(i)); if (t.size() == 2) r.to.add(t.toArray(new String[0])); }
        r.ask.addAll(services(g.optJSONArray("ask")));
        return r;
    }

    private static boolean web(Uri u) { return "https".equals(u.getScheme()) || "http".equals(u.getScheme()); }
    private static String bare(String url) { return url.split("#", 2)[0]; }
    private static String host(String url) { return String.valueOf(Uri.parse(url).getHost()); }
    /** Why this address must not fill the screen, as far as that is known without a look at the network. */
    private String closed(String url) { String why = gate.page(host(url)); return why == null ? "" : why; }

    /** Pages from other sites go through the gate, the shelf and its own games do not need it. */
    private void through(boolean on, Runnable then) {
        int door = 0;
        if (on) try { door = gate.port(); } catch (IOException e) { leave(false, "web"); return; }
        if (door == through || !WebViewFeature.isFeatureSupported(WebViewFeature.PROXY_OVERRIDE)) { then.run(); return; }
        through = door;
        if (on) ProxyController.getInstance().setProxyOverride(new ProxyConfig.Builder().addProxyRule("127.0.0.1:" + door).removeImplicitRules().build(), ui::post, then);
        else ProxyController.getInstance().clearProxyOverride(ui::post, then);
    }

    /** A page was on its way that must not open. The page before it stays, or the shelf says what happened. */
    private void blocked(Game g, Uri u, String why) {
        if (g != game) return;
        gate.count(u.getHost(), why);
        g.blocked = u.toString();
        g.why = "";
        tell("blocked", "id", g.id, "url", g.blocked, "why", why, "gone", !g.begun);
        if (g.begun) g.view.evaluateJavascript(LAYER + "blocked(" + JSONObject.quote(g.blocked) + "," + JSONObject.quote(why) + ")", null); else leave(false, "");
    }

    /** How safe the device itself is, for the page with the safety check. */
    private void safety() {
        ConnectivityManager net = getSystemService(ConnectivityManager.class);
        LinkProperties link = Build.VERSION.SDK_INT < 28 ? null : net.getLinkProperties(net.getActiveNetwork());
        String names = link == null || Build.VERSION.SDK_INT < 28 ? null : link.getPrivateDnsServerName();
        tell("safety", "patch", Build.VERSION.SECURITY_PATCH, "dns", names == null ? "" : names, "sdk", Build.VERSION.SDK_INT, "secure", Guard.secure(this));
    }

    /** The library counts how long the children play (browser/shelf/parents.js), and says when the time is up. */
    private void tick(boolean end) {
        long now = SystemClock.elapsedRealtime(), ms = now - beat;
        beat = now;
        Map<String, Integer> stopped = gate.stopped();
        if (ready && kid && !stopped.isEmpty()) tell("stopped", "n", new JSONObject(stopped));
        if (ready && kid && active) tell("tick", "ms", ms, "id", playing() ? game.id : "", "now", time(), "end", end);
    }

    private void pulse() {
        ui.removeCallbacks(pulse);
        tick(false);
        // Without the focus, Android's own question may still be open. Under the full lock it never asks, so that one closes at once.
        if (hasWindowFocus() || stay && Guard.owner(this)) stay();
        ui.postDelayed(pulse, TICK);
    }

    /** The time from the network, if Android knows it: somebody may have set the clock of the device. */
    private static long time() {
        if (Build.VERSION.SDK_INT >= 33) try { return SystemClock.currentNetworkTimeClock().millis(); } catch (RuntimeException ignored) { /* not since the last start */ }
        return System.currentTimeMillis();
    }

    /** The same for the time in another app (Watch). What the shelf does not hear now, it hears later, a minute at a time. */
    static void outside(String app, long ms, boolean end) {
        Main m = latest.get();
        if (!app.isEmpty()) late.merge(app, ms, Long::sum);
        if (m == null || !m.ready || !m.kid) return;
        for (Map.Entry<String, Long> e : late.entrySet()) for (long left = e.getValue(), now = time(); ; left -= 60_000) {
            boolean last = left <= 60_000;
            m.tell("tick", "ms", Math.min(left, 60_000), "id", "app:" + e.getKey(), "now", now, "end", end && last);
            if (last) break;
        }
        late.clear();
    }

    /** Tell the library how firmly the device is held, and what else could prove that a parent is here. */
    void held() {
        if (!ready) return;
        rebar();
        JSONArray ways = new JSONArray();
        boolean secure = Guard.secure(this);
        if (secure) ways.put("device");
        if (Guard.ask(this, "parents") != null) ways.put("parents");
        tell("hold", "held", locked() || Watch.on(), "home", Guard.isHome(this), "owner", Guard.owner(this), "secure", secure, "ways", ways, "sdk", Build.VERSION.SDK_INT, "tried", Guard.tried(this), "vol", sound.now(),
                "seen", Apps.seen(this), "notes", getSystemService(NotificationManager.class).areNotificationsEnabled(), "weak", Guard.weak(this), "users", Apps.users(this), "lack", Apps.lack(this));
    }

    // ---------- other apps ----------

    /** The children open an app that parents allow. It opens only while somebody looks after them there. */
    private void app(String p, long left, boolean first) {
        Intent i = Apps.allowed(this, p) ? Apps.start(this, p, false) : null;
        if (i == null || !active || !Watch.on() && !first) { tell("noapp", "p", p, "gone", i == null); held(); return; }
        if (!Watch.on()) { stay(); ui.postDelayed(() -> app(p, left, false), 900); return; }
        Watch.opening(p, left < 0 ? -1 : left * 1000);
        // Under the full lock, the app then ends together with the permission to be open.
        Bundle how = Build.VERSION.SDK_INT >= 28 && Guard.owner(this) ? ActivityOptions.makeBasic().setLockTaskEnabled(true).toBundle() : null;
        try { startActivity(i, how); } catch (RuntimeException e) { tell("noapp", "p", p, "gone", false); }
    }

    /** Is this app in front? Android may show another one beside it: then the display is split. */
    static boolean front() { return front; }
    static boolean split() { Main m = latest.get(); return m != null && m.isInMultiWindowMode(); }

    // ---------- the ways out ----------

    static Main running() { return latest.get(); }

    /**
     * A web engine that hangs completely holds up this app as well, and then no button leads out. So in kid mode the app ends itself
     * after half a minute without a sign of life, or as soon as Android has noticed. Android starts it again in the same place, still
     * held, and there the buttons work. It counts by itself and does not look at a clock: while the device sleeps, or Android has put
     * the app to sleep, nothing counts.
     */
    private static void watch() {
        Handler ui = new Handler(Looper.getMainLooper());
        Thread t = new Thread(() -> {
            long asked = 0;
            for (int silent = 0; ; ) {
                int pause = silent < 3000 ? 1000 : 200;
                SystemClock.sleep(pause);
                if (answered == asked) {
                    long now = ++asked;
                    ui.post(() -> answered = now);
                    silent = 0;
                } else if (!watched && !Watch.on()) silent = 0;
                else if (((silent += pause) > 30_000 || silent > 3000 && blamed(latest.get())) && answered != asked) restart(latest.get());
            }
        }, "watch");
        t.setDaemon(true);
        t.start();
    }

    /**
     * Android has noticed that the app does not respond, and is about to ask whether to close it. A child who says yes is out. And if
     * somebody says "wait" shortly before the app ends, Android goes on asking for ever. So the app has to be faster.
     */
    private static boolean blamed(Main m) {
        try {
            if (m == null || !m.locked() && !Watch.on()) return false;
            List<ActivityManager.ProcessErrorStateInfo> all = m.getSystemService(ActivityManager.class).getProcessesInErrorState();
            for (int i = 0; all != null && i < all.size(); i++) {
                if (all.get(i).pid != Process.myPid() || all.get(i).condition != ActivityManager.ProcessErrorStateInfo.NOT_RESPONDING) continue;
                SystemClock.sleep(100);               // until its question is there. It goes away together with the app, but only if it has come before
                return true;
            }
        } catch (RuntimeException ignored) { /* no answer from Android: then after half a minute */ }
        return false;
    }

    private static void restart(Main m) {
        Game g = m == null ? null : m.game;
        if (g != null && g.shown) try (OutputStream o = m.openFileOutput(LOST, MODE_PRIVATE)) { o.write(g.id.getBytes(StandardCharsets.UTF_8)); } catch (IOException ignored) { /* then nobody hears which game it was */ }
        Process.killProcess(Process.myPid());
    }

    /**
     * In kid mode the volume buttons belong to the parents. A short press changes the volume only as far as they allow it, and
     * holding one opens the way out, over everything and without asking any page. The time counts from the press itself, however
     * late this app hears of it: a busy one may have been told only after the button is up again, and one that has just started
     * again itself may find it held.
     */
    private boolean volume(KeyEvent e) {
        int k = e.getKeyCode();
        if (k == KeyEvent.KEYCODE_VOLUME_MUTE) return sound.ruled() && !sound.keys();
        if (k != KeyEvent.KEYCODE_VOLUME_UP && k != KeyEvent.KEYCODE_VOLUME_DOWN || !kid && !trying) return false;
        long down = e.getDownTime();
        boolean first = down != pressed;
        if (e.getAction() == KeyEvent.ACTION_UP) {
            released();
            if (!first && level >= 0 && !e.isCanceled() && e.getEventTime() - down >= HOLD) way();
            return ours;
        }
        if (first) {
            released();
            pressed = down;
            level = sound.level();
            ours = trying || exit != null || sound.ruled();              // else it does what it always does
            if (exit == null) { ui.postAtTime(longer, down + 900); ui.postAtTime(way, down + HOLD); }
        }
        if (exit != null || trying || !sound.ruled()) return ours || exit != null;
        if (sound.keys()) sound.step(k == KeyEvent.KEYCODE_VOLUME_UP ? 1 : -1);
        if (first || sound.keys() && e.getEventTime() - e.getDownTime() < 900) hint(sound.keys() ? getString(R.string.volume, sound.now()) : getString(R.string.volume_off), sound.keys() ? 1500 : 3500);
        return true;
    }

    private void released() { pressed = -1; ui.removeCallbacks(longer); ui.removeCallbacks(way); }

    @Override public boolean dispatchKeyEvent(KeyEvent e) { return volume(e) || exit != null && exit.typed(e) || super.dispatchKeyEvent(e); }

    /** A few words at the top, from the app itself and not from a page. */
    private void hint(String text, long ms) {
        ui.removeCallbacks(unhint);
        if (hint != null && text == null) root.removeView(hint);
        if (text == null) { hint = null; return; }
        if (hint == null) {
            float dp = getResources().getDisplayMetrics().density;
            hint = new TextView(this);
            hint.setTextColor(getColor(R.color.back));
            hint.setTextSize(15);
            hint.setTypeface(Typeface.DEFAULT_BOLD);
            hint.setGravity(Gravity.CENTER);
            hint.setPadding((int) (18 * dp), (int) (11 * dp), (int) (18 * dp), (int) (11 * dp));
            GradientDrawable shape = new GradientDrawable();
            shape.setColor(getColor(R.color.lime));
            shape.setCornerRadius(22 * dp);
            hint.setBackground(shape);
            FrameLayout.LayoutParams p = new FrameLayout.LayoutParams(WRAP, WRAP, Gravity.TOP | Gravity.CENTER_HORIZONTAL);
            p.setMargins((int) (14 * dp), (int) (18 * dp), (int) (14 * dp), 0);
            root.addView(hint, p);
        }
        hint.setText(text);
        ui.postDelayed(unhint, ms);
    }

    /** The number pad for parents. Whoever has opened it can go back, so it is no way to disturb a game for long. */
    private void way() {
        if (exit != null || root == null || !active) return;
        hint(null, 0);
        if (level >= 0) sound.set(level);             // holding the button has not changed the volume
        level = -1;
        unask();
        windows(true);
        rest();
        noKeyboard();
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_ALT_FOCUSABLE_IM);          // and none can come: a field of the page behind it may still be chosen
        exit = new Exit(this, trying ? R.string.try_code : R.string.enter_code, new Exit.Door() {
            @Override public int check(String code) { return Guard.check(Main.this, rules, code); }
            @Override public void open(Exit e) { parent(e); }
            @Override public void close() { shut(); }
        });
        JSONArray others = rules == null ? null : rules.optJSONArray("ways");
        for (int i = 0; others != null && i < others.length(); i++) {
            String how = others.optString(i);
            if (Guard.ask(this, how) != null && (!how.equals("device") || Guard.secure(this))) exit.also(how.equals("device") ? R.string.use_lock : R.string.use_controls, () -> { proving = true; unlock(how); });
        }
        root.addView(exit, new FrameLayout.LayoutParams(FILL, FILL));
        exit.requestFocus();
        onUserInteraction();
    }

    /**
     * The web engine has windows of its own, for the list of a drop-down field or a calendar. They get the keys while they are open,
     * so the volume buttons have to mean the same there. "close": the number pad would open behind them.
     * (Before Android 10 no app can find these windows. There, the back key closes them first.)
     */
    private void windows(boolean close) {
        if (Build.VERSION.SDK_INT < 29 || !active) return;
        for (View v : WindowInspector.getGlobalWindowViews()) {
            if (v == getWindow().getDecorView() || !v.isShown()) continue;
            if (windows.add(v)) v.addOnUnhandledKeyEventListener((w, e) -> volume(e));
            if (!close) continue;
            long now = SystemClock.uptimeMillis();
            MotionEvent beside = MotionEvent.obtain(now, now, MotionEvent.ACTION_OUTSIDE, 0, 0, 0);          // a tap beside it
            v.dispatchTouchEvent(beside);
            beside.recycle();
        }
    }

    /** A parent is here. */
    private void parent(Exit e) {
        if (trying) { trying = false; Guard.tried(this, 1); shut(); tell("tried"); held(); return; }
        Guard.tried(this, 1);
        e.ask(getString(R.string.what_now), stay ? getString(R.string.unlock_it, getString(R.string.device)) : getString(R.string.kid_off), (Runnable) () -> release(false),
                getString(R.string.parents_area), (Runnable) () -> {
                    shut();
                    aside();
                    WebView w = library;
                    knock(event("area"), () -> { if (w == library) anew(); later("area"); });
                }, getString(R.string.back_to_kids), shut);
    }

    /** A parent leaves the game. One that has not answered since the number pad opened hangs, and would hang the next time too. */
    private void aside() {
        if (!playing()) return;
        if (game.asked > 0 && SystemClock.uptimeMillis() - game.asked > 1500) end(); else leave(true, "");
    }

    private void shut() {
        ui.removeCallbacks(shut);
        if (exit == null) return;
        root.removeView(exit);
        exit = null;
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_ALT_FOCUSABLE_IM);
        for (JsResult r : questions) answer(r, null);
        questions.clear();
        if (playing()) game.view.requestFocus(); else if (library != null) library.requestFocus();
    }

    /** Nobody uses the number pad: it goes away again. */
    @Override public void onUserInteraction() {
        if (exit == null) return;
        ui.removeCallbacks(shut);
        ui.postDelayed(shut, 60_000);
    }

    /**
     * Kid mode ends, and the device is free. All of it happens here, because the shelf may be the one that hangs. It only hears
     * about it. "all": sent from a computer (Free), so the PIN is gone too.
     */
    void release(boolean all) {
        boolean leave = stay || all;
        over = true;
        try { writer.submit(() -> Guard.release(this, all)).get(3, TimeUnit.SECONDS); } catch (ExecutionException | InterruptedException | TimeoutException | RejectedExecutionException e) { Guard.release(this, all); }
        stay = trying = false;
        let();
        if (store == null) return;
        remember(Store.state(this));
        shut();
        aside();
        WebView w = library;
        knock(event("released", "all", all), () -> { if (w == library) anew(); });
        if (leave) out();
    }

    /** What the shelf saves until it has heard that kid mode is over. */
    private static boolean still(JSONObject lib) {
        JSONObject k = lib.optJSONObject("kid");
        if (k == null || !k.optBoolean("on")) return false;
        try { k.put("on", false); } catch (JSONException e) { throw new IllegalStateException(e); }
        return true;
    }

    /** How bright this window is, in percent. 0: as the device has it. */
    private void dim(int percent) {
        WindowManager.LayoutParams p = getWindow().getAttributes();
        float want = percent <= 0 ? WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE : Math.max(5, Math.min(100, percent)) / 100f;
        if (p.screenBrightness == want) return;
        p.screenBrightness = want;
        getWindow().setAttributes(p);
    }

    /** Tell the shelf something and wait for its answer. No answer: it hangs, or it has ended together with a game and is a new one by now. */
    private void knock(JSONObject e, Runnable silent) {
        if (library == null) { silent.run(); return; }          // a new one is on its way
        WebViewRenderProcess p = process(library);
        boolean[] there = { false };
        library.evaluateJavascript("window.shelf&&shelf.on(" + e + ")", r -> there[0] = true);
        ui.postDelayed(() -> {
            if (there[0]) return;
            // The end of the full lock takes this activity with it. The next one may have come so soon that its shelf is in the process that hangs.
            if (isDestroyed()) stop(p); else if (trouble == null) silent.run();
        }, 4000);
    }

    /** The shelf hangs, most likely because a game does: often both live in one process of the web engine. That process ends, and the shelf starts again (gone). */
    private void anew() {
        WebView w = library;
        if (w == null) return;
        ready = false;
        stop(process(w));
        ui.postDelayed(() -> { if (w == library) { close(); reopen(); } }, 3000);
    }

    /** The process of the web engine that shows this page, or null. */
    private static WebViewRenderProcess process(WebView v) { return WebViewFeature.isFeatureSupported(WebViewFeature.GET_WEB_VIEW_RENDERER) ? WebViewCompat.getWebViewRenderProcess(v) : null; }

    private static void stop(WebViewRenderProcess p) { if (p != null && WebViewFeature.isFeatureSupported(WebViewFeature.WEB_VIEW_RENDERER_TERMINATE)) p.terminate(); }

    /** Back to the shelf. The game is over, even if it hangs. */
    private void end() {
        WebViewRenderProcess p = process(game.view);
        leave(false, "");
        stop(p);
    }

    /** Ask Android itself whether a parent is here. */
    private void unlock(String how) {
        asked = how;
        Intent i = Guard.ask(this, how);
        guest(i);
        try { if (i != null) { startActivityForResult(i, UNLOCK); return; } } catch (RuntimeException ignored) { /* said below */ }
        guest(null);
        proved(false);
    }

    private void guest(Intent i) { if (locked() || Watch.on()) Guard.guest(this, i); }

    /** Android's answer goes to whoever has asked. */
    private void proved(boolean ok) {
        proving = false;
        if (exit == null) tell("unlocked", "how", asked, "ok", ok);
        else if (ok) parent(exit);
        else exit.say(getString(R.string.no_proof));
    }

    /** The home button leads here, also after a restart, or no longer. */
    private void home(boolean on) {
        Guard.offerHome(this, on);
        if (!on || Guard.isHome(this)) { stay(); held(); return; }
        let(() -> {
            choosing = true;                          // the answer is looked up in onResume
            // To the question somebody can say "Don't ask again", and then Android says no by itself. The list in its settings always opens.
            try { startActivityForResult(Build.VERSION.SDK_INT >= 29 && !declined ? getSystemService(RoleManager.class).createRequestRoleIntent(RoleManager.ROLE_HOME) : new Intent(Settings.ACTION_HOME_SETTINGS), HOME); } catch (RuntimeException e) { choosing = false; Guard.offerHome(this, false); held(); }
        });
    }

    private final Runnable decided = this::decided;

    /** Android's question is over. */
    private void decided() {
        if (!active || !choosing) return;
        choosing = false;
        declined = !Guard.isHome(this);
        if (declined) Guard.offerHome(this, false);
        held();
    }

    /** Is a parent just choosing the home screen, because of the switch in here? Android opens the new one at once, and it has to lead back to that switch. */
    static boolean asks() { Main m = latest.get(); return m != null && m.choosing; }

    /**
     * Android 11 refuses a home screen over a pinned app only after it has opened it, if that one does not run yet. The home button
     * then ends at the old home screen of the device. And after an update, the one of this app does not run. So it opens once before
     * the pin, and leads back here. For the same reason it opens before children may go to other apps: only the home screen that has
     * started last may call the shelf back (Watch.shelf). So it starts anew if the other one has done so since.
     */
    private boolean homeFirst() { return led = !led && (Home.running == 0 || Home.old) && Guard.isHome(this) && Guard.go(this, Guard.homes().addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION)); }

    /** A place outside of this app: the home screen, or a page of Android's settings. */
    private void page(String name) {
        if (name.equals("leave")) { out(); return; }
        gone = SystemClock.uptimeMillis();
        let(() -> visit(name));
    }

    private void visit(String name) {
        Uri me = Uri.parse("package:" + getPackageName());
        switch (name) {
            case "parents": Guard.go(this, new Intent("android.settings.SUPERVISION_SETTINGS"), new Intent(Settings.ACTION_SETTINGS)); break;
            case "network": Guard.go(this, new Intent(Settings.ACTION_WIRELESS_SETTINGS), new Intent(Settings.ACTION_SETTINGS)); break;
            case "seen": Guard.go(this, new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS, me), new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS), new Intent(Settings.ACTION_SECURITY_SETTINGS)); break;
            case "me": Guard.go(this, new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, me)); break;
            case "notes":                             // Android asks twice at most, then it says no by itself. The page in its settings always opens
                if (Build.VERSION.SDK_INT >= 33 && !noted) { noted = true; requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, NOTES); }
                else Guard.go(this, new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()).putExtra("app_package", getPackageName()).putExtra("app_uid", Process.myUid()), new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, me));
                break;
            default: Guard.go(this, new Intent(DevicePolicyManager.ACTION_SET_NEW_PASSWORD), new Intent(Settings.ACTION_SECURITY_SETTINGS));
        }
    }

    @Override public void onRequestPermissionsResult(int what, String[] some, int[] results) { held(); }

    /** A parent wants to use the device for a moment. The home button, or a tap on the icon of this app, leads back and holds it again. */
    private void out() {
        gone = SystemClock.uptimeMillis();
        Home.old = true;
        let(() -> { if (!Guard.go(this, Guard.launcher(this))) moveTaskToBack(true); });
    }

    private void get(String id, String v, long size) {
        long[] told = {0};
        String why = store.get(id, v, size, n -> {
            long now = SystemClock.uptimeMillis();
            if (now - told[0] < 120) return;
            told[0] = now;
            ui.post(() -> tell("part", "id", id, "n", n));
        });
        ui.post(() -> { if (why.isEmpty()) tell("got", "id", id, "v", v); else tell("miss", "id", id, "v", v, "why", why); });
    }

    private static JSONObject event(String name, Object... more) {
        JSONObject e = new JSONObject();
        try {
            e.put("ev", name);
            for (int i = 0; i < more.length; i += 2) e.put((String) more[i], more[i + 1]);
        } catch (JSONException x) { throw new IllegalArgumentException(x); }
        return e;
    }

    private void tell(String name, Object... more) { tell(event(name, more)); }

    private void tell(JSONObject e) { if (library != null) library.evaluateJavascript("window.shelf&&shelf.on(" + e + ")", null); }

    private void later(String name, Object... more) { if (ready) tell(name, more); else waiting.add(event(name, more)); }

    // ---------- games ----------

    private WebView view(String profile) {
        WebView w = new WebView(this);
        boolean fromTheWeb = profile != null;
        // Pages from other sites live in a profile of their own, away from the saves of the games. And where a parent has signed in, the kids are not.
        if (fromTheWeb && WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE)) WebViewCompat.setProfile(w, profile);
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setGeolocationEnabled(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setSupportZoom(false);
        s.setTextZoom(100);
        s.setNeedInitialFocus(false);                 // else a page comes back with its first field chosen and the keyboard open
        s.setDisabledActionModeMenuItems(kid ? NO_SHARING : 0);          // the menu over chosen text leads to other apps
        if (fromTheWeb) s.setUserAgentString(s.getUserAgentString().replace("; wv)", ")").replace("Version/4.0 ", ""));
        w.setBackgroundColor(getColor(R.color.back));
        w.setOverScrollMode(View.OVER_SCROLL_NEVER);
        if (Build.VERSION.SDK_INT >= 26) w.setDefaultFocusHighlightEnabled(false);          // with a keyboard or a controller, Android would lay a white veil over the whole page
        w.setWebChromeClient(new Chrome());
        // A long press selects text and takes the finger away from the game. Allow it only in text fields.
        w.setOnLongClickListener(v -> w.getHitTestResult().getType() != WebView.HitTestResult.EDIT_TEXT_TYPE);
        w.setHapticFeedbackEnabled(false);
        if (Build.VERSION.SDK_INT >= 27) w.setTextClassifier(TextClassifier.NO_OP);        // no "open" or "call" next to chosen text
        return w;
    }

    private void play(JSONObject m, boolean own) {
        String id = m.optString("id");
        JSONObject cfg = m.optJSONObject("cfg") == null ? new JSONObject() : m.optJSONObject("cfg");
        try { cfg.put("swipe", getPackageManager().hasSystemFeature(PackageManager.FEATURE_TOUCHSCREEN)); } catch (JSONException ignored) { /* then the other hint is shown */ }
        if (game != null && game.id.equals(id) && game.apart == m.optBoolean("apart") && !m.optBoolean("fresh")) {
            // A page from another site goes on with the list that the parents have now. "to": the page it wanted is on it now.
            boolean same = own || game.only.equals(only(cfg));
            if (!same) layer(game, cfg);
            Game g = game;
            boolean to = m.optBoolean("to") || !own && !closed(String.valueOf(g.view.getUrl())).isEmpty();
            through(!own, () -> { if (g == game) { if (to) g.view.loadUrl(m.optString("url")); else if (!same) g.view.reload(); } });
            show();
            return;
        }
        close();
        Game g = new Game();
        g.id = id;
        g.own = own;
        g.apart = m.optBoolean("apart");
        Uri u;
        if (own) {
            try { g.pack = store.open(id, m.optString("v")); } catch (IOException e) { store.drop(id); tell("dropped", "id", id); tell("back", "id", id, "live", false, "why", "web"); return; }
            u = Uri.parse(Store.SITE + Uri.encode(m.optString("p"), "/"));
            if (!m.optString("cs").isEmpty()) g.charset = m.optString("cs");
        } else u = Uri.parse(m.optString("url"));
        if (!web(u)) return;
        String no = own ? null : gate.begin(u.getHost());
        if (no != null && !no.isEmpty()) { tell("back", "id", id, "live", false, "why", ""); tell("blocked", "id", id, "url", u.toString(), "why", no, "gone", true); return; }
        shut();

        WebView w = g.view = view(own ? null : g.apart ? "parents" : "web");
        g.site = cfg.has("site");
        if (g.site) {                                 // a page to read, not a game: two fingers make it bigger
            w.getSettings().setSupportZoom(true);
            w.getSettings().setBuiltInZoomControls(true);
            w.getSettings().setDisplayZoomControls(false);
        }
        if (!own && kid && Build.VERSION.SDK_INT >= 26) w.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
        if (!own) w.setDownloadListener((url, agent, name, type, size) -> { if (g == game) { if (g.begun) tip(getString(R.string.no_download)); else leave(false, "web"); } });
        layer(g, cfg);
        WebViewCompat.addWebMessageListener(w, "shelfHost", from(g), (v, data, from, top, reply) -> { if (top && g == game) hearGame(g, data.getData()); });
        w.setWebViewClient(new GameClient(g));
        root.addView(w, new FrameLayout.LayoutParams(FILL, FILL));
        game = g;
        if (own) { through(false, () -> { }); w.loadUrl(u.toString()); } else {
            lanes.execute(() -> gate.decide(u.getHost()));                 // the page waits for this anyway
            through(true, () -> { if (g == game) w.loadUrl(u.toString()); });
        }
        show();
    }

    /** The part of its settings that may be another one while a page is open: what parents have changed, or the next search. */
    private static String only(JSONObject cfg) { return cfg.optString("only") + cfg.optString("known") + cfg.optString("site"); }

    private static Set<String> from(Game g) { return Collections.singleton(g.own ? "https://" + Store.HOST : "*"); }

    /** What comes in front of every page of this game: the play layer with its settings. */
    private void layer(Game g, JSONObject cfg) {
        if (g.layer != null) g.layer.remove();
        g.only = only(cfg);
        g.layer = WebViewCompat.addDocumentStartJavaScript(g.view, "self.__shelfCfg=" + cfg + ";\n" + Store.text(store.screen("play.js")), from(g));
    }

    private void hearGame(Game g, String text) {
        JSONObject m;
        try { m = new JSONObject(text == null ? "" : text); } catch (JSONException e) { return; }
        // These are harmless, so pages from other sites may send them too.
        switch (m.optString("cmd")) {
            case "leave": leave(true, ""); return;
            case "ask":                               // about the page that did not open, or ("here") about this one
                String page = m.optBoolean("here") ? String.valueOf(g.view.getUrl()) : g.blocked;
                if (!page.isEmpty()) { leave(true, ""); tell("ask", "id", g.id, "url", page, "why", closed(page)); }
                return;
            case "frame": tell("blocked", "id", g.id, "url", m.optString("url"), "why", closed(m.optString("url")), "part", true); return;
            case "about": if (g.site) tell("about", "id", g.id, "title", m.optString("title"), "pic", m.optString("pic")); return;
            case "pref":
                if (m.optString("key").equals("rate")) { rate = m.optInt("value"); smooth(); }
                tell("pref", "key", m.optString("key"), "value", m.opt("value"));
                return;
            case "turn": g.turn = turn(m.optString("way")); if (g.shown) setRequestedOrientation(g.turn); return;
            default: if (!g.own) return;
        }
        if (m.optString("cmd").equals("share") && !kid) {
            Intent i = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_SUBJECT, m.optString("title")).putExtra(Intent.EXTRA_TEXT, m.optString("text"));
            startActivity(Intent.createChooser(i, null));
        } else if (m.optString("cmd").equals("file")) lanes.execute(() -> keepFile(m.optString("name"), m.optString("type"), m.optString("data")));
    }

    private static int turn(String way) {
        switch (way) {
            case "landscape": return ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE;
            case "landscape-primary": return ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE;
            case "landscape-secondary": return ActivityInfo.SCREEN_ORIENTATION_REVERSE_LANDSCAPE;
            case "portrait": return ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT;
            case "portrait-primary": return ActivityInfo.SCREEN_ORIENTATION_PORTRAIT;
            case "portrait-secondary": return ActivityInfo.SCREEN_ORIENTATION_REVERSE_PORTRAIT;
            default: return ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED;
        }
    }

    /** Put the game in front, new or as it was left. */
    private void show() {
        Game g = game;
        tick(false);
        g.shown = true;
        mute(g, false);
        noKeyboard();                                 // it was open for the search, and nobody else closes it once the library is out of sight
        g.view.setVisibility(View.VISIBLE);
        g.view.onResume();
        g.view.requestFocus();
        g.view.evaluateJavascript(LAYER + "wake()", null);
        if (library != null) { library.setVisibility(View.INVISIBLE); library.onPause(); }
        dress();
    }

    /** Back to the library. The game sleeps behind it, so that it can go on at once, unless it is over. */
    private void leave(boolean live, String why) {
        Game g = game;
        if (g == null) return;
        tick(false);
        g.shown = false;
        mute(g, true);
        unask();
        endFull();
        g.view.evaluateJavascript(LAYER + "sleep()", null);
        g.view.setVisibility(View.INVISIBLE);
        g.view.onPause();
        noKeyboard();
        if (!live) close();
        shelf();
        tell("back", "id", g.id, "live", live, "why", why);
    }

    /** The play layer stops the sound of a game. A page can have parts that it does not reach. */
    private static void mute(Game g, boolean on) { if (WebViewFeature.isFeatureSupported(WebViewFeature.MUTE_AUDIO)) WebViewCompat.setAudioMuted(g.view, on); }

    private void noKeyboard() { getSystemService(InputMethodManager.class).hideSoftInputFromWindow(root.getWindowToken(), 0); }

    private void shelf() {
        if (library != null) { library.setVisibility(View.VISIBLE); library.onResume(); library.requestFocus(); }
        dress();
    }

    private void close() {
        Game g = game;
        game = null;
        unask();
        if (g == null) return;
        endFull();
        remove(g.view);
        if (!g.own) gate.shut();
        if (g.pack != null) writer.execute(g.pack::close);
    }

    private void remove(WebView w) {
        root.removeView(w);
        w.destroy();
    }

    /** The engine of a page is gone: a crash, or Android needed the memory. */
    private void gone(WebView v) {
        if (game != null && v == game.view) {
            boolean shown = game.shown;
            lost = game.id;
            close();
            if (shown) shelf();
        } else if (v == library) reopen();
        else v.destroy();
        ui.postDelayed(this::report, 500);
    }

    private void report() {
        if (!ready || lost == null) return;
        tell("back", "id", lost, "live", false, "why", "crash");
        lost = null;
    }

    private final class GameClient extends WebViewClient {
        private final Game g;
        GameClient(Game g) { this.g = g; }

        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            if (g.own) return store.forGame(g.pack, g.charset, r);
            Uri u = r.getUrl();
            String wants = r.getRequestHeaders().get("Accept");
            if (!web(u) || !r.isForMainFrame() && (wants == null || !wants.contains("text/html"))) return null;       // not a page. The gate looks at it all the same
            if (r.isForMainFrame()) gate.begin(u.getHost());
            String why = gate.decide(u.getHost());
            if (why.isEmpty()) return null;
            // Here a page can be stopped before it begins, however it was called: a link, a script, a form. "No content" leaves the page before it as it is.
            if (r.isForMainFrame()) { ui.post(() -> blocked(g, u, why)); return empty(204, ""); }
            // A part of the page from another site. Nothing of it is fetched, and the play layer in it says why (play.js).
            gate.count(u.getHost(), why);
            return empty(200, why);
        }

        private WebResourceResponse empty(int code, String why) { return new WebResourceResponse("text/html", "utf-8", code, code == 200 ? "OK" : "No Content", Collections.emptyMap(), new ByteArrayInputStream((code == 200 ? "<!DOCTYPE html><html data-shelf=\"" + why + "\">" : "").getBytes(StandardCharsets.UTF_8))); }

        /** The last word: whatever way a page came here, one that is not allowed does not stay. */
        @Override public void onPageStarted(WebView v, String url, Bitmap icon) {
            if (g.own || g != game) return;
            gate.next();
            Uri u = Uri.parse(url);
            String why = web(u) ? closed(url) : "";
            if (why.isEmpty()) { g.at = bare(url); return; }
            v.stopLoading();
            g.begun = false;
            ui.post(() -> blocked(g, u, why));
        }

        @Override public void onPageCommitVisible(WebView v, String url) {
            g.begun = true;
            if (!g.own) v.setBackgroundColor(Color.WHITE);          // many simple pages name no ground of their own, and their words are black. Until a page comes, it is as dark as the shelf
            if (g == game && !g.why.isEmpty()) blocked(g, Uri.parse(g.blocked), g.why); else if (g == game && !g.say.isEmpty()) tip(g.say);
            g.say = "";
        }

        /** The web engine also says that about a page that was stopped before it came. */
        @Override public void onPageFinished(WebView v, String url) { if (g == game && !g.own && g.begun && web(Uri.parse(url)) && bare(url).equals(g.at)) tell("went", "id", g.id, "url", url, "title", v.getTitle()); }

        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            if (!r.isForMainFrame()) return false;
            if (g != game) return true;               // just closed
            Uri u = r.getUrl();
            if (!g.own) {
                if (!web(u)) return true;
                // Where a page leads on to another one, this is the only place that hears of it, and it must not wait for the network. If nobody knows that site yet, the gate looks at it on the way (onReceivedError).
                String why = gate.begin(u.getHost());
                if (why == null || why.isEmpty()) return false;
                ui.post(() -> blocked(g, u, why));
                return true;
            }
            if (String.valueOf(u.getHost()).equals(Store.HOST)) {
                if (Store.find(g.pack, u) != null) return false;
                leave(true, "");                      // the link to the Arcade Shelf in a game leads to this library, not to the site
            } else link(u);
            return true;
        }

        @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
            if (!r.isForMainFrame() || g != game) return;
            Uri u = r.getUrl();
            String why = g.own || !web(u) ? "" : closed(u.toString());      // then it was the gate that has not let it through
            if (!g.begun && why.isEmpty() && String.valueOf(e.getDescription()).contains("NETWORK_CHANGED")) { v.loadUrl(u.toString()); return; }       // the device has just found its Wi-Fi: once more
            if (!g.begun) { if (why.isEmpty()) leave(false, "web"); else blocked(g, u, why); return; }
            if (!g.site && why.isEmpty()) { leave(false, "web"); return; }
            if (g.failed) return;                     // the web engine can say it twice, but it goes back only once
            g.failed = true;
            ui.postDelayed(() -> {                    // one bad link does not end the visit
                g.failed = false;
                if (g != game) return;
                if (bare(String.valueOf(v.getUrl())).equals(bare(u.toString()))) { undo(v, u, why); return; }
                // Google Safe Browsing stops a page before it takes the place of the one on the screen. Then there is nothing to go back from.
                v.evaluateJavascript("location.protocol", at -> {
                    if (g != game) return;
                    if (String.valueOf(at).contains("chrome-error")) undo(v, u, why);
                    else if (why.isEmpty()) tip(getString(R.string.no_page));
                    else blocked(g, u, why);
                });
            }, 400);
        }

        /** From the web engine's own page about an error back to the one before, which then says what has happened (onPageCommitVisible). */
        private void undo(WebView v, Uri u, String why) {
            if (!v.canGoBack()) { if (why.isEmpty()) leave(false, "web"); else { g.begun = false; blocked(g, u, why); } return; }
            if (why.isEmpty()) g.say = getString(R.string.no_page); else { g.blocked = u.toString(); g.why = why; }
            v.goBack();
        }

        /** Google Safe Browsing, on devices with Google Play. A parent gets its red page, for kids the page closes at once (onReceivedError). */
        @RequiresApi(27) @Override public void onSafeBrowsingHit(WebView v, WebResourceRequest r, int threat, SafeBrowsingResponse answer) {
            if (!kid) { super.onSafeBrowsingHit(v, r, threat, answer); return; }
            gate.bad(String.valueOf(r.getUrl().getHost()));
            answer.backToSafety(false);
        }

        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { gone(v); return true; }
    }

    // ---------- back ----------

    @SuppressWarnings("deprecation") @Override public void onBackPressed() { backKey(); }      // Android 12 and older

    /** Some phones send their own back swipe as well: the same finger must not open the menu and close it again. */
    private void backKey() { if (SystemClock.uptimeMillis() - swiped > 600) back(); }

    /**
     * In full screen, Android's back swipe only brings its bars at first and needs a second one. A game needs one that works at once:
     * from the left or right side of the screen, near the top. The rest of both sides belongs to the game, thumbs often start there.
     */
    @Override public boolean dispatchTouchEvent(MotionEvent e) {
        float dp = getResources().getDisplayMetrics().density, wide = getWindow().getDecorView().getWidth();
        switch (e.getActionMasked()) {
            case MotionEvent.ACTION_DOWN:
                swallow = false;
                boolean side = e.getX() < 26 * dp || e.getX() > wide - 26 * dp;
                sideX = playing() && exit == null && side && e.getY() < getWindow().getDecorView().getHeight() * .35f ? e.getX() : -1;
                sideY = e.getY();
                break;
            case MotionEvent.ACTION_MOVE: case MotionEvent.ACTION_UP:       // on a busy phone a quick swipe arrives without any steps in between
                if (sideX < 0) break;
                float in = Math.abs(e.getX() - sideX), off = Math.abs(e.getY() - sideY);
                boolean end = e.getActionMasked() == MotionEvent.ACTION_UP || off > 48 * dp || e.getEventTime() - e.getDownTime() > 700;
                if (in > 60 * dp && in > off * 2 && e.getEventTime() - e.getDownTime() <= 700) {
                    end = swallow = true;
                    swiped = SystemClock.uptimeMillis();
                    MotionEvent stop = MotionEvent.obtain(e);          // the game must not believe that the finger is still down
                    stop.setAction(MotionEvent.ACTION_CANCEL);
                    super.dispatchTouchEvent(stop);
                    stop.recycle();
                    back();
                }
                if (end) sideX = -1;
                break;
            case MotionEvent.ACTION_POINTER_DOWN: case MotionEvent.ACTION_CANCEL: sideX = -1; break;
            default: break;
        }
        return swallow || super.dispatchTouchEvent(e);
    }

    private void back() {
        if (exit != null) { shut(); return; }
        if (fullView != null) { endFull(); return; }
        if (!playing()) {
            WebView w = library;
            if (ready) knock(event("backkey"), () -> { if (w == library && active && !playing()) stuck(null); }); else moveTaskToBack(true);
            return;
        }
        Game g = game;
        // While a busy game has not answered the last press, one more must not close the menu again that the last one is about to open.
        String press = (g.asked == 0 ? "" : "__shelfPlay.state().open||") + "__shelfPlay.menu(" + (g.site && g.view.canGoBack()) + ")";
        long at = g.asked = SystemClock.uptimeMillis();
        g.view.evaluateJavascript("window.__shelfPlay?" + press + ":false", r -> {
            if (g.asked == at) g.asked = 0;
            if ("true".equals(r)) { if (g == game) unask(); } else if (g == game && g.shown) stuck(g);
        });
        ui.postDelayed(() -> { if (g.asked == at && g == game && g.shown) stuck(g); }, 1500);
    }

    /** One question at a time. It goes away as soon as the game answers or is left, or it would take the next press of the back key. */
    private void unask() {
        AlertDialog d = asking;
        asking = null;
        if (d != null && d.isShowing()) d.cancel();
    }

    /** The page does not answer: a game in an endless loop, a page without the menu, or (null) the shelf itself. */
    private void stuck(Game g) {
        if (asking != null && asking.isShowing() || exit != null) return;
        AlertDialog.Builder b = question().setMessage(R.string.no_answer).setPositiveButton(R.string.wait, null).setNegativeButton(g == null ? R.string.open_again : R.string.to_the_shelf, (d, w) -> {
            if (g == null) anew(); else if (g == game) end();
        });
        if (kid) b.setNeutralButton(R.string.for_parents, (d, w) -> way());
        asking = b.show();
    }

    /** What a page gets for its question: these words, "" for a plain "OK", or null for "no". From here on it counts how soon it asks again (enough). */
    private void answer(JsResult r, String text) {
        if (game != null) game.replied = SystemClock.elapsedRealtime();
        if (text == null) r.cancel(); else if (r instanceof JsPromptResult) ((JsPromptResult) r).confirm(text); else r.confirm();
    }

    /** A question in a window of its own. The volume buttons go to that window then, and mean the same there. */
    private AlertDialog.Builder question() { return new AlertDialog.Builder(this).setOnKeyListener((d, k, e) -> volume(e)); }

    // ---------- the window ----------

    private void dress() {
        boolean play = playing();
        if (play) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        setRequestedOrientation(play ? game.turn : ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
        bars(!play);
        smooth();
        edges();
        root.requestApplyInsets();
    }

    /**
     * On a large screen Android has a bar with apps at the bottom, always (Android 12 to 14) or after a swipe. Where only the home
     * screen holds the children (Watch), they could open every one of them from the shelf for a moment. So the shelf goes without it.
     */
    private boolean bare() { return Build.VERSION.SDK_INT >= 32 && kid && Watch.on() && getResources().getConfiguration().smallestScreenWidthDp >= 600; }
    private void rebar() { if (!playing() && bare != bare()) bars(true); }
    /** A folding phone becomes a tablet while the shelf is open. */
    @Override public void onConfigurationChanged(Configuration c) { super.onConfigurationChanged(c); rebar(); }

    @SuppressWarnings("deprecation") private void bars(boolean on) {
        bare = on && bare();
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c == null) return;
            // Android 11 forgets this with every change of the window (dress, smooth, dim, way), and then takes the first touch for itself, to show the bars. It keeps the older flag.
            if (Build.VERSION.SDK_INT == 30) getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
            c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            if (on) c.show(bare ? WindowInsets.Type.statusBars() : WindowInsets.Type.systemBars()); else c.hide(WindowInsets.Type.systemBars());
            if (bare) c.hide(WindowInsets.Type.navigationBars());
        } else getWindow().getDecorView().setSystemUiVisibility(on ? 0 : View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION);
    }

    /** Games run at the highest speed of the screen, or at 60 to save battery. The library leaves the choice to Android. */
    @SuppressWarnings("deprecation") private void smooth() {
        Display d = getWindowManager().getDefaultDisplay();
        Display.Mode now = d.getMode(), best = now;
        for (Display.Mode m : d.getSupportedModes()) {
            if (m.getPhysicalWidth() != now.getPhysicalWidth() || m.getPhysicalHeight() != now.getPhysicalHeight()) continue;
            float a = m.getRefreshRate(), b = best.getRefreshRate();
            if (rate == 60 ? Math.abs(a - 60) < Math.abs(b - 60) : a > b) best = m;
        }
        WindowManager.LayoutParams p = getWindow().getAttributes();
        p.preferredDisplayModeId = playing() ? best.getModeId() : 0;
        getWindow().setAttributes(p);
        if (Build.VERSION.SDK_INT >= 35 && playing()) game.view.setRequestedFrameRate(rate == 60 ? 60 : View.REQUESTED_FRAME_RATE_CATEGORY_HIGH);
    }

    /** Thumbs often start at the edge of the screen. In a game, Android must not take them for its own swipes. */
    private void edges() {
        if (Build.VERSION.SDK_INT < 29) return;
        int w = root.getWidth(), h = root.getHeight(), side = (int) (44 * getResources().getDisplayMetrics().density);
        List<Rect> mine = new ArrayList<>();
        if (playing()) { mine.add(new Rect(0, 0, side, h)); mine.add(new Rect(w - side, 0, w, h)); }
        root.setSystemGestureExclusionRects(mine);
    }

    // ---------- what pages may ask of the device ----------

    private void link(Uri u) {
        if (!web(u) && !"mailto".equals(u.getScheme())) return;
        if (kid) { if (playing()) tip(getString(R.string.kid_link)); return; }
        try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (ActivityNotFoundException e) { say(getString(R.string.no_browser)); }
    }

    private void tip(String text) {
        if (!active && Watch.on()) Toast.makeText(getApplicationContext(), text, Toast.LENGTH_LONG).show();       // another app is in front
        else if (game != null) game.view.evaluateJavascript(LAYER + "tip(" + JSONObject.quote(text) + ")", null);
    }
    private void say(String text) { if (playing()) tip(text); else tell("toast", "text", text); }

    /** Hold the device in this app, or let it go. Android calls it screen pinning, and with the full lock "lock task mode". Leaving needs the PIN in the library. */
    private void stay() {
        if (!stay || Guard.broken(this)) { let(); return; }
        if (trouble != null || !active || SystemClock.uptimeMillis() - gone < 2000) return;
        boolean owner = Guard.owner(this), open = Apps.open(this);           // the device may have been handed over just now, while it was only pinned
        if (open && !Watch.on() && homeFirst()) return;
        if (open || owner && Apps.any(this)) Watch.start(this); else if (Watch.on()) Watch.stop(this);
        if (open) { unpin(); return; }                // a pinned app lets nobody into another one. So the shelf comes back instead (Watch)
        if (locked() && (!owner || getSystemService(ActivityManager.class).getLockTaskModeState() == ActivityManager.LOCK_TASK_MODE_LOCKED)) return;
        try {
            if (owner) { unpin(); Guard.hold(this, true); } else if (Build.VERSION.SDK_INT == 30 && homeFirst()) return;
            startLockTask();
        } catch (RuntimeException ignored) { /* not offered on this device */ }
    }

    /** The shelf runs. If it had let go of the device because of many crashes, it holds it again. */
    private void works() {
        boolean again = Guard.broken(this) && active;
        Guard.works(this);
        if (again) { pulse(); held(); }
    }

    /** Only until this app is in front again. */
    private void unpin() { if (locked()) try { stopLockTask(); Guard.loose(this); } catch (RuntimeException ignored) { /* then it was held by somebody else */ } }
    private void let() { Watch.stop(this); unpin(); rebar(); }

    /**
     * Lets the device go and opens another screen. Since Android 12 it is let go of a moment after this app has asked for it, and until
     * then Android refuses every other screen, without a word. So if none has come in front of the shelf, it tries once more.
     */
    private void let(Runnable then) {
        let();
        boolean soon = locked();
        int was = covered;
        then.run();
        if (soon) again(then, was, 5);
    }
    private void again(Runnable then, int was, int more) {
        ui.postDelayed(() -> {
            if (covered != was || isDestroyed()) return;
            if (!locked()) then.run(); else if (more > 1) again(then, was, more - 1);
        }, 200);
    }

    private boolean locked() { return Guard.locked(this); }

    /** Give one game its own icon on the home screen, made from its picture. */
    private void pin(String id, String name) {
        if (Build.VERSION.SDK_INT < 26) return;
        byte[] b = store.read(id, "card.webp");
        Bitmap card = b == null ? null : BitmapFactory.decodeByteArray(b, 0, b.length);
        Icon icon = Icon.createWithResource(this, R.mipmap.ic_launcher);
        if (card != null) {
            int side = Math.min(card.getWidth(), card.getHeight()), x = (card.getWidth() - side) / 2, y = (card.getHeight() - side) / 2;
            Bitmap square = Bitmap.createBitmap(432, 432, Bitmap.Config.ARGB_8888);
            new Canvas(square).drawBitmap(card, new Rect(x, y, x + side, y + side), new Rect(0, 0, 432, 432), new Paint(Paint.FILTER_BITMAP_FLAG));
            icon = Icon.createWithAdaptiveBitmap(square);
        }
        Intent start = new Intent(this, Main.class).setAction("play").putExtra("id", id);
        getSystemService(ShortcutManager.class).requestPinShortcut(new ShortcutInfo.Builder(this, "game-" + id).setShortLabel(name.isEmpty() ? id : name).setIcon(icon).setIntent(start).build(), null);
    }

    /** A picture or a file a game made. Runs on a worker thread. */
    private void keepFile(String name, String type, String data) {
        String safe = name.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_");
        byte[] b;
        try { b = Base64.decode(data, Base64.DEFAULT); } catch (IllegalArgumentException e) { return; }
        if (Build.VERSION.SDK_INT < 29) {             // older Android: the person picks the place, among all the files. That is not for children
            ui.post(() -> {
                if (kid) { tip(getString(R.string.not_saved)); return; }
                toWrite = b;
                picking = true;
                try { startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type).putExtra(Intent.EXTRA_TITLE, safe), WRITE_FILE); } catch (ActivityNotFoundException e) { picking = false; tip(getString(R.string.not_saved)); }
            });
            return;
        }
        boolean picture = type.startsWith("image/");
        String place = (picture ? Environment.DIRECTORY_PICTURES : Environment.DIRECTORY_DOWNLOADS) + "/" + getString(R.string.app_name);
        ContentValues c = new ContentValues();
        c.put(MediaStore.MediaColumns.DISPLAY_NAME, safe);
        c.put(MediaStore.MediaColumns.MIME_TYPE, type);
        c.put(MediaStore.MediaColumns.RELATIVE_PATH, place);
        Uri u = null;
        boolean done = false;
        try {
            u = getContentResolver().insert(picture ? MediaStore.Images.Media.EXTERNAL_CONTENT_URI : MediaStore.Downloads.EXTERNAL_CONTENT_URI, c);
            done = u != null && write(u, b);
        } catch (RuntimeException ignored) { /* said below */ }
        if (!done && u != null) getContentResolver().delete(u, null, null);
        String say = done ? getString(R.string.saved, place) : getString(R.string.not_saved);
        ui.post(() -> tip(say));
    }

    private boolean write(Uri u, byte[] b) {
        try (OutputStream out = getContentResolver().openOutputStream(u)) { if (out == null) return false; out.write(b); return true; } catch (IOException e) { return false; }
    }

    @Override protected void onActivityResult(int what, int result, Intent data) {
        picking = false;
        if (what == UNLOCK) { guest(null); proved(result == RESULT_OK); }
        if (what == PICK_FILE && chosen != null) { chosen.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data)); chosen = null; }
        if (what == WRITE_FILE && toWrite != null) {
            boolean done = result == RESULT_OK && data != null && data.getData() != null && write(data.getData(), toWrite);
            toWrite = null;
            if (!done && result == RESULT_OK) tip(getString(R.string.not_saved));
        }
    }

    private void endFull() {
        if (fullView == null) return;
        root.removeView(fullView);
        fullView = null;
        if (fullDone != null) fullDone.onCustomViewHidden();
        fullDone = null;
    }

    private final class Chrome extends WebChromeClient {
        @Override public void onShowCustomView(View v, CustomViewCallback done) {
            if (fullView != null || exit != null) { done.onCustomViewHidden(); return; }
            fullView = v;
            fullDone = done;
            root.addView(v, new FrameLayout.LayoutParams(FILL, FILL));
            v.requestFocus();
        }

        @Override public void onHideCustomView() { endFull(); }
        @Override public void onCloseWindow(WebView w) { if (game != null && w == game.view) leave(false, ""); }
        /** Nothing of the device. Only films that are protected against copying may play, as in every browser. */
        @Override public void onPermissionRequest(PermissionRequest r) {
            for (String what : r.getResources()) if (what.equals(PermissionRequest.RESOURCE_PROTECTED_MEDIA_ID)) { r.grant(new String[] { what }); return; }
            r.deny();
        }

        @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> answer, FileChooserParams what) {
            if (kid) return false;                    // the files of the parents are not for the children
            if (chosen != null) chosen.onReceiveValue(null);
            chosen = answer;
            picking = true;
            try { startActivityForResult(what.createIntent(), PICK_FILE); } catch (ActivityNotFoundException e) { chosen = null; picking = false; return false; }
            return true;
        }

        /**
         * A page from another site that asks again as soon as it has its answer wants to scare or to hold somebody. After three such questions nobody
         * sees the next ones. Each of them waits a second for its "no", or a page that asks without end would keep the whole device busy.
         */
        private boolean enough(JsResult r) {
            Game g = game;
            if (g == null || g.own || exit != null) return false;
            if (SystemClock.elapsedRealtime() - g.replied > 3000) g.boxes = 0;
            if (++g.boxes <= 3) return false;
            ui.postDelayed(() -> answer(r, null), 1000);
            return true;
        }

        @Override public boolean onJsAlert(WebView v, String url, String text, JsResult r) { return enough(r) || ask(text, r, false); }
        @Override public boolean onJsConfirm(WebView v, String url, String text, JsResult r) { return enough(r) || ask(text, r, true); }
        @Override public boolean onJsBeforeUnload(WebView v, String url, String text, JsResult r) { r.confirm(); return true; }

        @Override public boolean onJsPrompt(WebView v, String url, String text, String value, JsPromptResult r) {
            if (enough(r)) return true;
            if (exit != null) return questions.add(r);
            EditText field = new EditText(Main.this);
            field.setInputType(InputType.TYPE_CLASS_TEXT);
            field.setText(value);
            if (kid) { field.setCustomSelectionActionModeCallback(NO_MENU); field.setCustomInsertionActionModeCallback(NO_MENU); }
            unask();
            asking = question().setMessage(text).setView(field).setPositiveButton(android.R.string.ok, (d, w) -> answer(r, field.getText().toString()))
                    .setNegativeButton(android.R.string.cancel, (d, w) -> answer(r, null)).setOnCancelListener(d -> answer(r, null)).show();
            return true;
        }

        private boolean ask(String text, JsResult r, boolean choice) {
            if (exit != null) return questions.add(r);                 // a page that asks without end must not cover the number pad. It waits, and stands still meanwhile
            AlertDialog.Builder b = question().setMessage(text).setPositiveButton(android.R.string.ok, (d, w) -> answer(r, "")).setOnCancelListener(d -> answer(r, null));
            if (choice) b.setNegativeButton(android.R.string.cancel, (d, w) -> answer(r, null));
            unask();
            asking = b.show();
            return true;
        }
    }
}
