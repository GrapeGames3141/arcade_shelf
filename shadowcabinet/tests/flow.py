"""Plays the real page. flow.py solve [from to] | view W H q d|m item... (item: picture index[:start|half|solved|wake], blot:N, title, menu, bench[:names], story)"""
import asyncio, os, sys, tempfile, time, pathlib
from playwright.async_api import async_playwright
ARGS=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--hide-scrollbars','--mute-audio']
HERE=pathlib.Path(__file__).resolve().parent.parent; URL='file://'+str(HERE/'shadowcabinet.html'); OUT=str(pathlib.Path(tempfile.gettempdir())/'shadowcabinet-shots')+'/'; os.makedirs(OUT,exist_ok=True)
def watch(pg):
    pg.on('console',lambda m:print('LOG',m.text[:900]) if m.type in('error','warning') and 'GPU stall' not in m.text else None); pg.on('pageerror',lambda e:print('PAGEERR',str(e)[:900], (e.stack or '')[:600]))
async def opened(b,w,h,q='medium',mobile=False,extra='',init=None):
    c=await b.new_context(viewport={'width':w,'height':h},device_scale_factor=2 if mobile else 1,is_mobile=mobile,has_touch=mobile); pg=await c.new_page(); watch(pg)
    if init: await pg.add_init_script(init)
    await pg.goto(URL+f'?test&q={q}{extra}'); await pg.wait_for_function('window.SC&&SC.ready()',timeout=60000); return c,pg
VIEW='''([n,m])=>{const S=SC,go=(l,i)=>{S.HUD.closeAll();S.go(l,i,null,true)};
 if(n==='title'){S.HUD.title();S.run(m==='start'?80:+m)}else if(n==='menu')S.HUD.menu(true);else if(n==='story'){S.HUD.story([+m]);S.run(90)}else if(n==='blot'){go('ink',+m);S.run(50)}
 else if(n==='bench'){S.BENCH.open();S.run(70);for(const k of (m==='start'?'cat':m).split(','))S.BENCH.put(k);S.run(50)}
 else{go('pic',+n);const P=S.plan(),k=m==='start'?0:m==='half'?Math.ceil(P.length/2):P.length;for(let a=0;a<k&&!S.G.done;a++){const [i,j,t,p]=P[a];let g=0;while(S.G.s.pieces[i].turn!==t&&g++<9)S.turn(1,i);g=0;while(S.G.s.pieces[i].tip!==p&&g++<5)S.tip(1,i);S.place(i,j)}if(k===P.length&&S.G.s.lampOK&&!S.G.done)S.lampTo(S.G.def.at||0);S.run(m==='wake'?120:m==='solved'?5:50)}
 for(let k=0;k<6;k++)S.step(.02);const p=new Uint8Array(4);document.getElementById('gl').getContext('webgl2').readPixels(0,0,1,1,6408,5121,p)}'''
async def view(b,w,h,q,mobile,items):
    c,pg=await opened(b,w,h,q,mobile); await pg.evaluate('SC.manual=true')
    for it in items:
        v=it.split(':'); n=v[0]; m=v[1] if len(v)>1 else 'start'; await pg.evaluate(VIEW,[n,m])
        await pg.wait_for_timeout(3200 if m=='wake' or n=='story' else 250); f=OUT+f'v{w}-{n}-{m.replace(",","_")[:15]}.jpg'; await pg.screenshot(path=f,type='jpeg',quality=88,scale='css'); print(f,await pg.evaluate('[SC.G.done,SC.G.pct]'))
        if n=='menu': await pg.evaluate('SC.HUD.menu(false)')
    await c.close()
SOLVE='''i=>{const S=SC,R=S.RULES,O=S.OPT;S.go('pic',i,null,true);const s=S.G.s,at=S.G.def.at||0,one=(p,a,b)=>{const K=O.NEWMASK(R.MW,R.MH);O.cast(K,p.name,s.rods[p.sol.peg],a,b,at);return K};
 // every piece by the shortest way to a position that throws the same shadow
 s.pieces.forEach((p,k)=>{if(p.fix||!p.sol||S.G.done)return;const g=one(p,p.sol.turn,p.sol.tip);let best=[99,0,0];for(let a=0;a<8;a++)for(let b=0;b<4;b++){if(!s.tipOK&&b!==p.tip)continue;const da=(a-p.turn+8)%8,db=(b-p.tip+4)%4,x=da>4?da-8:da,y=db>2?db-4:db,c=Math.abs(x)+Math.abs(y);if(c<best[0]&&R.compare(one(p,a,b),g).ok)best=[c,x,y]}
  for(let q=0;q<Math.abs(best[1]);q++)S.turn(Math.sign(best[1]),k);for(let q=0;q<Math.abs(best[2]);q++)S.tip(Math.sign(best[2]),k);if(!S.G.done)S.place(k,p.sol.peg)});if(!S.G.done&&s.lampOK)S.lampTo(at);return{done:S.G.done,pct:S.G.pct,n:S.G.def.n,touches:S.G.touches,least:S.G.par,bits:S.G.bits}}'''
async def solve(b,a,z):
    c,pg=await opened(b,480,300,'low'); await pg.evaluate('SC.manual=true'); bad=0
    for i in range(a,z):
        r=await pg.evaluate(SOLVE,i)
        if not r['done'] or r['bits']!=7 or r['touches']>r['least']: bad+=1; print('PICTURE',i,r)
    for i in range(a,z):  # hints alone must also finish every picture
        r=await pg.evaluate('''i=>{const S=SC;S.go('pic',i,null,true);let n=0;while(!S.G.done&&n++<20)S.hint();return[S.G.done,n,S.G.def.n]}''',i)
        if not r[0]: bad+=1; print('HINTS FAIL',r)
    r=await pg.evaluate('''()=>{const S=SC,o=[];for(let i=0;i<120;i++){S.go('ink',5000+i,null,true);if(S.G.done||S.G.pct===100)o.push(['starts solved',i]);let n=0;while(!S.G.done&&n++<20)S.hint();if(!S.G.done)o.push(['stuck',i,S.G.pct])}return o}'''); print('inkblots with trouble',r)
    print('pictures',a,'to',z,'with trouble:',bad); await c.close()
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=ARGS,**({'executable_path':os.environ['CHROME']} if os.environ.get('CHROME') else {'channel':'chrome'})); t=time.time()
        if sys.argv[1]=='solve': await solve(b,int(sys.argv[2]) if len(sys.argv)>2 else 0,int(sys.argv[3]) if len(sys.argv)>3 else 31)
        if sys.argv[1]=='view': await view(b,int(sys.argv[2]),int(sys.argv[3]),sys.argv[4],sys.argv[5]=='m',sys.argv[6:])
        print('%.0fs'%(time.time()-t)); await b.close()
asyncio.run(main())
