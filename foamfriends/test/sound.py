"""Sound levels (peak and RMS) and the cost of pouring, measured in the page."""
import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from ff import *
TAP = '''const c0=AudioNode.prototype.connect;AudioNode.prototype.connect=function(d,...a){if(d===this.context.destination&&!window.__an){const n=window.__an=this.context.createAnalyser();n.fftSize=32768;c0.call(this,n)}return c0.call(this,d,...a)};
window.level=()=>{const n=window.__an,b=new Float32Array(n.fftSize);n.getFloatTimeDomainData(b);let p=0,s=0;for(const v of b){p=Math.max(p,Math.abs(v));s+=v*v}return[+p.toFixed(3),+Math.sqrt(s/b.length).toFixed(4)]}'''
async def main():
    async with Game('phone', '') as g:
        await g.ctx.add_init_script(TAP); await g.p.reload(); await g.p.wait_for_function('window.FF&&FF.L.w'); await g.p.mouse.click(200, 640); await g.js("FF.begin('heart')"); await g.p.wait_for_function('!FF.ses.busy', timeout=60000)
        x, y = await g.px(144, 100); await g.ptr('down', x, y); await g.p.wait_for_timeout(100); await g.ptr('up', x, y)
        async def lv(name, ms=4000):
            out = []
            for _ in range(ms // 700): await g.p.wait_for_timeout(700); out.append(await g.js('level()'))
            print(f'{name:14} peak {max(o[0] for o in out):.3f}  rms {sum(o[1] for o in out)/len(out):.4f}')
        print(await g.js('FFSound.state')); await lv('music + rain', 7000)
        await g.js("FFSound.set('music',false)"); await g.p.wait_for_timeout(600); await lv('rain only', 2800)
        await g.js("FFSound.pourOn();window.iv=setInterval(()=>FFSound.pourAt(.5),40)"); await lv('pour', 2800); await g.js("clearInterval(iv);FFSound.pourOff()")
        await g.js("FFSound.set('music',true)"); await g.p.wait_for_timeout(500); await g.js("FFSound.play('ready');FFSound.play('star',2);FFSound.play('hello',80);FFSound.play('sticker')"); await lv('music + chimes', 1400)
        await g.js("FFSound.set('all',false)"); await g.p.wait_for_timeout(1500); await lv('muted', 1400)
    async with Game('phone') as g:
        for rate in (1, 4):
            await g.cdp.send('Emulation.setCPUThrottlingRate', {'rate': rate}); await g.js("FF.begin('leaf')"); await g.p.wait_for_function('!FF.ses.busy', timeout=90000)
            print('CPU x', rate, 'ms per frame of wiggling [mean, worst]:', await g.js('''()=>{const p=FF.ses.d.steps[0].subs[0].path,T=[];const a=p.at(0);FF.down(a[0],a[1]);for(let l=0;l<p.len;l+=3){const q=p.at(l);FF.drag(q[0],q[1]);const t=performance.now();FF.work(1/60);T.push(performance.now()-t)}FF.up();return[T.reduce((a,b)=>a+b)/T.length,Math.max(...T)].map(v=>+v.toFixed(1))}'''))
asyncio.run(main())
