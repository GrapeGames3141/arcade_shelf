package com.thearcadeshelf.app;

import android.app.Activity;
import android.app.ActivityManager;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.ShortcutInfo;
import android.content.pm.ShortcutManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Insets;
import android.graphics.Paint;
import android.graphics.Rect;
import android.graphics.drawable.Icon;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.MediaStore;
import android.provider.Settings;
import android.text.InputType;
import android.util.Base64;
import android.view.Display;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.view.inputmethod.InputMethodManager;
import android.webkit.JsPromptResult;
import android.webkit.JsResult;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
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

import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import androidx.webkit.WebViewRenderProcess;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * The gaming browser on Android: one web view with the library and, over it, one with the running game.
 *
 * Nothing is decided here. The library page (browser/shelf) says what to fetch and what to start; this class does what
 * a page cannot do. The messages between them are listed in browser/README.md.
 */
public final class Main extends Activity {
    private static final int FILL = ViewGroup.LayoutParams.MATCH_PARENT, PICK_FILE = 1, WRITE_FILE = 2;
    private static final String LAYER = "window.__shelfPlay&&__shelfPlay.";

    private final Handler ui = new Handler(Looper.getMainLooper());
    private final ExecutorService lanes = Executors.newFixedThreadPool(6), writer = Executors.newSingleThreadExecutor();
    /** Events for the library that came before it was ready. */
    private final List<JSONObject> waiting = new ArrayList<>();

    private Store store;
    private FrameLayout root;
    private WebView library;
    private Game game;
    private boolean ready, alive, active, kid, stay, picking;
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

    private static final class Game {
        String id, host, charset = "utf-8";
        boolean own, shown;
        long asked;                                   // when it was asked for its menu, 0 as soon as it has answered
        Store.Pack pack;
        WebView view;
        int turn = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED;
    }

