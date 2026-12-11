// ---------- WebGL2 renderer ----------
// Frame: two sun-shadow cascades -> opaque scene (HDR, MSAA) -> ambient occlusion -> water, falls and particles
// that refract and reflect the opaque scene -> bloom + sun shafts -> filmic tone map.
let gl = null;
const RND = {
  meshes: [], queue: new Map(), shadowSize: 2048, pcf: 1, pixelRatio: 1, scale: 1,
  sun: [0, 0, 0], sunCol: [0, 0, 0], exposure: 1.0, ripples: new Float32Array(4 * 12), rippleN: 0,
  view: m4(), proj: m4(), vp: m4(), invVP: m4(), lightN: m4(), lightF: m4(), cam: [0, 10, 10], fwd: [0, 0, 1], time: 0,
  bear: new Float32Array([0, -999, 0, 0]), occ: new Float32Array(4), falls: new Float32Array(3),
  near: 0.15, far: 900, samples: 4, ao: true, ssr: true, rays: true, shells: 20, lod: 1, skins: [], sheets: [], outScale: 1
};
const VSTRIDE = 14; // pos3 nrm3 col3 par3 uv2
const SSTRIDE = 15; // skinned: pos3 nrm3 col3 (palette, fur length, roughness) (bone0, bone1, weight0)
const ISTRIDE = 20; // mat4 + tint4

// ---------- shared GLSL ----------
const GLSL_COMMON = `
precision highp float; precision highp int;
precision highp sampler2DShadow; precision highp sampler2DArray;
uniform vec3 uSun; uniform vec3 uSunCol; uniform vec3 uCam; uniform float uTime;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float h31(vec3 p){ p=fract(p*0.3183099+vec3(0.11,0.17,0.13)); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float vn3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x), mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x), f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x), mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x), f.y), f.z); }
float fbm(vec2 p){ float s=0.0,a=0.5; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+vec2(1.7,9.2); a*=0.5; } return s; }
vec3 skyBase(vec3 d){
  float t=clamp(d.y,0.0,1.0), sd=max(dot(d,uSun),0.0);
  vec3 zen=vec3(0.050,0.165,0.50), mid=vec3(0.19,0.40,0.80), hor=vec3(0.55,0.68,0.84);
  vec3 c=mix(hor, mid, smoothstep(0.0,0.2,t)); c=mix(c, zen, smoothstep(0.14,0.85,t));
  c+=vec3(1.0,0.70,0.42)*(pow(sd,5.0)*0.24+pow(sd,40.0)*0.3)*(1.0-t*0.55);
  if(d.y<0.0) c=mix(hor*0.82, vec3(0.13,0.14,0.12), clamp(-d.y*5.0,0.0,1.0));
  return c;
}
float cloudShape(vec2 p){ float b=fbm(p); return b*0.78+fbm(p*3.3+b*1.8)*0.34; }
vec3 skyClouds(vec3 d){
  vec3 c=skyBase(d);
  if(d.y<0.015) return c;
  vec2 p=d.xz/(d.y+0.11)*1.15+vec2(uTime*0.0042,uTime*0.0016);
  float wisp=smoothstep(0.45,0.85,fbm(p*vec2(0.7,2.6)+13.0));
  c=mix(c, vec3(0.95,0.97,1.0), wisp*0.16*smoothstep(0.05,0.3,d.y));
  float s=cloudShape(p), dens=smoothstep(0.545,0.80,s);
  if(dens>0.002){
    float s2=cloudShape(p+normalize(uSun.xz+1e-4)*0.13);
    float lit=clamp(0.66-(s2-s)*3.4-(dens-0.5)*0.22,0.0,1.0);
    vec3 cc=mix(vec3(0.40,0.48,0.64), vec3(1.42,1.34,1.22), lit);
    cc+=uSunCol*pow(max(dot(d,uSun),0.0),10.0)*(1.0-dens)*0.22;
    c=mix(c, cc, dens*smoothstep(0.015,0.2,d.y)*0.94);
  }
  return c;
}
// aerial perspective: distance turns blue, and warm toward the sun; thinner high up
vec3 aerial(vec3 c, vec3 wp){
  vec3 dv=wp-uCam; float d=length(dv); vec3 dir=dv/max(d,1e-3);
  float h=max(0.0,(wp.y+uCam.y)*0.5-4.0);
  float f=1.0-exp(-max(d-22.0,0.0)*0.0025*exp(-h*0.017));
  vec3 haze=skyBase(normalize(vec3(dir.x,0.09,dir.z)))*vec3(0.80,0.88,1.0);
  return mix(c, haze, clamp(f,0.0,0.88));
}
`;

const GLSL_LIGHT = `
uniform highp sampler2DShadow uShN; uniform highp sampler2DShadow uShF;
uniform mat4 uLN; uniform mat4 uLF; uniform float uShTexel; uniform int uPcf;
const vec2 PD[8]=vec2[8](vec2(-0.613,0.617),vec2(0.170,-0.040),vec2(-0.299,-0.794),vec2(0.645,0.493),vec2(-0.651,-0.152),vec2(0.421,-0.656),vec2(0.040,0.871),vec2(0.879,-0.137));
float ign(){ return fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056,0.00583715)))); }
float pcf(highp sampler2DShadow m, vec3 p, float rad){
  float a=ign()*6.2831; mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a));
  int n=uPcf>0?8:4; float s=0.0;
  for(int i=0;i<n;i++) s+=texture(m, vec3(p.xy+R*PD[i]*rad, p.z));
  return s/float(n);
}
float shadowAt(vec3 wp, vec3 N){
  vec3 p=(uLN*vec4(wp+N*0.035,1.0)).xyz*0.5+0.5;
  if(p.x>0.02&&p.x<0.98&&p.y>0.02&&p.y<0.98&&p.z<1.0) return pcf(uShN, vec3(p.xy,p.z-0.00025), uShTexel*2.2);
  p=(uLF*vec4(wp+N*0.16,1.0)).xyz*0.5+0.5;
  if(p.x>0.0&&p.x<1.0&&p.y>0.0&&p.y<1.0&&p.z<1.0) return pcf(uShF, vec3(p.xy,p.z-0.0006), uShTexel*1.4);
  return 1.0;
}
vec3 ambientAt(vec3 N){ return mix(vec3(0.27,0.22,0.14), vec3(0.40,0.56,0.90), N.y*0.5+0.5)*0.96 + vec3(0.07,0.055,0.035)*max(-dot(N,uSun),0.0); }
vec3 litSurface(vec3 base, vec3 N, vec3 V, float rough, float metal, float ao, float wrap, float specK, float sh){
  float NL=max((dot(N,uSun)+wrap)/(1.0+wrap),0.0);
  vec3 H=normalize(uSun+V);
  float NH=max(dot(N,H),0.0), NV=max(dot(N,V),1e-3), VH=max(dot(V,H),0.0);
  float a=max(rough*rough,0.035), a2=a*a, dd=NH*NH*(a2-1.0)+1.0, D=a2/(3.14159*dd*dd);
  vec3 F0=mix(vec3(0.04),base,metal);
  vec3 F=F0+(1.0-F0)*pow(max(1.0-VH,0.0),5.0);
  float G=0.25/max(mix(NL*NV*2.0, NL+NV, a),0.05);
  vec3 col=base*(1.0-metal)*(ambientAt(N)*ao + uSunCol*NL*sh) + min(D*G,12.0)*F*uSunCol*max(dot(N,uSun),0.0)*sh*specK;
  vec3 R=reflect(-V,N);
  vec3 env=mix(skyBase(R), ambientAt(R)*1.1, rough);
  vec3 Fe=F0+(max(vec3(1.0-rough),F0)-F0)*pow(max(1.0-NV,0.0),5.0);
  col+=env*Fe*ao*specK*(1.0-rough*0.8)*(metal>0.5?1.0:0.5);
  return col;
}
`;

const GLSL_SWAY = `
vec4 sway(vec4 w, vec3 p, float m){
  if(m<-2.5 && m>-3.5){
    float h=max(p.y-1.4,0.0), ph=w.x*0.19+w.z*0.15, gust=0.55+0.45*sin(uTime*0.37+ph*0.4);
    w.x+=(sin(uTime*1.25+ph)*0.011+sin(uTime*3.1+p.x*1.7+p.z*2.3)*0.004)*h*gust;
    w.z+=sin(uTime*1.05+ph*1.3)*0.008*h*gust;
    w.y+=sin(uTime*2.6+p.x*2.1+p.z*1.7)*0.014*min(h,1.0)*gust;
  } else if(m<-6.5 && m>-7.5){
    float h=p.y, ph=w.x*0.5+w.z*0.37, gust=0.5+0.5*sin(uTime*0.6+w.x*0.07+w.z*0.05);
    w.x+=(sin(uTime*2.1+ph)*0.09+sin(uTime*5.3+ph*2.7)*0.03)*h*h*2.0*gust; w.z+=sin(uTime*1.7+ph*1.4)*0.12*h*h*gust;
    vec2 d=w.xz-uBear.xz; float dl=length(d); float k=smoothstep(1.3,0.2,dl)*h*1.4*step(abs(w.y-uBear.y),1.6); w.xz+=d/max(dl,1e-3)*k; w.y-=k*0.4;
  }
  return w;
}
`;

