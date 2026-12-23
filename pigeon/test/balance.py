"""Balance: a stand-in player with human reaction times plays whole episodes with no drawing.
   python pigeon/test/balance.py pigeon "[1,5,10]" "[0,.4,.9]" 12      (game, episodes, skill 0..1, runs each)"""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[2]
ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required']
url = lambda g, q: (ROOT / g / f'{g}.html').as_uri() + q
g=sys.argv[1]; levels=eval(sys.argv[2]); skills=eval(sys.argv[3]); n=int(sys.argv[4]); extra=sys.argv[5] if len(sys.argv)>5 else ''
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    pg=b.new_page(viewport={'width':1280,'height':720}); pg.on('console',lambda m:None if 'GL Driver' in m.text else print('LOG',m.text[:300])); pg.on('pageerror',lambda m:print('ERR',m,(m.stack or '')[:600]))
    pg.goto(url(g,'?test&q=low')); pg.wait_for_function('window.READY')
    if extra: pg.evaluate(extra)
    for l in levels:
        for s in skills:
            r=pg.evaluate("""([l,s,n])=>{const out=[];for(let i=0;i<n;i++){BIRD.start(l);BIRD.auto(true,s);let r;for(let t=0;t<200;t++){r=BIRD.step(1,0);if(r.state!=='play')break;}out.push(r);}return out}""",[l,s,n])
            f=lambda k:sum(x[k] or 0 for x in r)/n
            why={}
            for x in r:
                if x['state']!='won': why[x['reason'] or x['state']]=why.get(x['reason'] or x['state'],0)+1
            print(f"L{l} s{s}: won {sum(x['state']=='won' for x in r)}/{n} t{f('t'):.0f} score {f('score'):.0f} stars {[sum(x['stars']==k for x in r) for k in range(4)]} hits {f('hits'):.0f}/{f('drops'):.0f} of {r[0]['tgtN']} hp {f('hp'):.1f} caught {f('caught'):.1f} eaten {f('eaten'):.1f} rev {f('revenge'):.1f} cov {f('cover'):.0f} windy {f('windy'):.0f} goals {r[0]['goals']} {why}",flush=True)
    b.close()
