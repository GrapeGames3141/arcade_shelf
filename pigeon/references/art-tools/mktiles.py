"""Seamless painted ground and wall textures -> art/out/tiles.webp (a vertical strip of 512 squares)"""
import cv2,numpy as np,os
from scipy.spatial import cKDTree
from mkitems import kuwahara
N=512; rng=np.random.default_rng(11)
def blur(a,s): # periodic
    p=int(s*3)+2; return cv2.GaussianBlur(np.pad(a,[(p,p),(p,p)]+[(0,0)]*(a.ndim-2),'wrap'),(0,0),s)[p:-p,p:-p]
def noise(s,k=1): n=blur(rng.normal(0,1,(N,N)).astype(np.float32),s); return n/n.std()*k
yy,xx=np.mgrid[0:N,0:N].astype(np.float32)
def lit(h,k=1.): gx=np.roll(h,-1,1)-np.roll(h,1,1); gy=np.roll(h,-1,0)-np.roll(h,1,0); return (-gx*.6-gy*.8)*-k
def col(rgb): return np.float32(rgb[::-1])
def fin(c,r=3): c=np.pad(np.clip(c,0,255),[(12,12),(12,12),(0,0)],'wrap'); return np.clip(kuwahara(c,r),0,255)[12:-12,12:-12]
def cells(pts,wx=1.,wy=1.):
    P=np.vstack([pts+[dx*N,dy*N] for dx in(-1,0,1) for dy in(-1,0,1)]); t=cKDTree(P*[wx,wy]); d,i=t.query(np.stack([xx.ravel()*wx,yy.ravel()*wy],1),k=2); return d.reshape(N,N,2).astype(np.float32),(i[:,0]%len(pts)).reshape(N,N)
def stones(rows,cols,jx,jy,base,var,gap=5.5,dome=14,mort=(38,36,44),warm=(255,214,160)):
    pts=np.array([[(c+.5*(r%2)+rng.uniform(-jx,jx))*N/cols,(r+.5+rng.uniform(-jy,jy))*N/rows] for r in range(rows) for c in range(cols)],np.float32); wy=1.0; d,i=cells(pts,cols/rows if cols<rows else 1,1); e=(d[...,1]-d[...,0]); h=np.clip(e/dome,0,1); h=np.sqrt(np.clip(1-(1-h)**2,0,1)); l=lit(blur(h*22,1.2),.09)
    tone=rng.normal(0,1,(len(pts),1)); hue=rng.normal(0,1,(len(pts),3)); c=col(base)[None]*(1+var*tone*.5)+hue*var*13; o=c[i]*(1+.05*noise(1.2)[...,None]+.05*noise(9)[...,None]); o=o*(0.86+.20*h[...,None])+col(warm)*np.clip(l,0,1)[...,None]*.55-np.clip(-l,0,1)[...,None]*70; m=np.clip((e-gap*.4)/gap,0,1)[...,None]; return o*m+np.float32(mort[::-1])*(1-m)
T=[]
T.append(fin(stones(12,8,.12,.10,(112,108,116),.20)))                                                    # 0 cobbles
def slabs(nx,ny,base,var,off=.5,gap=3.,mort=(52,48,52),bev=5):
    w,h=N/nx,N/ny; r=np.floor(yy/h).astype(int)%ny; x=(xx+ (r%2)*off*w)%N; c=np.floor(x/w).astype(int)%nx; ex=np.minimum(x%w,w-x%w); ey=np.minimum(yy%h,h-yy%h); e=np.minimum(ex,ey)+noise(3)*.7; id_=r*nx+c; tone=rng.normal(0,1,nx*ny)[id_]; o=col(base)*(1+var*tone[...,None]*.5)*(1+.045*noise(1.3)[...,None]+.06*noise(14)[...,None]); tl=np.clip(1-np.minimum(x%w,yy%h)/bev,0,1); br=np.clip(1-np.minimum(w-x%w,h-yy%h)/bev,0,1); o=o+col((255,220,170))*tl[...,None]*.16-br[...,None]*34; m=np.clip(e/gap,0,1)[...,None]; return o*m+np.float32(mort[::-1])*(1-m)
