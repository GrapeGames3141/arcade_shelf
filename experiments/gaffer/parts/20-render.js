// ---------------------------------------------------------------------------
// RENDERER: WebGL2. Room -> glass thickness (added up from front and back
// faces) -> glass with refraction, tint, glow and reflections -> bloom.
// ---------------------------------------------------------------------------
const GR = (() => {
  const N = GS.N, M = 56, D = 9;
  let gl, cv, P = {}, B = {}, tex = {}, fbo = {}, W = 0, H = 0, ms = 4, lost = false;
  const V = { s: 100, ox: 100, oy: 300, w: 1, h: 1, dpr: 1 };   // screen mapping in CSS pixels

  const COMMON = `#version 300 es
precision highp float; precision highp int;
uniform vec4 uPC;   // principal point in ndc, scale to ndc
uniform float uCx, uCy;
uniform vec4 uMod;  // cos, sin of the tilt, shift
uniform vec2 uPiv;
vec3 model(vec3 p){ vec2 q=p.xy-uPiv; q=vec2(uMod.x*q.x+uMod.y*q.y,-uMod.y*q.x+uMod.x*q.y); return vec3(q+uPiv+uMod.zw,p.z); }
vec3 modelN(vec3 n){ return vec3(uMod.x*n.x+uMod.y*n.y,-uMod.y*n.x+uMod.x*n.y,n.z); }
vec4 proj(vec3 p){ float w=${D.toFixed(1)}-p.z; return vec4(uPC.xy*w+uPC.zw*vec2(p.x-uCx,p.y-uCy)*${D.toFixed(1)}, w*(${(2 * D / 8).toFixed(4)})-${(2 * (D - 4) * (D + 4) / 8).toFixed(4)}, w); }
`;
  const NOISE = `
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
`;
  const GLASSV = COMMON + `
layout(location=0) in vec2 aIJ; uniform sampler2D uProf; uniform int uInner; uniform float uPhi;
out vec3 vP,vN; out float vT; out vec3 vCol; out vec2 vM; out float vH;
void main(){ int i=int(aIJ.x); float a=aIJ.y*6.2831853;
 vec4 q=texelFetch(uProf,ivec2(i,uInner),0), t=texelFetch(uProf,ivec2(i,2),0), c=texelFetch(uProf,ivec2(i,3),0);
 vec3 p=vec3(q.x,q.y*cos(a)+t.y,q.y*sin(a)+t.z); vec3 n=vec3(q.z,q.w*cos(a),q.w*sin(a));
 vP=model(p); vN=modelN(n); vT=t.x; vH=t.w; vCol=c.rgb; vM=vec2(a-uPhi,c.a); gl_Position=proj(vP); }`;
  const GLOW = `
vec3 hot(float T){ float k=clamp((T-.27)/.73,0.,1.1); vec3 c=mix(vec3(1.,.05,.004),vec3(1.,.20,.012),smoothstep(.05,.6,k)); c=mix(c,vec3(1.,.40,.055),smoothstep(.55,1.05,k)); return c*pow(k,1.6)*1.9; }
float speck(vec2 m){ vec2 q=vec2(m.x*5.7296,m.y*30.); q.x=mod(q.x,36.); vec2 i=floor(q),f=fract(q); float v=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 o=vec2(x,y),c=i+o; c.x=mod(c.x,36.); float r=h21(c+3.7); vec2 d=o+vec2(h21(c),h21(c+9.1))-f; v=max(v,smoothstep(.62,.25,length(d)/(.45+r*.8))*(.4+r)); } return v; }
`;
  const ENV = `
uniform float uScene, uFurn;
float box(vec2 q,vec2 a,vec2 b,float s){ vec2 l=smoothstep(a-s,a+s,q),h=smoothstep(b+s,b-s,q); return l.x*l.y*h.x*h.y; }
vec3 env(vec3 d){
 if(uScene>.5){
  vec3 c=mix(vec3(.10,.075,.06),vec3(.16,.17,.18),smoothstep(-.5,.7,d.y));
  if(d.z<0.){ vec2 q=d.xy/max(-d.z,.12); float w=box(q,vec2(-1.7,-.55),vec2(1.7,2.4),.05)*(1.-box(q,vec2(-.05,-9.),vec2(.05,9.),.02)*.8); c=mix(c,vec3(.95,1.1,1.25),w*smoothstep(0.,.5,-d.z)); }
  else { vec2 q=d.xy/max(d.z,.15); c+=vec3(9.5,8.6,7.2)*box(q,vec2(-1.35,.35),vec2(-.72,1.5),.04)*(1.-.9*box(q,vec2(-1.06,-9.),vec2(-1.01,9.),.015)); c+=vec3(3.2,2.0,1.0)*box(q,vec2(1.2,-.2),vec2(1.6,.7),.10); }
  return c; }
 vec3 c=mix(vec3(.10,.055,.03),vec3(.035,.085,.07),smoothstep(-.35,.25,d.y));
 if(d.x<-.05){ vec2 q=vec2(d.z,d.y)/(-d.x); float w=box(q,vec2(-.5,.12),vec2(1.7,1.75),.04); w*=1.-.92*max(box(vec2(fract((q.x+.5)/.733),.5),vec2(-1.,0.),vec2(.07,1.),.02),box(vec2(fract((q.y-.12)/.815),.5),vec2(-1.,0.),vec2(.07,1.),.02)); c+=vec3(5.2,5.6,5.6)*w; }
 if(d.y>.1){ vec2 q=d.xz/d.y; c+=vec3(3.2,2.9,2.4)*box(q,vec2(.25,-.7),vec2(.5,1.3),.05); }
 if(d.x>.1){ vec2 q=d.yz/d.x; c+=vec3(4.6,1.5,.32)*box(q,vec2(-.42,-.5),vec2(.5,.7),.12)*(.55+uFurn); }
 return c; }
`;
  const SRC = {
    quadV: `#version 300 es
out vec2 uv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); uv=p; gl_Position=vec4(p*2.-1.,0,1); }`,
    room: `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform vec4 uMap; uniform float uTime,uGlow,uScene,uFurn,uHang; uniform vec2 uAt; uniform vec3 uTint; uniform float uSill,uWide;
${NOISE}
float rr(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
float jar(vec2 p,float k,out float rad){ float y=p.y; float a=k<.5?mix(.16,.05,smoothstep(.30,.42,y)):k<1.5?.13*sqrt(max(0.,1.-pow((y-.15)/.16,2.)))+.035*step(.2,y)*step(y,.44):k<2.5?mix(.09,.15,smoothstep(0.,.5,y)):mix(.18,.045,smoothstep(.12,.26,y)); rad=a; return max(abs(p.x)-a,max(-y,y-(k<1.5?.46:.5))); }
void main(){ vec2 p=uMap.xy+uv*uMap.zw; vec3 c;
 if(uScene>.5){
  // windowsill, winter light
  float sill=uSill; float t=clamp((p.y-sill)/3.2,0.,1.);
  c=mix(vec3(1.35,.82,.50),vec3(.26,.46,.74),pow(t,.62))*.98;
  float hill=sill+.62+.22*sin(p.x*.9+1.)+.08*sin(p.x*2.7); c=mix(c,vec3(.56,.62,.80),smoothstep(.10,-.10,p.y-hill));
  float h2=sill+.30+.14*sin(p.x*1.4+3.); c=mix(c,vec3(.78,.76,.84),smoothstep(.07,-.07,p.y-h2));
  for(int i=0;i<9;i++){ float fi=float(i); vec2 q=p-vec2(-1.6+fi*.62+.2*sin(fi*7.),sill+.42+.12*sin(fi*3.1)); float s=.22+.1*h21(vec2(fi,2.)); float tr=max(abs(q.x)-(s*1.25-q.y)*.38,max(-q.y,q.y-s*1.25)); c=mix(c,vec3(.12,.24,.27),smoothstep(.05,-.05,tr)*.75); }
  vec2 sf=p*3.; sf.y+=uTime*.35; vec2 si=floor(sf); vec2 sq=fract(sf)-.5-.3*vec2(h21(si)-.5,h21(si+4.)-.5); c+=smoothstep(.10,.02,length(sq))*.5*step(.6,h21(si+8.));
  float bar=min(abs(p.x-uAt.x+1.32),abs(p.x-uAt.x-1.32)); float fr=min(bar,abs(p.y-sill-3.05)); c=mix(c,vec3(.80,.74,.64)*(.8+.3*smoothstep(-.1,.1,p.x)),smoothstep(.085,.065,fr));
  if(p.y<sill){ float d=sill-p.y; c=mix(vec3(.93,.87,.77),vec3(.70,.60,.49),smoothstep(0.,1.6,d))*(.94+.06*vn(vec2(p.x*1.2,p.y*26.))); c*=1.-.35*smoothstep(.05,0.,abs(d-.62));
   // coloured light thrown toward us
   vec2 q=vec2((p.x-uAt.x-d*.22)/(uWide*1.05),(d-.52)/.50); float e=length(q); float in1=smoothstep(1.12,.55,e); vec3 tr=exp(-uTint*1.1);
   c*=mix(vec3(1.),tr*.88,in1); c+=tr*(.75*smoothstep(.13,.0,abs(e-.80-.08*sin(q.x*4.)))*smoothstep(-.6,.7,q.y)+.6*smoothstep(.20,.0,length((q-vec2(.1,.25))*vec2(.55,1.4)))); 
   float w=uWide;
   c*=1.-.55*smoothstep(.12,0.,d)*smoothstep(w*.75,w*.3,abs(p.x-uAt.x)); }
  o=vec4(c,1); return; }
 // hot shop: bottle-green painted brick, late sun through a window behind us
 vec2 br=vec2(p.x*1.9+.5*mod(floor(p.y*4.2),2.),p.y*4.2); vec2 bf=fract(br); float mort=smoothstep(0.,.07,bf.x)*smoothstep(1.,.93,bf.x)*smoothstep(0.,.13,bf.y)*smoothstep(1.,.87,bf.y);
 c=mix(vec3(.030,.070,.058),vec3(.050,.118,.096)*(.8+.4*h21(floor(br))),mort)*(.85+.3*vn(p*3.));
 vec2 q=p-vec2(.15,.55); q.x-=q.y*.55; vec2 w=vec2(1.30,1.45); float sun=smoothstep(.10,-.10,rr(q,w,.05)); vec2 g=abs(fract(q/vec2(.87,.97)+.5)-.5); sun*=smoothstep(.035,.10,min(g.x*.87,g.y*.97));
 c+=vec3(.30,.20,.09)*sun*(.35+.65*mort)*.55;
 // a shelf of old work
 float sy=1.28; if(p.x>-1.5){ c=mix(c,c*.35,smoothstep(.18,0.,sy-.09-p.y)*step(p.y,sy-.09)); c=mix(c,vec3(.23,.115,.055)*(.7+.5*sun),smoothstep(.02,-.01,abs(p.y-sy+.045)-.045)); }
 for(int i=0;i<8;i++){ float fi=float(i); vec2 jp=p-vec2(-1.15+fi*.60+.1*sin(fi*5.),sy); float rad; float sc=1.12+.25*sin(fi*2.3); float d=jar(jp/sc,mod(fi*1.7,4.),rad)*sc; vec3 tint=i%5==0?vec3(.02,.12,.62):i%5==1?vec3(.75,.30,.02):i%5==2?vec3(.03,.42,.20):i%5==3?vec3(.66,.04,.12):vec3(.40,.55,.55); float e=clamp(abs(jp.x)/(rad*sc+.001),0.,1.); float in1=smoothstep(.02,-.02,d); c=mix(c,c*tint*1.6+tint*(.08+.45*sun)*(.35+.9*e*e),in1*.93); c+=in1*vec3(1.,.95,.8)*smoothstep(.09,.02,abs(jp.x/sc+rad*.55))*smoothstep(.05,.12,jp.y)*.55; }
 // the bench
 float by=-1.38; if(p.y<by){ float d=by-p.y; vec3 wd=vec3(.26,.13,.062)*(.65+.6*vn(vec2(p.x*1.3,p.y*22.)))*(1.-.6*smoothstep(0.,1.,d)); wd+=vec3(.22,.13,.06)*smoothstep(.05,0.,d); c=wd*(.6+.5*sun); }
 // light from the glass
 float gd=length((p-uAt)*vec2(.8,1.)); c+=c*vec3(6.,1.9,.35)*uGlow*exp(-gd*1.25)+vec3(.5,.13,.02)*uGlow*.07*exp(-gd*1.5);
 // the glory hole, cut away so we can see in
 vec2 f=p-vec2(5.15,0.); float shell=rr(f,vec2(2.35,1.78),.32), cav=rr(f-vec2(.10,0.),vec2(2.52,1.08),.45); float fl=.85+.15*sin(uTime*9.+p.y*4.)*sin(uTime*5.3+p.x*3.);
 vec2 b2=vec2(p.x*2.6+.5*mod(floor(p.y*5.2),2.),p.y*5.2); vec2 bb=fract(b2); float mo=smoothstep(0.,.1,bb.x)*smoothstep(1.,.9,bb.x)*smoothstep(0.,.16,bb.y)*smoothstep(1.,.84,bb.y);
 vec3 brick=mix(vec3(.10,.07,.05),vec3(.40,.17,.09)*(.7+.6*h21(floor(b2))),mo); brick+=vec3(1.1,.24,.03)*exp(-max(cav,0.)*5.)*(.45+uFurn)*fl;
 c=mix(c,brick,smoothstep(.03,-.03,shell)); c+=vec3(1.,.28,.03)*exp(-max(shell,0.)*1.9)*(.10+.35*uFurn)*fl*step(0.,shell);
 vec3 fire=mix(vec3(1.0,.16,.012),vec3(1.7,.62,.10),smoothstep(0.,-1.0,cav+.35*vn(vec2(p.x*2.-uTime*2.4,p.y*3.+uTime*.7))))*fl; c=mix(c,fire*(.62+.55*uFurn),smoothstep(.03,-.05,cav));
 o=vec4(c,1); }`,
    thickF: `#version 300 es
precision highp float; precision highp int; in vec3 vP,vN; in float vT; in vec3 vCol; in vec2 vM; in float vH; uniform int uInner; layout(location=0) out vec4 a; layout(location=1) out vec4 b;
${NOISE}${GLOW}
void main(){ float s=(gl_FrontFacing?1.:-1.)*(uInner==1?-1.:1.); float d=vP.z*s; a=vec4(vCol*d,d); b=vec4(vT*d,0.,0.,d); }`,
    glassF: `#version 300 es
precision highp float; precision highp int; in vec3 vP,vN; in float vT; in vec3 vCol; in vec2 vM; in float vH; out vec4 o;
uniform sampler2D uBg,uA,uB; uniform vec2 uRes; uniform vec2 uUv; uniform int uPass; uniform float uCool;
${NOISE}${GLOW}${ENV}
void main(){ vec3 v=normalize(vec3(-vP.x*.10,-vP.y*.10,${D.toFixed(1)}-vP.z)); vec3 n=normalize(vN); if(!gl_FrontFacing)n=-n;
 // hand-made: a slow ripple in the surface, and seeds (tiny bubbles) that show the turning
 n=normalize(n+.035*vec3(vn(vec2(vM.x*1.2,vM.y*5.))-.5,vn(vec2(vM.x*1.2+7.,vM.y*5.))-.5,0.));
 vec2 sq=vec2(vM.x*4.7746,vM.y*46.); sq.x=mod(sq.x,30.); vec2 si=floor(sq); float sr=h21(si+.5); vec2 sd=fract(sq)-.5-.5*(vec2(h21(si+1.),h21(si+2.))-.5); float seed=step(.86,sr)*smoothstep(.17,.06,length(sd*vec2(1.,1.)));
 float nv=clamp(dot(n,v),0.,1.), F=.04+.96*pow(1.-nv,5.); vec3 r=reflect(-v,n);
 vec2 uv=gl_FragCoord.xy/uRes; vec4 A=texture(uA,uv), Bq=texture(uB,uv); float th=max(A.a,0.02); vec3 sig=max(A.rgb,0.)/th; float T=clamp(Bq.r/th,0.,1.1);
 sig*=.62+.85*speck(vM); vec3 tr=exp(-sig*1.5*(1.-exp(-th*4.5)));
 if(uPass==1){ // surfaces behind the front one
  float w=(1.-smoothstep(.45,.95,T)); vec3 e=min(env(r),vec3(6.)); o=vec4((F*.9+.012)*e*tr*w*.8+seed*.10*tr*w,0.); return; }
 float solid=smoothstep(.12,.75,th); vec2 off=-n.xy*(.55*solid+.42*pow(1.-nv,2.2)); vec3 bg=textureLod(uBg,uv+off*uUv,.6+1.4*solid).rgb;
 vec3 clear=exp(-vec3(.34,.10,.20)*th); vec3 c=bg*tr*clear*mix(1.,mix(.40,.16,uScene),pow(1.-nv,2.6)); c*=1.-seed*.35;
 float op=smoothstep(.36,.80,T); c*=1.-op*.80*(1.-exp(-th*7.));
 vec3 g=hot(T)*(1.-exp(-th*3.6))*mix(vec3(1.),exp(-sig*.42),.8); g*=.72+.5*nv; c+=g;
 c=c*(1.-F)+F*min(env(r),vec3(7.))*(1.-.5*op); c+=seed*.12*tr;
 o=vec4(c,1.); }`,
    pipeV: COMMON + `
layout(location=0) in vec2 aIJ; uniform float uPhi,uLen; out vec3 vP,vN; out vec2 vM;
void main(){ float a=aIJ.y*6.2831853; float X=mix(-7.,.05,aIJ.x); float r=X>-.10?.150:.105; vec3 p=vec3(X,r*cos(a),r*sin(a)); vP=model(p); vN=modelN(vec3(0.,cos(a),sin(a))); vM=vec2(a-uPhi,X); gl_Position=proj(vP); }`,
    pipeF: `#version 300 es
precision highp float; precision highp int; in vec3 vP,vN; in vec2 vM; out vec4 o; uniform float uGlow;
${NOISE}${ENV}
void main(){ vec3 n=normalize(vN),v=vec3(0,0,1),r=reflect(-v,n); float a=fract(vM.x/6.2831853), X=vM.y; vec3 base=vec3(.42,.43,.44)*(.85+.25*vn(vec2(a*60.,X*3.)));
 float wrap=step(X,-.55)*step(-2.4,X)*step(.5,fract(X*3.4+a)); base=mix(base,vec3(.30,.09,.05),wrap); base*=1.-.65*smoothstep(.03,.015,abs(a-.5))*step(-.55,X);
 vec3 e=env(normalize(r+vec3(.0,.05,.0))); vec3 c=base*(.10+.55*max(n.y,0.)+.30*max(-n.x+n.z,0.)*.5)+e*mix(.24,.03,wrap)*base*2.;
 float h=smoothstep(-.55,.05,X); c+=vec3(1.9,.35,.03)*h*h*uGlow*1.6; o=vec4(c,1.); }`,
    down: `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D uT; uniform vec2 uPx; uniform float uCut;
void main(){ vec3 c=vec3(0.); for(int y=0;y<2;y++)for(int x=0;x<2;x++) c+=min(texture(uT,uv+(vec2(x,y)-.5)*2.*uPx).rgb,vec3(12.)); c*=.25; if(uCut>0.){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(uCut,uCut*2.4,l); } o=vec4(c,1); }`,
    up: `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D uT; uniform vec2 uPx; uniform float uK;
void main(){ vec3 c=texture(uT,uv).rgb*4.; c+=(texture(uT,uv+uPx*vec2(1,0)).rgb+texture(uT,uv-uPx*vec2(1,0)).rgb+texture(uT,uv+uPx*vec2(0,1)).rgb+texture(uT,uv-uPx*vec2(0,1)).rgb)*2.; c+=texture(uT,uv+uPx).rgb+texture(uT,uv-uPx).rgb+texture(uT,uv+uPx*vec2(1,-1)).rgb+texture(uT,uv+uPx*vec2(-1,1)).rgb; o=vec4(c/16.*uK,1); }`,
    copy: `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D uT; uniform float uLod; void main(){ o=vec4(textureLod(uT,uv,uLod).rgb,1); }`,
    post: `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D uT,uBl; uniform float uScene,uTime;
${NOISE}
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){ vec3 c=texture(uT,uv).rgb+texture(uBl,uv).rgb*mix(.42,.16,uScene); vec2 q=uv-.5; c*=1.-dot(q,q)*mix(.55,.18,uScene); c=aces(c*mix(1.05,.82,uScene)); c=pow(c,vec3(1./2.2)); c+=(h21(gl_FragCoord.xy+fract(uTime)*61.)-.5)/90.; o=vec4(c,1); }`
  };
  function prog(v, f) {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(sh) + '\n' + s.split('\n').map((l, i) => (i + 1) + ': ' + l).slice(0, 60).join('\n'));
      gl.attachShader(p, sh);
    }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  function init(canvas) {
    cv = canvas; gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return false;
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return false;
    setup();
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; });
    cv.addEventListener('webglcontextrestored', () => { lost = false; W = H = 0; setup(); });
    return true;
  }
  function setup() {
    P = {
      room: prog(SRC.quadV, SRC.room), thick: prog(GLASSV, SRC.thickF), glass: prog(GLASSV, SRC.glassF), pipe: prog(SRC.pipeV, SRC.pipeF),
      down: prog(SRC.quadV, SRC.down), up: prog(SRC.quadV, SRC.up), copy: prog(SRC.quadV, SRC.copy), post: prog(SRC.quadV, SRC.post)
    };
    const grid = (n, m, f) => {
      const v = new Float32Array((n) * (m + 1) * 2), ix = new Uint16Array((n - 1) * m * 6); let k = 0;
      for (let i = 0; i < n; i++) for (let j = 0; j <= m; j++) { v[k++] = f(i); v[k++] = j / m; } k = 0;
      for (let i = 0; i < n - 1; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; ix[k++] = a; ix[k++] = a + 1; ix[k++] = b; ix[k++] = a + 1; ix[k++] = b + 1; ix[k++] = b; }
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW); gl.bindVertexArray(null);
      return { vao, n: ix.length };
    };
    B.glass = grid(N, M, i => i);
    const px = [0, .2, .4, .6, .8, .9, .978, .9785, .99, 1]; B.pipe = grid(px.length, 28, i => px[i]);
    B.none = gl.createVertexArray();
    tex.prof = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex.prof); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, N, 4, 0, gl.RGBA, gl.FLOAT, null); par(gl.NEAREST, gl.NEAREST);
  }
  const par = (a, b) => { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, a); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, b); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); };
  function target(w, h, n = 1, mips = 0) {
    const f = gl.createFramebuffer(), t = []; 
    for (let i = 0; i < n; i++) { const q = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, q); gl.texStorage2D(gl.TEXTURE_2D, mips || 1, gl.RGBA16F, w, h); par(mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR, gl.LINEAR); t.push(q); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); t.forEach((q, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, q, 0)); gl.drawBuffers(t.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    return { f, t, w, h };
  }
  const kill = o => { if (!o) return; gl.deleteFramebuffer(o.f); (o.t || []).forEach(t => gl.deleteTexture(t)); (o.rb || []).forEach(r => gl.deleteRenderbuffer(r)); };
  function size(w, h, dpr, samples) {
    const pw = Math.max(2, Math.round(w * dpr)), ph = Math.max(2, Math.round(h * dpr)); V.w = w; V.h = h; V.dpr = dpr;
    if (pw === W && ph === H && samples === ms) return; W = pw; H = ph; ms = samples; cv.width = W; cv.height = H;
    for (const k in fbo) if (Array.isArray(fbo[k])) fbo[k].forEach(kill); else kill(fbo[k]);
    const bw = Math.ceil(W / 2), bh = Math.ceil(H / 2);
    fbo.bg = target(bw, bh, 1, 6); fbo.th = target(W, H, 2); fbo.main = target(W, H);
    const f = gl.createFramebuffer(), c = gl.createRenderbuffer(), d = gl.createRenderbuffer(), smp = Math.min(ms, gl.getParameter(gl.MAX_SAMPLES));
    gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, smp, gl.RGBA16F, W, H);
    gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, smp, gl.DEPTH_COMPONENT24, W, H);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
    fbo.ms = { f, rb: [c, d] };
    fbo.bl = []; let x = bw, y = bh; for (let i = 0; i < 5 && x > 8 && y > 8; i++) { fbo.bl.push(target(x, y)); x = Math.ceil(x / 2); y = Math.ceil(y / 2); }
  }
  const prof = new Float32Array(N * 16);
  // cut: null while on the pipe, else the distance where the piece was knocked off
  function load(s, cut) {
    GS.inner(s); const cs = Math.cos(s.phi), sn = Math.sin(s.phi); let cg = 0, tot = 0; for (let i = 0; i < N; i++) tot += s.g[i];
    let ri = 0, ro = 0, k = 0; if (cut != null) { ro = GS.radOf(s, cut); while (k < N - 1 && s.x[k] < cut) k++; ri = Math.min(ro - 0.03, Math.max(0.06, s.ir[Math.min(N - 1, k + 1)])); }
    for (let i = 0; i < N; i++) {
      let x = s.x[i], r = s.r[i], ix = s.ix[i], ir = s.ir[i], nx = s.nx[i], nr = s.nr[i];
      if (cut != null && i <= k) { const f = k ? i / k : 1; x = cut - 0.02 * Math.sin(f * Math.PI); r = GS.lerp(ri, ro, f); ix = cut; ir = ri; nx = f < .8 ? -1 : -.3; nr = f < .8 ? 0 : 1; }
      const o = i * 4; prof[o] = x; prof[o + 1] = r; prof[o + 2] = nx; prof[o + 3] = nr;
      const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1); let tx = s.ix[b] - s.ix[a], tr = s.ir[b] - s.ir[a]; const l = Math.hypot(tx, tr) || 1; const p = (N + i) * 4;
      prof[p] = ix; prof[p + 1] = ir; prof[p + 2] = i === N - 1 ? 1 : -tr / l; prof[p + 3] = i === N - 1 ? 0 : tx / l;
      const q = (2 * N + i) * 4, u = s.du[i], v = s.dv[i]; prof[q] = s.T[i]; prof[q + 1] = u * sn + v * cs; prof[q + 2] = v * sn - u * cs; prof[q + 3] = s.h[i];
      const c = (3 * N + i) * 4; cg += s.g[i]; prof[c] = s.col[i * 3]; prof[c + 1] = s.col[i * 3 + 1]; prof[c + 2] = s.col[i * 3 + 2]; prof[c + 3] = cg / tot;
    }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex.prof); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N, 4, gl.RGBA, gl.FLOAT, prof);
  }
  const bind = (u, t) => { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); };
  const quad = () => { gl.bindVertexArray(B.none); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  function cam(p, m) {
    const u = p.u; gl.uniform4f(u.uPC, 2 * (V.ox + m.cx * V.s) / V.w - 1, 1 - 2 * (V.oy - m.cy * V.s) / V.h, 2 * V.s / V.w, 2 * V.s / V.h);
    gl.uniform1f(u.uCx, m.cx); gl.uniform1f(u.uCy, m.cy); gl.uniform4f(u.uMod, Math.cos(m.tilt), Math.sin(m.tilt), m.tx, m.ty); gl.uniform2f(u.uPiv, m.px, m.py);
    if (u.uPhi) gl.uniform1f(u.uPhi, m.phi); if (u.uScene) gl.uniform1f(u.uScene, m.scene); if (u.uFurn) gl.uniform1f(u.uFurn, m.furn); if (u.uGlow) gl.uniform1f(u.uGlow, m.glow);
  }
  // m: {cx,cy,tilt,tx,ty,px,py,phi,scene,furn,glow,time,at:[x,y],tint,sill,wide,glass,pipe,cut}
  function draw(s, m) {
    if (lost || gl.isContextLost()) return;
    if (m.glass) load(s, m.cut);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo.bg.f); gl.viewport(0, 0, fbo.bg.w, fbo.bg.h); gl.useProgram(P.room.p); let u = P.room.u;
    gl.uniform4f(u.uMap, -V.ox / V.s, (V.oy - V.h) / V.s, V.w / V.s, V.h / V.s); gl.uniform1f(u.uTime, m.time % 1000); gl.uniform1f(u.uGlow, m.glow); gl.uniform1f(u.uScene, m.scene); gl.uniform1f(u.uFurn, m.furn);
    gl.uniform2f(u.uAt, m.at[0], m.at[1]); gl.uniform3fv(u.uTint, m.tint); gl.uniform1f(u.uSill, m.sill); gl.uniform1f(u.uWide, m.wide); quad();
    bind(1, fbo.bg.t[0]); gl.generateMipmap(gl.TEXTURE_2D);
    if (m.glass) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo.th.f); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(P.thick.p); cam(P.thick, m); gl.uniform1i(P.thick.u.uProf, 0); bind(0, tex.prof); gl.bindVertexArray(B.glass.vao);
      for (let k = 0; k < 2; k++) { gl.uniform1i(P.thick.u.uInner, k); gl.drawElements(gl.TRIANGLES, B.glass.n, gl.UNSIGNED_SHORT, 0); }
      gl.disable(gl.BLEND);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo.ms.f); gl.viewport(0, 0, W, H); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(P.copy.p); gl.uniform1i(P.copy.u.uT, 1); gl.uniform1f(P.copy.u.uLod, m.scene > .5 ? 1.4 : .9); quad();
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    if (m.pipe) { gl.useProgram(P.pipe.p); cam(P.pipe, m.pm || m); gl.bindVertexArray(B.pipe.vao); gl.drawElements(gl.TRIANGLES, B.pipe.n, gl.UNSIGNED_SHORT, 0); }
    if (m.glass) {
      gl.useProgram(P.glass.p); u = P.glass.u; cam(P.glass, m); gl.uniform1i(u.uProf, 0); gl.uniform1i(u.uBg, 1); gl.uniform1i(u.uA, 2); gl.uniform1i(u.uB, 3); bind(0, tex.prof); bind(1, fbo.bg.t[0]); bind(2, fbo.th.t[0]); bind(3, fbo.th.t[1]);
      gl.uniform2f(u.uRes, W, H); gl.uniform2f(u.uUv, V.s / V.w, V.s / V.h); gl.bindVertexArray(B.glass.vao); gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK); gl.uniform1i(u.uPass, 0); gl.uniform1i(u.uInner, 0); gl.drawElements(gl.TRIANGLES, B.glass.n, gl.UNSIGNED_SHORT, 0);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); gl.disable(gl.DEPTH_TEST); gl.uniform1i(u.uPass, 1);
      gl.cullFace(gl.FRONT); gl.drawElements(gl.TRIANGLES, B.glass.n, gl.UNSIGNED_SHORT, 0);
      gl.disable(gl.CULL_FACE); gl.uniform1i(u.uInner, 1); gl.drawElements(gl.TRIANGLES, B.glass.n, gl.UNSIGNED_SHORT, 0);
      gl.depthMask(true); gl.disable(gl.BLEND);
    }
    gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fbo.ms.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fbo.main.f); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    // bloom
    gl.useProgram(P.down.p); gl.uniform1i(P.down.u.uT, 1); let src = fbo.main;
    fbo.bl.forEach((t, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, t.f); gl.viewport(0, 0, t.w, t.h); bind(1, src.t[0]); gl.uniform2f(P.down.u.uPx, .5 / src.w, .5 / src.h); gl.uniform1f(P.down.u.uCut, i ? 0 : .85); quad(); src = t; });
    gl.useProgram(P.up.p); gl.uniform1i(P.up.u.uT, 1); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = fbo.bl.length - 1; i > 0; i--) { const a = fbo.bl[i], b = fbo.bl[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); bind(1, a.t[0]); gl.uniform2f(P.up.u.uPx, 1 / a.w, 1 / a.h); gl.uniform1f(P.up.u.uK, .62); quad(); }
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.useProgram(P.post.p); gl.uniform1i(P.post.u.uT, 1); gl.uniform1i(P.post.u.uBl, 2); bind(1, fbo.main.t[0]); bind(2, fbo.bl[0].t[0]); gl.uniform1f(P.post.u.uScene, m.scene); gl.uniform1f(P.post.u.uTime, m.time % 100); quad();
  }
  return { init, size, draw, V };
})();