// ---------- opaque scenery ----------
const VS_MAIN = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in vec3 aCol;
layout(location=3) in vec3 aPar; layout(location=4) in vec2 aUv;
layout(location=5) in vec4 iM0; layout(location=6) in vec4 iM1; layout(location=7) in vec4 iM2; layout(location=8) in vec4 iM3;
layout(location=9) in vec4 iTint;
uniform mat4 uVP; uniform float uTime; uniform vec4 uBear;
out vec3 vW; out vec3 vN; out vec3 vCol; out vec3 vPar; out vec2 vUv; out float vA; out vec3 vO;
${GLSL_SWAY}
void main(){
  mat4 M=mat4(iM0,iM1,iM2,iM3);
  vec4 w=sway(M*vec4(aPos,1.0), aPos, aPar.z);
  vW=w.xyz; vO=aPos; vN=mat3(M)*aNrm;
  vec3 c=aCol; if(aUv.x<-1.5 || aUv.x>-0.5 && aPar.z<-2.5 && aPar.z>-3.5) c*=iTint.rgb; if(aPar.z<-3.5 && aPar.z>-4.5) c=aCol*iTint.rgb;
  vCol=c; vPar=aPar; vUv=aUv; vA=iTint.a;
  gl_Position=uVP*w;
}`;

const GLSL_DISSOLVE = `
uniform vec4 uOcc; uniform float uSolid;
const float bayer[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
float bay(){ ivec2 q=ivec2(gl_FragCoord.xy)&3; return (bayer[q.y*4+q.x]+0.5)/16.0; }
// things between the lens and the bear dissolve so the bear never vanishes behind a pine
float occFade(vec3 wp){
  if(uOcc.w<0.5 || uSolid>0.5) return 0.0;
  vec3 cv=uOcc.xyz-uCam; float L=length(cv); vec3 dir=cv/max(L,1e-3); vec3 pw=wp-uCam; float t=dot(pw,dir);
  float r=length(pw-dir*t), k=0.0;
  if(t>0.05 && t<L-1.4) k=smoothstep(1.6+t/L*1.6, 0.5, r)*smoothstep(L-1.4, L-2.6, t);
  return max(k, smoothstep(4.0, 1.6, length(pw)));
}
void dissolve(vec3 wp){ float k=occFade(wp); if(k>0.0 && bay()<k*0.95) discard; }
`;

const FS_MAIN = `#version 300 es
${GLSL_COMMON}
${GLSL_LIGHT}
${GLSL_DISSOLVE}
in vec3 vW; in vec3 vN; in vec3 vCol; in vec3 vPar; in vec2 vUv; in float vA; in vec3 vO;
uniform sampler2D uAtlas; uniform sampler2DArray uGndA; uniform sampler2DArray uGndN; uniform sampler2DArray uBarkA; uniform sampler2DArray uBarkN;
out vec4 frag;

vec2 gX, gY;
vec4 gndA(int l, vec2 uv, float s){ return textureGrad(uGndA, vec3(uv*s, float(l)), gX*s, gY*s); }
vec2 gndN(int l, vec2 uv, float s){ return textureGrad(uGndN, vec3(uv*s, float(l)), gX*s, gY*s).rg*2.0-1.0; }
float hblend(float k, float hn, float ho){ float t=clamp((k-0.5)*2.2+(hn-ho)*1.4+0.5,0.0,1.0); return mix(t*smoothstep(0.0,0.2,k),1.0,smoothstep(0.82,1.0,k)); }
// triplanar rock: albedo, and a world-space bumped normal
vec3 rockTri(vec3 p, inout vec3 N, float s, out float ht){
  vec3 w=pow(abs(N),vec3(4.0)); w/=w.x+w.y+w.z;
  vec4 ax=texture(uGndA, vec3(p.zy*s,3.0)), ay=texture(uGndA, vec3(p.xz*s,3.0)), az=texture(uGndA, vec3(p.xy*s,3.0));
  vec2 nx=texture(uGndN, vec3(p.zy*s,3.0)).rg*2.0-1.0, ny=texture(uGndN, vec3(p.xz*s,3.0)).rg*2.0-1.0, nz=texture(uGndN, vec3(p.xy*s,3.0)).rg*2.0-1.0;
  N=normalize(N + vec3(0.0,nx.y,nx.x)*w.x*0.9 + vec3(ny.x,0.0,ny.y)*w.y*0.9 + vec3(nz.x,nz.y,0.0)*w.z*0.9);
  ht=ax.a*w.x+ay.a*w.y+az.a*w.z;
  return ax.rgb*w.x+ay.rgb*w.y+az.rgb*w.z;
}
void main(){
  if(vA<0.999 && bay()>vA) discard;
  float mat=-vPar.z;
  if(mat<0.5 || mat>1.5 && mat<9.5) dissolve(vW);
  vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N;
  vec3 V=normalize(uCam-vW);
  vec3 base=vCol; float rough=vPar.x, metal=vPar.y, emis=max(vPar.z,0.0), ao=1.0, wrap=0.0, specK=1.0;
  if(mat>0.5){
    emis=0.0; metal=0.0;
    if(mat<1.5){ // ground: meadow, forest litter, moss, trail, river gravel and rock, blended by height
      float trail=vPar.x, rockW=vPar.y, shore=vCol.r, moss=vCol.g, canopy=vCol.b;
      vec2 xz=vW.xz; gX=dFdx(xz); gY=dFdy(xz);
      float macro=vn(xz*0.047+3.0), macro2=vn(xz*0.23+11.0), macro3=fbm(xz*0.6);
      vec2 rx=mat2(0.8,0.6,-0.6,0.8)*xz;
      vec4 a=gndA(0,xz,0.45); a.rgb=mix(a.rgb, gndA(0,rx,0.12).rgb, 0.4);
      a.rgb*=mix(vec3(0.80,0.90,0.84), vec3(1.20,1.06,0.80), smoothstep(0.3,0.72,macro));
      vec2 tn=gndN(0,xz,0.45);
      float k=hblend(smoothstep(0.12,0.72,canopy*1.25+(macro3-0.5)*0.9+(macro2-0.5)*0.4), 0.55, a.a);
      if(k>0.001){ vec4 b=gndA(2,xz,0.52); b.rgb=mix(b.rgb, gndA(2,rx,0.17).rgb,0.3); a=mix(a,b,k); tn=mix(tn,gndN(2,xz,0.52),k); }
      k=hblend(clamp(moss*(0.35+macro2*0.9),0.0,0.92), macro3, a.a);
      if(k>0.001){ vec4 b=gndA(5,xz,0.5); a=mix(a,b,k); tn=mix(tn,gndN(5,xz,0.5),k); }
      k=hblend(clamp(trail*1.15+(macro3-0.5)*0.35*step(0.01,trail),0.0,1.0), 1.0-macro3, a.a);
      if(k>0.001){ vec4 b=gndA(1,xz,0.42); b.rgb=mix(b.rgb, gndA(1,rx,0.11).rgb,0.35); a=mix(a,b,k); tn=mix(tn,gndN(1,xz,0.42),k); }
      k=hblend(clamp(shore*1.1,0.0,1.0), macro3, a.a);
      if(k>0.001){ vec4 b=gndA(4,xz,0.5); b.rgb*=mix(1.0,0.42,smoothstep(0.6,0.95,shore)); a=mix(a,b,k); tn=mix(tn,gndN(4,xz,0.5),k); }
      base=a.rgb*(0.82+0.36*macro2);
      N=normalize(N+vec3(tn.x,0.0,tn.y)*0.85);
      rough=mix(0.93, 0.55, smoothstep(0.7,1.0,shore)); specK=0.35;
      if(rockW>0.001){
        vec3 Nr=N; float ht; vec3 rk=rockTri(vW, Nr, 0.3, ht);
        float rkK=hblend(rockW, ht, a.a);
        rk*=0.72+0.5*vn(vec2(vW.y*0.9+vn(xz*0.2)*2.0, (vW.x+vW.z)*0.05));
        base=mix(base, rk*0.55, rkK); N=normalize(mix(N,Nr,rkK));
      }
      ao=1.0-canopy*0.42; base*=1.0-canopy*0.1;
      if(vCol.r<0.0){   // valley walls: dark scrub and moss under the rim forest
        vec3 scrub=mix(vec3(0.014,0.028,0.012), vec3(0.050,0.066,0.026), smoothstep(0.3,0.7,macro2))*(0.55+0.9*macro3);
        base=mix(base, scrub, clamp(-vCol.r,0.0,1.0)*(1.0-trail)*0.92);
      }
    } else if(mat<2.5){ // bark
      float layer=vPar.y;
      vec3 t=texture(uBarkA, vec3(vUv,layer)).rgb; vec2 bn=texture(uBarkN, vec3(vUv,layer)).rg*2.0-1.0;
      vec3 T=normalize(cross(vec3(0.0,1.0,0.0),N)+vec3(1e-4)), B=cross(N,T);
      N=normalize(N+(T*bn.x+B*bn.y)*0.9);
      base=t*vCol;
      float mossB=smoothstep(0.55,0.75,vn(vW.xz*3.0+vW.y*2.0))*smoothstep(1.6,0.1,vO.y)*step(layer,1.5);
      base=mix(base, vec3(0.045,0.085,0.012), mossB*0.8);
      rough=0.92; specK=0.3; ao=0.55+0.45*smoothstep(-0.1,1.6,vO.y);
    } else if(mat<4.5){ // rock: stone, lichen, moss on the tops
      float ht; vec3 rk=rockTri(vW, N, 0.42, ht);
      base=rk*vCol*0.82;
      float m=smoothstep(0.55,0.92,N.y+(vn(vW.xz*1.9)-0.5)*0.7)*smoothstep(0.4,0.62,fbm(vW.xz*0.55+vW.y*0.3));
      if(m>0.001){ gX=dFdx(vW.xz); gY=dFdy(vW.xz); base=mix(base, gndA(5,vW.xz,0.8).rgb, m*0.92); }
      rough=0.86; specK=0.45; ao=0.55+0.45*smoothstep(-0.8,0.8,N.y);
    } else if(mat<8.5){ // sawn timber
      float g=vn(vec2(vO.x*2.2+vn(vO.xz*3.0)*2.0, (vO.y+vO.z)*46.0)), k=vn(vec2(vO.x*14.0,(vO.y+vO.z)*14.0));
      base*=0.66+0.55*g+0.18*(k-0.5);
      base=mix(base, vec3(dot(base,vec3(0.33)))*vec3(1.0,0.98,0.93), 0.3*vn(vO.xz*2.0+4.0));
      rough=0.78;
    } else if(mat<9.5){ // woven wicker
      vec2 q=vec2(vO.x+vO.z, vO.y)*vec2(34.0,46.0); float w=step(0.5,fract((floor(q.x)+floor(q.y))*0.5));
      float s=sin(fract(w>0.5?q.x:q.y)*3.14159);
      base*=0.45+0.75*s+0.12*w; rough=0.7;
    } else if(mat<10.5){ // distant ranges: forest below, rock and snow above
      float n=fbm(vW.xz*0.045), n2=vn(vW.xz*0.33), y=vW.y+n*22.0;
      N=normalize(N+vec3(fbm(vec2(vW.x+vW.y,vW.z)*0.07)-0.47, 0.0, fbm(vec2(vW.x,vW.z-vW.y)*0.07+9.0)-0.47)*1.9);
      vec3 forest=mix(vec3(0.012,0.030,0.016), vec3(0.045,0.075,0.028), smoothstep(0.35,0.65,n))*(0.55+0.9*n2);
      forest*=0.5+smoothstep(0.35,0.7,vn(vec2(vW.x*0.9+vW.z*0.9, vW.y*0.45)))*1.0;
      vec3 stone=vec3(0.19,0.175,0.16)*(0.45+1.1*fbm(vec2(vW.x+vW.z,vW.y*2.6)*0.07))*(0.75+0.5*vn(vec2((vW.x-vW.z)*0.35, vW.y*0.06)));
      float rk=max(smoothstep(50.0,66.0,y), smoothstep(0.35,0.62,1.0-N.y));
      base=mix(forest, stone, rk);
      float gully=vn(vec2((vW.x+vW.z)*0.22, vW.y*0.045)), snow=smoothstep(66.0,88.0,y+gully*26.0-10.0)*smoothstep(0.3,0.66,N.y+n*0.3+gully*0.18);
      base=mix(base, vec3(0.66,0.70,0.76), snow);
      rough=0.95; specK=0.1;
    } else { // fish: dark spotted back, silver flank, a blush along the side
      float sc=vn(vec2(vO.z*150.0, vO.y*150.0+vO.x*90.0));
      base*=0.86+0.28*sc;
      float spots=step(0.78,vn(vO.zx*55.0))*smoothstep(0.0,0.05,vO.y);
      base*=1.0-spots*0.7; base+=vec3(0.07,0.085,0.09)*smoothstep(0.04,-0.05,vO.y); rough=0.3; metal=0.35;
    }
  } else if(vUv.x>-0.5){ vec4 t=texture(uAtlas, vUv); base=mix(base, t.rgb, t.a); }
  else { base*=0.9+0.2*vn3(vO*38.0); }
  float sh=shadowAt(vW, N);
  vec3 col=litSurface(base, N, V, rough, metal, ao, wrap, specK, sh) + base*emis;
  col=aerial(col, vW);
  frag=vec4(col*OUTSCALE,1.0);
}`;

// ---------- foliage: leaf cards, grass blades, flower heads ----------
const FS_LEAF = `#version 300 es
${GLSL_COMMON}
${GLSL_LIGHT}
${GLSL_DISSOLVE}
in vec3 vW; in vec3 vN; in vec3 vCol; in vec3 vPar; in vec2 vUv; in float vA; in vec3 vO;
uniform sampler2D uLeaf; uniform float uA2C;
out vec4 frag;
void main(){
  if(vA<0.999 && bay()>vA) discard;
  bool card=vPar.z>-3.5;
  float fade=occFade(vW); if(uA2C<0.5 && bay()<fade*0.95) discard;
  vec3 V=normalize(uCam-vW), N=normalize(vN), base=vCol; float cover=1.0, ao=1.0, tip=1.0, thru=0.6;
  if(card){
    vec4 t=texture(uLeaf, vUv);
    vec2 dx=dFdx(vUv*1024.0), dy=dFdy(vUv*1024.0);
    float mip=max(0.0, 0.5*log2(max(dot(dx,dx),dot(dy,dy))));
    float a=t.a*(1.0+mip*0.24);   // keep distant crowns as full as near ones
    if(uA2C>0.5){ cover=clamp((a-0.45)/max(fwidth(a),0.02)+0.5,0.0,1.0); if(cover<0.03) discard; }
    else if(a<0.45) discard;
    base=vCol*t.rgb*1.22; ao=vPar.x;
  } else {
    if(!gl_FrontFacing) N=-N;
    N=normalize(N+vec3(0.0,1.1,0.0));
    tip=clamp(vUv.y,0.0,1.0); base*=0.55+0.55*tip; ao=0.45+0.55*tip; thru=0.45;
  }
  float sh=shadowAt(vW, N);
  float NL=max((dot(N,uSun)+0.45)/1.45,0.0);
  float back=pow(max(dot(-V,uSun),0.0),3.0)*0.8+0.2*max(dot(-N,uSun),0.0);
  vec3 col=base*(ambientAt(N)*ao*1.05 + uSunCol*(NL*sh*(0.35+0.65*ao)*0.92));
  col+=base*vec3(1.1,1.2,0.55)*uSunCol*back*sh*thru*0.34*(0.4+0.6*ao);
  vec3 H=normalize(uSun+V); col+=uSunCol*pow(max(dot(N,H),0.0),26.0)*0.014*sh*ao;
  col=aerial(col, vW);
  if(uA2C>0.5){ cover*=1.0-fade*0.92; if(cover<0.04) discard; }
  frag=vec4(col*OUTSCALE, cover);
}`;

// ---------- creatures: skinned meshes; the bear's coat is drawn as stacked shells ----------
const VS_SKIN = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in vec3 aCol;
layout(location=3) in vec3 aMat; layout(location=4) in vec3 aBone;
uniform mat4 uVP; uniform mat4 uBones[16]; uniform float uShells; uniform float uTime;
out vec3 vW; out vec3 vN; out vec3 vCol; out vec3 vRest; out vec3 vRN; flat out int vPal; out float vShell; out float vFur; out float vRough;
void main(){
  mat4 B=uBones[int(aBone.x)]*aBone.z + uBones[int(aBone.y)]*(1.0-aBone.z);
  float s=float(gl_InstanceID)/max(uShells,1.0);   // never divide by zero, even in an unused branch: phone GPUs drop the mesh
  vec3 lay=vec3(0.0,-0.9,-1.05); lay-=aNrm*dot(aNrm,lay);   // the coat lies back and down
  vec3 p=aPos+aNrm*aMat.y*s + lay*aMat.y*s*s*1.05;
  p.x+=sin(uTime*2.3+aPos.z*7.0+aPos.y*5.0)*aMat.y*s*s*0.09;
  vec4 w=B*vec4(p,1.0);
  vW=w.xyz; vN=mat3(B)*aNrm; vCol=aCol; vRest=aPos+lay*aMat.y*s*s*0.0; vRN=aNrm;
  vPal=int(floor(aMat.x+0.5)); vShell=s; vFur=aMat.y; vRough=aMat.z;
  gl_Position=uVP*w;
}`;
const FS_SKIN = `#version 300 es
${GLSL_COMMON}
${GLSL_LIGHT}
in vec3 vW; in vec3 vN; in vec3 vCol; in vec3 vRest; in vec3 vRN; flat in int vPal; in float vShell; in float vFur; in float vRough;
uniform vec3 uPal[10]; uniform float uWet; uniform float uShells;
out vec4 frag;
void main(){
  vec3 N=normalize(vN), V=normalize(uCam-vW), base=vCol; float ao=1.0, wrap=0.0, rough=vRough, specK=1.0, rim=0.0, trim=1.0;
  int pal=vPal; float y=vRest.y, ax=abs(vRest.x);
  if(pal==10){ pal = (y>1.508+ax*ax*1.5 && ax<0.12) ? 0 : y<0.985 ? 2 : y<1.014 ? 5 : 1;
    if(pal==1 && (y>1.482+ax*ax*1.5 && ax<0.09 || ax<0.007 && vRest.z>0.05)) trim=0.68; }
  else if(pal==11){ pal = y>1.215 ? 1 : y>0.893 ? 8 : 0; if(pal==8 && y<0.915) trim=0.72; }
  else if(pal==12){ pal = y<0.178 ? 3 : 2; if(y<0.027) trim=0.35; }
  bool fur=pal==9;
  if(vShell>0.001 && (!fur || vFur<0.003)) discard;   // real shells start at 1/shells, so people can't be caught by rounding
  if(fur){
    if(vShell>0.0){
      vec3 c=vRest*vec3(175.0,175.0,95.0); c+=vec3(vn3(vRest*17.0), vn3(vRest*17.0+9.0), 0.0)*1.3;
      float h=h31(floor(c));
      float clumpK=vn3(vRest*vec3(40.0,40.0,14.0));
      if(h*0.86+clumpK*0.24 < vShell*0.93) discard;
    }
    float streak=vn3(vRest*vec3(105.0,105.0,15.0)), clumpC=vn3(vRest*vec3(26.0,26.0,7.0)), big=vn3(vRest*3.2);
    float coarse=smoothstep(0.004,0.03,vFur);
    base*=mix(0.96, 0.68, coarse)+(0.14+0.32*coarse)*streak+(0.06+0.16*coarse)*clumpC;
    base*=0.88+0.26*big;
    // sun-bleached, silver-tipped guard hairs over the hump and back
    float back=smoothstep(0.35,0.9,vRN.y)*smoothstep(0.75,1.35,vRest.y);
    base=mix(base, base*1.7+vec3(0.035,0.026,0.014), back*smoothstep(0.45,1.0,vShell)*smoothstep(0.3,0.75,clumpC)*0.8);
    ao=mix(0.48,1.08,clamp(vShell*1.15,0.0,1.0));
    if(uShells<0.5) ao=0.9;
    base*=mix(1.0,0.55,uWet);
    rough=mix(0.9,0.42,uWet); wrap=0.55; rim=mix(0.55,0.2,uWet); specK=mix(0.12,0.7,uWet);
  } else if(pal>=0){
    base=uPal[pal]*vCol*trim;
    if(uWet>0.5 && (pal==1 || pal==8 && uWet>1.5)){
      float u=vRest.x+vRest.z*0.7;
      float sy=step(0.62,fract(vRest.y*17.0)), sx=step(0.62,fract(u*17.0));
      base*=1.12-0.3*sy-0.3*sx; base=mix(base, vec3(0.5,0.46,0.4), step(0.93,fract(vRest.y*17.0+0.18))*0.35+step(0.93,fract(u*17.0+0.18))*0.35);
    }
    if(pal==0){ wrap=0.3; rough=0.58; specK=0.55; base*=0.92+0.16*vn3(vRest*60.0); base=mix(base, base*vec3(1.12,0.86,0.8), smoothstep(0.55,0.8,vn3(vRest*19.0))*0.4); }
    else if(pal==6||pal==7){ specK=1.0; }
    else if(pal==4){ base*=0.7+0.6*vn3(vRest*vec3(300.0,80.0,300.0)); }
    else if(pal==3){ base*=0.8+0.35*vn3(vRest*55.0); rough=0.6; specK=0.5; }
    else { // woven cloth with creases
      float weave=vn3(vRest*210.0), fold=vn3(vRest*vec3(13.0,31.0,13.0)+vn3(vRest*7.0)*2.0);
      base*=0.86+0.14*weave+0.28*(fold-0.35); rough=0.9; wrap=0.18; specK=0.25; rim=0.18;
    }
  } else { base*=0.94+0.12*vn3(vRest*90.0); }
  float sh=shadowAt(vW, N);
  vec3 col=litSurface(base, N, V, rough, 0.0, ao, wrap, specK, sh);
  if(fur) col+=base*ambientAt(N)*0.45*ao;
  if(rim>0.0) col+=base*pow(1.0-clamp(dot(N,V),0.0,1.0),3.0)*rim*(ambientAt(N)*1.6+uSunCol*0.55*sh*ao);
  col=aerial(col, vW);
  frag=vec4(col*OUTSCALE,1.0);
}`;

// ---------- shadow casters ----------
const VS_SHADOW = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=3) in vec3 aPar; layout(location=4) in vec2 aUv;
layout(location=5) in vec4 iM0; layout(location=6) in vec4 iM1; layout(location=7) in vec4 iM2; layout(location=8) in vec4 iM3;
layout(location=9) in vec4 iTint;
uniform mat4 uLVP; uniform float uTime; uniform vec4 uBear; out float vA; out vec2 vUv; flat out int vCard;
${GLSL_SWAY}
void main(){ vA=iTint.a; vUv=aUv; vCard=(aPar.z<-2.5&&aPar.z>-3.5)?1:0; gl_Position=uLVP*sway(mat4(iM0,iM1,iM2,iM3)*vec4(aPos,1.0), aPos, aPar.z); }`;
const FS_SHADOW = `#version 300 es
precision highp float; in float vA; in vec2 vUv; flat in int vCard; uniform sampler2D uLeaf; out vec4 o;
void main(){ if(vA<0.5) discard; if(vCard==1 && texture(uLeaf,vUv).a<0.4) discard; o=vec4(1.0); }`;
const VS_SKINSHADOW = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=3) in vec3 aMat; layout(location=4) in vec3 aBone;
uniform mat4 uLVP; uniform mat4 uBones[16]; out float vA; out vec2 vUv; flat out int vCard;
void main(){ mat4 B=uBones[int(aBone.x)]*aBone.z + uBones[int(aBone.y)]*(1.0-aBone.z); vA=1.0; vUv=vec2(0.0); vCard=0; gl_Position=uLVP*(B*vec4(aPos+aNrm*aMat.y*0.55,1.0)); }`;

