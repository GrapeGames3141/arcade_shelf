"""Headless checks for Staff Training (Python Playwright + SwiftShader).
usage: python test/shot.py js "<expr>" "shot:name" ...   |  python test/shot.py menu | mobile [sandbox] | tap | next | lessons [n..] | fuzz [n..] | card | walls | meow
Serves the game folder itself; screenshots go to test/out/.
"""
import sys, os, json, threading, http.server, socketserver, functools
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
OUT = os.path.join(HERE, 'out'); os.makedirs(OUT, exist_ok=True)
scen = sys.argv[1] if len(sys.argv) > 1 else 'menu'
PORT = int(os.environ.get('ST_PORT', 8771))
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
    pg.goto(f'http://127.0.0.1:{PORT}/stafftraining.html' + ('?test' if test else ''), wait_until='load')
    pg.wait_for_timeout(1200)
    return pg, logs

def shot(pg, name):
    pg.evaluate('ST.render()'); pg.screenshot(path=os.path.join(OUT, name + '.png')); print('shot', name)

def errs(logs):
    bad = [l for l in logs if ('error' in l.lower() or 'warn' in l.lower()) and 'GPU stall' not in l and 'favicon' not in l and '404' not in l]
    for l in bad[:25]: print('  LOG', l[:600])
    return bad

CARD_JS = r'''() => {
  SETTINGS.quality = 3; ST.start(2);
  // stage: both staff in the kitchen aisle behind the island, facing the cat
  const M = HUM[0], D = HUM[1];
  const stand = (h, x, z, pose) => { h.seat = null; h.pinned = false; h.x = x; h.z = z; h.y = 0; h.h = 0; h.carry = null; setPlan(h, 'photo', [stepUntil(() => false, pose)], 9); h.pose = pose; humanPoseUpdate(h, 0, true); };
  stand(M, ...P(0.75, -3.4), 'shrug'); stand(D, ...P(-1.02, -3.36), 'facepalm');
  ST.tp(-0.25, -2.5, 0, 0.92); ST.step(0.4);
  const mug = PROPS.find(p => p.def.id === 'cmug');
  doKnock(mug); ST.step(0.2);
  const cp = P(0.02, -0.82), camPos = [cp[0], 1.24, cp[1]];   // east of the kitchen wall's end
  CAT.lookAt = { x: camPos[0], z: camPos[2], y: camPos[1] + 0.25 };
  ST.step(0.7);
  M.lookCat = 9; D.lookCat = 0; M.headYaw = -0.5; M.patience = 20; M.talkT = 9;
  // the mug, caught just past the edge
  mug.st = 'fall'; [mug.x, mug.z] = P(-0.2, -2.05); mug.z += 0.07; mug.y = 0.88; mug.tilt = 1.0; mug.rot = 2.4; mug.vx = mug.vz = mug.vy = 0; mug.spin = 0;
  CAT.pose.paw = 1; CAT.pose.pupil = 0.7; CAT.pose.eye = 1.1; CAT.blink = 3;
  window.camUpdate = () => {};
  CAM.pos = camPos; const ct = P(0.0, -2.55); CAM.tgt = [ct[0], 1.06, ct[1]]; CAM.fov = 42 * Math.PI / 180;
  document.getElementById('hud').classList.add('hidden'); document.getElementById('labels').style.display = 'none';
  G.pops = []; buildScene(); renderFrame(3);
}'''

