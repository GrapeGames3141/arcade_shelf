import bpy,sys,math,numpy as np,time
import os;HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
from nz import *
rng=np.random.default_rng(7)
Q=float(sys.argv[sys.argv.index('--q')+1]) if '--q' in sys.argv else 1.0   # mesh density
def opt(k,d):
    return type(d)(sys.argv[sys.argv.index(k)+1]) if k in sys.argv else d
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene

# ---------- mesh helpers: every surface carries col, rough, ember as vertex data
def grid_mesh(name,P,col,rough,ember=None,keep=None,mat=None,flip=False,closed=False):
    h,w=P.shape[:2]
    idx=np.arange(h*w).reshape(h,w)
    if closed: idx=np.concatenate([idx,idx[:,:1]],1)
    a,b,c,d=idx[:-1,:-1],idx[:-1,1:],idx[1:,1:],idx[1:,:-1]
    F=np.stack([a,b,c,d] if not flip else [a,d,c,b],-1).reshape(-1,4)
    if keep is not None: F=F[keep.reshape(-1)[F].all(1)]
    return mesh(name,P.reshape(-1,3),F,col.reshape(-1,3),rough.reshape(-1),None if ember is None else ember.reshape(-1),mat)
def mesh(name,V,F,col,rough,ember,mat):
    me=bpy.data.meshes.new(name)
    me.vertices.add(len(V));me.vertices.foreach_set('co',np.asarray(V,np.float32).ravel())
    me.loops.add(F.size);me.loops.foreach_set('vertex_index',F.ravel().astype(np.int32))
    me.polygons.add(len(F));me.polygons.foreach_set('loop_start',np.arange(0,F.size,F.shape[1],dtype=np.int32))
    me.update(calc_edges=True)
    me.polygons.foreach_set('use_smooth',np.ones(len(F),bool))
    ca=me.attributes.new('col','FLOAT_COLOR','POINT');c4=np.ones((len(V),4),np.float32);c4[:,:3]=np.clip(col,0,1);ca.data.foreach_set('color',c4.ravel())
    r=me.attributes.new('rough','FLOAT','POINT');r.data.foreach_set('value',np.clip(rough,.05,1).astype(np.float32).ravel())
    e=me.attributes.new('ember','FLOAT','POINT');e.data.foreach_set('value',(np.zeros(len(V)) if ember is None else np.clip(ember,0,1)).astype(np.float32).ravel())
    o=bpy.data.objects.new(name,me);S.collection.objects.link(o)
    me.materials.append(mat or MAT['std']);return o
MAT={}
def std(name,spec=.5,bump=0.,bscale=900,metal=0.):
    m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links
    b=next(x for x in n if x.type=='BSDF_PRINCIPLED')
    def at(a):
        k=n.new('ShaderNodeAttribute');k.attribute_name=a;return k
    l.new(at('col').outputs['Color'],b.inputs['Base Color']);l.new(at('rough').outputs['Fac'],b.inputs['Roughness'])
    b.inputs['Specular IOR Level'].default_value=spec;b.inputs['Metallic'].default_value=metal
    if bump:
        t=n.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=bscale;t.inputs['Detail'].default_value=3
        g=n.new('ShaderNodeNewGeometry');l.new(g.outputs['Position'],t.inputs['Vector'])
        u=n.new('ShaderNodeBump');u.inputs['Strength'].default_value=bump;u.inputs['Distance'].default_value=.001
        l.new(t.outputs['Fac'],u.inputs['Height']);l.new(u.outputs['Normal'],b.inputs['Normal'])
    v=n.new('ShaderNodeOutputAOV');v.aov_name='ember';l.new(at('ember').outputs['Fac'],v.inputs['Value'])
    MAT[name]=m;return m
std('std',.35,.35,700);std('wood',.5,.15,900);std('floor',.5,.05,300);std('char',.22,.5,900);std('iron',.5,.5,500,.75)

def blocks(X,Z,rects,joint,warp,s,rnd):
    """distance to block edge + block id for an irregular masonry layout"""
    wx=X+warp*fbm(X*9,Z*9,0,3,s);wz=Z+warp*fbm(X*9,Z*9,5,3,s+1)
    D=np.full(X.shape,-1.,np.float32);I=np.zeros(X.shape,int)
    for i,(x0,x1,z0,z1) in enumerate(rects):
        m=(wx>x0-.03)&(wx<x1+.03)&(wz>z0-.03)&(wz<z1+.03)
        if not m.any(): continue
        dx=np.minimum(wx[m]-x0,x1-wx[m]);dz=np.minimum(wz[m]-z0,z1-wz[m])
        k=rnd;hh=np.clip(.5+.5*(dz-dx)/k,0,1);d=dz*(1-hh)+dx*hh-k*hh*(1-hh)
        o=D[m];ii=I[m];t=d>o;o[t]=d[t];ii[t]=i;D[m]=o;I[m]=ii
    return D-joint/2,I

t0=time.time()
OW,OH=.50,.70   # opening half width, height
# ---------- stone facade
st=.00125/Q
x=np.arange(-1.12,1.12,st);z=np.arange(-.02,1.62,st)
X,Z=np.meshgrid(x,z);X=X.astype(np.float32);Z=Z.astype(np.float32)
R=[(-.69,.69,OH,.875)]
def course(x0,x1,z0,z1,lo,hi):
    p=x0
    while p<x1-1e-6:
        w=rng.uniform(lo,hi)
        if x1-p-w<lo*.8:w=x1-p
        # sometimes split a tall block in two thin ones
        if z1-z0>.13 and rng.random()<.35:
            m=mix(z0,z1,rng.uniform(.35,.65));R.append((p,p+w,z0,m));R.append((p,p+w,m,z1))
        else:R.append((p,p+w,z0,z1))
        p+=w
