package com.thearcadeshelf.app;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.Proxy;
import java.net.ProxySelector;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URI;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.regex.Pattern;

import javax.net.ssl.SSLParameters;
import javax.net.ssl.SSLSocket;
import javax.net.ssl.SSLSocketFactory;

/**
 * The gate: while a page from another site is open, every connection of the web engine leads through here. It is a small proxy on
 * the device itself. It sees which site a connection is for, never what is sent there, and lets it through or not.
 *
 * What is allowed comes from the shelf (gate in browser/shelf/web.js), and so do the services that know dangerous and adult sites, and the
 * addresses at which search engines cannot be anything but safe. Nothing of Android is in here, so that the tests can run it on a
 * computer (browser/test/gate.mjs). browser/desktop/src/gate.rs is the same for computers.
 */
class Gate {
    static { System.setProperty("http.maxConnections", "12"); }          // to the services: a page can lead to thirty sites at once
    /** The answers that need no words: it may open, and the service that should know has said nothing. */
    static final String YES = "", SILENT = "net";
    private static final int PATIENCE = 5000, MORE = 700, WORSE = 150, REST = 30_000, HEAD = 1 << 16;

    /** A service that knows such sites. It is asked for the address of a name, like any name server, and says no in its own way. */
    static final class Service {
        final String url;
        final boolean main, two;                     // main: it knows everything that matters, so its answer is enough. two: it speaks only HTTP/2
        final Map<String, String> signs = new HashMap<>();       // how it says no: an address, or the number of an "extended DNS error". "0": the address 0.0.0.0 without any of them
        private volatile int failed;
        private volatile long rests, rest = REST;

        Service(String url, boolean main, boolean two) { this.url = url; this.main = main; this.two = two; }
    }

    /** What parents have decided, in the words of parents.js. */
    static final class Rules {
        String key = "";
        boolean kid, home, plain, all;               // all: wait for every service. home, plain: only for tests. Names lead where the services say, even to this device, or else to it, and pages need no https
        int reach = 3;                               // which pages open. 0 and 1: only those on the list. 2: all that pass. 3: a parent is here
        final Set<String> hosts = new HashSet<>(), ok = new HashSet<>(), trust = new HashSet<>();       // the list, the search engine, and what a parent has opened in spite of a warning
        final Map<String, List<String>> no = new LinkedHashMap<>();
        final List<String[]> to = new ArrayList<>();
        final List<Service> ask = new ArrayList<>();
    }

    /** What the gate thinks of a site. */
    private static final class Answer {
        final String why, name;                      // why not. name: the one to connect to, which is another one for search engines
        final InetAddress[] at;                      // null: the device has to find out by itself
        long until;

        Answer(String why, String name, InetAddress[] at, int seconds) { this.why = why; this.name = name; this.at = at; until = now() + seconds * 1000L; }
    }

    private static final class Reply {
        String why = YES;
        boolean dead;
        int seconds = 900;
        final List<InetAddress> at = new ArrayList<>();
    }

    private final ExecutorService work = Executors.newCachedThreadPool(r -> { Thread t = new Thread(r, "gate"); t.setDaemon(true); return t; });
    private final Map<String, Answer> known = new LinkedHashMap<String, Answer>(256, .75f, true) {
        @Override protected boolean removeEldestEntry(Map.Entry<String, Answer> e) { return size() > 3000; }
    };
    private final Map<String, CompletableFuture<Answer>> asking = new ConcurrentHashMap<>();
    private final Map<String, Line> lines = new HashMap<>();
    private final Set<Socket> open = ConcurrentHashMap.newKeySet();
    private final Map<String, Integer> stopped = new HashMap<>();
    private final Set<String> counted = new HashSet<>();
    private volatile Rules rules = new Rules();
    private volatile ServerSocket door;

    private static long now() { return System.nanoTime() / 1_000_000; }

    // ---------- the rules ----------

    /** New rules, or the same once more. A connection that began under other rules ends, the web engine asks again by itself. */
    void rules(Rules r) {
        if (r.key.equals(rules.key)) return;
        rules = r;
        synchronized (known) { known.clear(); }
        shut();
    }

    /** A host as it is compared: without the dot that may stand at its end, and without the brackets of a number. */
    static String clean(String host) {
        String h = String.valueOf(host).toLowerCase(Locale.ROOT);
        if (h.startsWith("[") && h.endsWith("]")) h = h.substring(1, h.length() - 1);
        while (h.endsWith(".")) h = h.substring(0, h.length() - 1);
        return h;
    }

