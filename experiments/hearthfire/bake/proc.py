import OpenEXR,numpy as np,ctypes,glob,cv2,sys,bpy,os
D=os.path.join(os.path.dirname(bpy.__file__),'lib','') if os.path.isdir(os.path.join(os.path.dirname(bpy.__file__),'lib')) else '/usr/local/lib/python3.13/dist-packages/bpy/lib/'
ctypes.CDLL(D+'libtbb.so.12',mode=ctypes.RTLD_GLOBAL) if os.path.exists(D+'libtbb.so.12') else None
O=ctypes.CDLL(D+'libOpenImageDenoise.so.2')
vp=ctypes.c_void_p;sz=ctypes.c_size_t;cs=ctypes.c_char_p
O.oidnNewDevice.restype=vp;O.oidnNewDevice.argtypes=[ctypes.c_int];O.oidnCommitDevice.argtypes=[vp]
O.oidnNewFilter.restype=vp;O.oidnNewFilter.argtypes=[vp,cs]
O.oidnSetSharedFilterImage.argtypes=[vp,cs,vp,ctypes.c_int,sz,sz,sz,sz,sz]
O.oidnSetFilterBool.argtypes=[vp,cs,ctypes.c_bool];O.oidnCommitFilter.argtypes=[vp];O.oidnExecuteFilter.argtypes=[vp]
O.oidnGetDeviceError.argtypes=[vp,ctypes.POINTER(cs)];O.oidnGetDeviceError.restype=ctypes.c_int
dev=O.oidnNewDevice(0);O.oidnCommitDevice(dev)
def dn(c,alb,nrm):
    h,w=c.shape[:2];c=np.ascontiguousarray(c,np.float32);alb=np.ascontiguousarray(alb,np.float32);nrm=np.ascontiguousarray(nrm,np.float32);o=np.empty_like(c)
    f=O.oidnNewFilter(dev,b'RT')
    for n,a in((b'color',c),(b'albedo',alb),(b'normal',nrm),(b'output',o)):O.oidnSetSharedFilterImage(f,n,a.ctypes.data,3,w,h,0,12,12*w)
    O.oidnSetFilterBool(f,b'hdr',True);O.oidnCommitFilter(f);O.oidnExecuteFilter(f)
    e=cs();r=O.oidnGetDeviceError(dev,ctypes.byref(e))
    if r:print('oidn',r,e.value)
    return o
def load(p):
    ch={}
    with OpenEXR.File(p,separate_channels=True) as f:
        for part in f.parts:
            for k,v in part.channels.items():ch[k]=np.array(v.pixels,np.float32)
    return ch
def rgb(ch,n):
    k=[next(x for x in ch if x.endswith(n+'.'+s)) for s in(('R','G','B') if any(x.endswith(n+'.R') for x in ch) else ('X','Y','Z'))]
    return np.stack([ch[i] for i in k],-1)
def passes(p,denoise=True):
    ch=load(p);al=rgb(ch,'Denoising Albedo');nr=rgb(ch,'Denoising Normal')
    L=[rgb(ch,'Combined_L%d'%i) for i in range(6)]
    if denoise:L=[dn(x,al,nr) for x in L]
    em=ch[next(x for x in ch if 'ember' in x)]
    return L,em,al
def aces(x):
    x=x*.6;return np.clip((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0,1)
def show(L,em,ex=1.,w=(1,1,1,1,1,1),amb=1.):
    fire=np.array([1.,.40,.115],np.float32)*2.2;emb=np.array([1.,.24,.04],np.float32)*2
    c=sum(L[i]*w[i] for i in range(4))*fire+L[4]*w[4]*emb+L[5]*amb
    T=em[...,None];c=c+T**1.7*np.array([7.5,1.15,.05],np.float32)*(1+T*np.array([0,1.1,3.],np.float32))*w[5]
    return (aces(c*ex)**(1/2.2)*255).astype(np.uint8)[...,::-1]
if __name__=='__main__':
    p=sys.argv[1];L,em,al=passes(p)
    for i,x in enumerate(L):print(i,x.mean(),np.percentile(x,[50,99]))
    ex=float(sys.argv[3]) if len(sys.argv)>3 else 1
    cv2.imwrite(sys.argv[2],show(L,em,ex))
