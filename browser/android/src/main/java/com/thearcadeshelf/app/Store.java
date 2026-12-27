package com.thearcadeshelf.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.Closeable;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.RandomAccessFile;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Arrays;
import java.util.Enumeration;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.locks.ReadWriteLock;
import java.util.concurrent.locks.ReentrantReadWriteLock;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;

/** Everything on disk and from the network: game packs, the app's own screens, pictures, and files games use from elsewhere. */
final class Store {
    static final String HOST = "thearcadeshelf.com", SITE = "https://" + HOST + "/", APP_HOST = "app." + HOST;
    /** What the screens may expect of this app. Raise it when a message or an address is added (browser/README.md). */
    static final int NEEDS = 1;

    private static final Pattern ID = Pattern.compile("_app|[a-z0-9][a-z0-9-]{0,60}"), VERSION = Pattern.compile("[0-9a-f]{16}");
    private static final Pattern PACK = Pattern.compile("(_app|[a-z0-9][a-z0-9-]{0,60})-([0-9a-f]{16})\\.zip"), RANGE = Pattern.compile("bytes=(\\d+)-(\\d*)");
    /** The only other sites games load fonts and libraries from (EXTERNAL_HOSTS in tools/build-pages.py). */
    private static final Set<String> OUTSIDE = new HashSet<>(Arrays.asList(
            "fonts.googleapis.com", "fonts.gstatic.com", "cdnjs.cloudflare.com", "cdn.tailwindcss.com", "cdn.jsdelivr.net", "unpkg.com"));

    /** The version of every game that is on this device. */
    final Map<String, String> have = new ConcurrentHashMap<>();
    /** The version of the screens in use, or "" for those that came with the app. */
    volatile String screens = "";
    private volatile Pack screenPack;

    private final Context context;
    private final SharedPreferences notes;
    private final File packs, kept, pictures, files;
    private final String agent;

    Store(Context context, String agent) {
        this.context = context;
        this.agent = agent;
        notes = context.getSharedPreferences("screens", Context.MODE_PRIVATE);
        files = context.getFilesDir();
        packs = folder("packs");
        kept = folder("kept");
        pictures = folder("pictures");
        File[] all = packs.listFiles();
        if (all == null) return;
        Arrays.sort(all, (a, b) -> Long.compare(a.lastModified(), b.lastModified()));
        for (File f : all) {
            Matcher m = PACK.matcher(f.getName());
            if (!m.matches()) { f.delete(); continue; }
            String old = have.put(m.group(1), m.group(2));
            if (old != null) pack(m.group(1), old).delete();
        }
    }

    private File folder(String name) {
        File f = new File(context.getNoBackupFilesDir(), name);
        f.mkdirs();
        return f;
    }

    private File pack(String id, String v) { return new File(packs, id + "-" + v + ".zip"); }

    // ---------- packs ----------

    static final class Pack implements Closeable {
        private final ZipFile zip;
        /** A page may still ask for files while its game is being closed. It gets nothing then: an exception would end the whole app. */
        private final ReadWriteLock use = new ReentrantReadWriteLock();
        private boolean closed;

        Pack(File file) throws IOException { zip = new ZipFile(file); }

        boolean has(String name) {
            use.readLock().lock();
            try {
                ZipEntry e = closed ? null : zip.getEntry(name);
                return e != null && !e.isDirectory();
            } finally { use.readLock().unlock(); }
        }

        byte[] read(String name) {
            use.readLock().lock();
            try {
                ZipEntry e = closed ? null : zip.getEntry(name);
                if (e == null || e.isDirectory()) return null;
                try (InputStream in = zip.getInputStream(e)) { return all(in, Integer.MAX_VALUE); }
            } catch (IOException x) { return null; } finally { use.readLock().unlock(); }
        }

