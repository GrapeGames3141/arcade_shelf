"""Plays every sound and every kind of music into a recording made in memory (no speakers) and measures it.
Silent, clipping or missing sounds show up here.   usage: python3 test/sound.py [name ...]"""
import sys, json, os, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sc import *
ONLY = sys.argv[1:]
import base64
P = Page(320, 200, 'low'); P.ready(); P.new(); P.step(5)
P.g('''window.__rec = async function (sec, start, every) {
  const c = new OfflineAudioContext(2, Math.ceil(48000 * sec), 48000), old = Object.assign({}, AU); audioGraph(c); AU.on = true; AU.last = {}; AU.voices = 0; AU.out.gain.value = AU.vol = .8; AU.music.gain.value = AU.mus = .55; const err = []; const W = console.warn; console.warn = m => err.push(String(m));
  try { start(c); if (every) { for (let t = .25; t < sec - .1; t += .25) c.suspend(t).then(() => { try { every(.25); } catch (e) { err.push('every: ' + e.message); } c.resume(); }); } } catch (e) { err.push(e.message); }
  const b = await c.startRendering(); console.warn = W; Object.assign(AU, old); const o = new Float32Array(b.length * 2); o.set(b.getChannelData(0), 0); o.set(b.getChannelData(1), b.length); let s = ''; const u = new Uint8Array(o.buffer); for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return { d: btoa(s), err };
};1''')
def rec(js, sec, every=''):
    r = P.g(f"window.__rec({sec},c=>{{{js}}}{','+every if every else ''})"); x = np.frombuffer(base64.b64decode(r['d']), np.float32).reshape(2, -1); return x, r['err']
N = 2048; FR = np.fft.rfftfreq(N, 1 / 48000); f2 = FR ** 2; AW = (12194 ** 2 * f2 ** 2) / ((f2 + 20.6 ** 2) * np.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2)) * 1.2589; W = np.hanning(N)
def stat(x):
    m = x.mean(0); S = np.array([np.abs(np.fft.rfft(m[i:i + N] * W)) for i in range(0, len(m) - N, N // 2)]); L = np.sqrt(((S * AW) ** 2).sum(1) * 2 / (N * (W * W).sum())); k = int(L.argmax()); f = S[k] ** 2; loud = L > L.max() * .1; return dict(dba=20 * np.log10(L.max() + 1e-9), mean=20 * np.log10(np.sqrt((L ** 2).mean()) + 1e-9), peak=20 * np.log10(np.abs(x).max() + 1e-9), hz=float((f * FR).sum() / (f.sum() + 1e-12)), sec=float(loud.sum() * N / 2 / 48000))
rows = []; bad = []; P.g("G.P.god=true;1")
ARG = {'step': ['MT.GRASS', 'MT.SAND', 'MT.STONE', 'MT.SNOW', 'MT.GRAVEL', 'MT.MUD', '-1'], 'land': ['MT.GRASS'], 'dig': ['MT.GRASS', 'MT.STONE', 'MT.IRON', 'MT.COPPER'], 'hitland': ['"mudkin"', '"rootling"', '"cragback"', '"shardling"', '"warden"'], 'roar': ['"wolf"', '"eldclay"', '"eldroot"', '"eldstone"', '"warden"'], 'die': ['"wolf"', '"rabbit"'], 'place': ['"wood"', '"stone"'], 'swing': ['"hand"', '"blade"', '"axe"'], 'knock': ['"stone"', '"wood"'], 'chop': ['1']}
keys = json.loads(P.g('JSON.stringify(Object.keys(SFX))'))
for k in keys:
    if ONLY and not any(o in k for o in ONLY): continue
    for a in ARG.get(k, ['undefined']):
        x, e = rec(f"snd('{k}',null,null,null,1,{a})", 3.2); s = stat(x); rows.append((k + ('' if a == 'undefined' else ' ' + a), s)); bad += [f'{k}: {q}' for q in e]
rows.sort(key=lambda r: -r[1]['dba'])
for n, s in rows: print(f"{n:22s} {s['dba']:6.1f} dBA  peak {s['peak']:6.1f}  centre {s['hz']:6.0f} Hz  {s['sec']:.2f} s")
if not ONLY or 'music' in ONLY:
    for m in json.loads(P.g('JSON.stringify(Object.keys(MOODS))')):
        x, e = rec(f"AU.force='{m}';MU.hot=null;MU.on=true;MU.m='{m}';MU.left=99;MU.t=.1;MU.bar=0;MU.hot=('{m}'==='boss'||'{m}'==='title'||'{m}'==='end');", 24, 'dt=>musicTick(dt)'); s = stat(x); print(f"music {m:8s} mean {s['mean']:6.1f} dBA  loudest {s['dba']:6.1f}  peak {s['peak']:6.1f}  centre {s['hz']:5.0f} Hz"); bad += [f'music {m}: {q}' for q in e]
        if s['mean'] < -60: bad.append('music ' + m + ' is silent')
        import wave; w = wave.open(f'/tmp/shots/music-{m}.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(48000); w.writeframes((np.clip(x.T, -1, 1) * 32767).astype(np.int16).tobytes()); w.close()
    P.g("AU.force=null;1")
    for n, js in {'day air': "SKY.night=0;SKY.rain=0;VIEW.sky=1", 'night air': "SKY.night=1;SKY.rain=0;VIEW.sky=1", 'rain': "SKY.night=0;SKY.rain=1;VIEW.sky=1", 'cave': "SKY.night=0;SKY.rain=0;VIEW.sky=0", 'by the fire': "SKY.night=1;VIEW.sky=1;SKY.rain=0;AU.fnear=1", 'by the water': "SKY.night=0;AU.fnear=0;AU.wnear=1;VIEW.sky=1"}.items():
        x, e = rec(js, 12, 'dt=>ambTick(dt)'); s = stat(x[:, 48000 * 3:]); print(f"air {n:14s} mean {s['mean']:6.1f} dBA  loudest {s['dba']:6.1f}  peak {s['peak']:6.1f}  centre {s['hz']:5.0f} Hz"); bad += [f'air {n}: {q}' for q in e]
print('silent:', [n for n, s in rows if s['dba'] < -50] or 'none'); print('over 0 dB:', [n for n, s in rows if s['peak'] > 0] or 'none'); print('errors:', bad or 'none'); P.close()