    /** Is it one of these, or below one of them? "name.*" stands for that name under every ending. */
    private static boolean in(Collection<String> some, String host) {
        if (some.isEmpty()) return false;
        if (some instanceof Set) {
            for (String h = host; ; ) {
                if (some.contains(h)) return true;
                int dot = h.indexOf('.');
                if (dot < 0) return false;
                h = h.substring(dot + 1);
            }
        }
        for (String h : some) if (h.endsWith(".*") ? ("." + host).contains("." + h.substring(0, h.length() - 1)) : host.equals(h) || host.endsWith("." + h)) return true;
        return false;
    }

    private static final Pattern NAME = Pattern.compile("([a-z0-9_-]{1,63}\\.)+[a-z][a-z0-9-]{0,62}"), HOME = Pattern.compile(".*\\.(local|localhost|localdomain|lan|home|internal|intranet|corp|arpa)");
    /** A name that a service can know. A number, "localhost" or the name of a box at home is none. */
    private static boolean named(String h) { return h.length() < 254 && NAME.matcher(h).matches() && !HOME.matcher(h).matches(); }

    private static String safe(Rules r, String h) {
        for (String[] t : r.to) if (t[0].endsWith("*") ? h.startsWith(t[0].substring(0, t[0].length() - 1)) : h.equals(t[0])) return t[1];
        return null;
    }

    /** What the rules alone say about any connection to it, or null. */
    private static String said(Rules r, String h) {
        if (in(r.hosts, h)) return null;             // the list of the parents comes before everything but a warning
        if (!named(h)) return r.kid && !r.home ? "home" : null;
        for (Map.Entry<String, List<String>> e : r.no.entrySet()) if (in(e.getValue(), h)) return e.getKey();
        return null;
    }

    /** Why a page, or a part of a page, from this host must not open. "": it may. null: only a look at the network can tell (decide). */
    String page(String host) {
        Rules r = rules;
        String h = clean(host), why = said(r, h);
        if (r.kid && r.reach < 2 && !in(r.hosts, h) && !in(r.ok, h)) return "list";
        if (why != null) return why;
        Answer a;
        synchronized (known) { a = known.get(h); }
        return a == null || a.until < now() ? null : a.why;
    }

    /** The same for a whole page that is about to begin. If nobody has answered before, it is worth another question, also to a service that has a rest. */
    String begin(String host) {
        String h = clean(host);
        synchronized (known) {
            Answer a = known.get(h);
            if (a != null && a.why.equals(SILENT)) { known.remove(h); for (Service s : rules.ask) s.rests = 0; }
        }
        return page(h);
    }

    /** The same, however long it takes. Never on the thread of the window. */
    String decide(String host) {
        String why = page(host);
        return why != null ? why : check(host).why;
    }

    /** What the services say about a name, whatever the rules say. For parents, before they allow it: they can wait for all of them, a page cannot. */
    String look(String host, List<Service> ask) {
        Rules r = new Rules();
        r.all = true;
        return named(clean(host)) ? ask(clean(host), ask, false, r).why : "home";
    }

    // ---------- the services ----------

    private Answer check(String host) {
        String h = clean(host);
        Answer a;
        synchronized (known) { a = known.get(h); }
        if (a != null && a.until >= now()) return a;
        CompletableFuture<Answer> mine = new CompletableFuture<>(), other = asking.putIfAbsent(h, mine);
        if (other != null) try { return other.get(PATIENCE + 2000, TimeUnit.MILLISECONDS); } catch (ExecutionException | InterruptedException | TimeoutException e) { return new Answer(SILENT, h, null, 0); }
        Rules r = rules;
        a = new Answer(SILENT, h, null, 0);
        try {
            a = find(r, h);
            keep(r, h, a);
        } finally {
            asking.remove(h, mine);
            mine.complete(a);
        }
        return a;
    }

    private void keep(Rules r, String h, Answer a) { if (r == rules) synchronized (known) { known.put(h, a); } }

    /** The web engine itself knows that this one is dangerous (Google Safe Browsing). */
    void bad(String host) { String h = clean(host); keep(rules, h, new Answer("bad", h, null, 3600)); }

