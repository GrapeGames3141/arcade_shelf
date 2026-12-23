"""Let the stand-in player play: python3 test/bot.py <level> <skill low|mid|high> <diff 0-2> [seconds] [--none] [--js code] [--shots n]
Steps the game with no pictures, so it runs faster than real time. Prints a line every 20 game seconds."""
import sys, time, json
a = sys.argv[1:]; sys.argv = sys.argv[:1]
import shot as T
from playwright.sync_api import sync_playwright
brief = '--brief' in a; a = [x for x in a if x != '--brief']; none = '--none' in a; js = []; shots = 0; lim = 105
while '--js' in a: i = a.index('--js'); js.append(a[i + 1]); del a[i:i + 2]
if '--shots' in a: i = a.index('--shots'); shots = int(a[i + 1]); del a[i:i + 2]
if '--limit' in a: i = a.index('--limit'); lim = int(a[i + 1]); del a[i:i + 2]
a = [x for x in a if x != '--none']; lv, sk, df = int(a[0]), a[1], int(a[2]); secs = float(a[3]) if len(a) > 3 else 600
with sync_playwright() as p:
    b = T.launch(p); pg, logs = T.page_for(b, 640, 360); pg.evaluate(f"MD.start({lv},{{diff:{df}}})"); pg.evaluate(f"MD.bot('{sk}',{{pick:'{'none' if none else 'any'}'}})")
    if none: pg.evaluate("MD.eval('benchOffers=function(){return []}')") if False else None
    for s in js: T.ev(pg, s)
    t0 = time.time(); n = 0; last = None; same = 0
    while True:
        s = pg.evaluate('(()=>{try{return MD.step(5)}catch(e){return {err:e.stack}}})()'); n += 1
        if 'err' in s: print('CRASH', s['err'][:900]); break
        same = same + 1 if last and last['p'] == s['p'] and last['kills'] == s['kills'] and s['st'] == 'play' else 0; last = s
        if same > 9: print('STUCK', json.dumps(s)); print(pg.evaluate("MD.eval('JSON.stringify({g:[BOT.gx,BOT.gz],nd:navDir(PL.p[0],PL.p[2],BOT.F),I:[INPUT.mx,INPUT.my],tgt:BOT.tgt&&(BOT.tgt.type||\"brk\"),room:(roomAt(PL.p[0],PL.p[2])||{}).id,mobs:MOBS.map(m=>[m.type,m.st,m.p.map(v=>+v.toFixed(1)),m.alert,m.hidden])})')")); break
        if not brief and n % 4 == 0 or not brief and s['st'] not in ('play', 'intro', 'dead', 'bench', 'note'): print(f"{time.time()-t0:5.0f}s real | t {s['t']} {s['st']} lv{s['lv']} hp {s['hp']} at {s['p']} step {s['r']} mobs {s['mobs']} kills {s['kills']} deaths {s['deaths']} mag {s['mag']} res {s['res']} {s['zones']}", flush=True)
        if s['st'] == 'dead': pg.evaluate("MD.eval('respawn();BOT.i=Math.max(0,BOT.i-2);BOT.F=null')")
        if shots and n % shots == 0: T.shot(pg, f'bot{n}')
        if s['t'] >= secs or s['st'] in ('ending', 'menu') or s['lv'] != lv or time.time() - t0 > lim: break
    e = pg.evaluate('MD.state()'); print(f"END lv{e['lv']} {e['st']} t {e['t']} deaths {e['deaths']} kills {e['kills']} hp {e['hp']} step {e['r']} at {e['p']} tgt {pg.evaluate('MD.eval(\"BOT.tgt?(BOT.tgt.type||\'brk\')+BOT.tgt.p.map(v=>v.toFixed(1)):0\")')} mag {e['mag']} res {e['res']} up {e['up']} {e['zones']}"); print('route', pg.evaluate("JSON.stringify(MD.eval('BOT.log'))")); T.errs(logs); b.close()