zz=-.02;lev=[]
while zz<OH-.01:
    h=rng.uniform(.085,.175)
    if OH-zz-h<.08:h=OH-zz
    for sgn in(-1,1):
        if sgn<0:course(-1.3,-OW,zz,zz+h,.13,.34)
        else:course(OW,1.3,zz,zz+h,.13,.34)
    zz+=h
course(-1.3,-.69,OH,.875,.16,.34);course(.69,1.3,OH,.875,.16,.34)
zz=.875
while zz<1.62:
    h=rng.uniform(.09,.17);course(-1.3,1.3,zz,zz+h,.16,.42);zz+=h
D,I=blocks(X,Z,R,.013,.0085,11,.035)
nR=len(R);cr=rng.random((nR,6))
prof=ss(0,.016,D)*(.75+.25*ss(0,.06,D))
rock=fbm(X*7+cr[I,0]*40,Z*7+cr[I,1]*40,0,5,21)*.011+rid(X*16+cr[I,1]*40,Z*13,cr[I,2]*9,4,22)*.0035+fbm(X*70,Z*70,0,4,23)*.0014
f1,f2,_=wor(X*20+cr[I,0]*30,Z*20,0,24);rock+=-ss(.12,.0,f2-f1)*.002*(cr[I,4]>.5)
tilt=((cr[I,2]-.5)*(X-.0)*0+ (cr[I,3]-.5)*.010)
Hs=prof*(.020+rock+tilt)+(1-ss(0,.012,D))*(fbm(X*60,Z*60,2,4,25)*.0022)
pal=np.array([[.30,.235,.175],[.245,.215,.185],[.36,.29,.21],[.205,.185,.17],[.29,.205,.145],[.33,.30,.26]],np.float32)
base=pal[(cr[:,5]*6).astype(int)][I]*(.78+.45*cr[I,4])[...,None]
v=fbm(X*14+cr[I,0]*20,Z*22,1,5,31);v2=fbm(X*90,Z*90,3,4,32)
col=base*(1+.42*v+.40*v2)[...,None]
col=mixc(col,[.31,.17,.085],ss(.12,.5,fbm(X*9,Z*13,cr[I,3]*7,4,33))*.45)
col=mixc(col,[.12,.105,.09],ss(.1,.5,fbm(X*30,Z*30,8,4,34))*.5)
mort=np.array([.33,.29,.235],np.float32)*(1+.35*fbm(X*130,Z*130,0,3,35))[...,None]*(1+.3*fbm(X*12,Z*12,0,3,36))[...,None]
col=mixc(mort,col,ss(-.001,.006,D))
# soot above and around the opening
dop=np.hypot(np.maximum(np.abs(X)-OW,0),np.maximum(Z-OH,0))
soot=np.exp(-dop/.045)*(.35+.65*ss(.35,.72,Z))*(.8+.5*fbm(X*8,Z*8,4,3,37))
soot=np.clip(soot+.55*np.exp(-np.maximum(Z-OH,0)/.10)*np.exp(-(X/.36)**4)*(Z>OH),0,.93)
col*=(1-.86*soot)[...,None]
rough=.78+.15*v-.12*prof
P=np.stack([X,-Hs,Z],-1)
keep=~((np.abs(X)<OW-st*.6)&(Z<OH-st*.6))
grid_mesh('facade',P,col,rough,keep=keep)

# ---------- firebrick box
BD=.52;BW=.37
def bricks(U,Vv,s,L=.222,H=.072):
    row=np.floor(Vv/H);off=np.where(row%2==0,0,L/2)
    wu=U+.0025*fbm(U*14,Vv*14,0,3,s);wv=Vv+.0022*fbm(U*14,Vv*14,4,3,s+1)
    row=np.floor(wv/H);off=np.where(row%2==0,0,L/2);cu=np.floor((wu+off)/L)
    fu=(wu+off)-cu*L;fv=wv-row*H
    d=np.minimum(np.minimum(fu,L-fu),np.minimum(fv,H-fv))-.0045
    key=(cu*73.13+row*19.77+s*3.1);r1=np.modf(np.abs(np.sin(key)*4375.5))[0];r2=np.modf(np.abs(np.sin(key*1.7+2)*2375.5))[0]
    chip=ss(.25,.55,fbm(U*30,Vv*30,s,4,s+3))*.006*ss(.02,.0,d)
    h=ss(-.001,.005,d-chip)*(.0075+(r1-.5)*.0032)+fbm(U*26,Vv*26,s,5,s+4)*.0016+fbm(U*140,Vv*140,s,3,s+5)*.0007
    pits=ss(.60,.8,fbm(U*75,Vv*75,s,2,s+9)+.35);h-=pits*.0016
    c=mixc([.36,.245,.15],[.30,.165,.095],r1)*(.72+.5*r2)[...,None]*(1+.4*fbm(U*40,Vv*40,s,5,s+6))[...,None]
    m=np.array([.27,.235,.19],np.float32)*(1+.3*fbm(U*120,Vv*120,s,3,s+7))[...,None]
    c=mixc(m,c,ss(-.001,.004,d));return h,c
def sooty(c,wx,wy,wz,s):
    n=fbm(wx*5,wy*5,wz*4,5,s)+.5*fbm(wx*22,wy*22,wz*12,4,s+1)
    k=.56+.30*ss(.10,.50,wz)+.22*ss(.10,.52,wy)+.42*n
    # a burnt-clean patch low on the back wall
    k-=.20*np.exp(-((wx/.24)**2+((wz-.27)/.13)**2))*ss(.45,.52,wy)
    k+=.22*ss(-.2,.5,wz-.25+.5*fbm(wx*3.1,wy*3,wz*2.2,4,s+5));k=np.clip(k,.18,.985);c=c*.82*(1-k)[...,None]+np.array([.013,.0115,.0108],np.float32)*k[...,None]
    g=ss(.15,.55,fbm(wx*11,wy*11,wz*7,4,s+2))*.10*(1-ss(.0,.5,wz));return c+g[...,None]*np.array([.5,.46,.42],np.float32)
