'use strict';
const TAU=Math.PI*2,PI=Math.PI;
const clamp=(x,a,b)=>x<a?a:x>b?b:x,lerp=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
function RNG(s){let a=s>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function hash2(x,y){const n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n)}
function vnoise(x,y){const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi,u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf);
  return lerp(lerp(hash2(xi,yi),hash2(xi+1,yi),u),lerp(hash2(xi,yi+1),hash2(xi+1,yi+1),u),v)}
const pick=(r,a)=>a[Math.floor(r()*a.length)%a.length];

// ---- mat4 (column-major) ----
function m4persp(o,fovy,asp,n,f){const t=1/Math.tan(fovy/2);o.fill(0);o[0]=t/asp;o[5]=t;o[10]=(f+n)/(n-f);o[11]=-1;o[14]=2*f*n/(n-f);return o}
function m4ortho(o,l,r,b,t,n,f){o.fill(0);o[0]=2/(r-l);o[5]=2/(t-b);o[10]=-2/(f-n);o[12]=-(r+l)/(r-l);o[13]=-(t+b)/(t-b);o[14]=-(f+n)/(f-n);o[15]=1;return o}
function m4look(o,ex,ey,ez,tx,ty,tz){let zx=ex-tx,zy=ey-ty,zz=ez-tz,l=Math.hypot(zx,zy,zz)||1;zx/=l;zy/=l;zz/=l;
  let xx=zz,xy=0,xz=-zx;l=Math.hypot(xx,xz)||1;xx/=l;xz/=l; // up(0,1,0) x z
  const yx=zy*xz-zz*xy,yy=zz*xx-zx*xz,yz=zx*xy-zy*xx;
  o[0]=xx;o[1]=yx;o[2]=zx;o[3]=0;o[4]=xy;o[5]=yy;o[6]=zy;o[7]=0;o[8]=xz;o[9]=yz;o[10]=zz;o[11]=0;
  o[12]=-(xx*ex+xy*ey+xz*ez);o[13]=-(yx*ex+yy*ey+yz*ez);o[14]=-(zx*ex+zy*ey+zz*ez);o[15]=1;return o}
function m4mul(o,a,b){for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o}
function m4inv(o,m){const a=m[0],b=m[1],c=m[2],d=m[3],e=m[4],f=m[5],g=m[6],h=m[7],i=m[8],j=m[9],k=m[10],l=m[11],M=m[12],n=m[13],p=m[14],q=m[15];
  const b00=a*f-b*e,b01=a*g-c*e,b02=a*h-d*e,b03=b*g-c*f,b04=b*h-d*f,b05=c*h-d*g,b06=i*n-j*M,b07=i*p-k*M,b08=i*q-l*M,b09=j*p-k*n,b10=j*q-l*n,b11=k*q-l*p;
  let det=b00*b11-b01*b10+b02*b09+b03*b08-b04*b07+b05*b06;det=1/det;
  o[0]=(f*b11-g*b10+h*b09)*det;o[1]=(c*b10-b*b11-d*b09)*det;o[2]=(n*b05-p*b04+q*b03)*det;o[3]=(k*b04-j*b05-l*b03)*det;
  o[4]=(g*b08-e*b11-h*b07)*det;o[5]=(a*b11-c*b08+d*b07)*det;o[6]=(p*b02-M*b05-q*b01)*det;o[7]=(i*b05-k*b02+l*b01)*det;
  o[8]=(e*b10-f*b08+h*b06)*det;o[9]=(b*b08-a*b10-d*b06)*det;o[10]=(M*b04-n*b02+q*b00)*det;o[11]=(j*b02-i*b04-l*b00)*det;
  o[12]=(f*b07-e*b09-g*b06)*det;o[13]=(a*b09-b*b07+c*b06)*det;o[14]=(n*b01-M*b03-p*b00)*det;o[15]=(i*b03-j*b01+k*b00)*det;return o}

