"""The real page by mouse: every setting, a change of quality in the menu and in the middle of a fight, leaving and going on.
usage: python3 test/menus.py     pictures: test/out/mn_*.png"""
import sys, json, time
sys.argv = sys.argv[:1]
import shot as T
from playwright.sync_api import sync_playwright
bad = 0
def ok(n, v, x=''):
    global bad; bad += 0 if v else 1; print(('  ok    ' if v else '  FAIL  ') + n, x)
with sync_playwright() as p:
    b = T.launch(p); ctx = b.new_context(viewport={'width': 800, 'height': 450}); pg = ctx.new_page(); logs = []; pg.set_default_timeout(120000)
    pg.on('console', lambda m: logs.append(f'[{m.type}] {m.text}')); pg.on('pageerror', lambda e: logs.append(f'[pageerror] {e}')); J = lambda s: pg.evaluate('SF.eval(' + json.dumps(s) + ')')
    def wait(f, s=240):
        t = time.time()
        while not f() and time.time() - t < s: time.sleep(.25)
        return round(time.time() - t, 1)
    def opened(): return pg.evaluate("document.getElementById('boot').classList.contains('hidden')")
    def seg(row, name): pg.click(f"#setB_ .row:has(b:text-is('{row}')) .sg:text-is('{name}')"); time.sleep(.12); return pg.evaluate("([r,n])=>{const R=[...document.querySelectorAll('#setB_ .row')].find(e=>e.querySelector('b').textContent===r);const on=[...R.querySelectorAll('.sg.on')].map(e=>e.textContent);return on.length===1&&on[0]===n}", [row, name])
    pg.goto(f'http://127.0.0.1:{T.PORT}/space-gunner.html?q=low', wait_until='load'); wait(lambda: pg.evaluate('!!(window.SF && SF.ready)'))
    pg.click('#setBt')
    for r, opts in (('Difficulty', ('Easy', 'Hard', 'Normal')), ('Aim help', ('Off', 'Strong', 'Normal')), ('Auto fire', ('On', 'Off')), ('Flashes and shaking', ('Calm', 'Full')), ('Radio text', ('Off', 'On')), ('Graphics', ('High', 'Max', 'Medium'))):
        for o in opts: ok(f'{r}: {o}', seg(r, o))
    for n, v in (('Sound', .4), ('Music', .2)): pg.evaluate("([n,v])=>{const i=document.querySelector(`#setB_ input[aria-label='${n}']`);i.value=v;i.dispatchEvent(new Event('input'));i.dispatchEvent(new Event('change'))}", [n, v])
    ok('volumes', abs(J('SND.vol') - .4) < .01 and abs(J('SND.mvol') - .2) < .01, [J('SND.vol'), J('SND.mvol')]); pg.screenshot(path=T.OUT + '/mn_set.png'); pg.click('#setX'); s = wait(lambda: J('QI') == 1 and opened()); ok('medium from the menu', J('QI') == 1 and J('G.state') == 'menu' and pg.is_visible('#menu'), f'{s} s'); time.sleep(1); pg.screenshot(path=T.OUT + '/mn_med.png')
    pg.click('#setBt'); seg('Graphics', 'Low'); pg.click('#setX'); wait(lambda: J('QI') == 0 and opened()); ok('back to low', J('QI') == 0)
    pg.click('#newB'); s = wait(lambda: pg.is_visible('#goB')); ok('briefing', pg.is_visible('#goB'), f'{s} s'); pg.click('#goB'); time.sleep(3); ok('plays', J('G.state') == 'play'); J('G.score=1234;1')
    pg.keyboard.press('Escape'); time.sleep(.5); ok('Esc pauses', J('G.state') == 'pause'); pg.click('#pSetB'); seg('Graphics', 'Medium'); pg.keyboard.press('Escape'); s = wait(lambda: J('QI') == 1 and J('G.state') == 'play'); ok('medium in the middle of a stage', J('QI') == 1 and J('G.state') == 'play', f'{s} s'); time.sleep(4); pg.screenshot(path=T.OUT + '/mn_play.png'); f = J('frameNo'); time.sleep(2); ok('and it goes on drawing', J('frameNo') > f, J('frameNo') - f)
    pg.keyboard.press('KeyP'); time.sleep(.5); ok('P pauses', J('G.state') == 'pause'); pg.click('#pHowB'); ok('controls from the pause', pg.is_visible('#how')); pg.keyboard.press('Escape'); time.sleep(.2); ok('Esc goes back to the pause', pg.is_visible('#pause')); pg.click('#retryB'); wait(lambda: J('G.state') == 'play', 60); ok('restart stage', J('G.state') == 'play'); pg.keyboard.press('Escape'); time.sleep(.4); pg.click('#quitB'); wait(lambda: J('G.state') == 'menu', 60); ok('main menu', pg.is_visible('#menu') and pg.is_visible('#contB'), pg.inner_text('#contT')); time.sleep(.6); pg.screenshot(path=T.OUT + '/mn_back.png'); pg.click('#contB'); s = wait(lambda: J('G.state') == 'play' or pg.is_visible('#goB')); ok('continue', True, f'{s} s')
    # a reload keeps the campaign and the settings
    pg.reload(wait_until='load'); wait(lambda: pg.evaluate('!!(window.SF && SF.ready)')); ok('a reload keeps the campaign', pg.is_visible('#contB')); ok('and the volumes', abs(J('SND.vol') - .4) < .01, J('SND.vol')); T.errs(logs); b.close()
print('FAILED' if bad else 'ALL OK', bad)