sb=.00135/Q;TOP=.98
for sg in(-1,1):
    y=np.arange(0,1+1e-6,sb/BD);zc=np.arange(0,TOP,sb);T,Zb=np.meshgrid(y,zc);T=T.astype(np.float32);Zb=Zb.astype(np.float32)
    h,c=bricks(T*.54+(.05 if sg<0 else .13),Zb,100+sg)
    h=h*ss(0,.02,T)
    nx=-sg*BD;ny=-(OW-BW);q=math.hypot(nx,ny);nx/=q;ny/=q
    wx=sg*(OW+(BW-OW)*T)+nx*h;wy=BD*T+ny*h
    c=sooty(c,wx,wy,Zb,120+sg)
    grid_mesh('side%d'%sg,np.stack([wx,wy,Zb],-1),c,np.full(wx.shape,.88,np.float32),flip=sg>0)
xb=np.arange(-BW-.01,BW+.01,sb);Xb,Zb=np.meshgrid(xb,np.arange(0,TOP,sb));Xb=Xb.astype(np.float32);Zb=Zb.astype(np.float32)
h,c=bricks(Xb+.4,Zb,140);lean=-.16*ss(.42,1.05,Zb)
wy=BD-h+lean;c=sooty(c,Xb,wy,Zb,150);grid_mesh('back',np.stack([Xb,wy,Zb],-1),c,np.full(Xb.shape,.88,np.float32))
# lintel underside and throat
xx=np.linspace(-.52,.52,260);yy=np.linspace(0,.2,60);A,B=np.meshgrid(xx,yy);A=A.astype(np.float32);B=B.astype(np.float32)
zz=OH+.6*ss(.13,.2,B)*.5+fbm(A*20,B*20,0,4,60)*.004*ss(0,.02,B)
grid_mesh('under',np.stack([A,B,zz],-1),np.full(A.shape+(3,),.03,np.float32),np.full(A.shape,.9,np.float32),flip=False)

# ---------- ash bed
sa=.0013/Q
A,B=np.meshgrid(np.arange(-.52,.52,sa),np.arange(-.0,.54,sa));A=A.astype(np.float32);B=B.astype(np.float32)
def ashz(A,B):
    m=np.exp(-((A/.36)**4+((B-.25)/.21)**4))
    return .004+.040*m+m*.016*fbm(A*9,B*9,0,4,70)+fbm(A*28,B*28,0,4,71)*.0065*(.3+m)+fbm(A*130,B*130,0,3,72)*.0016*(.4+m)
za=ashz(A,B)*ss(0,.05,B+.012*fbm(A*8,0,0,3,79)+.004)
g=fbm(A*18,B*18,3,5,73);g2=fbm(A*150,B*150,3,3,74)
c=np.array([.27,.255,.24],np.float32)*(1+.6*g+.55*g2)[...,None]
c=mixc(c,[.035,.03,.028],np.clip(ss(.05,.45,fbm(A*34,B*34,9,4,75))*.8+ss(.25,.5,g2)*.6,0,1))
em=ss(.1,.55,fbm(A*13,B*13,2,4,76))*np.exp(-((A/.27)**4+((B-.25)/.15)**4))*.8*ss(-.1,.35,fbm(A*60,B*60,1,3,77))
grid_mesh('ash',np.stack([A,B,za],-1),c,np.full(A.shape,.95,np.float32),em)