// ---------- sky ----------
const VS_SKY = `#version 300 es
uniform mat4 uInvVP; out vec3 vDir;
void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2), float(gl_VertexID&2))*2.0-1.0;
  vec4 a=uInvVP*vec4(p,1.0,1.0); vDir=a.xyz/a.w; gl_Position=vec4(p,0.99999,1.0); }`;
const FS_SKY = `#version 300 es
${GLSL_COMMON}
in vec3 vDir; out vec4 frag;
void main(){
  vec3 d=normalize(vDir-uCam);
  vec3 c=skyClouds(d);
  float sd=max(dot(d,uSun),0.0);
  c+=uSunCol*(smoothstep(0.99988,0.99996,sd)*9.0+pow(sd,350.0)*0.55);
  frag=vec4(c*OUTSCALE,1.0);
}`;

const GLSL_DEPTH = `
uniform sampler2D uDepthTex; uniform float uNear; uniform float uFar;
float linZ(float d){ float z=d*2.0-1.0; return 2.0*uNear*uFar/(uFar+uNear-z*(uFar-uNear)); }
`;

// ---------- water: refracts the bed, reflects the bank, foams where it should ----------
const VS_WATER = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=2) in vec3 aCol;
uniform mat4 uVP; out vec3 vW; out float vDepth; out vec2 vFlow;
void main(){ vW=aPos; vDepth=aCol.r; vFlow=aCol.gb; gl_Position=uVP*vec4(aPos,1.0); }`;
const FS_WATER = `#version 300 es
${GLSL_COMMON}
${GLSL_LIGHT}
${GLSL_DEPTH}
in vec3 vW; in float vDepth; in vec2 vFlow; out vec4 frag;
uniform vec3 uFalls; uniform mat4 uVP;
uniform vec4 uRip[12]; uniform int uRipN; uniform vec3 uAbsorb; uniform vec3 uScatter; uniform float uScale; uniform int uSSR;
uniform sampler2D uOpaque; uniform sampler2D uWN; uniform sampler2D uFoam; uniform vec2 uRes;
vec2 wn(vec2 uv){ return texture(uWN, uv).rg*2.0-1.0; }
void main(){
  float t=uTime, fl=length(vFlow);
  vec2 fd=fl>0.01? vFlow/fl : vec2(0.0,1.0);
  vec2 uv=vW.xz*uScale*0.19;
  // two flow phases cross-faded, so the current carries the ripples without stretching them
  float p0=fract(t*0.32), p1=fract(t*0.32+0.5), k=abs(p0*2.0-1.0);
  vec2 flow=vFlow*0.55;
  vec2 g=mix(wn(uv-flow*p0), wn(uv-flow*p1+0.37), k)*(0.5+min(fl,1.2)*0.8);
  g+=wn(vW.xz*0.37+vec2(t*0.031,t*0.022))*0.33+wn(vW.xz*0.081-vec2(t*0.011,-t*0.008))*0.42;
  g*=0.2;
  for(int i=0;i<12;i++){ if(i>=uRipN) break; vec4 r=uRip[i]; float age=t-r.z; if(age<0.0||age>3.0) continue;
    vec2 d=vW.xz-r.xy; float dist=length(d); float ring=dist-age*2.4;
    float w=exp(-ring*ring*3.0)*exp(-age*1.3)*r.w;
    g+=normalize(d+1e-4)*cos(ring*9.0)*w*0.55; }
  vec2 fdv=vW.xz-uFalls.xz; float fdst=length(fdv), churn=smoothstep(6.2,1.0,fdst);
  g+=wn(vW.xz*0.55+vec2(sin(t*1.7),t*1.3)*0.4)*churn*0.5;
  vec3 N=normalize(vec3(g.x,1.0,g.y));
  vec3 V=normalize(uCam-vW);
  vec2 suv=gl_FragCoord.xy/uRes;
  float wD=1.0/gl_FragCoord.w;
  float sceneD=linZ(texture(uDepthTex,suv).r), thick=max(sceneD-wD,0.0);
  vec2 ruv=suv+vec2(N.x,N.z)*0.06*clamp(thick,0.0,1.0)/(1.0+wD*0.07);
  float rd=linZ(texture(uDepthTex,ruv).r); if(rd<wD){ ruv=suv; rd=sceneD; }
  vec3 refr=texture(uOpaque,ruv).rgb/OUTSCALE;
  float sh=shadowAt(vW, vec3(0.0,1.0,0.0));
  vec3 bed=uCam+(vW-uCam)*(rd/wD);
  float ca=texture(uWN,bed.xz*0.27+vec2(t*0.037,t*0.021)).r, cb=texture(uWN,bed.xz*0.21-vec2(t*0.029,-t*0.018)).g;
  float caust=pow(clamp(1.0-abs(ca-cb)*3.0,0.0,1.0),9.0)*exp(-max(vDepth,0.0)*1.6)*sh;
  refr*=1.0+caust*0.32;
  float path=min(max(rd-wD,0.0), max(vDepth,0.0)*2.6+0.35);
  vec3 T=exp(-uAbsorb*path);
  vec3 body=refr*T + uScatter*(1.0-T)*(uSunCol*0.22*(0.35+0.65*sh)+vec3(0.12,0.18,0.28));
  vec3 R=reflect(-V,N); R.y=abs(R.y)+0.012; R=normalize(R);
  vec3 refl=skyClouds(R);
  if(uSSR==1){
    vec3 p=vW; float stp=0.35+wD*0.012;
    for(int i=0;i<28;i++){
      p+=R*stp; stp*=1.17;
      vec4 c=uVP*vec4(p,1.0); if(c.w<=uNear) break;
      vec2 s=c.xy/c.w*0.5+0.5; if(s.x<0.0||s.x>1.0||s.y<0.0||s.y>1.0) break;
      float sd=linZ(texture(uDepthTex,s).r);
      if(c.w>sd && c.w-sd<max(1.2,stp*1.6) && sd<uFar*0.8){
        vec3 lo=p-R*(stp/1.17), hi=p;
        for(int j=0;j<4;j++){ vec3 m=(lo+hi)*0.5; vec4 cm=uVP*vec4(m,1.0); vec2 sm=cm.xy/cm.w*0.5+0.5; if(cm.w>linZ(texture(uDepthTex,sm).r)) hi=m; else lo=m; s=sm; }
        float edge=smoothstep(0.0,0.08,s.x)*smoothstep(1.0,0.92,s.x)*smoothstep(1.0,0.9,s.y);
        refl=mix(refl, texture(uOpaque,s).rgb/OUTSCALE, edge); break;
      }
    }
  }
  float fres=0.025+0.975*pow(1.0-clamp(dot(N,V),0.0,1.0),5.0);
  vec3 col=mix(body, refl, clamp(fres,0.0,1.0));
  vec3 H=normalize(uSun+V); float NH=max(dot(N,H),0.0);
  col+=uSunCol*(pow(NH,700.0)*3.5+pow(NH,90.0)*0.06)*sh;
  // foam: streaks running with the current, lace at the shore, churn below the falls
  vec2 q=vec2(dot(vW.xz,fd), dot(vW.xz,vec2(-fd.y,fd.x)));
  float lace=texture(uFoam, vW.xz*0.42+vec2(t*0.035,-t*0.021)).r, soft=texture(uFoam, vW.xz*0.13-vec2(t*0.02,t*0.013)).b;
  float foam=0.0;
  if(fl>0.01){ float s1=texture(uFoam, vec2(q.y*0.19, q.x*0.045-t*fl*0.07)).g; foam+=smoothstep(0.8,0.99,s1)*lace*0.24*min(fl,1.2)*smoothstep(0.38,0.66,soft); }
  foam+=smoothstep(0.1,0.01,vDepth+(soft-0.5)*0.18)*smoothstep(0.45,0.9,lace)*0.45;
  if(churn>0.001){ float a1=texture(uFoam, vW.xz*0.3+vec2(sin(t*1.1)*0.1,t*0.19)).r, a2=texture(uFoam, vW.xz*0.55-vec2(t*0.13,t*0.07)).b;
    foam+=churn*smoothstep(0.25,0.9,a1*0.7+a2*0.7+churn*0.45-0.25); }
  foam=clamp(foam,0.0,1.0);
  vec3 foamC=vec3(0.78,0.83,0.85)*(ambientAt(vec3(0.0,1.0,0.0))*0.75+uSunCol*0.24*sh);
  col=mix(col, foamC, foam*0.9);
  col=aerial(col, vW);
  float alpha=max(smoothstep(0.0,0.1,thick), foam*0.8);
  frag=vec4(col*OUTSCALE, alpha);
}`;

// ---------- the waterfall: layered sheets of falling water ----------
const VS_FALL = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=2) in vec3 aCol; layout(location=4) in vec2 aUv;
uniform mat4 uVP; uniform float uTime; out vec3 vW; out vec2 vUv; out float vLayer;
void main(){ vUv=aUv; vLayer=aCol.r; vec3 p=aPos;
  p.x+=sin(uTime*7.0+aUv.y*17.0+aUv.x*5.0+aCol.r*40.0)*0.05*aUv.y; p.z+=sin(uTime*5.5+aUv.y*23.0+aUv.x*9.0)*0.06*aUv.y;
  vW=p; gl_Position=uVP*vec4(p,1.0); }`;
