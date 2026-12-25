"""A whole voyage on the real page, driven through the game's own buttons by a robot that takes honest sights. python test/full.py <outdir> [route] [phone|desk] [level]"""
import sys, pathlib, json
from playwright.sync_api import sync_playwright
out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True); route = sys.argv[2] if len(sys.argv) > 2 else 'wine'; kind = sys.argv[3] if len(sys.argv) > 3 else 'phone'; level = sys.argv[4] if len(sys.argv) > 4 else 'normal'
here = pathlib.Path(__file__).resolve().parent.parent; VP = dict(phone=(390, 760, True), desk=(1280, 720, False))[kind]
BOT = """(P)=>{const C=NSCore,v=NS.v;window.LOG=window.LOG||{cards:{},n:0,wp:0};const L=window.LOG;let guard=0;
 const btn=t=>[...document.querySelectorAll('#card .btn')].find(b=>b.textContent.startsWith(t));
 while(guard++<P.n){ if(NS.mode==='end'||!NS.v||NS.v.over){NS.tick(.05);return 'end'}
  const v=NS.v;
  if(NS.sxOn&&!NS.card){for(let i=0;i<22;i++)NS.tick(.1);if(!Sextant.o)continue;if(Sextant.o.body==='Sun'&&!v.chrono){let k=0;while(Sextant.o&&C.sunLha(v)<-.5&&k++<900)NS.tick(.1)}if(!Sextant.o)continue;Sextant.turn(Sextant.truth().read-Sextant.o.S+(Math.random()*2-1)*P.err/60);document.getElementById('sMark').click();if(!NS.card){document.getElementById('sBack').click()}continue}
  if(NS.card){const h=document.querySelector('#card h2').textContent;L.cards[h]=(L.cards[h]||0)+1;L.n++;const st=document.querySelector('#card .stars button');const b=btn('Take the sun')||btn('Rule it')||btn('Steer')||btn('Make sail')||btn('Bear away')||btn('Shorten')||btn('Heave to')||(h.startsWith('Star time')?st:null)||document.querySelector('#card .btn.ink')||document.querySelector('#card .btn');if(b.textContent.startsWith('Steer for'))L.home=b.textContent.startsWith('Steer for');const rule=b.textContent.startsWith('Rule it');b.click();if(rule&&v.lvl.id==='hard'){const q=v.lines[v.lines.length-1];C.setMark(v,q.kind==='hail'?{lat:v.est.lat,lon:q.lon}:{lat:q.lat,lon:q.lon})}continue}
  if(NS.chartOn){document.getElementById('cClose').click()}
  const w=(v.route.way||[]);let t=L.home?v.dest:w[L.wp];if(t&&!L.home&&C.rhumb(v.est,t).d<30){L.wp++;t=w[L.wp]}
  if(!t&&/spice|manila/.test(v.route.id))t=v.dest;if(!t){const d=v.dest,off=(d.lat-v.est.lat)*60;const last=w[w.length-1];const we=C.wrap180(d.lon-last.lon)<0;const past=C.wrap180(v.est.lon-d.lon)*(we?-1:1)*60;if(past>40+2*Math.sqrt(v.est.xx)){L.back=!L.back;}const west=we!==!!L.back;NS.setCourse(Math.abs(C.wrap180(d.lon-last.lon))<6&&Math.abs(d.lat-last.lat)>2?C.rhumb(v.est,d).crs:west?270+C.clamp(off*2.2,-50,50):90-C.clamp(off*2.2,-50,50))}else NS.setCourse(C.rhumb(v.est,t).crs);
  const ws=v.w.spd>45?0:v.w.spd>31?1:v.w.spd>23?2:3;if(v.sail!==ws&&!(C.night(v)&&v.sail===0))NS.setSail(ws);
  if(!NS.run)NS.setRun(true);NS.tick(.1);NS.tick(.1);}
 return [v.t.toFixed(1),v.pos.lat.toFixed(2),v.pos.lon.toFixed(2),'est',v.est.lat.toFixed(2),v.est.lon.toFixed(2),'wp',L.wp].join(' ')}"""
errs = []
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    cx = b.new_context(viewport=dict(width=VP[0], height=VP[1]), device_scale_factor=1.5 if VP[2] else 1, has_touch=VP[2], is_mobile=VP[2]); pg = cx.new_page()
    pg.on('console', lambda m: (errs.append(m.text[:300]) if m.type == 'error' else None)); pg.on('pageerror', lambda e: errs.append('PAGE ' + str(e)[:900]))
    pg.add_init_script("if(!localStorage.getItem('noonsight'))localStorage.setItem('noonsight',JSON.stringify({q:'low',all:true,call:{noon:true,dusk:true,dawn:%s},voyn:1}))" % ('true' if route in ('spice', 'manila') else 'false'))
    pg.goto((here / 'noonsight.html').as_uri() + '?test'); pg.wait_for_function('window.NS&&NS.booted', timeout=90000); pg.evaluate('NS.freeze(true)')
    # logic only: pictures are skipped except at the end
    pg.evaluate("()=>{Scene._r=Scene.render;Scene.render=()=>{}}"); pg.evaluate("([r,l])=>NS.begin(r,{seed:11,level:l,gear:{}})", [route, level]); pg.evaluate("NS.setFast(2)")
    for i in range(400):
        r = pg.evaluate(BOT, dict(n=120, err=2.5))
        if i % 10 == 0 or r == 'end': print(i, r, flush=True)
        if r == 'end': break
    pg.evaluate("()=>{Scene.render=Scene._r}"); pg.wait_for_timeout(1500)
    for _ in range(8): pg.evaluate("()=>{for(let i=0;i<10;i++)NS.tick(.03)}"); pg.wait_for_timeout(150)
    pg.screenshot(path=str(out / f'end-{route}-{kind}.png')); pg.click('#cEnd'); pg.wait_for_timeout(500); pg.screenshot(path=str(out / f'pay-{route}-{kind}.png')); print(pg.evaluate("JSON.stringify(window.LOG)")); print(pg.evaluate("NS.v?JSON.stringify(NS.v.result):''")); print('money', pg.evaluate("NS.save.money"), pg.evaluate("JSON.stringify(NS.save.best)"))
    print('ERRORS', errs[:6]); b.close()
