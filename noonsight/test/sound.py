"""Records the game's sounds through an offline audio context and prints levels. python test/sound.py"""
import pathlib
from playwright.sync_api import sync_playwright
here = pathlib.Path(__file__).resolve().parent.parent
JS = """async()=>{const res=[];const S=48000;const mk=()=>{const o=new OfflineAudioContext(1,S*8,S);Object.defineProperty(o,'state',{get:()=>'running'});return o};
 const src=document.getElementById('ns-audio').textContent;
 const run=async(name,f)=>{const o=mk();const real=window.AudioContext;window.AudioContext=function(){return o};const s=new Function('NSCore',src+';return Sound')(NSCore);s.start();window.AudioContext=real;f(s);const b=await o.startRendering(),d=b.getChannelData(0);let pk=0,sum=0;for(const x of d){pk=Math.max(pk,Math.abs(x));sum+=x*x}
  let z=0;for(let i=1;i<d.length;i++)if((d[i]>=0)!==(d[i-1]>=0))z++;res.push(name.padEnd(12)+' peak '+(20*Math.log10(pk+1e-9)).toFixed(1)+' dB, rms '+(10*Math.log10(sum/d.length+1e-12)).toFixed(1)+' dB, crossings/s '+(z/8|0))};
 await run('calm sea',s=>s.update(9,8,4,1,false));await run('fresh',s=>s.update(9,18,6,1,false));await run('gale',s=>s.update(9,42,7,1,false));await run('at chart',s=>s.update(9,18,6,1,true));
 for(const k of['click','ratchet','mark','good','bad','hail','crash','rip','gull','paper'])await run(k,s=>s[k]());await run('bell x8',s=>s.bell(8));await run('tune',s=>s.tune(true));return res.join('\\n')}"""
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); pg = b.new_page(viewport=dict(width=400, height=300)); pg.on('pageerror', lambda e: print('ERR', str(e)[:400]))
    pg.goto((here / 'noonsight.html').as_uri() + '?look'); print(pg.evaluate(JS)); b.close()
