"""Plays Downhill through the real buttons. Needs: pip install playwright, Google Chrome (or set CHROME), and Node.
Run: python test/play.py"""
import json, os, re, subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
HERE = Path(__file__).resolve().parent
PAGE = HERE.parent / 'downhill.html'
JS = """const fs=require('fs'),h=fs.readFileSync(process.argv[1],'utf8'),grab=id=>{const t='<script id="'+id+'">',a=h.indexOf(t)+t.length,m=[0,h.slice(a,h.indexOf('</'+'script>',a))],o={exports:{}};new Function('module',m[1])(o);return o.exports};
const C=grab('dh-core'),L=grab('dh-levels'),sol={};L.forEach((l,i)=>{sol[i]=C.solve(C.parse(l.map),l.tools,l.drops,400000).line});console.log(JSON.stringify({L,sol}))"""
DATA = json.loads(subprocess.run(['node', '-e', JS, str(PAGE)], capture_output=True, text=True, check=True).stdout)
LV, SOL = DATA['L'], json.dumps({'sol': DATA['sol']})


def run(fn, vw=1280, vh=800, touch=False, dpr=1):
    with sync_playwright() as p:
        exe = os.environ.get('CHROME')
        b = p.chromium.launch(executable_path=exe, args=['--mute-audio']) if exe else p.chromium.launch(channel='chrome', args=['--mute-audio'])
        c = b.new_context(viewport={'width': vw, 'height': vh}, device_scale_factor=dpr, has_touch=touch, is_mobile=touch)
        pg = c.new_page()
        errs = []
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        pg.on('pageerror', lambda e: errs.append('PAGE ' + str(e)))
        pg.goto(PAGE.as_uri())
        pg.wait_for_timeout(500)
        fn(pg)
        b.close()
        assert not errs, errs
        print(f'{vw}x{vh} ok')


def idle(p):
    for _ in range(200):
        if not p.evaluate("DH.s.busy"): return
        p.wait_for_timeout(40)
    raise Exception('still busy')


def desk(p):
    sol=json.loads(SOL)['sol']
    p.click('#hPlay')
    for i in range(12):
        assert p.evaluate("DH.s.lv")==i,(i,p.evaluate("DH.s.lv"))
        for a in sol[str(i)]:
            if a:   # click the tool, then the spot on the mountain itself
                q=p.evaluate(f"(()=>{{const c=DH.spotCell({a['at']}),v=DH.s.V;return[v.ox+(c.x+.5)*v.cs,v.oy+(c.y+.5)*v.cs]}})()")
                p.click(f".tool[data-t={a['t']}]");p.mouse.click(*q)
                g=p.evaluate("[DH.s.tool,DH.s.spot]");assert g==[a['t'],a['at']],(i,a,g)
            p.click('#go');p.mouse.click(640,500);idle(p)
        s=p.evaluate("DH.s");assert s['won'] and s['best'][str(i)]==LV[i]['par'],(i,s)
        p.wait_for_selector('#win:not([hidden])');t=p.inner_text('#wNext')
        p.click('#wNext')
    assert t=='Watch your river',t
    p.evaluate("DH.skip(30)");p.wait_for_selector('#film:not([hidden])');print(p.inner_text('#film'))
    p.click('#fBack');p.reload();p.wait_for_timeout(300);print('after reload gold:',p.locator('#grid .gold').count())
    # keyboard, undo, running out, hint when stuck
    p.click('#grid li:nth-child(5) button');before=p.evaluate("DH.s.left")
    for _ in range(4): p.keyboard.press(' ');p.wait_for_timeout(60);p.keyboard.press(' ');idle(p)
    print('out:',p.evaluate("DH.s.say"),p.inner_text('#go'),p.is_disabled('#go'))
    p.keyboard.press('z');p.keyboard.press('h');print('stuck hint:',p.evaluate("DH.s.say"))
    for _ in range(3): p.keyboard.press('z')
    assert p.evaluate("DH.s.left")==before
    p.keyboard.press('2');a=p.evaluate("DH.s.spot");p.keyboard.press('ArrowLeft');b=p.evaluate("DH.s.spot");assert b<a
    p.keyboard.press('m');assert p.evaluate("document.getElementById('bSnd').getAttribute('aria-pressed')")=='false';p.keyboard.press('Escape');assert p.evaluate("DH.s.mode")=='home'
run(desk)
def phone(p):
    p.tap('#grid li:nth-child(2) button');p.wait_for_timeout(200);v=p.evaluate("DH.s.V");X=lambda x:v['ox']+(x+.5)*v['cs'];Y=lambda y:v['oy']+(y+.5)*v['cs']
    c=p.context.new_cdp_session(p)
    def t(k,x=None,y=None): c.send('Input.dispatchTouchEvent',{'type':k,'touchPoints':[] if x is None else [{'x':x,'y':y}]})
    t('touchStart',X(2),Y(2));p.wait_for_timeout(50);first=p.evaluate("[DH.s.tool,DH.s.spot]")
    for x,y in((3,2),(4,3),(5,4),(6,4)): t('touchMove',X(x),Y(y));p.wait_for_timeout(30)
    t('touchEnd');print('drag',first,p.evaluate("[DH.s.tool,DH.s.spot,DH.s.end]"));assert p.evaluate("DH.s.end")=='crack'
    p.tap('#go');idle(p);p.tap('#go');idle(p);assert p.evaluate("DH.s.won")
    sc=p.evaluate("[document.documentElement.scrollWidth,innerWidth]");assert sc[0]<=sc[1],sc
    for i in range(12):
        p.evaluate(f"DH.open({i})");p.wait_for_timeout(80)
        o=p.evaluate("""[...document.querySelectorAll('button')].filter(b=>b.offsetParent).filter(b=>{const r=b.getBoundingClientRect();return r.width<43||r.height<43||r.left<0||r.right>innerWidth+1||r.bottom>innerHeight+1||b.scrollWidth>b.clientWidth+1}).map(b=>b.id+b.textContent)""")
        if o: print('button trouble',i,o)
for w,h in((390,844),(360,640),(844,390),(667,375)): run(phone,w,h,True,2)
