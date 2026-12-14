"""Headless checks for Cat Distribution System (Python Playwright + SwiftShader).
usage: python test/shot.py js "<expr>" "shot:name" ...   |  python test/shot.py menu | bots [name..] | fuzz [n..] | mobile [sandbox] | next | views | card
Serves the game folder itself; screenshots go to test/out/.
"""
import sys, os, json, threading, http.server, socketserver, functools
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
OUT = os.path.join(HERE, 'out'); os.makedirs(OUT, exist_ok=True)
scen = sys.argv[1] if len(sys.argv) > 1 else 'menu'
PORT = 8771
HK = 1.25   # the game's floor-plan scale (parts/20-world.js); ST.tp takes plan coordinates, ST.state() reports world ones

def serve():
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    socketserver.TCPServer.allow_reuse_address = True
    srv = socketserver.TCPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT))
    threading.Thread(target=srv.serve_forever, daemon=True).start(); return srv

def launch(p):
    exe = next((x for x in ('/usr/bin/google-chrome', '/opt/pw-browsers/chromium') if os.path.exists(x)), None)
    return p.chromium.launch(executable_path=exe, headless=True, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'])

def page_for(b, w, h, mobile=False, test=True, sandbox=False):
    ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1, is_mobile=mobile, has_touch=mobile)
    pg = ctx.new_page(); logs = []
    # sandbox=True imitates a locked-down preview frame: Gamepad API and storage both throw
    if sandbox: pg.add_init_script("navigator.getGamepads = () => { throw new DOMException('gamepad disallowed', 'SecurityError'); }; try { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('no storage', 'SecurityError'); } }); } catch (e) {}")
    pg.on('console', lambda m: logs.append(f'[{m.type}] {m.text}'))
    pg.on('pageerror', lambda e: logs.append(f'[pageerror] {e}'))
    pg.goto(f'http://127.0.0.1:{PORT}/catdistribution.html' + ('?test' if test else ''), wait_until='load')
    pg.wait_for_timeout(1200)
    return pg, logs

def shot(pg, name):
    pg.evaluate('ST.render()'); pg.screenshot(path=os.path.join(OUT, name + '.png')); print('shot', name)

def errs(logs):
    bad = [l for l in logs if ('error' in l.lower() or 'warn' in l.lower()) and 'GPU stall' not in l and 'favicon' not in l and '404' not in l]
    for l in bad[:6]: print('  LOG', l[:600])
    return bad


VIEWS = [
  ('landing', "ST.start(0); ST.step(17); ST.tp(3.3, 5.6, 2.6); ST.step(3.2)"),
  ('seen', "ST.start(0); ST.tp(2.9, 3.0, 3.14); HUM[0].seat = null; HUM[0].x = hk(1.0); HUM[0].z = hk(1.5); HUM[0].h = 0.6; setPlan(HUM[0], 'x', [stepWait(0.2, 'stand')]); ST.step(3.4)"),
  ('notours', "ST.start(1); ST.step(8)"),
  ('printer', "ST.start(2); ST.tp(5.6, 2.42, -1.57, 0.68); ST.step(0.2); ST.press('mis'); ST.step(2.5)"),
  ('landlord', "ST.start(3); ST.step(13); ST.tp(-0.4, 3.4, -1.9); ST.step(0.3)"),
  ('name', "ST.start(4); ST.step(9); ST.tp(-1.6, 2.4, -1.2); ST.step(0.3)"),
]

CARD_JS = r"""() => {
  SETTINGS.quality = 3; ST.start(0);
  const M = HUM[0], D = HUM[1];
  const stand = (h, x, z, face, pose) => { h.seat = null; h.pinned = false; h.x = x; h.z = z; h.y = 0; h.h = face; h.carry = null; setPlan(h, 'photo', [stepUntil(() => false, pose)], 9); h.pose = pose; humanPoseUpdate(h, 0, true); };
  stand(D, hk(3.12), hk(4.15), -0.1, 'hips'); stand(M, hk(2.72), hk(3.25), 0.1, 'shrug');
  DOORS.front.open = DOORS.front.tgt = 1; LESSON.S.doorBy = D; D.planName = 'answer';
  G.boxAt.x = hk(3.5); G.boxAt.z = hk(4.98);
  ST.tp(2.62, 5.0, Math.PI - 0.3); doStare(D); ST.step(1.2);
  D.lookCat = 9; M.lookCat = 9; D.talkT = 9; D.headYaw = -0.2; CAT.pose.eye = 1.15; CAT.pose.pupil = 0.75;
  window.camUpdate = () => {};
  CAM.pos = [hk(3.05), 1.25, hk(6.24)]; CAM.tgt = [hk(3.0), 0.7, hk(4.6)]; CAM.fov = 64 * Math.PI / 180;
  document.getElementById('hud').classList.add('hidden'); document.getElementById('labels').style.display = 'none';
  G.pops = []; G.narr = []; buildScene(); renderFrame(3);
}"""