T.append(fin(slabs(4,4,(150,142,136),.12)))                                                              # 1 pavement
g=np.zeros((N,N,3),np.float32)+col((74,92,52)); 
st=blur(rng.normal(0,1,(N,N)).astype(np.float32),.9); k=np.zeros((15,15),np.float32); cv2.line(k,(7,0),(8,14),1,1); k/=k.sum(); p=np.pad(st,16,'wrap'); st=cv2.filter2D(p,-1,k)[16:-16,16:-16]; st/=st.std(); g=g*(1+.24*st[...,None]+.14*noise(18)[...,None])+col((60,54,10))*np.clip(noise(26),0,2)[...,None]*.4
T.append(fin(g,3))                                                                                       # 2 grass
pts=rng.uniform(0,N,(900,2)).astype(np.float32); d,i=cells(pts); e=d[...,1]-d[...,0]; h=np.clip(e/9,0,1); l=lit(blur(h*12,1.),.13); tn=rng.normal(0,1,(900,1)); hu=rng.normal(0,1,(900,3)); b=(col((112,102,98))*(1+.22*tn)+hu*7)[i]*(.55+.5*h[...,None])+col((255,214,160))*np.clip(l,0,1)[...,None]*.4-np.clip(-l,0,1)[...,None]*50; T.append(fin(b,2))    # 3 ballast
t=np.zeros((N,N,3),np.float32)+col((84,82,92)); t*=1+.08*noise(.9)[...,None]+.11*noise(20)[...,None]; s=np.abs((yy%256)-128); t=t-np.clip(1-np.abs(s-124)/3,0,1)[...,None]*34+np.clip(1-np.abs(s-118)/3,0,1)[...,None]*16; T.append(fin(t,3))                          # 4 roof felt
pl=yy//(N/8); f=yy%(N/8); gr=cv2.GaussianBlur(np.pad(rng.normal(0,1,(N,N)).astype(np.float32),64,'wrap'),(0,0),sigmaX=26,sigmaY=.9)[64:-64,64:-64]; gr/=gr.std(); tn=rng.normal(0,1,8)[pl.astype(int)]; w=col((122,86,58))*(1+.13*tn[...,None]+.16*gr[...,None]+.05*noise(12)[...,None]); w=w*np.clip(f/3,0,1)[...,None]+col((255,214,160))*np.clip(1-np.abs(f-5)/3,0,1)[...,None]*.13; 
for r in range(8):
    x0=int(rng.uniform(0,N)); m=(pl==r)&(np.abs(((xx-x0+N/2)%N)-N/2)<2); w[m]*=.3
    for q in(-9,9): cx=(x0+q)%N; dd=np.hypot(((xx-cx+N/2)%N)-N/2,yy-(r*64+32)); w[dd<3.4]=30
T.append(fin(w,2))                                                                                       # 5 planks
T.append(fin(stones(8,5,.10,.06,(138,126,114),.16,gap=6,dome=17,mort=(58,52,50))))                       # 6 stone wall
def brick(nx,ny,base): return slabs(nx,ny,base,.20,.5,2.6,(58,46,48),3.5)
T.append(fin(brick(8,16,(150,70,48)),2))                                                                 # 7 brick
g=np.zeros((N,N,3),np.float32)+col((150,130,104)); g*=1+.10*noise(1.1)[...,None]+.08*noise(5)[...,None]+.09*noise(24)[...,None]; T.append(fin(g,2))      # 8 path
T=[np.clip(t,0,255).astype(np.uint8) for t in T]
os.makedirs('art/out',exist_ok=True); cv2.imwrite('art/out/tiles.webp',np.vstack([cv2.resize(t,(384,384),interpolation=cv2.INTER_AREA) for t in T]),[cv2.IMWRITE_WEBP_QUALITY,72]); print(len(T),os.path.getsize('art/out/tiles.webp')//1024,'KB'); cv2.imwrite('shots/tiles.jpg',np.vstack([np.hstack([cv2.resize(np.tile(t,(2,2,1)),(400,400),interpolation=cv2.INTER_AREA) for t in T[i:i+5]]+[np.zeros((400,400,3),np.uint8)]*(5-len(T[i:i+5]))) for i in(0,5)]))
