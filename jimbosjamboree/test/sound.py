"""Render every sound to numbers and check it: length, peak, average, silence, broken values. Also writes test/out/snd/*.wav"""
import sys, os, json, base64, struct
from playwright.sync_api import sync_playwright
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.makedirs(R + '/test/out/snd', exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); pg = b.new_page(); pg.on('pageerror', lambda e: print('ERR', str(e)[:600])); pg.goto(f'file://{R}/jimbosjamboree.html?test&q=low&nomenu'); pg.wait_for_function('JJ.ready', timeout=110000)
    r = pg.evaluate("""()=>{const o=[];const st=(k,b,ms)=>{let m=0,s=0,bad=0,clip=0;for(const v of b){if(!isFinite(v))bad++;m=Math.max(m,Math.abs(v));s+=v*v;if(Math.abs(v)>.985)clip++}let zc=0;for(let i=1;i<b.length;i++)if(b[i]*b[i-1]<0)zc++;return[k,(b.length/SR).toFixed(2)+'s','pk '+m.toFixed(2),'rms '+Math.sqrt(s/b.length).toFixed(3),bad?'BAD '+bad:'','zc '+(zc/b.length*SR/2|0),ms.toFixed(0)+'ms']};const enc=b=>{const q=new Int16Array(b.length);for(let i=0;i<b.length;i++)q[i]=Math.max(-1,Math.min(1,b[i]))*32000;let s='';const u=new Uint8Array(q.buffer);for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(s)};const W={};const go=(k,f)=>{const t=performance.now(),b=f();o.push(st(k,b,performance.now()-t));W[k]=enc(b)};for(const k in SNDS)go(k,()=>SY.norm(SNDS[k](),.9));for(const k in ENGS)go('eng_'+k,()=>{const b=engineLoop(k);const n=new Float32Array(b.length*3);n.set(b);n.set(b,b.length);n.set(b,b.length*2);return n});for(const k of ['shop','menu','race'])go('mus_'+k,()=>tune(k));return{o,W}}""")
    for x in r['o']: print('  '.join(x))
    for k, v in r['W'].items():
        d = base64.b64decode(v); open(f'{R}/test/out/snd/{k}.wav', 'wb').write(b'RIFF' + struct.pack('<I', 36 + len(d)) + b'WAVEfmt ' + struct.pack('<IHHIIHH', 16, 1, 1, 22050, 44100, 2, 16) + b'data' + struct.pack('<I', len(d)) + d)
    b.close()
