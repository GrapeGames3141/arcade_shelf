"""Balance: several campaigns without drawing. usage: python3 test/bal.py "mid,low,high" "3,4" [diff] [from] [to]"""
import sys, json
bots, seeds = sys.argv[1].split(','), sys.argv[2].split(','); diff = int(sys.argv[3]) if len(sys.argv) > 3 else 1; fr = int(sys.argv[4]) if len(sys.argv) > 4 else 0; to = int(sys.argv[5]) if len(sys.argv) > 5 else 3; sys.argv = sys.argv[:1]
import shot as T
from playwright.sync_api import sync_playwright
src = open('test/camp.js').read()
with sync_playwright() as p:
    b = T.launch(p)
    for k in bots:
        for sd in seeds:
            pg, logs = T.page_for(b, w=1280, h=720, q='low', flags=f'&bare&seed={sd}'); T.J(pg, f"window.CO={{bk:'{k}',diff:{diff},from:{fr},to:{to}}};1"); print(f'=== {k} seed {sd} diff {diff}'); print(T.J(pg, src)); bad = [l for l in logs if 'error' in l.lower() and '404' not in l]; [print('LOG', x[:300]) for x in bad[:4]]; pg.close()
    b.close()
