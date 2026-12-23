"""Builds every picture the games embed: python3 mkart.py -> art/out/*.webp + art/out/atlas.json"""
import cv2,numpy as np,pickle,json,os,sys
from scipy.spatial import cKDTree
import mkpeople as MP, mkitems as MI
from mkpeople import tone,hsel,hsv,L1,L2,pmask,part
from mkrig import bleed
lib=pickle.load(open('art/lib.pkl','rb')); rig=pickle.load(open('art/rig.pkl','rb')); items=pickle.load(open('art/items.pkl','rb')); PP=MP.P
os.makedirs('art/out',exist_ok=True); from paths import S
SP={}   # name -> dict(im, piv=(x,y) in sprite px, j2, k = source px per stored px, group)
def add(name,im,piv=None,j2=None,scale=1.,group='prop',pad=2):
    im=np.clip(im,0,255).astype(np.float32); ys,xs=np.where(im[...,3]>10)
    if len(ys)==0: print('EMPTY',name); return
    y0,y1,x0,x1=max(0,ys.min()-pad),min(im.shape[0],ys.max()+1+pad),max(0,xs.min()-pad),min(im.shape[1],xs.max()+1+pad); q=im[y0:y1,x0:x1]; q=np.dstack([bleed(cv2.copyMakeBorder(q,4,4,4,4,cv2.BORDER_CONSTANT))])[4:-4,4:-4] if min(q.shape[:2])>6 else q
    h,w=q.shape[:2]; nw,nh=max(2,round(w*scale)),max(2,round(h*scale))
    if scale!=1: q=cv2.resize(q,(nw,nh),interpolation=cv2.INTER_AREA)
    d=dict(im=np.clip(q,0,255).astype(np.uint8),w=w,h=h,group=group)
    if piv is not None: d['piv']=[float(piv[0]-x0),float(piv[1]-y0)]
    if j2 is not None: d['j2']=[float(j2[0]-x0),float(j2[1]-y0)]
    SP[name]=d
# ================= birds =================  pivots in the 1536x1024 painting
BS=.5
HG={'pigeon':dict(neck=(965,675),tail=(565,735),foot=(640,800),sh=(760,640)),'falcon':dict(neck=(960,690),tail=(440,725),sh=(760,640))}
for b,q in rig.items():
    g=HG[b]; n=b[0]
    for k,v in q.items():
        off=(0,0); pv={'torso':g['sh'],'head':g['neck'],'tail':g['tail'],'tailr':g['tail'],'foot':g.get('foot')}.get(k)
        if k[0] in 'wf' and k!='foot':
            if b=='pigeon': pv=(760,640) if k in('wU','wUr','fU') else (760,640-256)
            else: pv={'wU':(760,640),'wUr':(760,640),'fU':(760,640),'wD':(802,305),'wDr':(802,305),'wG':(735,575),'fG':(735,575)}[k]
        if k=='dive': pv=(700,520)
        if k=='fU' and b=='falcon': continue
        add(n+'.'+k,v,pv,scale=BS,group='bird')
# the bird standing up: same parts, folded wing made from the down wing
# ================= people =================
def flip(q):
    W=q['box'][2]-q['box'][0]; x0=q['box'][0]
    for k in q['parts']: q['parts'][k]=q['parts'][k][:,::-1].copy()
    f=lambda p:(x0+W-(p[0]-x0),p[1])
    for k in('neck','hip','shF','shB','elF'): 
        if q.get(k): q[k]=f(q[k])
    for k in('legF','legB'): q[k]=[f(p) for p in q[k]]
flip(PP['m'])
W,Mn,J,D,K,G=[PP[k] for k in 'wmjdkg']
loc=lambda q,p:(p[0]-q['box'][0],p[1]-q['box'][1])
BODY={}
def bodyJ(q,extra={}):
    hx,hy=q['hip']; o={k:[round(q[k][0]-hx,1),round(hy-q[k][1],1)] for k in('neck','shF','shB') if q.get(k)}; o['hF']=[round(extra.get('legF',q.get('legF'))[0][0]-hx,1),round(hy-extra.get('legF',q.get('legF'))[0][1],1)]; o['hB']=[round(q['legB'][0][0]-hx,1),round(hy-q['legB'][0][1],1)]; o['hip']=round(q['ground']-hy,1); return o
D['legF']=[(D['hip'][0]+12,D['hip'][1]),(0,0)]; D['shB']=(D['neck'][0]+2,D['neck'][1]+24)
BODY['w']=bodyJ(W); BODY['m']=bodyJ(Mn); BODY['j']=bodyJ(J); BODY['k']=bodyJ(K); BODY['d']=bodyJ(D)
BODY['m']['shB']=[round(Mn['shB'][0]-Mn['hip'][0],1),round(Mn['hip'][1]-Mn['shB'][1],1)]
def pt(q,k,col=None,sel=None,gain=1.,nm=None,src=None,edit=None):
    im=q['parts'][k].copy()
    if edit: im=edit(im)
    if col is not None: im=tone(im,sel(im) if sel else None,col,gain=gain)
    return im
