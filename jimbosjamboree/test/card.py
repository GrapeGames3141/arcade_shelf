"""The arcade card picture, 800 x 560, no race display: python3 test/card.py [save]   Without save it only writes test/out/card*.jpg"""
import sys, os, base64, io
from playwright.sync_api import sync_playwright
from PIL import Image
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); JS = open(R + '/test/card.js').read(); L = [('.40,3.5,.62,1.02,.66,-.36,-.10', 'a'), ('.46,3.4,.86,1.02,.60,-.40,-.05', 'b')]
if 'save' in sys.argv: L = [l for l in L if l[1] == (sys.argv[2] if len(sys.argv) > 2 else 'b')]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); pg = b.new_page(viewport={'width': 1200, 'height': 840}); pg.on('pageerror', lambda e: print('ERR', str(e)[:400]))
    for cam, n in L:
        pg.goto(f'file://{R}/jimbosjamboree.html?test&q=high'); pg.wait_for_function('JJ.ready&&!JJ.G.loading&&!JJ.G.busy', timeout=110000); pg.evaluate("""()=>{const k=(e,t,f,x,s,o)=>({eng:e,tire:t,frame:f,exh:x,seat:s,odd:o}),K={skeeter:k('saws','mud','cage','organ','bass','dish'),mabel:k('vtwin','lugs','bed','stack','recliner','iron'),wade:k('v8','mud','guard','duals','recliner','blower'),otis:k('stock','snow','bed','stove','lawn','zapper'),darlene:k('nogov','slick','skillet','stack','toilet','crate2')};const y=byId('skeeter'),ids=['mabel','wade','otis','darlene','earl','rhonda','tammy'];const L=ids.map(i=>({rc:byId(i),kit:K[i]||DEFKIT()}));L.splice(5,0,{rc:y,kit:K.skeeter,you:true});(async()=>{G.busy=true;await G.world('hay',{},'gold',true);G.setup({c:CUP[0],list:L,diff:'mid',seed:4,mode:'quick'});await G.grid();G.lineup();G.busy=false})()}"""); pg.wait_for_function('!JJ.G.loading&&!JJ.G.busy&&JJ.G.st==="race"', timeout=110000); d = pg.evaluate("(s)=>{(0,eval)(s);return document.getElementById('gl').toDataURL('image/png')}", JS.replace('CARD', cam)); im = Image.open(io.BytesIO(base64.b64decode(d.split(',')[1]))).convert('RGB').resize((800, 560), Image.LANCZOS); im.save(f'{R}/test/out/card_{n}.jpg', quality=90)
        if 'save' in sys.argv: im.save(f'{R}/art/jimbosjamboree-card.webp', quality=88); print('saved')
    b.close()
