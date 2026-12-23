"""Real events on the real clock: keyboard, both mouse buttons, two-thumb touch, lost lift-off, pause, end cards, saves.
   python pigeon/test/input.py      (70 checks, about four minutes with software rendering)"""
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[2]
ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required']
url = lambda g, q: (ROOT / g / f'{g}.html').as_uri() + q
ok=lambda n,c,x='':print(('PASS ' if c else 'FAIL ')+n,x)
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS)
    for g in ('pigeon','peregrine'):
        errs=[]
        def page(**k):
            c=b.new_context(**k); pg=c.new_page(); pg.on('console',lambda m:errs.append(m.text) if m.type=='error' or ('GL Driver' not in m.text and m.type=='warning') else None); pg.on('pageerror',lambda m:errs.append(str(m)))
            pg.goto(url(g,'?q=low')); pg.wait_for_function('window.READY'); pg.wait_for_timeout(700); return c,pg
        S=lambda pg,e:pg.evaluate('()=>'+e)
        # desktop, real clock
        c,pg=page(viewport={'width':640,'height':360})
        pg.click('#playB'); pg.wait_for_timeout(300); ok(g+' play button',S(pg,"BIRD.S.state")=='play')
        v0=S(pg,'BIRD.S.vy'); pg.keyboard.down('Space'); pg.wait_for_timeout(60); ok(g+' space flaps',S(pg,'BIRD.S.vy')>2 and S(pg,'BIRD.S.held')); pg.keyboard.up('Space'); pg.wait_for_timeout(40); ok(g+' space release',not S(pg,'BIRD.S.held'))
        pg.keyboard.down('ArrowDown'); pg.wait_for_timeout(120); ok(g+' down = special',S(pg,'BIRD.S.drops')==1 if g=='pigeon' else S(pg,'BIRD.S.dive')); pg.keyboard.up('ArrowDown'); pg.wait_for_timeout(60); ok(g+' special release',not S(pg,'BIRD.S.alt') and not S(pg,'BIRD.S.dive'))
        pg.wait_for_timeout(350); d=S(pg,'BIRD.S.drops'); pg.mouse.move(320,150); pg.mouse.down(button='right'); pg.wait_for_timeout(100); ok(g+' right mouse',S(pg,'BIRD.S.drops')==d+1 if g=='pigeon' else S(pg,'BIRD.S.dive')); pg.mouse.up(button='right'); pg.wait_for_timeout(60); ok(g+' right mouse release',not S(pg,'BIRD.S.alt'))
        pg.mouse.down(); pg.wait_for_timeout(60); ok(g+' left mouse flaps',S(pg,'BIRD.S.held')); pg.mouse.down(button='right'); pg.wait_for_timeout(60); ok(g+' both buttons',S(pg,'BIRD.S.alt')); pg.mouse.up(); pg.wait_for_timeout(50); ok(g+' left up first',not S(pg,'BIRD.S.held') and S(pg,'BIRD.S.alt')); pg.mouse.up(button='right'); pg.wait_for_timeout(60); ok(g+' both released',not S(pg,'BIRD.S.alt') and not S(pg,'BIRD.S.held'))
        if g=='pigeon':
            pg.evaluate('()=>{BIRD.S.py=2.6;BIRD.S.inv=9}'); pg.keyboard.down('Space'); pg.wait_for_timeout(700); y=S(pg,'BIRD.S.py'); pg.keyboard.up('Space'); ok(g+' holding climbs',y>3.0,round(y,2)); pg.wait_for_timeout(900); y2=S(pg,'BIRD.S.py'); ok(g+' letting go drifts down',y2<y+.35,round(y2,2))
        else: # one button is enough: a tap flaps, holding it dives, letting go pulls up. Do not lose this again
            hold=lambda:pg.evaluate('()=>{BIRD.S.py=5.8;BIRD.S.vy=0;BIRD.S.inv=9}')
            hold(); pg.keyboard.down('Space'); pg.wait_for_timeout(60); d0=S(pg,'BIRD.S.dive'); pg.keyboard.up('Space'); ok(g+' a tap of Space does not dive',not d0)
            pg.wait_for_timeout(300); hold(); pg.keyboard.down('Space'); pg.wait_for_timeout(330); d1=S(pg,'BIRD.S.dive'); pg.keyboard.up('Space'); pg.wait_for_timeout(50); ok(g+' holding Space dives, letting go pulls up',d1 and not S(pg,'BIRD.S.dive') and not S(pg,'BIRD.S.held'))
            pg.wait_for_timeout(400); hold(); pg.mouse.move(320,150); pg.mouse.down(); pg.wait_for_timeout(330); d2=S(pg,'BIRD.S.dive'); pg.mouse.up(); pg.wait_for_timeout(50); ok(g+' holding the left mouse button dives',d2 and not S(pg,'BIRD.S.dive')); pg.wait_for_timeout(300)
        pg.keyboard.press('KeyP'); pg.wait_for_timeout(150); t=S(pg,'BIRD.S.t'); pg.wait_for_timeout(300); ok(g+' pause holds the clock',S(pg,'BIRD.S.t')==t and pg.is_visible('#pbox')); pg.click('#resB'); pg.wait_for_timeout(200); ok(g+' resume',S(pg,'BIRD.S.t')>t)
        pg.click('#pauseB'); pg.wait_for_timeout(100); pg.click('#pOpts >> text=Speed'); pg.wait_for_timeout(60); ok(g+' speed button',S(pg,'BIRD.SAVE.pace')=='lively' and S(pg,'PACE')>.9); pg.click('#pOpts >> text=Graphics'); pg.wait_for_timeout(200); ok(g+' graphics button',S(pg,'BIRD.SAVE.quality')=='low'); pg.click('#quitB'); pg.wait_for_timeout(200); ok(g+' back to menu',S(pg,'BIRD.S.state')=='menu' and pg.is_visible('#menu'))
        pg.click('#playB'); pg.wait_for_timeout(100); pg.evaluate("()=>{BIRD.S.hp=1;BIRD.S.inv=0;hurt('ground')}"); pg.wait_for_timeout(2600); ok(g+' lose card',pg.is_visible('#paper'),pg.inner_text('#paper h2')); pg.click('#eGo'); pg.wait_for_timeout(200); ok(g+' try again',S(pg,'BIRD.S.state')=='play' and S(pg,'BIRD.S.level')==1)
        pg.evaluate("()=>{BIRD.S.score=99999;BIRD.S.saved=[1,1,1,1,1];win()}"); pg.wait_for_timeout(4500); ok(g+' win card',pg.is_visible('#paper'),pg.inner_text('#paper h2')); pg.click('#eGo'); pg.wait_for_timeout(200); ok(g+' next episode',S(pg,'BIRD.S.level')==2)
        r=pg.evaluate("()=>{const n=['flap','start','dive','lock','screech','coo','bawk','thump','drop','dropXL','empty','splat','plink','splash','combo','comboBreak','rank','warn','bonk','plop','crash','trombone','win','gulp','heal','chomp','burp','rumble','umb','squeak','whoosh','cloth','rocket','sputter','rimshot','drumroll','tada','ui'];const src=sfx.toString();return n.filter(x=>!src.includes(\"'\"+x+\"'\")).join()+'|'+AC.state}"); ok(g+' sound engine',r.startswith('|running'),r)
        pg.reload(); pg.wait_for_function('window.READY'); pg.wait_for_timeout(300); ok(g+' progress kept',S(pg,'BIRD.UI.sel')==2,pg.inner_text('#epName')); pg.keyboard.press('ArrowLeft'); pg.wait_for_timeout(100); ok(g+' episode picker',S(pg,'BIRD.UI.sel')==1,pg.inner_text('#epStars')); c.close()
        # phone, two thumbs
        c,pg=page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True); cd=c.new_cdp_session(pg); T=lambda t,pts:cd.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[{'x':x,'y':y,'id':i} for x,y,i in pts]})
        pg.tap('#playB'); pg.wait_for_timeout(300); T('touchStart',[(80,700,1)]); pg.wait_for_timeout(60); ok(g+' left thumb flaps',S(pg,'BIRD.S.held')); pg.evaluate('()=>{BIRD.S.py=6}'); T('touchStart',[(80,700,1),(320,700,2)]); pg.wait_for_timeout(80); ok(g+' right thumb special',S(pg,'BIRD.S.alt') and S(pg,'BIRD.S.held') or g=='peregrine' and S(pg,'BIRD.S.dive')); T('touchEnd',[(80,700,1)]); pg.wait_for_timeout(50); ok(g+' left lifts alone',not S(pg,'BIRD.S.held') and S(pg,'BIRD.S.alt')); T('touchEnd',[]); pg.wait_for_timeout(50); ok(g+' all lifted',not S(pg,'BIRD.S.alt'))
        if g=='peregrine': pg.wait_for_timeout(400); pg.evaluate('()=>{BIRD.S.py=5.8;BIRD.S.vy=0;BIRD.S.inv=9}'); T('touchStart',[(80,700,3)]); pg.wait_for_timeout(330); d3=S(pg,'BIRD.S.dive'); T('touchEnd',[]); pg.wait_for_timeout(50); ok(g+' holding the left thumb dives',d3 and not S(pg,'BIRD.S.dive'))
        T('touchStart',[(320,700,5)]); pg.wait_for_timeout(40); pg.evaluate("()=>window.dispatchEvent(new Event('blur'))"); pg.wait_for_timeout(40); ok(g+' app switch frees the controls',not S(pg,'BIRD.S.alt')); T('touchEnd',[]); T('touchStart',[(300,600,6)]); pg.wait_for_timeout(50); ok(g+' control works again',S(pg,'BIRD.S.alt')); T('touchEnd',[])
        pg.tap('#pauseB'); pg.wait_for_timeout(150); ok(g+' phone pause',pg.is_visible('#pbox')); pg.tap('#quitB'); pg.wait_for_timeout(150); ok(g+' phone menu',pg.is_visible('#playB')); c.close()
        ok(g+' no errors',not errs,errs[:4])
    b.close()
