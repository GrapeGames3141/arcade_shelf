import ctypes,numpy as np,os
L=ctypes.CDLL(os.path.join(os.path.dirname(os.path.abspath(__file__)),'libnoise.so'))
fp=np.ctypeslib.ndpointer(np.float32,flags='C')
L.fbm.argtypes=[ctypes.c_long,fp,fp,fp,ctypes.c_int,ctypes.c_float,ctypes.c_float,ctypes.c_int,ctypes.c_uint32,fp]
L.worley.argtypes=[ctypes.c_long,fp,fp,fp,ctypes.c_float,ctypes.c_uint32,fp,fp,fp]
def _p(x,y,z):
    x,y,z=np.broadcast_arrays(x,y,z);sh=x.shape
    return [np.ascontiguousarray(a,dtype=np.float32).ravel() for a in(x,y,z)],sh
def fbm(x,y,z=0.,oct=4,s=1,lac=2.03,gain=.5,ridged=0):
    (x,y,z),sh=_p(x,y,z);o=np.empty(x.size,np.float32);L.fbm(x.size,x,y,z,oct,lac,gain,ridged,s,o);return o.reshape(sh)
def rid(x,y,z=0.,oct=4,s=1,**k): return fbm(x,y,z,oct,s,ridged=1,**k)
def wor(x,y,z=0.,s=1,jit=.95):
    (x,y,z),sh=_p(x,y,z);a=np.empty(x.size,np.float32);b=a.copy();c=a.copy();L.worley(x.size,x,y,z,jit,s,a,b,c);return a.reshape(sh),b.reshape(sh),c.reshape(sh)
def ss(a,b,x):
    t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def mix(a,b,t): return a+(b-a)*t
def mixc(a,b,t): return np.asarray(a,np.float32)*(1-t[...,None])+np.asarray(b,np.float32)*t[...,None]
