"""Real input on the real page: mouse, touch, keys, broken saves, the bench and its codes. hands.py"""
import asyncio, os, sys, tempfile, pathlib
src=(pathlib.Path(__file__).parent/'flow.py').read_text(encoding='utf-8').replace("asyncio.run(main())",""); exec(compile(src,'flow','exec'))
_opened=opened
async def opened(*a,**k):
    c,pg=await _opened(*a,**k); await pg.evaluate('SC.manual=true'); return c,pg
bad=0
def ok(name,c,more=''):
    global bad
    if not c: bad+=1
    print(('ok   ' if c else 'FAIL ')+name,more if not c else '')
PT="i=>{const v=SC.VW.p[i];return SC.toScreen([v.x,v.y,v.z])}"; ROD="j=>{const r=SC.G.s.rods[j];return SC.toScreen([r.x,r.y,r.z])}"; ST="()=>SC.G.s.pieces.map(p=>[p.name,p.peg,p.turn,p.tip])"
async def rest(pg,ms=700): await pg.wait_for_timeout(40); await pg.evaluate('n=>SC.run(n,.04)',max(1,ms//40)); await pg.wait_for_timeout(20)
async def mouse(b):
    c,pg=await opened(b,1100,640,'low'); await pg.click('#startBtn'); await rest(pg,1900); s=await pg.evaluate(ST); leaf=[i for i,p in enumerate(s) if p[0]=='leaf'][0]; free=await pg.evaluate("()=>SC.G.s.rods.map((r,j)=>j).filter(j=>!SC.G.s.rods[j].fix)")
    a=await pg.evaluate(PT,leaf); r=await pg.evaluate(ROD,free[0]); await pg.mouse.move(*a); await pg.mouse.down(); await pg.mouse.move(a[0]-60,a[1]+40,steps=4); await pg.mouse.move(r[0]+5,r[1]+4,steps=8); await rest(pg,300); live=await pg.evaluate('SC.G.s.pieces[%d].peg'%leaf); await pg.mouse.up(); await rest(pg)
    ok('drag from the case, shadow follows before letting go',live==free[0],live); ok('one touch counted',await pg.evaluate('SC.G.touches')==1)
    t0=(await pg.evaluate(ST))[leaf][2]; a=await pg.evaluate(PT,leaf); await pg.mouse.click(*a); await rest(pg,400); t1=(await pg.evaluate(ST))[leaf][2]; ok('clicking the chosen piece turns it',t1==(t0+1)%8,(t0,t1)); await pg.mouse.move(*a); await pg.mouse.wheel(0,-120); await rest(pg,300); ok('wheel turns back',(await pg.evaluate(ST))[leaf][2]==t0)
    a=await pg.evaluate(PT,leaf); await pg.mouse.move(*a); await pg.mouse.down(); await pg.mouse.move(a[0]-190,a[1]-90,steps=6); await pg.mouse.up(); await rest(pg); ok('dropped in the air: goes back to its rod',(await pg.evaluate(ST))[leaf][1]==free[0])
    k=await pg.evaluate("()=>[SC.VW.rect.x+SC.VW.rect.w/2,SC.VW.rect.y+40]"); await pg.mouse.move(*a); await pg.mouse.down(); await pg.mouse.move(k[0],k[1],steps=8); await pg.mouse.up(); await rest(pg); ok('dropped on the case: back inside',(await pg.evaluate(ST))[leaf][1]==-1)
    await pg.keyboard.press('KeyZ'); await rest(pg,300); ok('undo',(await pg.evaluate(ST))[leaf][1]==free[0]); q=await pg.evaluate("i=>{const r=SC.G.s.rods[SC.G.s.pieces[i].peg];return[SC.CAM.cx+SC.CAM.k*r.X,SC.CAM.y0-SC.CAM.k*(r.Y+.4)]}",leaf); await pg.evaluate('SC.G.sel=-1'); await pg.mouse.click(*q); await rest(pg,300); ok('clicking the shadow chooses its piece',await pg.evaluate('SC.G.sel')==leaf,await pg.evaluate('SC.G.sel'))
    fx=[i for i,p in enumerate(s) if p[0]=='pear'][0]; a=await pg.evaluate(PT,fx); await pg.mouse.click(a[0],a[1]+8); await rest(pg,300); ok('fixed piece says so',await pg.evaluate("document.getElementById('toast').classList.contains('on')")); await c.close()
    c,pg=await opened(b,1100,640,'low'); await pg.evaluate("SC.go('pic',18,null,true)"); await rest(pg); a=await pg.evaluate("()=>SC.toScreen([SC.OPT.lampX(SC.VW.lamp),-1.6,8])"); l0=await pg.evaluate('SC.G.s.lamp'); d=-1 if l0>0 else 1; e=await pg.evaluate("n=>SC.toScreen([SC.OPT.lampX(n),-1.6,8])",l0+d); await pg.mouse.move(*a); await pg.mouse.down(); await pg.mouse.move((a[0]+e[0])/2,a[1],steps=4); await pg.mouse.move(e[0],e[1],steps=4); await pg.mouse.up(); await rest(pg,300); ok('lamp drags along its rail',await pg.evaluate('SC.G.s.lamp')==l0+d,(l0,await pg.evaluate('SC.G.s.lamp')))
    i=await pg.evaluate("()=>SC.G.s.order[0]"); a=await pg.evaluate(PT,i); t=(await pg.evaluate(ST))[i][3]; await pg.mouse.click(*a,button='right'); await rest(pg,300); ok('right button tips',(await pg.evaluate(ST))[i][3]==(t+1)%4); await c.close()
async def keys(b):
    c,pg=await opened(b,1100,640,'low'); await pg.keyboard.press('Enter'); await rest(pg,1900); ok('Enter starts',await pg.evaluate('SC.G.scr')=='play'); n=0
    for _ in range(2):
        await pg.keyboard.press('ArrowDown'); i=await pg.evaluate('SC.G.sel'); g=0
        while await pg.evaluate('i=>{const p=SC.G.s.pieces[i];return p.turn%4}',i) and g<8: await pg.keyboard.press('KeyE'); g+=1
        await pg.keyboard.press('ArrowRight'); await rest(pg,200)
    await rest(pg,2600); ok('first picture found with keys alone',await pg.evaluate('SC.G.done')); ok('saved',await pg.evaluate("JSON.parse(localStorage.getItem('sc-book')).pic[0].s")in(1,3,5,7)); await rest(pg,1500); await pg.keyboard.press('Enter'); await rest(pg,2000); ok('Enter goes to the next picture',await pg.evaluate('SC.G.idx')==1); await pg.keyboard.press('Escape'); await rest(pg,300); ok('Escape opens the cabinet',await pg.evaluate("document.getElementById('menu').classList.contains('on')")); await pg.keyboard.press('Escape'); await rest(pg,200); ok('and closes it',await pg.evaluate('SC.G.scr')=='play'); await c.close()
async def touch(b):
    c,pg=await opened(b,390,844,'low',True); cdp=await c.new_cdp_session(pg); await pg.tap('#startBtn'); await rest(pg,2000); s=await pg.evaluate(ST); leaves=[i for i,p in enumerate(s) if p[0]=='leaf']; free=await pg.evaluate("()=>SC.G.s.rods.map((r,j)=>j).filter(j=>!SC.G.s.rods[j].fix)")
    async def ev(t,x=None,y=None,i=1): await cdp.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[] if x is None else [{'x':x,'y':y,'id':i}]})
    for leaf,rod in zip(leaves,free):
        a=await pg.evaluate(PT,leaf); r=await pg.evaluate(ROD,rod); await ev('touchStart',*a)
        for k in range(1,9): await ev('touchMove',a[0]+(r[0]-a[0])*k/8,a[1]+(r[1]+34-a[1])*k/8); await pg.wait_for_timeout(30)
        await rest(pg,200); await ev('touchEnd'); await rest(pg)
    now=await pg.evaluate(ST); ok('both leaves dragged with a finger',all(now[i][1]>=0 for i in leaves),now)
    for leaf in leaves:
        g=0; await pg.evaluate("i=>{SC.G.sel=i;SC.HUD.sync()}",leaf)
        while await pg.evaluate('i=>!SC.G.done&&SC.G.s.pieces[i].turn%4',leaf) and g<8: await pg.tap('#bR'); g+=1; await rest(pg,150)
    ok('turned with the round button until it woke',await pg.evaluate('SC.G.done')); await rest(pg,3500); await pg.tap('#tbtn .main'); await rest(pg,2000); ok('next picture',await pg.evaluate('SC.G.idx')==1); await c.close()
