"""Every picture solved and awake, on one sheet. sheet.py [from to] [mode]"""
import asyncio, os, sys, tempfile, pathlib
src=(pathlib.Path(__file__).parent/'flow.py').read_text(encoding='utf-8').replace("asyncio.run(main())",""); exec(compile(src,'flow','exec'))
from PIL import Image; import io
async def go():
    a=int(sys.argv[1]) if len(sys.argv)>1 else 0; z=int(sys.argv[2]) if len(sys.argv)>2 else 31; mode=sys.argv[3] if len(sys.argv)>3 else 'wake'
    async with async_playwright() as p:
        b=await p.chromium.launch(args=ARGS,**({'executable_path':os.environ['CHROME']} if os.environ.get('CHROME') else {'channel':'chrome'})); c,pg=await opened(b,640,400,'medium'); await pg.evaluate('SC.manual=true'); await pg.add_style_tag(content='#hud,#tale,#toast,#title{display:none!important}'); T=[]
        for i in range(a,z):
            await pg.evaluate(VIEW,[str(i),mode]); T.append(Image.open(io.BytesIO(await pg.screenshot(type='jpeg',quality=90))))
        n=5; W,H=400,250; S=Image.new('RGB',(W*n,H*((len(T)+n-1)//n)))
        for k,t in enumerate(T): S.paste(t.resize((W,H)),((k%n)*W,k//n*H))
        S.save(OUT+f'all-{mode}.jpg',quality=86); print(OUT+f'all-{mode}.jpg'); await b.close()
asyncio.run(go())
