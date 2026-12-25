"""Takes the arcade card picture (800x560, no HUD): python test/card.py  ->  art/card.webp"""
import base64, io, pathlib
from PIL import Image
from playwright.sync_api import sync_playwright
here = pathlib.Path(__file__).resolve().parent.parent; (here / 'art').mkdir(exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport=dict(width=1600, height=1120)); pg.goto((here / 'noonsight.html').as_uri() + '?look'); pg.evaluate("async()=>{await Scene.init(document.getElementById('gl'));Scene.quality('max')}")
    d = pg.evaluate("""()=>{document.getElementById('load').remove();const C=NSCore,jd=C.jdOf(1786,6,14,18.78),s=(()=>{const a=C.sun(jd),q=C.altaz(38,0,a.ra,a.dec,jd);return{jd,lat:38,lon:0,sunAlt:q.alt,sunAz:q.az,moonAlt:-40,moonAz:0,moonLit:.5,cover:.46,fog:0,rain:0,head:252,speed:7.5,kn:19,from:40,brace:.42,fill:1.05,heel:-.03,set:[1,1,1,1,1,1,1,1,1,0,1,1],flap:.12,pace:1,wheel:0,ships:[]}})();
     Scene.seaState(19,220,1,true);for(let i=0;i<160;i++)Scene.advance(.04,s);const v={mode:'orbit',yaw:2.36,pitch:.035,dist:60,tx:0,ty:14,tz:-1,fov:.80,oy:-.12,snap:true};Scene.render(s,v);Scene.render(s,v);return document.getElementById('gl').toDataURL('image/png')}""")
    im = Image.open(io.BytesIO(base64.b64decode(d.split(',')[1]))).convert('RGB').resize((800, 560), Image.LANCZOS); im.save(here / 'art' / 'card.webp', quality=86); im.save(here / 'test/out/card.jpg', quality=92); b.close()