# ---------- hearth slab + floor
xh=np.arange(-1.12,1.12,.0014/Q);HZ=.12
pr=[];
for t in np.arange(0,.47,.0014/Q):pr.append((-t+.02,0.,0.,1.))
r=.012
for a in np.linspace(0,math.pi/2,14)[1:]:pr.append((-.45-r*math.sin(a),-r+r*math.cos(a),-math.sin(a),math.cos(a)))
for t in np.arange(.0015,HZ-r+.01,.0016/Q):pr.append((-.45-r,-r-t,-1.,0.))
pr=np.array(pr,np.float32);arc=np.concatenate([[0],np.cumsum(np.hypot(*(np.diff(pr[:,:2],axis=0).T)))]).astype(np.float32)
U,Vv=np.meshgrid(xh.astype(np.float32),arc);py,pz,ny,nz=[np.repeat(pr[:,i:i+1],U.shape[1],1) for i in range(4)]
jx=np.array([-.83,-.27,.36,.88]);wj=U+.003*fbm(U*5,Vv*9,0,3,80)
dj=np.min(np.abs(wj[...,None]-jx),-1);sid=np.sum(wj[...,None]>jx,-1);rs=rng.random((6,3))[sid]
hh=-.005*ss(.0045,.0015,dj)+fbm(U*3.2+rs[...,0]*9,Vv*6,0,5,81)*.0035+ss(.0,.25,fbm(U*5+rs[...,1]*9,Vv*11,0,4,82))*.0016+fbm(U*60,Vv*60,0,4,83)*.0006
c=mixc([.105,.10,.098],[.15,.132,.115],rs[...,1])*(1+.5*fbm(U*6,Vv*9,1,5,84)+.35*fbm(U*70,Vv*70,1,4,85))[...,None]
c=mixc(c,[.19,.125,.075],ss(.15,.5,fbm(U*4,Vv*7,5,4,86))*.4)
# a dusting of ash spilled on the stone near the fire
dust=np.exp(-Vv/.07)*np.exp(-(U/.5)**6)*np.clip(.55+1.6*fbm(U*22,Vv*22,1,5,87),0,1);c=mixc(c,[.34,.32,.30],np.clip(dust,0,.85))
c=mixc([.12,.11,.10],c,ss(.001,.004,dj))
ro=np.clip(.40+.35*fbm(U*14,Vv*14,2,4,88)+.25*fbm(U*90,Vv*90,2,3,89)+dust*.5,.2,1)
grid_mesh('hearth',np.stack([U,py+ny*hh,pz+nz*hh],-1),c,ro,flip=True)
FW=.118
A,B=np.meshgrid(np.arange(-1.3,1.3,.0016/Q),np.arange(-.44,-2.3,-.0026/Q));A=A.astype(np.float32);B=B.astype(np.float32)
pl=np.floor(A/FW);fx=A/FW-pl;r1=np.modf(np.abs(np.sin(pl*12.9898)*43758.5))[0];seam=np.minimum(fx,1-fx)*FW
by=B+r1*1.7;bl=np.floor(by/1.05);r2=np.modf(np.abs(np.sin(pl*7.3+bl*31.7)*9758.5))[0];se2=np.minimum(by/1.05-bl,1-(by/1.05-bl))*1.05
seam=np.minimum(seam,se2)
gx=A*26+r2*50+.8*fbm(A*7+r2*30,B*1.2,r1*9,3,90);gr_=fbm(gx,B*1.3+r1*20,r2*9,5,91);ring=np.sin((A*1.0+fbm(A*5+r2*40,B*.9,r1*5,3,92)*.06)*420);pores=ss(.25,.6,fbm(A*420,B*9,r2*9,2,93))
c=mixc([.235,.118,.052],[.155,.072,.031],r2)*(1+.38*gr_+.10*ring)[...,None]*(1-.35*pores)[...,None]
c=mixc([.02,.012,.008],c,ss(.0004,.0016,seam));zf=-HZ-.0018*ss(.002,.0,seam)+.0006*(r2-.5)+.0003*fbm(A*9,B*3,0,3,94)-.00012*pores
grid_mesh('floor',np.stack([A,B,zf],-1),c,np.clip(.26+.10*gr_+.12*pores+.08*fbm(A*6,B*6,0,4,95),.12,1),mat=MAT['floor'],flip=True)

# ---------- oak mantel beam
Lm=.86;y0,y1=-.20,.03;zc0,zc1=.985,1.125
per=[];rr=.012
def edge(a,b,n):
    for t in np.linspace(0,1,n,endpoint=False):per.append((a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t))
edge((y1,zc0),(y0+rr,zc0),int(180*Q));edge((y0+rr,zc0),(y0,zc0+rr),12);edge((y0,zc0+rr),(y0,zc1-rr),int(110*Q));edge((y0,zc1-rr),(y0+rr,zc1),12);edge((y0+rr,zc1),(y1,zc1),int(120*Q))
per=np.array(per,np.float32);tg=np.gradient(per,axis=0);nn=np.stack([-tg[:,1],tg[:,0]],-1);nn/=np.linalg.norm(nn,axis=1,keepdims=True)+1e-9;nn=-nn
ar=np.concatenate([[0],np.cumsum(np.hypot(*np.diff(per,axis=0).T))]).astype(np.float32)
U,Vv=np.meshgrid(np.linspace(-Lm,Lm,int(1300*Q)).astype(np.float32),ar)
gw=Vv*34+1.6*fbm(U*2.2,Vv*5,0,3,200);g=fbm(U*1.6,gw,0,5,201);chk=ss(.30,.62,rid(U*1.5,Vv*26+fbm(U*3,Vv*6,0,3,202),3,3,203))*ss(-.1,.3,fbm(U*2,Vv*6,7,3,204))
adz=fbm(U*13,Vv*16,0,2,205)*.0022
h=-.006*chk+g*.0028+adz+fbm(U*4,Vv*4,0,3,206)*.003
c=mixc([.25,.135,.066],[.085,.04,.019],np.clip(.5+1.25*g,0,1))*(1+.3*fbm(U*9,gw*3,0,4,207))[...,None]*(1-.75*chk)[...,None]
PY=np.repeat(per[:,0:1],U.shape[1],1)+nn[:,0:1]*h;PZ=np.repeat(per[:,1:2],U.shape[1],1)+nn[:,1:2]*h
endb=ss(0,.008,Lm-np.abs(U));
grid_mesh('mantel',np.stack([U,PY,PZ],-1),c,np.clip(.55+.2*g,.3,1),mat=MAT['wood'],flip=False)
for sg in(-1,1):
    r_,t_=np.meshgrid(np.linspace(0,1,50),np.linspace(0,1,90));yy=mix(y0+.004,y1,r_).astype(np.float32);zz=mix(zc0+.004,zc1-.004,t_).astype(np.float32)
    grid_mesh('mend%d'%sg,np.stack([np.full(yy.shape,sg*Lm),yy,zz],-1),np.full(yy.shape+(3,),.09,np.float32)*(1+.4*np.sin(np.hypot(yy*1.,zz-1.0)*900))[...,None]*np.array([1.2,.75,.45],np.float32),np.full(yy.shape,.7,np.float32),flip=sg>0)