srv = serve()
with sync_playwright() as p:
    b = launch(p)
    if scen == 'js':
        w, h = 1280, 720
        args = sys.argv[2:]
        if args and args[0].startswith('size:'): w, h = map(int, args[0][5:].split('x')); args = args[1:]
        pg, logs = page_for(b, w, h, mobile=w < 600)
        for expr in args:
            if expr.startswith('shot:'): shot(pg, expr[5:]); continue
            r = pg.evaluate(expr)
            if r is not None: print(json.dumps(r) if not isinstance(r, str) else r)
        errs(logs)
    elif scen == 'menu':
        pg, logs = page_for(b, 1280, 720); shot(pg, 'menu'); errs(logs)

    elif scen in ('lessons', 'play'):
        which = [int(a) for a in sys.argv[2:]] or [0, 1, 2, 3, 4, 5]
        pg, logs = page_for(b, 960, 540)
        ev = pg.evaluate
        def step(t): ev(f'ST.step({t})')
        def tp(x, z, h, y=None): ev(f'ST.tp({x},{z},{h}' + (f',{y})' if y is not None else ')'))
        def tpw(x, z, h, y=None): ev(f'ST.tpw({x},{z},{h}' + (f',{y})' if y is not None else ')'))   # world coordinates
        def press(n, wait=0.6): ev(f"ST.press('{n}')"); step(wait)
        def st(): return ev('ST.state()')
        def until(cond, mx=60, act=None, dt=0.5):
            t = 0
            while t < mx:
                s = st()
                if s['phase'] != 'play' or cond(s): return t
                if act: act(s)
                else: step(dt)
                t += dt
            return -1
        def summary(tag):
            s = st(); print(f"  [{tag}] clock {s['clock']} phase {s['phase']} obj {s['obj']} extra {s['extra']} dignity {s['cat']['dignity']} pat {[h['pat'] for h in s['staff']]} status {s['status']} canFinish {s['canFinish']}")
        ev('ST.setQuality(1)'); results = []
        def won(li):
              ok = ev('ST.G.canFinish'); results.append((li + 1, ok)); print(f'  => lesson {li+1} objectives', 'DONE' if ok else 'NOT DONE', ev('LESSON.title'))
        for li in which:
          base = ev(f'(ST.LESSONS[{li}].basic ?? ({li} < 6 ? {li} : -1))')
          if base < 0: print('lesson', li + 1, 'is a story lesson: use the story scenario'); continue
          g = lambda k: ev(f'LESSON.{k} || 0')
          if base == 0:
              print('LESSON 1'); ev(f'ST.start({li})'); tp(-4.45, -3.75, 3.14); step(0.3)
              t = until(lambda s: s['staff'][0]['plan'] == 'feed', 90, lambda s: press('mis')); print('  marcus caved after', t, 's')
              until(lambda s: s['bowl'] > 0, 40); shot(pg, 'b1-fed'); ev('ST.tpw(BOWL.x + 0.46, BOWL.z, -1.57)'); step(0.3); print('  charm =', st()['charm']); press('charm', 3.0); summary('ate')
              shot(pg, 'b1-ate'); ev('ST.finish()'); step(0.1); pg.wait_for_timeout(200); pg.screenshot(path=os.path.join(OUT, 'b1-report.png')); print('  result', ev('ST.G.result')); results.append((li + 1, ev('ST.G.result') and ev('ST.G.result.win')))
          if base == 1:
              def follow(i):   # stay at their feet, like a player would
                  if ev(f'Math.hypot(HUM[{i}].x - CAT.x, HUM[{i}].z - CAT.z)') > 1.3: ev(f'(() => {{ const h = HUM[{i}], p = navNearestFree(h.x + Math.sin(h.h) * 0.8, h.z + Math.cos(h.h) * 0.8); ST.tpw(p[0], p[1], h.h + Math.PI); }})()'); step(0.2)
              print('LESSON 2'); ev(f'ST.start({li})'); tp(1.3, -2.6, 3.14); step(0.3)
              t = until(lambda s: s['staff'][0]['plan'] == 'feed', 60, lambda s: press('meow' if s['staff'][0]['pat'] > 45 else 'charm', 0.9)); print('  marcus feeding after', t)
              until(lambda s: s['bowl'] > 0, 40); ev('ST.tpw(BOWL.x + 0.46, BOWL.z, -1.57)'); step(0.2); press('charm', 3.0); summary('meal1'); shot(pg, 'b2-meal1')
              t = until(lambda s: s['staff'][1]['pose'] == 'cook' and s['staff'][1]['plan'] == 'routine', 120); print('  dana in kitchen after', t, st()['clock'], st()['staff'][1]); tp(1.2, -2.5, 3.14); step(0.2); shot(pg, 'b2-dana')
              t = until(lambda s: s['staff'][1]['plan'] == 'feed', 90, lambda s: (follow(1), press('meow' if (s['staff'][1]['will'] or 999) < 25 and s['staff'][1]['pat'] > 25 else 'charm' if s['staff'][1]['pat'] < 45 or (s['staff'][1]['guilt'] < 55 and ev('HUM[1].knowsFed')) else 'meow', 0.9))); print('  dana feeding after', t, st()['clock'], 'knows', ev('ST.HUM.map(h=>h.knowsFed)'))
              until(lambda s: s['bowl'] > 0, 40); ev('ST.tpw(BOWL.x + 0.46, BOWL.z, -1.57)'); step(0.2); press('charm', 3.0); summary('meal2'); step(40); summary('later'); shot(pg, 'b2-later'); won(li)
          if base == 2:
              print('LESSON 3'); ev(f'ST.start({li})');
              def sit(s):
                  if s['cat']['mode'] == 'free': tp(5.45, 0.85, 0.0, 0.75); step(0.2); press('mis', 0.5)
                  else: step(0.5)
              tp(5.45, 0.85, 0.0, 0.75); step(0.2); print('  ctx', st()['mis'], st()['charm']); press('charm', 1.6); shot(pg, 'b3-meeting');
              t = until(lambda s: 'laptop:Y' in s['obj'], 150, sit); print('  laptop done after', t, 'status', st()['status']); shot(pg, 'b3-laptop'); summary('laptop')
              tp(-3.5, 3.62, -1.57, 0.45); step(0.3); print('  ctx', st()['mis'], st()['charm'])
              def lapAct(s):   # ask until the lap is offered, claim it, and come back to the sofa after being carried off
                  if s['cat']['mode'] == 'held' or s['cat']['sit'] == 'lap': step(0.5); return
                  if s['cat']['sit'] != 'lap' and ev('Math.hypot(HUM[1].x - CAT.x, HUM[1].z - CAT.z)') > 1.4: tp(-3.5, 3.62, -1.57, 0.45); step(0.3); return
                  ok = ev('!!(LESSON.S.lapOk && LESSON.S.lapOk[1])')
                  press('charm' if (ok and 'CLAIM' in (s['charm'] or '')) or s['staff'][1]['pat'] < 45 else 'meow', 0.9)
              t = until(lambda s: s['cat']['sit'] == 'lap', 120, lapAct); print('  lap after', t); shot(pg, 'b3-lap'); t = until(lambda s: 'lap:Y' in s['obj'], 150, lapAct); print('  lap held after', t); summary('lap'); won(li)
          if base == 3:
              print('LESSON 4'); ev(f'ST.start({li})')
              def soothe():   # a grumpy staffer gets slow blinks before the next complaint, as a player would
                  for k in range(2):
                      s = st(); lo = [i for i, p in enumerate(s['staff']) if p['pat'] < 45 and p['plan'] not in ('door', 'carry', 'shower')]
                      if not lo: return
                      i = lo[0]; ev(f'(() => {{ const h = HUM[{i}], p = navNearestFree(h.x + Math.sin(h.h) * 0.7, h.z + Math.cos(h.h) * 0.7); ST.tpw(p[0], p[1], h.h + Math.PI); }})()'); step(0.3)
                      until(lambda s: s['staff'][i]['pat'] > 70, 25, lambda s: press('charm', 1.2))
              def rep(x, z, h, n, tag):
                  for i in range(n):
                      soothe(); tp(x, z, h); step(0.3); c = st()['mis']
                      t = until(lambda s: any(p['plan'] == 'door' for p in s['staff']), 60, lambda s: (soothe(), tp(x, z, h), step(0.2)) if min(p['pat'] for p in s['staff']) < 30 else press('mis', 0.8))
                      who = [p['n'] for p in st()['staff'] if p['plan'] == 'door']
                      until(lambda s: not any(p['plan'] == 'door' for p in s['staff']), 40)
                      print(f'  {tag} rep {i} @{st()["clock"]}: ctx {c} wait {t}s by {who} ->', st()['status'], st()['obj'], 'pat', [p['pat'] for p in st()['staff']])
              rep(4.05, -1.35, 3.14, 1, 'bath'); shot(pg, 'b4-bath'); rep(-2.5, -0.15, 3.14, 3, 'bed'); shot(pg, 'b4-bed'); rep(2.9, 4.0, 0, 1, 'front'); shot(pg, 'b4-front')
              for k in range(6):
                  if ev('ST.G.canFinish'): break
                  k = ev("['bed', 'bath', 'front'].find(k => ST.DOORS[k].open < 0.3) || 'bed'")   # a closed door, quickest first, as a player would pick
                  rep(*{'bed': (-2.5, -0.15, 3.14), 'bath': (4.05, -1.35, 3.14), 'front': (2.9, 4.0, 0)}[k], 1, 'more ' + k)
              summary('doors'); won(li)
          if base == 4:
              print('LESSON 5'); ev(f'ST.start({li})')
              def knock(x, z, h, y, n, tag, w=False):
                  T = tpw if w else tp
                  for i in range(n):
                      T(x, z, h, y); step(0.3); until(lambda s: (s['mis'] or '').startswith('KNOCK'), 25, lambda s: (T(x, z, h, y), step(0.5))); c = st()['mis']; press('mis', 0.2)
                      if i == 0: step(0.5); shot(pg, 'b5-' + tag);
                      f0 = st()['status']; t = until(lambda s: s['status'] != f0, 45); print(f'  {tag} {i}: ctx {c} fetched after {t}s ->', st()['status'], st()['obj'], 'pat', [p['pat'] for p in st()['staff']])
              knock(-0.85, -4.25, 0, 0.92, 3, 'salt'); knock(-3.95, 2.12, 3.14, 0.42, 3, 'remote')
              # then whatever is still out (two fetches and it goes in a drawer): unbreakable things near whoever is behind
              aim = """(who) => { const h = HUM[who], ps = PROPS.filter(p => p.st === 'home' && !p.def.frag && p.y > 0.3).sort((a, b) => d2(a.x, a.z, h.x, h.z) - d2(b.x, b.z, h.x, h.z));
                for (const p of ps.slice(0, 8)) for (let a = 0; a < 16; a++) { const hh = a / 16 * TAU, x = p.x - Math.sin(hh) * 0.24, z = p.z - Math.cos(hh) * 0.24;
                  if (Math.abs(supportAt(x, z, p.y + 0.05).y - p.y) > 0.05) continue; ST.tpw(x, z, hh, p.y); ST.step(0.05); if (CTX.mis && CTX.mis.prop === p) return [x, z, hh, p.y, p.def.id]; }
                return null; }"""
              for k in range(14):
                  if ev('ST.G.canFinish') or st()['phase'] != 'play': break
                  o = st()['obj']; f = [int(x.split(':')[1]) if x.split(':')[1].isdigit() else 99 for x in o[:2]]
                  sp = ev(aim, 0 if f[0] <= f[1] else 1)
                  if not sp: print('  nothing left to knock'); break
                  knock(sp[0], sp[1], sp[2], sp[3], 1, sp[4], True)
              summary('fetch'); shot(pg, 'b5-end'); won(li)
          if base == 5:
              print('LESSON 6'); ev(f'ST.start({li})'); tp(-4.0, -3.3, 3.14, 0.56); step(0.3); print('  ctx', st()['mis'], st()['charm']); shot(pg, 'b6-start')
              def pace(s): press('mis', 1.1); press('mis', 1.1); press('charm', 7)   # they start asleep: two stretches, then loaf so they settle
              t = until(lambda s: 'share:Y' in s['obj'], 60, pace); print('  share reached after', t, st()['status'], 'pat', [p['pat'] for p in st()['staff']]); shot(pg, 'b6-share')
              print('  ctx', st()['mis'], st()['charm']); press('charm', 0.5); print('  sit', st()['cat']['sit'])
              t = until(lambda s: 'settle:Y' in s['obj'], 200, lambda s: pace(s) if s['status'].find('BED') >= 0 and int(s['status'].split('%')[0].split()[-1]) < 70 else press('charm', 2)); print('  settled after', t); summary('bed'); shot(pg, 'b6-settle'); won(li)
        print('RESULTS', results)
        errs(logs)

    elif scen == 'story':
        # bots for the story lessons (test/storybots.js)
        which = [int(a) for a in sys.argv[2:]] or list(range(6, 19))
        pg, logs = page_for(b, 640, 360); pg.evaluate('ST.setQuality(0)')
        bots = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'storybots.js'), encoding='utf-8').read()
        res = []
        for li in which:
            pg.evaluate(bots); lid = pg.evaluate(f'ST.LESSONS[{li}].id'); pg.evaluate(f'ST.start({li})')
            r = pg.evaluate(f"BOTS[{json.dumps({'bathroom':'bathroom'}.get(lid, lid))}]()")
            print(f'LESSON {li+1} {lid}:', json.dumps(r)[:1400]); res.append((li + 1, lid, r['canFinish']))
            if r['phase'] == 'play': pg.evaluate('ST.finish()')
            shot(pg, f's-{lid}')
        print('RESULTS', res); errs(logs)

    elif scen == 'exploit':
        # lazy strategies (test/exploitbots.js): stare, meow, mash, charm and idle each played for a whole lesson; a win is a cheese to fix
        which = [int(a) for a in sys.argv[2:] if a.isdigit()] or list(range(0, 19))
        kinds = [a for a in sys.argv[2:] if not a.isdigit()] or ['stare', 'meow', 'mash', 'charm', 'idle']
        pg, logs = page_for(b, 640, 360); pg.evaluate('ST.setQuality(0)')
        xb = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'exploitbots.js'), encoding='utf-8').read()
        wins = []
        for li in which:
            pg.evaluate(xb); lid = pg.evaluate(f'ST.LESSONS[{li}].id'); row = []
            for k in kinds:
                pg.evaluate(f'ST.start({li})'); r = pg.evaluate(f"XB.play('{k}', 900)")
                row.append(f"{k}:{'WIN' if r['win'] else '-'}"); 
                if r['win']: wins.append((li + 1, lid, k, r['clock']))
                if pg.evaluate('ST.G.phase') == 'play': pg.evaluate('ST.finish()')
            print(f'LESSON {li+1} {lid}:', ' '.join(row), flush=True)
        print('CHEESE', wins); errs(logs)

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
        pg.screenshot(path=os.path.join(OUT, 'r-joy.png'))
        touch('touchMove', [(jx + 50, jy - 15)]); pg.wait_for_timeout(500); print('joystick right:', pg.evaluate('[ST.IN.thr.toFixed(2), ST.IN.steer.toFixed(2), ST.CAT.h.toFixed(2)]'))
        touch('touchEnd', []); pg.wait_for_timeout(200); print('released:', pg.evaluate('[ST.IN.thr, ST.IN.steer]'))
        pg.tap('#bMeow'); pg.wait_for_timeout(300); print('meows', pg.evaluate('ST.G.stats.meows'))
        pg.tap('#bJump'); pg.wait_for_timeout(900); print('cat', pg.evaluate('ST.state().cat'))
        pg.tap('#bMis'); pg.wait_for_timeout(600); print('after mischief', pg.evaluate('[ST.state().cat.mode, ST.state().cat.sit]'))
        pg.tap('#bZoom'); pg.wait_for_timeout(1500); pg.screenshot(path=os.path.join(OUT, 'r-zoom.png')); print('zoomed', pg.evaluate('[ST.G.stats.zooms, ST.state().cat]'))
        pg.tap('#pauseBtn'); pg.wait_for_timeout(300); pg.screenshot(path=os.path.join(OUT, 'r-pause.png')); print('paused', pg.evaluate('ST.G.paused'))
        pg.tap('#pResume'); pg.wait_for_timeout(200)
        pg.set_viewport_size({'width': 844, 'height': 390}); pg.wait_for_timeout(500); pg.screenshot(path=os.path.join(OUT, 'r-land.png'))
        print('fps', pg.evaluate('ST.RSTAT.fps.toFixed(1)'), 'draws', pg.evaluate('[ST.RSTAT.draws, ST.RSTAT.inst]'))
        errs(logs)

    elif scen == 'fuzz':
        import random
        which = [int(a) for a in sys.argv[2:]] or [0, 1, 2, 3, 4, 5]
        pg, logs = page_for(b, 640, 360); pg.evaluate('ST.setQuality(0)')
        for li in which:
            random.seed(li * 7 + 3); pg.evaluate(f'ST.start({li})'); n = 0
            js = """(seed) => { let s = seed; const R = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; const seen = {};
              for (let i = 0; i < 520 && ST.G.phase === 'play'; i++) { if (i % 6 === 0) ST.input({ thr: R() < 0.75 ? 1 : R() < 0.5 ? -1 : 0, steer: R() < 0.5 ? 0 : R() * 2 - 1 });
                const r = R(); if (r < 0.10) ST.press('jump'); else if (r < 0.34) ST.press('mis'); else if (r < 0.46) ST.press('charm'); else if (r < 0.52) ST.press('meow'); else if (r < 0.54) ST.press('zoom');
                ST.step(0.25); const st = ST.state(); if (st.mis) seen[st.mis] = 1; if (st.charm) seen[st.charm] = 1; if (!isFinite(ST.CAT.x + ST.CAT.z + ST.CAT.y)) throw new Error('NaN cat'); for (const h of ST.HUM) if (!isFinite(h.x + h.z + h.y)) throw new Error('NaN human ' + h.planName); }
              const st = ST.state(); return { phase: st.phase, clock: st.clock, obj: st.obj, extra: st.extra, dignity: st.cat.dignity, stats: ST.G.stats, staff: st.staff.map(h => h.plan + '/' + h.pose + '/' + h.pat), ctx: Object.keys(seen).sort(), broken: ST.PROPS.filter(p => p.st === 'broken' || p.st === 'gone').length, log: (ST.G.log || []).slice(-6) }; }"""
            r = pg.evaluate(js, li * 977 + 5); pg.evaluate('ST.G.log = []'); pg.evaluate('ST.input(null)')
            print(f'LESSON {li+1}:', json.dumps(r)[:1500])
        errs(logs)

    elif scen == 'next':
        # real taps through report card -> NEXT LESSON -> briefing -> BEGIN for every lesson, ending at the diploma
        pg, logs = page_for(b, 390, 844, mobile=True, test=False, sandbox=True)
        pg.tap('#toc button'); pg.wait_for_timeout(300); pg.tap('#bBegin'); pg.wait_for_timeout(600)
        ends = pg.evaluate('CHAPTER_END'); total = pg.evaluate('ST.LESSONS.length')
        for n in range(total):
            if n == total - 1:
                pg.evaluate('ST.finish()'); pg.wait_for_timeout(300); pg.tap('#rNext'); pg.wait_for_timeout(300)
                print('final:', pg.evaluate("document.getElementById('bNum').textContent")); assert 'MASTERY' in pg.evaluate("document.getElementById('bNum').textContent"); break
            if n in ends:   # end of a chapter: its certificate, then on into the next chapter
                pg.evaluate('ST.finish()'); pg.wait_for_timeout(300); pg.tap('#rNext'); pg.wait_for_timeout(300)
                print('certificate:', pg.evaluate("document.getElementById('bNum').textContent"), '/', pg.evaluate("document.getElementById('bTitle').textContent"), '/', pg.evaluate("document.getElementById('bBegin').textContent"))
                pg.tap('#bBegin'); pg.wait_for_timeout(300); print(n + 1, '->', pg.evaluate("document.getElementById('bNum').textContent"), pg.evaluate("document.getElementById('bTitle').textContent"))
                pg.tap('#bBegin'); pg.wait_for_timeout(400); continue
            pg.evaluate('ST.finish()'); pg.wait_for_timeout(300); pg.tap('#rNext'); pg.wait_for_timeout(300)
            vis = pg.evaluate("['report','brief','hud','menu'].filter(i => !document.getElementById(i).classList.contains('hidden'))")
            print(n + 1, 'visible', vis, '->', pg.evaluate("document.getElementById('bTitle').textContent")); assert vis == ['brief'], vis
            pg.tap('#bBegin'); pg.wait_for_timeout(400)
        print('end phase', pg.evaluate('ST.G.phase')); pg.tap('#bBegin'); pg.wait_for_timeout(300); shot(pg, 'r-menu56'); errs(logs)

    elif scen == 'card':
        # arcade lobby card: the cat faces the camera and pushes the red mug off the island while both staff react (800x560 webp, HUD hidden)
        ctx = b.new_context(viewport={'width': 800, 'height': 560}, device_scale_factor=2); pg = ctx.new_page(); logs = []
        pg.on('pageerror', lambda e: logs.append(f'[pageerror] {e}'))
        pg.goto(f'http://127.0.0.1:{PORT}/stafftraining.html?test', wait_until='load'); pg.wait_for_timeout(1000)
        pg.evaluate(CARD_JS); pg.wait_for_timeout(600); png = os.path.join(OUT, 'card.png'); pg.screenshot(path=png)
        from PIL import Image
        im = Image.open(png).convert('RGB').resize((800, 560), Image.LANCZOS); dst = os.path.join(OUT, 'stafftraining.webp'); im.save(dst, 'WEBP', quality=90, method=6)
        print('card', dst, os.path.getsize(dst), 'bytes; copy it to assets/arcade/stafftraining.webp'); errs(logs)

    elif scen == 'walls':
        # nothing the cat does may cross a wall or a closed door; and a door request must open the door that was asked for
        pg, logs = page_for(b, 640, 360); ev = pg.evaluate; ev('ST.setQuality(0)'); ok = True
        def check(name, cond):
            global_ok = bool(cond); print(('PASS ' if global_ok else 'FAIL ') + name); return global_ok
        ev('ST.start(0)')
        r = ev("(() => { ST.tp(4.05, -1.35, Math.PI); for (let i = 0; i < 4; i++) { ST.press('jump'); ST.step(0.8); } return [ST.CAT.x, ST.CAT.z]; })()"); ok &= check(f'jump at closed bathroom door stays outside {r}', r[1] > ev('PZW(-1.8)'))
        r = ev("(() => { ST.tp(-1.2, -2.6, -Math.PI / 2); for (let i = 0; i < 4; i++) { ST.press('jump'); ST.step(0.8); } return [ST.CAT.x, ST.CAT.z, ST.CAT.y]; })()"); ok &= check(f'jump at bedroom wall (dresser behind it) stays in kitchen {r}', r[0] > ev('PXW(-1.54)'))
        r = ev("(() => { ST.tp(2.9, 4.0, 0); for (let i = 0; i < 4; i++) { ST.press('jump'); ST.step(0.8); } return [ST.CAT.x, ST.CAT.z]; })()"); ok &= check(f'jump at front door stays inside {r}', r[1] < ev('PZW(4.5)'))
        r = ev("(() => { ST.tp(-1.95, -2.5, Math.PI / 2, 0.95); ST.input({ thr: 1, steer: 0 }); ST.step(2.5); ST.input(null); return [ST.CAT.x, ST.CAT.z, ST.CAT.y]; })()"); ok &= check(f'walking off the dresser toward the wall stays in the bedroom {r}', r[0] < ev('PXW(-1.66)'))
        r = ev("(() => { ST.tp(-0.2, -1.3, -Math.PI / 2); ST.input({ thr: 1, steer: 0 }); ST.press('zoom'); for (let i = 0; i < 50; i++) stepSim(0.05); ST.input(null); return [ST.CAT.x, ST.CAT.z]; })()"); ok &= check(f'zoomies at 20 fps into a wall do not tunnel {r}', r[0] > ev('PXW(-1.54)'))
        r = ev("(() => { ST.tp(-4.0, 0.3, Math.PI); ST.input({ thr: 1, steer: 0 }); ST.press('zoom'); for (let i = 0; i < 50; i++) stepSim(0.05); ST.input(null); return [ST.CAT.x, ST.CAT.z]; })()"); ok &= check(f'zoomies into the bedroom wall from the living room {r}', r[1] > ev('PZW(-0.54)'))
        r = ev("(() => { ST.tp(-4.0, 0.6, Math.PI); for (let i = 0; i < 3; i++) { ST.press('jump'); ST.step(0.9); } return [ST.CAT.x, ST.CAT.z, ST.CAT.y]; })()"); ok &= check(f'jumping from the living room does not reach the bedroom {r}', r[1] > ev('PZW(-0.54)'))
        r = ev("(() => { ST.tp(0.3, -1.4, Math.PI); ST.press('jump'); ST.step(1.2); return ST.CAT.y; })()"); ok &= check(f'normal jump onto the island still works y={r}', abs(r - 0.92) < 0.01)
        r = ev("(() => { ST.tp(-0.6, -3.3, Math.PI); ST.press('jump'); ST.step(1.2); return ST.CAT.y; })()"); ok &= check(f'normal jump onto the counter (against a wall) still works y={r}', abs(r - 0.92) < 0.01)
        ev('ST.start(3)')
        r = ev("""(() => { ST.tp(-2.5, -0.15, Math.PI); ST.step(0.3); ST.press('mis'); ST.step(0.9); ST.press('mis'); ST.step(0.9);
          const before = ST.HUM.map(h => h.demand && h.demand.id);
          ST.tp(2.9, 4.0, 0); ST.step(0.3); const ctx = ST.state().mis;
          for (let i = 0; i < 60 && !ST.HUM.some(h => h.planName === 'door'); i++) { ST.press('mis'); ST.step(0.8); }
          for (let i = 0; i < 40 && ST.DOORS.front.tgt !== 1 && ST.DOORS.bed.tgt !== 1; i++) ST.step(0.5);
          return { before, ctx, front: ST.DOORS.front.tgt, bed: ST.DOORS.bed.tgt, who: ST.HUM.filter(h => h.planName === 'door').map(h => h.name) }; })()""")
        ok &= check(f'pawing the front door after the bedroom door opens the FRONT door {r}', r['front'] == 1 and r['bed'] == 0)
        errs(logs); print('ALL PASS' if ok else 'SOME FAILED')

    elif scen == 'crossing':
        # nobody (staff, visitors, the cat) may step through a wall, a closed doorway or a door panel, in any lesson
        which = [int(a) for a in sys.argv[2:]] or list(range(0, 69))
        pg, logs = page_for(b, 640, 360); pg.evaluate('ST.setQuality(0)'); bad = 0
        js = """(seed) => { let s = seed; const R = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
          const hits = {}, last = new Map(); let n = 0;
          const crosses = (a, b, who) => {
            const m = 0.02;
            for (const w of WALLS) { if (w.x1 - w.x0 > 2 * m && w.z1 - w.z0 > 2 * m && segBox(a[0], a[1], b[0], b[1], w.x0 + m, w.x1 - m, w.z0 + m, w.z1 - m)) return 'wall'; }
            for (const k in DOORS) { const d = DOORS[k]; if (d.open < 0.4 && !(who !== 'cat' && k === 'front') && segBox(a[0], a[1], b[0], b[1], d.x0 + 0.05, d.x1 - 0.05, d.z - 0.01, d.z + 0.01)) return 'door:' + k;
              if (d.open > 0.05) { const p = (typeof doorPanel === "function" ? doorPanel : (d)=>{ const w = d.x1 - d.x0, sx = d.hinge === d.x0 ? 1 : -1, a = d.open * (d.max || 1) * 1.62 * sx * d.dir * -1; return [d.hinge, d.z, d.hinge + sx * w * Math.cos(a), d.z - sx * w * Math.sin(a)]; })(d), ex = p[2] - p[0], ez = p[3] - p[1]; const q = [p[0] + ex * 0.06, p[1] + ez * 0.06, p[0] + ex * 0.94, p[1] + ez * 0.94];
                const cr = (ox, oz, px, pz, qx, qz) => (px - ox) * (qz - oz) - (pz - oz) * (qx - ox);
                if ((cr(q[0], q[1], q[2], q[3], a[0], a[1]) > 0) !== (cr(q[0], q[1], q[2], q[3], b[0], b[1]) > 0) && (cr(a[0], a[1], b[0], b[1], q[0], q[1]) > 0) !== (cr(a[0], a[1], b[0], b[1], q[2], q[3]) > 0)) return 'panel:' + k; } }
            return null; };
          for (let i = 0; i < 700 && ST.G.phase === 'play'; i++) {
            if (i % 20 === 0) ST.input({ thr: R() < 0.8 ? 1 : 0, steer: R() < 0.4 ? 0 : R() * 2 - 1 });
            const r = R(); if (r < 0.03) ST.press('jump'); else if (r < 0.10) ST.press('mis'); else if (r < 0.13) ST.press('charm'); else if (r < 0.14) ST.press('zoom');
            const doorsBefore = {}; for (const k in DOORS) doorsBefore[k] = DOORS[k].open;
            const before = []; for (const h of HUM.concat(VIS)) before.push([h, h.x, h.z, h.cur && h.cur.k, h.ghost > 0, h.hidden]); const cb = [CAT.x, CAT.z, CAT.mode];
            stepSim(0.05); n++;
            for (const [h, x, z, k, g, hid] of before) { if (h.hidden || hid || g || h.ghost > 0 || k === 'slide' || !(h.cur && (h.cur.k === 'go' || h.cur.k === 'chase'))) continue; const swung = Math.abs(DOORS.bed.open - doorsBefore.bed) + Math.abs(DOORS.bath.open - doorsBefore.bath) > 0;
              const why = crosses([x, z], [h.x, h.z], 'h'); if (why && !(swung && why.startsWith('panel:'))) {   /* a swinging panel may sweep over someone */ const key = h.name + ' ' + why + ' ' + (h.planName || ''); hits[key] = (hits[key] || 0) + 1; } }
            if (cb[2] === 'free' && CAT.mode === 'free') { const why = crosses([cb[0], cb[1]], [CAT.x, CAT.z], 'cat'); if (why) { hits['cat ' + why] = (hits['cat ' + why] || 0) + 1; if (location.search.includes('test')) (hits.where = hits.where || []).push([cb[0].toFixed(2), cb[1].toFixed(2), CAT.x.toFixed(2), CAT.z.toFixed(2), CAT.y.toFixed(2), ST.LESSON ? ST.LESSON.id : '', CAT.sit ? 1 : 0]); } }
          }
          ST.input(null); return { n, hits, ghosts: HUM.concat(VIS).filter(h => h.ghost > 0).length }; }"""
        for li in which:
            pg.evaluate(f'ST.start({li})'); r = pg.evaluate(js, li * 911 + 7)
            if r['hits']: bad += 1
            print(f'LESSON {li+1}:', json.dumps(r))
            if pg.evaluate('ST.G.phase') == 'play': pg.evaluate('ST.finish()')
        errs(logs); print('ALL PASS' if not bad else f'{bad} LESSONS WITH CROSSINGS')

    elif scen == 'hairball':
        pg, logs = page_for(b, 900, 600); ev = pg.evaluate; ok = True
        def check(name, cond): print(('PASS ' if cond else 'FAIL ') + name); return bool(cond)
        ev('ST.setQuality(0)'); ev('ST.start(1)'); ev('ST.step(2)')
        ev('ST.tp(5.24, -1.3, 0, 0.76)'); ev('ST.step(0.3)'); n0 = ev('ST.G.stats.notes || 0'); ev('ST.input({ thr: 0.5, steer: 0 })'); ev('ST.step(1.6)'); ev('ST.input(null)')
        ok &= check('walking along the piano keys plays notes', ev('ST.G.stats.notes') - n0 >= 4)
        ev('ST.tp(4.76, -0.7, Math.PI / 2, 0.52)'); ev('ST.step(0.3)'); n0 = ev('ST.G.stats.notes'); ev("ST.press('jump')"); ev('ST.step(1.0)')
        ok &= check('bench -> keys: a landing crash', abs(ev('ST.CAT.y') - 0.76) < 0.01 and ev('ST.G.stats.notes') - n0 >= 3)
        ev('ST.tp(0.3, 0.6, 0)'); ev('ST.step(0.5)')
        d0 = ev('Math.hypot(ST.HUM[0].x - ST.CAT.x, ST.HUM[0].z - ST.CAT.z)'); ev('ST.hack(true)'); ev('ST.step(2.4)')   # the rooms are bigger now: he is on his way, not there yet
        ok &= check('hacking draws Marcus over', ev(f"ST.CAT.mode === 'hack' && ST.HUM[0].planName === 'hairball' && Math.hypot(ST.HUM[0].x - ST.CAT.x, ST.HUM[0].z - ST.CAT.z) < {d0} - 2"))
        ev('ST.hack(false)'); ev('ST.step(2.5)')
        ok &= check('let go in time: no mess, he goes back to his routine', ev("ST.CAT.mode === 'free' && ST.G.pukes.length === 0 && ST.G.hackFalse === 1 && ST.HUM[0].planName !== 'hairball'"))
        ev('ST.step(8)'); d0 = ev('ST.CAT.dignity'); ev('ST.hack(true)'); ev('ST.step(3.8)')
        ok &= check('held too long: it comes up, dignity drops', ev('ST.G.pukes.length') == 1 and ev('ST.CAT.dignity') <= d0 - 14)
        ev('ST.step(0.3)'); ok &= check('a held button does not start another', ev("ST.CAT.mode") != 'hack'); ev('ST.hack(false)')
        shrank = False
        for i in range(60):
            ev('ST.step(1)'); shrank = shrank or ev('(ST.G.pukes[0] && ST.G.pukes[0].clean) || 0') > 0.3
            if not ev('ST.G.pukes.length'): break
        ok &= check(f'somebody cleans it up ({i + 1} s)', ev('ST.G.pukes.length') == 0)
        ok &= check(f'cleaning it is real work: supplies, then a scrub that shrinks it ({i + 1} s)', i + 1 >= 8 and shrank)
        print('  squabbles so far:', ev('ST.G.stats.squabbles || 0'))
        # both staff in earshot: they squabble over it (argue, or both go for it), then it gets cleaned
        ev('ST.step(8)'); ev("ST.HUM[1].awake = true; ST.HUM[0].plan.length = 0; ST.HUM[1].plan.length = 0"); ev('ST.tp(0.6, -1.2, 0)'); ev('ST.step(0.5)')
        ev("ST.HUM.forEach((h, i) => { h.x = ST.CAT.x + (i ? 1.2 : -1.2); h.z = ST.CAT.z; h.seat = null; h.lying = false; h.pri = 0; h.hidden = false; })")
        ev('ST.hack(true)'); ev('ST.step(3.8)'); ev('ST.hack(false)'); ev('ST.step(0.5)')
        ok &= check('both staff squabble over the hairball', ev("ST.HUM.every(h => h.planName === 'squabble')"))
        for i in range(20):
            ev('ST.step(1)')
            if not ev('ST.G.pukes.length'): break
        ok &= check(f'the squabble ends with it cleaned up ({i + 1} s)', ev('ST.G.pukes.length') == 0)
        errs(logs); print('ALL PASS' if ok else 'SOME FAILED')

    elif scen == 'tap':
        # phone touch: one fixed joystick bottom-left; taps elsewhere do not walk; the stick never moves
        pg, logs = page_for(b, 390, 844, mobile=True); ev = pg.evaluate; ok = True
        def check(name, cond): print(('PASS ' if cond else 'FAIL ') + name); return cond
        ev('ST.setQuality(1)'); ev('ST.start(0)'); ev('ST.step(0.5)'); ev('ST.tp(-0.5, 1.0, 0)'); ev('ST.step(0.4)')
        r0 = ev("(() => { const r = document.getElementById('joyBase').getBoundingClientRect(); return [r.left, r.top, r.width, r.height, getComputedStyle(document.getElementById('joyBase')).display]; })()")
        bt = ev("(() => { let m = 1e9; for (const b of document.querySelectorAll('#btns button')) m = Math.min(m, b.getBoundingClientRect().left); return m; })()")
        ok &= check(f'stick shows bottom-left {r0}, clear of the buttons (from x={bt:.0f})', r0[4] == 'block' and r0[0] + r0[2] < bt and r0[1] + r0[3] <= 844)
        cx, cy = r0[0] + r0[2] / 2, r0[1] + r0[3] / 2
        p0 = ev('[CAT.x, CAT.z, CAT.h]'); pg.touchscreen.tap(200, 450); ev('ST.step(1.5)'); p1 = ev('[CAT.x, CAT.z, CAT.h]')
        ok &= check('a tap on the floor does not walk', not ev('!!IN.auto') and ((p1[0] - p0[0]) ** 2 + (p1[1] - p0[1]) ** 2) ** .5 < 0.05)
        cdp = pg.context.new_cdp_session(pg)
        def touch(t, x, y): cdp.send('Input.dispatchTouchEvent', {'type': t, 'touchPoints': [] if t == 'touchEnd' else [{'x': x, 'y': y}]})
        p0 = ev('[CAT.x, CAT.z, CAT.h]'); touch('touchStart', cx, cy)
        for k in range(1, 8): touch('touchMove', cx, cy - k * 12)
        ev('ST.step(1.0)'); p1 = ev('[CAT.x, CAT.z, CAT.h]'); ok &= check('stick up walks forward', ((p1[0] - p0[0]) ** 2 + (p1[1] - p0[1]) ** 2) ** .5 > 1)
        for k in range(1, 8): touch('touchMove', cx + k * 12, cy - 84 + k * 12)
        ev('ST.step(1.0)'); ok &= check('stick right turns right', ev('CAT.h') - p1[2] < -0.5)
        touch('touchMove', cx + 260, cy - 300)
        r1 = ev("(() => { const r = document.getElementById('joyBase').getBoundingClientRect(); return [r.left, r.top]; })()")
        ok &= check(f'the stick stays put when the thumb wanders {r1}', abs(r1[0] - r0[0]) < 1 and abs(r1[1] - r0[1]) < 1)
        touch('touchEnd', 0, 0); ev('ST.step(0.3)'); ok &= check('release stops', abs(ev('IN.thr')) < 0.01)
        touch('touchStart', 200, 400); touch('touchMove', 200, 300); ev('ST.step(0.5)'); ok &= check('a drag away from the stick does nothing', abs(ev('IN.thr')) < 0.01); touch('touchEnd', 0, 0)
        shot(pg, 'tap_stick')
        # desktop: a mouse click walks there too, and a mouse drag on the left half is still the stick
        pg2, logs2 = page_for(b, 1280, 720); e2 = pg2.evaluate
        e2('ST.setQuality(1)'); e2('ST.start(0)'); e2('ST.step(0.5)')
        s2 = e2('(() => { ST.render(); const o = [0, 0, 0]; const p = P(-4.0, -3.0); project(p[0], 0.56, p[1], o); return o; })()')
        pg2.mouse.click(s2[0], s2[1])
        for i in range(30):
            e2('ST.step(0.5)')
            if not e2('!!IN.auto'): break
        ok &= check(f'mouse click on the bed: cat jumps onto it y={e2("CAT.y"):.2f}', abs(e2('CAT.y') - 0.56) < 0.02)
        p0 = e2('[CAT.x, CAT.z]'); pg2.mouse.move(300, 500); pg2.mouse.down(); pg2.mouse.move(300, 420, steps=5)
        e2('ST.step(0.8)'); vis = e2("getComputedStyle(document.getElementById('joyBase')).display"); p1 = e2('[CAT.x, CAT.z]'); pg2.mouse.up(); e2('ST.step(0.2)')
        ok &= check(f'mouse drag on the left half is still the stick (ring {vis})', vis == 'block' and ((p1[0] - p0[0]) ** 2 + (p1[1] - p0[1]) ** 2) ** .5 > 0.3 and not e2('!!IN.auto'))
        errs(logs + logs2); print('ALL PASS' if ok else 'SOME FAILED')
    elif scen == 'meow':
        # renders the three meow levels and the protest offline, checks them, and writes test/out/meows.wav to listen to
        import wave, struct
        pg, logs = page_for(b, 400, 300); frames = []
        for n, name in ((1, 'mew'), (2, 'meow'), (3, 'MRRROWW'), (4, 'protest')):
            x = pg.evaluate("""async (n) => { const sr = 44100, c = new OfflineAudioContext(1, sr * 1.5, sr); if (n === 4) Object.assign({}, AU, { ctx: c, sfx: c.destination }).mrow(); else AU.voice(c, c.destination, 0.05, AU.meowSpec(n)); const b = await c.startRendering(); return Array.from(b.getChannelData(0)); }""", n)
            peak = max(abs(v) for v in x); on = [i for i, v in enumerate(x) if abs(v) > 1e-3]; dur = (on[-1] - on[0]) / 44100 if on else 0
            print(f'{name}: peak {peak:.2f}, {dur:.2f} s'); assert 0.15 < peak < 0.8 and dur > 0.25 and all(v == v for v in x), name
            frames += x[:int(44100 * (dur + 0.45))]
        w = wave.open(os.path.join(OUT, 'meows.wav'), 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(44100); w.writeframes(b''.join(struct.pack('<h', int(max(-1, min(1, v)) * 32767)) for v in frames)); w.close()
        # a whole hairball at the game's timing (wind-up, bursts that speed up and get wetter, the finale): test/out/hairball.wav
        def render(js, sec):
            return pg.evaluate("""async ([js, sec]) => { const sr = 44100, c = new OfflineAudioContext(1, Math.ceil(sr * sec), sr); const A = Object.assign({}, AU, { ctx: c, sfx: c.destination, noiseBuf: null, coughP: null, coughs: null }); await A.coughLoad(); if (!A.coughs || A.coughs.segs.length !== 7) throw new Error('coughs: ' + JSON.stringify(A.coughs && A.coughs.segs)); (new Function('A', js))(A); const b = await c.startRendering(); return Array.from(b.getChannelData(0)); }""", [js, sec])
        sr = 44100; track = [0.0] * int(sr * 5.0)
        def mix(x, at):
            o = int(at * sr)
            for i, v in enumerate(x):
                if o + i < len(track): track[o + i] += v
        mix(render('A.hackStart()', 0.4), 0.0); t = 0.45
        while t < 3.4:
            k = min(1, max(0, (t - 0.45) / 2.95)); mix(render(f'A.hack({k})', 0.9), t); t += 0.8 - 0.3 * k + 0.025
        mix(render('A.blech()', 1.2), 3.4)
        peak = max(abs(v) for v in track); print(f'hairball: peak {peak:.2f}'); assert 0.1 < peak < 1.2 and all(v == v for v in track)
        w = wave.open(os.path.join(OUT, 'hairball.wav'), 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(b''.join(struct.pack('<h', int(max(-1, min(1, v)) * 32767)) for v in track)); w.close()
        # and through the live audio path, to catch scheduling errors a real AudioContext would throw
        print('live', pg.evaluate("(() => { AU.init(); if (!AU.ctx) return 'no audio context'; for (const n of [1, 2, 3]) AU.meow(n); AU.mrow(); AU.hackStart(); AU.hack(0.2); AU.hack(0.9); AU.blech(); return 'ok'; })()")); errs(logs)
    b.close()
srv.shutdown()
