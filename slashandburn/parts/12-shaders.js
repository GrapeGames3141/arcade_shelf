// All GLSL. Kept in small programs with one output each: Direct3D on Windows builds them in the background.
const GLSL_COMMON = `
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h22(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ return vn(p) * .55 + vn(p * 2.13 + 7.1) * .29 + vn(p * 4.41 + 3.7) * .16; }
`;
const GLSL_LIGHT = `
uniform sampler2DShadow uSh; uniform sampler2D uLF;
float shadowAt(vec3 P, vec3 N){ vec4 q = uShVP * vec4(P + N * .06, 1.); vec3 c = q.xyz * .5 + .5; if (abs(c.x - .5) > .495 || abs(c.y - .5) > .495) return 1.; float t = uMisc.x, s = 0.;
#ifdef FINE
  float a = h21(gl_FragCoord.xy) * 6.28; vec2 r = vec2(cos(a), sin(a)) * t * 2.1, r2 = r.yx * vec2(1, -1) * .62; c.z -= .0012;
  s = texture(uSh, vec3(c.xy + r, c.z)) + texture(uSh, vec3(c.xy - r, c.z)) + texture(uSh, vec3(c.xy + r2, c.z)) + texture(uSh, vec3(c.xy - r2, c.z)); return s * .25;
#else
  return texture(uSh, vec3(c.xy, c.z - .0016));
#endif
}
// what a shiny thing sees: ground, a ragged line of trees, a low bright band, the sky
vec3 env(vec3 R){ float tl = .10 + .13 * vn(vec2((R.x + R.z * .7) * 6., 3.)); vec3 s = mix(uFog.rgb * 1.35 + uSunC.rgb * .05, uSky.rgb * 1.5, smoothstep(.05, .6, R.y)); return mix(uGnd.rgb * .55, s, smoothstep(tl - .03, tl + .05, R.y)); }
// Sun or moon with a shadow, sky and bounce light, and the light field: one soft map of every fire, lamp and glowing root on the street.
vec3 lit(vec3 P, vec3 N, vec3 alb, float gloss, float trans, float ao){
  float nl = dot(N, uSunD.xyz), sh = shadowAt(P, N); vec3 V = normalize(uCam.xyz - P), c = alb * uSunC.rgb * sh * (max(nl, 0.) + trans * max(-nl, 0.) * .9 + trans * .12);
  c += alb * mix(uGnd.rgb, uSky.rgb, N.y * .5 + .5) * ao; vec2 u = P.xz / 88. + .5; vec4 f = texture(uLF, u); float lift = exp(-max(P.y - .6, 0.) * .2);
#ifdef FINE
  float e = 1.3 / 88.; vec2 g = vec2(texture(uLF, u + vec2(e, 0)).r - texture(uLF, u - vec2(e, 0)).r, texture(uLF, u + vec2(0, e)).r - texture(uLF, u - vec2(0, e)).r); vec3 L = normalize(vec3(g.x, .28 * f.r + .04, g.y)); float w = max(dot(N, L), 0.) * .85 + .3 + trans * .25;
#else
  vec3 L = vec3(0, 1, 0); float w = .55 + .45 * N.y;
#endif
  vec3 fc = vec3(1., .345, .075) * f.r * (.86 + .14 * sin(uCam.w * 11. + P.x * 1.7) * sin(uCam.w * 7.3 + P.z * 1.3)); c += alb * fc * w * lift * 1.75; c += alb * vec3(1., .77, .46) * f.g * (max(N.y, 0.) * .75 + .25) * 1.7 + alb * vec3(.45, 1., .16) * f.b * (.6 + .4 * N.y) * 1.8;
  if (gloss > 0.) { vec3 H = normalize(V + uSunD.xyz); float p = exp2(3. + gloss * 7.); c += uSunC.rgb * sh * pow(max(dot(N, H), 0.), p) * gloss * step(0., nl) * 1.2; c += fc * pow(max(dot(N, normalize(V + L)), 0.), p * .5) * gloss * 1.6 * lift; float fr = pow(1. - max(dot(N, V), 0.), 4.); c += (gloss > .5 ? env(reflect(-V, N)) : uSky.rgb) * (fr * .9 + .06 + gloss * gloss * .10) * gloss * ao; }
  return c; }
vec3 haze(vec3 c, vec3 P){ float d = distance(uCam.xyz, P), k = 1. - exp(-max(d - 14., 0.) * uFog.a); vec4 f = texture(uLF, P.xz / 88. + .5); c = mix(c, uFog.rgb + vec3(1., .40, .12) * f.r * .14, k);
#ifdef FINE
  if (uMisc.w > .01) { float n = vn(P.xz * .20 + uCam.w * vec2(.10, .04)) * .62 + vn(P.xz * .55 - uCam.w * vec2(.07, .11)) * .38, m = uMisc.w * exp(-max(P.y, 0.) * 1.35) * smoothstep(.34, .82, n) * smoothstep(1.6, 6., length(P.xz - uPl.xz)); c = mix(c, uFog.rgb * 2.2 + uSky.rgb * .42 + vec3(1., .76, .44) * f.g * .30 + vec3(1., .36, .09) * f.r * .22, m); }
#endif
  return c; }
`;
const SHADERS = {
ground: { vs: `layout(location=0) in vec2 aP; out vec3 vP; void main(){ vP = vec3(aP.x, 0., aP.y); gl_Position = uVP * vec4(vP, 1.); }`,
fs: `in vec3 vP; out vec4 o; uniform sampler2D uPaint, uS0, uS1, uMask; ${GLSL_LIGHT}
void main(){ vec2 q = vP.xz, u = q / 88. + .5; vec4 pt = texture(uPaint, u); vec3 alb = pt.rgb * pt.rgb; float gloss = 0., ao = 1.; vec4 a = texture(uS0, u), b = texture(uS1, u); vec2 mk = smoothstep(.42, .58, texture(uMask, u).rg); bool inside = abs(q.x) < 44. && abs(q.y) < 44.; if (!inside) { bool rd = abs(q.x) < 6. && q.y > 0.; a = vec4(rd ? 0. : .85, 0, 0, 0); b = vec4(0); alb *= rd ? .8 : .5; mk = vec2(abs(q.x) < 4.5 && q.y > 0. ? 1. : 0., rd && abs(q.x) > 4.5 ? 1. : 0.); }
  float n1 = fbm(q * 1.7), n2 = vn(q * 9.), n3 = vn(q * 31.), n4 = vn(q * 57. + 5.), lawn = 1. - max(mk.x, mk.y);
  // asphalt is stone chips in tar; concrete is pale, stained and pitted; lawn is blades lying every way
  vec3 road = alb * (.80 + .16 * n4 + .30 * smoothstep(.72, .92, n3) + .12 * (n1 - .5)), pave = alb * (.90 + .10 * n4 + .20 * (n1 - .5) - .22 * smoothstep(.80, .95, n3)); float dirA = vn(q * .8) * 6.28; vec2 gd = vec2(cos(dirA), sin(dirA)), gq = vec2(dot(q, gd), dot(q, vec2(-gd.y, gd.x))); float bl = vn(gq * vec2(9., 42.)) * .6 + vn(gq * vec2(14., 64.) + 7.) * .4; vec3 turf = alb * (.42 + 1.05 * bl) * mix(vec3(1.12, 1., .72), vec3(.86, 1., .9), n1);
  alb = turf * lawn + road * mk.x + pave * mk.y; float bump = lawn * .5 + mk.x * .16 + mk.y * .07; vec3 N = normalize(vec3((vn(q * 24. + 3.) - .5) * bump, 1., (vn(q * 24. + 19.) - .5) * bump)); gloss = mk.x * .10 * smoothstep(.35, .75, n1);
  if (pt.a < .35) { // pool water
    vec2 w = vec2(vn(q * 2.6 + uCam.w * .7) - .5, vn(q * 2.6 + 9. - uCam.w * .6) - .5); N = normalize(vec3(w.x * .42, 1., w.y * .42)); gloss = 1.; float ca = 1. - abs(vn(q * 2.3 + w * 1.7 + uCam.w * .3) * 2. - 1.); vec2 tl = abs(fract((q + w * .22) * 2.) - .5); float grout = smoothstep(.47, .5, max(tl.x, tl.y)); alb = mix(vec3(.015, .13, .15), vec3(.05, .27, .27), pow(ca, 4.)) * (1. - grout * .3); }
  // creeping vines: a net of runners first, then a closed carpet of leaves
  float rid = 1. - abs(fbm(q * 1.15 + 4.) * 2. - 1.), rid2 = 1. - abs(vn(q * 2.9 + 11.) * 2. - 1.), rid3 = 1. - abs(vn(q * 6.1 + n1 * 2.) * 2. - 1.); float cov = smoothstep(.0, .30, a.r * 1.35 - (1. - max(rid, max(rid2 * .93, rid3 * .86))) * .95 - .06) * step(.02, a.r), full = smoothstep(.35, .85, a.r + (n1 - .5) * .3);
  vec3 gr = mix(vec3(.010, .028, .005), vec3(.036, .088, .012), n2 * .6 + n3 * .4); gr = mix(gr, vec3(.10, .068, .026) * (.5 + n2), b.g); alb = mix(alb, gr, max(cov, full)); gloss *= 1. - max(cov, full); ao *= 1. - full * .4;
  float c = smoothstep(.10, .42, a.g * 1.5 + (n2 - .5) * .35 + (n3 - .5) * .3); vec3 cut = mix(vec3(.055, .11, .022), vec3(.21, .145, .055), b.r) * (.45 + .85 * n3); alb = mix(alb, cut, c * .85); gloss *= 1. - c;
  float as = smoothstep(.25, .75, a.a + (n1 - .5) * .75 + (n2 - .5) * .2); vec3 ash = mix(vec3(.011, .010, .009), vec3(.062, .058, .054), smoothstep(.42, .8, n1 * .8 + n2 * .25)) * (.75 + .5 * n3) + vec3(.09, .087, .083) * smoothstep(.86, .97, n4) * .6; alb = mix(alb, ash, as * .94); gloss *= 1. - as;
  vec3 col = lit(vec3(q.x, 0., q.y), N, alb, gloss * .9, 0., ao);
  vec2 wq = q * 3.1 + vec2(n1, n2) * 2.2; float cr = pow(1. - abs(fbm(wq) * 2. - 1.), 11.) * smoothstep(.45, .8, vn(q * 1.3 + 5.) + b.b * .28) + step(.965, n3) * .7; col += vec3(1., .19, .022) * b.b * b.b * as * cr * (1.1 + .6 * sin(uCam.w * 2.4 + n1 * 20.)) * 1.3; col += vec3(1., .20, .024) * smoothstep(.05, .9, a.b) * (.35 + n1) * .45;
  o = vec4(max(haze(col, vP), 0.), 1.); }` },
mesh: { vs: `layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in vec4 aC; layout(location=3) in vec4 aM; layout(location=4) in vec2 aU; layout(location=5) in vec4 iX; layout(location=6) in vec4 iY; layout(location=7) in vec4 iZ; layout(location=8) in vec4 iT; layout(location=9) in vec4 iE;
out vec3 vP, vN, vC, vL; flat out vec4 vM; out vec2 vU; flat out vec4 vE; flat out float vG;
void main(){ vec4 p = vec4(aP * vec3(1., 1., 1.), 1.); p.x += aN.w * sin(uCam.w * 1.7 + iE.w * 20. + aP.y * 1.3) * .12; vP = vec3(dot(iX, p), dot(iY, p), dot(iZ, p)); vN = vec3(dot(iX.xyz, aN.xyz), dot(iY.xyz, aN.xyz), dot(iZ.xyz, aN.xyz)); vC = aC.rgb * aC.rgb * (iT.r < 0. ? (abs(aM.x - 8.) < .5 || abs(aM.x - 12.) < .5 ? abs(iT.rgb) : vec3(1.)) : iT.rgb); vG = aC.a * iT.a; vM = aM; vU = aU; vE = iE; vL = aP; gl_Position = uVP * vec4(vP, 1.); }`,
fs: `in vec3 vP, vN, vC, vL; flat in vec4 vM; in vec2 vU; flat in vec4 vE; flat in float vG; out vec4 o; uniform sampler2D uSign, uS0; ${GLSL_LIGHT}
void main(){ int m = int(vM.x + .5), fl = int(vM.w + .5); vec3 N = normalize(vN), V = normalize(uCam.xyz - vP); if (dot(N, V) < 0. && m == 8) N = -N; vec3 alb = vC; float gloss = vM.y / 255., tr = vM.z / 255., ao = smoothstep(-.4, 1.1, vP.y) * .35 + .65, glow = vG;
  if ((fl & 1) == 1 && uPl.w > 0.) { vec3 r = vP - uPl.xyz; float t = dot(r, -uFwd.xyz); if (t > .4 && vP.y > .5) { float d = length(r + uFwd.xyz * t); float k = smoothstep(uPl.w, uPl.w * .72, d); if (k * 1.05 > h21(floor(gl_FragCoord.xy / 2.)) + .02) discard; } }
  if (m == 1) { float y = fract(vP.y * 6.5); alb *= .93 + .1 * y - .32 * smoothstep(.12, .0, y); alb *= .94 + .1 * vn(vec2(vP.x + vP.z, vP.y) * vec2(1.3, 9.)); }
  else if (m == 2) { vec2 q = vU * vec2(2.6, 4.6); float r = floor(q.y); q.x += r * .5; vec2 f = fract(q); float id = h21(vec2(floor(q.x), r)); alb *= .72 + .42 * id; alb *= 1. - .5 * smoothstep(.14, 0., f.y) - .4 * smoothstep(.06, 0., f.x); alb *= .85 + .25 * vn(vU * 23.); }
  else if (m == 3) { vec2 q = vU * vec2(4., 11.); float r = floor(q.y); q.x += mod(r, 2.) * .5; vec2 f = fract(q); float id = h21(vec2(floor(q.x), r)); float mo = step(.06, f.x) * step(.13, f.y); alb = mix(vec3(.23, .21, .19), alb * (.7 + .5 * id), mo); }
  else if (m == 4) { float r = floor(vU.x * 5.), g = vn(vec2(vU.x * 60., vU.y * 3.) + r * 9.); alb *= .7 + .35 * g + .18 * (h21(vec2(r, 3.)) - .5); alb *= 1. - .55 * smoothstep(.07, 0., fract(vU.x * 5.)); }
  else if (m == 5) { float s = step(.0, vU.x); vec3 R = reflect(-V, N); alb = vec3(.012, .018, .024); gloss = .95; float lp = h21(vec2(floor(vU.x * 7.), vE.w + 3.)); glow *= uMisc.y; alb += uSky.rgb * .28 * max(R.y, 0.); }
  else if (m == 6) { alb *= .97 + .06 * vn(vU * 40.); }
  else if (m == 7) { float g = fbm(vec2(vU.x * 9., vU.y * 2.6) + vL.xz); alb *= .45 + 1.05 * g; N = normalize(N + vec3(vn(vL.xy * 13.) - .5, 0., vn(vL.zy * 13. + 5.) - .5) * .5); }
  else if (m == 8) { alb *= .8 + .4 * vn(vP.xz * 7.); ao *= .3 + .7 * glow; glow = 0.; }
  else if (m == 9) { float g = fbm(vL.xy * 4.5 + vL.z * 3.), h = fbm(vL.zy * 3.3 + vL.x * 4. + 7.); alb *= .5 + .85 * g; float ve = pow(1. - abs(h * 2. - 1.), 9.); alb *= 1. - ve * .55; glow *= .35 + ve * 2.2; gloss = max(gloss, .35) * (.55 + .7 * g); N = normalize(N + (vec3(vn(vL.xy * 7.), vn(vL.yz * 7. + 3.), vn(vL.zx * 7. + 9.)) - .5) * .35); }
  else if (m == 10) { alb *= .86 + .22 * vn(vL.xy * 38. + vL.z * 11.); }
  else if (m == 13) { glow *= uMisc.z; }
  else if (m == 14) { float r = length(vL.xz), an = atan(vL.x, vL.z); alb *= .74 + .20 * sin(r * 210.) * smoothstep(.02, .06, r) + .22 * vn(vec2(an * 26., r * 70.)) + .12 * vn(vec2(an * 5., r * 9.)); }
  else if (m == 12) { // the inside of a hedge: leaves behind leaves
    vec3 an = abs(vN); vec2 q = (an.y > an.x && an.y > an.z ? vL.xz : an.x > an.z ? vL.zy : vL.xy) * 6.5; vec2 id = floor(q); float bd = 9., bh = 0.; vec2 bo = vec2(0); for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 c = id + vec2(i, j), r = h22(c), d = q - c - r; float an2 = r.x * 6.28; d = vec2(d.x * cos(an2) - d.y * sin(an2), d.x * sin(an2) + d.y * cos(an2)); float l = length(d * vec2(1.5, .9)) + r.y * .25; if (l < bd) { bd = l; bh = r.y; bo = d; } }
    float lf = smoothstep(.62, .25, bd); alb *= .28 + (1.1 + bh * .9) * lf - .22 * smoothstep(.06, 0., abs(bo.x)) * lf; N = normalize(N + vec3(bo.x, .2, bo.y) * .7 * lf); tr = .35; ao *= .45 + .55 * lf; }
  else if (m == 11) { vec4 s = texture(uSign, vU); alb = s.rgb * s.rgb; if (s.a < .3) discard; }
  if ((fl & 2) == 2 && vP.y < 3.4) { float as = textureLod(uS0, (vP.xz + N.xz * .7) / 88. + .5, 0.).a, k = as * smoothstep(3.3, .1, vP.y + (vn(vec2(vP.x + vP.z, vP.y) * 1.9) - .5) * 1.8); alb *= 1. - .86 * k; gloss *= 1. - .7 * k; }
  float bu = vE.x; if (bu > 0.) { float n = fbm(vL.xz * 5. + vL.y * 4. + vE.w * 7.), k = smoothstep(n - .12, n + .05, bu * 1.15); float cn = fbm(vL.xy * 3.1 + vL.z * 2.7 + 3.), cr = pow(clamp(1. - abs(cn * 2. - 1.), 0., 1.), 10.); alb = mix(alb, mix(vec3(.016, .013, .012), vec3(.085, .074, .066), smoothstep(.35, .75, n)), k); gloss *= 1. - k; tr *= 1. - k; glow *= 1. - k; float ed = abs(n + .03 - bu * 1.15); vec3 e = (vec3(1., .20, .02) * smoothstep(.10, 0., ed) * .9 + vec3(1., .46, .10) * smoothstep(.028, 0., ed) * 1.7) * step(.02, bu) * step(bu, .985) + vec3(1., .24, .04) * cr * k * (bu < .985 ? 1.1 : .10); alb *= 1. - bu * .35; o = vec4(haze(lit(vP, N, alb, gloss, tr, ao) + e + vC * glow * 2., vP), 1.); return; }
  vec3 c = lit(vP, N, alb, gloss, tr, ao) + (m == 5 ? vec3(1., .62, .26) * 1.5 : vC * 3.2) * glow; c = mix(c, vec3(1., .96, .82) * 1.3, vE.y * .75); o = vec4(haze(c, vP), 1.); }` },
fol: { vs: `layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in vec4 aC; layout(location=4) in vec2 aU; layout(location=5) in vec4 iA; layout(location=6) in vec4 iB; layout(location=7) in vec4 iC;
uniform sampler2D uS0, uS1; out vec3 vP, vN, vC; out vec4 vK; flat out float vH;
void main(){ vec4 a = textureLod(uS0, iC.xy, 0.), b = textureLod(uS1, iC.xy, 0.); float md = iB.w, g = md > 1.5 ? (1. - smoothstep(.12, .5, a.a)) * (1. - smoothstep(.55, .9, a.r)) * (1. - smoothstep(.2, .6, a.g) * .55) : md > .5 ? smoothstep(.05 + iB.z * .12, .3 + iB.z * .2, a.g) : smoothstep(iB.z * .42 + .03, iB.z * .42 + .42, a.r); if (g < .03) { gl_Position = vec4(3., 3., 3., 1.); vP = vN = vC = vec3(0); vK = vec4(0); vH = 0.; return; }
  vec3 p = aP * iA.w * vec3(.45 + .55 * g, g * .84, .45 + .55 * g), n = aN.xyz; float cy = cos(iB.x), sy = sin(iB.x); p = vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy); n = vec3(n.x * cy + n.z * sy, n.y, -n.x * sy + n.z * cy);
  if (iB.y > .01) { float ct = cos(iB.y), st = sin(iB.y); vec3 d = vec3(sin(iC.z), 0., cos(iC.z)); float q = dot(p, d), y = p.y; p += d * (q * ct + y * st - q); p.y = y * ct - q * st; q = dot(n, d); y = n.y; n += d * (q * ct + y * st - q); n.y = y * ct - q * st; }
  vec3 w = iA.xyz + p; float up = p.y; if (md < .5 || md > 1.5) { float s = sin(uCam.w * 1.5 + w.x * .6 + w.z * .4) + .5 * sin(uCam.w * 3.1 + w.x * 1.7 + iB.z * 9.) + .35 * sin(uCam.w * 5.3 + aP.x * 9. + iB.z * 20.); w.xz += vec2(.045, .02) * s * up; vec2 d = w.xz - uPl.xz; float l = length(d), k = smoothstep(1.7, .45, l) * step(iA.y, .5); w.xz += d / (l + .01) * k * up * .9; w.y -= k * up * .68; }
  vec3 c = aC.rgb * aC.rgb; float t = vn(iA.xz * .16), r = iB.z, r2 = fract(iB.x * 3.7); if (md > 1.5) c *= mix(vec3(.75, .85, .6), vec3(1.35, 1.12, .6), t * .7 + r2 * .5); else if (md > .5) c = mix(c * vec3(.20, .42, .10), vec3(.235, .155, .055) * (.35 + aC.g), b.r); else { c *= mix(vec3(.62, .84, .78), vec3(1.45, 1.14, .55), clamp(t * .8 + r2 * .5 - .12, 0., 1.)); c = mix(c, vec3(.17, .098, .036) * (.35 + aC.g * 1.6), b.g); }
  float f = smoothstep(.05, .5, a.b); c = mix(c, vec3(.012, .009, .007), f * .92); vK = vec4(aC.a, f, aU); vP = w; vN = n; vC = c; vH = md; gl_Position = uVP * vec4(w, 1.); }`,
fs: `in vec3 vP, vN, vC; in vec4 vK; flat in float vH; out vec4 o; ${GLSL_LIGHT}
void main(){ vec3 N = normalize(vN), V = normalize(uCam.xyz - vP), c0 = vC; if (dot(N, V) < 0.) N = -N; float lk = clamp(vK.x, 0., 1.), ao = .20 + .80 * lk * sqrt(lk), sp = .30;
#ifdef FINE
  if (vH < .5) { float x = abs(vK.z - .5) * 2., vy = fract(vK.w * 5.2 - x * .85), side = smoothstep(.16, .02, abs(vy - .5)) * smoothstep(1., .3, x), mid = smoothstep(.13, .02, x); c0 *= 1. - .20 * smoothstep(.65, 1., x) + .20 * (vy - .5) * (1. - x); c0 = mix(c0, c0 * 1.55 + vec3(.012, .02, .003), max(mid, side * .55)); sp = .30 + .25 * (1. - side); N = normalize(N + vec3(0., .0, 0.) + (vy - .5) * .22 * cross(N, V)); }
#endif
  vec3 c = lit(vP, N, c0, sp * lk, vH > 1.5 ? .5 : .75, ao); c += vec3(1., .24, .03) * max(vK.y, 0.) * smoothstep(.62, .92, vn(vP.xz * 9. + vP.y * 7. + uCam.w)) * 1.6; o = vec4(haze(c, vP), 1.); }` },
depth: { vs: `layout(location=0) in vec3 aP; layout(location=5) in vec4 iX; layout(location=6) in vec4 iY; layout(location=7) in vec4 iZ; void main(){ vec4 p = vec4(aP, 1.); gl_Position = uShVP * vec4(dot(iX, p), dot(iY, p), dot(iZ, p), 1.); }`, fs: `void main(){}` },
depthF: { vs: `layout(location=0) in vec3 aP; layout(location=5) in vec4 iA; layout(location=6) in vec4 iB; layout(location=7) in vec4 iC; uniform sampler2D uS0; void main(){ float r = textureLod(uS0, iC.xy, 0.).r, g = smoothstep(iB.z * .42 + .03, iB.z * .42 + .42, r); if (g < .05) { gl_Position = vec4(3., 3., 3., 1.); return; } vec3 p = aP * iA.w * vec3(.45 + .55 * g, g * .84, .45 + .55 * g); float cy = cos(iB.x), sy = sin(iB.x); gl_Position = uShVP * vec4(iA.xyz + vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy), 1.); }`, fs: `void main(){}` },
flame: { vs: `layout(location=0) in vec2 aP; layout(location=5) in vec4 iA; layout(location=6) in vec4 iB; layout(location=7) in vec4 iC; uniform sampler2D uS0; out vec2 vU; flat out vec4 vF;
void main(){ float f = textureLod(uS0, iC.xy, 0.).b; if (f < .03) { gl_Position = vec4(3., 3., 3., 1.); vU = vec2(0); vF = vec4(0); return; } float r = iB.z, h = (.55 + f * 1.9) * (.55 + .75 * fract(r * 7.3)), w = 1.05 + f * .55; vec3 p = iA.xyz; p.xz += (vec2(fract(r * 13.7), fract(r * 5.1)) - .5) * .8; p.x += (aP.x - .5) * w * 1.6 + aP.y * aP.y * (sin(uCam.w * 2.3 + r * 40.) * .16 + .14); p.y += aP.y * h - .16; p.z -= aP.y * .15; vU = aP; float see = smoothstep(.5, 2.4, length((iA.xz - uPl.xz - vec2(0., .9)) * vec2(1., .75))); vF = vec4(f, r, h, .26 + .74 * see); gl_Position = uVP * vec4(p, 1.); }`, fs: 'FLAME' },
flameD: { vs: `layout(location=0) in vec2 aP; layout(location=5) in vec4 iA; layout(location=6) in vec4 iB; out vec2 vU; flat out vec4 vF;
void main(){ float r = iB.y, h = iA.w * (.7 + .5 * fract(r * 7.3)) * (.9 + .1 * sin(uCam.w * 9. + r * 50.)); vec3 p = iA.xyz; p.x += (aP.x - .5) * iB.z * 1.6 + aP.y * aP.y * (sin(uCam.w * 2.6 + r * 40.) * .16 + .10) * iB.z; p.y += aP.y * h - .10 * h; p.z += .05 - aP.y * .1; vU = aP; float see = smoothstep(.5, 2.2, length((iA.xz - uPl.xz - vec2(0., .9)) * vec2(1., .75))); vF = vec4(iB.x, r, h, mix(1., .3 + .7 * see, iB.w)); gl_Position = uVP * vec4(p, 1.); }`, fs: 'FLAME' },
part: { vs: `layout(location=0) in vec2 aP; layout(location=5) in vec4 iA; layout(location=6) in vec4 iB; layout(location=7) in vec4 iC; uniform sampler2D uLF; out vec2 vU; out vec4 vC; flat out vec2 vT; out vec3 vLt;
void main(){ vec2 q = (aP - .5) * iA.w; float c = cos(iC.x), s = sin(iC.x); q.y *= iC.z; q = vec2(q.x * c - q.y * s, q.x * s + q.y * c); vec3 r = vec3(1, 0, 0), u = normalize(cross(r, uFwd.xyz)); u = u.y < 0. ? -u : u; vec3 p = iC.y > 8.5 ? iA.xyz + vec3(q.x, 0., q.y) : iA.xyz + r * q.x + u * q.y; vU = aP; vC = iB; if (iC.y > .5 && iC.y < 1.5) vC.a *= .3 + .7 * smoothstep(.4, 2., length((iA.xz - uPl.xz - vec2(0., .9)) * vec2(1., .75))); vT = vec2(iC.y, iC.w); vec4 f = textureLod(uLF, iA.xz / 88. + .5, 0.); vLt = uSky.rgb * .9 + uSunC.rgb * .22 + vec3(1., .40, .10) * f.r * 1.5 * exp(-iA.y * .16) + vec3(1., .8, .5) * f.g * .5; gl_Position = uVP * vec4(p, 1.); }`,
fs: `in vec2 vU; in vec4 vC; flat in vec2 vT; in vec3 vLt; out vec4 o;
void main(){ int t = int(vT.x + .5); if (t == 9) t = 5; vec2 p = vU * 2. - 1.; float r = length(p), a; vec3 c = vC.rgb;
  if (t == 0) { float n = fbm(vU * 2.6 + vT.y * 13.); a = smoothstep(1., .1, r + (n - .5) * .9) * vC.a; o = vec4(c * vLt * a * (.7 + .6 * n), a); }
  else if (t == 1) { float n = fbm(vU * 3. + vec2(vT.y * 23., -uCam.w * 2.)); float d = 1. - r + (n - .5) * 1.1; a = smoothstep(.05, .5, d) * vC.a; float k = clamp(d * 1.1, 0., 1.2); vec3 f = mix(vec3(.45, .04, .005), vec3(1.15, .26, .022), smoothstep(.05, .45, k)); f = mix(f, vec3(1.9, .85, .16), smoothstep(.45, .85, k)); f = mix(f, vec3(2.3, 1.6, .6), smoothstep(.85, 1.15, k)); o = vec4(f * c * a, a * .72); }
  else if (t == 2) { a = smoothstep(1., .0, r); a *= a * vC.a; o = vec4(c * a * 3.2, a * .2); }
  else if (t == 3) { float d = abs(p.x) / max(.05, (1. - p.y * p.y) * .5); a = step(d, 1.) * step(abs(p.y), .98) * vC.a; if (a < .02) discard; o = vec4(c * (vLt * 1.25 + .02) * (1. - .35 * step(abs(p.x), .06)) * a, a); }
  else if (t == 4) { float n = fbm(vU * 3.2 + vT.y * 9. + uCam.w * .15); a = smoothstep(1., .2, r + (n - .5) * .8) * vC.a; o = vec4(c * (vLt * .9 + .10) * a, a * .85); }
  else if (t == 5) { a = (smoothstep(.022, 0., abs(r - .93)) + smoothstep(.22, 0., .93 - r) * step(r, .93) * .16) * vC.a; o = vec4(c * a * 1.5, 0.); }
  else if (t == 6) { a = exp(-r * r * 4.5) * (1. - smoothstep(.8, 1., r)) * vC.a; o = vec4(c * a, 0.); }
  else if (t == 7) { a = smoothstep(.5, .44, length(p * vec2(1., .62) + vec2(0, .1 * p.x * p.x))) * vC.a; if (a < .02) discard; o = vec4(c * (vLt + .06) * a, a); }
  else { a = smoothstep(1., .7, r) * vC.a; o = vec4(c * vLt * a, a); } }` },
decal: { vs: `layout(location=0) in vec2 aP; layout(location=5) in vec4 iA; layout(location=6) in vec4 iB; layout(location=7) in vec4 iC; out vec2 vU; out vec4 vC; flat out vec3 vT; void main(){ vec2 q = (aP - .5) * 2. * iC.xy; float c = cos(iA.w), s = sin(iA.w); vec3 p = vec3(iA.x + q.x * c + q.y * s, iA.y, iA.z - q.x * s + q.y * c); vU = (aP - .5) * 2.; vC = iB; vT = vec3(iC.z, iC.w, iC.x / iC.y); gl_Position = uVP * vec4(p, 1.); }`,
fs: `in vec2 vU; in vec4 vC; flat in vec3 vT; out vec4 o; void main(){ int t = int(vT.x + .5); float r = length(vU), k = vT.y, a = 0.; vec3 c = vC.rgb;
  if (t == 0) { a = smoothstep(.10, .03, abs(r - .92)) * .95 + step(r, k * .92) * .34 + step(r, .92) * .10; }            // a circle that fills up
  else if (t == 1) { float e = min(1. - abs(vU.x), 1.); a = (smoothstep(.0, .12, e) * .16 + smoothstep(.22, .0, e) * .5) * smoothstep(1., .85, abs(vU.y)) + step(vU.y * .5 + .5, k) * .26 * step(0., e); }
  else if (t == 2) { float n = fbm(vU * 2.4 + k * 11.); a = smoothstep(1., .72, r + (n - .5) * .7); float b = vn(vU * 7. + uCam.w * 1.3); c = c * (.45 + b * .9) + vec3(.35, .6, .10) * smoothstep(.78, .95, b) * .5; }
  else if (t == 3) { a = smoothstep(.14, 0., abs(r - .82 - .05 * sin(uCam.w * 3.))) * .7 + exp(-r * r * 3.) * .35; }
  else if (t == 4) { a = exp(-r * r * 3.2) * (1. - smoothstep(.85, 1., r)); }
  else if (t == 5) { a = step(abs(vU.x), (1. - vU.y) * .45) * step(-.7, vU.y); }
  else if (t == 9) { a = smoothstep(.09, .03, abs(r - .9)); }
  else if (t >= 6) { float hf = t == 6 ? 1.36 : t == 7 ? 1.8 : 3.2, an = atan(vU.x, vU.y), hd = mix(-hf, hf, k), d = hd - an; a = smoothstep(t == 8 ? 3.4 : 1.5, 0., d) * step(0., d) * step(-hf - .05, an); a *= a * smoothstep(.45, .97, r) * step(r, 1.) * (.75 + .4 * vn(vec2(r * 30., an * 2.))); }
  a *= vC.a; o = vec4(c * a * (t == 4 ? 0. : 1.), t == 4 ? a : a * .45); }` },
ao: { vs: 'FS', fs: `in vec2 vU; out vec4 o; uniform sampler2D uDepth; uniform vec4 uK, uK2;
float lin(float d){ return 2. * uK.z * uK.w / (uK.w + uK.z - (d * 2. - 1.) * (uK.w - uK.z)); } vec3 pos(vec2 u){ float z = lin(textureLod(uDepth, u, 0.).r); return vec3((u * 2. - 1.) * z / uK.xy, -z); }
void main(){ vec3 P = pos(vU); vec3 dx = dFdx(P), dy = dFdy(P), N = normalize(cross(dx, dy)); float rad = .62, rp = rad * uK.y / -P.z * .5, a0 = h21(floor(gl_FragCoord.xy) * .37 + .5) * 6.2832, occ = 0.; for (int i = 0; i < AON; i++) { float k = (float(i) + .5) / float(AON), a = a0 + float(i) * 2.399; vec2 d = vec2(cos(a) * uK.x / uK.y, sin(a)) * rp * (.12 + .88 * k); vec3 v = pos(vU + d) - P; float vv = dot(v, v), nn = dot(v, N); occ += max(nn - .025, 0.) / (vv + .03) * smoothstep(rad * rad * 2., rad * rad * .5, vv); } o = vec4(vec3(clamp(1. - occ * 1.55 / float(AON), 0., 1.)), 1.); }` },
aoB: { vs: 'FS', fs: `in vec2 vU; out vec4 o; uniform sampler2D uSrc; uniform vec4 uK; void main(){ vec2 d = uK.xy; float s = texture(uSrc, vU + d * vec2(-1.5, -.5)).r + texture(uSrc, vU + d * vec2(.5, -1.5)).r + texture(uSrc, vU + d * vec2(1.5, .5)).r + texture(uSrc, vU + d * vec2(-.5, 1.5)).r; o = vec4(vec3(s * .25), 1.); }` },
aoM: { vs: 'FS', fs: `in vec2 vU; out vec4 o; uniform sampler2D uSrc; uniform vec4 uK; void main(){ float a = texture(uSrc, vU).r; o = vec4(mix(vec3(.10, .12, .16), vec3(1.), a * a * (1.6 - .6 * a)), 1.); }` },
beam: { vs: `layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=4) in vec2 aU; layout(location=5) in vec4 iX; layout(location=6) in vec4 iY; layout(location=7) in vec4 iZ; layout(location=8) in vec4 iT; out vec3 vP, vN; out vec2 vU; flat out vec4 vT; void main(){ vec4 p = vec4(aP, 1.); vP = vec3(dot(iX, p), dot(iY, p), dot(iZ, p)); vN = vec3(dot(iX.xyz, aN.xyz), dot(iY.xyz, aN.xyz), dot(iZ.xyz, aN.xyz)); vU = aU; vT = iT; gl_Position = uVP * vec4(vP, 1.); }`,
fs: `in vec3 vP, vN; in vec2 vU; flat in vec4 vT; out vec4 o; void main(){ vec3 V = normalize(uCam.xyz - vP); float f = abs(dot(normalize(vN), V)); float a = pow(f, 1.6) * smoothstep(0., .9, vU.y) * smoothstep(.0, .06, 1. - vU.y); a *= .75 + .5 * vn(vP.xz * 1.3 + vec2(uCam.w * .25, vP.y * 1.1)); o = vec4(vT.rgb * a * vT.a, 0.); }` },
down: { vs: 'FS', fs: `in vec2 vU; out vec4 o; uniform sampler2D uSrc; uniform vec4 uK; void main(){ vec2 d = uK.xy; vec3 c = texture(uSrc, vU).rgb * 4.; c += texture(uSrc, vU + d).rgb + texture(uSrc, vU - d).rgb + texture(uSrc, vU + vec2(d.x, -d.y)).rgb + texture(uSrc, vU + vec2(-d.x, d.y)).rgb; c /= 8.; if (uK.z > 0.) { if (!(c.r >= 0. && c.g >= 0. && c.b >= 0.)) c = vec3(0.); c = min(c, vec3(9.)); float l = max(c.r, max(c.g, c.b)); c *= smoothstep(uK.z, uK.z + 1.1, l); } o = vec4(c, 1.); }` },
up: { vs: 'FS', fs: `in vec2 vU; out vec4 o; uniform sampler2D uSrc; uniform vec4 uK; void main(){ vec2 d = uK.xy; vec3 c = texture(uSrc, vU + vec2(-d.x, 0) * 2.).rgb + texture(uSrc, vU + vec2(d.x, 0) * 2.).rgb + texture(uSrc, vU + vec2(0, d.y) * 2.).rgb + texture(uSrc, vU - vec2(0, d.y) * 2.).rgb; c += 2. * (texture(uSrc, vU + d).rgb + texture(uSrc, vU - d).rgb + texture(uSrc, vU + vec2(d.x, -d.y)).rgb + texture(uSrc, vU + vec2(-d.x, d.y)).rgb); o = vec4(c / 12. * uK.z, 1.); }` },
post: { vs: 'FS', fs: `in vec2 vU; out vec4 o; uniform sampler2D uSrc, uBloom, uLF; uniform vec4 uK, uK2; uniform mat3 uG; void main(){ vec2 u = vU; vec2 c2 = u - .5;
#ifdef FINE
  vec3 g = uG * vec3(u * 2. - 1., 1.); float ht = smoothstep(.30, 1.5, texture(uLF, (g.xy / g.z + vec2(0., .9)) / 88. + .5).r) * uK2.y; u += (vec2(vn(vec2(u.x * 74., u.y * 46. - uCam.w * 5.)), vn(vec2(u.x * 62. + 9., u.y * 40. - uCam.w * 4.3))) - .5) * .0046 * ht;
#endif
  vec3 c = texture(uSrc, u).rgb; c += texture(uBloom, u).rgb * .20; c *= uK.x; float v = dot(c2, c2); c *= 1. - v * .85;
  c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14); c = pow(clamp(c, 0., 1.), vec3(1. / 2.2)); float l = dot(c, vec3(.3, .59, .11)); c = mix(vec3(l), c, 1.10); c = mix(c, c * c * (3. - 2. * c), .28); c = mix(c, vec3(c.r * 1.02, c.g, c.b * .96) + vec3(.012, .004, .016), .8);
  c = mix(c, vec3(.55, .03, .01) * (l + .25), smoothstep(.10, .55, v) * uK.y); c = mix(c, vec3(l) * vec3(1.05, .92, .72), uK.z); c += (h21(gl_FragCoord.xy + fract(uCam.w) * 91.) - .5) * uK2.x; o = vec4(mix(c, vec3(.03, .025, .02), uK.w), 1.); }` },
};
const FLAMEFS = `in vec2 vU; flat in vec4 vF; out vec4 o;
float tongue(vec2 p, float s, float t){ float n = vn(vec2(p.x * 1.7 + s * 17., p.y * 2.1 - t)), m = vn(vec2(p.x * 4.6 - s * 9., p.y * 4.8 - t * 1.9)); float x = p.x + (n - .5) * 1.15 * p.y + (m - .5) * .42 * p.y, w = .52 * pow(max(1. - p.y, 0.), .7) * smoothstep(-.10, .20, p.y) + .012; return 1. - abs(x) / w - p.y * .30 + (m - .5) * 1.05 + (n - .5) * .5; }
void main(){ float t = uCam.w * (1.45 + vF.y * .5) + vF.y * 31.; vec2 p = vec2((vU.x - .5) * 2.3, vU.y); float s = vF.y, side = s > .5 ? 1. : -1.; float d = max(tongue(vec2(p.x + .28 * side, p.y * 1.02), s, t), tongue(vec2(p.x * 1.25 - .52 * side, p.y * (1.35 + .4 * fract(s * 9.))), s + .37, t * 1.13)); d = max(d, tongue(vec2(p.x * .62, p.y * 2.1), s + .71, t * .8) - .12);
  float edge = smoothstep(1., .72, abs(vU.x - .5) * 2.), a = smoothstep(.0, .34, d) * edge * smoothstep(0., .10, vU.y) * smoothstep(1., .85, vU.y); if (a < .012) discard;
  float k = clamp(d * .72 + (1. - vU.y) * .30 - .06, 0., 1.35); vec3 c = mix(vec3(.30, .020, .002), vec3(.95, .165, .012), smoothstep(.04, .42, k)); c = mix(c, vec3(1.65, .58, .07), smoothstep(.40, .82, k)); c = mix(c, vec3(1.95, 1.15, .32), smoothstep(.86, 1.25, k)); a *= min(1., vF.x * 1.9) * vF.w; o = vec4(c * a, a * mix(.88, .62, vU.y)); }`;
const FSVS = `out vec2 vU; void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vU = p; gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
function startPrograms() { for (const k in SHADERS) if (!(k.startsWith('ao') && !Q.ao)) program(k, SHADERS[k].vs === 'FS' ? FSVS : SHADERS[k].vs, SHADERS[k].fs === 'FLAME' ? FLAMEFS : SHADERS[k].fs); }
