"""Plays the real page. flow.py shots  -> title, first room by keyboard, win card, menu, phone sizes. flow.py solve [from to] -> every campaign room from its stored solution"""
import asyncio, os, sys, tempfile, time, pathlib
from playwright.async_api import async_playwright
ARGS=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--hide-scrollbars','--mute-audio']
URL='file://'+str(pathlib.Path(__file__).resolve().parent.parent/'ghostshift.html'); OUT=str(pathlib.Path(tempfile.gettempdir())/'ghostshift-shots')+'/'; os.makedirs(OUT,exist_ok=True)
def watch(pg):
    pg.on('console',lambda m:print('LOG',m.text[:700]) if m.type in('error','warning') and 'GPU stall' not in m.text else None); pg.on('pageerror',lambda e:print('PAGEERR',str(e)[:900]))
async def opened(b,w,h,q='medium',mobile=False,extra=''):
    c=await b.new_context(viewport={'width':w,'height':h},device_scale_factor=2 if mobile else 1,is_mobile=mobile,has_touch=mobile); pg=await c.new_page(); watch(pg); await pg.goto(URL+f'?test&q={q}{extra}'); await pg.wait_for_function('window.GS&&GS.ready()',timeout=40000); return c,pg
async def shots(b):
    c,pg=await opened(b,1366,768,'high'); await pg.wait_for_timeout(900); await pg.screenshot(path=OUT+'t0.jpg',type='jpeg',quality=85)
    await pg.click('#startBtn'); await pg.wait_for_timeout(1500); await pg.screenshot(path=OUT+'t1.jpg',type='jpeg',quality=85)
    await pg.keyboard.press('KeyN'); 
    for k in range(4): await pg.keyboard.press('ArrowUp'); await pg.wait_for_timeout(420)
    await pg.wait_for_timeout(400); await pg.screenshot(path=OUT+'t2.jpg',type='jpeg',quality=85); print('after walk',await pg.evaluate('[GS.G.S.t,GS.G.S.open,GS.G.tapes]'))
    await pg.keyboard.press('KeyR'); await pg.wait_for_timeout(350); await pg.screenshot(path=OUT+'t3.jpg',type='jpeg',quality=85); await pg.wait_for_timeout(1200)
    print('shift two',await pg.evaluate('[GS.G.cur,GS.G.act,GS.G.S.t]'))
    for k in ['ArrowRight']*3+['ArrowUp']: await pg.keyboard.press(k); await pg.wait_for_timeout(420)
    await pg.wait_for_timeout(300); await pg.screenshot(path=OUT+'t4.jpg',type='jpeg',quality=85)
    for k in ['ArrowUp']*3: await pg.keyboard.press(k); await pg.wait_for_timeout(420)
    print('done?',await pg.evaluate('[GS.G.done,GS.G.S.t,GS.G.S.o]')); await pg.wait_for_timeout(500); await pg.screenshot(path=OUT+'t5.jpg',type='jpeg',quality=85); await pg.wait_for_timeout(2600); await pg.screenshot(path=OUT+'t6.jpg',type='jpeg',quality=85)
    await pg.click('[data-b=f]'); await pg.wait_for_timeout(500); await pg.screenshot(path=OUT+'t7.jpg',type='jpeg',quality=85); await c.close()
async def solve(b,a,z):
    c,pg=await opened(b,480,300,'low'); await pg.evaluate('GS.manual=true'); bad=0
    for i in range(a,z):
        r=await pg.evaluate('''i=>{const d=i<1000?["camp",i]:["over",i-1000];GS.go(d[0],d[1],true);const r=GS.solve();r.best=GS.G.def.best;r.lin=GS.G.def.lin;r.sol=GS.G.def.sol.map(s=>s.length);r.n=GS.G.def.n;return r}''',i)
        if not r['done'] or r['t']!=max(r['sol']): bad+=1; print('ROOM',i,r)
    print('rooms',a,'to',z,'not solved as stored:',bad); await c.close()