# ---------- logs
LOGS=[]
def log(name,c,axis,L,R,kind,seed,burn,roll=0.,ends=(.2,.2)):
    """kind: 'round' or ('split', [(angle,dist),..]); burn 0..1; ends = how charred each end is"""
    nu=int(L/.0011*Q);nt=int(2*math.pi*R/.0011*Q);nc=int(R/.0016*Q)
    u=np.linspace(-L/2,L/2,nu);th=np.linspace(0,2*math.pi,nt,endpoint=False)
    T,U=np.meshgrid(th,u);T=T.astype(np.float32);U=U.astype(np.float32)
    def section(T,U):
        r=R*(1+.09*fbm(np.cos(T)*1.2,np.sin(T)*1.2,U*4+seed,3,seed)+.04*fbm(np.cos(T)*3,np.sin(T)*3,U*9,3,seed+1))
        sp=np.zeros_like(T)
        if kind!='round':
            for a,d in kind[1]:
                cs=np.cos(T-a);pd=np.where(cs>.05,(d*R+.006*fbm(T*2,U*7,a,3,seed+2))/np.maximum(cs,.05),9.)
                k=.006;hq=np.clip(.5+.5*(pd-r)/k,0,1);sp=np.maximum(sp,ss(.004,-.004,pd-r));r=pd*(1-hq)+r*hq-k*hq*(1-hq)
        return r,sp
    r0,sp=section(T,U)
    cx,cy=np.cos(T)*R,np.sin(T)*R
    if kind!='round':cx,cy=np.cos(T)*r0,np.sin(T)*r0
    # bark: interlacing ridges with deep furrows
    w=fbm(cx*30,cy*30,U*9,3,seed+3)*.5
    fur=rid(cx*52+w,cy*52+w,U*10+w,4,seed+4);pla=fbm(cx*110,cy*110,U*60,4,seed+5)
    crk=ss(.30,.0,np.abs(fbm(cx*18,cy*18,U*46,2,seed+6)))
    bark=-.0085*ss(.05,.75,fur)-.0022*crk*ss(.5,0,fur)+.0022*pla
    # split face: long torn fibres
    fib=fbm(cx*300,cy*300,U*5,4,seed+7);fib2=fbm(cx*70,cy*70,U*3,4,seed+8)
    split=.0011*fib+.0042*fib2
    disp=mix(bark,split,sp)
    # char map: undersides and middles go first, random islands left over
    up=np.sin(T+roll)
    e0=1-ss(0,.16,U+L/2);e1=1-ss(0,.16,L/2-U)
    B=burn+.28*(-up)+.75*fbm(cx*13,cy*13,U*7,4,seed+9)-e0*(1-ends[0])-e1*(1-ends[1]);B=ss(.22,.60,B)
    # alligator checking
    wq=.55*fbm(cx*34,cy*34,U*34,3,seed+10);wq2=.55*fbm(cx*34,cy*34,U*34,3,seed+40);f1,f2,idc=wor(cx*78+wq,cy*78+wq2,U*54+wq-wq2,seed+11,1.);cell=(f2-f1)*(1+.9*fbm(cx*30,cy*30,U*24,3,seed+41))+.10*ss(.1,.5,fbm(cx*24,cy*24,U*16,3,seed+42))
    f1b,f2b,_=wor(cx*170,cy*170,U*120,seed+12,.9);cell2=f2b-f1b
    chk=-.0048*ss(.17,.0,cell)+.0016*ss(0,.5,cell)-.0009*ss(.14,0,cell2)+(idc-.5)*.0030+.0016*fbm(cx*60,cy*60,U*60,4,seed+43)
    disp=mix(disp,disp*.35+chk,B)
    r=r0+disp
    bev=.008;ed=np.minimum(U+L/2,L/2-U);r=r-.006*(1-ss(0,bev,ed))**2
    # colours
    cb=mixc([.175,.125,.085],[.105,.085,.07],np.clip(.5+pla*1.4,0,1))*(1-.72*ss(.0,.75,fur))[...,None]
    cb=mixc(cb,[.24,.235,.17],ss(.18,.5,fbm(cx*20,cy*20,U*16,4,seed+13))*.35)
    cs_=mixc([.30,.18,.092],[.19,.10,.05],np.clip(.5+fib2*1.2,0,1))*(1+.35*fib)[...,None]
    cw=cb*(1-sp)[...,None]+cs_*sp[...,None]
    # browned rim where the wood is toasted but not burnt
    toast=ss(.0,.35,B)
    cw=cw*(1-.88*toast)[...,None]
    ch=np.array([.019,.0172,.0165],np.float32)*(1+1.2*fbm(cx*80,cy*80,U*80,3,seed+14)+.8*(idc-.5))[...,None]
    ashm=ss(.16,.62,fbm(cx*17,cy*17,U*12,4,seed+15)+.22*up+.22*(idc-.5)+.12)*ss(.03,.22,cell)*(.45+.55*ss(-.2,.35,fbm(cx*150,cy*150,U*150,3,seed+16)))
    ch=mixc(ch,[.34,.325,.315],ashm*.40)
    cc=cw*(1-B)[...,None]+ch*B[...,None]
    # embers live in the cracks and in hot patches low on the log
    hot=ss(.02,.42,fbm(cx*9,cy*9,U*7,4,seed+17)-.30*up+.10)*B*(1-.8*np.maximum(e0*(1-ends[0]),e1*(1-ends[1])))
    n1=fbm(cx*26,cy*26,U*18,5,seed+18);hot2=ss(.15,.95,hot+.75*n1)
    skin=ss(-.35,.5,fbm(cx*120,cy*120,U*90,4,seed+19))
    em=hot*(.30*hot2+.42*hot2*ss(.30,.02,cell)+.22*hot2*ss(.15,0,cell2)+.20*ss(.16,.0,cell)*ss(-.1,.3,n1))*(.55+.45*skin)*(1-.75*ashm)*1.15
    em=np.clip(em,0,1)
    rough=mix(.85,.74+.2*ashm,B)
    # caps
    rows=[np.stack([np.cos(T)*r,np.sin(T)*r,U],-1)];cols=[cc];ros=[rough];ems=[em]
    for k,(sg,row) in enumerate(((-1,0),(1,nu-1))):
        s_=np.linspace(.02,1,nc,endpoint=False)[::-1];SS,_=np.meshgrid(s_,th,indexing='ij');SS=SS.astype(np.float32)
        rr_=r[row][None]*SS;tt=np.repeat(T[row][None],nc,0);xx=np.cos(tt)*rr_;yy=np.sin(tt)*rr_
        q=np.hypot(xx+.2*R,yy-.15*R)+.0016*fbm(xx*60,yy*60,k,3,seed+30)
        rg=np.sin(q*2*math.pi/.0034+2*fbm(q*200,0,0,2,seed+31));ray=fbm(tt*26,q*10,k,3,seed+32)
        an=np.arctan2(yy-.15*R,xx+.2*R);rc=ss(.045,.0,np.abs(np.sin(an*1.5+seed+.5*fbm(q*40,k,0,2,seed+33))))*ss(.0,.5,SS)*ss(1.02,.7,SS*0+.8)
        saw=fbm(xx*25+yy*320,k,0,3,seed+34)
        dz=.0007*rg+.0011*ray+.0012*saw-.007*rc+.002*fbm(xx*30,yy*30,k,3,seed+35)
        wc=mixc([.40,.255,.14],[.27,.15,.075],np.clip(.5+.35*rg+.5*ray,0,1))*(1-.35*ss(.86,1,SS))[...,None]*(1-.8*rc)[...,None]
        eb=ss(.1,.62,ends[k]+.40*ss(.45,1,SS)+.7*fbm(xx*26,yy*26,k+seed,4,seed+36));bc=np.array([.021,.018,.017],np.float32)*(1+.8*ray)[...,None]
        f1c,f2c,_=wor(xx*80,yy*80,k,seed+37);dz-=eb*.0025*ss(.12,0,f2c-f1c)
        wc=wc*(1-.5*ss(0,.3,eb))[...,None];wc=wc*(1-eb)[...,None]+bc*eb[...,None]
        ee=eb*ss(.25,.7,ends[k])*(ss(.10,0,f2c-f1c)*.8+.25*ss(.2,.6,fbm(xx*40,yy*40,k,3,seed+38)))
        PP=np.stack([xx,yy,np.full(xx.shape,sg*L/2,np.float32)+sg*dz],-1);RO=np.full(xx.shape,.75,np.float32)
        if sg<0:rows.insert(0,PP[::-1]);cols.insert(0,wc[::-1]);ros.insert(0,RO);ems.insert(0,ee[::-1])
        else:rows.append(PP);cols.append(wc);ros.append(RO);ems.append(ee)
    P=np.concatenate(rows);cc=np.concatenate(cols);ro=np.concatenate(ros);em=np.concatenate(ems)
    # bend, then place
    ux=P[...,2]/L;P[...,0]+=R*.28*np.sin(ux*3+seed);P[...,1]+=R*.18*np.cos(ux*4+seed*2)
    ax=np.array(axis,float);ax/=np.linalg.norm(ax);side=np.cross([0,0,1],ax);side/=np.linalg.norm(side);upv=np.cross(ax,side)
    cr_,sr_=math.cos(roll),math.sin(roll);ex=side*cr_+upv*sr_;ey=-side*sr_+upv*cr_
    W=P[...,0:1]*ex+P[...,1:2]*ey+P[...,2:3]*ax+np.array(c)
    grid_mesh(name,W.astype(np.float32),cc,ro,em,mat=MAT['char'],closed=True)
    LOGS.append(dict(name=name,c=list(map(float,c)),a=(ax*L/2).tolist(),R=R))
