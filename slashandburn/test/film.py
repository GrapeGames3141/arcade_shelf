"""A contact sheet of a whole run by the test player: python test/film.py [seed] [seconds between pictures] [skill] [diff] [touch]"""
import sys, os, json, io
seed, gap, skill, diff = (sys.argv[1:] + ['11', '3', '.7', '1'][len(sys.argv) - 1:])[:4]; touch = len(sys.argv) > 5
import importlib.util
sys.argv = sys.argv[:1]
spec = importlib.util.spec_from_file_location('shot', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'shot.py')); S = importlib.util.module_from_spec(spec); spec.loader.exec_module(S); S.Q = 'medium'
from playwright.sync_api import sync_playwright
from PIL import Image
bot = open(os.path.join(S.HERE, 'bot.js')).read()
with sync_playwright() as p:
    b = S.launch(p); w, h = (420, 760) if touch else (720, 405); pg, logs = S.page_for(b, w, h, touch, '')
    pg.evaluate('SB.eval(' + json.dumps(bot + f''';window.BOT=BOT;window.goBot=(s)=>{{for(let i=0;i<s*30;i++){{BOT.act(1/30);step(1/30);if(G.mode==='dead'){{begin({{cp:G.cp,died:1,diff:{diff}}});FADE.v=0}}if(G.mode==='won')return 1}}return 0}};BOT.reset({{seed:3,skill:{skill}}});begin({{seed:{seed},diff:{diff}}});FADE.v=0;G.quiet=0;0''') + ')')
    ims = []; n = 0; info = []
    while n < 130:
        done = pg.evaluate(f"SB.eval('goBot({gap})')"); pg.evaluate("SB.eval('SB.render(.6);for(let i=0;i<5;i++){BOT.act(1/30);step(1/30);SB.render(1/30)}CAM.shake*=.3;SB.render(.01);0')"); ims.append(Image.open(io.BytesIO(pg.screenshot())).convert('RGB').resize((w * 2 // 3, h * 2 // 3))); n += 1
        info.append(pg.evaluate("SB.eval('[G.t.toFixed(0),G.tier,G.boss?G.boss.st+G.boss.phase:\"\",Math.round(G.pl.hp),G.stats.deaths].join()')"))
        if done: break
    cols = 6 if not touch else 8; W, H = ims[0].size; per = cols * (5 if not touch else 3)
    for q in range(0, len(ims), per):
        c = ims[q:q + per]; sh = Image.new('RGB', (W * cols, H * ((len(c) + cols - 1) // cols))); [sh.paste(i, (W * (k % cols), H * (k // cols))) for k, i in enumerate(c)]; sh.save(os.path.join(S.OUT, f'film{q // per}.jpg'), quality=86)
    print(len(ims), 'frames'); print(' | '.join(info)); S.errs(logs); b.close()