skin=lambda im:1-np.clip(hsel(im,2,17,55,95)*1.2,0,1)          # everything except skin
def addp(name,q,k,col=None,sel=None,gain=1.,edit=None):
    im=pt(q,k,col,sel,gain,edit=edit); j2=None
    if k=='torso' or k=='box': pv=q['hip'] if k=='torso' else q['shF']
    elif k=='head': pv=q['neck']
    elif k=='armF': pv,j2=q['shF'],q['elF']
    elif k=='armB': pv=q['shB']
    else: pv,j2=q[k]
    add('b.'+name,im,loc(q,pv),loc(q,j2) if j2 else None,group='people')
# clean-ups
tb=pmask(L2([(966,372),(1010,366),(1012,350),(1066,352),(1066,366),(1110,374),(1108,448),(1040,446),(966,438)]),K['box']); K['parts']['box'][...,3]*=tb
wl=W['parts']['legF']; wl[...,3]*=1-pmask(L1([(160,545),(200,540),(200,575),(164,566)]),W['box'])
gt=G['parts']['tail']; h=hsv(gt); gt[...,3]*=cv2.GaussianBlur(((h[...,0]>7)&(h[...,0]<26)&(h[...,1]>110)&(h[...,2]>45)).astype(np.float32),(0,0),.7)
khaki,denim=(150,130,102),(74,92,112)
for k in('head','torso','armF','armB','legF','legB'): addp('w.'+k,W,k)
coat=lambda im:hsel(im,9,24,60,20)*skin(im)
addp('w2.torso',W,'torso',(176,52,48),lambda im:np.clip(hsel(im,9,24,70,60),0,1)); addp('w2.armF',W,'armF',(176,52,48),lambda im:1-pmask(L1([(158,196),(230,190),(230,232),(176,232)]),W['box'],1)); addp('w2.armB',W,'armB',(176,52,48),lambda im:pmask(L1([(170,220),(208,226),(200,280),(160,280)]),W['box'],1))
bag=lambda im:im*np.dstack([np.ones(im.shape[:2])]*3+[1-pmask(L1([(30,196),(84,196),(84,292),(120,300),(122,390),(30,390)]),W['box'])]) 
wh=(236,232,226); addp('br.torso',W,'torso',wh,None,1.1,bag); addp('br.armF',W,'armF',wh,lambda im:1-pmask(L1([(158,196),(230,190),(230,232),(176,232)]),W['box'],1),1.1); addp('br.armB',W,'armB',wh,lambda im:pmask(L1([(170,220),(208,226),(200,280),(160,280)]),W['box'],1),1.1)
for k in('head','torso','armB','legF','legB'): addp('m.'+k,Mn,k)
dk=(52,54,68)
addp('gr.torso',Mn,'torso',(38,38,48)); addp('gr.armB',Mn,'armB',(38,38,48),skin); addp('gr.legF',Mn,'legF',(38,38,46)); addp('gr.legB',Mn,'legB',(34,34,42))
addp('co.torso',Mn,'torso',(122,74,52)); addp('co.armB',Mn,'armB',(122,74,52),skin)
addp('pr.torso',Mn,'torso',(150,134,104)); addp('pr.armB',Mn,'armB',(150,134,104),skin)
for k in('head','torso','armF','armB','legF','legB'): addp('j.'+k,J,k)
hood=lambda im:hsel(im,95,128,30,30); addp('j2.torso',J,'torso',(206,88,104),hood); addp('j2.armF',J,'armF',(206,88,104),hood); addp('j2.armB',J,'armB',(206,88,104),hood)
for k in('head','torso','armF','armB','legF','box'): addp('k.'+k,K,k)
addp('k.legF',K,'legF',(98,98,104)); addp('k.legB',K,'legB',(92,92,98))
vest=lambda im:hsel(im,5,19,120,80); addp('k2.torso',K,'torso',(150,190,60),vest)
hat=lambda y:None
hk=K['parts']['head']; add('hathard',hk*np.dstack([np.ones(hk.shape[:2])]*3+[pmask(L2([(1056,36),(1152,36),(1152,84),(1130,86),(1070,88),(1056,88)]),K['box'])]),loc(K,L2([(1100,84)])[0]),group='people')
hd=D['parts']['head']; add('hatcap',hd*np.dstack([np.ones(hd.shape[:2])]*3+[pmask(L2([(208,28),(300,28),(300,68),(248,66),(212,78),(208,70)]),D['box'])]),loc(D,L2([(246,66)])[0]),group='people')
for k in('head','torso','armF','legB'): addp('d.'+k,D,k)
im=pt(K,'legF',(134,118,92)); add('b.d.legF',im,loc(K,K['legF'][0]),loc(K,K['legF'][1]),group='people'); addp('d.legB',D,'legB',(142,124,96))
nohood=lambda im:im*np.dstack([np.ones(im.shape[:2])]*3+[1-pmask(L2([(160,74),(250,74),(240,100),(214,110),(196,132),(160,150)]),D['box'],1.5)])
def suited(shirt,tie,buttons=None):
    def f(im):
        im=nohood(im); return im
    def g(im):
        c=im.copy(); a=pmask(L2([(236,112),(268,122),(276,190),(262,176),(248,140)]),D['box'])[...,None]; al=(im[...,3:]>80); c[...,:3]=np.where(al,c[...,:3]*(1-a)+np.float32(shirt[::-1])*a,c[...,:3]); b=pmask(L2([(258,128),(268,128),(277,196),(266,186)]),D['box'])[...,None]; c[...,:3]=np.where(al,c[...,:3]*(1-b)+np.float32(tie[::-1])*b,c[...,:3])
        if buttons:
            for y in range(150,300,30): cv2.circle(c,tuple(int(v) for v in loc(D,L2([(256,y)])[0])),2,(*buttons[::-1],255),-1,cv2.LINE_AA)
        return c
    return f,g