async def saves(b):
    for k,v in [('book','[1,2]'),('book','{"pic":{"0":{"s":"x"},"99":{"s":7},"3":null,"2":{"s":7,"b":"q"}},"ink":"zz","day":5,"seen":[]}'),('book','null'),('book','garbage{'),('bench','"SCxx"'),('bench','{"a":1}'),('at','{"l":"pic","i":9999}'),('at','{"l":"code","c":{}}'),('quality','"abc"'),('quality','17')]:
        c,pg=await opened(b,700,420,'low',init="try{localStorage.setItem('sc-%s',%r)}catch(e){}"%(k,v)); await pg.evaluate("SC.go('pic',0,null,true)"); await rest(pg,200); r=await pg.evaluate("[SC.G.scr,Object.keys(SC.BOOK.pic).length]"); ok('starts with '+k+'='+v[:40],r[0]=='play',r); await c.close()
async def bench(b):
    c,pg=await opened(b,1100,640,'low'); await pg.click('#makeBtn'); await rest(pg,1900); await pg.click('#strip button:nth-child(18)'); await rest(pg,400); await pg.click('#strip button:nth-child(4)'); await rest(pg,700); ok('two pieces on the bench',await pg.evaluate('SC.G.s.pieces.length')==2); q=await pg.evaluate("()=>{const r=SC.G.s.rods[1];return[SC.CAM.cx+SC.CAM.k*r.X,SC.CAM.y0-SC.CAM.k*r.Y,r.X]}"); await pg.mouse.move(q[0],q[1]); await pg.mouse.down(); await pg.mouse.move(q[0]+80,q[1]-30,steps=6); await pg.mouse.up(); await rest(pg,300); x=await pg.evaluate("SC.G.s.rods[1].X"); ok('dragging the shadow moves the piece',x>q[2]+.5,(q[2],x))
    await pg.click('#kL'); await pg.click('#kT'); await pg.click('#kG'); await pg.click('#kN'); await rest(pg,300); before=await pg.evaluate('SC.BENCH.list()'); await pg.click('#kC'); await rest(pg,300); code=await pg.input_value('#menu textarea'); ok('a code',code.startswith('SC') and len(code)==13,code); await pg.click('[data-b=try]'); await rest(pg,2000); r=await pg.evaluate('[SC.G.list,SC.G.def.p,SC.G.s.pieces.length]'); ok('the code opens as a puzzle',r[0]=='code' and [p[0] for p in r[1]]==[p[0] for p in before],r); await pg.evaluate('()=>{let n=0;while(!SC.G.done&&n++<12)SC.hint()}'); ok('and can be finished',await pg.evaluate('SC.G.done'))
    await rest(pg,2500); await pg.evaluate("SC.HUD.menu(true)"); await pg.click('[data-b=code]'); await pg.fill('#menu textarea','SCnonsense'); await pg.click('[data-b=go]'); ok('a wrong code is refused kindly',len(await pg.inner_text('#menu .err'))>5); await pg.fill('#menu textarea',code); await pg.click('[data-b=go]'); await rest(pg,1900); ok('a pasted code opens',await pg.evaluate('SC.G.list')=='code'); await pg.evaluate("SC.HUD.story([0,1])"); await rest(pg,1800); ok('story plays',await pg.evaluate('SC.G.scr')=='show'); await pg.keyboard.press('Space'); await rest(pg,1800); ok('story moves on',await pg.evaluate('SC.G.idx')==1); await pg.keyboard.press('Space'); await rest(pg,1500); ok('story ends in the cabinet',await pg.evaluate('SC.G.scr')=='menu'); await c.close()
