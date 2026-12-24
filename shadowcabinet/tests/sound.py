"""Plays the music and every effect into a buffer and measures it: silence, clipping and loudness. sound.py <page.html> <handle> <seconds>"""
import asyncio, os, sys, tempfile, pathlib
from playwright.async_api import async_playwright
ARGS=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
INIT="""window.__off=[];const O=window.OfflineAudioContext;window.AudioContext=function(){const c=new O(2,48000*70,48000);let t=0;Object.defineProperty(c,'state',{get:()=>'running'});Object.defineProperty(c,'currentTime',{get:()=>t,set:v=>{t=v}});c.resume=async()=>{};window.__off.push(c);return c};"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=ARGS,**({'executable_path':os.environ['CHROME']} if os.environ.get('CHROME') else {'channel':'chrome'})); pg=await b.new_page(viewport={'width':500,'height':320}); pg.on('pageerror',lambda e:print('PAGEERR',e)); await pg.add_init_script(INIT); h=sys.argv[2]
        await pg.goto('file://'+str(pathlib.Path(sys.argv[1]).resolve())+'?test&q=low'); await pg.wait_for_function(f'window.{h}&&{h}.ready()',timeout=60000)
        r=await pg.evaluate("""async([h,music])=>{const S=window[h];S.manual=true;const src=[...document.scripts].pop().textContent;const get=n=>(0,eval)(n);audioStart();const c=AU.ctx,out=[];AU.want=3;const names=Object.keys(SFX);
          if(music){for(let t=0;t<64;t+=.1){c.currentTime=t;band()}}else{names.forEach((n,i)=>{c.currentTime=1+i*2.4;try{SFX[n](n==='rewind'?1:n==='roll'?3:1)}catch(e){out.push(n+' '+e.message)}})}
          const B=await c.startRendering(),d=B.getChannelData(0),rate=B.sampleRate,seg=(a,z)=>{let p=0,s=0;for(let i=a*rate|0;i<Math.min(d.length,z*rate|0);i++){const v=Math.abs(d[i]);p=Math.max(p,v);s+=v*v}return[p,Math.sqrt(s/((z-a)*rate))]};const db=v=>v>0?(20*Math.log10(v)).toFixed(1):'silent';
          if(music){const q=seg(2,62);return['music peak '+db(q[0])+' dB, average '+db(q[1])+' dB',...out]}return[...names.map((n,i)=>n+' '+db(seg(1+i*2.4,3.3+i*2.4)[0])),...out]}""",[h,False]); print('effects, peak dB:',', '.join(r))
        pg2=await b.new_page(viewport={'width':500,'height':320}); await pg2.add_init_script(INIT); await pg2.goto('file://'+str(pathlib.Path(sys.argv[1]).resolve())+'?test&q=low'); await pg2.wait_for_function(f'window.{h}&&{h}.ready()',timeout=60000)
        r=await pg2.evaluate("""async(h)=>{window[h].manual=true;audioStart();const c=AU.ctx;AU.want=3;for(let t=0;t<64;t+=.1){c.currentTime=t;band()}const B=await c.startRendering(),d=B.getChannelData(0),R=B.sampleRate;let p=0,s=0,n=0,quiet=0;for(let k=2;k<62;k++){let m=0;for(let i=k*R;i<(k+1)*R;i++){const v=Math.abs(d[i]);m=Math.max(m,v);s+=v*v;n++}p=Math.max(p,m);if(m<.003)quiet++}return[20*Math.log10(p),20*Math.log10(Math.sqrt(s/n)),quiet]}""",h); print('music: peak %.1f dB, average %.1f dB, silent seconds %d of 60'%tuple(r)); await b.close()
asyncio.run(main())