log('back',(.005,.360,.178),(1,.05,-.015),.76,.083,'round',3,.70,0.,(.35,.15))
log('front',(-.015,.150,.163),(1,-.07,.02),.70,.068,('split',[(math.pi*.62,.42),(math.pi*1.55,.50)]),17,.80,0.,(.12,.45))
log('mid',(.035,.245,.300),(1,.30,.075),.62,.060,('split',[(-.35*math.pi,.45)]),29,.86,0.,(.5,.22))
log('lean',(-.135,.225,.300),(.62,.40,.44),.46,.036,('split',[(.5*math.pi,.45),(1.3*math.pi,.5)]),41,.95,0.,(.7,.45))
log('small',(.21,.165,.262),(.95,-.42,-.12),.34,.030,'round',53,.85,0.,(.5,.3))

# ---------- iron grate
def curve(pts,w,name):
    cu=bpy.data.curves.new(name,'CURVE');cu.dimensions='3D';cu.bevel_depth=w;cu.bevel_resolution=3;cu.resolution_u=14
    sp=cu.splines.new('BEZIER');sp.bezier_points.add(len(pts)-1)
    for b,p in zip(sp.bezier_points,pts):b.co=p;b.handle_left_type=b.handle_right_type='AUTO'
    o=bpy.data.objects.new(name,cu);S.collection.objects.link(o);cu.materials.append(MAT['ironp']);return o
m=bpy.data.materials.new('ironp');m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;b=next(x for x in n if x.type=='BSDF_PRINCIPLED')
t=n.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=60;t.inputs['Detail'].default_value=8;g=n.new('ShaderNodeNewGeometry');l.new(g.outputs['Position'],t.inputs['Vector'])
cr_=n.new('ShaderNodeValToRGB');cr_.color_ramp.elements[0].color=(.022,.019,.018,1);cr_.color_ramp.elements[1].color=(.10,.052,.03,1);cr_.color_ramp.elements[0].position=.42;cr_.color_ramp.elements[1].position=.72
l.new(t.outputs['Fac'],cr_.inputs['Fac']);l.new(cr_.outputs['Color'],b.inputs['Base Color']);b.inputs['Metallic'].default_value=.55;b.inputs['Roughness'].default_value=.58
u=n.new('ShaderNodeBump');u.inputs['Distance'].default_value=.0022;u.inputs['Strength'].default_value=.8;t2=n.new('ShaderNodeTexNoise');t2.inputs['Scale'].default_value=240;t2.inputs['Detail'].default_value=5;l.new(g.outputs['Position'],t2.inputs['Vector']);l.new(t2.outputs['Fac'],u.inputs['Height']);l.new(u.outputs['Normal'],b.inputs['Normal'])
MAT['ironp']=m
for i,xg in enumerate(np.linspace(-.29,.29,6)):
    curve([(xg,.44,.078),(xg,.25,.076),(xg,.10,.078),(xg*1.015,.050,.105),(xg*1.03,.036,.185)],.0095,'bar%d'%i)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.0150,location=(xg*1.03,.036,.194),segments=32,ring_count=20);bpy.context.object.data.materials.append(m);bpy.ops.object.shade_smooth()
