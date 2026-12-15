import sys,numpy as np,cv2,json
import os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from proc import *
from PIL import Image
# usage: encode.py beauty.exr[,more strips top-down] mask.. outdir size
def stack(ps):
    # strips are listed bottom to top
    ch=[load(p) for p in ps];return {k:np.concatenate([c[k] for c in ch[::-1]],0) for k in ch[0]}
b=stack(sys.argv[1].split(','));out=sys.argv[3]
al=rgb(b,'Denoising Albedo');nr=rgb(b,'Denoising Normal');L=[]
for i in range(6):L.append(np.maximum(dn(rgb(b,'Combined_L%d'%i),al,nr),0))
em=b[next(x for x in b if 'ember' in x)];H,W=em.shape;del b
fire=sum(L[:5]);hue=fire/np.maximum(fire.max(-1,keepdims=True),1e-6)
hb=cv2.GaussianBlur(fire,(0,0),1.2);hue=hb/np.maximum(hb.max(-1,keepdims=True),1e-6)
Y=[(l*hue).sum(-1)/np.maximum((hue*hue).sum(-1),1e-5) for l in L[:5]]
meta={};enc=[]
for i,y in enumerate(Y):
    m=float(np.percentile(y,99.93));meta['L%d'%i]=round(m,5);enc.append(np.clip(y/m,0,1)**(1/2.4))
m=float(np.percentile(L[5],99.95));meta['E']=round(m,5);E=np.clip(L[5]/m,0,1)**(1/2.4)
if sys.argv[2]!='-':
    k=stack(sys.argv[2].split(','));M=np.clip(rgb(k,'Combined') if any(x.endswith('Combined.R') for x in k) else rgb(k,'Combined'),0,1)
else:M=np.zeros((H,W,3),np.float32)
rs=np.random.default_rng(1)
def save(n,a,q,size=None,rgbmode=True):
    a=a*255+rs.random(a.shape[:2])[...,None]-.5
    im=Image.fromarray(np.clip(a+.5,0,255).astype(np.uint8))
    if size:im=im.resize((size,size),Image.LANCZOS)
    im.save(f'{out}/{n}.jpg',quality=q,subsampling=0,optimize=True,**({'keep_rgb':True} if rgbmode else {}))
q=int(sys.argv[4]) if len(sys.argv)>4 else 88
save('A',np.stack(enc[:3],-1),q);save('B',np.stack([enc[3],enc[4],np.clip(em,0,1)**(1/2.4)],-1),q);save('M',M,84);save('H',np.sqrt(hue),88,W//2,False);save('E',E,q,None,False)
json.dump(meta,open(out+'/meta.json','w'));print(meta,W,H)
