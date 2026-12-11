// ---------- WebGL2 renderer: instanced primitives, toon light, ink lines (the Staff Training / Doorbusters cartoon kit),
// trimmed for an indoor bowling alley. Added here: a mirror pass so the polished lanes reflect the scene, lane / carpet /
// ball / pin materials, and a "cosmic" switch that makes patterns glow under blacklight. ----------
const canvas = document.getElementById('gl');
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: TEST });
if (!gl) { document.body.innerHTML = '<div style="padding:30px;font:20px sans-serif;color:#fff">This game needs WebGL2.</div>'; throw new Error('no webgl2'); }

// MAX trades nothing away. HIGH looks the same at a glance but caps the pixel count. MED and LOW drop shadow detail, then post effects and reflections.
const QUALITY = [
  { name: 'LOW', dpr: 1, scale: 0.8, shadow: 0, shq: 0, post: false, msaa: 0, ao: 0, bloom: 0, refl: 0 },
  { name: 'MED', dpr: 1.5, scale: 1, shadow: 1024, shq: 1, post: true, msaa: 4, ao: 0, bloom: 1, refl: 1 },
  { name: 'HIGH', dpr: 2, scale: 1, shadow: 2048, shq: 2, post: true, msaa: 4, budget: 3.2e6, ao: 1, bloom: 1, refl: 1 },
  { name: 'MAX', dpr: 99, scale: 1, shadow: 4096, shq: 3, post: true, msaa: 4, ao: 1, bloom: 1, refl: 1 }
];

// ----- geometry -----
function geoBox() {
  const P = [], I = [];
  const F = [[0, 0, 1, 1, 0, 0, 0, 1, 0], [0, 0, -1, -1, 0, 0, 0, 1, 0], [1, 0, 0, 0, 0, -1, 0, 1, 0], [-1, 0, 0, 0, 0, 1, 0, 1, 0], [0, 1, 0, 1, 0, 0, 0, 0, -1], [0, -1, 0, 1, 0, 0, 0, 0, 1]];
  for (const f of F) {
    const n = [f[0], f[1], f[2]], u = [f[3], f[4], f[5]], v = [f[6], f[7], f[8]], b = P.length / 8;
    for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) P.push(.5 * (n[0] + a * u[0] + c * v[0]), .5 * (n[1] + a * u[1] + c * v[1]), .5 * (n[2] + a * u[2] + c * v[2]), n[0], n[1], n[2], (a + 1) / 2, (c + 1) / 2);
    I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  return { P, I };
}
function geoCyl(seg = 20) {
  const P = [], I = [];
  for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, x = Math.sin(a), z = Math.cos(a); P.push(x * .5, -.5, z * .5, x, 0, z, i / seg, 0, x * .5, .5, z * .5, x, 0, z, i / seg, 1); }
  for (let i = 0; i < seg; i++) { const b = i * 2; I.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
  for (const y of [-.5, .5]) {
    const c = P.length / 8; P.push(0, y, 0, 0, Math.sign(y), 0, .5, .5);
    for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, x = Math.sin(a), z = Math.cos(a); P.push(x * .5, y, z * .5, 0, Math.sign(y), 0, x * .5 + .5, z * .5 + .5); }
    for (let i = 0; i < seg; i++) { if (y > 0) I.push(c, c + 1 + i, c + 2 + i); else I.push(c, c + 2 + i, c + 1 + i); }
  }
  return { P, I };
}
function geoSph(st = 16, sl = 26) {
  const P = [], I = [];
  for (let i = 0; i <= st; i++) {
    const v = i / st, ph = v * Math.PI;
    for (let j = 0; j <= sl; j++) { const u = j / sl, th = u * TAU, x = Math.sin(ph) * Math.sin(th), y = Math.cos(ph), z = Math.sin(ph) * Math.cos(th); P.push(x * .5, y * .5, z * .5, x, y, z, u, 1 - v); }
  }
  for (let i = 0; i < st; i++) for (let j = 0; j < sl; j++) { const a = i * (sl + 1) + j, b = a + sl + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
  return { P, I };
}
function geoCone(seg = 18) {   // base radius .5 at y -.5, apex at y .5
  const P = [], I = [], k = 1 / Math.sqrt(1.25);
  for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, x = Math.sin(a), z = Math.cos(a); P.push(x * .5, -.5, z * .5, x * k, .5 * k, z * k, i / seg, 0, 0, .5, 0, x * k, .5 * k, z * k, i / seg, 1); }
  for (let i = 0; i < seg; i++) { const b = i * 2; I.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
  const c = P.length / 8; P.push(0, -.5, 0, 0, -1, 0, .5, .5);
  for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, x = Math.sin(a), z = Math.cos(a); P.push(x * .5, -.5, z * .5, 0, -1, 0, x * .5 + .5, z * .5 + .5); }
  for (let i = 0; i < seg; i++) I.push(c, c + 2 + i, c + 1 + i);
  return { P, I };
}
function geoQuad() { return { P: [-.5, -.5, 0, 0, 0, 1, 0, 0, .5, -.5, 0, 0, 0, 1, 1, 0, .5, .5, 0, 0, 0, 1, 1, 1, -.5, .5, 0, 0, 0, 1, 0, 1], I: [0, 1, 2, 0, 2, 3] }; }
// surface of revolution about y from a profile [[y, r], ...]; uv.x runs round the axis, uv.y is the height fraction
function geoLathe(prof, seg = 22, capBottom = true) {
  const P = [], I = [], n = prof.length, y0 = prof[0][0], y1 = prof[n - 1][0];
  for (let i = 0; i < n; i++) {
    const a = prof[Math.max(0, i - 1)], b = prof[Math.min(n - 1, i + 1)]; let ty = b[0] - a[0], tr = b[1] - a[1]; const tl = hyp(ty, tr) || 1; ty /= tl; tr /= tl;   // tangent (dy, dr); normal is (dr -> -y, dy -> radial)
    for (let j = 0; j <= seg; j++) { const th = j / seg * TAU, sx = Math.sin(th), cz = Math.cos(th); P.push(prof[i][1] * sx, prof[i][0], prof[i][1] * cz, ty * sx, -tr, ty * cz, j / seg, (prof[i][0] - y0) / (y1 - y0)); }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
  if (capBottom) { const c = P.length / 8; P.push(0, y0, 0, 0, -1, 0, .5, 0); for (let j = 0; j <= seg; j++) { const th = j / seg * TAU; P.push(prof[0][1] * Math.sin(th), y0, prof[0][1] * Math.cos(th), 0, -1, 0, .5, 0); } for (let j = 0; j < seg; j++) I.push(c, c + 2 + j, c + 1 + j); }
  return { P, I };
}

const PRIMS = ['box', 'cyl', 'sph', 'quad', 'cone'];   // custom meshes are appended by addGeo
const GEO = {};
{
  const src = { box: geoBox(), cyl: geoCyl(), sph: geoSph(), quad: geoQuad(), cone: geoCone() };
  for (const k of PRIMS) {
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(src[k].P), gl.STATIC_DRAW);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(src[k].I), gl.STATIC_DRAW);
    GEO[k] = { vb, ib, n: src[k].I.length, it: gl.UNSIGNED_SHORT };
  }
}
// custom mesh: P = [x,y,z, nx,ny,nz, u,v]*, I = indices (32-bit). Added to every SET as its own batch.
function addGeo(name, P, I) {
  let g = GEO[name];
  if (!g) { g = GEO[name] = { vb: gl.createBuffer(), ib: gl.createBuffer(), n: 0, it: gl.UNSIGNED_INT }; }
  gl.bindBuffer(gl.ARRAY_BUFFER, g.vb); gl.bufferData(gl.ARRAY_BUFFER, P instanceof Float32Array ? P : new Float32Array(P), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I instanceof Uint32Array ? I : new Uint32Array(I), gl.STATIC_DRAW); g.n = I.length;
  if (!PRIMS.includes(name)) { PRIMS.push(name); if (typeof SET !== 'undefined') for (const k in SET) SET[k][name] = new Batch(name); }
}
// fit a line of text inside a canvas rect (shrinks the font until it fits 90 % of the width)
function fitText(c, txt, W, H, maxPx, font = 'Georgia, serif', weight = 'bold', y) {
  let px = maxPx; c.font = `${weight} ${px}px ${font}`; while (px > 8 && c.measureText(txt).width > W * 0.9) { px--; c.font = `${weight} ${px}px ${font}`; }
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, W / 2, y === undefined ? H / 2 + 2 : y);
}