const FS_FALL = `#version 300 es
${GLSL_COMMON}
${GLSL_LIGHT}
${GLSL_DEPTH}
in vec3 vW; in vec2 vUv; in float vLayer; out vec4 frag; uniform sampler2D uFoam; uniform vec2 uRes;
void main(){
  float u=vUv.x, v=vUv.y, drop=sqrt(v+0.03)*2.6;
  float s1=texture(uFoam, vec2(u*0.55+vLayer*0.37, drop*0.34-uTime*0.62)).g;
  float s2=texture(uFoam, vec2(u*1.15+vLayer*0.71, drop*0.62-uTime*1.15)).r;
  float s3=texture(uFoam, vec2(u*0.3-vLayer*0.23, drop*0.2-uTime*0.4)).b;
  float s4=texture(uFoam, vec2(u*2.9+vLayer*0.13, drop*0.16-uTime*0.34)).g;
  float body=s1*0.5+s2*0.42+(s3-0.5)*1.3+(s4-0.5)*0.35;
  float edge=smoothstep(1.0,0.55,abs(u)+(s3-0.5)*0.75+(s1-0.5)*0.25);
  float a=edge*clamp((body-0.2)*1.35+v*0.3+(vLayer<0.5?0.34:-0.08),0.0,1.0);
  float soft=clamp((linZ(texture(uDepthTex,gl_FragCoord.xy/uRes).r)-1.0/gl_FragCoord.w)*1.4,0.0,1.0);
  a*=mix(1.0,soft,0.85);
  if(a<0.01) discard;
  float sh=shadowAt(vW, vec3(0.0,0.0,1.0));
  float white=smoothstep(0.3,0.95,body+v*0.28);
  vec3 c=mix(vec3(0.17,0.30,0.33), vec3(0.94,0.97,1.0), white)*(vec3(0.34,0.46,0.62)+uSunCol*0.22*(0.4+0.6*sh));
  c=aerial(c, vW);
  frag=vec4(c*OUTSCALE, a);
}`;

