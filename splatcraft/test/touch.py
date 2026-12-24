"""Real touch events on a phone-sized page: python3 test/touch.py"""
import sys, time; from sc import *
P = Page(844, 390, 'low', touch=True, dpr=2); p = P.p; C = P.cx.new_cdp_session(p); fails = []
def T(kind, pts): C.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, x, y in pts]})
def ok(c, t): print(('ok    ' if c else 'FAIL  ') + t); fails.append(t) if not c else None
def until(js, secs=6):
    t0 = time.time()
    while time.time() - t0 < secs:
        P.step(1)
        if P.g(js): return True
        time.sleep(.03)
    return False
def mid(sel): b = p.locator(sel).first.bounding_box(); return b['x'] + b['width'] / 2, b['y'] + b['height'] / 2
def tap(sel): x, y = mid(sel); T('touchStart', [(9, x, y)]); T('touchEnd', []); P.step(2)
P.ready(); P.ev('SC.UI.open("title")'); P.step(2); p.touchscreen.tap(*mid('text=New world')); P.step(2); ok(P.ev('SC.UI.scr') == 'new', 'tap opens New world'); p.touchscreen.tap(*mid('text=Begin')) if p.locator('text=Begin').first.is_visible() else None
p.locator('text=Begin').first.scroll_into_view_if_needed(); p.touchscreen.tap(*mid('text=Begin')); P.step(2); P.ready(80); P.step(30); ok(P.ev('SC.UI.scr') is None and P.ev('SC.TCH.on'), 'world started by touch'); P.g('G.spawnT=1e9;G.mobs=G.mobs.filter(m=>m.T.boss)')
pos = lambda: P.g('[G.P.x,G.P.z,G.P.yaw,G.P.pitch]')
a = pos(); T('touchStart', [(1, 120, 280)]); T('touchMove', [(1, 120, 225)]); P.step(30); b = pos(); d = ((a[0]-b[0])**2 + (a[1]-b[1])**2) ** .5; ok(d > 2.5, f'left thumb walks ({d:.1f} m)'); ok(P.g('IN.sprint'), 'pushed to the edge it runs')
T('touchStart', [(1, 120, 225), (2, 600, 200)]); T('touchMove', [(1, 120, 225), (2, 500, 170)]); P.step(4); c = pos(); ok(abs(c[2] - b[2]) > .2 and P.g('IN.mz') > .5, 'right thumb looks while the left one walks')
P.ev('''(()=>{const c=document.getElementById('c'),t=(i,x,y)=>new Touch({identifier:i,target:c,clientX:x,clientY:y});c.dispatchEvent(new TouchEvent('touchend',{touches:[t(1,120,225)],changedTouches:[t(2,500,170)],cancelable:true,bubbles:true}))})()'''); P.step(2); ok(P.ev('SC.TCH.look') is None and P.ev('SC.TCH.joy') is not None, 'lifting one thumb leaves the other')
# a lift the page never hears about: the finger is gone from the next event's list
P.ev('(()=>{SC.TCH.joy.id=777;SC.TCH.b.use=778;})()'); T('touchEnd', []); T('touchStart', [(5, 640, 180)]); P.step(2); ok(P.ev('SC.TCH.joy') is None and P.ev('SC.TCH.b.use') is None, 'a missed lift heals itself on the next touch'); T('touchEnd', []); P.step(2); a = pos(); P.step(20); b = pos(); ok(abs(a[0]-b[0]) + abs(a[1]-b[1]) < .3, 'and the player stands still')
x, y = mid('.tb[aria-label=use]'); P.g('G.P.slots[0]={k:"pick1",n:1};G.P.pitch=-1.2;HOOK.changed()'); s0 = P.g('G.stat.bites'); T('touchStart', [(3, x, y)]); P.step(60); ok(P.g('G.stat.bites') > s0, f"holding strike keeps digging ({P.g('G.stat.bites') - s0} bites in 2 s)"); T('touchEnd', []); P.step(2); ok(not P.g('IN.use'), 'letting go stops ' + P.ev('JSON.stringify([SC.TCH.b,SC.IN.use,SC.IN.held,SC.MS.l,SC.TCH.tap,SC.UI.scr])'))
x, y = mid('.tb[aria-label=jump]'); y0 = P.g('G.P.y'); T('touchStart', [(3, x, y)]); P.step(5); ok(P.g('G.P.vy') != 0 or P.g('G.P.y') > y0, 'jump button'); T('touchEnd', []); P.step(40)
tap('.tb[aria-label=bag]'); ok(P.ev('SC.UI.scr') == 'bag', 'bag button'); P.g('G.P.slots[8]={k:"wood",n:40};G.P.slots[9]={k:"stone",n:30};HOOK.changed()'); P.step(2); p.touchscreen.tap(*mid('[data-s="p:8"]')); P.step(1); p.touchscreen.tap(*mid('[data-s="p:3"]')); P.step(1); ok(P.g('G.P.slots[3]&&G.P.slots[3].k') == 'wood' and P.g('G.P.slots[8]') is None, 'tap an item, tap a slot: it moves')
x, y = mid('[data-s="p:9"]'); x2, y2 = mid('[data-s="p:4"]'); T('touchStart', [(4, x, y)]); T('touchMove', [(4, (x+x2)/2, (y+y2)/2)]); T('touchMove', [(4, x2, y2)]); T('touchEnd', []); P.step(2); ok(P.g('G.P.slots[4]&&G.P.slots[4].k') == 'stone', 'dragging works too'); P.g('UI.unhold()'); p.touchscreen.tap(*mid('.scr-bag .x')); ok(until('!UI.scr'), 'the cross closes it')
P.g('G.P.pitch=-.35'); tap('.tb[aria-label=build]'); ok(until('UI.scr==="build"'), 'hammer button'); p.touchscreen.tap(*mid('.pal:has-text("Timber floor")')); ok(until('!!G.build&&!!G.build.ghost'), 'a piece hangs in front of you'); n = P.g('G.pieces.size'); tap('.tb[aria-label=use]'); ok(P.g('G.pieces.size') == n + 1, 'the big button places it'); r = P.g('G.build.rot'); tap('.tb[aria-label=rotate]'); ok(P.g('G.build.rot') == r + 1, 'turn button'); k = P.g('G.build.key'); tap('.tb[aria-label=nextp]'); ok(P.g('G.build.key') != k, 'next piece'); P.shot('touch_build'); tap('.tb[aria-label=stop]'); ok(P.g('G.build') is None, 'stop button')
P.g('''(()=>{const P=G.P;P.x+=9;P.z+=4;P.y=floorBelow(P.x,60,P.z,124)+.1;P.vx=P.vz=0;const x=P.x+Math.sin(P.yaw)*1.8,z=P.z+Math.cos(P.yaw)*1.8;for(const c of WORLD.cols.values())for(let k=0;k<c.np;k++)if(hyp2(c.props[k*8]-P.x,c.props[k*8+2]-P.z)<4)propGone(c,k,9);G.mobs=G.mobs.filter(m=>m.T.boss);const c=addPiece('chest',x,floorBelow(x,P.y+2,z,9),z,0);G.P.pitch=-.65;})()'''); until('!!document.querySelector(".dob.on")'); ok(p.locator('.dob.on').count() == 1, 'the orange button shows what is in front: ' + p.locator('.dob').inner_text()); tap('.dob'); ok(until('UI.scr==="chest"'), 'and does it'); P.ev('SC.UI.close()'); P.step(6); T('touchStart', [(6, 600, 150)]); T('touchEnd', []); ok(until('UI.scr==="chest"'), 'a tap on the picture does it as well'); P.ev('SC.UI.close()')
print('PASS' if P.close() and not fails else 'FAILED ' + str(fails))