// ----- instance batches -----
const STRIDE = 24;
class Batch {
  constructor(prim, cap = 128) { this.prim = prim; this.cap = cap; this.d = new Float32Array(cap * STRIDE); this.n = 0; this.buf = gl.createBuffer(); this.vao = makeVAO(prim, this.buf); this.uploaded = -1; }
  clear() { this.n = 0; this.uploaded = -1; }
  push(m, c, uv) {
    if (this.n >= this.cap) { const nd = new Float32Array(this.cap * 2 * STRIDE); nd.set(this.d); this.d = nd; this.cap *= 2; }
    const o = this.n * STRIDE, d = this.d;
    for (let i = 0; i < 16; i++) d[o + i] = m[i];
    d[o + 16] = c[0]; d[o + 17] = c[1]; d[o + 18] = c[2]; d[o + 19] = c[3] || 0;
    if (uv) { d[o + 20] = uv[0]; d[o + 21] = uv[1]; d[o + 22] = uv[2]; d[o + 23] = uv[3]; } else d[o + 20] = d[o + 21] = d[o + 22] = d[o + 23] = 0;
    this.n++;
  }
  upload(usage) { gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, this.d.subarray(0, Math.max(1, this.n) * STRIDE), usage); this.uploaded = this.n; }
  draw() { if (!this.n) return; const g = GEO[this.prim]; gl.bindVertexArray(this.vao); gl.drawElementsInstanced(gl.TRIANGLES, g.n, g.it, 0, this.n); }
}
function makeVAO(prim, ibuf) {
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, GEO[prim].vb);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 12);
  gl.enableVertexAttribArray(7); gl.vertexAttribPointer(7, 2, gl.FLOAT, false, 32, 24);
  gl.bindBuffer(gl.ARRAY_BUFFER, ibuf);
  for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(2 + i); gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, STRIDE * 4, i * 16); gl.vertexAttribDivisor(2 + i, 1); }
  gl.enableVertexAttribArray(6); gl.vertexAttribPointer(6, 4, gl.FLOAT, false, STRIDE * 4, 64); gl.vertexAttribDivisor(6, 1);
  gl.enableVertexAttribArray(8); gl.vertexAttribPointer(8, 4, gl.FLOAT, false, STRIDE * 4, 80); gl.vertexAttribDivisor(8, 1);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, GEO[prim].ib);
  gl.bindVertexArray(null); return vao;
}
function makeSet() { const s = {}; for (const p of PRIMS) s[p] = new Batch(p); return s; }
// room: static, casts no shadow (walls, ceiling, gutters). stat: static things that cast shadows. lane: the polished floors, drawn blended over the
// mirror image. dyn: rebuilt every frame. dynN: per-frame, no shadow. glass: blended, no ink.
const SET = { room: makeSet(), stat: makeSet(), lane: makeSet(), dyn: makeSet(), dynN: makeSet(), glass: makeSet() };
const NOINK = new Set();   // prims drawn after the opaque pass with no depth write and no ink (particles)