async def fuzz(b):
    c,pg=await opened(b,900,520,'low'); r=await pg.evaluate('''()=>{const S=SC;let s=11,rnd=()=>(s=(s*16807)%2147483647)/2147483647,n=0,wins=0,scr={};for(let r=0;r<90;r++){const k=rnd();if(k<.6)S.go('pic',rnd()*31|0,null,true);else if(k<.8)S.go('ink',2000+(rnd()*500|0),null,true);else if(k<.9){S.HUD.closeAll();S.BENCH.open();S.run(60)}else{S.HUD.title();S.run(3)}for(let q=0;q<45;q++){const x=rnd(),G=S.G,m=G.s?G.s.pieces.length:0,i=rnd()*m|0;scr[G.scr]=(scr[G.scr]||0)+1;if(G.scr==='make'){if(x<.3)S.BENCH.put(S.RULES.NAMES[rnd()*36|0]);else{G.sel=m?i:-1;if(x<.4)S.BENCH.turn(1);else if(x<.5)S.BENCH.tip();else if(x<.6)S.BENCH.glass();else if(x<.7)S.BENCH.row(rnd()<.5?1:-1);else if(x<.8&&m)S.BENCH.move(rnd()*20-10,rnd()*14-2);else if(x<.9)S.BENCH.drop()}}else{if(x<.35)S.place(i,(rnd()*(G.s.rods.length+1)|0)-1);else if(x<.55)S.turn(rnd()<.5?1:-1,i);else if(x<.7)S.tip(rnd()<.5?1:-1,i);else if(x<.76)S.lampTo((rnd()*5|0)-2);else if(x<.84)S.undo();else if(x<.88)S.hint();else if(x<.92)dispatchEvent(new KeyboardEvent('keydown',{code:['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyQ','KeyE','KeyR','KeyT','Comma','Period','KeyX'][rnd()*11|0]}));else if(x<.94){S.HUD.menu(true);S.run(1);S.HUD.menu(false)}}S.run(1+(rnd()*4|0));n++;if(G.done)wins++;const seen=G.s.pieces.filter(p=>p.peg>=0).map(p=>p.peg);if(new Set(seen).size!==seen.length)return'two pieces on one rod, round '+r;for(const v of S.VW.p)if(!isFinite(v.x+v.y+v.z+v.s))return'a piece got lost, round '+r}S.step(.02)}return{n,wins,scr}}'''); ok('4,000 random moves without a fault',isinstance(r,dict),r); print('    ',r); await c.close()
async def go():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=ARGS,**({'executable_path':os.environ['CHROME']} if os.environ.get('CHROME') else {'channel':'chrome'}))
        for f in [mouse,keys,touch,saves,bench,fuzz]:
            if len(sys.argv)>1 and f.__name__ not in sys.argv[1:]: continue
            try: await f(b)
            except Exception as e: ok(f.__name__+' stopped',False,str(e)[:500])
        await b.close(); print('problems',bad)
asyncio.run(go())