    private Answer find(Rules r, String h) {
        String why = said(r, h), safe = safe(r, h);
        if (why != null) return new Answer(why, h, null, 600);
        if (safe != null) {                          // a search engine, at the address where its safe search cannot be switched off
            Answer a = ask(safe, r.ask, true, r);
            return new Answer(YES, safe, a.at, 600);
        }
        if (!named(h) || in(r.trust, h)) return new Answer(YES, h, null, 600);
        boolean listed = in(r.hosts, h);
        Answer a = ask(h, r.ask, listed, r);
        // Nobody has answered. What parents have allowed opens as if there were no such service, and so does what belongs to it.
        if (a.why.equals(SILENT) && (listed || !r.kid || r.reach == 0)) return new Answer(YES, h, null, 10);
        return r.kid || r.home ? a : new Answer(a.why, h, null, 600);    // a parent may have a name server at home that knows more
    }

    /** All services at once. One "no" is enough, and the others can only say for a moment that it is worse. If all is well, the slower ones get more time, and may still say no later on. */
    private Answer ask(String h, List<Service> services, boolean listed, Rules r) {
        Object bell = new Object();
        List<Reply> replies = new ArrayList<>(), mains = new ArrayList<>();
        boolean[] over = { false };
        for (Service s : services) work.execute(() -> {
            Reply a = ask(s, h);
            if (listed && !a.why.equals("bad")) a.why = YES;             // parents know better, unless it is dangerous
            synchronized (bell) {
                replies.add(a);
                if (s.main && !a.dead) mains.add(s == services.get(0) ? 0 : mains.size(), a);
                if (over[0] && !a.why.isEmpty()) keep(r, h, new Answer(a.why, h, null, 600));
                bell.notifyAll();
            }
        });
        synchronized (bell) {
            try {
                for (long until = now() + PATIENCE, left; (left = until - now()) > 0; ) {
                    String why = worst(replies);
                    if (why.equals("bad") || replies.size() == services.size()) break;
                    if (!r.all) { if (!why.isEmpty()) until = Math.min(until, now() + WORSE); else if (!mains.isEmpty()) until = Math.min(until, now() + MORE); }
                    int before = replies.size();
                    while (replies.size() == before && (left = until - now()) > 0) bell.wait(left);
                }
            } catch (InterruptedException e) { return new Answer(SILENT, h, null, 0); }
            over[0] = true;
            String why = worst(replies);
            if (!why.isEmpty()) return new Answer(why, h, null, 600);
            if (mains.isEmpty()) return new Answer(SILENT, h, null, 5);
            Reply a = mains.get(0);
            return new Answer(YES, h, a.at.isEmpty() ? null : a.at.toArray(new InetAddress[0]), Math.max(60, a.seconds));
        }
    }

    private static String worst(List<Reply> replies) {
        String why = YES;
        for (Reply a : replies) if (!a.why.isEmpty() && (why.isEmpty() || a.why.equals("bad"))) why = a.why;
        return why;
    }

    /** One question to one service: DNS over https (RFC 8484). A service that does not answer three times in a row gets a rest, and each time a longer one, or every page would wait for it. */
    private Reply ask(Service s, String h) {
        Reply none = new Reply();
        none.dead = true;
        if (now() < s.rests) return none;
        for (int i = 0; i < 2; i++) try {
            URL u = new URL(s.url + "?dns=" + question(h));
            Reply a = read(s.two ? line(u).ask(u) : fetch(u), s.signs, h);
            if (!a.dead) { s.failed = 0; s.rest = REST; }
            return a;
        } catch (IOException | RuntimeException e) { /* a connection that has slept too long. Once more */ }
        if (++s.failed >= 3) { s.failed = 0; s.rests = now() + s.rest; s.rest = Math.min(s.rest * 2, 20 * REST); }
        return none;
    }