// ----- scene building API -----
const _TL = new Float32Array(16), _TM = new Float32Array(16);
let PARENT = null, TGT = SET.dyn;
function put(prim, px, py, pz, ry, rx, rz, sx, sy, sz, col, uv) {
  compose(_TL, px, py, pz, ry, rx, rz, sx, sy, sz);
  if (PARENT) { M4.mul(_TM, PARENT, _TL); TGT[prim].push(_TM, col, uv); } else TGT[prim].push(_TL, col, uv);
}
const box = (px, py, pz, sx, sy, sz, col, ry = 0, uv) => put('box', px, py, pz, ry, 0, 0, sx, sy, sz, col, uv);
const cyl = (px, py, pz, r, h, col, rx = 0, rz = 0, ry = 0) => put('cyl', px, py, pz, ry, rx, rz, r * 2, h, r * 2, col);
const sph = (px, py, pz, r, col, sy = 1) => put('sph', px, py, pz, 0, 0, 0, r * 2, r * 2 * sy, r * 2, col);
// matrix stack for hierarchies
const MSTACK = []; for (let i = 0; i < 12; i++) MSTACK.push(new Float32Array(16));
let msp = 0;
function pushXf(px, py, pz, ry, rx = 0, rz = 0, s = 1) {
  const m = MSTACK[msp++]; compose(_TL, px, py, pz, ry, rx, rz, s, s, s);
  if (PARENT) M4.mul(m, PARENT, _TL); else m.set(_TL);
  PARENT = m;
}
function pushMat(mat) { const m = MSTACK[msp++]; if (PARENT) M4.mul(m, PARENT, mat); else m.set(mat); PARENT = m; }
function popXf() { msp--; PARENT = msp > 0 ? MSTACK[msp - 1] : null; }
// cylinder between two local points (limbs)
function limb(ax, ay, az, bx, by, bz, r, col, uv) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, L = hyp(dx, dy, dz) || 1e-4;
  const ry = Math.atan2(dx, dz), rx = Math.acos(clamp(dy / L, -1, 1));
  put('cyl', (ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, ry, rx, 0, r * 2, L, r * 2, col, uv);
}
// a sign: a plain board with the artwork only on its front face. ry: the front faces (sin ry, cos ry). w x h is the art area
function signBoard(x, y, z, ry, w, h, rect, board = C('#e8e4da'), d = 0.06, e = 0) {
  put('box', x, y, z, ry, 0, 0, w + 0.08, h + 0.08, d, board);
  put('box', x + Math.sin(ry) * (d / 2 + 0.008), y, z + Math.cos(ry) * (d / 2 + 0.008), ry, 0, 0, w, h, 0.012, [1, 1, 1, e], rect);
}

// ----- shaders -----
function sh(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s), src.split('\n').map((l, i) => (i + 1) + ': ' + l).join('\n')); throw new Error('shader'); } return s; }
function prog(vs, fs) {
  const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(p)); throw new Error('link'); }
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), nm = a.name.replace('[0]', ''); u[nm] = gl.getUniformLocation(p, a.name); }
  return { p, u };
}
// uMir = -1 draws the scene mirrored in the floor (y -> -y) while lighting it as the real thing
const VS_MAIN = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=7) in vec2 aUV;
layout(location=2) in vec4 m0; layout(location=3) in vec4 m1; layout(location=4) in vec4 m2; layout(location=5) in vec4 m3;
layout(location=6) in vec4 aC; layout(location=8) in vec4 aR;
uniform mat4 uVP; uniform mat4 uLVP; uniform float uMir;
out vec3 vW; out vec3 vN; out vec4 vC; out vec2 vUV; out vec4 vR; out vec4 vL;
void main(){ mat4 M=mat4(m0,m1,m2,m3); vec4 w=M*vec4(aP,1.);
 vW=w.xyz; vN=transpose(inverse(mat3(M)))*aN; if(aR.x>19.5&&aR.x<20.5&&aR.z<=0.) vN=normalize(vN)*0.35+vec3(0.,1.,0.)*0.65;
 vC=aC; vUV=aUV; vR=aR; vL=uLVP*w; gl_Position=uVP*vec4(w.x,w.y*uMir,w.z,1.); }`;
// aR: atlas rect when aR.z>0, otherwise aR.x is a procedural material id:
// 1 lane boards (aR.y = lane centre x, aR.w = 1 for the approach)  2 carpet  4 wall slats  5 bowling ball  6 pin  7 gutter  8 ceiling tiles  20 soft
const FS_MAIN = (mrt) => `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vW; in vec3 vN; in vec4 vC; in vec2 vUV; in vec4 vR; in vec4 vL;
uniform sampler2DShadow uSh; uniform sampler2D uAtlas; uniform vec3 uLD; uniform vec3 uCam; uniform int uShQ; uniform float uShTex;
uniform vec4 uPL[12]; uniform vec4 uPC[12]; uniform int uNPL; uniform float uAlpha;
uniform vec3 uKey; uniform vec3 uSkyA; uniform vec3 uGndA; uniform vec4 uFog; uniform float uTime;
uniform float uMir, uCosmic, uRefl, uLane; uniform vec4 uSl[8]; uniform int uNSl;
layout(location=0) out vec4 oC;
${mrt ? 'layout(location=1) out vec4 oN;' : ''}
float h1(float n){ return fract(sin(n)*43758.5453); }
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return vn(p)*.55+vn(p*2.13+7.1)*.3+vn(p*4.7+3.3)*.15; }
float shadowF(float nd){ if(uShQ==0) return 1.; vec3 p=vL.xyz/vL.w*.5+.5; if(p.x<0.||p.x>1.||p.y<0.||p.y>1.||p.z>1.) return 1.;
 float b=0.0010+0.0022*(1.-clamp(nd,0.,1.)); float t=1./uShTex; float s=0.;
 if(uShQ==1){ s=texture(uSh,vec3(p.xy,p.z-b)); }
 else if(uShQ==2){ for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++) s+=texture(uSh,vec3(p.xy+vec2(i,j)*t,p.z-b)); s/=9.; }
 else { for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++) s+=texture(uSh,vec3(p.xy+vec2(i,j)*t*.75,p.z-b)); s/=25.; }
 // fade the shadow out toward the edge of the shadow box so it never ends in a hard line
 vec2 ed=abs(p.xy-.5)*2.; float fd=smoothstep(0.82,1.,max(ed.x,ed.y)); return mix(s,1.,fd); }
