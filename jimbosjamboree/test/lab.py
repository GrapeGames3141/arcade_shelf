"""Look at one model or surface without the game: python3 test/lab.py <script.js> [quality 0-3] [w h]. The script calls shot(name)."""
import sys, base64, glob, os, time
from playwright.sync_api import sync_playwright
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = open(sys.argv[1]).read(); q = int(sys.argv[2]) if len(sys.argv) > 2 else 2; w, h = (int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv) > 4 else (1100, 700)
skip = ('90-main.js', '85-ui.js', '80-input.js')
js = '\n'.join(open(f).read() for f in sorted(glob.glob(R + '/parts/*.js')) if os.path.basename(f) not in skip)
fonts = ''.join("@font-face{font-family:'%s';font-weight:%s;src:url(data:font/woff2;base64,%s)}" % (n, wt, base64.b64encode(open(f'{R}/art/fonts/{f}.woff2', 'rb').read()).decode()) for n, wt, f in (('Londrina Solid', 900, 'londrina'), ('Permanent Marker', 400, 'marker'), ('Barlow Condensed', 800, 'barlowb'), ('Barlow Condensed', 600, 'barlow'), ('Saira Stencil One', 400, 'stencil')))
html = '<!doctype html><style>' + fonts + 'body{margin:0}</style><canvas id="gl"></canvas><script>' + js + '''
if(typeof WS==='undefined')window.WS=320;window.IM={};const shot=(n)=>{IM[n]=CV.toDataURL('image/jpeg',.88)};const sheet=(n,cols,fs)=>{const w=CV.width,h=CV.height,rows=Math.ceil(fs.length/cols),c=document.createElement('canvas');c.width=w*cols;c.height=h*rows;const x=c.getContext('2d');fs.forEach((f,i)=>{f();x.drawImage(CV,(i%cols)*w,(i/cols|0)*h)});IM[n]=c.toDataURL('image/jpeg',.86)};
const LABENV={sun:[2.4,.62],sunC:[3.6,3.05,2.35],zen:[.20,.36,.66],hor:[.72,.76,.78],glow:[2.0,1.5,.95],shade:[.44,.47,.54],cover:.46,bank:.16,cirrus:.5,hill:[.14,.17,.12],hillH:1,ground:.8,seed:3,fog:.0035,exp:.62,wind:.5};
(async()=>{try{QI=__Q__;Q=QT[QI];initGL(document.getElementById('gl'));initFrameBlock();await Promise.all(['900 20px "Londrina Solid"','20px "Permanent Marker"','800 20px "Barlow Condensed"','20px "Saira Stencil One"'].map(f=>document.fonts.load(f)));const t0=performance.now();const L=startShaders().concat(startMats());await finish(L);if(PG.bad)throw new Error(PG.bad);await paintMats();ATL.build();buildLeaves();buildFxTex();initTargets();bakeSky(LABENV);window.T0=performance.now()-t0|0;
{const mkDisc=()=>{const b=new MB();b.mat('DIRT',[.9,.9,.9],{us:.5});b.at(0,-.05,0,q=>q.cyl(14,.1,40));return upMesh(b.pack())};
__SRC__
}window.OK='ok '+T0+'ms, gl '+gl.getError()}catch(e){window.OK='FAIL '+e.message+(e.stack||'').slice(0,600)}})()</script>'''.replace('__Q__', str(q)).replace('__SRC__', '@@SRC@@')
html = html.replace('__Q__', str(q)).replace('__SRC__', src).replace('@@SRC@@', src)
os.makedirs(R + '/test/out', exist_ok=True); open(R + '/test/out/lab.html', 'w').write(html); t = time.time()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': w, 'height': h}); pg.on('console', lambda m: None if 'ReadPixels' in m.text else print('>', m.text[:900])); pg.on('pageerror', lambda e: (print('ERR', str(e)[:900]), os._exit(1)))
    pg.goto('file://' + R + '/test/out/lab.html'); pg.wait_for_function('window.OK', timeout=100000); print(pg.evaluate('OK'), round(time.time() - t, 1), 's')
    for k, v in pg.evaluate('IM').items(): open(f'{R}/test/out/{k}.jpg', 'wb').write(base64.b64decode(v.split(',')[1]))
    b.close()