BOTS = ['delivery', 'delivery2', 'notours', 'found', 'landlord', 'name']
PHASE_OF = {'delivery': 0, 'delivery2': 0, 'notours': 1, 'found': 2, 'landlord': 3, 'name': 4}

with sync_playwright() as p:
    srv = serve(); b = launch(p)
    if scen == 'js':
        args = sys.argv[2:]; size = (1280, 720)
        if args and args[0].startswith('size:'): w, h = args[0][5:].split('x'); size = (int(w), int(h)); args = args[1:]
        pg, logs = page_for(b, size[0], size[1], mobile=size[0] < 500)
        for a in args:
            if a.startswith('shot:'): shot(pg, a[5:])
            else:
                r = pg.evaluate(a); print(r if isinstance(r, str) else json.dumps(r))
        errs(logs)

    elif scen == 'menu':
        pg, logs = page_for(b, 1280, 720); shot(pg, 'menu'); pg.click('#toc button'); pg.wait_for_timeout(300); shot(pg, 'brief'); errs(logs)

    elif scen == 'bots':
        # a scripted bot per phase (test/bots.js); prints what each reached
        which = sys.argv[2:] or BOTS
        pg, logs = page_for(b, 640, 360); pg.evaluate('ST.setQuality(0)')
        bots = open(os.path.join(HERE, 'bots.js'), encoding='utf-8').read(); res = []
        for name in which:
            pg.evaluate(bots); pg.evaluate(f'window.LOGN = {int(os.environ.get("LOGN", 0))}; ST.G.log = []; ST.start({PHASE_OF[name]})')
            r = pg.evaluate(f'BOTS[{json.dumps(name)}]()')
            if r['phase'] == 'play' and r['canFinish']: pg.evaluate('ST.finish()')
            g = pg.evaluate('ST.G.result'); print(f'BOT {name}:', json.dumps(r)[:int(os.environ.get('OUTN', 1800))], '\n   result', g); res.append((name, bool(g and g['win']), g and g['grade']))
            shot(pg, f'bot-{name}')
        print('RESULTS', res); errs(logs)

    elif scen == 'fuzz':
        # random input for a while per phase; fails on NaN positions or console errors
        which = [int(a) for a in sys.argv[2:]] or [0, 1, 2, 3, 4]
        pg, logs = page_for(b, 640, 360); pg.evaluate('ST.setQuality(0)')
        for li in which:
            r = pg.evaluate("""(li) => { ST.start(li); let s = 12345 + li; const R = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; const seen = new Set(); let bad = 0, outs = 0, t = 0;
              for (; t < 150 && ST.G.phase === 'play'; t += 0.25) { if (R() < 0.3) ST.input({ thr: R() < 0.8 ? 1 : -1, steer: R() * 2 - 1 }); const k = R(); if (k < 0.1) ST.press('jump'); else if (k < 0.2) ST.press('meow'); else if (k < 0.24) ST.press('zoom'); else if (k < 0.42) ST.press('mis'); else if (k < 0.6) ST.press('charm');
                if (R() < 0.01 && DOORS.front.open < 0.1) ST.tp(2.9, R() < 0.5 ? 5.2 : 3.8, 3.14);
                ST.step(0.25); const st = ST.state(); if (st.mis) seen.add(st.mis); if (st.charm) seen.add(st.charm); if (st.out) outs++; if (![CAT.x, CAT.y, CAT.z, CAT.h].every(Number.isFinite) || HUM.concat(VIS).some(h => ![h.x, h.z, h.h].every(Number.isFinite))) bad++; }
              ST.input(null); const st = ST.state(); return { li, t, phase: st.phase, bad, outs, obj: st.obj, extra: st.extra, dignity: st.cat.dignity, pat: st.staff.map(h => h.pat), ctx: [...seen].sort().join(', ') }; }""", li)
            print('FUZZ', json.dumps(r)[:1200]); pg.evaluate("ST.G.phase === 'play' && ST.finish(false)")
        errs(logs)

    elif scen == 'card':
        # stages and renders the arcade card (test/out/catdistribution.webp, 800x560)
        pg, logs = page_for(b, 800, 560); pg.evaluate(CARD_JS); pg.wait_for_timeout(200)
        png = os.path.join(OUT, 'card.png'); pg.screenshot(path=png)
        try:
            from PIL import Image; Image.open(png).convert('RGB').save(os.path.join(OUT, 'catdistribution.webp'), 'WEBP', quality=86); print('card', os.path.getsize(os.path.join(OUT, 'catdistribution.webp')), 'bytes')
        except ImportError: print('Pillow missing: card.png written, convert it to webp by hand')
        errs(logs)

    elif scen == 'views':
        # staged screenshots of each phase for looking at
        pg, logs = page_for(b, 1280, 720); pg.evaluate('ST.setQuality(2)')
        for name, js in VIEWS: pg.evaluate(js); shot(pg, 'v-' + name)
        errs(logs)

    elif scen == 'next':
        # real clicks: field report -> NEXT PHASE -> BEGIN for every phase, then the placement notice, in a locked-down frame
        pg, logs = page_for(b, 390, 844, mobile=True, sandbox=True)
        pg.tap('#toc button'); pg.wait_for_timeout(200)
        n = pg.evaluate('ST.LESSONS.length')
        for i in range(n):
            pg.tap('#bBegin'); pg.wait_for_timeout(150); ok = pg.evaluate('[ST.G.phase, ST.G.li]'); pg.evaluate('ST.step(1); ST.finish()'); pg.wait_for_timeout(150)
            print(i, ok, pg.evaluate("document.getElementById('rTitle').textContent + ' / ' + document.getElementById('stamp').textContent + ' / ' + document.getElementById('rNext').textContent"))
            if i == 0: pg.screenshot(path=os.path.join(OUT, 'n-report.png'))
            pg.tap('#rNext'); pg.wait_for_timeout(200)
        print('end:', pg.evaluate("document.getElementById('bTitle').textContent + ' / ' + document.getElementById('bBegin').textContent")); pg.screenshot(path=os.path.join(OUT, 'n-notice.png'))
        pg.tap('#bBegin'); pg.wait_for_timeout(200); print('menu:', pg.evaluate('ST.G.phase'), pg.evaluate("[...document.querySelectorAll('#toc button')].map(b => b.textContent).join(' | ')")); errs(logs)

    elif scen == 'mobile':
        # real loop (no ?test), real taps and a real joystick drag
        pg, logs = page_for(b, 390, 844, mobile=True, test=False, sandbox='sandbox' in sys.argv)
        pg.screenshot(path=os.path.join(OUT, 'r-menu.png'))
        pg.tap('#toc button'); pg.wait_for_timeout(400); pg.screenshot(path=os.path.join(OUT, 'r-brief.png'))
        pg.tap('#bBegin'); pg.wait_for_timeout(1500); pg.screenshot(path=os.path.join(OUT, 'r-play0.png'))
        cdp = pg.context.new_cdp_session(pg)
        def touch(kind, pts): cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, (x, y) in enumerate(pts)]})
        jb = pg.evaluate("(() => { const r = document.getElementById('joyBase').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()"); jx, jy = jb
        touch('touchStart', [(jx, jy)]); touch('touchMove', [(jx, jy - 55)]); pg.wait_for_timeout(1200)
        print('joystick up:', pg.evaluate('[ST.IN.thr.toFixed(2), ST.IN.steer.toFixed(2), ST.CAT.z.toFixed(2)]'))
        touch('touchMove', [(jx + 50, jy - 15)]); pg.wait_for_timeout(500); print('joystick right:', pg.evaluate('[ST.IN.thr.toFixed(2), ST.IN.steer.toFixed(2), ST.CAT.h.toFixed(2)]'))
        touch('touchEnd', []); pg.wait_for_timeout(200); print('released:', pg.evaluate('[ST.IN.thr, ST.IN.steer]'))
        pg.tap('#bMeow'); pg.wait_for_timeout(300); print('meows', pg.evaluate('ST.G.stats.meows'))
        pg.tap('#bJump'); pg.wait_for_timeout(900); print('cat', pg.evaluate('ST.state().cat'))
        pg.evaluate('ST.tp(2.9, 4.95, 3.14)'); pg.wait_for_timeout(300); print('ctx at door', pg.evaluate('[ST.state().mis, ST.state().charm]'))
        pg.tap('#bMis'); pg.wait_for_timeout(900); pg.screenshot(path=os.path.join(OUT, 'r-paw.png')); print('after mischief', pg.evaluate('[ST.state().cat.mode, ST.HUM.map(h => h.demand && Math.round(h.demand.will))]'))
        pg.tap('#bZoom'); pg.wait_for_timeout(1500); print('zoomed', pg.evaluate('[ST.G.stats.zooms, ST.state().cat]'))
        pg.tap('#pauseBtn'); pg.wait_for_timeout(300); pg.screenshot(path=os.path.join(OUT, 'r-pause.png')); print('paused', pg.evaluate('ST.G.paused'))
        pg.tap('#pResume'); pg.wait_for_timeout(200)
        pg.set_viewport_size({'width': 844, 'height': 390}); pg.wait_for_timeout(500); pg.screenshot(path=os.path.join(OUT, 'r-land.png'))
        print('fps', pg.evaluate('ST.RSTAT.fps.toFixed(1)'), 'draws', pg.evaluate('[ST.RSTAT.draws, ST.RSTAT.inst]'))
        errs(logs)
    b.close(); srv.shutdown()
