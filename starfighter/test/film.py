"""Plays a stage with the test player and takes a picture every few seconds.
usage: python3 test/film.py <mission> <stage> <name> <t1,t2,...> [--size WxH] [--q high] [--bot mid] [--have '{"quad":1}'] [--hud 0] [--touch]"""
import sys, json, argparse, time
a = argparse.ArgumentParser(); a.add_argument('m', type=int); a.add_argument('s', type=int); a.add_argument('name'); a.add_argument('times'); a.add_argument('--size', default='1280x720'); a.add_argument('--q', default='high'); a.add_argument('--bot', default='mid'); a.add_argument('--have', default='{}'); a.add_argument('--hud', default='1'); a.add_argument('--touch', action='store_true'); a.add_argument('--js', default=''); a.add_argument('--seed', default='3'); o = a.parse_args(); sys.argv = sys.argv[:1]
import shot as T
from playwright.sync_api import sync_playwright
w, h = map(int, o.size.split('x'))
with sync_playwright() as p:
    b = T.launch(p); pg, logs = T.page_for(b, w=w, h=h, q=o.q, touch=o.touch, flags=f'&bare&seed={o.seed}'); hv = json.loads(o.have)
    print(T.J(pg, f"SF.start({o.m},{o.s},{{have:{json.dumps(hv)},n:{sum(hv.values())},score:{o.s*9000+o.m*60000}}}).then(JSON.stringify)")); T.J(pg, f"SF.bot('{o.bot}');HUD.off={'true' if o.hud=='0' else 'false'};1")
    if o.js: print(T.J(pg, o.js))
    t0 = 0
    for i, t in enumerate(map(float, o.times.split(','))):
        s = T.J(pg, f"JSON.stringify(SF.step({t-t0}))"); t0 = t; T.shot(pg, f'{o.name}{i}'); d = json.loads(s); print(f"  {t:.0f}s", d['st'], 's%d' % d['s'], d['sc'], 'hull', d['hull'], 'sh', d['sh'], d['ships'], 'tris', T.J(pg, 'Math.round(STAT.tris/1000)+"k draws "+STAT.draws'))
        if d['st'] not in ('play', 'dead'): break
    T.errs(logs); b.close()