// ---- matrix stack for model building ----
const MS={s:[],d:0,m:null};for(let i=0;i<32;i++)MS.s.push(new Float32Array(16));
function mIdent(){MS.d=0;const m=MS.s[0];m.fill(0);m[0]=m[5]=m[10]=m[15]=1;MS.m=m}
function mPush(){const a=MS.s[MS.d],b=MS.s[++MS.d];b.set(a);MS.m=b}
function mPop(){MS.m=MS.s[--MS.d]}
function mT(x,y,z){const m=MS.m;m[12]+=m[0]*x+m[4]*y+m[8]*z;m[13]+=m[1]*x+m[5]*y+m[9]*z;m[14]+=m[2]*x+m[6]*y+m[10]*z}
function mS(x,y,z){const m=MS.m;if(y===undefined)y=z=x;m[0]*=x;m[1]*=x;m[2]*=x;m[4]*=y;m[5]*=y;m[6]*=y;m[8]*=z;m[9]*=z;m[10]*=z}
function mRY(a){const m=MS.m,c=Math.cos(a),s=Math.sin(a);for(let i=0;i<3;i++){const x=m[i],z=m[8+i];m[i]=x*c-z*s;m[8+i]=x*s+z*c}}
function mRX(a){const m=MS.m,c=Math.cos(a),s=Math.sin(a);for(let i=0;i<3;i++){const y=m[4+i],z=m[8+i];m[4+i]=y*c+z*s;m[8+i]=-y*s+z*c}}
function mRZ(a){const m=MS.m,c=Math.cos(a),s=Math.sin(a);for(let i=0;i<3;i++){const x=m[i],y=m[4+i];m[i]=x*c+y*s;m[4+i]=-x*s+y*c}}
// multiply by a 3x3 (column-major 9)
function mM3(b){const m=MS.m;for(let i=0;i<3;i++){const x=m[i],y=m[4+i],z=m[8+i];m[i]=x*b[0]+y*b[1]+z*b[2];m[4+i]=x*b[3]+y*b[4]+z*b[5];m[8+i]=x*b[6]+y*b[7]+z*b[8]}}
// 3x3 helpers for the ball
function m3rotAxis(o,x,y,z,a){const c=Math.cos(a),s=Math.sin(a),t=1-c;o[0]=t*x*x+c;o[1]=t*x*y+s*z;o[2]=t*x*z-s*y;o[3]=t*x*y-s*z;o[4]=t*y*y+c;o[5]=t*y*z+s*x;o[6]=t*x*z+s*y;o[7]=t*y*z-s*x;o[8]=t*z*z+c;return o}
function m3mul(o,a,b){const r=new Float32Array(9);for(let c=0;c<3;c++)for(let i=0;i<3;i++)r[c*3+i]=a[i]*b[c*3]+a[3+i]*b[c*3+1]+a[6+i]*b[c*3+2];o.set(r);return o}
function m3ortho(m){let l=Math.hypot(m[0],m[1],m[2]);m[0]/=l;m[1]/=l;m[2]/=l;let d=m[0]*m[3]+m[1]*m[4]+m[2]*m[5];m[3]-=d*m[0];m[4]-=d*m[1];m[5]-=d*m[2];
  l=Math.hypot(m[3],m[4],m[5]);m[3]/=l;m[4]/=l;m[5]/=l;m[6]=m[1]*m[5]-m[2]*m[4];m[7]=m[2]*m[3]-m[0]*m[5];m[8]=m[0]*m[4]-m[1]*m[3]}
// basis whose Y column is the unit vector d
function m3fromY(o,dx,dy,dz){let ax=Math.abs(dy)<.9?0:1,ay=Math.abs(dy)<.9?1:0;let xx=ay*dz,xy=-ax*dz,xz=ax*dy-ay*dx;let l=Math.hypot(xx,xy,xz)||1;xx/=l;xy/=l;xz/=l;
  o[0]=xx;o[1]=xy;o[2]=xz;o[3]=dx;o[4]=dy;o[5]=dz;o[6]=xy*dz-xz*dy;o[7]=xz*dx-xx*dz;o[8]=xx*dy-xy*dx;return o}