// ---------- particles ----------
const VS_PART = `#version 300 es
layout(location=0) in vec4 pPos; layout(location=1) in vec4 pCol; layout(location=2) in vec2 pExt;
uniform mat4 uVP; uniform vec3 uRight; uniform vec3 uUp;
out vec4 vCol; out vec2 vUv; flat out float vKind;
void main(){
  vec2 c=vec2(float(gl_VertexID&1), float((gl_VertexID>>1)&1))*2.0-1.0;
  float r=pExt.x; float cs=cos(r), sn=sin(r);
  vec2 rc=vec2(c.x*cs-c.y*sn, c.x*sn+c.y*cs);
  vec3 w=pPos.xyz+(uRight*rc.x+uUp*rc.y)*pPos.w;
  vCol=pCol; vUv=c; vKind=pExt.y;
  gl_Position=uVP*vec4(w,1.0);
}`;
const FS_PART = `#version 300 es
precision highp float;
${GLSL_DEPTH}
in vec4 vCol; in vec2 vUv; flat in float vKind; out vec4 frag;
uniform sampler2D uFoam; uniform vec2 uRes;
void main(){
  float d=length(vUv);
  if(d>1.0) discard;
  float a;
  if(vKind<0.5){ // soft spray / smoke puff
    float n=texture(uFoam, vUv*0.23+vCol.rg*3.0+vCol.a*0.9).b;
    a=smoothstep(1.0,0.1,d)*clamp(n*2.2-0.45,0.0,1.0);
  } else if(vKind<1.5){ a=pow(1.0-d,1.6); }
  else if(vKind<2.5){ a=smoothstep(1.0,0.55,d); }
  else { a=max(abs(vUv.x)*1.6,abs(vUv.y))<0.75?1.0:0.0; }
  a*=vCol.a;
  if(vKind<0.5||vKind>0.5&&vKind<1.5) a*=clamp((linZ(texture(uDepthTex,gl_FragCoord.xy/uRes).r)-1.0/gl_FragCoord.w)*1.3,0.0,1.0);
  vec3 c=pow(vCol.rgb, vec3(2.2))*(vKind>0.5&&vKind<1.5?4.0:1.5);
  frag=vec4(c*a*OUTSCALE, a);
}`;

// ---------- screen passes ----------
const VS_SCREEN = `#version 300 es
out vec2 vUv;
void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2), float(gl_VertexID&2)); vUv=p; gl_Position=vec4(p*2.0-1.0,0.0,1.0); }`;
const FS_SSAO = `#version 300 es
precision highp float;
${GLSL_DEPTH}
in vec2 vUv; out vec4 frag; uniform vec2 uProjK; uniform vec2 uTexel;
vec3 vpos(vec2 uv){ float d=linZ(texture(uDepthTex,uv).r); return vec3((uv*2.0-1.0)*d/uProjK, -d); }
void main(){
  vec3 p=vpos(vUv); float dist=-p.z;
  if(dist>110.0){ frag=vec4(1.0); return; }
  vec3 ax=vpos(vUv+vec2(uTexel.x,0.0))-p, bx=p-vpos(vUv-vec2(uTexel.x,0.0)), ay=vpos(vUv+vec2(0.0,uTexel.y))-p, by=p-vpos(vUv-vec2(0.0,uTexel.y));
  vec3 n=normalize(cross(abs(ax.z)<abs(bx.z)?ax:bx, abs(ay.z)<abs(by.z)?ay:by));
  float radius=0.55+dist*0.012;
  vec2 rad=min(vec2(radius*uProjK*0.5/dist), vec2(0.12));
  float ang=fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056,0.00583715))))*6.2831, occ=0.0;
  for(int i=0;i<12;i++){
    float r=(float(i)+0.6)/12.0, a=float(i)*2.39996+ang;
    vec3 v=vpos(vUv+vec2(cos(a),sin(a))*r*rad)-p; float d2=dot(v,v);
    occ+=max(dot(n,v)*inversesqrt(d2+1e-4)-0.12,0.0)*(1.0-smoothstep(radius*radius*0.4, radius*radius*1.6, d2));
  }
  float ao=clamp(1.0-occ/12.0*2.5,0.0,1.0);
  frag=vec4(mix(ao,1.0,smoothstep(60.0,110.0,dist)));
}`;
const FS_AOAPPLY = `#version 300 es
precision highp float;
${GLSL_DEPTH}
in vec2 vUv; out vec4 frag; uniform sampler2D uColor; uniform sampler2D uAO; uniform vec2 uTexel; uniform float uK;
void main(){
  vec3 c=texture(uColor,vUv).rgb;
  float d=linZ(texture(uDepthTex,vUv).r), s=0.0, w=0.0;
  for(int y=-2;y<2;y++) for(int x=-2;x<2;x++){
    vec2 uv=vUv+(vec2(float(x),float(y))+0.5)*uTexel;
    float k=1.0/(0.001+abs(linZ(texture(uDepthTex,uv).r)-d)/d*60.0+0.1);
    s+=texture(uAO,uv).r*k; w+=k;
  }
  float ao=s/w;
  frag=vec4(c*mix(1.0, ao, uK), 1.0);
}`;
const FS_DOWN = `#version 300 es
precision highp float; in vec2 vUv; out vec4 frag; uniform sampler2D uColor; uniform vec2 uTexel; uniform float uThresh;
vec3 s(vec2 o){ return texture(uColor, vUv+o*uTexel).rgb/OUTSCALE; }
void main(){
  vec3 c=(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*0.25;
  if(uThresh>0.0){ float l=max(c.r,max(c.g,c.b)); c*=max(l-uThresh,0.0)/max(l,1e-4); c=min(c,vec3(8.0)); }
  frag=vec4(c*OUTSCALE,1.0);
}`;
const FS_UP = `#version 300 es
precision highp float; in vec2 vUv; out vec4 frag; uniform sampler2D uColor; uniform vec2 uTexel;
vec3 s(float x,float y){ return texture(uColor, vUv+vec2(x,y)*uTexel).rgb; }
void main(){
  vec3 c=s(0.,0.)*4.0+(s(1.,0.)+s(-1.,0.)+s(0.,1.)+s(0.,-1.))*2.0+s(1.,1.)+s(-1.,1.)+s(1.,-1.)+s(-1.,-1.);
  frag=vec4(c/16.0,1.0);
}`;
const FS_RAYS = `#version 300 es
precision highp float; in vec2 vUv; out vec4 frag; uniform sampler2D uDepthTex; uniform vec2 uSunUv; uniform float uAspect;
void main(){
  vec2 d=(uSunUv-vUv)/36.0, p=vUv; float s=0.0, w=1.0;
  p+=d*fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056,0.00583715))));
  for(int i=0;i<36;i++){
    p+=d;
    if(p.x>0.0&&p.x<1.0&&p.y>0.0&&p.y<1.0 && texture(uDepthTex,p).r>0.99999){ vec2 q=(p-uSunUv)*vec2(uAspect,1.0); s+=w*exp(-dot(q,q)*9.0); }
    w*=0.955;
  }
  frag=vec4(s/18.0);
}`;
const FS_FINAL = `#version 300 es
precision highp float; in vec2 vUv; out vec4 frag;
uniform sampler2D uColor; uniform sampler2D uBloom; uniform sampler2D uRays; uniform vec3 uRayCol; uniform float uExposure; uniform vec2 uTexel; uniform float uFxaa; uniform float uBloomK;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0); }
vec3 grade(vec3 hdr){
  vec3 m=aces(hdr*uExposure);
  m=pow(m, vec3(1.0/2.2));
  float l=dot(m,vec3(0.299,0.587,0.114));
  m=mix(vec3(l),m,0.94);
  m=mix(m, m*m*(3.0-2.0*m), 0.2);
  m*=mix(vec3(0.975,0.995,1.03), vec3(1.025,1.0,0.975), smoothstep(0.15,0.8,l));
  return clamp(m,0.0,1.0);
}
void main(){
  vec3 add=texture(uBloom,vUv).rgb/OUTSCALE*uBloomK + uRayCol*texture(uRays,vUv).r;
  vec3 c=grade(texture(uColor,vUv).rgb/OUTSCALE+add);
  if(uFxaa>0.5){
    vec3 nw=grade(texture(uColor,vUv+vec2(-0.5,-0.5)*uTexel).rgb/OUTSCALE+add), ne=grade(texture(uColor,vUv+vec2(0.5,-0.5)*uTexel).rgb/OUTSCALE+add);
    vec3 sw=grade(texture(uColor,vUv+vec2(-0.5,0.5)*uTexel).rgb/OUTSCALE+add), se=grade(texture(uColor,vUv+vec2(0.5,0.5)*uTexel).rgb/OUTSCALE+add);
    vec3 lw=vec3(0.299,0.587,0.114);
    float lo=min(dot(c,lw),min(min(dot(nw,lw),dot(ne,lw)),min(dot(sw,lw),dot(se,lw))));
    float hi=max(dot(c,lw),max(max(dot(nw,lw),dot(ne,lw)),max(dot(sw,lw),dot(se,lw))));
    if(hi-lo>0.06) c=(nw+ne+sw+se)*0.18+c*0.28;
  }
  c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056,0.00583715))))-0.5)/255.0;
  frag=vec4(c,1.0);
}`;

