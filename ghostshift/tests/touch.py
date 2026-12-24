"""Real finger input through the browser's own touch events: tap to walk, drag to steer, a lost lift-off, buttons."""
import asyncio, os, pathlib
from playwright.async_api import async_playwright
ARGS=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--hide-scrollbars','--mute-audio']
URL='file://'+str(pathlib.Path(__file__).resolve().parent.parent/'ghostshift.html')
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=ARGS,**({'executable_path':os.environ['CHROME']} if os.environ.get('CHROME') else {'channel':'chrome'})); c=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,is_mobile=True,has_touch=True); pg=await c.new_page()
        pg.on('pageerror',lambda e:print('PAGEERR',str(e)[:500])); pg.on('console',lambda m:print('LOG',m.text[:300]) if m.type=='error' else None)
        await pg.goto(URL+'?test&q=low'); await pg.wait_for_function('window.GS&&GS.ready()'); cdp=await c.new_cdp_session(pg)
        async def T(t,pts): await cdp.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[{'x':x,'y':y,'id':i} for i,x,y in pts]})
        async def st(): return await pg.evaluate('({t:GS.G.S.t,tape:GS.G.tapes[GS.G.cur],cur:GS.G.cur,pos:GS.G.S.b[GS.G.S.b.length-1].i,done:GS.G.done,scr:GS.G.scr})')
        async def cell(x,y): return await pg.evaluate('([x,y])=>{const p=GS.room().at(x,y);return GS.screen([p[0],0,p[1]])}',[x,y])
        async def tap(x,y): await T('touchStart',[(1,x,y)]); await pg.wait_for_timeout(60); await T('touchEnd',[])
        s=await pg.evaluate('(()=>{const r=document.getElementById("startBtn").getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()'); await tap(*s); await pg.wait_for_timeout(900); print('started',await st()); await tap(195,300); await pg.wait_for_timeout(500)
        await tap(*(await cell(1,1))); await pg.wait_for_timeout(1900); print('tap the switch: walked there',await st())
        r=await pg.evaluate('(()=>{const r=document.getElementById("bRew").getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()'); await tap(*r); await pg.wait_for_timeout(1700); print('rewind button',await st())
        await T('touchStart',[(2,90,640)]); 
        for d in range(5,45,8): await T('touchMove',[(2,90+d,640)]); await pg.wait_for_timeout(20)
        await pg.wait_for_timeout(560); print('drag right and hold',await st())
        # the lift-off never arrives; a new finger must take over
        await T('touchStart',[(2,130,640),(3,200,560)]); 
        for d in range(5,45,8): await T('touchMove',[(2,130,640),(3,200,560-d)]); await pg.wait_for_timeout(20)
        await pg.wait_for_timeout(250); await T('touchEnd',[]); await pg.wait_for_timeout(500); a=await st(); await pg.wait_for_timeout(700); z=await st(); print('second finger steers up, then all lifted',a,'stays put:',a['t']==z['t'])
        w=await pg.evaluate('(()=>{const r=document.getElementById("bWait").getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()'); await T('touchStart',[(4,*w)]); await pg.wait_for_timeout(1500); await T('touchEnd',[]); await pg.wait_for_timeout(300); print('hold WAIT',await st())
        u=await pg.evaluate('(()=>{const r=document.getElementById("bUndo").getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()'); await tap(*u); await pg.wait_for_timeout(200); print('undo',await st())
        await b.close()
asyncio.run(main())
