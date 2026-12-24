"""Broken saves, quality changes, gamepad, sound and a long random play, on the real page. hands.py"""
import asyncio, os, sys, tempfile, pathlib
src=(pathlib.Path(__file__).parent/'flow.py').read_text(encoding='utf-8').replace("asyncio.run(main())",""); exec(compile(src,'flow','exec'))
bad=0
def ok(name,c,more=''):
    global bad
    if not c: bad+=1
    print(('ok   ' if c else 'FAIL ')+name,more if not c else '')
async def fresh(b,init,w=700,h=420,q=''):
    c=await b.new_context(viewport={'width':w,'height':h}); pg=await c.new_page(); watch(pg)
    if init: await pg.add_init_script(init)
    await pg.goto(URL+'?test'+q); await pg.wait_for_function('window.GS&&GS.ready()',timeout=60000); return c,pg
async def go():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=ARGS,**({'executable_path':os.environ['CHROME']} if os.environ.get('CHROME') else {'channel':'chrome'}))
        for k,v in [('prog','[1,2]'),('prog','null'),('prog','garbage{'),('prog','{"camp":{"0":{"s":"x","b":null},"99":{"s":7},"3":null},"over":5,"day":7}'),('at','{"l":"camp","i":9999}'),('at','"x"'),('quality','"abc"'),('quality','17'),('snd','{}'),('resets','"zz"')]:
            c,pg=await fresh(b,"try{localStorage.setItem('gs-%s',%r)}catch(e){}"%(k,v),q='&q=low'); r=await pg.evaluate("()=>{GS.manual=true;GS.go('camp',0,true);GS.HUD.menu(true);GS.HUD.menu(false);return GS.solve().done}"); ok('starts with '+k+'='+v[:44],r); await c.close()
        c,pg=await fresh(b,None,900,520,'&q=low'); await pg.evaluate("GS.manual=true"); await pg.click('#startBtn'); await pg.keyboard.press('KeyN')
        r=await pg.evaluate('''()=>{const S=GS,run=()=>{let n=0;while((S.G.anim||S.G.rew)&&n++<200)S.tick(.05)};let s=5,rnd=()=>(s=(s*16807)%2147483647)/2147483647,acts=0,wins=0,caught=0;for(let r=0;r<70;r++){const cp=rnd()<.6;S.go(cp?'camp':'over',rnd()*(cp?36:174)|0,true);for(let k=0;k<60;k++){const x=rnd();if(S.G.done){wins++;break}if(S.G.caught){caught++;S.undo();run();continue}if(x<.72)S.act('UDLR'[rnd()*4|0]);else if(x<.8)S.act('W');else if(x<.88)S.undo();else if(x<.94){const j=rnd()*3|0;S.rewind(j<S.G.R.k&&(S.G.tapes[j]||j===S.G.cur)?j:undefined)}else if(x<.97)S.HUD.menu(rnd()<.5);else{S.HUD.menu(false);document.getElementById('bHint').click()}run();S.tick(.05);acts++;const G=S.G;if(!G.S||!isFinite(G.S.t)||G.act.length>200)return'broken in room '+r}S.HUD.menu(false);S.HUD.card(null);S.step(.02)}return{acts,wins,caught}}'''); ok('4,000 random moves without a fault',isinstance(r,dict),r); print('    ',r)
        # a pretend gamepad: press right, then A for waiting, then X for rewind
        r=await pg.evaluate('''async()=>{const P={connected:true,axes:[0,0],buttons:Array.from({length:17},()=>({pressed:false}))};navigator.getGamepads=()=>[P];GS.go('camp',0,true);GS.HUD.memo(false);const press=i=>{P.buttons[i].pressed=true;GS.step(.02);P.buttons[i].pressed=false;for(let k=0;k<14;k++)GS.step(.05)};const t0=GS.G.S.t;press(12);const t1=GS.G.S.t;press(0);const t2=GS.G.S.t;press(1);const t3=GS.G.S.t;press(2);const cur=GS.G.cur;press(9);const m=document.getElementById('menu').classList.contains('on');press(1);return[t0,t1,t2,t3,cur,m,document.getElementById('menu').classList.contains('on')]}'''); ok('gamepad: walk, wait, undo, rewind, menu',r==[0,1,2,1,1,True,False],r); await c.close()
        # the quality buttons reload the page and come back to the same room
        c,pg=await fresh(b,None,900,520); q0=await pg.evaluate("document.querySelector('#menu')?1:0"); await pg.click('#startBtn'); await pg.wait_for_timeout(400); await pg.evaluate("GS.go('camp',2,true)")
        for name,i in [('LOW',0),('MAX',3)]:
            await pg.evaluate("GS.HUD.menu(true)"); await pg.click(f'[data-q="{i}"]'); await pg.wait_for_timeout(600); await pg.wait_for_function('window.GS&&GS.ready()',timeout=60000); ok('quality '+name+' sticks and the room stays',await pg.evaluate("[localStorage.getItem('gs-quality'),GS.G.scr,GS.G.idx].join()")==f'{i},play,2',await pg.evaluate("[localStorage.getItem('gs-quality'),GS.G.scr,GS.G.idx].join()"))
        await c.close(); await b.close(); print('problems',bad)
asyncio.run(go())