function glCompile(vsSrc, fsSrc, name) {
  const def = '#version 300 es\n#define OUTSCALE ' + RND.outScale.toFixed(2) + '\n';
  const mk = (type, src) => {
    src = src.replace('#version 300 es\n', def);
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(s);
      console.error(name + ' shader error:\n' + log);
      throw new Error(name + ' shader: ' + log);
    }
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, mk(gl.VERTEX_SHADER, vsSrc)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fsSrc));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(name + ' link: ' + gl.getProgramInfoLog(p));
  const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); const nm = info.name.replace(/\[0\]$/, ''); u[nm] = gl.getUniformLocation(p, info.name); }
  // every sampler keeps a fixed texture unit
  gl.useProgram(p);
  for (const k in GL_UNIT) if (u[k]) gl.uniform1i(u[k], GL_UNIT[k]);
  return { p, u };
}
const GL_UNIT = { uShN: 0, uShF: 1, uAtlas: 2, uGndA: 3, uGndN: 4, uBarkA: 5, uBarkN: 6, uLeaf: 7, uWN: 8, uFoam: 9, uOpaque: 10, uDepthTex: 11, uAO: 12, uColor: 10, uBloom: 13, uRays: 14 };
function glBind(unit, tex, target) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(target || gl.TEXTURE_2D, tex); }

function glInit(canvas, testMode) {
  gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!testMode });
  if (!gl) throw new Error('This game needs WebGL2, which this browser does not provide.');
  const hdr = !!gl.getExtension('EXT_color_buffer_float');
  RND.fmt = hdr ? gl.RGBA16F : gl.RGB10_A2; RND.outScale = hdr ? 1 : 0.25;
  RND.maxSamples = gl.getParameter(gl.MAX_SAMPLES);
  RND.P = {
    main: glCompile(VS_MAIN, FS_MAIN, 'main'),
    leaf: glCompile(VS_MAIN, FS_LEAF, 'leaf'),
    skin: glCompile(VS_SKIN, FS_SKIN, 'skin'),
    shadow: glCompile(VS_SHADOW, FS_SHADOW, 'shadow'),
    skinShadow: glCompile(VS_SKINSHADOW, FS_SHADOW, 'skinShadow'),
    sky: glCompile(VS_SKY, FS_SKY, 'sky'),
    water: glCompile(VS_WATER, FS_WATER, 'water'),
    fall: glCompile(VS_FALL, FS_FALL, 'falls'),
    part: glCompile(VS_PART, FS_PART, 'particles'),
    ssao: glCompile(VS_SCREEN, FS_SSAO, 'ssao'),
    aoApply: glCompile(VS_SCREEN, FS_AOAPPLY, 'aoApply'),
    down: glCompile(VS_SCREEN, FS_DOWN, 'bloomDown'),
    up: glCompile(VS_SCREEN, FS_UP, 'bloomUp'),
    rays: glCompile(VS_SCREEN, FS_RAYS, 'rays'),
    final: glCompile(VS_SCREEN, FS_FINAL, 'final')
  };
  RND.skyVao = gl.createVertexArray();
  // particles
  RND.partCap = 6000; RND.partData = new Float32Array(RND.partCap * 10);
  RND.partVao = gl.createVertexArray(); gl.bindVertexArray(RND.partVao);
  RND.partBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, RND.partBuf);
  gl.bufferData(gl.ARRAY_BUFFER, RND.partData.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 40, 0); gl.vertexAttribDivisor(0, 1);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 40, 16); gl.vertexAttribDivisor(1, 1);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 40, 32); gl.vertexAttribDivisor(2, 1);
  gl.bindVertexArray(null);
  glMakeShadow(RND.shadowSize);
  RND.atlas = gl.createTexture();
}

function glShadowTarget(size) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0);
  gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { tex: t, fbo: f };
}
function glMakeShadow(size) {
  for (const s of [RND.shN, RND.shF]) if (s) { gl.deleteTexture(s.tex); gl.deleteFramebuffer(s.fbo); }
  RND.shadowSize = size;
  gl.activeTexture(gl.TEXTURE0);
  RND.shN = glShadowTarget(size); RND.shF = glShadowTarget(size);
}

// ---------- screen-sized render targets ----------
function glColorTex(w, h, fmt, filter) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter || gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter || gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}
function glRB(w, h, fmt, samples) {
  const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r);
  if (samples) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, fmt, w, h); else gl.renderbufferStorage(gl.RENDERBUFFER, fmt, w, h);
  return r;
}
function glTargets(w, h) {
  const samples = Math.min(RND.samples, RND.maxSamples);
  let T = RND.T;
  if (T && T.w === w && T.h === h && T.samples === samples) return T;
  if (T) { for (const t of T.tex) gl.deleteTexture(t); for (const r of T.rbs) gl.deleteRenderbuffer(r); for (const f of T.fbs) gl.deleteFramebuffer(f); }
  T = RND.T = { w, h, samples, tex: [], rbs: [], fbs: [] };
  gl.activeTexture(gl.TEXTURE0);
  const tex = (tw, th, fmt, filter) => { const t = glColorTex(tw, th, fmt, filter); T.tex.push(t); return t; };
  const rb = (tw, th, fmt, s) => { const r = glRB(tw, th, fmt, s); T.rbs.push(r); return r; };
  const fb = (color, depth) => {
    const f = gl.createFramebuffer(); T.fbs.push(f); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    if (color) { if (color instanceof WebGLTexture) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0); else gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color); }
    if (depth) { if (depth instanceof WebGLTexture) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0); else gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth); }
    const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (st !== gl.FRAMEBUFFER_COMPLETE) console.warn('framebuffer incomplete', st);
    return f;
  };
  T.colA = tex(w, h, RND.fmt); T.depA = tex(w, h, gl.DEPTH_COMPONENT24, gl.NEAREST);
  T.fbA = fb(T.colA, T.depA);
  if (samples) T.fbMS = fb(rb(w, h, RND.fmt, samples), rb(w, h, gl.DEPTH_COMPONENT24, samples));
  T.colB = tex(w, h, RND.fmt); T.fbB = fb(T.colB, rb(w, h, gl.DEPTH_COMPONENT24, 0));
  T.hw = Math.max(1, w >> 1); T.hh = Math.max(1, h >> 1);
  T.ao = tex(T.hw, T.hh, gl.R8); T.fbAO = fb(T.ao);
  T.bloom = [];
  for (let i = 1; i <= 5; i++) { const bw = Math.max(1, w >> i), bh = Math.max(1, h >> i), t = tex(bw, bh, RND.fmt); T.bloom.push({ t, f: fb(t), w: bw, h: bh }); }
  T.qw = Math.max(1, w >> 2); T.qh = Math.max(1, h >> 2);
  T.rays = tex(T.qw, T.qh, gl.R8); T.fbRays = fb(T.rays);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return T;
}

// ---------- textures ----------
function glParams(target, wrap, aniso) {
  gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(target, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(target, gl.TEXTURE_WRAP_T, wrap);
  const af = gl.getExtension('EXT_texture_filter_anisotropic');
  if (af && aniso) gl.texParameterf(target, af.TEXTURE_MAX_ANISOTROPY_EXT, aniso);
}
function glArray(w, h, n, data, srgb) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
  gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, w, h, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY); glParams(gl.TEXTURE_2D_ARRAY, gl.REPEAT, 8);
  return t;
}
function gl2D(w, h, data, srgb, wrap, aniso) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  gl.generateMipmap(gl.TEXTURE_2D); glParams(gl.TEXTURE_2D, wrap, aniso);
  return t;
}
function glUploadTextures(T) {
  gl.activeTexture(gl.TEXTURE0);
  RND.gndA = glArray(T.ground.S, T.ground.S, T.ground.n, T.ground.albedo, true);
  RND.gndN = glArray(T.ground.S, T.ground.S, T.ground.n, T.ground.normal, false);
  RND.barkA = glArray(T.bark.W, T.bark.H, T.bark.n, T.bark.albedo, true);
  RND.barkN = glArray(T.bark.W, T.bark.H, T.bark.n, T.bark.normal, false);
  RND.leaf = gl2D(T.leaf.S, T.leaf.S, T.leaf.data, true, gl.CLAMP_TO_EDGE, 4);
  RND.waterN = gl2D(T.water.S, T.water.S, T.water.normal, false, gl.REPEAT, 8);
  RND.foam = gl2D(T.water.S, T.water.S, T.water.foam, false, gl.REPEAT, 4);
}
function glUploadAtlas(canvas) {
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, RND.atlas);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
  gl.generateMipmap(gl.TEXTURE_2D); glParams(gl.TEXTURE_2D, gl.CLAMP_TO_EDGE, 8);
}

