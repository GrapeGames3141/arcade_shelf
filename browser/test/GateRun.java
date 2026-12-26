package com.thearcadeshelf.app;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.List;

/**
 * Runs the gate of the Android app on a computer, for gate.mjs. It reads one command in a line, with tabs between the words, and answers
 * in one line. GATE_TO: a port of this computer, where all websites are for the test.
 */
final class GateRun {
    static final class Test extends Gate {
        private static final String TO = System.getenv("GATE_TO");

        @Override Socket dial(InetSocketAddress there, String name) throws IOException {
            System.out.println("dial\t" + name + "\t" + there.getAddress().getHostAddress() + "\t" + there.getPort());
            if (there.getAddress().getHostAddress().equals("203.0.113.99")) throw new IOException("nobody is there");
            return super.dial(TO == null || there.getAddress().isLoopbackAddress() ? there : new InetSocketAddress(InetAddress.getLoopbackAddress(), Integer.parseInt(TO)), name);
        }
    }

    public static void main(String[] none) throws IOException {
        Gate gate = new Test();
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.UTF_8));
        for (String line; (line = in.readLine()) != null; ) {
            String[] m = line.split("\t", -1);
            String number = m[0], what = m[1];
            new Thread(() -> {
                try {
                    String answer = "";
                    if (what.equals("rules")) gate.rules(rules(m));
                    else if (what.equals("port")) answer = "" + gate.port();
                    else if (what.equals("page")) answer = String.valueOf(gate.page(m[2]));
                    else if (what.equals("begin")) answer = String.valueOf(gate.begin(m[2]));
                    else if (what.equals("decide")) answer = gate.decide(m[2]);
                    else if (what.equals("look")) answer = gate.look(m[2], rules(m).ask);
                    else if (what.equals("stopped")) answer = gate.stopped().toString();
                    else if (what.equals("next")) gate.next();
                    else if (what.equals("shut")) gate.shut();
                    else if (what.equals("bad")) gate.bad(m[2]);
                    System.out.println("answer\t" + number + "\t" + answer);
                } catch (Exception e) { System.out.println("answer\t" + number + "\tERROR " + e); }
            }).start();
        }
        System.exit(0);
    }

    /** "name=value", with "|" between the parts of a value. */
    private static Gate.Rules rules(String[] m) {
        Gate.Rules r = new Gate.Rules();
        r.key = String.join("\t", Arrays.asList(m).subList(1, m.length));
        for (String part : m) {
            int is = part.indexOf('=');
            if (is < 0) continue;
            String name = part.substring(0, is), value = part.substring(is + 1);
            List<String> all = value.isEmpty() ? List.of() : List.of(value.split("\\|"));
            if (name.equals("kid")) r.kid = value.equals("1");
            else if (name.equals("home")) r.home = value.equals("1");
            else if (name.equals("plain")) r.plain = value.equals("1");
            else if (name.equals("reach")) r.reach = Integer.parseInt(value);
            else if (name.equals("hosts")) r.hosts.addAll(all);
            else if (name.equals("ok")) r.ok.addAll(all);
            else if (name.equals("trust")) r.trust.addAll(all);
            else if (name.startsWith("no.")) r.no.put(name.substring(3), all);
            else if (name.equals("to")) for (String t : all) r.to.add(t.split(">"));
            else if (name.equals("ask")) {
                Gate.Service s = new Gate.Service(all.get(0), all.get(1).contains("main"), all.get(1).contains("h2"));
                for (String sign : all.subList(2, all.size())) s.signs.put(sign.substring(0, sign.lastIndexOf(':')), sign.substring(sign.lastIndexOf(':') + 1));
                r.ask.add(s);
            }
        }
        return r;
    }
}