    private static byte[] fetch(URL url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) url.openConnection();
        c.setConnectTimeout(PATIENCE / 2);
        c.setReadTimeout(PATIENCE / 2);
        c.setUseCaches(false);
        c.setRequestProperty("Accept", "application/dns-message");
        c.setRequestProperty("User-Agent", "Mozilla/5.0");
        if (c.getResponseCode() != 200) throw new IOException("" + c.getResponseCode());
        try (InputStream in = c.getInputStream()) {
            ByteArrayOutputStream all = new ByteArrayOutputStream();
            byte[] b = new byte[4096];
            for (int n; (n = in.read(b)) >= 0 && all.size() < HEAD; ) all.write(b, 0, n);
            return all.toByteArray();
        }
    }

    /** "What is the address of this name?", and please say why if there is none. As text for an address (base64url). */
    private static String question(String h) {
        ByteArrayOutputStream q = new ByteArrayOutputStream();
        q.write(new byte[] { 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1 }, 0, 12);
        for (String part : h.split("\\.")) {
            byte[] b = part.getBytes(StandardCharsets.US_ASCII);
            q.write(b.length);
            q.write(b, 0, b.length);
        }
        q.write(new byte[] { 0, 0, 1, 0, 1, 0, 0, 41, 16, 0, 0, 0, 0, 0, 0, 0 }, 0, 16);
        byte[] b = q.toByteArray();
        String all = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
        StringBuilder text = new StringBuilder();
        for (int i = 0; i < b.length * 8; i += 6) {
            int at = i / 8, two = (b[at] & 255) << 8 | (at + 1 < b.length ? b[at + 1] & 255 : 0);
            text.append(all.charAt(two >> 10 - i % 8 & 63));
        }
        return text.toString();
    }

    private Line line(URL u) throws IOException {
        synchronized (lines) {
            Line l = lines.get(u.getAuthority());
            if (l == null || l.socket.isClosed()) lines.put(u.getAuthority(), l = new Line(u));
            return l;
        }
    }

    /** A connection to a service that speaks only HTTP/2 (RFC 9113), for all questions at once. Java itself does not speak it. */
    private final class Line {
        final Socket socket;
        private final OutputStream out;
        private final Map<Integer, CompletableFuture<byte[]>> waiting = new HashMap<>();
        private int last = -1;
        private volatile long heard;

        Line(URL u) throws IOException {
            int port = u.getPort() < 0 ? u.getDefaultPort() : u.getPort();
            Socket s = dial(new Rules(), new Answer(YES, u.getHost(), null, 0), u.getHost(), port);
            open.remove(s);                          // it does not belong to a page
            try {
                s.setTcpNoDelay(true);
                s.setSoTimeout(PATIENCE / 2);
                socket = u.getProtocol().equals("https") ? secure(s, u.getHost(), port) : s;
                socket.setSoTimeout(0);
                out = socket.getOutputStream();
                out.write("PRI * HTTP/2.0\r\n\r\nSM\r\n\r\n".getBytes(StandardCharsets.US_ASCII));
                frame(4, 0, 0, new byte[] { 0, 2, 0, 0, 0, 0 });          // "send only what I have asked for"
            } catch (IOException | RuntimeException e) { s.close(); throw e; }
            work.execute(this::listen);
        }

        byte[] ask(URL u) throws IOException {
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            b.write(0x82);                           // GET
            b.write(u.getProtocol().equals("https") ? 0x87 : 0x86);
            word(b, u.getAuthority(), 1);
            word(b, u.getFile(), 4);
            word(b, "application/dns-message", 15, 4);                    // what it shall answer with
            CompletableFuture<byte[]> answer = new CompletableFuture<>();
            long at = now();
            synchronized (this) {
                waiting.put(last += 2, answer);
                frame(1, 5, last, b.toByteArray());
            }
            try { return answer.get(PATIENCE / 2, TimeUnit.MILLISECONDS); } catch (ExecutionException | InterruptedException | TimeoutException e) {
                if (heard < at) end(socket);         // not a word: the network has changed, and nobody has told
                throw new IOException(e);
            }
        }

        private void word(ByteArrayOutputStream b, String text, int... name) {
            for (int n : name) b.write(n);
            int size = text.length();
            if (size < 127) b.write(size); else { b.write(127); for (size -= 127; size > 127; size >>= 7) b.write(size & 127 | 128); b.write(size); }
            for (int i = 0; i < text.length(); i++) b.write(text.charAt(i));
        }

        private synchronized void frame(int kind, int flags, int id, byte[] b) throws IOException {
            byte[] all = new byte[9 + b.length], head = { 0, (byte) (b.length >> 8), (byte) b.length, (byte) kind, (byte) flags, (byte) (id >> 24), (byte) (id >> 16), (byte) (id >> 8), (byte) id };
            System.arraycopy(head, 0, all, 0, 9);
            System.arraycopy(b, 0, all, 9, b.length);
            out.write(all);
        }

        private void listen() {
            Map<Integer, ByteArrayOutputStream> parts = new HashMap<>();
            try {
                DataInputStream in = new DataInputStream(new BufferedInputStream(socket.getInputStream()));
                for (;;) {
                    int size = in.readUnsignedShort() << 8 | in.readUnsignedByte(), kind = in.readUnsignedByte(), flags = in.readUnsignedByte(), id = in.readInt() & Integer.MAX_VALUE;
                    if (size > HEAD || kind == 3 || kind == 7) return;     // it does not want to go on
                    byte[] b = new byte[size];
                    in.readFully(b);
                    heard = now();
                    if ((kind == 4 || kind == 6) && (flags & 1) == 0) frame(kind, 1, 0, kind == 6 ? b : new byte[0]);
                    if (kind == 0 && size > 0) {
                        int from = (flags & 8) == 0 ? 0 : 1, to = from == 0 ? size : Math.max(from, size - (b[0] & 255));
                        parts.computeIfAbsent(id, i -> new ByteArrayOutputStream()).write(b, from, to - from);
                        frame(8, 0, 0, new byte[] { 0, 0, (byte) (size >> 8), (byte) size });
                    }
                    if (kind > 1 || (flags & 1) == 0) continue;
                    ByteArrayOutputStream all = parts.remove(id);
                    CompletableFuture<byte[]> answer;
                    synchronized (this) { answer = waiting.remove(id); }
                    if (answer != null) answer.complete(all == null ? new byte[0] : all.toByteArray());
                }
            } catch (IOException | RuntimeException ignored) { /* it is over */ } finally {
                end(socket);
                synchronized (this) { for (CompletableFuture<byte[]> answer : waiting.values()) answer.completeExceptionally(new IOException("over")); waiting.clear(); }
            }
        }
    }

    /** TLS, with the word that HTTP/2 follows. Android has a public way to say so only since version 10. */
    private static SSLSocket secure(Socket s, String host, int port) throws IOException {
        SSLSocket t = (SSLSocket) ((SSLSocketFactory) SSLSocketFactory.getDefault()).createSocket(s, host, port, true);
        SSLParameters p = t.getSSLParameters();
        p.setEndpointIdentificationAlgorithm("HTTPS");
        try {
            try { SSLParameters.class.getMethod("setApplicationProtocols", String[].class).invoke(p, (Object) new String[] { "h2" }); } catch (NoSuchMethodException old) { t.getClass().getMethod("setAlpnProtocols", byte[].class).invoke(t, (Object) new byte[] { 2, 'h', '2' }); }
        } catch (ReflectiveOperationException e) { throw new IOException(e); }
        t.setSSLParameters(p);
        t.startHandshake();
        return t;
    }

    private static int two(byte[] b, int at) { return (b[at] & 255) << 8 | b[at + 1] & 255; }

    private static int name(byte[] b, int at) {
        while (b[at] != 0) { if ((b[at] & 192) == 192) return at + 2; at += (b[at] & 255) + 1; }
        return at + 1;
    }

    private static Reply read(byte[] b, Map<String, String> signs, String h) throws IOException {
        if (b.length < 12 || b[2] >= 0) throw new IOException("no answer");           // the page of an error, or nothing
        Reply r = new Reply();
        int code = b[3] & 15, error = -1, at = 12, answers = two(b, 6), all = answers + two(b, 8) + two(b, 10);
        boolean zero = false;
        for (int i = two(b, 4); i > 0; i--) at = name(b, at) + 4;
        for (int i = 0; i < all; i++) {
            at = name(b, at);
            int type = two(b, at), seconds = two(b, at + 4) > 0 ? 900 : two(b, at + 6), size = two(b, at + 8);
            at += 10;
            if (type == 1 && size == 4 && i < answers) {
                byte[] a = Arrays.copyOfRange(b, at, at + 4);
                InetAddress there = InetAddress.getByAddress(h, a);
                String sign = signs.get(there.getHostAddress());
                if (sign != null) r.why = sign; else if (there.isAnyLocalAddress()) zero = true; else r.at.add(there);
                r.seconds = Math.min(r.seconds, seconds);
            }
            for (int o = at; type == 41 && o + 4 < at + size; o += 4 + two(b, o + 2)) if (two(b, o) == 15) error = two(b, o + 4);
            at += size;
        }
        if (r.why.isEmpty() && (zero || code == 3)) {
            String sign = signs.get(String.valueOf(error));
            if (sign == null && zero) sign = signs.get("0");
            if (sign != null) r.why = sign;
        }
        r.dead = code != 0 && code != 3;
        return r;
    }

    // ---------- the door ----------

    /** Where the web engine has to go. Opens the door if it is not open yet. */
    int port() throws IOException {
        ServerSocket d = door;
        if (d != null && !d.isClosed()) return d.getLocalPort();
        ServerSocket mine = door = new ServerSocket(0, 128, InetAddress.getByAddress(new byte[] { 127, 0, 0, 1 }));
        Thread t = new Thread(() -> {
            while (!mine.isClosed()) try {
                Socket s = mine.accept();
                open.add(s);
                work.execute(() -> serve(s));
            } catch (IOException | RuntimeException e) { try { Thread.sleep(50); } catch (InterruptedException x) { return; } }
        }, "gate");
        t.setDaemon(true);
        t.start();
        return mine.getLocalPort();
    }

    /** The page is over: so are its connections. */
    void shut() { for (Socket s : open) end(s); }

    /** How often something was stopped since the last call, for each reason. On one page a site counts once. */
    Map<String, Integer> stopped() {
        synchronized (stopped) {
            Map<String, Integer> all = new HashMap<>(stopped);
            stopped.clear();
            return all;
        }
    }

    /** A new page: count anew. */
    void next() { synchronized (stopped) { counted.clear(); } }

    /** Something was stopped, here or already by the app. */
    void count(String host, String why) { synchronized (stopped) { if (counted.add(clean(host))) stopped.merge(why, 1, Integer::sum); } }

    private void end(Socket s) {
        open.remove(s);
        try { s.close(); } catch (IOException ignored) { /* closed already */ }
    }

    private void serve(Socket from) {
        Socket to = null;
        try {
            from.setTcpNoDelay(true);
            InputStream in = new BufferedInputStream(from.getInputStream(), 1 << 15);
            String head = head(in);
            String[] first = head.substring(0, head.indexOf('\r')).split(" ");
            boolean tunnel = first[0].equals("CONNECT"), plain = !tunnel && first.length == 3 && first[1].regionMatches(true, 0, "http://", 0, 7);
            if (!tunnel && !plain) { say(from, "400 Bad Request", ""); return; }
            String path = tunnel ? first[1] : first[1].substring(7);
            int slash = path.indexOf('/');
            String place = slash < 0 ? path : path.substring(0, slash), rest = slash < 0 ? "/" : path.substring(slash);
            int colon = place.lastIndexOf(':') > place.lastIndexOf(']') ? place.lastIndexOf(':') : -1, port = colon < 0 ? 80 : Integer.parseInt(place.substring(colon + 1));
            String h = clean(colon < 0 ? place : place.substring(0, colon));
            Rules r = rules;
            Answer a = check(h);
            // "No" is an answer of the gate only in front of a tunnel. Without one, the web engine would take it for a page of that site. So it gets nothing, which is an error like any other.
            if (!a.why.isEmpty()) { count(h, a.why); if (tunnel) say(from, "403 Forbidden", ""); return; }
            // Without https, everybody on the way could change the page. So it has to be https, unless parents have allowed that very site.
            if ((!tunnel || port == 80) && r.kid && !r.plain && !in(r.hosts, h)) {
                if (tunnel) say(from, "403 Forbidden", ""); else say(from, "307 Temporary Redirect", "Location: https://" + (port == 80 ? h : place) + rest + "\r\n");
                return;
            }
            try { to = dial(r, a, h, port); } catch (IOException e) {
                synchronized (known) { known.remove(h); }
                if (e instanceof Inside) { keep(r, h, new Answer("home", h, null, 600)); count(h, "home"); }
                if (tunnel) say(from, e instanceof Inside ? "403 Forbidden" : "502 Bad Gateway", "");
                return;
            }
            if (r != rules) return;                  // they have changed while it was being dialled
            to.setTcpNoDelay(true);
            if (tunnel) from.getOutputStream().write("HTTP/1.1 200 OK\r\n\r\n".getBytes(StandardCharsets.US_ASCII));
            else to.getOutputStream().write(forward(head, first, rest).getBytes(StandardCharsets.ISO_8859_1));
            Socket there = to;
            CompletableFuture<Void> back = new CompletableFuture<>();
            work.execute(() -> { try { pour(there.getInputStream(), from); } catch (IOException ignored) { /* over */ } finally { back.complete(null); } });
            pour(in, to);
            back.get(60, TimeUnit.SECONDS);
        } catch (IOException | RuntimeException | ExecutionException | InterruptedException | TimeoutException ignored) { /* the page has closed it, or the site */ } finally {
            end(from);
            if (to != null) end(to);
        }
    }

    private static String head(InputStream in) throws IOException {
        StringBuilder all = new StringBuilder();
        while (all.length() < HEAD) {
            int c = in.read();
            if (c < 0) break;
            all.append((char) c);
            if (c == '\n' && all.length() > 3 && all.substring(all.length() - 4).equals("\r\n\r\n")) return all.toString();
        }
        throw new IOException("no request");
    }

    private static void say(Socket to, String what, String more) throws IOException { to.getOutputStream().write(("HTTP/1.1 " + what + "\r\n" + more + "Content-Length: 0\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.ISO_8859_1)); }

    /** The request as the site itself wants to have it. */
    private static String forward(String head, String[] first, String rest) {
        StringBuilder all = new StringBuilder(first[0] + " " + rest + " " + first[2] + "\r\n");
        String[] lines = head.split("\r\n");
        for (int i = 1; i < lines.length; i++) if (!lines[i].toLowerCase(Locale.ROOT).matches("(proxy-|connection:|keep-alive:).*")) all.append(lines[i]).append("\r\n");
        return all + "Connection: close\r\n\r\n";
    }

    /** A site that leads to this device or to a box at home. */
    private static final class Inside extends IOException { }

    private static boolean inside(InetAddress a) {
        byte[] b = a.getAddress();
        return a.isSiteLocalAddress() || a.isLoopbackAddress() || a.isLinkLocalAddress() || a.isAnyLocalAddress() || a.isMulticastAddress() || b.length == 16 && (b[0] & 254) == 252 || b.length == 4 && b[0] == 100 && (b[1] & 192) == 64;
    }

    /** First where the service says the site is, then where the device finds it: some networks know only their own kind of address. */
    private Socket dial(Rules r, Answer a, String h, int port) throws IOException {
        boolean anywhere = !r.kid || r.home || in(r.hosts, h);
        InetSocketAddress by = r.home ? null : proxy(a.name);
        for (int i = a.at == null ? 1 : 0; i < 2; i++) {
            if (i == 1 && by != null) return through(by, a.name, port);
            for (InetAddress there : i == 0 ? a.at : r.home ? new InetAddress[]{InetAddress.getLoopbackAddress()} : InetAddress.getAllByName(a.name)) {
                if (!anywhere && inside(there)) throw new Inside();
                if (by == null) try { return dial(new InetSocketAddress(there, port), a.name); } catch (IOException ignored) { /* the next one */ }
            }
        }
        throw new IOException(h);
    }

    /** "name" is only for the tests, which have no internet. */
    Socket dial(InetSocketAddress there, String name) throws IOException {
        Socket s = new Socket();
        open.add(s);
        try { s.connect(there, PATIENCE); } catch (IOException e) { end(s); throw e; }
        return s;
    }

    /** The network of a school or an office can have a proxy of its own. Then only that one leads outside. */
    private static InetSocketAddress proxy(String name) {
        try {
            for (Proxy p : ProxySelector.getDefault().select(URI.create("https://" + name))) if (p.type() == Proxy.Type.HTTP) return (InetSocketAddress) p.address();
        } catch (RuntimeException ignored) { /* a name that no address can have */ }
        return null;
    }

    private Socket through(InetSocketAddress by, String name, int port) throws IOException {
        Socket s = dial(by.isUnresolved() ? new InetSocketAddress(by.getHostString(), by.getPort()) : by, name);
        String there = (name.indexOf(':') < 0 ? name : "[" + name + "]") + ":" + port;
        s.getOutputStream().write(("CONNECT " + there + " HTTP/1.1\r\nHost: " + there + "\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
        if (head(s.getInputStream()).split(" ", 3)[1].equals("200")) return s;
        end(s);
        throw new IOException(name);
    }

    private static void pour(InputStream from, Socket to) {
        byte[] b = new byte[1 << 15];
        try {
            OutputStream out = to.getOutputStream();
            for (int n; (n = from.read(b)) >= 0; ) out.write(b, 0, n);
        } catch (IOException ignored) { /* over */ } finally {
            try { to.shutdownOutput(); } catch (IOException ignored) { /* over */ }
        }
    }
}