curve([(-.315,.047,.112),(0,.047,.112),(.315,.047,.112)],.0085,'rail');curve([(-.31,.40,.066),(.31,.40,.066)],.008,'rail2')
for xg in(-.25,.25):
    curve([(xg,.052,.108),(xg*1.02,.044,.05),(xg*1.05,.034,.004)],.010,'leg%g'%xg)

# ---------- coals
def chunk(i):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=5,radius=1);o=bpy.context.object;me=o.data
    n_=len(me.vertices);v=np.empty(n_*3,np.float32);me.vertices.foreach_get('co',v);v=v.reshape(-1,3)
    # blocky, broken lumps: clip a sphere by random planes
    r=np.ones(n_,np.float32)
    for _ in range(11):
        q=rng.normal(size=3);q/=np.linalg.norm(q);d=rng.uniform(.50,.82);cs=v@q;r=np.minimum(r,np.where(cs>.05,d/np.maximum(cs,.05),9))
    X_,Y_,Z_=v.T;f1,f2,idc=wor(X_*2.6+i*7,Y_*2.6,Z_*2.6,300+i,.9);ce=f2-f1
    r=r*(1+.10*fbm(X_*2+i,Y_*2,Z_*2,4,310+i))-.10*ss(.15,0,ce)+.02*fbm(X_*9,Y_*9,Z_*9,3,320+i)
    v2=v*r[:,None]*np.array([rng.uniform(.8,1.5),1,rng.uniform(.6,.95)],np.float32)
    ashm=ss(-.05,.45,fbm(X_*2.2+i*3,Y_*2.2,Z_*2.2,4,330+i)+.30*Z_+.05)*(.5+.5*ss(-.2,.3,fbm(X_*14,Y_*14,Z_*14,3,340+i)))
    c=mixc(np.full((n_,3),.02,np.float32)*(1+.8*fbm(X_*7,Y_*7,Z_*7,3,350+i))[:,None],[.27,.258,.246],ashm*.42)
    em=np.clip(ss(-.15,.45,fbm(X_*1.8+i*5,Y_*1.8,Z_*1.8,4,360+i)-.28*Z_+.06)*(.45+.55*ss(.22,0,ce))+.5*ss(.10,0,ce),0,1)*(1-.65*ashm)
    F=np.empty(len(me.polygons)*3,np.int32);me.loops.foreach_get('vertex_index',F)
    ob=mesh('coal%d'%i,v2,F.reshape(-1,3),c,np.full(n_,.85,np.float32),em,MAT['coal']);bpy.data.objects.remove(o);ob.location=(0,9,0);ob.hide_render=True;return ob
mc=std('coal',.35,.35,900)
# coals near the middle burn hotter: scale the ember channel per object
n=mc.node_tree.nodes;l=mc.node_tree.links;oi=n.new('ShaderNodeObjectInfo');mu=n.new('ShaderNodeMath');mu.operation='MULTIPLY'
ao=next(x for x in n if x.type=='OUTPUT_AOV');src=ao.inputs['Value'].links[0].from_socket;sep=n.new('ShaderNodeSeparateColor');l.new(oi.outputs['Color'],sep.inputs[0]);l.new(src,mu.inputs[0]);l.new(sep.outputs[0],mu.inputs[1]);l.new(mu.outputs[0],ao.inputs['Value'])
CH=[chunk(i) for i in range(9)]
N=620
for k in range(N):
    far=rng.random()<.22
    if far: px=rng.uniform(-.44,.44);py=rng.uniform(.03,.46)
    else: px=rng.normal(0,.17);py=.245+rng.normal(0,.085)
    px=float(np.clip(px,-.44,.44));py=float(np.clip(py,.03,.48))
    if abs(px)>OW-.02-(OW-BW)*py/BD: continue
    sz=float(rng.uniform(.006,.013) if far else rng.uniform(.009,.026));core=math.exp(-((px/.24)**2+((py-.24)/.13)**2))
    z0_=float(ashz(np.array([px],np.float32),np.array([py],np.float32))[0])*min(1,py/.05)
    pile=core*rng.random()*.040
    o=bpy.data.objects.new('c%d'%k,CH[k%9].data);S.collection.objects.link(o)
    o.location=(px,py,z0_+sz*.35+pile);o.scale=(sz,sz*rng.uniform(.8,1.2),sz*rng.uniform(.7,1));o.rotation_euler=(rng.uniform(-.6,.6),rng.uniform(-.6,.6),rng.uniform(0,6.28))
    ht=min(1,(.15+1.05*core)*rng.uniform(.5,1.2));o.color=(ht,ht,ht,1)

# ---------- lights: each flame region is its own light group, so the page can relight the room live
VL=S.view_layers[0];VL.name='v'
def lg(name):
    VL.lightgroups.add(name=name)
def ball(g,p,r,e):
    L=bpy.data.lights.new(g,'POINT');L.energy=e;L.shadow_soft_size=r;o=bpy.data.objects.new(g,L);o.location=p;S.collection.objects.link(o);o.visible_camera=False;o.lightgroup=g;return o
