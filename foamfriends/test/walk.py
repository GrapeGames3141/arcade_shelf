"""Plays the game the way a person does, by tapping the real buttons, and checks what should happen.
   python test/walk.py [phone|desk|side|small|tablet|pane]"""
import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from ff import *
def ok(c, m): print(('ok    ' if c else 'FAIL  ') + m)
async def main(size):
    async with Game(size) as g:
        p = g.p
        async def tap(sel):
            """A real tap in the middle of the button, after checking that nothing covers it (the Serve button pulses, so Playwright's own tap would wait forever)."""
            q = await p.evaluate("""async s=>{const k=document.querySelector('.card');if(k)await Promise.all(k.getAnimations().map(a=>a.finished.catch(()=>0)));const e=document.querySelector(s);if(!e)return null;e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,h=document.elementFromPoint(x,y);return[x,y,!!h&&(h===e||e.contains(h))]}""", sel)
            assert q and q[2], ('covered or missing', sel, q, await p.evaluate('q=>{const e=document.elementFromPoint(q[0],q[1]);return e&&e.outerHTML.slice(0,160)}', q), await g.shot('stuck')); await (p.touchscreen.tap(q[0], q[1]) if g.touch else p.mouse.click(q[0], q[1])); await p.wait_for_timeout(200)
        await tap('[data-p=play]'); ok(await g.js("FF.ses.d.id") == 'heart', 'first order is the heart'); await p.wait_for_function('!FF.ses.busy', timeout=60000); await p.wait_for_timeout(700)
        ok(await g.js("document.querySelectorAll('.st').length") == 2, 'two step cards')
        # circles go where you press, also in Easy
        mid = "(()=>{const N=288,c=FF.cup;let a=0,b=0,n=0;for(let i=0;i<N*N;i++)if(c.A[i]>0||c.D[i]>0){a+=i%N;b+=i/N|0;n++}return[a/n,b/n]})()"
        for px, py, want, tol in ((60, 190, (60, 190), 3), (190, 160, (178, 153), 4)):
            x, y = await g.px(px, py); await g.ptr('down', x, y); await p.wait_for_function('FF.cup.p&&FF.cup.p.rad>14'); await g.ptr('up', x, y); await p.wait_for_timeout(150); m = await g.js(mid); ok(abs(m[0] - want[0]) < tol and abs(m[1] - want[1]) < tol, f'pressed at {px},{py}: circle at {m[0]:.0f},{m[1]:.0f}'); await tap('#undo')
        # stop half way, undo, then a lost lift-off
        x, y = await g.px(144, 133); await g.ptr('down', x, y); await p.wait_for_function('FF.cup.p&&FF.cup.p.rad>18'); await tap('#undo') if not g.touch else await g.js('FF.undo()'); ok(await g.js('FF.cup.milk()') < 0.001 and await g.js('FF.ses.g===null'), 'undo in the middle of a pour'); await g.ptr('up', x, y)
        await g.ptr('down', x, y); await p.wait_for_timeout(200); await g.js("window.dispatchEvent(new Event('blur'))"); await p.wait_for_timeout(200); ok(await g.js('!FF.ses.g||!FF.ses.g.down'), 'a lost lift-off stops the pour'); await g.ptr('up', x, y); await p.wait_for_timeout(100)
        await tap('#retry'); ok(await g.js('FF.cup.milk()') < 0.001 and await g.js('FF.ses.step') == 0, 'retry empties the cup'); await tap('#undo'); ok(await g.js('FF.cup.milk()') > 0, 'undo brings back a retry'); await tap('#retry')
        await g.play(); ok(await g.js('FF.ses.ready'), 'heart finished by hand'); slip = g.js("""()=>new Promise(done=>{let m=0;const L=FF.L,t0=performance.now(),at=id=>{const e=document.getElementById(id),r=e.getBoundingClientRect(),n=k=>parseFloat(e.style[k]);return[r.left+r.width*(L.cx-n('left'))/n('width'),r.top+r.height*(L.cy-n('top'))/n('height'),r.width/n('width')]};
            const f=()=>{const a=at('gl');for(const id of['back','over'])at(id).forEach((v,i)=>m=Math.max(m,Math.abs(v-a[i])*(i===2?L.cr:1)));performance.now()-t0<1500?requestAnimationFrame(f):done([+m.toFixed(2),+(at('gl')[1]-L.cy).toFixed(1)])};f()})""")
        slip = asyncio.ensure_future(slip); await tap('#serve'); await p.wait_for_selector('.result'); await p.wait_for_timeout(500); slip = await slip
        ok(slip[0] < 0.5 and slip[1] < -5, f'mug, coffee and cocoa move as one when served (largest gap {slip[0]} px, moved {slip[1]} px)')
        ok(await g.js('FF.S.stars.heart') == 3, 'three stars for a careful heart'); ok(await g.js('FF.S.beans') == 17, 'beans earned: ' + str(await g.js('FF.S.beans'))); ok(await g.js('Object.keys(FF.S.stickers).length') == 2, 'stickers: first cup, three stars')
        await tap('[data-a=next]'); ok(await g.js('FF.ses.d.id') == 'leaf', 'next order is the leaf'); await p.wait_for_function('!FF.ses.busy', timeout=60000); await p.wait_for_timeout(700)
        # skipping everything still earns a star
        for _ in range(2): await tap('#serve')
        ok(await g.js('FF.ses.ready'), 'steps can be skipped'); await tap('#serve'); ok(not await g.js('FF.ses.served'), 'an empty cup is not served'); x, y = await g.px(90, 90); await g.ptr('down', x, y); await p.wait_for_timeout(500); await g.ptr('up', x, y); await p.wait_for_timeout(100); await tap('#serve'); await p.wait_for_selector('.result'); ok(await g.js('FF.S.stars.leaf') == 1, 'a blob for a leaf still gets one star')
        await tap('[data-a=next]'); await p.wait_for_timeout(300); await tap('[data-h=home]'); ok(await p.locator('#home').is_visible(), 'home button'); 
        await tap('[data-p=shop]'); await tap('[data-a=tab][data-id=mugs]'); await tap('[data-a=buy][data-id=terra]'); ok(await g.js("FF.S.mug") == 'terra' and await g.js('FF.S.beans') == 17 + 11 - 12, 'bought the clay mug'); b = await g.js('FF.S.beans'); await tap('[data-a=buy][data-id=party]'); ok(await g.js('FF.S.beans') == b, "can't overspend"); await p.wait_for_timeout(300); await tap('[data-a=close]')
        await tap('[data-p=book]'); ok(await p.locator('.pol').count() == 2, 'two cups in the scrapbook'); await tap('.pol'); ok(await p.locator('.result img').count() == 1, 'opens a picture'); await tap('[data-a=back]'); await tap('[data-a=t][data-id=stk]'); await p.wait_for_timeout(300); n = await p.locator('.stkc:not(.no)').count(); ok(n == 3, f'sticker page shows three ({n})'); await tap('[data-a=close]')
        await tap('[data-p=reg]'); ok(not await g.js('FF.S.easy'), 'regular mode'); await tap('[data-p=menu]'); ok(await p.locator('.it.lk').count() == 7, 'three open designs, seven locked'); await tap('[data-a=go][data-id=bunny]'); await g.play(wob=0.03); await p.wait_for_timeout(200); await tap('#serve'); await p.wait_for_selector('.result'); print('      bunny by hand in regular mode:', await g.js('[FF.ses.v.toFixed(2),FF.S.stars.bunny]'))
        await p.wait_for_timeout(900); await tap('[data-a=again]'); ok(await g.js('FF.ses.d.id') == 'bunny' and await g.js('FF.cup.milk()') == 0, 'again gives the same order'); await tap('[data-h=home]')
        await tap('[data-p=free]'); await p.wait_for_timeout(500); await tap('[data-tool=top]'); ok(await g.js('FF.ses.tool') == 'top', 'topping in hand'); await g.stroke([(120, 120), (170, 160)], 400); ok(await g.js('FF.cup.bits.length') > 5, 'sprinkles land'); await tap('[data-tool=milk]'); await g.stroke([(100, 200), (150, 210), (200, 195)], 500); await tap('#serve'); await p.wait_for_selector('.result'); ok(await g.js('FF.S.free') == 1, 'free pour served'); await tap('[data-a=next]')
        await tap('[data-h=home]'); before = await g.js('JSON.stringify([FF.S.beans,FF.S.cups,FF.S.art.length,FF.S.mug])'); await p.reload(); await p.wait_for_function('window.FF&&FF.L.w'); ok(await g.js('JSON.stringify([FF.S.beans,FF.S.cups,FF.S.art.length,FF.S.mug])') == before, 'progress is still there after a reload ' + before); print('      saved data:', await g.js("Object.keys(localStorage).map(k=>k+' '+(localStorage[k].length>>10)+' KB').join(', ')"))
        wide = await g.js("document.documentElement.scrollWidth-innerWidth"); ok(wide <= 0, 'no sideways scroll'); s = await g.js("[...document.querySelectorAll('button')].filter(b=>b.offsetParent&&(b.offsetWidth<44||b.offsetHeight<44)).map(b=>b.id||b.dataset.a||b.textContent)"); ok(not s, 'every button is at least 44 px ' + str(s or ''))
        # long lists scroll under a finger and reach their last item
        for what, last in (("FF.shop('mugs')", '[data-a=buy]:last-child'), ('FF.menu()', '.it:last-child'), ("FF.book('stk')", '.stkc:last-child')):
            await g.js(what); await p.wait_for_timeout(500); h = await g.js('innerHeight'); w = await g.js('innerWidth'); fit = await g.js("document.querySelector('.card').getBoundingClientRect().bottom<=innerHeight")
            for _ in range(12):
                if not g.touch: await p.mouse.move(w / 2, h * 0.6); await p.mouse.wheel(0, 400); await p.wait_for_timeout(120); continue
                await g.ptr('down', w / 2, h * 0.8)
                for i in range(1, 9): await g.ptr('move', w / 2, h * (0.8 - i * 0.05)); await p.wait_for_timeout(16)
                await g.ptr('up', w / 2, h * 0.4); await p.wait_for_timeout(150)
            r = await g.js(f"document.querySelector('{last}').getBoundingClientRect().bottom<=innerHeight"); ok(fit and r, f'{what}: card fits the screen and scrolls to its end')
            await tap('[data-a=close]')
        await tap('[data-h=gear]'); e = p.locator('#wipe'); await e.scroll_into_view_if_needed(); bx = await e.bounding_box(); await g.ptr('down', bx['x'] + 20, bx['y'] + 20); await p.wait_for_timeout(1900); await g.ptr('up', bx['x'] + 20, bx['y'] + 20); ok(await g.js('FF.S.cups') == 0, 'hold to start over')
asyncio.run(main(sys.argv[1] if len(sys.argv) > 1 else 'phone'))