for nm,col,leg,shirt,tie,bt in(('su',(66,70,90),(60,62,78),(232,228,218),(186,48,42),None),('gu',(34,44,82),(30,34,58),(232,228,218),(40,40,50),(220,176,70)),('ma',(40,38,46),(92,90,96),(236,232,222),(180,44,40),None),('gn',(92,110,62),(118,96,66),(200,180,140),(92,110,62),None)):
    f,g=suited(shirt,tie,bt); t=pt(D,'torso',col,edit=f); t=g(t); 
    if nm=='ma':
        a=pmask(L2([(168,150),(200,118),(222,112),(280,280),(280,312),(256,312)]),D['box'])[...,None]*(t[...,3:]>80); gy=(t[...,:3].mean(2,keepdims=True)/60).clip(.6,1.5); t[...,:3]=t[...,:3]*(1-a)+np.float32((44,46,190))*gy*a; e=pmask(L2([(168,150),(176,142),(280,300),(280,312),(270,312)]),D['box'])[...,None]*(t[...,3:]>80); t[...,:3]=t[...,:3]*(1-e)+np.float32((70,176,226))*e
    add(f'b.{nm}.torso',t,loc(D,D['hip']),group='people'); addp(nm+'.armF',D,'armF',col,skin); addp(nm+'.legB',D,'legB',leg); add(f'b.{nm}.legF',pt(K,'legF',leg),loc(K,K['legF'][0]),loc(K,K['legF'][1]),group='people')
# dog, cat
for k,v in G['parts'].items():
    pv={'head':G['neck'],'tail':G['tail'],'body':L2([(480,440)])[0],'l1':L2([(390,456)])[0],'l2':L2([(430,470)])[0],'l3':L2([(510,480)])[0],'l4':L2([(572,480)])[0]}[k]; add('g.'+k,v,loc(G,pv),group='people')
o=L2([(480,440)])[0]; BODY['g']={k:[round(p[0]-o[0],1),round(o[1]-p[1],1)] for k,p in dict(head=G['neck'],tail=G['tail'],l1=L2([(390,456)])[0],l2=L2([(430,470)])[0],l3=L2([(510,480)])[0],l4=L2([(572,480)])[0]).items()}; BODY['g']['hip']=round(G['ground']-o[1],1)
c=lib['cat'].astype(np.float32); hh,ww=c.shape[:2]; m=np.zeros((hh,ww),np.float32); yy=np.arange(hh)[:,None]; m[:]=np.clip((98-yy)/16,0,1); 
hm=np.repeat(m.max(1,keepdims=True),ww,1); add('cat.head',c*np.dstack([np.ones((hh,ww))]*3+[hm]),(ww*.62,96),group='people'); add('cat.body',c*np.dstack([np.ones((hh,ww))]*3+[1-np.clip((74-np.repeat(yy,ww,1))/14,0,1)]),(ww*.5,hh-3),group='people'); BODY['cat']={'neck':[round(ww*.12,1),round(hh-3-96,1)]}
# ================= props =================
SKIP=set('couple jogger dogwalker worker cat flock pillars timing bus2 tlight'.split())
for k,v in lib.items():
    if k in SKIP: continue
    if k.startswith('fac') or k in('tower',): grp='city'
    elif k.startswith('tree') or k in('clock','towercrane','station','stadium','bigfountain','suspension','wheel','pavilion'): grp='city'
    else: grp='prop'
    v=v.astype(np.float32)
    if k=='towercrane': v=v.copy(); v[int(v.shape[0]*.345):,int(v.shape[1]*.62):]=0
    add(k,v,scale=.8 if k in('tree0',) else 1.,group=grp)