void main(){
 if(uMir<0.&&vW.y<0.03) discard;
 vec3 base=vC.rgb; vec3 N=normalize(vN); bool ff=gl_FrontFacing; if(uMir<0.) ff=!ff; if(!ff) N=-N;
 vec3 camE=vec3(uCam.x,uCam.y*uMir,uCam.z); vec3 V=normalize(camE-vW); float dist=length(camE-vW);
 float glow=0., gloss=0., la=0., flat_=0.; vec3 glowC=vec3(1.);
 if(vR.z>0.){ vec4 tx=texture(uAtlas, vR.xy+vUV*vR.zw); if(tx.a<.4) discard; base*=tx.rgb; }
 else if(vR.x>0.5){ float m=vR.x;
  if(m<1.5){   // lane: maple boards running down the lane, arrows, foul line, oil slicks, and a floor polished enough to mirror
    float lx=vW.x-vR.y, s=-vW.z, u=lx/0.1538, bi=floor(u);
    float jl=3.4+2.6*h1(bi*7.31), jz=(s+h1(bi*3.7)*9.)/jl, bj=floor(jz);
    float fu=fwidth(u), fs=fwidth(s)+1e-4, fx=fwidth(lx)+1e-4;
    base*=mix(0.97,0.89+0.18*h1(bi*12.9898+bj*78.233),1.-smoothstep(0.3,1.0,fu));
    float g1=vn(vec2(lx*30.,s*0.8+bi*3.)); base*=mix(1.,0.95+0.09*g1,1.-smoothstep(0.03,0.2,fx*30.));
    float gx=abs(fract(u)-.5)*2.; base*=1.-0.20*smoothstep(0.86,0.98,gx)*(1.-smoothstep(0.12,0.5,fu));
    float gj=fract(jz); base*=1.-0.22*(1.-smoothstep(0.,0.015/jl+fwidth(jz),min(gj,1.-gj)))*(1.-smoothstep(0.004,0.03,fwidth(jz)));
    float mk=0.;
    if(vR.w<0.5){
      mk=1.-smoothstep(0.06,0.06+fs,abs(s));
      if(s>10.){ float sa=mod(s-11.,32.); float ai=clamp(floor(lx/0.75+0.5),-3.,3.); float ax=lx-ai*0.75; float ay=sa-(3.-abs(ai))*0.5;
        float d=0.15*(1.-ay/0.9)-abs(ax); mk=max(mk,smoothstep(0.,fx,d)*step(0.,ay)*step(ay,0.9)); }
    } else { float ai=clamp(floor(lx/0.75+0.5),-3.,3.); float ax=lx-ai*0.75;
      mk=1.-smoothstep(0.06,0.06+fx,min(length(vec2(ax,s+2.4)),length(vec2(ax,s+4.8)))); }
    vec3 mc=mix(vec3(0.20,0.11,0.07),vec3(0.25,1.,0.9),uCosmic);
    base=mix(base,mc,mk*0.9); glow+=mk*uCosmic*0.5; glowC=vec3(0.2,1.,0.9);
    float sl=0.;
    for(int i=0;i<8;i++){ if(i>=uNSl) break; vec4 q=uSl[i]; float d=max(max(q.x-vW.x,vW.x-q.y),max(q.z-s,s-q.w));
      float wob=0.22*(vn(vW.xz*1.7)-.5); sl=max(sl,1.-smoothstep(-0.14,0.02,d+wob)); }
    base=mix(base,base*vec3(0.42,0.60,0.95)+vec3(0.02,0.05,0.10),sl*0.78);
    base+=sl*0.07*(0.5+0.5*sin(vec3(0.,2.1,4.2)+vn(vW.xz*2.3)*7.+s*0.7));
    base=mix(base,vec3(0.80,0.93,1.),smoothstep(0.06,0.3,sl)*(1.-smoothstep(0.3,0.75,sl))*0.55);   // a pale rim, so the slick reads as a puddle
    if(N.y>0.9){ float fr=pow(1.-max(dot(N,V),0.),2.4); la=clamp((0.06+0.40*fr)*(1.+0.8*sl)*uRefl,0.,0.8); flat_=1.; }
  }
  else if(m<2.5){   // carpet: dark pile with loud confetti shapes, the kind every bowling alley bought in 1994
    vec2 p=abs(N.y)>0.5?vW.xz:vec2(vW.z+vW.x,vW.y); p/=0.9; vec2 ci=floor(p), l=fract(p)-.5; float fp=max(fwidth(p.x),fwidth(p.y));
    float r1=h2(ci), r2=h2(ci+17.3), r3=h2(ci+41.7); float an=r2*6.2832; l=mat2(cos(an),sin(an),-sin(an),cos(an))*l; l+=(vec2(r3,r1)-.5)*0.15;
    float sh=0., w=0.035+fp*0.5;
    if(r1<0.3) sh=1.-smoothstep(w,w+fp,abs(length(l)-0.2));
    else if(r1<0.55) sh=(1.-smoothstep(w,w+fp,abs(l.y-0.09*sin(l.x*18.))))*step(abs(l.x),0.3);
    else if(r1<0.75){ float tri=max(abs(l.x)*0.866+l.y*0.5,-l.y)-0.14; sh=1.-smoothstep(w*0.8,w*0.8+fp,abs(tri)); }
    else if(r1<0.9) sh=1.-smoothstep(0.07,0.07+fp,length(l));
    sh*=1.-smoothstep(0.25,0.6,fp);
    vec3 pc=r3<0.25?vec3(1.,0.25,0.6):r3<0.5?vec3(0.15,0.9,0.85):r3<0.75?vec3(1.,0.85,0.2):vec3(0.6,0.4,1.);
    base*=0.9+0.2*vn(p*9.); base=mix(base,pc,sh); glow+=sh*uCosmic*0.55; glowC=pc; }
  else if(m<4.5){   // wall: vertical slats
    float sv=(abs(N.x)>0.5?vW.z:vW.x)/0.45; float fq=fwidth(sv);
    base*=mix(0.95,0.90+0.12*h1(floor(sv)),1.-smoothstep(0.3,1.,fq)); base*=1.-0.25*smoothstep(0.9,0.99,fract(sv))*(1.-smoothstep(0.15,0.5,fq)); }
  else if(m<5.5){   // bowling ball: marbled swirl and three finger holes, all in the ball's own space so they roll with it
    float ph=(1.-vUV.y)*3.14159, th=vUV.x*6.28318; vec3 q=vec3(sin(ph)*sin(th),cos(ph),sin(ph)*cos(th));
    float sw=fbm(q.xy*2.6+q.z*1.9+vR.y*7.)+0.25*sin(q.y*5.+q.x*3.+vR.y);
    base=mix(base*0.42,base*1.22+0.05,smoothstep(0.38,0.62,sw));
    float hl=max(smoothstep(0.9860,0.9885,dot(q,vec3(0.,0.883,-0.469))),max(smoothstep(0.9905,0.993,dot(q,normalize(vec3(0.2,0.93,0.31)))),smoothstep(0.9905,0.993,dot(q,normalize(vec3(-0.2,0.93,0.31))))));
    base=mix(base,vec3(0.02,0.02,0.03),hl); gloss=1.-hl; }
  else if(m<6.5){   // pin: white enamel, two red neck stripes, a scuffed base
    float v=vUV.y; float st=smoothstep(0.640,0.647,v)*(1.-smoothstep(0.683,0.690,v))+smoothstep(0.712,0.719,v)*(1.-smoothstep(0.755,0.762,v));
    base=mix(base,vec3(0.88,0.10,0.13),st); base*=1.-0.25*(1.-smoothstep(0.02,0.045,v)); gloss=0.8; glow+=st*uCosmic*0.35; glowC=vec3(1.,0.2,0.3); }
  else if(m<7.5){ float sv=-vW.z/0.5; base*=1.-0.14*smoothstep(0.9,0.98,fract(sv))*(1.-smoothstep(0.15,0.5,fwidth(sv))); }   // gutter ribs
  else if(m<8.5){ vec2 t=vW.xz/1.2; float ft=max(fwidth(t.x),fwidth(t.y)); vec2 f=abs(fract(t)-.5)*2.; base*=1.-0.3*smoothstep(0.93,0.985,max(f.x,f.y))*(1.-smoothstep(0.12,0.5,ft)); }   // ceiling tiles
 }
 base=pow(max(base,0.),vec3(2.2));
 float nd=dot(N,uLD);
 float band=smoothstep(-0.05,0.05,nd)*0.6+smoothstep(0.42,0.52,nd)*0.4;
 band*=shadowF(nd);
 vec3 hemi=mix(uGndA,uSkyA,N.y*.5+.5);
 vec3 col=base*(hemi+uKey*band);
 for(int i=0;i<12;i++){ if(i>=uNPL) break; vec3 L=uPL[i].xyz-vW; float d=length(L); float a=clamp(1.-d/uPL[i].w,0.,1.); a*=a;
   float df=smoothstep(-0.1,0.25,dot(N,L/d)); col+=base*uPC[i].rgb*a*(0.25+0.75*df); }
 float r=1.-max(dot(N,V),0.); col+=hemi*base*smoothstep(0.62,0.72,r)*0.40*(1.-flat_);   // rim light is for round things, not for floors seen edge-on
 if(gloss>0.){ float sp=smoothstep(0.955,0.972,dot(N,normalize(uLD+V))); float sp2=smoothstep(0.90,0.93,dot(N,normalize(vec3(-uLD.x,uLD.y,-uLD.z)+V)))*0.35;
   col+=(uKey*0.7+hemi*0.6)*(sp+sp2)*gloss; }
 float e=vC.a; col=col*(1.-min(e,1.))+base*e*1.4;
 col+=pow(glowC,vec3(2.2))*glow;
 float f=1.-exp(-dist*uFog.w); col=mix(col,uFog.rgb,f*(1.-min(e,1.)*.5));
 col=(col*(2.51*col+0.03))/(col*(2.43*col+0.59)+0.14);
 col=pow(clamp(col,0.,1.),vec3(1./2.2));
 // la is the mirror strength of a polished floor. In the lane pass (blend ONE, SRC_ALPHA) the reflection is added on top of slightly dimmed wood.
 if(uLane>0.5){ oC=vec4(col*(1.-0.62*la),la); ${mrt ? 'oN=vec4(N*.5+.5,0.);' : ''} }
 else { oC=vec4(col,uAlpha<1.?uAlpha*(0.55+0.45*r):1.); ${mrt ? 'oN=vec4(N*.5+.5,1.);' : ''} }
}`;
const VS_SH = `#version 300 es
layout(location=0) in vec3 aP; layout(location=2) in vec4 m0; layout(location=3) in vec4 m1; layout(location=4) in vec4 m2; layout(location=5) in vec4 m3;
uniform mat4 uLVP; void main(){ gl_Position=uLVP*mat4(m0,m1,m2,m3)*vec4(aP,1.); }`;
const FS_SH = `#version 300 es
precision mediump float; out vec4 o; void main(){ o=vec4(1.); }`;
const VS_FULL = `#version 300 es
const vec2 P[3]=vec2[3](vec2(-1,-1),vec2(3,-1),vec2(-1,3)); out vec2 vUV;
void main(){ vec2 p=P[gl_VertexID]; vUV=p*.5+.5; gl_Position=vec4(p,0.99999,1.); }`;
const FS_POST = `#version 300 es
precision highp float; in vec2 vUV; uniform sampler2D uC; uniform mediump sampler2D uN; uniform highp sampler2D uD; uniform vec2 uPx; uniform float uNear,uFar,uInk,uInkFar;
uniform float uAO,uProj,uBloom; uniform vec4 uFlash; uniform vec2 uGrade;
out vec4 o;
float lin(float d){ float z=d*2.-1.; return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear)); }
void main(){ vec3 c=texture(uC,vUV).rgb; float d0=lin(texture(uD,vUV).r); vec3 n0=texture(uN,vUV).rgb*2.-1.;
 float nd=0., dn[4]; vec2 off[4]=vec2[4](vec2(1,0),vec2(-1,0),vec2(0,1),vec2(0,-1));
 for(int i=0;i<4;i++){ vec2 uv=vUV+off[i]*uPx*uInk; dn[i]=lin(texture(uD,uv).r); vec3 ni=texture(uN,uv).rgb*2.-1.; nd+=1.-clamp(dot(ni,n0),0.,1.); }
 // second difference of depth: zero on any flat surface however steeply it is viewed, positive just behind a silhouette
 float dd=max(2.*d0-dn[0]-dn[1],0.)+max(2.*d0-dn[2]-dn[3],0.);
 float e=smoothstep(0.035,0.09,dd/d0)+smoothstep(0.5,0.95,nd)*0.8;
 e=clamp(e,0.,1.)*(1.-smoothstep(uInkFar*.55,uInkFar,d0));
 c=mix(c,c*0.3+vec3(0.05,0.025,0.04),e*0.72);
 // ambient occlusion: opposite tap pairs; the pair mean is only nearer than the centre inside a crease, so flat ground never darkens
 if(uAO>0.&&d0<uInkFar*1.3){ float px=clamp(0.4*uProj/d0,2.,26.); float occ=0.;
  float an0=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*3.14159; mat2 rot=mat2(cos(an0),sin(an0),-sin(an0),cos(an0));
  const vec2 D[6]=vec2[6](vec2(1,0),vec2(.866,.5),vec2(.5,.866),vec2(0,1),vec2(-.5,.866),vec2(-.866,.5));
  for(int i=0;i<6;i++){ float rs=(i%2==0)?1.:0.55; vec2 of=rot*D[i]*px*rs*uPx; float a=lin(texture(uD,vUV+of).r), b=lin(texture(uD,vUV-of).r);
   float cv=d0-0.5*(a+b); float rg=abs(a-b); occ+=smoothstep(0.03,0.2,cv)*(1.-smoothstep(0.35,0.9,cv))*(1.-smoothstep(0.4,1.2,rg)); }
  c*=1.-clamp(occ/6.*uAO*1.3,0.,0.5)*(1.-e); }
 // bloom: only the very bright (ceiling lights, neon, sparks) spill
 if(uBloom>0.){ vec3 bl=vec3(0.); float r1=5.*uInk, r2=12.*uInk;
  for(int i=0;i<8;i++){ float an=float(i)*0.7854; vec2 dr=vec2(cos(an),sin(an)); bl+=max(texture(uC,vUV+dr*r1*uPx).rgb-0.80,0.)+max(texture(uC,vUV+dr*r2*uPx).rgb-0.80,0.)*0.8; }
  c+=bl/14.*uBloom*1.4; }
 float L=dot(c,vec3(.299,.587,.114)); c=mix(vec3(L),c,uGrade.x); c=mix(c,c*c*(3.-2.*c),uGrade.y);
 c+=vec3(-.006,0.,.014)*(1.-L)*(1.-L)+vec3(.014,.007,-.004)*L*L;
 vec2 v=vUV-.5; float vg=dot(v,v); c*=1.-vg*0.45;
 c=mix(c,uFlash.rgb,clamp(uFlash.a*(0.10+smoothstep(0.08,0.30,vg)*0.9),0.,0.9));
 o=vec4(clamp(c,0.,1.),1.); }`;

const P_MAIN_MRT = prog(VS_MAIN, FS_MAIN(true)), P_MAIN = prog(VS_MAIN, FS_MAIN(false));
const P_SH = prog(VS_SH, FS_SH), P_POST = prog(VS_FULL, FS_POST);
const EMPTY_VAO = gl.createVertexArray();

// ----- atlas (signs, panels) -----
const ATLAS = { cv: document.createElement('canvas'), tex: gl.createTexture(), rects: {} };
ATLAS.cv.width = 2048; ATLAS.cv.height = 2048;
const actx = ATLAS.cv.getContext('2d');
let atX = 0, atY = 0, atRow = 0;
function atlasRect(name, w, h, draw) {
  if (atX + w > 2048) { atX = 0; atY += atRow + 2; atRow = 0; }
  actx.save(); actx.translate(atX, atY); actx.beginPath(); actx.rect(0, 0, w, h); actx.clip(); draw(actx, w, h); actx.restore();
  // uv with flipY: canvas row 0 -> v=1
  ATLAS.rects[name] = [(atX + .5) / 2048, 1 - (atY + h - .5) / 2048, (w - 1) / 2048, (h - 1) / 2048];
  atX += w + 2; atRow = Math.max(atRow, h);
  return ATLAS.rects[name];
}
function atlasUpload() {
  gl.bindTexture(gl.TEXTURE_2D, ATLAS.tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ATLAS.cv); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
}

// ----- render targets -----
const RT = { w: 0, h: 0, q: -1, shadowSize: -1 };
function makeTex(w, h, ifmt, fmt, type, filter) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t;
}
function freeRT() {
  for (const k of ['msFbo', 'rsFbo', 'rsFboN']) if (RT[k]) gl.deleteFramebuffer(RT[k]);
  for (const k of ['msC', 'msN', 'msD']) if (RT[k]) gl.deleteRenderbuffer(RT[k]);
  for (const k of ['tC', 'tN', 'tD']) if (RT[k]) gl.deleteTexture(RT[k]);
  RT.msFbo = null;
}
function setupShadow(size) {
  if (RT.shadowSize === size) return;
  if (RT.shTex) { gl.deleteTexture(RT.shTex); gl.deleteFramebuffer(RT.shFbo); }
  RT.shadowSize = size;
  if (!size) { RT.shTex = makeTex(1, 1, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST); }
  else RT.shTex = makeTex(size, size, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.LINEAR);
  gl.bindTexture(gl.TEXTURE_2D, RT.shTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  RT.shFbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, RT.shFbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, RT.shTex, 0);
  gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
function setupRT(w, h, q) {
  const Q = QUALITY[q];
  setupShadow(Q.shadow);
  if (RT.w === w && RT.h === h && RT.q === q) return;
  freeRT(); RT.w = w; RT.h = h; RT.q = q;
  if (!Q.post) return;
  const samples = Math.min(Q.msaa, gl.getParameter(gl.MAX_SAMPLES));
  RT.msFbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, RT.msFbo);
  const rb = (fmt, att) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, fmt, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, att, gl.RENDERBUFFER, r); return r; };
  RT.msC = rb(gl.RGBA8, gl.COLOR_ATTACHMENT0); RT.msN = rb(gl.RGBA8, gl.COLOR_ATTACHMENT1); RT.msD = rb(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT);
  gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
  RT.tC = makeTex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.NEAREST); RT.tN = makeTex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.NEAREST);
  RT.tD = makeTex(w, h, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST);
  RT.rsFbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, RT.rsFbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, RT.tC, 0);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, RT.tD, 0);
  RT.rsFboN = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, RT.rsFboN);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, RT.tN, 0);
  const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (st !== gl.FRAMEBUFFER_COMPLETE) console.warn('fbo', st);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}

// ----- camera + lights state -----
const CAM = { pos: [0, 5, 10], tgt: [0, 0, 0], fov: 58 * Math.PI / 180, near: 0.12, far: 420, V: new Float32Array(16), P: new Float32Array(16), VP: new Float32Array(16), IVP: new Float32Array(16) };
const LIGHT = { dir: [0.25, 0.92, -0.28], LVP: new Float32Array(16), key: [1, 1, 1], sky: [0.5, 0.5, 0.5], gnd: [0.3, 0.3, 0.3], fog: [0.1, 0.1, 0.1, 0.004], bg: [0.02, 0.02, 0.03], center: [0, 0, 0], ext: 13, inkFar: 46, grade: [1.1, 0.18], bloom: 1, cosmic: 0, slicks: new Float32Array(32), nSlick: 0 };
const CLOCK = { t: 0 };
// screen and camera effects driven by the game: shake (metres), fov kick (degrees), flash (rgb + strength, fades over flashDur)
const FXS = { shake: 0, kick: 0, flash: [0, 0, 0, 0], flashDur: 0.5 };
function camShake(a) { FXS.shake = Math.min(0.6, Math.max(FXS.shake, a)); }
function camKick(d) { FXS.kick = Math.max(FXS.kick, d); }
function screenFlash(r, g, b, a, dur = 0.5) { FXS.flash = [r, g, b, a]; FXS.flashDur = dur; }
function setLightDir(x, y, z) { const l = hyp(x, y, z); LIGHT.dir = [x / l, y / l, z / l]; }
setLightDir(0.25, 0.92, -0.28);
const PL = new Float32Array(48), PC = new Float32Array(48); let NPL = 0;
function addPL(x, y, z, r, cr, cg, cb) { if (NPL >= 12) return; PL.set([x, y, z, r], NPL * 4); PC.set([cr, cg, cb, 0], NPL * 4); NPL++; }
const RSTAT = { scale: 1, draws: 0, inst: 0, fps: 60 };
const _lv = new Float32Array(16), _lp = new Float32Array(16);

function drawSet(set) { for (const p of PRIMS) { if (NOINK.has(p)) continue; const b = set[p]; if (b.n) { b.draw(); RSTAT.draws++; RSTAT.inst += b.n; } } }
function drawNoInk(mrt) {
  gl.depthMask(false); if (mrt) gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]);
  for (const set of [SET.dynN, SET.dyn]) for (const p of NOINK) { const b = set[p]; if (b && b.n) { b.draw(); RSTAT.draws++; RSTAT.inst += b.n; } }
  gl.depthMask(true); if (mrt) gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
}
function bindMain(P) {
  gl.useProgram(P.p); const u = P.u;
  gl.uniformMatrix4fv(u.uVP, false, CAM.VP); gl.uniformMatrix4fv(u.uLVP, false, LIGHT.LVP);
  gl.uniform3fv(u.uLD, LIGHT.dir); gl.uniform3fv(u.uCam, CAM.pos); gl.uniform1i(u.uShQ, QUALITY[RT.q].shadow ? QUALITY[RT.q].shq : 0);
  gl.uniform1f(u.uShTex, RT.shadowSize || 1); gl.uniform4fv(u.uPL, PL); gl.uniform4fv(u.uPC, PC); gl.uniform1i(u.uNPL, NPL);
  gl.uniform3fv(u.uKey, LIGHT.key); gl.uniform3fv(u.uSkyA, LIGHT.sky); gl.uniform3fv(u.uGndA, LIGHT.gnd); gl.uniform4fv(u.uFog, LIGHT.fog);
  gl.uniform1f(u.uAlpha, 1); gl.uniform1f(u.uTime, CLOCK.t); gl.uniform1f(u.uMir, 1); gl.uniform1f(u.uCosmic, LIGHT.cosmic); gl.uniform1f(u.uLane, 0);
  gl.uniform1f(u.uRefl, QUALITY[RT.q].refl ? 1 : 0); gl.uniform4fv(u.uSl, LIGHT.slicks); gl.uniform1i(u.uNSl, LIGHT.nSlick);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, RT.shTex); gl.uniform1i(u.uSh, 0);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, ATLAS.tex); gl.uniform1i(u.uAtlas, 1);
}
function renderFrame(q) {
  const Q = QUALITY[q];
  const cssW = canvas.clientWidth || innerWidth, cssH = canvas.clientHeight || innerHeight;
  let dpr = Math.min(devicePixelRatio || 1, Q.dpr) * Q.scale;
  if (Q.budget && cssW * cssH * dpr * dpr > Q.budget) dpr = Math.sqrt(Q.budget / (cssW * cssH));
  RSTAT.scale = dpr;
  const w = Math.max(2, Math.round(cssW * dpr)), h = Math.max(2, Math.round(cssH * dpr));
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  setupRT(w, h, q);
  RSTAT.draws = 0; RSTAT.inst = 0;
  const asp = w / h; let fov = CAM.fov; if (asp < 1.1) fov = 2 * Math.atan(Math.tan(CAM.fov / 2) * Math.min(1.7, 1.1 / asp));
  M4.persp(CAM.P, fov, asp, CAM.near, CAM.far); M4.lookAt(CAM.V, CAM.pos, CAM.tgt, [0, 1, 0]); M4.mul(CAM.VP, CAM.P, CAM.V); M4.invert(CAM.IVP, CAM.VP);
  for (const p of PRIMS) {
    SET.dyn[p].upload(gl.DYNAMIC_DRAW); SET.dynN[p].upload(gl.DYNAMIC_DRAW); SET.glass[p].upload(gl.DYNAMIC_DRAW);
    for (const k of ['stat', 'room', 'lane']) if (SET[k][p].uploaded !== SET[k][p].n) SET[k][p].upload(gl.STATIC_DRAW);
  }
  gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND);
  if (Q.shadow) {
    const ext = LIGHT.ext, L = LIGHT.dir, texel = ext * 2 / Q.shadow, Cc = LIGHT.center, D = 30;
    M4.lookAt(_lv, [Cc[0] + L[0] * D, Cc[1] + L[1] * D, Cc[2] + L[2] * D], Cc, [0, 0, -1]);
    _lv[12] = Math.round(_lv[12] / texel) * texel; _lv[13] = Math.round(_lv[13] / texel) * texel;
    M4.ortho(_lp, -ext, ext, -ext, ext, 1, 70); M4.mul(LIGHT.LVP, _lp, _lv);
    gl.bindFramebuffer(gl.FRAMEBUFFER, RT.shFbo); gl.viewport(0, 0, Q.shadow, Q.shadow); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(P_SH.p); gl.uniformMatrix4fv(P_SH.u.uLVP, false, LIGHT.LVP);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
    for (const p of PRIMS) { if (p === 'quad' || NOINK.has(p)) continue; SET.stat[p].draw(); SET.dyn[p].draw(); }
    gl.disable(gl.POLYGON_OFFSET_FILL);
  }
  const mrt = Q.post;
  gl.bindFramebuffer(gl.FRAMEBUFFER, mrt ? RT.msFbo : null); gl.viewport(0, 0, w, h);
  const bg = LIGHT.bg; gl.clearColor(bg[0], bg[1], bg[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  const PM = mrt ? P_MAIN_MRT : P_MAIN; bindMain(PM);
  if (Q.refl) {   // the world upside down under the floor; the lanes are then blended over it
    gl.uniform1f(PM.u.uMir, -1); drawSet(SET.room); drawSet(SET.stat); drawSet(SET.dynN); drawSet(SET.dyn);
    gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniform1f(PM.u.uMir, 1);
  }
  drawSet(SET.room); drawSet(SET.stat); drawSet(SET.dynN); drawSet(SET.dyn);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.SRC_ALPHA); gl.uniform1f(PM.u.uLane, 1); drawSet(SET.lane); gl.uniform1f(PM.u.uLane, 0); gl.disable(gl.BLEND);
  drawNoInk(mrt);
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
  if (mrt) gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]);
  gl.uniform1f(PM.u.uAlpha, 0.34); drawSet(SET.glass);
  if (mrt) gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
  gl.depthMask(true); gl.disable(gl.BLEND);
  if (mrt) {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, RT.msFbo);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, RT.rsFbo); gl.readBuffer(gl.COLOR_ATTACHMENT0);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, RT.rsFboN); gl.readBuffer(gl.COLOR_ATTACHMENT1);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST);
    gl.useProgram(P_POST.p); const u = P_POST.u;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, RT.tC); gl.uniform1i(u.uC, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, RT.tN); gl.uniform1i(u.uN, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, RT.tD); gl.uniform1i(u.uD, 2);
    gl.uniform2f(u.uPx, 1 / w, 1 / h); gl.uniform1f(u.uNear, CAM.near); gl.uniform1f(u.uFar, CAM.far); gl.uniform1f(u.uInk, Math.max(1, h / 900)); gl.uniform1f(u.uInkFar, LIGHT.inkFar || 46);
    gl.uniform1f(u.uAO, Q.ao ? 0.5 : 0); gl.uniform1f(u.uProj, 0.5 * h * CAM.P[5]); gl.uniform1f(u.uBloom, Q.bloom ? LIGHT.bloom : 0); gl.uniform4fv(u.uFlash, FXS.flash); gl.uniform2fv(u.uGrade, LIGHT.grade);
    gl.bindVertexArray(EMPTY_VAO); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST);
  }
  gl.bindVertexArray(null);
}
function project(x, y, z, out) {
  const m = CAM.VP, cx = m[0] * x + m[4] * y + m[8] * z + m[12], cy = m[1] * x + m[5] * y + m[9] * z + m[13], cw = m[3] * x + m[7] * y + m[11] * z + m[15];
  if (cw < 0.05) return false;
  out[0] = (cx / cw * .5 + .5) * (canvas.clientWidth || innerWidth); out[1] = (1 - (cy / cw * .5 + .5)) * (canvas.clientHeight || innerHeight); out[2] = cw; return true;
}
