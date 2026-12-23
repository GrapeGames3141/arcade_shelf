// Materials: every surface texture is painted by this shader at load time into two texture arrays
// (albedo + roughness, normal + height + metal). Nothing is downloaded.
const L_PANEL = 0, L_FLOOR = 1, L_GRATE = 2, L_STEEL = 3, L_PAINT = 4, L_CLOTH = 5, L_ROCK = 6, L_ICE = 7, L_FLESH = 8, L_BONE = 9, L_SKIN = 10, L_RUBBER = 11, L_TILE = 12, L_SNOW = 13, L_LEAF = 14, L_HAZARD = 15, L_PAD = 16, L_CHITIN = 17, NLAYER = 18;
const TILE_M = [2, 1, .5, 1.5, 1, .3, 3, 3, 1.6, 1, .42, 1, 1, 3, .5, 1, 1, .5];   // metres covered by one repeat
// One small pair of programs per surface: the first paints its height, the second its colour, roughness, normal and metal.
// A single shader with all of them took Direct3D's compiler most of a minute, and the browser killed the graphics process.
const MAT_LIB = `
float ph(vec2 i, vec2 per, float s){ i = mod(i, per); return h21(i + s * 17.13); }
float pn(vec2 p, vec2 per, float s){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(ph(i, per, s), ph(i + vec2(1,0), per, s), f.x), mix(ph(i + vec2(0,1), per, s), ph(i + vec2(1,1), per, s), f.x), f.y); }
float fb(vec2 uv, float per, int oct, float s){ float a = .5, r = 0., n = 0.; for (int i = 0; i < oct; i++) { r += a * pn(uv * per, vec2(per), s + float(i)); n += a; per *= 2.; a *= .5; } return r / n; }
float rdg(vec2 uv, float per, int oct, float s){ float a = .5, r = 0., n = 0.; for (int i = 0; i < oct; i++) { r += a * (1. - abs(pn(uv * per, vec2(per), s + float(i)) * 2. - 1.)); n += a; per *= 2.; a *= .5; } return r / n; }
vec3 vor(vec2 uv, float per, float s){ vec2 p = uv * per, i = floor(p), f = fract(p); float d1 = 9., d2 = 9., id = 0.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), c = mod(i + g, per), o = h22(c + s * 7.7), r = g + o - f; float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; id = h21(c + s * 3.1); } else if (d < d2) d2 = d; }
  return vec3(sqrt(d1), sqrt(d2), id); }
vec2 warp(vec2 uv, float per, float k, float s){ return uv + k * (vec2(fb(uv, per, 3, s), fb(uv, per, 3, s + 9.)) - .5); }
float sdBox(vec2 p, vec2 b){ vec2 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }

// distance to the nearest panel seam (metres), and the panel's id
vec2 panel(vec2 uv){ vec2 p = uv * 2.; float col = floor(p.x); float sx = min(fract(p.x), 1. - fract(p.x));
  float cut = col < 1. ? .74 : 1.32; float y = p.y; float sy = min(min(y, 2. - y), abs(y - cut));
  return vec2(min(sx, sy), col * 2. + step(cut, y)); }
`;
const MAT_H_FS = `
in vec2 vUV; out vec4 o;` + MAT_LIB + `
float H(vec2 uv){
#if LAY == 0
  { vec2 s = panel(uv); float h = -.006 * (1. - smoothstep(.002, .011, s.x));
    vec2 q = uv * 2.; vec2 c = vec2(fract(q.x), q.y); float scr = 9.;                         // screws near the panel corners
    for (int k = 0; k < 4; k++) { vec2 o = vec2(k % 2 == 0 ? .06 : .94, k < 2 ? .07 : 1.93); scr = min(scr, length(c - o)); }
    h += .0018 * (1. - smoothstep(.008, .013, scr)) - .0014 * (1. - smoothstep(.001, .003, abs(scr - .002)));
    float lv = step(1.5, s.y) * step(s.y, 2.5) * step(.2, c.x) * step(c.x, .8) * step(.18, q.y) * step(q.y, .46);   // louvres in one panel
    h -= lv * .005 * smoothstep(.2, .9, fract(q.y * 18.));
    return h + (fb(uv, 5., 3, 1.) - .5) * .004 - .0005 * smoothstep(.72, .8, pn(uv * vec2(160., 9.), vec2(160., 9.), 2.)); }
#elif LAY == 1
  { vec2 p = uv * 10., i = floor(p), f = fract(p) - .5; float sg = mod(i.x + i.y, 2.) * 2. - 1.; vec2 d = vec2(f.x + sg * f.y, f.x - sg * f.y) * .7071;
    float c = length(vec2(max(abs(d.x) - .28, 0.), d.y)); return .0024 * (1. - smoothstep(.05, .13, c)) * (.75 + .5 * fb(uv, 8., 2, 3.)) + (fb(uv, 6., 3, 5.) - .5) * .002; }
#elif LAY == 2
  { vec2 p = uv * vec2(4., 12.), f = abs(fract(p) - .5); float bx = smoothstep(.40, .425, f.x), by = smoothstep(.33, .37, f.y); return -.05 * (1. - max(bx, by * .97)); }
#elif LAY == 3
  return (pn(uv * vec2(6., 420.), vec2(6., 420.), 1.) - .5) * .00022 + (fb(uv, 7., 3, 2.) - .5) * .0022;
#elif LAY == 4
  { float ch = smoothstep(.745, .76, fb(uv, 14., 5, 4.)); return -.0007 * ch + (fb(uv, 40., 2, 6.) - .5) * .0005 + (fb(uv, 4., 2, 7.) - .5) * .002; }
#elif LAY == 5
  { vec2 p = uv * 60.; vec2 f = fract(p); float o = mod(floor(p.x) + floor(p.y), 2.); return .0007 * mix(sin(f.x * PI) , sin(f.y * PI), o) + (fb(uv, 5., 3, 1.) - .5) * .004; }
#elif LAY == 6
  { vec2 w = warp(uv, 4., .12, 2.); vec3 v = vor(w, 5., 1.); return .11 * rdg(w, 4., 6, 3.) + .05 * smoothstep(0., .12, v.y - v.x) + .06 * v.z * smoothstep(0., .2, v.y - v.x) + .012 * fb(uv, 40., 3, 8.); }
#elif LAY == 7
  { vec2 w = warp(uv, 3., .16, 4.); vec3 v = vor(w, 4., 5.); return .05 * fb(w, 3., 4, 1.) + .02 * v.z - .008 * (1. - smoothstep(0., .02, v.y - v.x)) + .003 * fb(uv, 60., 2, 3.); }
#elif LAY == 8
  { vec2 w = warp(uv, 3., .3, 3.), w2 = warp(uv, 6., .1, 13.); float a = rdg(w, 4., 4, 1.), b = 1. - smoothstep(0., .22, abs(fb(w, 5., 3, 7.) - .5) * 2.); vec3 v = vor(w2, 9., 2.);
    return .034 * a + .020 * b + .011 * (1. - smoothstep(0., .55, v.x)) * step(.62, v.z) + .003 * rdg(uv, 40., 2, 5.); }
#elif LAY == 9
  { vec3 v = vor(uv, 26., 1.); return .004 * fb(uv * vec2(1., 1.), 6., 4, 1.) - .0022 * (1. - smoothstep(.0, .35, v.x)) * step(.45, v.z) + .0012 * pn(uv * vec2(60., 6.), vec2(60., 6.), 4.); }
#elif LAY == 10
  { vec2 w = warp(uv, 6., .05, 1.); vec3 a = vor(w, 22., 1.), b = vor(w, 60., 2.); return .0030 * smoothstep(0., .35, a.y - a.x) + .0009 * smoothstep(0., .4, b.y - b.x) + .004 * rdg(w, 5., 3, 4.); }
#elif LAY == 11
  return (fb(uv, 90., 2, 1.) - .5) * .0006 + (fb(uv, 5., 2, 2.) - .5) * .0015;
#elif LAY == 12
  { vec2 p = uv * 5., f = fract(p); float e = min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)) * .2; float t = h21(floor(p) + 3.); return .0025 * smoothstep(.002, .006, e) + (t - .5) * .0008 + (fb(uv, 9., 2, 1.) - .5) * .0006; }
#elif LAY == 13
  return .05 * fb(uv, 4., 4, 1.) + .02 * pn(uv * vec2(9., 26.), vec2(9., 26.), 2.) + .0025 * fb(uv, 90., 2, 3.);
#elif LAY == 14
  { vec2 p = uv - vec2(.5, 0.); float v = abs(fract((uv.y - abs(p.x) * .8) * 9.) - .5); return .0016 * (1. - smoothstep(0., .02, abs(p.x))) - .0012 * smoothstep(.36, .5, v) + .0007 * fb(uv, 50., 2, 1.); }
#elif LAY == 15
  return -.0006 * smoothstep(.6, .66, fb(uv, 9., 5, 4.)) + (fb(uv, 4., 2, 7.) - .5) * .002;
#elif LAY == 16
  { vec2 p = uv * 2., f = fract(p); float e = min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)); vec2 q = fract(uv * 80.); return .016 * sqrt(smoothstep(0., .34, e)) - .004 * (1. - smoothstep(.004, .012, e)) + .0004 * sin(q.x * PI) * sin(q.y * PI) + (fb(uv, 6., 3, 2.) - .5) * .004; }
#else
  { vec2 w = warp(uv, 4., .05, 1.); float y = w.y * 6., f = fract(y), r = pn(vec2(w.x * 7., floor(y)), vec2(7., 6.), 2.); return .010 * pow(f, .6) * (.6 + .6 * r) + .0018 * rdg(uv, 20., 3, 3.) - .003 * smoothstep(.93, 1., f); }
#endif
}
void main(){ float v = clamp((H(vUV) + .1) * 2.5, 0., .9999); vec4 e = fract(v * vec4(1., 255., 65025., 16581375.)); o = e - e.yzww * vec4(1. / 255., 1. / 255., 1. / 255., 0.); }`;
const MAT_C_FS = `
in vec2 vUV; out vec4 oC; uniform sampler2D uSrc; uniform float uRes, uT; uniform int uOut;` + MAT_LIB + `
float HT(int x, int y){ int n = int(uRes); ivec2 c = (ivec2(gl_FragCoord.xy) + ivec2(x, y) + n) % n; return dot(texelFetch(uSrc, c, 0), vec4(1., 1. / 255., 1. / 65025., 1. / 16581375.)) * .4 - .1; }
void main(){
  vec2 uv = vUV; float e = 1. / uRes; float h = HT(0, 0), hx = HT(1, 0) - HT(-1, 0), hy = HT(0, 1) - HT(0, -1);
  vec3 N = normalize(vec3(-vec2(hx, hy) / (2. * e * uT), 1.));
  vec3 a = vec3(.7); float r = .6, m = 0., o = 1.;
  float n1 = fb(uv, 6., 5, 21.), n2 = fb(uv, 24., 4, 22.);
#if LAY == 0
  { vec2 s = panel(uv); float t = h21(vec2(s.y, 4.));
    a = vec3(.70 + .06 * t) * (.88 + .22 * n1); r = .42 + .24 * n2;
    float streak = smoothstep(.45, .95, pn(uv * vec2(70., 3.), vec2(70., 3.), 5.)) * smoothstep(.3, .75, n1); a *= mix(vec3(1.), vec3(.55, .5, .44), streak * .7); r += streak * .2;
    float wear = smoothstep(.022, .002, s.x) * smoothstep(.42, .62, n2) + smoothstep(.77, .79, fb(uv, 22., 5, 31.)); wear = clamp(wear, 0., 1.);
    a = mix(a, vec3(.36, .34, .32), wear); m = wear * .9; r = mix(r, .38, wear);
    float gap = 1. - smoothstep(.002, .009, s.x); a *= 1. - .8 * gap; o = 1. - .7 * gap; m *= 1. - gap; }
#elif LAY == 1
  { float t = clamp(h / .0024, 0., 1.); a = mix(vec3(.15, .145, .14), vec3(.42, .41, .40), t * (.5 + .6 * n2)); m = .85; r = mix(.62, .33, t) + .22 * (n1 - .5); float d = smoothstep(.5, .72, n1) * (1. - t * .7); a = mix(a, vec3(.09, .075, .06), d * .8); m *= 1. - d; r = mix(r, .85, d); o = .7 + .3 * t; }
#elif LAY == 2
  { float t = smoothstep(-.045, -.004, h); a = mix(vec3(.004), vec3(.34, .33, .32) * (.7 + .5 * n2), t); m = t * .9; r = mix(1., .45, t); o = .08 + .92 * t; }
#elif LAY == 3
  { float b = pn(uv * vec2(4., 420.), vec2(4., 420.), 3.); a = vec3(.52, .52, .53) * (.82 + .2 * b + .16 * n1); m = 1.; r = .26 + .20 * n1 + .10 * b; float d = smoothstep(.62, .85, fb(uv, 5., 5, 41.)); a = mix(a, vec3(.13, .10, .08), d * .75); m = 1. - .8 * d; r = mix(r, .75, d); }
#elif LAY == 4
  { float ch = smoothstep(.74, .76, fb(uv, 14., 5, 4.)), rs = smoothstep(.69, .77, fb(uv, 14., 5, 4.)) * .8; a = vec3(.74) * (.86 + .24 * n1); r = .44 + .2 * n2; a = mix(a, vec3(.27, .13, .06) * (.7 + .7 * n2), rs * .85); a = mix(a, vec3(.33, .31, .30), ch); m = ch * .8; r = mix(r, .8, rs); r = mix(r, .45, ch); }
#elif LAY == 5
  { a = vec3(.72) * (.80 + .34 * n1) * (.92 + .16 * h21(floor(uv * 60.))); r = .92; float st = smoothstep(.58, .74, fb(uv, 4., 5, 11.)); a *= mix(vec3(1.), vec3(.45, .38, .33), st * .7); }
#elif LAY == 6
  { a = mix(vec3(.13, .12, .12), vec3(.36, .33, .31), smoothstep(.02, .17, h)) * (.75 + .5 * n2); r = .86 - .2 * smoothstep(.55, .8, n1); o = smoothstep(-.02, .12, h) * .6 + .4; }
#elif LAY == 7
  { vec2 w = warp(uv, 3., .16, 4.); vec3 v = vor(w, 4., 5.); float cr = 1. - smoothstep(0., .035, v.y - v.x), fc = 1. - smoothstep(0., .02, abs(fb(w, 7., 4, 8.) - .5));
    a = mix(vec3(.18, .34, .42), vec3(.52, .70, .78), n1 * 1.1); a = mix(a, vec3(.88, .95, .98), clamp(cr * .7 + fc * .4, 0., 1.)); float fr = smoothstep(.52, .7, n1 * .6 + n2 * .4); a = mix(a, vec3(.86, .91, .95), fr * .65); r = mix(.08, .55, fr) + .12 * cr; }
#elif LAY == 8
  { float t = smoothstep(.012, .055, h); a = mix(vec3(.040, .010, .018), vec3(.26, .055, .05), t); a = mix(a, vec3(.30, .17, .14), smoothstep(.055, .068, h) * .7); a = mix(a, vec3(.06, .03, .07), smoothstep(.45, .7, n1) * .6); a *= .75 + .5 * n2; r = mix(.34, .14, t) + .10 * n2; o = .45 + .55 * smoothstep(.0, .035, h); }
#elif LAY == 9
  { vec3 v = vor(uv, 26., 1.); float pit = (1. - smoothstep(0., .35, v.x)) * step(.45, v.z); a = mix(vec3(.62, .55, .42), vec3(.80, .74, .62), n1) * (.85 + .25 * n2); a = mix(a, vec3(.20, .13, .09), pit * .75 + .5 * smoothstep(.55, .8, fb(uv, 5., 5, 51.))); r = .42 + .25 * n2 + .2 * pit; o = 1. - .5 * pit; }
#elif LAY == 10
  { float t = smoothstep(.001, .0065, h); a = vec3(.78) * mix(.52, 1.06, t) * (.82 + .36 * n1); r = mix(.46, .27, t) + .12 * (n2 - .5); o = .6 + .4 * t; }
#elif LAY == 11
  { a = vec3(.72) * (.86 + .24 * n1); r = .58 + .24 * n2; }
#elif LAY == 12
  { vec2 p = uv * 5., f = fract(p); float ed = min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)) * .2, g = 1. - smoothstep(.002, .005, ed), t = h21(floor(p) + 3.); a = mix(vec3(.80, .82, .80) * (.90 + .12 * t), vec3(.24, .22, .19), g); float d = smoothstep(.5, .78, n1); a *= mix(vec3(1.), vec3(.62, .54, .42), d * .75); r = mix(.10 + .22 * n2, .85, g) + d * .25; o = 1. - .45 * g; }
#elif LAY == 13
  { a = vec3(.86, .90, .95) * (.90 + .14 * n1); r = .72 + .2 * n2; }
#elif LAY == 14
  { vec2 p = uv - vec2(.5, 0.); a = mix(vec3(.07, .16, .045), vec3(.16, .30, .08), n1); a = mix(a, vec3(.38, .46, .20), (1. - smoothstep(0., .014, abs(p.x))) * .7); a = mix(a, vec3(.28, .20, .07), smoothstep(.6, .8, n1) * .7); r = .46 + .2 * n2; }
#elif LAY == 15
  { float s = smoothstep(.485, .515, abs(fract((uv.x + uv.y) * 4.) - .5) * 2.); a = mix(vec3(.030), vec3(.80, .50, .04), s) * (.82 + .3 * n1); float ch = smoothstep(.6, .66, fb(uv, 9., 5, 4.)); a = mix(a, vec3(.33, .31, .30), ch); m = ch * .85; r = .45 + .25 * n2; }
#elif LAY == 16
  { vec2 p = uv * 2., f = fract(p); float ed = min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)); a = vec3(.72) * (.84 + .28 * n1); a *= mix(.4, 1., smoothstep(.0, .05, ed)); r = .82 + .1 * n2; o = mix(.55, 1., smoothstep(0., .12, ed)); }
#else
  { float t = clamp(h / .012, 0., 1.); a = vec3(.74) * mix(.42, 1.05, t) * (.85 + .3 * n1); r = mix(.42, .18, t) + .1 * n2; o = .55 + .45 * t; }
#endif
  oC = uOut == 0 ? vec4(max(a, 0.), clamp(r, .05, 1.)) : vec4(N.xy * .5 + .5, clamp(o, 0., 1.), clamp(m, 0., 1.));
}`;
const MAT = { res: 0, alb: null, nrm: null, progs: null, h: null, fb: null };
function startMaterials() { // begins building the 36 programs; the caller waits for them
  MAT.progs = []; for (let l = 0; l < NLAYER; l++) MAT.progs.push({ h: programStart(FS_VS, MAT_H_FS, '#define LAY ' + l, true), c: programStart(FS_VS, MAT_C_FS, '#define LAY ' + l, true) }); return MAT.progs.flatMap(q => [q.h, q.c]);
}
function matBegin(res) {
  if (MAT.alb) { gl.deleteTexture(MAT.alb); gl.deleteTexture(MAT.nrm); }
  if (!MAT.progs) startMaterials();
  const levels = Math.floor(Math.log2(res)) + 1;
  const mk = (fmt) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, fmt, res, res, NLAYER);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (EXT_ANISO) gl.texParameterf(gl.TEXTURE_2D_ARRAY, EXT_ANISO.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(res >= 768 ? 8 : 4, gl.getParameter(EXT_ANISO.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); return t; };
  MAT.alb = mk(gl.SRGB8_ALPHA8); MAT.nrm = mk(gl.RGBA8); MAT.h = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, MAT.h); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, res, res); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); MAT.fb = gl.createFramebuffer();
}
function matPaint(l, res) {
  const { h, c } = MAT.progs[l]; programEnd(h); programEnd(c); gl.bindFramebuffer(gl.FRAMEBUFFER, MAT.fb); gl.viewport(0, 0, res, res); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); bindTex('uSrc', null);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, MAT.h, 0); gl.useProgram(h.p); fsTri();
  gl.useProgram(c.p); gl.uniform1f(c.u.uRes, res); gl.uniform1f(c.u.uT, TILE_M[l]);
  for (const [k, t] of [[0, MAT.alb], [1, MAT.nrm]]) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, 0, l); if (!k) bindTex('uSrc', MAT.h); gl.uniform1i(c.u.uOut, k); fsTri(); } bindTex('uSrc', null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.flush();
}
function matEnd(res) {
  gl.deleteFramebuffer(MAT.fb); gl.deleteTexture(MAT.h); MAT.fb = MAT.h = null; MAT.res = res;
  for (const [t, n] of [[MAT.alb, 'uAlb'], [MAT.nrm, 'uNrm']]) { gl.activeTexture(gl.TEXTURE0 + TU[n]); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); } gl.activeTexture(gl.TEXTURE0);
}
function buildMaterials(res) { if (MAT.res === res) return; matBegin(res); for (let l = 0; l < NLAYER; l++) matPaint(l, res); matEnd(res); }
// the same at start-up, one surface at a time so the graphics card is never busy for long
async function paintMaterials(res, step) { matBegin(res); for (let l = 0; l < NLAYER; l++) { matPaint(l, res); await step(l + 1, NLAYER); } matEnd(res); }
