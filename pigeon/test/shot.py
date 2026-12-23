"""Pictures of chosen moments.
   python pigeon/test/shot.py pigeon out 1280 720 0 plan.txt    (game, name, width, height, touch 0/1, plan)
   Each plan line is JavaScript with S, T, FAL, LOCK, BOT and until(condition) ready, for example:
   BIRD.start(5);BIRD.auto(true,.6);return until(()=>S.finale&&S.cover>4)
   Writes out-0.png, out-1.png ... in the current folder. Add DBG.zoom=1.6;DBG.x=1;DBG.y=-1 for a close-up on the player."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[2]
ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required']
url = lambda g, q: (ROOT / g / f'{g}.html').as_uri() + q

g, out, w, h, touch, plan = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), sys.argv[5] == '1', Path(sys.argv[6]).read_text(encoding='utf-8').strip().splitlines()
UNTIL = """const until=(f,max=120)=>{for(let i=0;i<max*30;i++){BIRD.step(1/30,0);if(f())return true;if(BIRD.S.state!=='play')return false}return false};const {S,T,FAL,LOCK,BOT}=BIRD;"""
with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)
    pg = b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch).new_page()
    pg.on('console', lambda m: None if 'GL Driver' in m.text else print('LOG', m.text[:700]))
    pg.on('pageerror', lambda m: print('ERR', m, (m.stack or '')[:900]))
    pg.goto(url(g, '?test&q=high')); pg.wait_for_function('window.READY', timeout=60000); pg.wait_for_timeout(600)
    for i, line in enumerate(plan):
        print(i, pg.evaluate('(()=>{' + UNTIL + line + '})()')); pg.evaluate('BIRD.step(1/60)'); pg.wait_for_timeout(200); pg.screenshot(path=f'{out}-{i}.png')
    b.close()
