#!/usr/bin/env python3
"""Co-op smoke test: five browser players against a LOCAL relay (services/arcade-relay: npx wrangler@4.166.0 dev --port 8787).
The host makes a room, three guests join by link (a fifth is turned away), the host starts lesson 3; a guest walks, meows,
hacks; a guest sits on the laptop and is carried off by Marcus and handed back; one leaves; the lesson ends for everyone;
a restart brings everyone back; the host leaves and the guests return to the manual. Prints what each page sees.
"""
from playwright.sync_api import sync_playwright
import subprocess, time, json, os
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(HERE, 'test', 'out', 'coop-')
srv = subprocess.Popen(['python3','-m','http.server','8772','--bind','127.0.0.1'], cwd=HERE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
URL='http://127.0.0.1:8772/stafftraining.html'
with sync_playwright() as p:
    b = p.chromium.launch(**({'executable_path': '/opt/pw-browsers/chromium'} if os.path.exists('/opt/pw-browsers/chromium') else {}), args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    errs = {}
    def page(name, url):
        ctx = b.new_context(viewport={'width':800,'height':560}); pg = ctx.new_page(); errs[name]=[]
        pg.on('pageerror', lambda e: errs[name].append(str(e))); pg.on('console', lambda m: m.type=='error' and errs[name].append(m.text))
        pg.goto(url); pg.wait_for_timeout(1500); pg.evaluate("ST.setQuality(0)"); return pg
    A = page('A', URL)
    A.click('#netBtn'); A.fill('#netName', 'Hosty'); A.click('#netCreate'); A.wait_for_timeout(1500)
    code = A.inner_text('#netRoomCode'); print('room', code)
    B = page('B', URL + '?room=' + code); C = page('C', URL + '?room=' + code); D = page('D', URL + '?room=' + code); E = page('E', URL + '?room=' + code)
    A.wait_for_timeout(2500)
    print('E (5th) status', E.inner_text('#netStatus')); E.context.close()
    print('A status', A.inner_text('#netStatus')); print('B status', B.inner_text('#netStatus'))
    print('B tries to start:', B.evaluate("ST.start(0), ST.G.phase"))
    A.evaluate("ST.start(2)"); A.wait_for_timeout(3500)
    st = lambda pg: pg.evaluate("({phase: ST.G.phase, role: NET.role, n: NET.n, k: +NET.k.toFixed(2), slots: NET.slots.size, others: NET.others.size, cat: ST.state().cat, clock: ST.state().clock, staff: ST.state().staff.map(s => [s.n, s.x, s.z, s.pose])})")
    for n, pg in (('A',A),('B',B),('C',C),('D',D)): print(n, json.dumps(st(pg)))
    B.evaluate("ST.input({thr: 1, steer: 0.3})"); B.wait_for_timeout(1500); B.evaluate("ST.input(null)"); B.wait_for_timeout(600)
    print('B cat', B.evaluate("ST.state().cat"), 'host sees', A.evaluate("[...NET.slots.values()].map(s => [s.pid, +s.c.x.toFixed(2), +s.c.z.toFixed(2), s.c.mode])"))
    print('coats', [pg.evaluate("ST.CAT.coat") for pg in (A,B,C,D)])
    B.evaluate("ST.hack(true)"); B.wait_for_timeout(2000); B.evaluate("ST.hack(false)"); B.wait_for_timeout(800); print('hacks on host', A.evaluate("ST.G.stats.hacks"), 'B mode', B.evaluate("ST.CAT.mode"))
    D.context.close(); A.wait_for_timeout(1500); print('after D left: host slots', A.evaluate("NET.slots.size"), 'n', A.evaluate("NET.n"), 'B others', B.evaluate("NET.others.size"))
    m0 = A.evaluate("ST.G.stats.meows"); B.evaluate("ST.press('meow')"); A.wait_for_timeout(800); print('meows on host', m0, '->', A.evaluate("ST.G.stats.meows"))
    # C walks onto the desk and sits on the laptop
    C.evaluate("ST.tp(5.3, 1.3, Math.PI/2, 0.75)"); C.wait_for_timeout(800); print('C ctx', C.evaluate("[CTX.mis && CTX.mis.label, CTX.charm && CTX.charm.label]"))
    C.evaluate("ST.press('mis')"); C.wait_for_timeout(1500)
    print('C after mis', json.dumps(C.evaluate("({cat: ST.state().cat, locked: NET.locked, obj: ST.state().obj, extra: ST.state().extra})")))
    print('host view of C', A.evaluate("[...NET.slots.values()].map(s => [s.pid, s.c.mode, s.c.sit && s.c.sit.kind, s.ha, s.ep])"), 'lead', A.evaluate("NET.lead && NET.lead.pid"))
    A.wait_for_timeout(4000)
    print('A staff', A.evaluate("ST.state().staff.map(s => [s.n, s.plan, s.pose, s.say])")); print('C staff', C.evaluate("ST.state().staff.map(s => [s.n, s.plan, s.pose, s.say])"))
    print('C cat', C.evaluate("ST.state().cat"), C.evaluate("NET.locked"))
    for n, pg in (('A',A),('B',B),('C',C)): pg.screenshot(path=OUT+'mp'+n+'.png')
    A.wait_for_timeout(5000)
    print('C cat later', C.evaluate("ST.state().cat"), C.evaluate("NET.locked"), 'host', A.evaluate("[...NET.slots.values()].map(s => [s.c.mode, s.ha, s.ep])"))
    A.evaluate("ST.finish(true)"); A.wait_for_timeout(1500)
    for n, pg in (('A',A),('B',B),('C',C)): print(n, 'phase', pg.evaluate("ST.G.phase"), pg.evaluate("ST.G.result"))
    A.evaluate("ST.start(2)"); A.wait_for_timeout(2500); print('restart', [pg.evaluate("[ST.G.phase, NET.role]") for pg in (A,B,C)])
    A.context.close(); B.wait_for_timeout(2500); print('host gone', [pg.evaluate("[ST.G.phase, NET.role]") for pg in (B,C)], B.inner_text('#netStatus'))
    print(errs)
    b.close()
srv.kill()
