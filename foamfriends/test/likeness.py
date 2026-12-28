"""How many stars do steady, shaky and very sloppy players get? Drives the real input code with a stepped clock.
   python test/likeness.py            -> table of likeness (and stars) for every design, Easy and Regular"""
import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from ff import *
BOT = '''async ([id,easy,wob,fast,seed])=>{ FF.S.easy=easy; await FF.begin(id); const q=FF.ses; let r=seed; const rnd=()=>{r=(r*16807)%2147483647;return r/2147483647}; const tick=n=>{for(let i=0;i<n;i++)FF.work(1/60)};
 const R=136; let guard=0; while(!q.ready&&guard++<60){ const st=q.d.steps[q.step],i=q.done.findIndex(v=>!v),g=st.subs[i],ox=(rnd()-.5)*2*wob*R,oy=(rnd()-.5)*2*wob*R;
  if(!g.path){ const x=144+g.x*R+ox,y=144+g.y*R+oy; FF.down(x,y); const want=g.k==='dot'?g.r*R*(1+(rnd()-.5)*2*wob*2.2):0; let n=0; while(g.k==='dot'&&FF.cup.p&&FF.cup.p.rad<want&&n++<400) tick(1); tick(2); FF.up(); tick(3); }
  else { const L=g.path.len, a=g.path.at(0); let px=rnd()*6,py=rnd()*6; FF.down(a[0]+ox,a[1]+oy); for(let l=0;l<=L;l+=fast){ const p=g.path.at(l); FF.drag(p[0]+ox+Math.sin(l*.09+px)*wob*R*.7, p[1]+oy+Math.cos(l*.11+py)*wob*R*.7); tick(1);} FF.up(); tick(60); } }
 return [FF.likeness(), q.ready] }'''
async def main():
    async with Game('desk') as g:
        ids = await g.js('Object.keys(FF.byId)')
        print(f"{'':9}" + ''.join(f'{n:>18}' for n in ['easy steady', 'easy shaky', 'easy sloppy', 'reg steady', 'reg shaky', 'reg sloppy']))
        for id in ids:
            row = ''
            for easy in (True, False):
                for wob, fast in ((0.02, 2.5), (0.07, 4), (0.16, 7)):
                    v = [(await g.p.evaluate(BOT, [id, easy, wob, fast, s * 977 + 5])) for s in (1, 2)]; assert all(x[1] for x in v), (id, v)
                    m = [x[0] for x in v]; st = await g.p.evaluate('([a,e])=>a.map(v=>FFCore.starsFor(v,e))', [m, easy]); row += f"{sum(m)/len(m):>12.2f} {''.join(map(str, st)):>5}"
            print(f'{id:9}{row}', flush=True)
asyncio.run(main())
