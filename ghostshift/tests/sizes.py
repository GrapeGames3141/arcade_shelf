"""The play screen at twelve window sizes: names buttons that leave the window or cover each other, and prints one sheet. sizes.py"""
import asyncio, io, os, pathlib, tempfile
from PIL import Image, ImageDraw
from playwright.async_api import async_playwright
ARGS=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--hide-scrollbars','--mute-audio']
HERE=pathlib.Path(__file__).resolve().parent.parent; NAME=HERE.name; OUT=pathlib.Path(tempfile.gettempdir())/f'{NAME}-sizes.jpg'
SIZES=[(320,568,1),(360,640,1),(412,915,1),(568,320,1),(667,375,1),(932,430,1),(720,640,0),(820,1180,1),(1024,768,0),(1180,820,1),(1280,620,0),(1920,1080,0)]
HANDLE,PLAY='GS',"()=>{GS.manual=true;GS.go('camp',22,true);GS.HUD.memo(false);for(let i=0;i<6;i++)GS.step(.05)}"
CHECK="""()=>{const W=innerWidth,H=innerHeight,o=[],box=e=>e.getBoundingClientRect();for(const e of document.querySelectorAll('button,#plaque,#goal,#where,#coach,#deck')){const r=box(e);if(!r.width||getComputedStyle(e).visibility==='hidden'||e.closest('.hidden,#strip,#menu:not(.on),#card:not(.on),#tale:not(.on)'))continue;if(r.left<-1||r.top<-1||r.right>W+1||r.bottom>H+1)o.push((e.id||e.className)+' leaves the window')}
 const B=[...document.querySelectorAll('#hud button')].filter(e=>box(e).width);B.forEach((x,i)=>B.slice(i+1).forEach(y=>{const a=box(x),b=box(y);if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>2&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2)o.push((x.id||x.className)+' covers '+(y.id||y.className))}));return o}"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=ARGS,**({'executable_path':os.environ['CHROME']} if os.environ.get('CHROME') else {'channel':'chrome'})); T=[]; bad=0
        for w,h,m in SIZES:
            c=await b.new_context(viewport={'width':w,'height':h},is_mobile=bool(m),has_touch=bool(m)); pg=await c.new_page(); await pg.goto('file://'+str(HERE/f'{NAME}.html')+'?test&q=low'); await pg.wait_for_function(f'window.{HANDLE}&&{HANDLE}.ready()',timeout=60000); await pg.evaluate(PLAY); await pg.wait_for_timeout(250)
            o=await pg.evaluate(CHECK); bad+=len(o)
            if o: print(w,h,o)
            im=Image.open(io.BytesIO(await pg.screenshot(type='jpeg',quality=85))); im.thumbnail((440,300)); t=Image.new('RGB',(446,306),(60,60,60)); t.paste(im,(3,3)); ImageDraw.Draw(t).text((8,290),f'{w}x{h}',fill=(255,255,0)); T.append(t); await c.close()
        S=Image.new('RGB',(446*4,306*3)); [S.paste(t,((i%4)*446,i//4*306)) for i,t in enumerate(T)]; S.save(OUT,quality=87); print('problems',bad,'sheet',OUT); await b.close()
asyncio.run(main())