    // ---------- the life of the app ----------

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(null);
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
        String agent;
        try {
            agent = WebSettings.getDefaultUserAgent(this);
            if (!WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT) || !WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) { tooOld(); return; }
        } catch (RuntimeException e) { tooOld(); return; }      // no web engine at all
        // Developer tools only on devices where somebody switched on USB debugging.
        WebView.setWebContentsDebuggingEnabled(Settings.Global.getInt(getContentResolver(), Settings.Global.ADB_ENABLED, 0) == 1);
        // The games' own offline worker is not needed here, the app keeps the games.
        ServiceWorkerController.getInstance().setServiceWorkerClient(new ServiceWorkerClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebResourceRequest r) { return Store.missing(); }
        });
        store = new Store(this, agent);
        writer.execute(store::tidy);
        remember(store.state());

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
        if (saved == null) arrived(getIntent());
    }

    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        if (store != null) arrived(i);
    }

    /** A game's icon on the home screen, or an address shared from another browser. */
    private void arrived(Intent i) {
        if (i == null || i.getAction() == null) return;
        if (i.getAction().equals("play") && i.getStringExtra("id") != null) later("launch", "id", i.getStringExtra("id"));
        else if (i.getAction().equals(Intent.ACTION_SEND) && i.getStringExtra(Intent.EXTRA_TEXT) != null && !kid) {
            if (playing()) leave(true, "");
            later("shared", "text", i.getStringExtra(Intent.EXTRA_TEXT));
        }
    }

    @Override protected void onResume() {
        super.onResume();
        active = true;
        if (store == null || root == null) return;
        if (playing()) { game.view.onResume(); game.view.requestFocus(); bars(false); }
        if (stay) stay(true);
    }

    /** Another app is in front: stop the game and show its menu, so that nobody comes back into a running fight. */
    @Override protected void onPause() {
        super.onPause();
        active = false;
        if (!playing() || picking) return;
        game.view.evaluateJavascript("window.__shelfPlay&&(__shelfPlay.state().open||__shelfPlay.menu())", null);
        game.view.onPause();
    }

    @Override public void onWindowFocusChanged(boolean on) {
        super.onWindowFocusChanged(on);
        if (on && playing()) bars(false);
    }

    @Override protected void onDestroy() {
        close();
        if (library != null) library.destroy();
        library = null;
        lanes.shutdown();
        writer.shutdown();
        super.onDestroy();
    }

    private boolean playing() { return game != null && game.shown; }

    private void tooOld() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        int gap = (int) (28 * getResources().getDisplayMetrics().density);
        box.setPadding(gap, gap, gap, gap);
        TextView say = new TextView(this);
        say.setText(R.string.too_old);
        say.setTextSize(18);
        say.setGravity(Gravity.CENTER);
        Button go = new Button(this);
        go.setText(R.string.update);
        go.setOnClickListener(v -> link(Uri.parse("https://play.google.com/store/apps/details?id=com.google.android.webview")));
        box.addView(say);
        box.addView(go, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        setContentView(box);
    }

    // ---------- the library ----------

    private void openLibrary() {
        ready = alive = false;
        store.chooseScreens();
        WebView w = library = view(false);
        w.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return store.forLibrary(r.getUrl()); }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { gone(v); return true; }
        });
        WebViewCompat.addWebMessageListener(w, "shelfHost", Collections.singleton("https://" + Store.APP_HOST), (v, m, from, top, reply) -> { if (v == library) hear(m.getData()); });
        root.addView(w, 0, new FrameLayout.LayoutParams(FILL, FILL));
        w.loadUrl("https://" + Store.APP_HOST + "/shelf.html");
        // New screens from the site that never answer: go back to the ones this app came with.
        ui.postDelayed(() -> { if (w == library && !alive && store.screensFail()) { remove(w); openLibrary(); } }, 12_000);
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
                if (!alive) { alive = true; store.screensWork(); }
                remember(lib);
                writer.execute(() -> store.state(lib));
                break;
            case "get": lanes.execute(() -> get(id, v, m.optLong("z"))); break;
            case "drop": store.drop(id); tell("dropped", "id", id); break;
            case "keep": lanes.execute(() -> { String css = store.keep(url); ui.post(() -> tell("kept", "url", url, "text", css)); }); break;
            case "play": play(m, true); break;
            case "open": play(m, false); break;
            case "stay": stay = m.optBoolean("on"); stay(stay); break;
            case "pin": pin(id, m.optString("name")); break;
            case "link": link(Uri.parse(url)); break;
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
        tell("state", "kind", "android", "ver", version, "code", code, "needs", Store.NEEDS, "engine", engine, "hz", Math.round(hz), "app", store.screens, "pins", pins,
                "have", new JSONObject(store.have), "lib", store.state(), "live", game == null ? null : game.id);
        ready = true;
        for (JSONObject e : waiting) tell(e);
        waiting.clear();
        report();
    }

    /** The parts of the settings that matter here. */
    private void remember(JSONObject lib) {
        JSONObject k = lib == null ? null : lib.optJSONObject("kid"), s = lib == null ? null : lib.optJSONObject("set");
        kid = k != null && k.optBoolean("on");
        rate = s == null ? 0 : s.optInt("rate");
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

    private WebView view(boolean fromTheWeb) {
        WebView w = new WebView(this);
        // Pages from other sites live in a profile of their own, away from the saves of the games.
        if (fromTheWeb && WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE)) WebViewCompat.setProfile(w, "web");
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
        if (fromTheWeb) s.setUserAgentString(s.getUserAgentString().replace("; wv)", ")").replace("Version/4.0 ", ""));
        w.setBackgroundColor(getColor(R.color.back));
        w.setOverScrollMode(View.OVER_SCROLL_NEVER);
        w.setWebChromeClient(new Chrome());
        // A long press selects text and takes the finger away from the game. Allow it only in text fields.
        w.setOnLongClickListener(v -> w.getHitTestResult().getType() != WebView.HitTestResult.EDIT_TEXT_TYPE);
        w.setHapticFeedbackEnabled(false);
        return w;
    }

    private void play(JSONObject m, boolean own) {
        String id = m.optString("id");
        if (game != null && game.id.equals(id) && !m.optBoolean("fresh")) { show(); return; }
        close();
        Game g = new Game();
        g.id = id;
        g.own = own;
        Uri u;
        if (own) {
            try { g.pack = store.open(id, m.optString("v")); } catch (IOException e) { store.drop(id); tell("dropped", "id", id); tell("back", "id", id, "live", false, "why", "web"); return; }
            u = Uri.parse(Store.SITE + Uri.encode(m.optString("p"), "/"));
            if (!m.optString("cs").isEmpty()) g.charset = m.optString("cs");
        } else u = Uri.parse(m.optString("url"));
        if (!"https".equals(u.getScheme()) && !"http".equals(u.getScheme())) return;
        g.host = String.valueOf(u.getHost());

        JSONObject cfg = m.optJSONObject("cfg");
        try {
            if (cfg == null) cfg = new JSONObject();
            cfg.put("swipe", getPackageManager().hasSystemFeature(PackageManager.FEATURE_TOUCHSCREEN));
        } catch (JSONException ignored) { /* then the other hint is shown */ }
        String layer = "self.__shelfCfg=" + cfg + ";\n" + Store.text(store.screen("play.js"));
        Set<String> where = Collections.singleton(own ? "https://" + Store.HOST : "*");
        WebView w = g.view = view(!own);
        WebViewCompat.addDocumentStartJavaScript(w, layer, where);
        WebViewCompat.addWebMessageListener(w, "shelfHost", where, (v, data, from, top, reply) -> { if (top && g == game) hearGame(g, data.getData()); });
        w.setWebViewClient(new GameClient(g));
        root.addView(w, new FrameLayout.LayoutParams(FILL, FILL));
        game = g;
        w.loadUrl(u.toString());
        show();
    }

    private void hearGame(Game g, String text) {
        JSONObject m;
        try { m = new JSONObject(text == null ? "" : text); } catch (JSONException e) { return; }
        // These four are harmless, so pages from other sites may send them too.
        switch (m.optString("cmd")) {
            case "leave": leave(true, ""); return;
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
        g.shown = true;
        noKeyboard();                                 // it was open for the search, and nobody else closes it once the library is out of sight
        g.view.setVisibility(View.VISIBLE);
        g.view.onResume();
        g.view.requestFocus();
        g.view.evaluateJavascript(LAYER + "wake()", null);
        library.setVisibility(View.INVISIBLE);
        library.onPause();
        dress();
    }

    /** Back to the library. The game sleeps behind it, so that it can go on at once, unless it is over. */
    private void leave(boolean live, String why) {
        Game g = game;
        if (g == null) return;
        g.shown = false;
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
        } else if (v == library) {
            remove(v);
            openLibrary();
            if (playing()) library.setVisibility(View.INVISIBLE);
        } else v.destroy();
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
            return g.own ? store.forGame(g.pack, g.charset, r) : null;
        }

        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            if (!r.isForMainFrame()) return false;
            if (g != game) return true;               // just closed
            Uri u = r.getUrl();
            boolean web = "https".equals(u.getScheme()) || "http".equals(u.getScheme());
            String host = String.valueOf(u.getHost());
            if (!g.own) return !web || kid && !host.equals(g.host) && !host.endsWith("." + g.host);
            if (host.equals(Store.HOST)) {
                if (Store.find(g.pack, u) != null) return false;
                leave(true, "");                      // "Arcade Shelf" in a game leads to this library, not to the site
            } else link(u);
            return true;
        }

        @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) { if (r.isForMainFrame() && g == game) leave(false, "web"); }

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
                sideX = playing() && side && e.getY() < getWindow().getDecorView().getHeight() * .35f ? e.getX() : -1;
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
        if (fullView != null) { endFull(); return; }
        if (!playing()) { if (ready) tell("backkey"); else moveTaskToBack(true); return; }
        Game g = game;
        // While a busy game has not answered the last press, one more must not close the menu again that the last one is about to open.
        String press = (g.asked == 0 ? "" : "__shelfPlay.state().open||") + "__shelfPlay.menu()";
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

    /** The page does not answer: a game in an endless loop, or a page without the menu. */
    private void stuck(Game g) {
        if (asking != null && asking.isShowing()) return;
        asking = new AlertDialog.Builder(this).setMessage(R.string.no_answer).setPositiveButton(R.string.wait, null).setNegativeButton(R.string.to_the_shelf, (d, w) -> {
            if (g != game) return;
            WebViewRenderProcess p = WebViewFeature.isFeatureSupported(WebViewFeature.GET_WEB_VIEW_RENDERER) ? WebViewCompat.getWebViewRenderProcess(g.view) : null;
            leave(false, "");
            if (p != null && WebViewFeature.isFeatureSupported(WebViewFeature.WEB_VIEW_RENDERER_TERMINATE)) p.terminate();
        }).show();
    }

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

    @SuppressWarnings("deprecation") private void bars(boolean on) {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c == null) return;
            c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            if (on) c.show(WindowInsets.Type.systemBars()); else c.hide(WindowInsets.Type.systemBars());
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
        if (!"https".equals(u.getScheme()) && !"http".equals(u.getScheme()) && !"mailto".equals(u.getScheme())) return;
        if (kid) { if (playing()) tip(getString(R.string.kid_link)); return; }
        try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (ActivityNotFoundException ignored) { /* no other browser */ }
    }

    private void tip(String text) { if (game != null) game.view.evaluateJavascript(LAYER + "tip(" + JSONObject.quote(text) + ")", null); }

    /** Hold the device in this app (Android calls it screen pinning). Leaving needs the parents' PIN in the library. */
    private void stay(boolean on) {
        try {
            boolean held = getSystemService(ActivityManager.class).getLockTaskModeState() != ActivityManager.LOCK_TASK_MODE_NONE;
            if (on && !held && active) startLockTask(); else if (!on && held) stopLockTask();
        } catch (RuntimeException ignored) { /* not offered on this device */ }
    }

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
        if (Build.VERSION.SDK_INT < 29) {             // older Android: the person picks the place
            ui.post(() -> {
                toWrite = b;
                picking = true;
                try { startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type).putExtra(Intent.EXTRA_TITLE, safe), WRITE_FILE); } catch (ActivityNotFoundException e) { picking = false; tip(getString(R.string.not_saved)); }
            });
            return;
        }
        boolean picture = type.startsWith("image/");
        String place = (picture ? Environment.DIRECTORY_PICTURES : Environment.DIRECTORY_DOWNLOADS) + "/Arcade Shelf";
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
            if (fullView != null) { done.onCustomViewHidden(); return; }
            fullView = v;
            fullDone = done;
            root.addView(v, new FrameLayout.LayoutParams(FILL, FILL));
            v.requestFocus();
        }

        @Override public void onHideCustomView() { endFull(); }
        @Override public void onCloseWindow(WebView w) { if (game != null && w == game.view) leave(false, ""); }
        @Override public void onPermissionRequest(PermissionRequest r) { r.deny(); }

        @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> answer, FileChooserParams what) {
            if (chosen != null) chosen.onReceiveValue(null);
            chosen = answer;
            picking = true;
            try { startActivityForResult(what.createIntent(), PICK_FILE); } catch (ActivityNotFoundException e) { chosen = null; picking = false; return false; }
            return true;
        }

        @Override public boolean onJsAlert(WebView v, String url, String text, JsResult r) { return ask(text, r, false); }
        @Override public boolean onJsConfirm(WebView v, String url, String text, JsResult r) { return ask(text, r, true); }
        @Override public boolean onJsBeforeUnload(WebView v, String url, String text, JsResult r) { r.confirm(); return true; }

        @Override public boolean onJsPrompt(WebView v, String url, String text, String value, JsPromptResult r) {
            EditText field = new EditText(Main.this);
            field.setInputType(InputType.TYPE_CLASS_TEXT);
            field.setText(value);
            unask();
            asking = new AlertDialog.Builder(Main.this).setMessage(text).setView(field).setPositiveButton(android.R.string.ok, (d, w) -> r.confirm(field.getText().toString()))
                    .setNegativeButton(android.R.string.cancel, (d, w) -> r.cancel()).setOnCancelListener(d -> r.cancel()).show();
            return true;
        }

        private boolean ask(String text, JsResult r, boolean choice) {
            AlertDialog.Builder b = new AlertDialog.Builder(Main.this).setMessage(text).setPositiveButton(android.R.string.ok, (d, w) -> r.confirm()).setOnCancelListener(d -> r.cancel());
            if (choice) b.setNegativeButton(android.R.string.cancel, (d, w) -> r.cancel());
            unask();
            asking = b.show();
            return true;
        }
    }
}