pl=cv2.imread(S+'park_lamp.png',-1).astype(np.float32); add('parklamp',pl,scale=.42,group='prop'); add('gate',lib['gate'].astype(np.float32),group='prop')
c=lib['flock'].astype(np.float32); add('flock',c,group='prop')
# the hoist without its rope end, the crane hook alone
hk=lib['towercrane'].astype(np.float32); q=hk.copy(); q[:, :int(hk.shape[1]*.70)]=0; q[:int(hk.shape[0]*.34)]=0; add('hook',q,group='prop')
for k,v in items.items():
    big=k in('gown','drape','easel','cake','plinth','basket'); add(k,v.astype(np.float32),scale=.5 if k.startswith(('eye','lid','mad','shut','x')) and len(k)<7 else .8 if big or k.startswith('splat') else .62 if k not in('glow','ring','disc','shadow','puff','streak') else 1.,group='item')
# ================= pack =================
def pack(names,W=2048):
    names=sorted(names,key=lambda n:-SP[n]['im'].shape[0]); sky=[(0,0,W)]; pos={}; H=0
    for n in names:
        h,w=SP[n]['im'].shape[:2]; w+=4; h+=4; best=None
        for i in range(len(sky)):
            x=sky[i][0]
            if x+w>W: continue
            y=0; j=i; rem=w
            while rem>0: y=max(y,sky[j][1]); rem-=sky[j][2]; j+=1
            if best is None or y<best[0]: best=(y,x,i)
        y,x,i=best; pos[n]=(x+2,y+2); H=max(H,y+h); new=[]; x1=x+w
        for sx,sy,sw in sky:
            if sx+sw<=x or sx>=x1: new.append((sx,sy,sw)); continue
            if sx<x: new.append((sx,sy,x-sx))
            if sx+sw>x1: new.append((x1,sy,sx+sw-x1))
        new.append((x,y+h,w)); new.sort(); m=[]
        for s in new:
            if m and m[-1][1]==s[1]: m[-1]=(m[-1][0],s[1],m[-1][2]+s[2])
            else: m.append(s)
        sky=m
    return pos,H
used=None
if os.path.exists('art/used.txt') and '--all' not in sys.argv: used=set(open('art/used.txt').read().split())
G2={'A':('bird','people','item'),'B':('prop',),'C':('city',)}; META={}; QUAL=int(os.environ.get('Q','80'))
sizes={}
for a,grps in G2.items():
    ns=[n for n,d in SP.items() if d['group'] in grps and (used is None or n in used)]; pos,H=pack(ns); H=(H+3)//4*4; im=np.zeros((H,2048,4),np.uint8); im[...,:3]=60
    for n in ns:
        x,y=pos[n]; q=SP[n]['im']; h,w=q.shape[:2]; im[y:y+h,x:x+w]=q; d=SP[n]; e=[ord(a)-65,x,y,w,h,d['w'],d['h']]; 
        if 'piv' in d: e+=[round(v,1) for v in d['piv']]
        if 'j2' in d: e+=[round(v,1) for v in d['j2']]
        META[n]=e
    cv2.imwrite(f'art/out/{a}.webp',im,[cv2.IMWRITE_WEBP_QUALITY,QUAL]); sizes[a]=(im.shape[:2],os.path.getsize(f'art/out/{a}.webp')); cv2.imwrite(f'shots/atlas{a}.jpg',cv2.resize((im[...,:3]*(im[...,3:]/255.)+np.array((150,120,100))*(1-im[...,3:]/255.)).astype(np.uint8),(1024,H//2),interpolation=cv2.INTER_AREA))
json.dump(dict(sp=META,body=BODY,h={a:sizes[a][0][0] for a in sizes}),open('art/out/atlas.json','w'),separators=(',',':'))
# ================= sky and skyline =================
sk=cv2.imread(S+'sky_dusk_seamless.png'); print('sky',sk.shape); cv2.imwrite('art/out/sky.webp',cv2.resize(sk,(1280,720),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,82])
cs=cv2.imread(S+'city_sunset.png'); q=cs[330:]; q=np.hstack([q]); print('skyline',q.shape); cv2.imwrite('art/out/line.webp',q,[cv2.IMWRITE_WEBP_QUALITY,82])
for n in('sky','line'): sizes[n]=os.path.getsize(f'art/out/{n}.webp')
print(sizes,len(META),'total KB',sum((v[1] if isinstance(v,tuple) else v) for v in sizes.values())//1024)
