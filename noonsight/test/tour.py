"""Staged moments on the real page. python test/tour.py <outdir> [phone|side|desk] [names...]"""
import sys, pathlib
from playwright.sync_api import sync_playwright
out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True); kind = sys.argv[2] if len(sys.argv) > 2 else 'phone'; want = sys.argv[3:]
here = pathlib.Path(__file__).resolve().parent.parent
VP = dict(phone=(390, 760, True), side=(844, 390, True), desk=(1280, 720, False))[kind]
AT = "NS.hideCard();NS.closeSextant();NS.closeChart();const v=NS.v,C=NSCore;v.events=[];v.pos={lat:%s,lon:%s};v.est.lat=v.pos.lat;v.est.lon=v.pos.lon;v.t=%s;C.sense(v);v.flags.alt=C.sunAlt(v);v.flags.lha=C.sunLha(v);"
S = {
 'land-day': "NS.begin('wine',{seed:5});" + AT % (32.62, -16.25, 72.5) + "v.wx.cloud=.4;v.course=v.head=v.vhead=258;v.nearD=9;NS.lookAt(270);",
 'land-near': "NS.begin('wine',{seed:5});" + AT % (32.52, -16.68, 97) + "v.wx.cloud=.4;v.course=v.head=v.vhead=290;v.nearD=9;NS.lookAt(305);",
 'helena': "NS.begin('speck',{seed:5});" + AT % (-15.9, -5.52, 100) + "for(let i=0;i<200&&C.sunAlt(v)<30;i++)C.step(v,.05);v.pos={lat:-15.9,lon:-5.52};v.events=[];v.wx.cloud=.35;v.course=v.head=v.vhead=230;NS.view='deck';NS.look.yaw=.35;NS.look.pitch=.04;",
 'land-dusk': "NS.begin('wine',{seed:5});" + AT % (32.55, -16.45, 81.4) + "v.course=v.head=v.vhead=262;v.nearD=9;NS.lookAt(285);",
 'land-card': "NS.begin('wine',{seed:5});" + AT % (32.60, -16.05, 73) + "v.course=v.head=v.vhead=262;v.est.lon-=.3;C.step(v,.5);NS.events();",
 'dusk-card': "NS.begin('cod',{seed:5});" + AT % (41.2, -58, 81) + "NS.save.call.dusk=true;for(let i=0;i<60&&!NS.card;i++){v.wx.cloud=.2;C.step(v,.1);v.wx.cloud=.2;NS.events()}",
 'dusk-deck': "NS.begin('cod',{seed:5});" + AT % (41.2, -58, 81) + "for(let i=0;i<90&&C.sunAlt(v)>-6;i++)C.step(v,.05);v.events=[];v.wx.cloud=.3;v.wx.fog=0;v.course=v.head=v.vhead=80;NS.look.yaw=-.5;NS.look.pitch=.15;",
 'star-scope': "NS.begin('cod',{seed:5});" + AT % (41.2, -58, 81) + "for(let i=0;i<90&&C.sunAlt(v)>-6;i++)C.step(v,.05);v.events=[];v.wx.cloud=.2;v.wx.fog=0;NS.openSextant('Polaris');for(let i=0;i<20;i++)NS.tick(.1);Sextant.turn(Sextant.truth().read-Sextant.o.S);",
 'night': "NS.begin('silver',{seed:5});" + AT % (13.4, -140, 400) + "for(let i=0;i<200&&C.sunAlt(v)>-25;i++)C.step(v,.1);v.events=[];v.wx.cloud=.12;NS.look.yaw=1.2;NS.look.pitch=.35;",
 'sail-ho': "NS.begin('cod',{seed:5});" + AT % (41.5, -40, 100) + "for(let i=0;i<200&&C.sunAlt(v)<35;i++)C.step(v,.1);v.events=[];v.wx.fog=0;v.wx.cloud=.4;NS.ON.sail({lon:-40.2});for(let i=0;i<3;i++)NS.tick(.1);",
 'storm': "NS.begin('manila',{seed:5});" + AT % (38, 170, 600) + "for(let i=0;i<200&&C.sunAlt(v)<25;i++)C.step(v,.1);v.events=[];v.w.spd=44;v.wx.cloud=.96;v.wx.rain=.6;v.sail=1;NS.setSail(1);NS.look.yaw=.9;Scene.seaState(44,v.w.from+180,1,true);",
 'fog': "NS.begin('cod',{seed:5});" + AT % (44.5, -51, 200) + "for(let i=0;i<200&&C.sunAlt(v)<25;i++)C.step(v,.1);v.events=[];v.wx.fog=.9;v.wx.cloud=.5;",
 'outside': "NS.begin('speck',{seed:5});" + AT % (-20, 5, 100) + "for(let i=0;i<200&&C.sunAlt(v)<30;i++)C.step(v,.1);v.events=[];v.wx.cloud=.45;v.course=v.head=v.vhead=300;NS.view='orbit';NS.orb.yaw=2.3;",
 'tropic-chart': "NS.begin('spice',{seed:5});" + AT % (-38.4, 60, 500) + "v.est.xx=900;v.est.yy=60;v.est.xy=80;C.starList(v);v.lines.push({lat:-38.3,lon:60,az:20,t:499,name:'Canopus',kind:'line'},{lat:-38.4,lon:60.1,az:280,t:499,name:'Sirius',kind:'line'});NS.openChart();Chart.centre(v.est,46);",
 'menu': "NS.begin('wine',{seed:5});NS.hideCard();NS.menu();", 'how': "NS.how();", 'gear': "NS.save.money=500;NS.gearPage();", 'settings': "NS.settings();", 'charter': "NS.charter();",
}
errs = []
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    cx = b.new_context(viewport=dict(width=VP[0], height=VP[1]), device_scale_factor=1.5 if VP[2] else 1, has_touch=VP[2], is_mobile=VP[2]); pg = cx.new_page()
    pg.on('console', lambda m: (errs.append(m.text[:300]) if m.type == 'error' else None)); pg.on('pageerror', lambda e: errs.append('PAGE ' + str(e)[:900]))
    pg.add_init_script("localStorage.setItem('noonsight',JSON.stringify({q:'max',seen:{line:1}}))")
    pg.goto((here / 'noonsight.html').as_uri() + '?test'); pg.wait_for_function('window.NS&&NS.booted', timeout=90000); pg.evaluate('NS.freeze(true)')
    for n, js in S.items():
        if want and n not in want: continue
        try:
            pg.evaluate('()=>{' + js + '}'); pg.evaluate("()=>{for(let i=0;i<4;i++)NS.tick(.03);Scene.st.shade=Scene.st.shadeT;NS.tick(.03);NS.tick(.03)}"); pg.wait_for_timeout(250); pg.screenshot(path=str(out / f'{kind}-{n}.png')); print(n, pg.evaluate("NS.v?[NS.v.pos.lat.toFixed(2),NS.v.pos.lon.toFixed(2),'alt',NSCore.sunAlt(NS.v).toFixed(1),'exp',Scene.L.exp.toFixed(2),'card',NS.card].join(' '):''"), flush=True)
        except Exception as e: print(n, 'FAIL', str(e)[:500])
    print('ERRORS', errs); b.close()
