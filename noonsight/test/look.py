"""Pictures of the scene alone. python test/look.py <outdir> [names...]"""
import sys, json, time, pathlib
from playwright.sync_api import sync_playwright
out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True); want = sys.argv[2:]
here = pathlib.Path(__file__).resolve().parent.parent
BASE = dict(jd=2373079.5+.6, lat=35.0, lon=-14.0, sunAlt=38, sunAz=200, moonAlt=-30, moonAz=20, moonLit=.5, cover=.38, fog=0, rain=0, head=230, speed=6.5, kn=15, **{'from': 20}, brace=.25, fill=1, heel=.03)
V = {
 'orbit': (dict(), dict(mode='orbit', yaw=2.4, pitch=.10, dist=62, tx=0, ty=13, tz=0, fov=.75)),
 'orbit2': (dict(sunAlt=6, sunAz=262, cover=.45), dict(mode='orbit', yaw=5.6, pitch=.06, dist=58, tx=0, ty=13, tz=0, fov=.8)),
 'deck': (dict(), dict(mode='deck', yaw=.0, pitch=.02, fov=1.05)),
 'deckside': (dict(sunAlt=12, sunAz=280), dict(mode='deck', yaw=.85, pitch=.03, fov=1.05)),
 'dusk': (dict(sunAlt=-5, sunAz=262, cover=.25), dict(mode='deck', yaw=.7, pitch=.12, fov=1.05)),
 'night': (dict(sunAlt=-35, sunAz=320, moonAlt=30, moonAz=260, moonLit=.8, cover=.2), dict(mode='deck', yaw=.7, pitch=.15, fov=1.05)),
 'storm': (dict(cover=.97, rain=.7, kn=40, speed=7, sunAlt=30), dict(mode='deck', yaw=.5, pitch=.0, fov=1.05)),
 'aft': (dict(), dict(mode='deck', yaw=2.7, pitch=-.05, fov=1.05)),
 'noonsky': (dict(sunAlt=55), dict(mode='deck', yaw=1.6, pitch=.35, fov=1.05)),
}
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport=dict(width=1100, height=620)); pg.on('console', lambda m: print('console', m.type, m.text[:900])); pg.on('pageerror', lambda e: print('PAGEERROR', str(e)[:1500]))
    pg.goto((here / 'noonsight.html').as_uri() + '?look')
    t = time.time(); r = pg.evaluate("async()=>{try{Scene.quality&&0;await Scene.init(document.getElementById('gl'));Scene.quality('high');return 'ok '+JSON.stringify([Ship.mesh.hull.n,Ship.mesh.rope.n,Ship.mesh.sail.n])}catch(e){return String(e).slice(0,3000)}}"); print(r, round(time.time()-t, 1), 's')
    if not r.startswith('ok'): sys.exit(1)
    for n, (s, v) in V.items():
        if want and n not in want: continue
        st = dict(BASE); st.update(s); v = dict(v); v['snap'] = True; t = time.time()
        pg.evaluate("([s,v])=>{Scene.seaState(s.kn,s.from+180,1,true);for(let i=0;i<90;i++)Scene.advance(.04,s);Scene.render(s,v)}", [st, v])
        d = pg.evaluate("([s,v])=>{Scene.render(s,v);const c=document.getElementById('gl');return c.toDataURL('image/jpeg',.9)}", [st, v])
        import base64; (out / (n + '.jpg')).write_bytes(base64.b64decode(d.split(',')[1])); print(n, round(time.time()-t, 1), 's', pg.evaluate("Scene.L.exp.toFixed(2)+' amb '+Scene.L.amb.map(x=>x.toFixed(3))+' sun '+Scene.L.sunC.map(x=>x.toFixed(2))+' err '+GL.gl.getError()"))
    b.close()