// ---------- meshes ----------
function glInstanceAttribs(buf) {
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  const IS = ISTRIDE * 4;
  for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(5 + i); gl.vertexAttribPointer(5 + i, 4, gl.FLOAT, false, IS, i * 16); gl.vertexAttribDivisor(5 + i, 1); }
  gl.enableVertexAttribArray(9); gl.vertexAttribPointer(9, 4, gl.FLOAT, false, IS, 64); gl.vertexAttribDivisor(9, 1);
}
function glVertexAttribs(vb, ib) {
  gl.bindBuffer(gl.ARRAY_BUFFER, vb);
  const S = VSTRIDE * 4;
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, S, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, S, 12);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, S, 24);
  gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 3, gl.FLOAT, false, S, 36);
  gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 2, gl.FLOAT, false, S, 48);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
}
// mesh from builder arrays
function glMesh(verts, idx, opts = {}) {
  const m = { vao: gl.createVertexArray(), count: idx.length, cast: opts.cast !== false, name: opts.name || '', prog: opts.prog || 'main', instCap: 0, instBuf: gl.createBuffer() };
  gl.bindVertexArray(m.vao);
  m.vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
  m.ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  glVertexAttribs(m.vb, m.ib);
  glInstanceAttribs(m.instBuf);
  gl.bindVertexArray(null);
  m.verts = verts.length / VSTRIDE;
  RND.meshes.push(m);
  RND.queue.set(m, { arr: new Float32Array(ISTRIDE * 8), n: 0 });
  return m;
}
function glSkinMesh(verts, idx) {
  const m = { vao: gl.createVertexArray(), count: idx.length };
  gl.bindVertexArray(m.vao);
  const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
  const S = SSTRIDE * 4;
  for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, S, i * 12); }
  const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return m;
}
// queue a skinned creature for this frame: bones = 16 mat4s, pal = 10 rgb, shells > 0 grows a coat
function glSkin(mesh, bones, pal, shells = 0, wet = 0) { RND.skins.push({ mesh, bones, pal, shells, wet }); }

function glPush(mesh, M, r = 1, g = 1, b = 1, a = 1) {
  const q = RND.queue.get(mesh);
  if ((q.n + 1) * ISTRIDE > q.arr.length) { const na = new Float32Array(q.arr.length * 2); na.set(q.arr); q.arr = na; }
  const o = q.n * ISTRIDE; q.arr.set(M, o); q.arr[o + 16] = r; q.arr[o + 17] = g; q.arr[o + 18] = b; q.arr[o + 19] = a; q.n++; q.uploaded = false;
}

// ---------- scenery scatter: thousands of fixed instances, culled and level-of-detailed each frame ----------
const SCAT = { cell: 18, map: new Map(), cells: [], meshes: new Set(), all: [] };
function glScatterMesh(m) {
  if (!m || m.scatter) return;
  m.scatter = true; SCAT.meshes.add(m);
  m.svao = gl.createVertexArray(); m.sBuf = gl.createBuffer(); m.sCap = 0;
  gl.bindVertexArray(m.svao); glVertexAttribs(m.vb, m.ib); glInstanceAttribs(m.sBuf); gl.bindVertexArray(null);
  m.sq = { arr: new Float32Array(ISTRIDE * 64), n: 0 };
}
// o: {far, lod (swap distance), max (vanish distance), shadow, name}
function scatterAdd(near, M, tint, o = {}) {
  glScatterMesh(near); glScatterMesh(o.far);
  const d = new Float32Array(ISTRIDE); d.set(M); d[16] = tint[0]; d[17] = tint[1]; d[18] = tint[2]; d[19] = 1;
  const it = { near, far: o.far || null, lod: o.lod || 1e9, max: o.max || 1e9, shadow: o.shadow !== false && near.cast, d, x: M[12], y: M[13], z: M[14], s: Math.hypot(M[0], M[1], M[2]), name: o.name };
  const key = Math.floor(it.x / SCAT.cell) + ',' + Math.floor(it.z / SCAT.cell);
  let c = SCAT.map.get(key);
  if (!c) { c = { items: [], x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9 }; SCAT.map.set(key, c); SCAT.cells.push(c); }
  const rad = 5 * Math.max(1, it.s);
  c.x0 = Math.min(c.x0, it.x - rad); c.x1 = Math.max(c.x1, it.x + rad); c.z0 = Math.min(c.z0, it.z - rad); c.z1 = Math.max(c.z1, it.z + rad);
  c.y0 = Math.min(c.y0, it.y - 1); c.y1 = Math.max(c.y1, it.y + 12 * Math.max(1, it.s));
  c.items.push(it); SCAT.all.push(it);
  return it;
}
function qAdd(q, d) {
  if ((q.n + 1) * ISTRIDE > q.arr.length) { const na = new Float32Array(q.arr.length * 2); na.set(q.arr); q.arr = na; }
  q.arr.set(d, q.n * ISTRIDE); q.n++;
}
function scatterBuild(shadowC, shadowR) {
  const v = RND.vp, planes = [];
  for (let i = 0; i < 3; i++) for (const s of [1, -1]) planes.push([v[3] + s * v[i], v[7] + s * v[4 + i], v[11] + s * v[8 + i], v[15] + s * v[12 + i]]);
  for (const m of SCAT.meshes) { const q = RND.queue.get(m); q.n = 0; q.uploaded = false; m.sq.n = 0; m.sq.uploaded = false; }
  const cx = RND.cam[0], cz = RND.cam[2], lodK = RND.lod;
  for (const c of SCAT.cells) {
    let vis = true;
    for (const p of planes) { if (p[0] * (p[0] > 0 ? c.x1 : c.x0) + p[1] * (p[1] > 0 ? c.y1 : c.y0) + p[2] * (p[2] > 0 ? c.z1 : c.z0) + p[3] < 0) { vis = false; break; } }
    const sx = clamp(shadowC[0], c.x0, c.x1) - shadowC[0], sz = clamp(shadowC[2], c.z0, c.z1) - shadowC[2];
    const casts = sx * sx + sz * sz < shadowR * shadowR * 1.7;
    if (!vis && !casts) continue;
    for (const it of c.items) {
      if (vis) {
        const d = Math.hypot(it.x - cx, it.z - cz);
        if (d < it.max * lodK) qAdd(RND.queue.get(it.far && d > it.lod * lodK ? it.far : it.near), it.d);
      }
      if (casts && it.shadow) {
        const dl = Math.hypot(it.x - shadowC[0], it.z - shadowC[2]);
        if (dl < shadowR * 1.25 && dl < it.max) qAdd((it.far && dl > 34 ? it.far : it.near).sq, it.d);
      }
    }
  }
}

// particles: x,y,z,size, r,g,b,a, rot, kind ; additive kinds go in second list
const PART = { alpha: [], add: [] };
function glPart(list, x, y, z, s, r, g, b, a, rot, kind) { list.push(x, y, z, s, r, g, b, a, rot, kind); }

function glSetCamera(eye, target, fov, aspect) {
  m4look(RND.view, eye[0], eye[1], eye[2], target[0], target[1], target[2], 0, 1, 0);
  m4persp(RND.proj, fov, aspect, RND.near, RND.far);
  m4mul(RND.vp, RND.proj, RND.view);
  m4inv(RND.invVP, RND.vp);
  RND.cam = eye.slice();
  const d = [target[0] - eye[0], target[1] - eye[1], target[2] - eye[2]], l = Math.hypot(...d) || 1;
  RND.fwd = [d[0] / l, d[1] / l, d[2] / l];
}
function glCascade(out, center, radius, depth) {
  const s = RND.sun, d = 180, lv = m4(), lp = m4();
  m4look(lv, center[0] + s[0] * d, center[1] + s[1] * d, center[2] + s[2] * d, center[0], center[1], center[2], 0, 1, 0);
  m4ortho(lp, -radius, radius, -radius, radius, d - depth, d + depth);
  m4mul(out, lp, lv);
  // snap to shadow texels so edges don't crawl
  const ts = 2 / RND.shadowSize, ox = out[12] / ts, oy = out[13] / ts;
  out[12] += (Math.round(ox) - ox) * ts; out[13] += (Math.round(oy) - oy) * ts;
}
const SHADOW_NEAR = 15, SHADOW_FAR = 72;
// near cascade hugs the bear and what's just ahead; the far one covers the middle distance
function glSetLight(center) {
  const f = RND.fwd, l = Math.hypot(f[0], f[2]) || 1, fx = f[0] / l, fz = f[2] / l;
  glCascade(RND.lightN, [center[0] + fx * 6, center[1], center[2] + fz * 6], SHADOW_NEAR, 60);
  RND.shadowC = [center[0] + fx * 34, center[1], center[2] + fz * 34];
  glCascade(RND.lightF, RND.shadowC, SHADOW_FAR, 110);
}

function glCommon(P) {
  const u = P.u;
  if (u.uSun) gl.uniform3fv(u.uSun, RND.sun);
  if (u.uSunCol) gl.uniform3fv(u.uSunCol, RND.sunCol);
  if (u.uCam) gl.uniform3fv(u.uCam, RND.cam);
  if (u.uTime) gl.uniform1f(u.uTime, RND.time);
  if (u.uVP) gl.uniformMatrix4fv(u.uVP, false, RND.vp);
  if (u.uLN) gl.uniformMatrix4fv(u.uLN, false, RND.lightN);
  if (u.uLF) gl.uniformMatrix4fv(u.uLF, false, RND.lightF);
  if (u.uShTexel) gl.uniform1f(u.uShTexel, 1 / RND.shadowSize);
  if (u.uPcf) gl.uniform1i(u.uPcf, RND.pcf);
  if (u.uBear) gl.uniform4fv(u.uBear, RND.bear);
  if (u.uOcc) gl.uniform4fv(u.uOcc, RND.occ);
  if (u.uFalls) gl.uniform3fv(u.uFalls, RND.falls);
  if (u.uNear) gl.uniform1f(u.uNear, RND.near);
  if (u.uFar) gl.uniform1f(u.uFar, RND.far);
}
function glUse(P) { gl.useProgram(P.p); glCommon(P); return P.u; }

