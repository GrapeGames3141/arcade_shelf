"""Small things the original set never had: food, hats, splats, plasters, umbrella. Drawn, then brushed to sit beside the paintings."""
import cairocffi as C,cv2,numpy as np,math,pickle,random
from paths import S
PI=math.pi; I={}; INK=(.075,.07,.095); RIM=(1,.83,.58)
def hx(h): return ((h>>16&255)/255,(h>>8&255)/255,(h&255)/255)
def mix(a,b,t): return tuple(x+(y-x)*t for x,y in zip(a,b))
class P:
    def __init__(s,w,h): s.w,s.h=w,h; s.sf=C.ImageSurface(C.FORMAT_ARGB32,w,h); s.c=C.Context(s.sf); s.c.set_line_join(C.LINE_JOIN_ROUND); s.c.set_line_cap(C.LINE_CAP_ROUND)
    def path(s,pts,closed=True):
        c=s.c; c.new_path()
        if callable(pts): pts(c); return
        c.move_to(*pts[0]); i=1
        while i<len(pts):
            p=pts[i]
            if len(p)==6: c.curve_to(*p)
            else: c.line_to(*p)
            i+=1
        if closed: c.close_path()
    def shape(s,pts,col,ink=5,rim=1,lo=.55,hi=.22,ang=.9,closed=True):
        """filled form: warm light from the upper left, cool shade lower right, dark outline, thin rim light"""
        c=s.c; col=hx(col) if isinstance(col,int) else col; s.path(pts,closed); x0,y0,x1,y1=c.path_extents(); L=max(x1-x0,y1-y0); cx,cy=(x0+x1)/2,(y0+y1)/2; dx,dy=math.cos(ang)*L*.55,math.sin(ang)*L*.55
        g=C.LinearGradient(cx-dx,cy-dy,cx+dx,cy+dy); g.add_color_stop_rgb(0,*mix(col,(1,.93,.78),hi)); g.add_color_stop_rgb(.45,*col); g.add_color_stop_rgb(1,*mix(col,(.09,.07,.16),lo)); c.set_source(g); c.fill_preserve()
        if rim:
            c.save(); c.clip_preserve(); c.set_source_rgba(*RIM,.75*rim); c.set_line_width(ink*2+7); 
            c.push_group(); c.stroke(); s.path(pts,closed); c.translate(5,6); s.path(pts,closed); c.set_operator(C.OPERATOR_DEST_OUT); c.set_source_rgba(0,0,0,1); c.fill(); gg=c.pop_group(); c.set_source(gg); c.paint(); c.restore(); s.path(pts,closed)
        if ink: c.set_source_rgb(*INK); c.set_line_width(ink); c.stroke()
        c.new_path()
    def ell(s,x,y,rx,ry,col,a=0,**k):
        def f(c): c.save(); c.translate(x,y); c.rotate(a); c.scale(rx,ry); c.new_sub_path(); c.arc(0,0,1,0,2*PI); c.close_path(); c.restore()
        s.shape(f,col,**k)
    def line(s,pts,col,w,ink=0):
        c=s.c; col=hx(col) if isinstance(col,int) else col
        if ink: s.path(pts,False); c.set_source_rgb(*INK); c.set_line_width(w+ink*2); c.stroke()
        s.path(pts,False); c.set_source_rgb(*col); c.set_line_width(w); c.stroke()
    def out(s,brush=1.):
        b=np.frombuffer(s.sf.get_data(),np.uint8).reshape(s.h,s.sf.get_stride()//4,4)[:,:s.w].astype(np.float32); a=b[...,3:]; rgb=np.where(a>0,b[...,:3]*255/np.maximum(a,1),0); im=np.dstack([rgb,a[...,0]])
        if brush: im=paint(im,brush)
        return im
rng=np.random.default_rng(5)
def kuwahara(c,r=3):
    c=c.astype(np.float32); k=2*r+1; best=None; bv=None
    m=cv2.blur(c,(r+1,r+1)); m2=cv2.blur((c*c).sum(2),(r+1,r+1)); v=m2-(m*m).sum(2); d=(r+1)//2
    for sx in(-d,d):
        for sy in(-d,d):
            mm=np.roll(m,(sy,sx),(0,1)); vv=np.roll(v,(sy,sx),(0,1))
            if best is None: best,bv=mm.copy(),vv.copy()
            else: q=vv<bv; best[q]=mm[q]; bv[q]=vv[q]
    return best
def paint(im,k=1.):
    h,w=im.shape[:2]; n=rng.normal(0,1,(h,w)).astype(np.float32); ker=np.zeros((13,13),np.float32); cv2.line(ker,(1,11),(11,1),1,1); ker/=ker.sum(); st=cv2.filter2D(cv2.GaussianBlur(n,(0,0),.8),-1,ker); st/=st.std()+1e-6; bl=cv2.GaussianBlur(n,(0,0),9); bl/=bl.std()+1e-6
    rgb=im[...,:3]*(1+(.055*st+.05*bl)[...,None]*k); a=im[...,3:]; pm=rgb*(a>8); q=kuwahara(pm,3); inn=cv2.erode((a[...,0]>250).astype(np.uint8),np.ones((5,5)))[...,None]; o=im.copy(); o[...,:3]=np.clip(np.where(inn>0,q*.8+rgb*.2,rgb),0,255); return o
def save(n,p,b=1.): I[n]=p.out(b) if isinstance(p,P) else p
# ---------- food ----------
p=P(256,170); p.shape([(20,96),(24,52,70,44,128,44),(190,44,234,54,238,96),(236,140,190,152,128,152),(60,152,22,140,20,96)],0xd9964a)
p.shape([(8,92),(10,66,40,64,64,72),(120,58,190,60,214,74),(236,62,252,76,248,94),(246,112,228,116,212,106),(160,120,90,120,52,108),(28,116,8,112,8,92)],0xb8462c)
for x,y,r in((62,84,20),(96,76,22),(132,80,23),(168,76,20),(196,88,16)): p.ell(x,y,r,r*.72,0x6e2a18,ink=0,rim=0)
p.line([(46,86),(60,66,70,66,80,86),(92,104,104,102,112,82),(122,62,134,64,142,84),(152,104,164,100,172,82),(182,66,196,68,206,86)],0xf6c53a,9,ink=2.5)
p.shape([(16,108),(60,128,190,128,240,106),(242,146,196,160,128,160),(58,160,14,146,16,108)],0xe8ac5c); save('hotdog',p)
p=P(256,170); p.c.translate(128,86); p.c.rotate(-.22); p.c.translate(-128,-86); p.shape([(22,54),(80,36,180,36,226,56),(246,70,246,104,226,116),(180,136,80,136,22,118),(8,104,8,68,22,54)],0xe9c48a)
for x,y,c_ in((226,70,0x5f9a3a),(232,88,0xb5432b),(224,102,0x5f9a3a),(236,78,0xf0d9a0)): p.ell(x,y,11,10,c_,ink=2,rim=0)
for x,y in((60,62),(98,92),(126,60),(150,104),(178,72)): p.ell(x,y,8,4,0xb77f42,ink=0,rim=0)
p.shape([(12,60),(60,44,104,40,124,40),(112,60),(126,76),(112,96),(124,132),(80,134,40,126,14,116),(4,96,4,76,12,60)],0xc3cad3,hi=.6)
p.line([(40,58),(52,80),(44,110)],0x8f98a6,3); p.line([(78,52),(86,86),(76,122)],0x8f98a6,3); save('burrito',p)
p=P(190,230)
for i,(x,y,a) in enumerate([(52,40,-.2),(74,20,-.08),(96,30,.02),(118,14,.1),(140,36,.22),(64,54,-.1),(108,48,.06),(86,44,0),(130,56,.16)]):
    p.c.save(); p.c.translate(x,y); p.c.rotate(a); p.shape([(-9,0),(9,0),(9,120),(-9,120)],[0xf2c04a,0xe5a935,0xf6d070][i%3],ink=4,rim=.5); p.c.restore()
p.shape([(26,96),(60,116,130,116,164,96),(146,220),(44,220)],0xc23a2b); p.shape([(66,109),(84,112),(86,220),(72,220)],0xf3ead8,ink=0,rim=0,lo=.3); p.shape([(106,112),(126,109),(120,220),(104,220)],0xf3ead8,ink=0,rim=0,lo=.3); save('fries',p)
p=P(220,190); p.ell(110,102,96,74,0xc98238); p.shape(lambda c:(c.move_to(20,96),c.curve_to(22,30,198,30,200,96),c.curve_to(196,116,184,104,174,118),c.curve_to(160,140,150,112,134,126),c.curve_to(112,146,96,116,78,128),c.curve_to(58,142,50,108,36,118),c.curve_to(24,118,20,108,20,96),c.close_path()),0xd9698c,ink=3)
p.ell(110,88,28,17,0x5a3016,ink=4,rim=0); 
for i in range(16):
    a=i*2.4; r=48+(i*13)%28; x,y=110+math.cos(a)*r*1.02,78+math.sin(a)*r*.52
    if y<108: p.line([(x-5,y-3),(x+5,y+3)] if i%2 else [(x-4,y+4),(x+4,y-4)],[0xfff1c9,0x56b3c4,0xf3c33c,0xffffff][i%4],5)
save('donut',p)
p=P(250,160); p.shape([(18,140),(30,30,120,8,150,18),(210,24,240,90,240,140)],0xd99a35,lo=.6)
for i in range(9): p.ell(34+i*24,(118-math.sin((i+.6)/9.6*PI)*88),17,14,[0x5e9a34,0x7a2f1a,0xc9402c][i%3],ink=2.5,rim=.3)
p.shape([(8,148),(16,50,100,24,128,28),(190,30,228,96,232,148)],0xeab04a); 
for x,y in((60,110),(100,80),(140,104),(172,82),(120,130),(190,122)): p.ell(x,y,5,3,0xb87a28,ink=0,rim=0)
save('taco',p)
p=P(230,210); p.shape([(20,34),(80,4,160,6,214,40),(112,200)],0xe9a93f); p.shape([(12,40),(60,-2,170,-4,222,46),(214,64),(160,30,80,28,22,60)],0xb8702e)
for x,y in((86,72),(140,70),(112,118)): p.ell(x,y,18,15,0xa8321f,ink=2.5,rim=.5)
for x,y in((112,58),(160,92),(96,146)): p.ell(x,y,7,5,0x4f7d2e,ink=0,rim=0)
p.shape([(150,108),(166,104),(160,150),(152,162),(146,148)],0xf3c65c,ink=3); save('pizza',p)
p=P(160,250); p.shape([(40,118),(122,118),(82,242)],0xc98b45)
for a in range(3): p.line([(52+a*18,122),(80+a*8,196)],0x8d5a26,3); p.line([(112-a*18,122),(84-a*8,196)],0x8d5a26,3)
p.ell(80,92,48,38,0xe58aa2); p.ell(82,54,38,34,0xf2e3c4); p.ell(84,18,13,13,0xc22c2c); save('icecream',p)
p=P(250,190); p.shape([(16,128),(120,164),(236,120),(236,146),(122,186),(14,152)],0xc98f4c); p.shape([(10,112),(60,132,90,120,122,146),(160,124,200,134,242,104),(238,128),(120,168),(12,134)],0x6fa03c,ink=3); p.shape([(14,102),(122,136),(238,96),(238,112),(122,152),(14,118)],0xd77a68,ink=3); p.shape([(14,92),(122,126),(238,86),(212,112),(196,108),(122,140),(96,134),(84,146),(60,122),(14,106)],0xf1bd3f,ink=3)
p.shape([(12,82),(20,64,110,22,132,24),(150,24,236,62,240,76),(238,92),(122,122),(14,96)],0xe3b273); p.shape([(12,82),(20,64,110,22,132,24),(150,24,236,62,240,76),(122,108)],0xecc88f,ink=3); save('sandwich',p)
p=P(330,110); p.c.translate(165,56); p.c.rotate(-.08); p.shape([(-156,6),(-150,-30,-60,-36,0,-36),(80,-36,150,-30,156,0),(152,30,60,38,0,38),(-80,38,-152,34,-156,6)],0xc98238)
for i in range(6): x=-112+i*42; p.shape([(x,-26),(x+26,-20,x+30,0,x+22,20),(x+10,10,x+2,-8,x,-26)],0xeec07a,ink=2.5,rim=0)
save('baguette',p)
p=P(240,170); p.shape([(12,122),(228,122),(212,158),(28,158)],0x2f2a35); 
for x in(72,168): p.shape([(x-46,70),(x+46,70),(x+46,112),(x+30,130,x-30,130,x-46,112)],0x1e3030,ink=4); p.ell(x,68,46,24,0xf2efe4,ink=4); p.ell(x,67,20,10,0xe2683f,ink=2,rim=0)
save('sushi',p)
def basket():
    p=P(320,270); p.line([(70,130),(74,8,246,8,250,130)],0x8a5426,16,ink=5); p.ell(214,96,40,30,0xd9698c); p.ell(214,90,12,7,0x5a3016,ink=2,rim=0); p.c.save(); p.c.translate(120,92); p.c.rotate(-.7); p.shape([(-70,-18),(60,-22,80,-10,80,2),(76,18,40,22,-70,20)],0xd0914a); p.c.restore()
    p.shape([(26,124),(294,124),(272,254),(48,254)],0xa9713a)
    for r in range(5):
        for k in range(12):
            x=40+k*20.5+(r%2)*9; y=150+r*22
            if 44+r*4<x<272-r*4: p.line([(x-7,y),(x+7,y)],[0xd19a58,0x7e4f22][(k+r)%2],9)
    p.shape([(18,112),(302,112),(296,140),(270,170),(240,140),(206,172),(170,140),(134,172),(100,140),(60,168),(24,140)],0xe9e2d3)
    for x in range(36,300,44): p.shape([(x,116),(x+20,116),(x+20,138),(x,138)],0xb8382f,ink=0,rim=0)
    return p
save('basket',basket())
p=P(270,270); p.c.translate(50,4); p.line([(84,150),(84,250)],0x8a5426,15,ink=4)
for i in range(17):
    a=-PI/2+(i-8)*.27+random.Random(i).uniform(-.08,.08); r=100+(i*37)%28; c_=[0x8fa0ba,0xb9c4d6,0x6f7f9c][i%3]; p.shape([(84,150),(84+math.cos(a-.22)*r*.6,150+math.sin(a-.22)*r*.6,84+math.cos(a-.12)*r,150+math.sin(a-.12)*r,84+math.cos(a)*r,150+math.sin(a)*r),(84+math.cos(a+.12)*r,150+math.sin(a+.12)*r,84+math.cos(a+.22)*r*.6,150+math.sin(a+.22)*r*.6,84,150)],c_,ink=3,rim=.5)
p.ell(84,152,17,12,0xc9913a,ink=4); save('duster',p)
# ---------- hats and faces ----------
p=P(200,170); p.ell(100,140,92,20,0x23222c); p.shape([(48,136),(40,20),(80,8,120,8,160,20),(152,136),(120,148,80,148,48,136)],0x2b2a36); p.shape([(46,108),(80,122,120,122,154,108),(152,134),(120,146,80,146,48,134)],0x9c2f2c,ink=3); save('tophat',p)
p=P(210,130); p.shape([(18,72),(30,14,150,4,188,52),(180,84),(120,96,60,96,26,88)],0x27345a); p.shape([(26,74),(80,92,130,90,186,68),(186,86),(130,106,70,104,26,94)],0x17182a,ink=3); p.shape([(110,98),(150,98,184,84,192,78),(214,96,198,112,176,114),(150,118,124,112,110,98)],0x15151d); p.ell(150,54,13,15,0xd9a83a,ink=3); save('peaked',p)
p=P(220,130); p.ell(110,96,102,24,0x3a2f2a); p.shape([(48,94),(46,26,90,10,112,26),(140,8,176,30,172,94),(130,108,86,108,48,94)],0x4a3c34); p.shape([(46,78),(90,94,130,94,174,78),(173,96),(130,110,88,110,47,96)],0x16151c,ink=2); save('fedora',p)
p=P(240,120); p.ell(120,88,112,24,0xd8b06a); p.shape([(66,86),(66,30,174,30,174,86),(140,98,100,98,66,86)],0xe3c081); p.shape([(64,70),(100,84,140,84,176,70),(176,86),(140,100,100,100,64,86)],0xb23a4a,ink=2); p.ell(176,72,14,12,0xd9566a,ink=3); save('sunhat',p)
p=P(190,120)
for i,(x,y) in enumerate([(40,66),(72,42),(108,38),(142,58),(94,72)]): p.c.save(); p.c.translate(x,y); p.c.rotate(-.5+i*.24); p.shape([(-26,-14),(26,-14),(26,14),(-26,14)],[0xd9698c,0x6aa9b8,0xd9698c,0xe0b04a,0x6aa9b8][i],ink=4); [p.line([(-16+k*10,-12),(-16+k*10,12)],0xf4e3d0,2) for k in range(4)]; p.c.restore()
save('curlers',p)
p=P(200,120); p.line([(8,30),(60,38)],0x17161d,7); p.ell(88,42,32,28,0xdfe8ee,ink=8,lo=.2); p.ell(156,44,28,26,0xdfe8ee,ink=8,lo=.2); p.shape([(112,84),(140,60,156,70,166,78),(176,66,190,70,196,60),(196,92,176,100,160,92),(140,106,116,100,112,84)],0x3a231a); save('disguise',p)
p=P(200,90); p.line([(8,24),(70,24)],0x17161d,9); p.shape([(56,18),(120,14),(116,54,100,68,84,66),(62,62,54,40,56,18)],0x1b1b26,ink=5); p.shape([(126,14),(186,18),(186,48,172,64,156,64),(138,62,128,44,126,14)],0x1b1b26,ink=5); p.line([(70,28),(84,26)],0x9fc3d8,5); p.line([(140,26),(154,26)],0x9fc3d8,5); save('shades',p)
p=P(150,70); p.shape([(6,40),(30,4,58,14,74,26),(92,12,122,6,144,38),(128,34,122,46,104,50),(86,54,78,44,74,40),(68,48,56,56,42,50),(26,48,20,36,6,40)],0xb9b2a8); save('tache',p)
p=P(200,250); p.c.push_group(); p.shape([(60,20),(110,4,150,10,160,34),(176,120,190,190,196,240),(150,246,60,250,10,236),(30,160,40,80,60,20)],0xf4f2ee,ink=3,lo=.25); g=p.c.pop_group(); p.c.set_source(g); p.c.paint_with_alpha(.72); [p.ell(74+i*22,24-abs(i-1.5)*3,11,11,[0xf3d9df,0xffffff][i%2],ink=3) for i in range(4)]; save('veil',p)
p=P(200,110); p.shape([(20,70),(6,20,90,2,140,14),(196,24,196,70,170,84),(120,96,60,96,20,70)],0x8c2b30); p.line([(116,14),(120,4)],0x8c2b30,7,ink=3); save('beret',p)
p=P(230,120); p.shape([(30,30),(100,2,170,10,210,44),(196,96),(150,112,70,112,34,92)],0x7a4a2c); p.line([(34,58),(100,40,160,40,206,58)],0x4b2a17,6); save('towelcap',p)
# towel cape, napkin, plaster, bandage
p=P(300,170); p.shape([(292,40),(230,10,190,60,140,34),(90,10,60,40,8,20),(30,60,10,90,22,140),(70,120,110,160,160,136),(210,116,250,130,292,92)],0xd97c78); [p.line([(20+k*8,34+k*22),(90+k*4,54+k*22,170,48+k*20,284,48+k*14)],0xf0b8a8,6) for k in(1,3)]; save('cape',p)
p=P(190,150); p.shape([(178,20),(150,8,120,20,100,14),(60,8,30,30,6,24),(26,60,18,90,30,134),(70,112,110,140,140,108),(160,86,176,60,184,40)],0xe9e2d3,ink=4)
p.c.save(); p.path([(178,20),(150,8,120,20,100,14),(60,8,30,30,6,24),(26,60,18,90,30,134),(70,112,110,140,140,108),(160,86,176,60,184,40)]); p.c.clip()
for k in range(-2,9): p.line([(k*26,0),(k*26+24,150)],(.72,.2,.17),9); p.line([(0,k*24),(190,k*24-10)],(.72,.2,.17),7)
p.c.restore(); p.path([(178,20),(150,8,120,20,100,14),(60,8,30,30,6,24),(26,60,18,90,30,134),(70,112,110,140,140,108),(160,86,176,60,184,40)]); p.c.set_source_rgb(*INK); p.c.set_line_width(5); p.c.stroke(); save('napkin',p)
p=P(150,150); p.c.translate(75,75)
for a in(.78,-.78): p.c.save(); p.c.rotate(a); p.shape(lambda c:(c.new_sub_path(),c.arc(-44,0,20,PI/2,PI*1.5),c.arc(44,0,20,-PI/2,PI/2),c.close_path()),0xe6b98a,ink=5); p.shape([(-17,-14),(17,-14),(17,14),(-17,14)],0xf3dcbc,ink=0,rim=0,lo=.2); [p.ell(s*(32+k*12),j*8,2.4,2.4,0xb98a5c,ink=0,rim=0) for s in(1,-1) for k in(0,1) for j in(1,-1)]; p.c.restore()
save('plaster',p)
p=P(220,140); p.shape([(14,84),(60,30,150,10,204,40),(210,70),(160,48,80,70,24,116)],0xe8e2d4); p.line([(24,96),(80,52,150,38,204,52)],0xb8b0a0,3); p.shape([(20,90),(4,110),(10,130),(26,120),(34,104)],0xe8e2d4,ink=4); p.shape([(100,34),(126,30),(128,56),(102,60)],0xb8382f,ink=0,rim=0); save('bandage',p)
# ---------- splats, feathers, effects ----------
def splatter(seed,n=11,drip=True):
    r=random.Random(seed); p=P(256,256); pts=[]; DR=[(72+k*54+r.uniform(-8,8),r.uniform(20,72),r.uniform(9,13)) for k in range(3)]
    for i in range(n*2): a=i/(n*2)*2*PI; rr=(74 if i%2 else 104)*r.uniform(.82,1.14); pts.append((128+math.cos(a)*rr,112+math.sin(a)*rr*.82))
    def f(c):
        m=lambda a,b:((a[0]+b[0])/2,(a[1]+b[1])/2); q=m(pts[-1],pts[0]); c.move_to(*q)
        for i in range(len(pts)): a=pts[i]; b=m(a,pts[(i+1)%len(pts)]); u=c.get_current_point(); c.curve_to(u[0]+(a[0]-u[0])*.67,u[1]+(a[1]-u[1])*.67,b[0]+(a[0]-b[0])*.67,b[1]+(a[1]-b[1])*.67,b[0],b[1])
        c.close_path()
        if drip:
            for x,L,w in DR: c.new_sub_path(); c.move_to(x-w*1.5,120); c.line_to(x+w*1.5,120); c.line_to(x+w*.8,150); c.line_to(x+w,150+L); c.arc(x,150+L,w,0,PI); c.line_to(x-w*.8,150); c.close_path()
    c=p.c; c.push_group(); f(c); c.set_fill_rule(C.FILL_RULE_WINDING); c.set_source_rgb(*INK); c.set_line_width(11); c.stroke(); f(c); g=C.LinearGradient(60,20,200,230); g.add_color_stop_rgb(0,1,.985,.93); g.add_color_stop_rgb(.55,.93,.92,.88); g.add_color_stop_rgb(1,.70,.72,.76); c.set_source(g); c.fill(); g=c.pop_group(); c.set_source(g); c.paint()
    for k in range(4): c.save(); c.translate(150+k*9+r.uniform(-6,6),96+k*13+r.uniform(-5,5)); c.rotate(.9); c.scale(r.uniform(5,13),r.uniform(3,6)); c.arc(0,0,1,0,2*PI); c.restore(); c.set_source_rgba(.50,.52,.42,.62); c.fill()
    for k in range(3): x=74+k*50; c.set_source_rgba(.60,.62,.70,.45); c.set_line_width(7); c.new_path(); c.arc(x,150-k*6,26,.3,1.9); c.stroke()
    c.set_source_rgba(1,1,1,.95); c.set_line_width(9); c.new_path(); c.arc(118,104,70,PI*1.08,PI*1.42); c.stroke(); return p
for i in range(3): save('splat%d'%i,splatter(20+i*7),.7)
p=splatter(77,9,False); save('blob',p,.7)
p=P(230,130); p.shape([(8,66),(60,54,100,10,160,12),(206,14,222,44,222,66),(222,92,200,118,160,118),(100,118,60,78,8,66)],0xf1eee4,lo=.35); p.ell(166,72,26,15,0x5d6650,ink=0,rim=0); p.ell(148,42,24,9,0xffffff,a=-.3,ink=0,rim=0,lo=0); save('poo',p,.7)
def feather(col,bar=None):
    p=P(250,90); f=[(10,48),(60,10,150,4,220,30),(240,40,240,50,220,56),(150,86,60,84,10,48)]; p.shape(f,col,ink=4); 
    if bar: p.c.save(); p.path(f); p.c.clip(); [p.shape([(x,0),(x+14,0),(x+4,90),(x-10,90)],bar,ink=0,rim=0) for x in(70,110,150,190)]; p.c.restore()
    [p.line([(x,46),(x+26,46+s*24)],mix(hx(col),(.1,.1,.15),.4),1.6) for x in range(40,200,15) for s in(1,-1)]; p.line([(2,50),(80,42,160,42,226,44)],0xe9dfc8,4); return p
save('featherP',feather(0x7d879b)); save('featherW',feather(0xe3dfd6)); save('featherF',feather(0x4a5266,0x9d968c)); save('featherC',feather(0xe9c792,0x4a3a30))
p=P(160,160); pts=[]; 
for i in range(10): a=-PI/2+i*PI/5; r_=74 if i%2==0 else 33; pts.append((80+math.cos(a)*r_,82+math.sin(a)*r_))
p.shape(pts,0xf2b431); save('star',p)
p=P(200,190); p.shape([(100,176),(10,110,2,60,20,34),(44,4,86,12,100,46),(114,12,158,4,180,34),(198,60,190,110,100,176)],0xc2342e); save('heart',p)
def soft(n,f): yy,xx=np.mgrid[0:n,0:n].astype(np.float32); r=np.hypot(xx-n/2+.5,yy-n/2+.5)/(n/2); a=np.clip(f(r),0,1)*255; return np.dstack([np.full((n,n,3),255,np.float32),a.astype(np.float32)])
I['glow']=soft(128,lambda r:np.exp(-r*r*4.2)*(1-np.clip(r,0,1)**4)); I['ring']=soft(192,lambda r:np.clip(1-np.abs(r-.84)/.10,0,1)**.6); I['disc']=soft(64,lambda r:np.clip((.93-r)/.06,0,1)); I['shadow']=soft(128,lambda r:np.clip(1.02-r,0,1)**1.3)
n=160; yy,xx=np.mgrid[0:n,0:n].astype(np.float32); no=cv2.GaussianBlur(rng.normal(0,1,(n,n)).astype(np.float32),(0,0),9); no/=no.std(); r=np.hypot(xx-80,yy-80)/80+no*.09; a=np.clip((.86-r)/.34,0,1); sh=np.clip(.86+no*.05-(yy-80)/80*.12-(xx-80)/80*.06,0,1); I['puff']=np.dstack([sh*245,sh*250,sh*255,a*235]).astype(np.float32)
p=P(64,200)
g=C.LinearGradient(0,0,0,200); g.add_color_stop_rgba(0,1,1,1,0); g.add_color_stop_rgba(.8,1,1,1,.8); g.add_color_stop_rgba(1,1,1,1,0); p.c.set_source(g); p.path([(32,0),(38,150),(32,200),(26,150)]); p.c.fill(); save('streak',p,0)
# ---------- umbrella (grey, tinted in the game), kite, rocket, props ----------
p=P(320,190); p.line([(160,20),(160,8)],0x2a2a33,8,ink=2); p.shape([(8,164),(14,70,90,18,160,18),(230,18,306,70,312,164),(292,140,262,140,242,164),(220,138,188,138,160,164),(134,138,100,138,78,164),(58,140,28,140,8,164)],0xd9d9d9,lo=.5); 
for x,k in((78,120),(242,200)): p.line([(160,20),(k,60,x,100,x,162)],0x55555f,4)
p.line([(160,20),(160,160)],0x55555f,4); save('umbrella',p)
p=P(200,260); p.shape([(100,8),(188,100),(100,250),(12,100)],0xc0392f); p.shape([(100,8),(188,100),(100,100)],0xe2b03a,ink=3); p.shape([(100,250),(12,100),(100,100)],0x2f5f7d,ink=3); p.line([(100,8),(100,250)],0x3a2a20,5); p.line([(12,100),(188,100)],0x3a2a20,5); save('kite',p)
p=P(290,120); p.shape([(60,30),(200,26,240,40,280,60),(240,80,200,94,60,90)],0xb8382f); p.shape([(110,28),(140,28),(140,93),(110,92)],0xe9e2d3,ink=3); p.shape([(60,30),(20,6),(40,58),(18,112),(60,90)],0x3b4458); p.ell(196,58,14,13,0x9fc3d8,ink=4); p.line([(60,38),(60,84)],0x17161d,8); save('rocket',p)
p=P(110,150); p.shape([(22,40),(88,40),(80,140),(30,140)],0xe9e2d3); p.shape([(25,72),(85,72),(82,112),(28,112)],0x7a4a2c,ink=2); p.shape([(16,24),(94,24),(92,42),(18,42)],0x3a2f2a); save('cup',p)
p=P(90,150); p.shape(lambda c:(c.new_sub_path(),c.arc(22,20,14,PI,PI*1.5),c.arc(68,20,14,-PI/2,0),c.arc(68,130,14,0,PI/2),c.arc(22,130,14,PI/2,PI),c.close_path()),0x20222c); p.shape([(18,22),(72,22),(72,118),(18,118)],0x7fc4d8,ink=2,rim=0,lo=.3); save('phone',p)
p=P(180,140); p.shape([(12,40),(50,40),(62,16),(118,16),(130,40),(168,40),(168,128),(12,128)],0x24242e); p.ell(92,84,36,36,0x4a5266,ink=6); p.ell(92,84,20,20,0x16202c,ink=3,rim=0); p.ell(84,74,7,6,0xbfe0ee,ink=0,rim=0); p.shape([(132,50),(156,50),(156,64),(132,64)],0xe9e2d3,ink=2,rim=0); save('camera',p)
p=P(200,220)
for i in range(6): a=-1.57+(i-2.5)*.3; p.shape([(100,150),(100+math.cos(a-.2)*60,150+math.sin(a-.2)*60,100+math.cos(a)*90,150+math.sin(a)*90,100+math.cos(a)*110,150+math.sin(a)*110),(100+math.cos(a+.2)*80,150+math.sin(a+.2)*80,100,150,100,150)],0x4f7d3a,ink=3,rim=.3)
for x,y,c_ in((60,64,0xe58aa2),(100,44,0xf3ead8),(140,64,0xe58aa2),(78,96,0xf3ead8),(122,96,0xd9566a),(100,76,0xe58aa2)): p.ell(x,y,24,22,c_,ink=4); p.ell(x,y,9,8,mix(hx(c_),(.4,.1,.1),.35),ink=0,rim=0)
p.shape([(84,140),(116,140),(110,214),(90,214)],0xe9e2d3); save('bouquet',p)
p=P(250,330); p.shape([(96,8),(154,8),(170,60,210,220,240,312),(180,330,70,330,10,312),(40,220,80,60,96,8)],0xf1eee6,lo=.35); [p.line([(125+(k-2)*10,24),(125+(k-2)*22,140,125+(k-2)*34,220,125+(k-2)*46,312)],0xc4c0be,4) for k in range(5)]; save('gown',p)
p=P(240,330)
for i,(w,y) in enumerate([(108,250),(78,170),(48,98)]): p.shape([(120-w,y),(120+w,y),(120+w,y+66),(120+w*.5,y+80,120-w*.5,y+80,120-w,y+66)],0xf0e6da); p.ell(120,y,w,16,0xf7f0e6,ink=4); [p.ell(120-w+10+k*(2*w-20)/(6-i),y+10+(k%2)*5,9,8,0xe58aa2,ink=2,rim=.3) for k in range(7-i)]
p.shape([(104,40),(116,40),(118,86),(100,86)],0x20222c,ink=3); p.ell(110,32,9,9,0xd9a27c,ink=3); p.shape([(126,44),(138,44),(146,86),(120,86)],0xffffff,ink=3); p.ell(132,34,9,9,0xd9a27c,ink=3); save('cake',p)
p=P(260,360); [p.line(l,0x8a5a30,13,ink=4) for l in([(130,20),(130,60)],[(60,350),(110,70)],[(200,350),(150,70)],[(130,60),(138,300)])]; p.shape([(26,64),(234,64),(234,232),(26,232)],0xf3ead8); p.line([(18,240),(242,240)],0x8a5a30,16,ink=4); save('easel',p)
cs=cv2.imread(S+'city_sunset.png')[300:860,200:900]; q=I['easel']; pic=cv2.resize(cs,(184,146),interpolation=cv2.INTER_AREA).astype(np.float32); q[76:222,38:222,:3]=kuwahara(pic,5)
p=P(330,170); p.shape([(40,40),(290,40),(300,160),(30,160)],0x8b8274); p.shape([(18,18),(312,18),(306,46),(24,46)],0xa89e8c); p.shape([(16,146),(314,146),(322,168),(8,168)],0xa89e8c); p.shape([(84,64),(246,64),(246,130),(84,130)],0xc49a3f); save('plinth',p)
p=P(280,420); p.shape([(140,8),(190,10,210,60,216,110),(236,220,250,330,272,404),(240,416,220,392,196,410),(170,420,150,396,126,412),(100,420,80,396,54,410),(34,412,20,404,8,400),(34,300,46,200,62,110),(70,60,90,10,140,8)],0x8a2430); [p.line([(140,30),(130+k*18,140,120+k*34,260,140+k*48,396)],0x55131f,7) for k in(-2,-1,0,1,2)]; save('drape',p)
p=P(150,60); p.shape([(6,30),(40,6,60,10,76,30),(90,10,120,6,144,30),(120,54,90,50,76,30),(60,50,40,54,6,30)],0xb8382f); save('bowtie',p)
p=P(90,190); p.shape([(30,6),(60,6),(64,30),(78,140),(45,186),(12,140),(26,30)],0xb8382f); p.line([(26,32),(64,32)],0x5f1712,4); save('tie',p)
p=P(300,120); p.shape([(20,60),(60,20,140,14,180,24),(240,28,280,50,286,70),(240,108,60,116,20,60)],0xb8382f,ink=4); save('cushion',p)
# pigeon legs, open beak, sweat, mark
def leg():
    p=P(150,200); p.line([(70,4),(66,70),(74,150)],0xb5443f,15,ink=5); p.line([(66,8),(62,70),(69,146)],0xe08a7c,4)
    for q in([(74,150),(100,158),(136,172)],[(74,150),(92,170),(104,190)],[(74,150),(50,164),(22,170)]): p.line(q,0xb5443f,11,ink=4); p.line([q[-1],(q[-1][0]+(8 if q[-1][0]>74 else -8),q[-1][1]+3)],0x2a2528,6)
    [p.line([(62,y),(74,y+2)],0x7d2a28,3) for y in range(24,140,16)]; return p
save('leg',leg())
p=P(120,90); p.shape([(6,20),(60,10,96,22,114,34),(80,44,60,60,40,82),(24,66,8,44,6,20)],0x4a1518,ink=5,rim=0); p.shape([(28,40),(50,34,70,36,84,38),(66,48,54,60,42,70)],0xc85a5a,ink=0,rim=0); save('maw',p)
p=P(60,90); p.shape([(30,4),(40,30,56,44,56,60),(56,80,44,86,30,86),(16,86,4,80,4,60),(4,44,20,30,30,4)],0x9fd3ea); save('sweat',p)
# ---------- eyes from the big painted portraits ----------
def eyes():
    ic=cv2.imread(S+'pigeon_app_icon.png')[...,:3].astype(np.float32); pe=ic[230:480,430:680]; c0=(143,124) 
    fi=cv2.imread(S+'peregrine_app_icon.png').astype(np.float32); fe=fi[330:600,560:830]; c1=(150,133)
    def disc(src,c,r,n=128):
        m=np.float32([[n/2/r,0,n/2-c[0]*n/2/r],[0,n/2/r,n/2-c[1]*n/2/r]]); q=cv2.warpAffine(src,m,(n,n),flags=cv2.INTER_AREA,borderMode=cv2.BORDER_REPLICATE); yy,xx=np.mgrid[0:n,0:n].astype(np.float32); d=np.hypot(xx-n/2+.5,yy-n/2+.5)/(n/2); return np.dstack([q,np.clip((.985-d)/.03,0,1)*255])
    I['eyeP']=disc(pe,c0,61); I['eyeF']=disc(fe,c1,92)
    for nm,iris,ring in(('eyePw',0xe8571a,0x1a1822),('eyeFw',0xf0a51c,0x1a1822)):
        p=P(128,128); p.ell(64,64,60,60,0xf4f1e8,ink=7,rim=0,lo=.18); p.ell(64,64,27,27,iris,ink=3,rim=0,lo=.45); p.ell(64,64,9,9,0x08080c,ink=0,rim=0); p.ell(56,55,6,6,0xffffff,ink=0,rim=0,lo=0); I[nm]=p.out(.6)
    for nm,col in(('P',0x66738a),('F',0x333a4a)):
        c_=hx(col)
        p=P(140,140); p.c.arc(70,70,64,0,2*PI); p.c.clip(); p.shape([(0,0),(140,0),(140,64),(96,74,44,74,0,66)],c_,ink=0,rim=0,lo=.25); p.line([(0,66),(44,74,96,74,140,64)],INK,9); I['lid'+nm]=p.out(.8)
        p=P(140,140); p.c.arc(70,70,66,0,2*PI); p.c.clip(); p.shape([(0,0),(140,0),(140,66),(90,52,40,24,0,14)],c_,ink=0,rim=0,lo=.25); p.line([(0,14),(40,24,90,52,140,66)],INK,11); I['mad'+nm]=p.out(.8)
        p=P(140,140); p.ell(70,70,62,62,c_,ink=0,rim=0,lo=.25); p.line([(12,62),(40,96,100,96,128,62)],INK,10); I['shut'+nm]=p.out(.8)
        p=P(140,140); p.ell(70,70,62,62,0xf4f1e8,ink=7,rim=0,lo=.18); p.line([(40,40),(100,100)],INK,13); p.line([(100,40),(40,100)],INK,13); I['x'+nm]=p.out(.6)
eyes()
# helmets
hs=cv2.imread(S+'peregrine_helmet_sprite_sheet_magenta_v1.png').astype(np.float32); d=np.abs(hs-np.float32([255,0,255])).sum(2); al=np.clip((d-90)/160,0,1); n,lab,st,cen=cv2.connectedComponentsWithStats((al>.3).astype(np.uint8)); cells={}
for k in range(1,n):
    if st[k][4]>30: cells.setdefault((int(cen[k][1]/256),int(cen[k][0]/307.2)),[]).append(k)
for i in range(5):
    m=np.isin(lab,cells[(3,i)]); m=cv2.dilate(m.astype(np.uint8),np.ones((3,3)))>0; ys,xs=np.where(m); y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1; q=np.dstack([hs,al*255])[y0:y1,x0:x1].copy(); q[...,3]*=m[y0:y1,x0:x1]; e=q[...,3]<250; q[e,0]=np.minimum(q[e,0],q[e,1]*1.3+10); q[e,2]=np.minimum(q[e,2],q[e,1]*1.6+20); I['helm%d'%i]=q
from artlib import trim
O={}
for k,v in I.items(): O[k]=trim(np.clip(v,0,255).astype(np.uint8),2)[0] if k not in('glow','ring','disc','shadow','puff') and not k.startswith(('eye','lid','mad','shut','x')) else np.clip(v,0,255).astype(np.uint8)
pickle.dump(O,open('art/items.pkl','wb'))
if __name__=='__main__':
    cells=[]
    for k,v in O.items():
        h,w=v.shape[:2]; s=min(150/w,140/h,1.); q=cv2.resize(v,(max(1,int(w*s)),max(1,int(h*s))),interpolation=cv2.INTER_AREA); c=np.full((170,160,3),(150,120,100),np.uint8); a=q[...,3:]/255.; y=(150-q.shape[0])//2; x=(160-q.shape[1])//2; c[y:y+q.shape[0],x:x+q.shape[1]]=(q[...,:3]*a+c[y:y+q.shape[0],x:x+q.shape[1]]*(1-a)).astype(np.uint8); cv2.putText(c,f'{k} {w}x{h}',(3,166),0,.38,(255,255,255),1,cv2.LINE_AA); cells.append(c)
    while len(cells)%12: cells.append(np.full_like(cells[0],60))
    cv2.imwrite('shots/items.png',np.vstack([np.hstack(cells[i:i+12]) for i in range(0,len(cells),12)]))
