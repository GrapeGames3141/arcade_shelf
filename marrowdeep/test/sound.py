"""Records every sound the game makes from its own output and measures it: silent, clipping or missing sounds show up here.
usage: python3 test/sound.py"""
import sys, os, json, time, base64
ONLY = sys.argv[1:]; sys.argv = sys.argv[:1]
import numpy as np
import shot as T
from playwright.sync_api import sync_playwright
HOOK = """(()=>{const O=AudioNode.prototype.connect;AudioNode.prototype.connect=function(d,...r){if(d instanceof AudioDestinationNode&&!window.__tap){const ac=this.context,sp=ac.createScriptProcessor(4096,1,1);window.__tap=sp;window.__rec=null;sp.onaudioprocess=e=>{if(window.__rec)window.__rec.push(new Float32Array(e.inputBuffer.getChannelData(0)))};O.call(this,sp);O.call(sp,d)}return O.call(this,d,...r)}})()"""
with sync_playwright() as p:
    b = T.launch(p); ctx = b.new_context(viewport={'width': 320, 'height': 200}); ctx.add_init_script(HOOK); pg = ctx.new_page(); logs = []
    pg.on('console', lambda m: logs.append(f'[{m.type}] {m.text}')); pg.on('pageerror', lambda e: logs.append(f'[pageerror] {e}'))
    pg.goto(f'http://127.0.0.1:{T.PORT}/marrowdeep.html?test&snd&q=low&scale=.2', wait_until='load'); J = lambda s: pg.evaluate('MD.eval(' + json.dumps(s) + ')')
    while not pg.evaluate('!!(window.MD && MD.ready)'): time.sleep(.2)
    pg.mouse.click(100, 100); J("SND.unlock();MD.start(0,{power:true});MOBS.length=0;MD.at(10.6,6,0,0);G.god=true;SND.listener();1"); time.sleep(2.5)
    def rec(js, dur=1.0):
        J('window.__rec=[];1'); J(js + ';1'); time.sleep(dur); r = pg.evaluate("(()=>{const r=window.__rec;window.__rec=null;const n=r.reduce((a,b)=>a+b.length,0),o=new Float32Array(n);let k=0;for(const x of r){o.set(x,k);k+=x.length}let s='';const u=new Uint8Array(o.buffer);for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(s)})()"); return np.frombuffer(base64.b64decode(r), np.float32)
    def stat(x):
        if len(x) < 100: return (-99, -99, 0)
        n = 2048; fr = np.fft.rfftfreq(n, 1 / 48000); f2 = fr ** 2; aw = (12194 ** 2 * f2 ** 2) / ((f2 + 20.6 ** 2) * np.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2)) * 1.2589; W = np.hanning(n); w = [x[i:i + n] for i in range(0, len(x) - n, n // 2)]; r = max(np.sqrt((np.abs(np.fft.rfft(q * W) * aw) ** 2).sum() * 2 / (n * (W * W).sum())) for q in w); pk = np.abs(x).max(); q = max(w, key=lambda q: (q * q).mean()); f = np.abs(np.fft.rfft(q * np.hanning(n))) ** 2; fr = np.fft.rfftfreq(n, 1 / 48000); return (20 * np.log10(r + 1e-9), 20 * np.log10(pk + 1e-9), (f * fr).sum() / (f.sum() + 1e-12))
    base = stat(rec('1', 1.2)); print(f'station hum: {base[0]:.0f} dBA, peak {base[1]:.0f}, centre {base[2]:.0f} Hz')
    P = '[10.6,1,9]'; ev = {}
    for k in J("Object.keys(TY)"): ev['die ' + k] = f"SND.mob('die_{k}',{P})"; ev['idle ' + k] = f"SND.mob('idle_{k}',{P})"
    for k in ['click', 'chitter', 'leap', 'bite', 'growl_husk', 'scream_husk', 'bootstep', 'tick', 'shriek', 'hiss', 'land', 'claw', 'gurgle', 'spit', 'growl_st', 'wetstep', 'unravel', 'squirm', 'knit', 'whip', 'swipe', 'hitpl', 'roar', 'growl_hulk', 'stomp', 'slam', 'burst', 'moan', 'choir', 'heart']: ev['mob ' + k] = f"SND.mob('{k}',{P})"
    for k in ['flesh', 'weak', 'plate', 'metal', 'stone', 'ice', 'sever', 'thud', 'knot', 'boom', 'glass', 'spark']: ev['hit ' + k] = f"SND.hit('{k}',{P})"
    for k in ['pistol', 'shotgun', 'spike']: ev['gun ' + k] = f"SND.gun('{k}',1)"
    for k in ['pump()', "reload('shell')", "reload('dry')", "reload('swap')", "reload('out')", "reload('in')", 'charge(.8)', "step('grate')", "step('wet')", "step('flesh')", "step('snow')", "step('ice')", "step('metal')", 'dodge()', 'ping()', 'tink([10.6,0,7],1)', "door({x:10.6,y:0,z:9},1)", f'vent({P})', 'pickup(0)', 'pickup(1)', 'pickup(2)', 'bench()', 'upgrade()', 'alarm()', 'unseal()', 'sting(0)', 'sting(1)', 'sting(2)', 'calm()', 'hurt(12)', 'death()', 'breath(1)', 'say()', 'zapoff()', 'powerup()', f'groan({P})', f'bang({P})', f'rustle({P},1)', "beam('arc',1);SND.beam(null,.01)", "beam('torch',1);SND.beam(null,.01)", 'rumble(1)', 'tension(1.2,1,.01)', 'tension(3,1,.01)']: ev[k] = 'SND.' + k
    if ONLY: ev = {k: v for k, v in ev.items() if any(o in k for o in ONLY)}
    rows = []; quiet = []
    for k, js in ev.items():
        try: x = rec(js, .55 if not k.startswith(('beam', 'rumble', 'sting', 'death', 'power', 'mob choir', 'mob moan', 'tension')) else 1.1)
        except Exception as e: print('ERR', k, str(e)[:160]); continue
        s = stat(x); rows.append((k, *s)); J("SND.beam(null,9);SND.rumble(0);SND.tension(0,1,.01)"); time.sleep(.35 if s[0] < -30 else .7)
        if s[0] < base[0] + 6: quiet.append(k)
    rows.sort(key=lambda r: -r[1])
    for r in rows: print(f'{r[0]:26s} {r[1]:6.1f} dB  peak {r[2]:6.1f}  centre {r[3]:6.0f} Hz')
    print('less than 6 dB over the hum:', quiet or 'none'); print('over 0 dB peak:', [r[0] for r in rows if r[2] > 0] or 'none'); e = [l for l in logs if 'error' in l.lower() and '404' not in l]; print('errors:', e[:5] or 'none'); b.close()