for g in('L0','L1','L2','L3','L4','L5'):lg(g)
for g,xs in(('L0',-.225),('L1',.0),('L2',.225)):
    ball(g,(xs,.035,.275),.05,.75);ball(g,(xs+.02,.255,.215),.022,.8);ball(g,(xs,.09,.41),.06,3.2);ball(g,(xs*.9,.44,.36),.035,1.5)
ball('L3',(-.10,.20,.50),.07,4.5);ball('L3',(.11,.24,.52),.07,4.5);ball('L3',(0,.18,.60),.06,3.)
for px,py in((-.2,.25),(0,.25),(.2,.25),(-.1,.08),(.1,.08)):ball('L4',(px,py,.095),.025,.6)
def area(g,p,t,sz,e,c):
    L=bpy.data.lights.new(g,'AREA');L.shape='DISK';L.size=sz;L.energy=e;L.color=c;o=bpy.data.objects.new(g,L);o.location=p
    d=np.array(t,float)-np.array(p,float);import mathutils;o.rotation_euler=mathutils.Vector(d).to_track_quat('-Z','Y').to_euler();S.collection.objects.link(o);o.lightgroup=g;o.visible_camera=False
area('L5',(-2.4,-2.2,2.3),(0,0,.6),1.2,30,(.50,.66,1.));area('L5',(2.1,-1.6,1.9),(.2,0,.6),.5,14,(1.,.62,.32))
w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;bg=next(x for x in w.node_tree.nodes if x.type=='BACKGROUND');bg.inputs[0].default_value=(.55,.6,.75,1);bg.inputs[1].default_value=.10;w.lightgroup='L5'

# ---------- camera: level, with lens shift so verticals stay straight
CY,CZ=-3.2,.74;FRAME=1.9;CENT=.50
cam=bpy.data.cameras.new('cam');co=bpy.data.objects.new('cam',cam);co.location=(0,CY,CZ);co.rotation_euler=(math.pi/2,0,0);S.collection.objects.link(co);S.camera=co
cam.sensor_width=36;cam.lens=36*3.2/FRAME;cam.shift_y=(CENT-CZ)/FRAME;cam.clip_start=.05
print('built',round(time.time()-t0,1),'s')
import json
def proj(p):
    k=3.2/(p[1]-CY);return [.5+p[0]*k/FRAME,.5+((p[2]-CZ)*k+CZ-CENT)/FRAME]
json.dump([dict(g,p0=proj(np.array(g['c'])-np.array(g['a'])),p1=proj(np.array(g['c'])+np.array(g['a'])),r=g['R']*3.2/(g['c'][1]-CY)/FRAME) for g in LOGS],open(os.path.join(HERE,'..','art','logs.json'),'w'),indent=1)

# ---------- render
import gc
for _k in [k for k,v in list(globals().items()) if isinstance(v,np.ndarray)]:del globals()[_k]
gc.collect()
import ctypes as _c;_c.CDLL('libc.so.6').malloc_trim(0)
if '--border' in sys.argv:
    bx=[float(v) for v in opt('--border','').split(',')];S.render.use_border=True;S.render.use_crop_to_border=True
    S.render.border_min_x,S.render.border_max_x,S.render.border_min_y,S.render.border_max_y=bx
res=opt('--res',512);spp=opt('--spp',32);mode=opt('--mode','beauty')
S.render.engine='CYCLES';cy=S.cycles;cy.device='CPU';cy.samples=spp;cy.use_denoising=False;cy.use_adaptive_sampling=True;cy.adaptive_threshold=opt('--th',.02)
cy.max_bounces=5;cy.diffuse_bounces=4;cy.glossy_bounces=3;cy.sample_clamp_indirect=1.5;cy.sample_clamp_direct=12;cy.caustics_reflective=False;cy.caustics_refractive=False;cy.blur_glossy=1.
cy.use_light_tree=True
S.render.resolution_x=S.render.resolution_y=res;S.render.resolution_percentage=100;S.render.use_persistent_data=False
S.view_settings.view_transform='Standard'
a=VL.aovs.add();a.name='ember';a.type='VALUE'
VL.cycles.denoising_store_passes=True
im=S.render.image_settings
if hasattr(im,'media_type'):im.media_type='MULTI_LAYER_IMAGE'
im.file_format='OPEN_EXR_MULTILAYER';im.color_depth='16';im.exr_codec='ZIP'
S.render.filepath=os.path.join(HERE,opt('--out','draft')+'.exr')
if mode=='mask':
    # what is in front of each flame sheet, antialiased: R = nearer than y .062, G = .25, B = .40
    mm=bpy.data.materials.new('mask');mm.use_nodes=True;mm.cycles.emission_sampling='NONE';n=mm.node_tree.nodes;l=mm.node_tree.links;n.clear()
    out=n.new('ShaderNodeOutputMaterial');e=n.new('ShaderNodeEmission');g=n.new('ShaderNodeNewGeometry');sp=n.new('ShaderNodeSeparateXYZ');cb=n.new('ShaderNodeCombineColor');l.new(g.outputs['Position'],sp.inputs[0])
    for i,t in enumerate((.062,.245,.40)):
        k=n.new('ShaderNodeMath');k.operation='LESS_THAN';k.inputs[1].default_value=t;l.new(sp.outputs['Y'],k.inputs[0]);l.new(k.outputs[0],cb.inputs[i])
    l.new(cb.outputs[0],e.inputs[0]);l.new(e.outputs[0],out.inputs[0]);VL.material_override=mm
    cy.max_bounces=0;VL.cycles.denoising_store_passes=False
bpy.ops.render.render(write_still=True)
print('done',round(time.time()-t0,1),'s')