async def view(b,w,h,q,mobile,items):
    # items: room:shifts done before:beats into the current shift[:part of the next beat]
    c,pg=await opened(b,w,h,q,mobile)
    for it in items:
        v=it.split(':'); i,sh,bt=int(v[0]),int(v[1]),int(v[2]); mid=float(v[3]) if len(v)>3 else 1
        await pg.evaluate('''([i,sh,bt,mid])=>{GS.manual=true;GS.go(i<1000?'camp':'over',i%1000,true);const P=GS.plan(),run=()=>{let n=0;while((GS.G.anim||GS.G.rew)&&n++<200)GS.tick(.04)};for(let k=0;k<sh;k++){for(const a of P[k]){GS.act(a);run()}GS.rewind(k+1);run()}for(let t=0;t<bt;t++){GS.act(P[sh][t]||'W');run()}for(let k=0;k<9;k++)GS.step(.05);if(mid<1){GS.act(P[sh][bt]||'W');GS.G.anim.t=GS.G.anim.d*mid;GS.VW.p=mid;GS.G.anim.d*=1e6;GS.G.anim.t*=1e6;GS.step(.001)}else GS.step(.01)}''',[i,sh,bt,mid])
        await pg.wait_for_timeout(300); f=OUT+f'v{w}-{i}.jpg'; await pg.screenshot(path=f,type='jpeg',quality=86,scale='css'); print(f)
    await c.close()
async def cards(b,w,h,q,mobile):
    c,pg=await opened(b,w,h,q,mobile); await pg.evaluate('GS.manual=true'); tag=str(w)
    async def shot(n,ms=900):
        await pg.evaluate("()=>{for(let k=0;k<5;k++)GS.step(.02);const p=new Uint8Array(4);document.getElementById('gl').getContext('webgl2').readPixels(0,0,1,1,6408,5121,p)}"); await pg.wait_for_timeout(ms); f=OUT+f'c{tag}-{n}.jpg'; await pg.screenshot(path=f,type='jpeg',quality=86,scale='css'); print(f)
    run="const run=()=>{let n=0;while((GS.G.anim||GS.G.rew)&&n++<200)GS.tick(.05)};"
    await shot('title'); await pg.evaluate("GS.go('camp',0)"); await pg.wait_for_timeout(500); await shot('note')
    # an echo seen by the manager: record, rewind, then stand still
    r=await pg.evaluate("()=>{"+run+"for(let i=12;i<18;i++){GS.go('camp',i,true);const P=GS.plan();for(const w of 'UDLR'){GS.go('camp',i,true);for(let t=0;t<9;t++){GS.act(w);run()}GS.rewind(1);run();for(let t=0;t<9&&!GS.G.caught;t++){GS.act('W');run()}if(GS.G.caught)return[i,w]}}return null}"); print('caught in',r); await shot('caught',1300)
    if r: await pg.click('[data-b=r]'); await shot('pick',500)
    await pg.evaluate("GS.HUD.card(null)"); await pg.evaluate("()=>{"+run+"GS.go('camp',35,true);return GS.solve()}"); await pg.wait_for_timeout(300); await pg.evaluate("()=>{for(let i=0;i<120;i++)GS.tick(.05)}"); await shot('end',2200); await pg.evaluate("GS.HUD.card(null);GS.HUD.menu(true)"); await shot('menu'); await pg.evaluate("GS.HUD.help()"); await shot('help'); await c.close()
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=ARGS,**({'executable_path':os.environ['CHROME']} if os.environ.get('CHROME') else {'channel':'chrome'})); t=time.time()
        if sys.argv[1]=='shots': await shots(b)
        if sys.argv[1]=='solve': await solve(b,int(sys.argv[2]) if len(sys.argv)>2 else 0,int(sys.argv[3]) if len(sys.argv)>3 else 36)
        if sys.argv[1]=='cards': await cards(b,int(sys.argv[2]),int(sys.argv[3]),sys.argv[4],sys.argv[5]=='m')
        if sys.argv[1]=='view': await view(b,int(sys.argv[2]),int(sys.argv[3]),sys.argv[4],sys.argv[5]=='m',sys.argv[6:])
        print('%.0fs'%(time.time()-t)); await b.close()
asyncio.run(main())