        /** The content hash, exactly as tools/build-packs.py makes it: every name with the hash of its bytes, in name order. */
        String version() throws IOException {
            MessageDigest sum = sha();
            TreeMap<String, ZipEntry> names = new TreeMap<>();
            for (Enumeration<? extends ZipEntry> e = zip.entries(); e.hasMoreElements(); ) { ZipEntry z = e.nextElement(); names.put(z.getName(), z); }
            byte[] room = new byte[65536];
            for (Map.Entry<String, ZipEntry> e : names.entrySet()) {
                MessageDigest one = sha();
                try (InputStream in = zip.getInputStream(e.getValue())) { for (int n; (n = in.read(room)) > 0; ) one.update(room, 0, n); }
                sum.update(e.getKey().getBytes(StandardCharsets.UTF_8));
                sum.update((byte) 0);
                sum.update(one.digest());
            }
            return hex(sum.digest()).substring(0, 16);
        }

        /** Waits until nobody reads any more. */
        @Override public void close() {
            use.writeLock().lock();
            try { closed = true; zip.close(); } catch (IOException ignored) { /* nothing left to do */ } finally { use.writeLock().unlock(); }
        }
    }

    interface Progress { void at(long bytes); }

    /** Fetch one pack and check every byte of it. Returns "" when it is here, or why not: net, gone, space, bad. */
    String get(String id, String v, long size, Progress progress) {
        if (!ID.matcher(id).matches() || !VERSION.matcher(v).matches()) return "bad";
        if (packs.getUsableSpace() < size + 20_000_000L) return "space";
        File part = new File(packs, id + "-" + v + ".part");
        try {
            HttpURLConnection c = open(SITE + "packs/" + id + "-" + v + ".zip");
            int code = c.getResponseCode();
            if (code != 200) { c.disconnect(); return code == 404 || code == 403 ? "gone" : "net"; }
            try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(part)) {
                byte[] room = new byte[32768];
                long sum = 0;
                for (int n; (n = in.read(room)) > 0; ) { out.write(room, 0, n); progress.at(sum += n); }
            }
            try (Pack p = new Pack(part)) { if (!v.equals(p.version())) return "bad"; } catch (IOException e) { return "bad"; }
            if (!part.renameTo(pack(id, v))) return "space";
            String old = have.put(id, v);
            if (old != null && !old.equals(v)) pack(id, old).delete();      // a running game still has it open, so it can go
            return "";
        } catch (IOException e) {
            return packs.getUsableSpace() < 3_000_000L ? "space" : "net";
        } finally { part.delete(); }
    }

    void drop(String id) {
        String v = have.remove(id);
        if (v != null) pack(id, v).delete();
    }

    /** The pack of a game that is about to start. */
    Pack open(String id, String v) throws IOException {
        if (!v.equals(have.get(id))) v = have.get(id);
        if (v == null) throw new IOException("not here");
        return new Pack(pack(id, v));
    }

    byte[] read(String id, String name) {
        try (Pack p = open(id, "")) { return p.read(name); } catch (IOException e) { return null; }
    }

    // ---------- the app's own screens ----------
    // They arrive from the site as a pack, unless the app came with a later edition. If new ones do not work, the app goes back
    // to those it came with.

    void chooseScreens() {
        if (screenPack != null) screenPack.close();
        screenPack = null;
        screens = "";
        String v = have.get("_app");
        if (v == null || v.equals(notes.getString("bad", ""))) return;
        int tries = v.equals(notes.getString("trying", "")) ? notes.getInt("tries", 0) : 0;
        if (tries >= 2) { notes.edit().putString("bad", v).apply(); return; }
        try {
            Pack p = open("_app", v);
            byte[] file = p.read("app.json");
            JSONObject about = file == null ? null : new JSONObject(text(file)), own = new JSONObject(text(screen("app.json")));
            if (about == null || !p.has("shelf.html") || about.optInt("needs", 1) > NEEDS || about.optInt("edition", 1) < own.optInt("edition", 1)) { p.close(); return; }
            notes.edit().putString("trying", v).putInt("tries", tries + 1).apply();
            screenPack = p;
            screens = v;
        } catch (IOException | JSONException e) { drop("_app"); }
    }

    void screensWork() { if (!screens.isEmpty() && notes.getInt("tries", 0) > 0) notes.edit().putInt("tries", 0).apply(); }

    /** The new screens never reported back. Returns false if those of the app itself are already in use. */
    boolean screensFail() {
        if (screens.isEmpty()) return false;
        notes.edit().putString("bad", screens).apply();
        return true;
    }

    byte[] screen(String name) {
        Pack p = screenPack;
        if (p != null) return p.read(name);
        try (InputStream in = context.getAssets().open(name)) { return all(in, Integer.MAX_VALUE); } catch (IOException e) { return null; }
    }

    // ---------- answers for the web views ----------

    WebResourceResponse forLibrary(Uri u) {
        String path = u.getPath() == null || u.getPath().isEmpty() ? "" : u.getPath().substring(1);
        if (!APP_HOST.equals(u.getHost())) return missing();
        if (path.startsWith("pack/")) {
            String[] p = path.split("/", 3);
            return p.length < 3 ? missing() : found(read(p[1], p[2]), p[2], "utf-8", null, false);
        }
        if (path.equals("last/shelf.json")) return found(bytes(new File(files, "list.json")), path, "utf-8", null, false);
        if (path.startsWith("apps/")) return found(Apps.icon(context, path.substring(5)), "icon.png", "utf-8", null, false);
        if (path.startsWith("net/")) return net(path.substring(4), u.getEncodedQuery());
        return found(screen(path.isEmpty() ? "shelf.html" : path), path.isEmpty() ? "shelf.html" : path, "utf-8", null, false);
    }

    /** The list of games, and pictures of games that are not here yet. Pictures carry the version of their game, so they are kept. */
    private WebResourceResponse net(String path, String query) {
        if (path.equals("packs/shelf.json")) {
            byte[] b = fetch(SITE + path, 4_000_000);
            try {
                if (b == null || new JSONObject(text(b)).getJSONArray("games").length() == 0) return missing();
            } catch (JSONException e) { return missing(); }
            write(new File(files, "list.json"), b);
            return found(b, path, "utf-8", null, false);
        }
        if (!path.startsWith("assets/") || path.contains("..")) return missing();
        String address = SITE + Uri.encode(path, "/") + (query == null ? "" : "?" + query);
        File f = new File(pictures, hash(address));
        byte[] b = bytes(f);
        if (b == null && (b = fetch(address, 3_000_000)) != null) write(f, b);
        return found(b, path, "utf-8", null, false);
    }

    /** A file of the running game, or null to let the web view ask the network. */
    WebResourceResponse forGame(Pack pack, String charset, WebResourceRequest r) {
        Uri u = r.getUrl();
        String host = u.getHost();
        if (host == null || !"GET".equals(r.getMethod())) return null;
        if (host.equals(HOST)) {
            String name = find(pack, u);
            if (name != null) return found(pack.read(name), name, charset, r.getRequestHeaders().get("Range"), false);
            return "/sw.js".equals(u.getPath()) ? missing() : null;
        }
        if (!OUTSIDE.contains(host)) return null;
        byte[] b = bytes(new File(kept, hash(plain(u.toString()))));
        if (b == null) return null;
        int cut = 0;
        while (cut < b.length && b[cut] != '\n') cut++;
        String type = new String(b, 0, cut, StandardCharsets.UTF_8);
        return found(Arrays.copyOfRange(b, Math.min(cut + 1, b.length), b.length), type, "utf-8", null, true);
    }

    /** The site leaves out ".html" in its addresses, so both spellings lead to the page. */
    static String find(Pack pack, Uri u) {
        String path = u.getPath() == null || u.getPath().isEmpty() ? "" : u.getPath().substring(1);
        return pack.has(path) ? path : pack.has(path + ".html") ? path + ".html" : null;
    }

    static WebResourceResponse missing() {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<>(), new ByteArrayInputStream(new byte[0]));
    }

    private static WebResourceResponse found(byte[] b, String name, String charset, String range, boolean anyone) {
        if (b == null) return missing();
        String type = type(name);
        int from = 0, to = b.length - 1, code = 200;
        Map<String, String> h = new HashMap<>();
        Matcher m = range == null ? null : RANGE.matcher(range);
        if (m != null && m.matches()) {
            try {
                long a = Long.parseLong(m.group(1)), z = m.group(2).isEmpty() ? to : Math.min(to, Long.parseLong(m.group(2)));
                if (a <= z) { from = (int) a; to = (int) z; code = 206; h.put("Content-Range", "bytes " + from + "-" + to + "/" + b.length); }
            } catch (NumberFormatException ignored) { /* then the whole file */ }
        }
        h.put("Accept-Ranges", "bytes");
        h.put("Cache-Control", "no-cache");
        h.put("Content-Length", String.valueOf(to - from + 1));
        if (anyone) h.put("Access-Control-Allow-Origin", "*");
        boolean words = type.startsWith("text/") || type.endsWith("json") || type.endsWith("xml") || type.endsWith("javascript");
        return new WebResourceResponse(type, words ? charset : null, code, code == 206 ? "Partial Content" : "OK", h, new ByteArrayInputStream(b, from, to - from + 1));
    }

    private static String type(String name) {
        if (name.indexOf('/') > 0 && name.lastIndexOf('.') < name.indexOf('/')) return name;        // already a type, as kept with a file
        switch (name.substring(name.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT)) {
            case "html": return "text/html";
            case "js": case "mjs": return "text/javascript";
            case "css": return "text/css";
            case "json": return "application/json";
            case "webmanifest": return "application/manifest+json";
            case "svg": return "image/svg+xml";
            case "webp": return "image/webp";
            case "png": return "image/png";
            case "jpg": case "jpeg": return "image/jpeg";
            case "gif": return "image/gif";
            case "avif": return "image/avif";
            case "ico": return "image/x-icon";
            case "mp3": return "audio/mpeg";
            case "ogg": return "audio/ogg";
            case "wav": return "audio/wav";
            case "m4a": return "audio/mp4";
            case "mp4": return "video/mp4";
            case "webm": return "video/webm";
            case "woff2": return "font/woff2";
            case "woff": return "font/woff";
            case "ttf": return "font/ttf";
            case "otf": return "font/otf";
            case "wasm": return "application/wasm";
            case "txt": case "md": return "text/plain";
            default: return "application/octet-stream";
        }
    }

    // ---------- files that games load from other sites ----------

    /** Keep a style sheet, a font or a library. Returns the text of a style sheet, because the fonts it names are wanted too. */
    String keep(String address) {
        Uri u = Uri.parse(address);
        if (!"https".equals(u.getScheme()) || !OUTSIDE.contains(String.valueOf(u.getHost()))) return "";
        File f = new File(kept, hash(plain(address)));
        byte[] b = bytes(f);
        if (b == null) {
            try {
                HttpURLConnection c = open(address);
                if (c.getResponseCode() != 200) { c.disconnect(); return ""; }
                String type = c.getContentType() == null ? "application/octet-stream" : c.getContentType().split(";")[0].trim();
                byte[] body;
                try (InputStream in = c.getInputStream()) { body = all(in, 6_000_000); }
                if (body == null) return "";
                ByteArrayOutputStream out = new ByteArrayOutputStream(body.length + 40);
                out.write((type + "\n").getBytes(StandardCharsets.UTF_8));
                out.write(body);
                write(f, b = out.toByteArray());
            } catch (IOException e) { return ""; }
        }
        String all = text(b);
        return all.startsWith("text/css\n") ? all.substring(9) : "";
    }

    /** One spelling for an address: pages and web views write some signs in different ways. */
    private static String plain(String address) { return Uri.decode(address); }

    // ---------- settings ----------

    /** The settings of the shelf, those of parents included. Not a part of the rest here, because the ways out need them on their own (Guard.release). */
    static JSONObject state(Context c) {
        byte[] b = unsaved;
        if (b == null) b = bytes(new File(c.getFilesDir(), "state.json"));
        try { return b == null ? null : new JSONObject(text(b)); } catch (JSONException e) { return null; }
    }

    /** When the storage is full, the new settings go over the old ones, which needs no new room: a parent who has unlocked the device must not find it locked again. */
    static synchronized void state(Context c, JSONObject lib) {
        File f = new File(c.getFilesDir(), "state.json");
        byte[] b = lib.toString().getBytes(StandardCharsets.UTF_8);
        unsaved = write(f, b) || over(f, b) ? null : b;
    }
    private static volatile byte[] unsaved;           // settings that could not even be saved that way

    /** Pictures nobody has looked at for three months. */
    void tidy() {
        File[] all = pictures.listFiles();
        if (all != null) for (File f : all) if (f.lastModified() < System.currentTimeMillis() - 90L * 86_400_000L) f.delete();
    }

    // ---------- small helpers ----------

    private HttpURLConnection open(String address) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(address).openConnection();
        c.setConnectTimeout(12_000);
        c.setReadTimeout(20_000);
        c.setRequestProperty("User-Agent", agent);
        if (address.startsWith(SITE)) c.setRequestProperty("X-Shelf-App", "1");
        return c;
    }

    private byte[] fetch(String address, int most) {
        try {
            HttpURLConnection c = open(address);
            if (c.getResponseCode() != 200) { c.disconnect(); return null; }
            try (InputStream in = c.getInputStream()) { return all(in, most); }
        } catch (IOException e) { return null; }
    }

    private static byte[] all(InputStream in, int most) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream(65536);
        byte[] room = new byte[32768];
        for (int n; (n = in.read(room)) > 0; ) { if (out.size() + n > most) return null; out.write(room, 0, n); }
        return out.toByteArray();
    }

    static byte[] bytes(File f) {
        if (!f.isFile()) return null;
        try (InputStream in = new FileInputStream(f)) { return all(in, Integer.MAX_VALUE); } catch (IOException e) { return null; }
    }

    /** Write beside the old file first, so that a sudden stop never leaves half a file. */
    private static synchronized boolean write(File f, byte[] b) {
        File part = new File(f.getPath() + ".part");
        try (OutputStream out = new FileOutputStream(part)) { out.write(b); } catch (IOException e) { part.delete(); return false; }
        if (part.renameTo(f)) return true;
        part.delete();
        return false;
    }

    /** In the place of the old file, as far as its last block of 4096 bytes reaches. */
    private static synchronized boolean over(File f, byte[] b) {
        if (b.length > (f.length() + 4095) / 4096 * 4096) return false;
        try (RandomAccessFile out = new RandomAccessFile(f, "rw")) { out.write(b); out.setLength(b.length); return true; } catch (IOException e) { return false; }
    }

    static String text(byte[] b) { return b == null ? "" : new String(b, StandardCharsets.UTF_8); }

    private static MessageDigest sha() {
        try { return MessageDigest.getInstance("SHA-256"); } catch (NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
    }

    static String sha(String s) { return hex(sha().digest(s.getBytes(StandardCharsets.UTF_8))); }

    private static String hash(String s) { return sha(s).substring(0, 40); }

    private static String hex(byte[] b) {
        StringBuilder s = new StringBuilder(b.length * 2);
        for (byte x : b) s.append(Character.forDigit(x >> 4 & 15, 16)).append(Character.forDigit(x & 15, 16));
        return s.toString();
    }
}
