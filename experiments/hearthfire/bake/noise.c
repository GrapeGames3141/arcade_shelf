#include <math.h>
#include <stdint.h>
static inline uint32_t h3(int x,int y,int z,uint32_t s){uint32_t h=s*374761393u+(uint32_t)x*668265263u+(uint32_t)y*2147483647u+(uint32_t)z*1274126177u;h=(h^(h>>13))*1103515245u;h^=h>>16;h*=2654435761u;return h^(h>>15);}
static inline float gr(uint32_t h,float x,float y,float z){h&=15;float u=h<8?x:y,v=h<4?y:(h==12||h==14?x:z);return((h&1)?-u:u)+((h&2)?-v:v);}
static inline float fd(float t){return t*t*t*(t*(t*6-15)+10);}
static float pn(float x,float y,float z,uint32_t s){int X=floorf(x),Y=floorf(y),Z=floorf(z);x-=X;y-=Y;z-=Z;float u=fd(x),v=fd(y),w=fd(z);
#define G(i,j,k) gr(h3(X+i,Y+j,Z+k,s),x-i,y-j,z-k)
#define L(a,b,t) ((a)+(t)*((b)-(a)))
return L(L(L(G(0,0,0),G(1,0,0),u),L(G(0,1,0),G(1,1,0),u),v),L(L(G(0,0,1),G(1,0,1),u),L(G(0,1,1),G(1,1,1),u),v),w);}
void fbm(long n,const float*x,const float*y,const float*z,int oct,float lac,float gain,int ridged,uint32_t s,float*o){
 for(long i=0;i<n;i++){float a=1,f=1,r=0,t=0;for(int k=0;k<oct;k++){float p=pn(x[i]*f,y[i]*f,z[i]*f,s+k*131);if(ridged){p=1-fabsf(p)*1.6f;p=p*p*2-1;}r+=a*p;t+=a;a*=gain;f*=lac;}o[i]=r/t;}}
void worley(long n,const float*x,const float*y,const float*z,float jit,uint32_t s,float*f1,float*f2,float*id){
 for(long i=0;i<n;i++){int X=floorf(x[i]),Y=floorf(y[i]),Z=floorf(z[i]);float a=9,b=9;uint32_t hid=0;
 for(int d=-1;d<2;d++)for(int e=-1;e<2;e++)for(int g=-1;g<2;g++){uint32_t h=h3(X+d,Y+e,Z+g,s);
 float px=X+d+.5f+jit*((h&1023)/1023.f-.5f)-x[i],py=Y+e+.5f+jit*(((h>>10)&1023)/1023.f-.5f)-y[i],pz=Z+g+.5f+jit*(((h>>20)&1023)/1023.f-.5f)-z[i];
 float q=px*px+py*py+pz*pz;if(q<a){b=a;a=q;hid=h;}else if(q<b)b=q;}
 f1[i]=sqrtf(a);f2[i]=sqrtf(b);id[i]=((hid*2654435761u)>>8)/16777216.f;}}
