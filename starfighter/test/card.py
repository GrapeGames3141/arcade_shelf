"""The arcade card: a real moment of the first mission's last fight, controls hidden. Writes test/out/card_*.png (1600x1120) for the times given.
usage: python3 test/card.py [--draft] <mission> <stage> <t1,t2,...>     then: python3 test/card.py --save card_3.png  -> art/starfighter-card.webp (800x560)"""
import sys, os, json
A = sys.argv[1:]; sys.argv = sys.argv[:1]
if A and A[0] == '--save':
    from PIL import Image
    here = os.path.dirname(os.path.abspath(__file__)); im = Image.open(os.path.join(here, 'out', A[1])).convert('RGB').resize((800, 560), Image.LANCZOS); os.makedirs(os.path.join(here, '..', 'art'), exist_ok=True); im.save(os.path.join(here, '..', 'art', 'starfighter-card.webp'), quality=88, method=6); print('saved', os.path.getsize(os.path.join(here, '..', 'art', 'starfighter-card.webp'))); sys.exit()
draft = A[0] == '--draft'; A = A[1:] if draft else A
import shot as T
from playwright.sync_api import sync_playwright
w, h = (800, 560) if draft else (1600, 1120)
with sync_playwright() as p:
    b = T.launch(p); pg, logs = T.page_for(b, w=w, h=h, q='high', flags='&bare&seed=3'); have = {'quad': 1, 'cyc': 1, 'swarm': 1, 'lens': 1, 'cap': 1}
    T.J(pg, f"SF.start({A[0]},{A[1]},{{have:{json.dumps(have)},n:5,score:{int(A[1])*9000+int(A[0])*60000}}}).then(JSON.stringify)"); T.J(pg, "SF.bot('high');HUD.off=true;document.getElementById('pauseB').style.display='none';1"); t0 = 0
    for i, t in enumerate(map(float, A[2].split(','))):
        T.J(pg, f"SF.step({t-t0-.12});WEP.heavy='lance';WEP.en=100;CTRL.heavy=true;1"); T.J(pg, 'SF.step(.12);1'); t0 = t; T.shot(pg, f'card_{i}')
    T.errs(logs); b.close()
