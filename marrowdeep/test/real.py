"""The real page, no test hooks: menus, mouse, keyboard, pause, saving, continue, level change, death, ending.
usage: python3 test/real.py"""
import sys, os, json, time
sys.argv = sys.argv[:1]
import shot as T
from playwright.sync_api import sync_playwright
bad = 0
def ck(name, ok, info=''):
    global bad; bad += 0 if ok else 1; print(('PASS ' if ok else 'FAIL ') + name + (f'  [{info}]' if info != '' else ''))
with sync_playwright() as p:
    b = T.launch(p); ctx = b.new_context(viewport={'width': 640, 'height': 400}, device_scale_factor=1); pg = ctx.new_page(); logs = []
    pg.on('console', lambda m: logs.append(f'[{m.type}] {m.text}')); pg.on('pageerror', lambda e: logs.append(f'[pageerror] {e}'))
    url = f'http://127.0.0.1:{T.PORT}/marrowdeep.html?q=low'
    J = lambda s: pg.evaluate('MD.eval(' + json.dumps(s) + ')')
    def until(s, t=40):
        t0 = time.time()
        while time.time() - t0 < t:
            if J(s): return round(time.time() - t0, 1)
            time.sleep(.1)
        return None
    vis = lambda i: pg.evaluate(f"!document.getElementById('{i}').classList.contains('hidden')")
    def boot():
        pg.goto(url, wait_until='load'); t0 = time.time()
        while not pg.evaluate('!!(window.MD && MD.ready)'):
            if time.time() - t0 > 60: print('no boot', logs[:5]); os._exit(1)
            time.sleep(.2)
        return round(time.time() - t0, 1)
    ck('boots', True, f'{boot()} s'); ck('menu shows, boot screen gone', vis('menu') and not vis('boot')); ck('no CONTINUE on a fresh start', not vis('contB'))
    f0 = J('frameNo'); time.sleep(2); ck('menu scene is drawing', J('frameNo') > f0 + 1, f"{J('frameNo') - f0} frames in 2 s")
    # panels
    pg.click('#setB'); ck('settings open', vis('panel') and not vis('menu'))
    before = J('[SND.on,POST.gamma,INPUT.sens,INPUT.inv,OPT.calm,OPT.gore]')
    for key, lab in (('sound', 'OFF'), ('bright', 'BRIGHT'), ('sens', 'FAST'), ('inv', 'ON'), ('calm', 'ON'), ('gore', 'LESS')): pg.click(f'#panB .seg[data-set={key}] button:text-is("{lab}")')
    after = J('[SND.on,POST.gamma,INPUT.sens,INPUT.inv,OPT.calm,OPT.gore]'); ck('every setting changes', after == [False, 1.16, 1.5, True, True, False], str(after))
    pg.click('#panX'); ck('back to menu', vis('menu') and not vis('panel')); boot(); ck('settings survive a reload', J('[SND.on,POST.gamma,INPUT.sens,INPUT.inv,OPT.calm,OPT.gore]') == after)
    pg.click('#setB')
    for key, lab in (('sound', 'ON'), ('bright', 'NORMAL'), ('sens', 'NORMAL'), ('inv', 'OFF'), ('calm', 'OFF'), ('gore', 'FULL')): pg.click(f'#panB .seg[data-set={key}] button:text-is("{lab}")')
    ck('and change back', J('[SND.on,POST.gamma,INPUT.sens,INPUT.inv,OPT.calm,OPT.gore]') == before); pg.click('#panX')
    pg.click('#howB'); ck('how to play opens', 'Ping' in pg.inner_text('#panB')); pg.click('#panX')
    pg.click('#lvlB'); en = pg.eval_on_selector_all('#panB .lv', 'e => e.map(x => !x.disabled)'); ck('five levels listed, only the first open', en == [True, False, False, False, False], str(en)); pg.click('#panX')
    pg.click('#menu .seg[data-set=diff] button:nth-child(3)'); ck('hard can be picked', J('G.diff') == 2); pg.click('#menu .seg[data-set=diff] button:nth-child(2)')
    # play
    pg.click('#newB'); ck('level card shows', vis('lvlcard'), pg.inner_text('#lcT')); t = until("G.state==='play'"); ck('play begins', t is not None, f'{t} s'); time.sleep(.5)
    ck('mouse is captured', pg.evaluate("document.pointerLockElement && document.pointerLockElement.id") == 'gl'); ck('sound is running', J("SND.on") is True)
    y0 = J('PL.yaw'); pg.mouse.move(300, 200); pg.mouse.move(380, 200, steps=4); time.sleep(.6); ck('mouse turns the view', abs(J('PL.yaw') - y0) > .02, round(J('PL.yaw') - y0, 3))
    p0 = J('PL.p.slice()'); pg.keyboard.down('w'); time.sleep(2.2); pg.keyboard.up('w'); p1 = J('PL.p.slice()'); ck('W walks', abs(p1[0] - p0[0]) + abs(p1[2] - p0[2]) > .5, round(abs(p1[0] - p0[0]) + abs(p1[2] - p0[2]), 2))
    m0 = J('KIT.mag[0]'); pg.mouse.down(); time.sleep(.5); pg.mouse.up(); time.sleep(.3); ck('left button fires', J('KIT.mag[0]') < m0, f"{m0} to {J('KIT.mag[0]')}")
    pg.keyboard.press('r'); t = until(f'KIT.mag[0]==={m0}', 12); ck('R reloads', t is not None, t); pg.keyboard.press('q'); time.sleep(.4); ck('Q pings', J('PL.pingCd') > 0); pg.keyboard.press('Space'); time.sleep(.2); ck('Space dodges', J('PL.dodgeCd') > 0)
    pg.keyboard.press('Escape'); time.sleep(.4); ck('Esc pauses', J('G.state') == 'pause' and vis('pause')); ck('mouse is let go', pg.evaluate('document.pointerLockElement') is None); fr = J('G.stats.time'); time.sleep(1); ck('time stands still while paused', J('G.stats.time') == fr)
    pg.click('#resB'); time.sleep(.5); ck('resume', J('G.state') == 'play' and not vis('pause')); ck('mouse is captured again', pg.evaluate("!!document.pointerLockElement"))
    # fabricator with a real key press and a real click
    J("(()=>{const b=W.inter.find(u=>u.bench);window.__b=b;const s=b.stand||b.p;PL.p=[s[0],floorY(s[0],s[2]),s[2]];PL.yaw=Math.atan2(b.p[0]-s[0],b.p[2]-s[2]);PL.v=[0,0,0];return 1})()"); time.sleep(1); ck('use hint shows', 'on' in pg.get_attribute('#useT', 'class'), pg.inner_text('#useT')); pg.keyboard.press('e'); t = until("G.state==='bench'", 6); ck('fabricator opens', t is not None and vis('bench')); time.sleep(.8)
    n = pg.eval_on_selector_all('#cards .uc', 'e=>e.length'); ck('three upgrades on offer', n == 3, ' / '.join(pg.eval_on_selector_all('#cards .uc b', 'e=>e.map(x=>x.textContent)'))); pg.click('#cards .uc:nth-child(2)'); time.sleep(.8); ck('one is fitted and play goes on', J('G.state') == 'play' and J('Object.keys(KIT.up).length') == 1, str(J('KIT.up')))
    at = J('PL.p.map(v=>+v.toFixed(1))'); boot(); ck('CONTINUE after a reload', vis('contB'), pg.inner_text('#contB')); pg.click('#contB'); t = until("G.state==='play'"); q = J('PL.p.map(v=>+v.toFixed(1))'); ck('continues at the fabricator with the upgrade', t is not None and abs(q[0] - at[0]) + abs(q[2] - at[2]) < 1.5 and J('Object.keys(KIT.up).length') == 1, f'{at} {q}')
    # death
    J("PL.hp=1;hurtPlayer(50,[PL.p[0]+1,0,PL.p[2]],{});1"); t = until("!document.getElementById('dead').classList.contains('hidden')", 20); ck('death screen', t is not None, f'{t} s'); pg.click('#againB'); time.sleep(.6); ck('back at the checkpoint', J('G.state') == 'play' and J('PL.hp') > 50 and not vis('dead'))
    # level change with the timed cards
    J('levelDone();1'); t = until("G.state==='play'&&G.level===1", 40); ck('level 2 follows level 1', t is not None, f'{t} s'); time.sleep(.5); pg.keyboard.press('Escape'); time.sleep(.3); pg.click('#quitB'); time.sleep(.6); ck('quit to menu', J('G.state') == 'menu' and vis('menu')); ck('continue points at level 2', '2.' in pg.inner_text('#contB'), pg.inner_text('#contB'))
    pg.click('#lvlB'); en = pg.eval_on_selector_all('#panB .lv', 'e => e.map(x => !x.disabled)'); ck('level 2 is open now', en[:3] == [True, True, False], str(en)); pg.click('#panB .lv:nth-of-type(2)'); t = until("G.state==='play'&&G.level===1", 40); ck('level list starts level 2 with a kit', t is not None and J('KIT.own[1]') and J('Object.keys(KIT.up).length') >= 1, str(J('KIT.up')))
    # losing focus pauses
    J("window.dispatchEvent(new Event('blur'));1"); time.sleep(.3); ck('leaving the window pauses', J('G.state') == 'pause'); pg.click('#resB'); time.sleep(.3)
    # the end
    J("startLevel(4);1"); t = until("G.state==='play'&&G.level===4", 60); ck('level 5 loads', t is not None, f'{t} s'); J("G.flags.mast=G.flags.mastOn=G.flags.pre=G.flags.boss5=1;LEVELS[4].restore(G.flags);levelDone();1"); time.sleep(1); ck('ending starts', J('G.state') == 'ending'); t = until("END.n>=1", 200); ck('closing lines come up by themselves', t is not None, f'{t} s'); t = until("END.done", 240); ck('results by themselves', t is not None and vis('results'), pg.inner_text('#resT')); pg.click('#resMenu'); time.sleep(.6); ck('back to the menu, nothing left to continue', vis('menu') and not vis('contB'))
    pg.click('#lvlB'); en = pg.eval_on_selector_all('#panB .lv', 'e => e.map(x => !x.disabled)'); ck('all five levels open at the end', en == [True] * 5, str(en)); pg.click('#panX')
    J("startLevel(4);1"); until("G.state==='play'&&G.level===4", 60); J("G.flags.mast=G.flags.mastOn=G.flags.pre=G.flags.boss5=1;levelDone();1"); until('END.fly>0&&END.t-END.fly>3', 40); pg.mouse.click(300, 200); time.sleep(.5); ck('the ending can be skipped', vis('results'))
    pg.click('#resMenu'); time.sleep(.4)
    e = [l for l in logs if ('error' in l.lower()) and '404' not in l and 'favicon' not in l]; [print('  LOG', x[:600]) for x in e[:12]]; ck('no errors in the console', not e, len(e)); print('ERR COUNT', J('loop.err||0')); b.close()
print('failed:', bad)