function glDrawInstanced(m, q, vao, buf, capKey) {
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  const bytes = q.n * ISTRIDE * 4;
  if (m[capKey] < bytes) { m[capKey] = Math.max(bytes, q.arr.byteLength); gl.bufferData(gl.ARRAY_BUFFER, m[capKey], gl.DYNAMIC_DRAW); q.uploaded = false; }
  if (!q.uploaded) { gl.bufferSubData(gl.ARRAY_BUFFER, 0, q.arr, 0, q.n * ISTRIDE); q.uploaded = true; }
  gl.drawElementsInstanced(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0, q.n);
}
function glDrawQueue(prog, u) {
  for (const [m, q] of RND.queue) { if (q.n && m.prog === prog) { gl.uniform1f(u.uSolid, m.solid ? 1 : 0); glDrawInstanced(m, q, m.vao, m.instBuf, 'instCap'); } }
}
function glDrawShadows(lvp) {
  const S = RND.P.shadow; gl.useProgram(S.p); gl.uniformMatrix4fv(S.u.uLVP, false, lvp); gl.uniform1f(S.u.uTime, RND.time); gl.uniform4fv(S.u.uBear, RND.bear);
  for (const [m, q] of RND.queue) {
    if (!m.cast) continue;
    if (m.scatter) { if (m.sq.n) glDrawInstanced(m, m.sq, m.svao, m.sBuf, 'sCap'); }
    else if (q.n) glDrawInstanced(m, q, m.vao, m.instBuf, 'instCap');
  }
  const K = RND.P.skinShadow; gl.useProgram(K.p); gl.uniformMatrix4fv(K.u.uLVP, false, lvp);
  for (const s of RND.skins) { gl.uniformMatrix4fv(K.u.uBones, false, s.bones); gl.bindVertexArray(s.mesh.vao); gl.drawElements(gl.TRIANGLES, s.mesh.count, gl.UNSIGNED_INT, 0); }
}
function glScreenPass(P, fbo, w, h) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, w, h);
  return glUse(P);
}

function glRender(w, h, waters) {
  const T = glTargets(w, h);
  glBind(0, null); glBind(1, null);
  glBind(7, RND.leaf);
  // ---- shadow cascades ----
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LESS); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
  gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 3.0);
  gl.viewport(0, 0, RND.shadowSize, RND.shadowSize);
  gl.bindFramebuffer(gl.FRAMEBUFFER, RND.shF.fbo); gl.clear(gl.DEPTH_BUFFER_BIT); glDrawShadows(RND.lightF);
  gl.bindFramebuffer(gl.FRAMEBUFFER, RND.shN.fbo); gl.clear(gl.DEPTH_BUFFER_BIT); glDrawShadows(RND.lightN);
  gl.disable(gl.POLYGON_OFFSET_FILL);
  // ---- opaque scene ----
  gl.bindFramebuffer(gl.FRAMEBUFFER, T.samples ? T.fbMS : T.fbA);
  gl.viewport(0, 0, w, h);
  gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  glBind(0, RND.shN.tex); glBind(1, RND.shF.tex); glBind(2, RND.atlas);
  glBind(3, RND.gndA, gl.TEXTURE_2D_ARRAY); glBind(4, RND.gndN, gl.TEXTURE_2D_ARRAY);
  glBind(5, RND.barkA, gl.TEXTURE_2D_ARRAY); glBind(6, RND.barkN, gl.TEXTURE_2D_ARRAY);
  glBind(8, RND.waterN); glBind(9, RND.foam);
  // creatures first: they hide a lot of ground
  let u = glUse(RND.P.skin);
  for (const s of RND.skins) {
    gl.uniformMatrix4fv(u.uBones, false, s.bones); gl.uniform3fv(u.uPal, s.pal); gl.uniform1f(u.uWet, s.wet); gl.uniform1f(u.uShells, s.shells);
    gl.bindVertexArray(s.mesh.vao); gl.drawElementsInstanced(gl.TRIANGLES, s.mesh.count, gl.UNSIGNED_INT, 0, s.shells + 1);
  }
  glDrawQueue('main', glUse(RND.P.main));
  u = glUse(RND.P.leaf); gl.uniform1f(u.uA2C, T.samples ? 1 : 0);
  if (T.samples) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
  glDrawQueue('leaf', u);
  gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
  // sky
  u = glUse(RND.P.sky); gl.uniformMatrix4fv(u.uInvVP, false, RND.invVP);
  gl.depthFunc(gl.LEQUAL); gl.depthMask(false);
  gl.bindVertexArray(RND.skyVao); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.depthFunc(gl.LESS); gl.depthMask(true);
  // ---- resolve, keeping a depth copy to sample and one to test against ----
  const blit = (src, dst, bit) => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, src); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, dst); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, bit, gl.NEAREST); };
  glBind(10, null); glBind(11, null);
  if (T.samples) { blit(T.fbMS, T.fbA, gl.COLOR_BUFFER_BIT); blit(T.fbMS, T.fbA, gl.DEPTH_BUFFER_BIT); }
  blit(T.fbA, T.fbB, gl.DEPTH_BUFFER_BIT);
  gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
  gl.bindVertexArray(RND.skyVao);
  const tri = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
  const proj = RND.proj;
  // ---- ambient occlusion ----
  if (RND.ao) {
    glBind(11, T.depA); glBind(12, null);
    u = glScreenPass(RND.P.ssao, T.fbAO, T.hw, T.hh); gl.uniform2f(u.uProjK, proj[0], proj[5]); gl.uniform2f(u.uTexel, 1 / T.hw, 1 / T.hh); tri();
  }
  glBind(10, T.colA); glBind(11, T.depA); glBind(12, T.ao);
  u = glScreenPass(RND.P.aoApply, T.fbB, w, h); gl.uniform2f(u.uTexel, 1 / T.hw, 1 / T.hh); gl.uniform1f(u.uK, RND.ao ? 0.88 : 0); tri();
  // ---- water, falls, particles ----
  gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(true);
  u = glUse(RND.P.water);
  gl.uniform4fv(u.uRip, RND.ripples); gl.uniform1i(u.uRipN, RND.rippleN); gl.uniform2f(u.uRes, w, h); gl.uniform1i(u.uSSR, RND.ssr ? 1 : 0);
  for (const wt of waters) {
    gl.uniform3fv(u.uAbsorb, wt.absorb); gl.uniform3fv(u.uScatter, wt.scatter); gl.uniform1f(u.uScale, wt.scale);
    gl.bindVertexArray(wt.mesh.vao); gl.drawElements(gl.TRIANGLES, wt.mesh.count, gl.UNSIGNED_INT, 0);
  }
  gl.depthMask(false);
  u = glUse(RND.P.fall); gl.uniform2f(u.uRes, w, h);
  for (const m of RND.sheets) { gl.bindVertexArray(m.vao); gl.drawElementsInstanced(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0, 1); }
  u = glUse(RND.P.part); gl.uniform2f(u.uRes, w, h);
  const v = RND.view; gl.uniform3f(u.uRight, v[0], v[4], v[8]); gl.uniform3f(u.uUp, v[1], v[5], v[9]);
  gl.bindVertexArray(RND.partVao); gl.bindBuffer(gl.ARRAY_BUFFER, RND.partBuf);
  const drawList = (list, add) => {
    let n = Math.min(list.length / 10, RND.partCap); if (!n) return;
    RND.partData.set(list.length > RND.partData.length ? list.slice(0, RND.partData.length) : list);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, RND.partData, 0, n * 10);
    if (add) gl.blendFunc(gl.ONE, gl.ONE); else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
  };
  drawList(PART.alpha, false);
  drawList(PART.add, true);
  gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
  // ---- bloom ----
  gl.bindVertexArray(RND.skyVao);
  glBind(13, null); glBind(14, null);
  u = glUse(RND.P.down);
  let src = T.colB, sw = w, sh = h;
  for (let i = 0; i < T.bloom.length; i++) {
    const L = T.bloom[i]; gl.bindFramebuffer(gl.FRAMEBUFFER, L.f); gl.viewport(0, 0, L.w, L.h);
    glBind(10, src); gl.uniform2f(u.uTexel, 1 / sw, 1 / sh); gl.uniform1f(u.uThresh, i === 0 ? 1.15 : 0); tri();
    src = L.t; sw = L.w; sh = L.h;
  }
  u = glUse(RND.P.up); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
  for (let i = T.bloom.length - 1; i > 0; i--) {
    const L = T.bloom[i], D = T.bloom[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, D.f); gl.viewport(0, 0, D.w, D.h);
    glBind(10, L.t); gl.uniform2f(u.uTexel, 1 / L.w, 1 / L.h); tri();
  }
  gl.disable(gl.BLEND);
  // ---- sun shafts ----
  const s = RND.sun, vp = RND.vp;
  const cwx = vp[0] * s[0] + vp[4] * s[1] + vp[8] * s[2], cwy = vp[1] * s[0] + vp[5] * s[1] + vp[9] * s[2], cww = vp[3] * s[0] + vp[7] * s[1] + vp[11] * s[2];
  let rayK = 0, su = 0.5, sv = 0.5;
  if (RND.rays && cww > 0.05) { su = cwx / cww * 0.5 + 0.5; sv = cwy / cww * 0.5 + 0.5; rayK = smoothstep(1.0, 0.3, Math.max(Math.abs(su - 0.5), Math.abs(sv - 0.5)) - 0.35) * smoothstep(0.05, 0.45, cww); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, T.fbRays); gl.viewport(0, 0, T.qw, T.qh);
  if (rayK > 0.001) { u = glUse(RND.P.rays); glBind(11, T.depA); gl.uniform2f(u.uSunUv, su, sv); gl.uniform1f(u.uAspect, w / h); tri(); }
  else { gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
  // ---- grade to the screen ----
  glBind(10, T.colB); glBind(13, T.bloom[0].t); glBind(14, T.rays);
  u = glScreenPass(RND.P.final, null, w, h);
  gl.uniform3f(u.uRayCol, RND.sunCol[0] * 0.09 * rayK, RND.sunCol[1] * 0.082 * rayK, RND.sunCol[2] * 0.066 * rayK);
  gl.uniform1f(u.uExposure, RND.exposure); gl.uniform2f(u.uTexel, 1 / w, 1 / h); gl.uniform1f(u.uFxaa, T.samples ? 0 : 1); gl.uniform1f(u.uBloomK, 0.11);
  tri();
  gl.bindVertexArray(null);
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
}

function glResetQueue(keepStatic) {
  for (const [m, q] of RND.queue) { if (m.scatter || keepStatic && m.isStatic) continue; q.n = 0; q.uploaded = false; }
  PART.alpha.length = 0; PART.add.length = 0; RND.skins.length = 0;
}
