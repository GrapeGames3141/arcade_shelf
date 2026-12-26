// The renderer. Everything on the page is a flat cutout (a "quad") standing in real 3D, plus folded-paper worm bodies ("pleats").
// World: x right, y up, z toward the reader. Page x -4..4, z 0 (spine) to -9. Art units / 200 = world units.
const GX = (() => {
  'use strict';
  let gl, cvs, W = 1, H = 1, px = 1, q = null; const U = {}, TIERS = { low: { sm: 1024, taps: 4, shells: 1, art: .8, cap: 1.25 }, medium: { sm: 1536, taps: 6, shells: 3, art: 1.12, cap: 2 }, high: { sm: 2048, taps: 10, shells: 4, art: 1.35, cap: 2 }, max: { sm: 3072, taps: 16, shells: 6, art: 1.8, cap: 3 } };
  const F28 = 28, MAXQ = 2600, MAXP = 700, solid = new Float32Array(MAXQ * F28), glass = new Float32Array(900 * F28), hid = new Float32Array(120 * F28), crawl = new Float32Array(1100 * F28), pleat = new Float32Array(MAXP * F28), scen = new Float32Array(400 * F28), dolls = new Float32Array(1400 * F28); let nD = 0, nS = 0, nG = 0, nP = 0, nC = 0, nX = 0, nW = 0, lane = 0;
  const cam = { vp: new Float32Array(16), eye: [0, 0, 0], K: 1, ox: 0, oy: 0, right: [1, 0, 0], up: [0, 1, 0], fwd: [0, 0, -1] }, light = { m: new Float32Array(16), dir: [-.5, .75, .43], key: [1.15, 1.08, .95], sky: [.5, .56, .66], floor: [.3, .26, .24], lamps: [] };

  const HEAD = `#version 300 es
precision highp float; precision highp sampler2DShadow;`;
  const LIT = `uniform sampler2DShadow shm; uniform mat4 LM; uniform vec3 L, key, sky, flr; uniform vec4 lamp[6]; uniform vec3 lampc[6]; uniform float dim, time;
float shadeAt(vec3 p, float b){ vec3 u=(LM*vec4(p,1.)).xyz*.5+.5; if(u.x<.004||u.y<.004||u.x>.996||u.y>.996||u.z>1.) return 1.; u.z-=b; float r=0.; const float R=SOFT/TEX;
  TAPS
  return r/float(NT); }
vec3 lit(vec3 p, vec3 n, float b){ float s=shadeAt(p+n*.012,b), d=dot(n,L); float room=1.-.5*smoothstep(4.6,12.,length(p.xz-vec2(0.,-3.6)));
  vec3 c=mix(flr,sky,.5+.5*n.y)*room+key*room*s*(max(d,0.)*.86+.14*smoothstep(-.3,.4,d)+max(-d,0.)*.28);
  for(int i=0;i<6;i++){ vec3 v=lamp[i].xyz-p; float k=dot(v,v); c+=lampc[i]*(.4+.6*max(dot(n,v)/sqrt(k+.01),0.))/(1.+k*lamp[i].w); } return c*dim; }
vec3 lin(vec3 c){ return c*c*(c*.305306+.682171)+c*.012523; }
vec3 dev(vec3 c){ c=max(c,0.); c=mix(c,1.-exp(-c*1.2)*.62-.055,smoothstep(.55,1.4,c)); return pow(c,vec3(1./2.2)); }`;
  const QV = `layout(location=0) in vec2 k; layout(location=1) in vec3 A; layout(location=2) in vec3 B; layout(location=3) in vec3 N; layout(location=4) in vec3 O; layout(location=5) in vec4 uvr; layout(location=6) in vec4 box; layout(location=7) in vec4 tint; layout(location=8) in vec4 fx; uniform mat4 VP; uniform float sh, time;
out vec2 uv; out vec3 wp; flat out vec3 n; flat out vec4 tn; flat out vec4 f; out vec2 lp;
void main(){ vec2 p=mix(box.xy,box.zw,k); lp=p; wp=O+A*p.x+B*p.y-N*sh; int m=int(fx.z+.5); if((m&16)!=0) wp.x+=sin(wp.y*5.+time*2.6+O.x*3.)*.035; uv=mix(uvr.xy,uvr.zw,vec2(k.x,1.-k.y)); n=N; tn=tint; f=fx; gl_Position=VP*vec4(wp,1.); }`;
  const QF = `uniform sampler2D at; uniform float sh, texw; in vec2 uv; in vec3 wp; flat in vec3 n; flat in vec4 tn; flat in vec4 f; in vec2 lp; out vec4 o;
void main(){ vec4 t=texture(at,uv); float a=t.a; if(a<.03) discard; vec3 c=t.rgb/a; float ring=1.-smoothstep(.85,.93,a), cov=clamp((a-.42)/max(fwidth(a),.002)+.5,0.,1.); int m=int(f.z+.5);
  c=lin(c); vec3 paper=vec3(.86,.77,.62);
  if(sh>0.){ o=vec4(dev(paper*mix(vec3(1.),tn.rgb,.0)*lit(wp,vec3(0.,.83,.55),.004)*1.12),cov*f.x); if((m&8)!=0||cov*f.x<.05) discard; return; }
  c*=mix(tn.rgb,vec3(1.),ring); float lum=dot(c,vec3(.3,.55,.15));
  if((m&1)!=0){ float g=.5+.5*sin(wp.x*7.+wp.y*10.-time*2.2+lum*3.); vec3 au=mix(vec3(.2,.055,.0),vec3(.98,.5,.045),smoothstep(0.,.85,lum+.04)); au*=.72+.5*g; au+=pow(g,14.)*vec3(1.1,.85,.42); c=mix(c,au,.94-ring*.35); }
  if((m&2)!=0){ float k=.5+.3*smoothstep(1.3,0.,wp.y); c=mix(c,vec3(.34,.62,.9)*(.45+lum*1.1),k*(1.-ring*.4)); }
  if((m&4)!=0) c+=vec3(1.,.28,.03)*smoothstep(.75,0.,wp.y)*(.22+.08*sin(time*11.+wp.x*8.));
  if((m&32)!=0) c=mix(c,vec3(.95,.1,.05)*(.35+lum),.38*(1.-ring));
  if((m&8)!=0){ float d=step(.5,fract((uv.x+uv.y)*texw/21.)); cov*=mix(.24,1.,step(.5,ring)); c=mix(c,mix(vec3(.03,.03,.09),vec3(1.),d),step(.5,ring)); }
  if((m&16)!=0){ c=mix(c,vec3(.45,.7,.95)*(.5+lum),(m&1)!=0?.22:.62); cov*=.74; }
  c*=lit(wp,n,.0035); c+=lin(t.rgb/a)*f.y; c=mix(c,vec3(1.),f.w); o=vec4(dev(c),cov*f.x); if(o.a<.02) discard; }`;
  const GF = `uniform sampler2D at; uniform float sh; in vec2 uv; in vec3 wp; flat in vec3 n; flat in vec4 tn; flat in vec4 f; in vec2 lp; out vec4 o;
void main(){ vec4 t=texture(at,uv); if(t.a<.004) discard; vec3 c=t.rgb*tn.rgb; if(f.z>.5) c*=mix(vec3(1.),lit(wp,n,.0035),.75); o=vec4(c*f.x,t.a*f.x*(1.-f.y)); }`;
  const DF = `uniform sampler2D at; in vec2 uv; in vec3 wp; flat in vec3 n; flat in vec4 tn; flat in vec4 f; in vec2 lp; void main(){ float a=texture(at,uv).a; int m=int(f.z+.5); if(a<.45||f.x<.5) discard; if((m&8)!=0&&a>.9) discard; if((m&16)!=0&&fract(dot(floor(gl_FragCoord.xy),vec2(.5,.25)))<.4) discard; }`;
  const PV = `layout(location=0) in vec3 k; layout(location=9) in vec3 kn; layout(location=1) in vec3 A; layout(location=2) in vec3 B; layout(location=3) in vec3 N; layout(location=4) in vec3 O; layout(location=7) in vec4 tint; layout(location=8) in vec4 fx; uniform mat4 VP;
out vec3 wp; out vec3 n; out vec3 q; flat out vec4 tn; flat out vec4 f; void main(){ q=k; tn=tint; f=fx; wp=O+A*k.x+B*k.y+N*k.z; n=normalize(A*kn.x/dot(A,A)+B*kn.y/dot(B,B)+N*kn.z/dot(N,N)); gl_Position=VP*vec4(wp,1.); }`;
  const PF = `uniform sampler2D at; in vec3 wp; in vec3 n; in vec3 q; flat in vec4 tn; flat in vec4 f; out vec4 o;
void main(){ int m=int(f.z+.5); float an=atan(q.y,q.x); vec3 pr=lin(texture(at,vec2(an*.42+tn.a,q.z*.16+tn.a*3.)).rgb); float str=smoothstep(.08,.14,abs(q.z)); vec3 c=mix(pr,tn.rgb*(.55+.45*pr),str*.94); c=mix(vec3(.93,.86,.74),c,smoothstep(.02,.055,abs(q.z)));
  if((m&2)!=0) c=mix(c,vec3(.4,.68,.95),.55); if((m&4)!=0) c+=vec3(1.,.32,.04)*(.32+.18*sin(time*13.+wp.x*9.)); if((m&16)!=0) c=mix(c,vec3(.5,.75,1.),.7);
  c*=lit(wp,normalize(n),.004); c=mix(c,vec3(1.),f.w); o=vec4(dev(c),(m&16)!=0?.6:1.); }`;
  const SV = `layout(location=0) in vec2 k; uniform mat4 VP; uniform vec4 pos; uniform vec3 du, dv; uniform vec4 bend; out vec2 uv; out vec3 wp; out vec3 n;
void main(){ uv=k; vec3 p=pos.xyz+du*k.x; n=normalize(cross(du,dv)); if(bend.x<0.) p+=dv*k.y; else { vec3 a=normalize(dv), up=vec3(0.,1.,0.); float len=length(dv), st=len/32.; vec3 e=a; for(int i=0;i<32;i++){ float s=(float(i)+.5)/32.; if(s>k.y) break; float t=clamp(bend.x*1.45-(1.-s)*.45,0.,1.); t=t*t*(3.-2.*t); float g=bend.y*t; e=a*cos(g)+up*sin(g); p+=e*st; } n=normalize(cross(du,e)); p+=n*.004; } wp=p; gl_Position=VP*vec4(p,1.); }`;
  const SF = `uniform sampler2D at, gr; uniform vec4 col, spec; uniform vec4 bend; in vec2 uv; in vec3 wp; in vec3 n; out vec4 o;
void main(){ vec3 g=texture(gr,wp.xz*vec2(.62,.62)+uv*.37).rgb; vec2 tc=bend.z>.5?vec2(uv.y,uv.x):vec2(uv.x,1.-uv.y); if(spec.x>1.5) tc=wp.xz*.11; vec4 t=texture(at,tc); vec3 c; float low=0.; vec3 nn=normalize(n); bool front=gl_FrontFacing;
  if(spec.x>1.5) c=lin(t.rgb)*lin(col.rgb)*2.2; else if(spec.x>.5&&(bend.x<0.||front)){ c=lin(t.rgb); low=1.-t.a; } else c=lin(col.rgb); c*=mix(vec3(1.),g,spec.y);
  if(!front) nn=-nn; vec3 p=wp; p.y-=low*.16; vec3 l=lit(p,nn,.0025); c*=l; float cr=spec.z>2.5?1.-uv.x:spec.z>1.5?uv.x:spec.z>.5?uv.y:1.; c*=1.-.42*exp(-cr*spec.w); o=vec4(dev(c),1.); }`;

  const build = (vs, fs, name) => { const mk = (t, s) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); return h; }, p = gl.createProgram(), a = mk(gl.VERTEX_SHADER, HEAD + '\n' + vs), b = mk(gl.FRAGMENT_SHADER, HEAD + '\n' + fs); gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p); return { p, a, b, name, u: {} }; };
  const ready = (o) => { if (!gl.getProgramParameter(o.p, gl.LINK_STATUS)) throw new Error('shader ' + o.name + ': ' + (gl.getShaderInfoLog(o.a) || '') + (gl.getShaderInfoLog(o.b) || '') + (gl.getProgramInfoLog(o.p) || '')); const n = gl.getProgramParameter(o.p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const k = gl.getActiveUniform(o.p, i).name; o.u[k.replace('[0]', '')] = gl.getUniformLocation(o.p, k); } };
  const init = (canvas, tier) => {
    cvs = canvas; q = TIERS[tier]; gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance', stencil: true }); if (!gl) return false;
    // soft shadow taps on a sunflower spiral
    let taps = ''; for (let i = 0; i < q.taps; i++) { const r = Math.sqrt((i + .5) / q.taps), a = i * 2.39996; taps += `r+=texture(shm,vec3(u.xy+vec2(${(Math.cos(a) * r).toFixed(4)},${(Math.sin(a) * r).toFixed(4)})*R,u.z));`; }
    const lt = LIT.replace('TAPS', taps).replace('SOFT/TEX', `${(q.sm / 1024 * 5.2).toFixed(2)}/${q.sm}.`).replace('NT', q.taps);
    U.quad = build(QV, lt + QF, 'quad'); U.glass = build(QV, lt + GF, 'glass'); U.depth = build(QV, DF, 'depth'); U.pleat = build(PV, lt + PF, 'pleat'); U.pdepth = build(PV, 'void main(){}', 'pdepth'); U.sheet = build(SV, lt + SF, 'sheet'); U.sdepth = build(SV, 'void main(){}', 'sdepth');
    for (const k of ['quad', 'glass', 'depth', 'pleat', 'pdepth', 'sheet', 'sdepth']) ready(U[k]);
    // shadow map
    U.sm = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, U.sm); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, q.sm, q.sm); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    U.sfb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, U.sfb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, U.sm, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    // geometry
    const buf = (d) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); return b; }, inst = (n) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, n * F28 * 4, gl.DYNAMIC_DRAW); return b; };
    const corner = buf(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]));
    const attrs = (b) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); const at = [[1, 3, 0], [2, 3, 3], [3, 3, 6], [4, 3, 9], [5, 4, 12], [6, 4, 16], [7, 4, 20], [8, 4, 24]]; for (const [l, n, o] of at) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, F28 * 4, o * 4); gl.vertexAttribDivisor(l, 1); } };
    const qvao = (n) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, corner); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); const b = inst(n); attrs(b); return { v, b }; }; U.vS = qvao(MAXQ); U.vG = qvao(900); U.vC = qvao(400); U.vX = qvao(120); U.vW = qvao(1100); U.vD = qvao(1400);
    // one pleat: a ring that swells to a sharp ridge, flat facets so it reads as folded paper
    const P = [], SD = 14, ring = [[-.5, .74], [0, 1], [.5, .74]]; for (let j = 0; j < 2; j++) for (let i = 0; i < SD; i++) { const a0 = i / SD * 6.28319, a1 = (i + 1) / SD * 6.28319, [z0, r0] = ring[j], [z1, r1] = ring[j + 1], v = [[Math.cos(a0) * r0, Math.sin(a0) * r0, z0], [Math.cos(a1) * r0, Math.sin(a1) * r0, z0], [Math.cos(a1) * r1, Math.sin(a1) * r1, z1], [Math.cos(a0) * r1, Math.sin(a0) * r1, z1]], am = (a0 + a1) / 2, nz = -(r1 - r0) / (z1 - z0), l = Math.hypot(1, nz), nn = [Math.cos(am) / l, Math.sin(am) / l, nz / l]; for (const k of [0, 1, 2, 0, 2, 3]) P.push(...v[k], ...nn); }
    U.nPl = P.length / 6; const pb = buf(new Float32Array(P)); U.vP = gl.createVertexArray(); gl.bindVertexArray(U.vP); gl.bindBuffer(gl.ARRAY_BUFFER, pb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(9); gl.vertexAttribPointer(9, 3, gl.FLOAT, false, 24, 12); U.bP = inst(MAXP); attrs(U.bP);
    const G = [], gy = 32; for (let j = 0; j < gy; j++) for (const [a, b] of [[0, j], [1, j], [1, j + 1], [0, j], [1, j + 1], [0, j + 1]]) G.push(a, b / gy); U.nSh = G.length / 2; U.vSh = gl.createVertexArray(); gl.bindVertexArray(U.vSh); const sb = buf(new Float32Array(G)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); void sb; gl.bindVertexArray(null);
    U.grain = tex(PAPER.grain(), { repeat: 1 }); return true;
  };
  const tex = (c, o = {}) => { const t = o.into || gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !o.straight); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c); const wr = o.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wr); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wr); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); if (o.lod) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, o.lod); gl.generateMipmap(gl.TEXTURE_2D); return t; };

  // ---- Atlas: draws a set of pieces, gives each a cream cut edge (alpha .8 marks the edge for the shader), packs them on one sheet
  const atlas = (list, art, width, tag = 0) => { // tag 1: puppets, which have a sheet of their own for each tale
    const S = art, items = [], pad = 5, need = (b) => [(b.box[2] - b.box[0]) * S, (b.box[3] - b.box[1]) * S]; PAPER.S = S;
    for (const [name, b] of list) { const e = b.raw ? 2 : 3.4 * (b.ring || 1) * S + 2, [w, h] = need(b); items.push({ name, b, e, w: Math.ceil(w + e * 2), h: Math.ceil(h + e * 2) }); }
    items.sort((a, b) => b.h - a.h); let X = pad, Y = pad, RH = 0; for (const it of items) { if (X + it.w + pad > width) { X = pad; Y += RH + pad; RH = 0; } it.x = X; it.y = Y; X += it.w + pad; RH = Math.max(RH, it.h); } const HH = Math.ceil((Y + RH + pad) / 4) * 4, sheet = PAPER.cv(width, HH), sx = sheet.getContext('2d'), map = {};
    for (const it of items) { const c = PAPER.cv(it.w, it.h), x = c.getContext('2d'); x.translate(it.e - it.b.box[0] * S, it.e - it.b.box[1] * S); x.scale(S, S); it.b.draw(x);
      if (!it.b.raw) { const o = PAPER.cv(it.w, it.h), y = o.getContext('2d'), r = 3.4 * (it.b.ring || 1) * S; for (let k = 0; k < 20; k++) y.drawImage(c, Math.cos(k * .31416) * r, Math.sin(k * .31416) * r); y.globalCompositeOperation = 'source-in'; y.fillStyle = 'rgba(255,245,225,.8)'; y.fillRect(0, 0, it.w, it.h); sx.drawImage(o, it.x, it.y); } sx.drawImage(c, it.x, it.y);
      const b = it.b, p = b.piv || [0, 0]; map[it.name] = { u: [it.x / width, it.y / HH, (it.x + it.w) / width, (it.y + it.h) / HH], box: [(b.box[0] - p[0] - it.e / S) / 200, -(b.box[3] - p[1] + it.e / S) / 200, (b.box[2] - p[0] + it.e / S) / 200, -(b.box[1] - p[1] - it.e / S) / 200], b, t: tag }; }
    return { tex: tex(sheet, { lod: 3 }), map, w: width, h: HH };
  };

  // ---- Frames: a flat plane in space. h is the hinge: 0 lies on the page, 90 stands straight up.
  const frame = (x, y, z, hinge = 72, s = 1, yaw = 0, flip = 1) => { const h = hinge * .0174533, w = yaw * .0174533, c = Math.cos(w), n = Math.sin(w), sh = Math.sin(h), ch = Math.cos(h); return [c * s * flip, 0, -n * s * flip, -n * ch * s, sh * s, -c * ch * s, n * sh, ch, c * sh, x, y, z]; };
  const sub = (f, X, Y, Z = 0, rot = 0, sx = 1, sy = sx) => { const r = -rot * .0174533, c = Math.cos(r), n = Math.sin(r); return [(f[0] * c + f[3] * n) * sx, (f[1] * c + f[4] * n) * sx, (f[2] * c + f[5] * n) * sx, (f[3] * c - f[0] * n) * sy, (f[4] * c - f[1] * n) * sy, (f[5] * c - f[2] * n) * sy, f[6], f[7], f[8], f[9] + f[0] * X + f[3] * Y + f[6] * Z, f[10] + f[1] * X + f[4] * Y + f[7] * Z, f[11] + f[2] * X + f[5] * Y + f[8] * Z]; };
  const WHITE = [1, 1, 1]; const wr = (a, i, f, s, t, al, em, md, fl) => { const o = i * F28; for (let k = 0; k < 12; k++) a[o + k] = f[k]; a[o + 12] = s.u[0]; a[o + 13] = s.u[1]; a[o + 14] = s.u[2]; a[o + 15] = s.u[3]; a[o + 16] = s.box[0]; a[o + 17] = s.box[1]; a[o + 18] = s.box[2]; a[o + 19] = s.box[3]; a[o + 20] = t[0]; a[o + 21] = t[1]; a[o + 22] = t[2]; a[o + 23] = 1; a[o + 24] = al; a[o + 25] = em; a[o + 26] = md; a[o + 27] = fl; };
  const quad = (f, s, tint = WHITE, mode = 0, emit = 0, flash = 0, al = 1) => { if (!s) return; if (s.t) { if (nD < 1400) wr(dolls, nD++, f, s, tint, al, emit, mode, flash); } else if (lane) { if (nW < 1100) wr(crawl, nW++, f, s, tint, al, emit, mode, flash); } else if (nS < MAXQ) wr(solid, nS++, f, s, tint, al, emit, mode, flash); }; // lane 1 is for worms, drawn after everything they can hide behind
  const scene = (f, s, tint = WHITE, mode = 0, emit = 0, al = 1) => { if (nC < 400 && s) wr(scen, nC++, f, s, tint, al, emit, mode, 0); };
  const veil = (f, s, tint = WHITE, al = 1, add = 0, isLit = 0) => { if (nG < 900 && s && al > .004) wr(glass, nG++, f, s, tint, al, add, isLit, 0); }; // see-through: add 1 = light, 0 = paint
  const behind = (f, s, al = .4) => { if (nX < 120 && s) wr(hid, nX++, f, s, [1, 1, 1], al, 0, 0, 0); }; // drawn only where something stands in front of it
  const fold = (ax, bx, nx, o, tint, id, mode = 0, flash = 0) => { if (nP >= MAXP) return; const k = nP++ * F28; pleat.set(ax, k); pleat.set(bx, k + 3); pleat.set(nx, k + 6); pleat.set(o, k + 9); pleat[k + 20] = tint[0]; pleat[k + 21] = tint[1]; pleat[k + 22] = tint[2]; pleat[k + 23] = id; pleat[k + 24] = 1; pleat[k + 26] = mode; pleat[k + 27] = flash; };
  const clear = () => { nD = nS = nG = nP = nC = nX = nW = lane = 0; };

  // ---- Camera: looks at the book from the front; the view is shifted, not turned, so the map lands in its part of the screen
  const mul = (a, b, o) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) o[j * 4 + i] = a[i] * b[j * 4] + a[i + 4] * b[j * 4 + 1] + a[i + 8] * b[j * 4 + 2] + a[i + 12] * b[j * 4 + 3]; return o; };
  const aim = (pitch, sway, K, ox, oy, cx = 0) => { const t = pitch * .0174533, D = 24, w = sway, T = [cx, .25, -4.2], f = [-Math.sin(w) * Math.cos(t), -Math.sin(t), -Math.cos(w) * Math.cos(t)], e = [T[0] - f[0] * D, T[1] - f[1] * D, T[2] - f[2] * D], r = [Math.cos(w), 0, -Math.sin(w)], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]; cam.eye = e; cam.right = r; cam.up = u; cam.fwd = f; cam.K = K; cam.ox = ox; cam.oy = oy;
    const V = [r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -(r[0] * e[0] + r[1] * e[1] + r[2] * e[2]), -(u[0] * e[0] + u[1] * e[1] + u[2] * e[2]), f[0] * e[0] + f[1] * e[1] + f[2] * e[2], 1], n = 8, far = 60, ax = 2 * ox / W - 1, ay = 1 - 2 * oy / H; mul([2 * K / W, 0, 0, 0, 0, 2 * K / H, 0, 0, -ax, -ay, (far + n) / (n - far), -1, 0, 0, 2 * far * n / (n - far), 0], V, cam.vp); };
  const project = (x, y, z) => { const e = cam.eye, a = x - e[0], b = y - e[1], c = z - e[2], d = a * cam.fwd[0] + b * cam.fwd[1] + c * cam.fwd[2]; return [cam.ox + cam.K * (a * cam.right[0] + b * cam.right[1] + c * cam.right[2]) / d, cam.oy - cam.K * (a * cam.up[0] + b * cam.up[1] + c * cam.up[2]) / d, cam.K / d]; };
  const ground = (X, Y, h = 0) => { const a = (X - cam.ox) / cam.K, b = (cam.oy - Y) / cam.K, d = [0, 1, 2].map((i) => cam.fwd[i] + cam.right[i] * a + cam.up[i] * b), t = (h - cam.eye[1]) / d[1]; return [cam.eye[0] + d[0] * t, -(cam.eye[2] + d[2] * t)]; };
  const sun = (dir) => { const l = Math.hypot(...dir), d = dir.map((v) => v / l), r = [d[2], 0, -d[0]], rl = Math.hypot(...r) || 1; r[0] /= rl; r[2] /= rl; const u = [d[1] * r[2] - d[2] * r[1], d[2] * r[0] - d[0] * r[2], d[0] * r[1] - d[1] * r[0]], c = [0, .8, -4.4], sx = 6.6, sy = 5.9, sz = 9; light.dir = d; light.m.set([r[0] / sx, u[0] / sy, -d[0] / sz, 0, r[1] / sx, u[1] / sy, -d[1] / sz, 0, r[2] / sx, u[2] / sy, -d[2] / sz, 0, -(r[0] * c[0] + r[1] * c[1] + r[2] * c[2]) / sx, -(u[0] * c[0] + u[1] * c[1] + u[2] * c[2]) / sy, (d[0] * c[0] + d[1] * c[1] + d[2] * c[2]) / sz, 1]); };

  const LP = new Float32Array(24), LC = new Float32Array(18); let clock = 0;
  const common = (o) => { const u = o.u; gl.useProgram(o.p); gl.uniformMatrix4fv(u.VP, false, cam.vp); if (u.LM) { gl.uniformMatrix4fv(u.LM, false, light.m); gl.uniform1i(u.shm, 1); gl.uniform3fv(u.L, light.dir); gl.uniform3fv(u.key, light.key); gl.uniform3fv(u.sky, light.sky); gl.uniform3fv(u.flr, light.floor); gl.uniform1f(u.dim, light.dim || .8); gl.uniform4fv(u.lamp, LP); gl.uniform3fv(u.lampc, LC); } if (u.time) gl.uniform1f(u.time, clock); if (u.at) gl.uniform1i(u.at, 0); if (u.gr) gl.uniform1i(u.gr, 2); if (u.sh) gl.uniform1f(u.sh, 0); };
  const sheetU = (o, s) => { const u = o.u; gl.uniform4f(u.pos, s.o[0], s.o[1], s.o[2], 0); gl.uniform3fv(u.du, s.du); gl.uniform3fv(u.dv, s.dv); gl.uniform4f(u.bend, s.bend == null ? -1 : s.bend, s.turn || 0, s.swap ? 1 : 0, 0); if (u.col) { gl.uniform4f(u.col, s.col[0], s.col[1], s.col[2], 1); gl.uniform4f(u.spec, s.tex ? (s.cloth ? 2 : 1) : 0, s.grain == null ? 1 : s.grain, s.creaseAt || 0, s.crease || 0); } };
  // sheets: flat or turning pages, table, covers. pages: { cast, prop } atlases
  const draw = (t, sheets, A) => {
    clock = t % 1000; LP.fill(0); LC.fill(0); light.lamps.slice(0, 6).forEach((l, i) => { LP.set([l.x, l.y, l.z, l.k || 1.4], i * 4); LC.set(l.c, i * 3); });
    for (const [v, a, n] of [[U.vS.b, solid, nS], [U.vG.b, glass, nG], [U.vC.b, scen, nC], [U.vX.b, hid, nX], [U.vW.b, crawl, nW], [U.vD.b, dolls, nD], [U.bP, pleat, nP]]) if (n) { gl.bindBuffer(gl.ARRAY_BUFFER, v); gl.bufferSubData(gl.ARRAY_BUFFER, 0, a, 0, n * F28); }
    // shadows
    gl.bindFramebuffer(gl.FRAMEBUFFER, U.sfb); gl.viewport(0, 0, q.sm, q.sm); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.2, 2); gl.activeTexture(gl.TEXTURE0);
    gl.useProgram(U.depth.p); gl.uniformMatrix4fv(U.depth.u.VP, false, light.m); gl.uniform1f(U.depth.u.sh, 0); gl.uniform1i(U.depth.u.at, 0); if (U.depth.u.time) gl.uniform1f(U.depth.u.time, clock); if (nC && A.prop) { gl.bindTexture(gl.TEXTURE_2D, A.prop.tex); gl.bindVertexArray(U.vC.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nC); } if (nD && A.dolls) { gl.bindTexture(gl.TEXTURE_2D, A.dolls.tex); gl.bindVertexArray(U.vD.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nD); } gl.bindTexture(gl.TEXTURE_2D, A.cast.tex); for (const [n, v] of [[nS, U.vS], [nW, U.vW]]) if (n) { gl.bindVertexArray(v.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }
    if (nP) { gl.useProgram(U.pdepth.p); gl.uniformMatrix4fv(U.pdepth.u.VP, false, light.m); gl.bindVertexArray(U.vP); gl.drawArraysInstanced(gl.TRIANGLES, 0, U.nPl, nP); }
    gl.useProgram(U.sdepth.p); gl.uniformMatrix4fv(U.sdepth.u.VP, false, light.m); gl.bindVertexArray(U.vSh); for (const s of sheets) if (s.bend != null) { sheetU(U.sdepth, s); gl.drawArrays(gl.TRIANGLES, 0, U.nSh); } gl.disable(gl.POLYGON_OFFSET_FILL);
    // picture
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cvs.width, cvs.height); gl.clearColor(.05, .04, .06, 1); gl.clearStencil(0); gl.stencilMask(255); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, U.sm); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, U.grain); gl.activeTexture(gl.TEXTURE0);
    // Pages first, then what lies under them from the top down. The stencil remembers what is already covered, so nothing is painted twice
    // and the table can never hide a page.
    common(U.sheet); gl.bindVertexArray(U.vSh); gl.enable(gl.STENCIL_TEST); const lay = (s) => { gl.bindTexture(gl.TEXTURE_2D, s.tex || U.grain); sheetU(U.sheet, s); gl.drawArrays(gl.TRIANGLES, 0, U.nSh); };
    gl.stencilFunc(gl.ALWAYS, 1, 255); gl.stencilOp(gl.KEEP, gl.REPLACE, gl.REPLACE); for (const s of sheets) if (!s.under) lay(s); gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.stencilFunc(gl.NOTEQUAL, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE); for (const s of sheets.slice().reverse()) if (s.under) lay(s);
    gl.disable(gl.STENCIL_TEST); gl.depthMask(true); gl.enable(gl.DEPTH_TEST);
    const cards = (list) => { gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); common(U.quad); for (const [n, v, a] of list) if (n && a) { gl.bindTexture(gl.TEXTURE_2D, a.tex); gl.uniform1f(U.quad.u.texw, a.w / q.art); gl.bindVertexArray(v.v); for (let k = 0; k <= q.shells; k++) { gl.uniform1f(U.quad.u.sh, k ? k * .036 / q.shells + .004 : 0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); } } };
    cards([[nC, U.vC, A.prop], [nD, U.vD, A.dolls], [nS, U.vS, A.cast]]); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    if (nX) { common(U.glass); gl.bindTexture(gl.TEXTURE_2D, A.cast.tex); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.depthFunc(gl.GREATER); gl.bindVertexArray(U.vX.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nX); gl.depthFunc(gl.LESS); gl.depthMask(true); gl.disable(gl.BLEND); }
    gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); if (nP) { common(U.pleat); gl.bindTexture(gl.TEXTURE_2D, A.print); gl.bindVertexArray(U.vP); gl.drawArraysInstanced(gl.TRIANGLES, 0, U.nPl, nP); } cards([[nW, U.vW, A.cast]]); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    if (nG) { common(U.glass); gl.bindTexture(gl.TEXTURE_2D, A.cast.tex); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(U.vG.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nG); gl.depthMask(true); gl.disable(gl.BLEND); }
    gl.bindVertexArray(null);
  };
  const resize = (w, h, dpr, scale = 1) => { W = w; H = h; px = Math.min(dpr, q.cap) * scale; const a = Math.max(2, Math.round(w * px)), b = Math.max(2, Math.round(h * px)); if (cvs.width !== a || cvs.height !== b) { cvs.width = a; cvs.height = b; } };
  return { set lane(v) { lane = v; }, init, tex, atlas, frame, sub, quad, scene, veil, behind, fold, clear, aim, project, ground, sun, draw, resize, cam, light, TIERS, get gl() { return gl; }, get tier() { return q; }, get counts() { return { solid: nS, dolls: nD, crawl: nW, glass: nG, pleat: nP, scene: nC }; } };
})();
