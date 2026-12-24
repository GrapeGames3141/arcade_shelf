// All GLSL. Rules learned on Windows: small shaders, one output each, no shadow comparison in vertex shaders.
const NEARZ = '.02';   // your own ship lives in the first 2% of the depth range
const G_DEPTH = `
uniform sampler2D uDepth;
float zOf(float d){ bool n = d < ${NEARZ}; float q = (n ? d / ${NEARZ} : (d - ${NEARZ}) / (1. - ${NEARZ})) * 2. - 1.; vec2 k = n ? uNF.zw : uNF.xy; return 2. * k.y * k.x / (k.y + k.x - q * (k.y - k.x)); }
float sceneZ(vec2 uv){ return zOf(textureLod(uDepth, uv, 0.).r); }
vec3 rayOf(vec2 uv){ vec2 q = uv * 2. - 1.; return uCF.xyz + uCR.xyz * q.x * uCR.w + uCU.xyz * q.y * uCU.w; }
`;
const G_SHADOW = `
uniform sampler2DShadow uShM; uniform float uNear;
float sunSh(vec3 p, vec3 n){
  vec2 off = vec2(0.); vec3 q; // your own ship has a shadow box of its own; everything else uses the near and the wide one
  if (uNear > .5) { q = (uSh[0] * vec4(p + n * uShB.x * 1.6, 1.)).xyz; if (max(abs(q.x), abs(q.y)) > .97 || abs(q.z) > 1.) return 1.; }
  else { q = (uSh[1] * vec4(p + n * uShB.y * 1.6, 1.)).xyz; if (max(abs(q.x), abs(q.y)) < .97 && abs(q.z) < 1.) off = vec2(.5, 0.);
    else { q = (uSh[2] * vec4(p + n * uShB.z * 1.6, 1.)).xyz; if (max(abs(q.x), abs(q.y)) > .97 || abs(q.z) > 1.) return 1.; off = vec2(0., .5); } }
  vec2 uv = (q.xy * .5 + .5) * .5 + off; float z = q.z * .5 + .5, tx = .5 / uOpt.y, s = 0., n0 = uOpt.x, a = ign(gl_FragCoord.xy) * 6.2831;
  for (int i = 0; i < 16; i++) { float f = float(i); if (f >= n0) break; float r = sqrt((f + .5) / n0) * tx * (n0 > 6. ? 2.3 : 1.3), t = f * 2.399963 + a; s += textureLod(uShM, vec3(uv + vec2(cos(t), sin(t)) * r, z), 0.); }
  return s / n0; }
`;
const G_LIGHT = `
uniform samplerCube uEnv;
float ggx(float nh, float a){ float a2 = a * a, d = nh * nh * (a2 - 1.) + 1.; return a2 / (PI * d * d); }
float vis(float nl, float nv, float a){ float k = a * .5; return .25 / ((nl * (1. - k) + k) * (nv * (1. - k) + k)); }
vec3 shade(vec3 p, vec3 n, vec3 ng, vec3 V, vec3 alb, float rough, float metal, float ao, float sh){
  float nv = max(dot(n, V), .04); vec3 F0 = mix(vec3(.045), alb, metal), dif = alb * (1. - metal);
  vec3 dx = dFdx(n), dy = dFdy(n); float a = max(rough * rough, .02); a = sqrt(min(1., a * a + min(.16, .55 * (dot(dx, dx) + dot(dy, dy)))));
  vec3 L = uSunD.xyz, H = normalize(L + V); float nl = max(dot(n, L), 0.), nh = max(dot(n, H), 0.), vh = max(dot(V, H), 0.);
  vec3 F = F0 + (1. - F0) * pow(1. - vh, 5.); float g = smoothstep(-.02, .12, dot(ng, L)), a2 = min(1., a * 1.9 + .22);
  vec3 c = (dif / PI + F * (ggx(nh, a) * vis(nl, nv, a) * .8 + ggx(nh, a2) * vis(nl, nv, a2) * .45)) * uSunC.rgb * nl * sh * g * (1. - .45 * uNear);
  float pl = max(dot(n, uPlD.xyz) * .6 + .4, 0.); c += dif * uPlC.rgb * pl * pl * ao;
  vec3 irr = textureLod(uEnv, n, 5.2).rgb * uMisc.x + mix(uAmbD.rgb, uAmbU.rgb, n.y * .5 + .5); c += dif * irr * ao;
  vec3 Fr = F0 + (max(vec3(1. - rough), F0) - F0) * pow(1. - nv, 5.); vec3 rf = reflect(-V, n); c += (textureLod(uEnv, rf, rough * 6.).rgb * uMisc.x * 2.2 + mix(uAmbD.rgb, uAmbU.rgb, rf.y * .5 + .5) * 1.5 + uPlC.rgb * pow(max(dot(rf, uPlD.xyz) * .5 + .5, 0.), 3.) * .5) * Fr * ao;
  int N = int(uOpt.z); for (int i = 0; i < ${NLT}; i++) { if (i >= N) break; vec3 l = uLP[i].xyz - p; float d2 = dot(l, l), r = uLP[i].w, k = 1. - d2 / (r * r); if (k <= 0.) continue; l *= inversesqrt(d2 + 1e-4); float w = max(dot(n, l) * .82 + .18, 0.), at = k * k / (1. + 18. * d2 / (r * r)); vec3 h = normalize(l + V); c += uLC[i].rgb * at * (dif * w * .32 + F0 * pow(max(dot(n, h), 0.), 4. / (a + .04)) * w * .5 / (a + .1)); }
  return c; }
vec3 haze(vec3 c, float d){ return mix(c, uHaze.rgb, 1. - exp(-d * uHaze.w)); }
`;
// A long piece of tunnel or gorge can be bent into an arc: uBend = curvature, direction it bends towards
const G_BEND = `uniform vec4 uBend;
vec3 bendP(vec3 p){ if (uBend.x == 0.) return p; float a = uBend.x * p.z, s = sin(a), h = sin(a * .5), b = dot(p.xy, uBend.yz); return vec3(p.xy + uBend.yz * (2. * h * h / uBend.x + b * (cos(a) - 1.)), s / uBend.x - b * s); }
vec3 bendN(vec3 n, float z){ if (uBend.x == 0.) return n; float a = uBend.x * z, c = cos(a), s = sin(a), b = dot(n.xy, uBend.yz); return vec3(n.xy + uBend.yz * (b * (c - 1.) + n.z * s), n.z * c - b * s); }
`;
const SURF_VS = `
layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in vec2 aUV; layout(location=3) in vec4 aC; layout(location=4) in uvec4 aM;
layout(location=7) in vec4 iA; layout(location=8) in vec4 iB; layout(location=9) in vec4 iC; layout(location=10) in vec4 iT; layout(location=11) in vec4 iE;
uniform float uNear; out vec3 vP; out vec3 vN; out vec3 vT; out vec2 vUV; out vec4 vC; out vec3 vL; flat out uvec4 vM; flat out vec4 vI; flat out vec4 vE;
${G_BEND}vec3 tr(vec3 v){ return vec3(dot(iA.xyz, v), dot(iB.xyz, v), dot(iC.xyz, v)); }
void main(){
  vL = aP; vP = tr(bendP(aP)) + vec3(iA.w, iB.w, iC.w); vec3 n = aN.xyz; float c = floor(aN.w * 127. + .5);
  vec3 ax = c < .5 ? vec3(0,0,1) : c < 1.5 ? vec3(0,0,-1) : c < 2.5 ? vec3(1,0,0) : c < 3.5 ? vec3(-1,0,0) : c < 4.5 ? vec3(0,1,0) : vec3(0,-1,0);
  vN = tr(bendN(n, aP.z)); vT = tr(bendN(ax - n * dot(ax, n), aP.z)); vUV = aUV; vC = vec4(aC.rgb * aC.rgb, aC.a); vM = aM; vI = iT; vE = iE;
  gl_Position = (uNear > .5 ? uVPn : uVP) * vec4(vP, 1.); }`;
// Hull metal: painted plates with worn edges, lit windows, hot grilles, and burns that spread as a ship is shot up.
const SURF_FS = `
in vec3 vP; in vec3 vN; in vec3 vT; in vec2 vUV; in vec4 vC; in vec3 vL; flat in uvec4 vM; flat in vec4 vI; flat in vec4 vE; out vec4 o;
uniform sampler2DArray uNrm, uMat; uniform sampler3D uN3;
${G_SHADOW}${G_LIGHT}
void main(){
  float dist = length(vP), lay = float(vM.x); vec3 V = -vP / dist, N = normalize(vN), T = normalize(vT - N * dot(N, vT)), B = cross(N, T); uint fl = vM.w;
  vec4 a = texture(uNrm, vec3(vUV, lay)), m = texture(uMat, vec3(vUV, lay)); vec2 s = (a.xy - .5) * 4.;
  float near = clamp(1.4 - dist * uOpt.w, 0., 1.); vec4 d = texture(uNrm, vec3(vUV * (lay > 5.5 ? 3.1 : 9.3) + .37, 6.)); s += (d.xy - .5) * 1.7 * near; float br = texture(uMat, vec3(vUV * vec2(1.3, 15.) + .11, 6.)).g - .5; s.y += br * .22 * near;
  vec3 n = normalize(N + T * s.x + B * s.y); float ao = vC.a * mix(1., a.z, .85), glow = float(vM.y) / 255.; glow = glow * glow * 64.;
  float sh = float(vM.z >> 4u) / 15., me = float(vM.z & 15u) / 15., wear = (fl & 8u) != 0u ? 1. : (fl & 128u) != 0u ? 0. : clamp(m.a * 1.5 + (d.w - .5) * near * .3, 0., 1.);
  vec3 paint = vC.rgb * vI.rgb * (m.r * 2.); vec3 alb = mix(mix(paint, paint * 1.7 + .035, me), mix(vec3(.58, .56, .54), vC.rgb * 1.5 + .06, (fl & 8u) != 0u ? 1. : 0.), wear);
  float rough = clamp((m.g + br * .18 * near) * mix(1.30, .42, sh) - wear * .10, .13, 1.), metal = max(me, wear * .92); vec3 em = vec3(0.);
  if ((fl & 1u) != 0u) { float bl = (fl & 64u) != 0u ? step(.5, fract(uCF.w * .8 + vL.z * .01)) : 1.; em = vC.rgb * glow * bl * vE.x; alb *= .2; }
  else if ((fl & 16u) != 0u) { float h = h21(floor(vUV * 4.) + 7.), w = h21(floor(vUV * 16.) + 3.); vec3 c = vE.w < .5 ? mix(vec3(1., .78, .48), vec3(.62, .84, 1.), step(.72, h)) : mix(vec3(1., .40, .12), vec3(1., .20, .06), h); float on = step(w, vE.x * 1.02) * (vE.x > .98 ? 1. : step(.35, fract(uCF.w * 7. * h + h * 9.))); em = c * m.b * m.b * glow * on * (.45 + h); }
  else if ((fl & 4u) != 0u) em = mix(vec3(1., .16, .03), vec3(1., .55, .20), clamp(m.b * glow * vE.y * .10, 0., 1.)) * m.b * glow * (.25 + vE.y) * vE.x;
  else if (m.b > .02 && lay < 3.) em = (vE.w < .5 ? vec3(.5, .85, 1.) : vec3(1., .35, .1)) * m.b * 2.2 * vE.x;
  if ((fl & 32u) != 0u) { float f = texture(uN3, vL * .11 + vec3(0., uCF.w * .13, 0.)).r; em += mix(vec3(1., .10, .01), vec3(1., .5, .16), f) * m.b * smoothstep(.35, .8, f) * 26. * vE.y; rough = .95; metal = 0.; }
  if (vE.z > .004) { vec3 q = vL * .021; float f = texture(uN3, q).r * .62 + texture(uN3, q * 3.7).g * .38, t = 1.02 - vE.z * .82, b = smoothstep(t - .05, t + .07, f); alb *= mix(1., .16, b); rough = mix(rough, .96, b); metal *= 1. - b; float k = texture(uN3, q * 11. + uCF.w * .03).g, e = b * (1. - b) * 4.; em = em * (1. - b) + vec3(1., .20, .035) * (e * smoothstep(.45, .8, k) * 8. + b * smoothstep(.74, .92, k) * 2.2) * vE.x; }
  vec3 c = shade(vP, n, N, V, alb, rough, metal, ao, sunSh(vP, N)) + em * vI.w; o = vec4(min(haze(c, dist), vec3(900.)), 1.); }`;
// Asteroids and ice, textured from three sides
const ROCK_FS = `
in vec3 vP; in vec3 vN; in vec3 vT; in vec2 vUV; in vec4 vC; in vec3 vL; flat in uvec4 vM; flat in vec4 vI; flat in vec4 vE; out vec4 o;
uniform sampler2DArray uNrm, uMat; uniform sampler3D uN3;
${G_SHADOW}${G_LIGHT}
// layered cliffs: beds of different hardness with a lip under each, cut by upright cracks. Returns height and shade
vec2 beds(vec3 p){ float z = p.z / 130., wv = textureLod(uN3, vec3(p.x * .004, p.y * .003, z), 0.).r * 1.5, y = p.y / 7.3 + wv, i = floor(y), f = y - i, y2 = p.y / 2.1 + wv * 3.1 + h11(i) * 3., f2 = fract(y2); float hd = h11(i + 7.), hd2 = h11(floor(y2) + 31.), jt = textureLod(uN3, vec3(p.x * .010 + i * .13, p.y * .004, z * 5. + i * .37), 0.).r, ck = smoothstep(.10, .0, abs(jt - .5)) * .8; return vec2(hd * 1.5 * smoothstep(0., .16, f) * smoothstep(1., .93, f) + hd2 * .55 * smoothstep(0., .22, f2) * smoothstep(1., .86, f2) - ck * .9, .62 + hd * .5 + hd2 * .22 - ck * .45); }
void main(){
  float dist = length(vP); vec3 V = -vP / dist, N = normalize(vN), w = pow(abs(normalize(cross(dFdx(vL), dFdy(vL)))), vec3(4.)); w /= w.x + w.y + w.z; vec3 q = vL * vE.x * .055;
  vec4 a = texture(uNrm, vec3(q.zy, 7.)) * w.x + texture(uNrm, vec3(q.xz, 7.)) * w.y + texture(uNrm, vec3(q.xy, 7.)) * w.z, b = texture(uNrm, vec3(q.zy * 5.3, 7.)) * w.x + texture(uNrm, vec3(q.xz * 5.3, 7.)) * w.y + texture(uNrm, vec3(q.xy * 5.3, 7.)) * w.z; float al = texture(uMat, vec3(q.xy * 1.7 + q.z, 7.)).r;
  vec3 T = normalize(cross(N, abs(N.y) > .9 ? vec3(1, 0, 0) : vec3(0, 1, 0))), B = cross(N, T); vec2 s = (a.xy - .5) * 3.6 + (b.xy - .5) * 2.; vec3 n = normalize(N + T * s.x + B * s.y); float bd = 1.;
  if (vE.z > .5) { vec2 h = beds(vL); vec3 px = dFdx(vP), py = dFdy(vP), r1 = cross(py, N), r2 = cross(N, px); float dt = dot(px, r1), st = (1. - smoothstep(.45, .85, abs(N.y))) * clamp(2.2 - dist * .0022, .25, 1.) * 1.5; vec3 g = sign(dt) * (dFdx(h.x) * r1 + dFdy(h.x) * r2) * st; g *= min(1., 2.2 * abs(dt) / (length(g) + 1e-6)); n = normalize(abs(dt) * n - g); bd = mix(1., h.y, st * .6); }
  vec3 alb = vC.rgb * vI.rgb * (.45 + al * 1.1) * bd; float ice = vE.y, ao = vC.a * mix(1., a.z * b.z, .8); alb = mix(alb, vec3(.55, .68, .75) * (.6 + al * .6), ice);
  vec3 c = shade(vP, n, N, V, alb, mix(.94, .32, ice), 0., ao, sunSh(vP, N)); c += ice * vec3(.12, .3, .4) * pow(max(0., 1. - dot(n, V)), 2.) * .5 * uSunC.rgb * .1; o = vec4(min(haze(c, dist), vec3(900.)), 1.); }`;
const SHAD_VS = `layout(location=0) in vec3 aP; layout(location=7) in vec4 iA; layout(location=8) in vec4 iB; layout(location=9) in vec4 iC; uniform mat4 uL; ${G_BEND} void main(){ vec4 p = vec4(bendP(aP), 1.); gl_Position = uL * vec4(dot(iA, p), dot(iB, p), dot(iC, p), 1.); }`;
const SHAD_FS = `out vec4 o; void main(){ o = vec4(1.); }`;
// Painted signs multiply the lit plate under them, so they keep its light, shadow and relief
const MARK_FS = `in vec3 vP; in vec3 vN; in vec3 vT; in vec2 vUV; in vec4 vC; in vec3 vL; flat in uvec4 vM; flat in vec4 vI; flat in vec4 vE; out vec4 o; uniform sampler2D uSign;
void main(){ float a = texture(uSign, vUV).r * clamp(2. - length(vP) * .0011, 0., 1.) * clamp(1. - vE.z * 1.4, 0., 1.); o = vec4(mix(vec3(1.), vC.rgb * 8., a), 1.); }`;
// Running lights: one instanced list per ship class
const LAMP_VS = `layout(location=0) in vec4 aP; layout(location=1) in vec4 aC; uniform vec4 uA, uB, uC, uPw; out vec2 vQ; out vec3 vC; ${G_BEND}
void main(){ vec2 q = vec2[6](vec2(-1,-1), vec2(1,-1), vec2(1,1), vec2(-1,-1), vec2(1,1), vec2(-1,1))[gl_VertexID]; vec4 p = vec4(bendP(aP.xyz), 1.); vec3 P = vec3(dot(uA, p), dot(uB, p), dot(uC, p)); float d = length(P), s = aP.w * uPw.z, mn = d * uVw.w * uCU.w * 2.6, k = min(1., s / mn);
  float ph = aC.w, bl = ph < .5 ? 1. : pow(max(0., sin(uCF.w * (1.6 + ph * .23) + ph * 2.1 + float(gl_InstanceID) * .35)), 10.) * 1.6; vC = aC.rgb * k * k * bl * uPw.x * step(h11(float(gl_InstanceID) + 3.), uPw.x + .02); vQ = q; s = max(s, mn) * 3.2; P -= P / d * min(s * .6, d * .2);
  gl_Position = uVP * vec4(P + (uCR.xyz * q.x + uCU.xyz * q.y) * s, 1.); if (d < 3. || uPw.x < .02) gl_Position = vec4(2., 2., 2., 1.); }`;
const LAMP_FS = `in vec2 vQ; in vec3 vC; out vec4 o; void main(){ float r = dot(vQ, vQ); if (r > 1.) discard; o = vec4(vC * (exp(-r * 42.) * 26. + exp(-r * 6.) * .9 * (1. - r)), 0.); }`;

// ---------- sky ----------
const SKY_VS = `out vec3 vD; void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2. - 1.; vD = uCF.xyz + uCR.xyz * p.x * uCR.w + uCU.xyz * p.y * uCU.w; gl_Position = vec4(p, 1., 1.); }`;
const G_SKY = `uniform samplerCube uSky, uSkyZ, uSkyB, uSkyZB; uniform vec4 uPar, uParB;
vec3 slide(samplerCube Z, vec3 d, vec3 o){ vec3 q = d; float b = dot(o, d), c = dot(o, o); for (int i = 0; i < 4; i++) { float z = textureLod(Z, q, 0.).r; q = normalize(o + d * (-b + sqrt(max(b * b - c + z * z, 1e-6)))); } return q; }
vec3 skyAt(vec3 d){ vec3 c = textureLod(uSky, slide(uSkyZ, d, uPar.xyz), 0.).rgb; if (uPar.w < 1.) c = mix(textureLod(uSkyB, slide(uSkyZB, d, uParB.xyz), 0.).rgb, c, uPar.w); return c; }
`;
const SKY_FS = `in vec3 vD; out vec4 o; ${G_SKY} uniform float uSunK; uniform vec3 uSunS;
void main(){ vec3 d = normalize(vD), c = skyAt(d) * uMisc.y; float m = dot(d, uSunS), a = acos(clamp(m, -1., 1.)), s = uSunD.w; c += uSunK * (uSunC.rgb * (smoothstep(s * 1.04, s * .96, a) * 90. + .55 * exp(-a / (s * 1.6)) * 7. + .020 / (1. + a * a * 340.) + .012 * exp(-a * 7.))); o = vec4(c, 1.); }`;
const STAR_VS = `layout(location=0) in vec4 aP; layout(location=1) in vec4 aC; uniform samplerCube uSkyZ; out vec2 vQ; out vec3 vC; flat out float vK; void main(){ vec2 q = vec2[6](vec2(-1,-1), vec2(1,-1), vec2(1,1), vec2(-1,-1), vec2(1,1), vec2(-1,1))[gl_VertexID]; vQ = q; vK = aC.w; float T = textureLod(uSkyZ, aP.xyz, 0.).g; vC = aC.rgb * (vK > .5 ? mix(1., T, .35) : T * T); vec4 c = uVP * vec4(aP.xyz * 100., 1.); float s = aP.w * max(1., uVw.y / 900.) * (vK > .5 ? .62 / uCU.w : 1.); c.xy += q * s * 2. * uVw.zw * c.w; gl_Position = vec4(c.xy, c.w * .999999, c.w); }`;
// a point, or a giant with the telescope's pattern: six long spikes, two short ones across, beaded with colour
const STAR_FS = `in vec2 vQ; in vec3 vC; flat in float vK; out vec4 o; float sp(vec2 p, float a, float w){ float c = cos(a), s = sin(a), x = abs(p.x * c + p.y * s), y = abs(-p.x * s + p.y * c); return exp(-y * w / (.30 + x * .5)) * pow(max(0., 1. - x), 1.7) / (.10 + x * 1.5); }
void main(){ float r = length(vQ); if (r > 1.) discard; if (vK < .5) { o = vec4(vC * (exp(-r * r * 7.) + .05 * (1. - r)), 0.); return; }
  float s = sp(vQ, 1.5708, 74.) + sp(vQ, .5236, 74.) + sp(vQ, -.5236, 74.), h = sp(vQ * 1.9, 0., 60.) * .8; float bd = .72 + .28 * sin(r * 95.); vec3 pr = vec3(1., .92 + .10 * sin(r * 34. + 2.), .95 + .16 * sin(r * 34. + 4.)); o = vec4(vC * ((s + h) * .20 * bd * pr + exp(-r * r * 1500.) * 9. + exp(-r * r * 260.) * .7 + exp(-r * 11.) * .10 * (1. - r)) + vec3(1.) * exp(-r * r * 2600.) * 8. * min(1., dot(vC, vec3(.4))), 0.); }`;
const CUBE_VS = `out vec3 vD; uniform vec3 uFz, uFx, uFy; void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2. - 1.; vD = uFz + uFx * p.x + uFy * p.y; gl_Position = vec4(p, 0., 1.); }`;
const G_N3 = `uniform sampler3D uN3;
vec4 n3(vec3 p){ p = mat3(.36, .48, -.8, -.8, .6, 0., .48, .64, .6) * p * 64. + .5; vec3 i = floor(p), f = p - i; f = f * f * f * (f * (f * 6. - 15.) + 10.); return textureLod(uN3, (i + f - .5) / 64., 0.); }
`;
// Nebulae in the manner of the Webb telescope's pictures, painted in layers:
//  haze: deep background, soft blue-grey gas, the glow inside a cavity.  dust: opaque clouds eaten away by a star cluster, crisp and rim-lit
//  on the side that faces it, with pillars pointing at it.  web: knotted filaments of an exploded star.
const G_FBM = `float fbm(vec3 p){ return n3(p).r * .50 + n3(p * 2.13 + 1.7).r * .25 + n3(p * 4.57 + 4.1).g * .15 + n3(p * 11.3 + 2.6).g * .10; }
`;
// uK: 7 middle of the cloud + reach; 0 deep colour + star dust; 1 haze colour + amount; 2 second haze + amount; 3 glow colour + size; 4 band normal + width; 5 band colour + amount; 6 centre of the glow + seed
const HAZE_FS = `in vec3 vD; out vec4 o; uniform vec4 uK[8]; ${G_N3}${G_FBM}
void main(){ vec3 d = normalize(vD), s = vec3(uK[6].w, uK[6].w * 1.7, uK[6].w * .6); vec3 w = n3(d * .38 + s).rgb - .5, w2 = n3(d * 1.05 + w * .4 + s.zxy).rgb - .5; vec3 p = d * .66 + w * .42 + w2 * .10 + s; float a = fbm(p), b = fbm(p * 1.55 + w2 * .22 + 3.1), big = n3(d * .33 + s * 2.1).r;
  float silk = 1. - abs(n3(p * vec3(1.6, 3.4, 1.6) + w2 * .4).r - .5) * 2.; silk = pow(silk, 6.) * smoothstep(.35, .65, b); float band = exp(-pow(dot(d, normalize(uK[4].xyz)) / uK[4].w, 2.));
  float near = 1. - acos(clamp(dot(d, normalize(uK[7].xyz)), -1., 1.)) / uK[7].w, in_ = smoothstep(-.05, .75, near + (big - .5) * 1.1); vec3 c = uK[0].rgb * (.5 + a); float h = in_ * smoothstep(.40, .78, a * .62 + big * .38 + band * .10); c += uK[1].rgb * h * (.30 + b * .95 + silk * .55) * uK[1].w; float h2 = in_ * smoothstep(.46, .74, b * .55 + n3(d * .5 + s.yzx + w * .3).r * .45 + band * .06); c = mix(c, uK[2].rgb * (.35 + a * 1.1 + silk * .5), clamp(h2 * uK[2].w, 0., .92)); c += uK[5].rgb * band * (.30 + b * 1.3) * uK[5].w;
  float th = acos(clamp(dot(d, normalize(uK[6].xyz)), -1., 1.)) / uK[3].w; c += uK[3].rgb * (exp(-th * th * 2.2) * (.35 + b * 1.1) + exp(-th * th * 24.) * .9);
  float st = 0.; vec3 g = d * 170.; for (int i = 0; i < 3; i++) { vec3 q = floor(g), u = fract(g) - .5; float r = h31(q + float(i) * 31.); vec3 j = vec3(h31(q + 1.7), h31(q + 5.1), h31(q + 9.3)) - .5; st += step(.955 - band * .03, r) * exp(-dot(u - j * .6, u - j * .6) * 260.) * (.22 + pow(h31(q + 2.2), 4.) * 4.5); g *= 1.7; }
  c += mix(vec3(1., .82, .62), vec3(.62, .80, 1.), h31(floor(d * 90.))) * st * uK[0].w; o = vec4(max(c, 0.), 1.); }`;
// uN: 0 star cluster direction + cavity radius; 1 middle of the cloud + reach; 2 rim colour + strength; 3 lit colour + strength; 4 deep colour + opacity; 5 seed, isotropic scale, angular scale, softness; 6 pillar height, roughness, texture, backlight; 7 thin-edge colour + bias
const DUST_FS = `in vec3 vD; out vec4 o; uniform vec4 uN[8]; ${G_N3}
float dens(vec3 d, vec3 S){ float c = dot(d, S), th = acos(clamp(c, -.9999, .9999)), sd = uN[5].x; vec3 r = normalize(d - S * c + 1e-5), w = n3(d * .8 + sd).rgb - .5, w2 = n3(d * 2.3 + w * .8 + sd * 1.3).rgb - .5; float af = uN[5].z, f = uN[5].y;
  float ray = n3(r * af + th * .20 + w2 * .13 + sd).r * .66 + n3(r * af * 2.6 + th * .45 + w2 * .16 + sd).g * .34; vec3 p = d * f + w * .55 + w2 * .16 + sd; float iso = n3(p).r * .68 + n3(p * 2.2 + w2 * .25).r * .23 + n3(p * 5.1 + 1.1).g * .09;
  float m = 1. - acos(clamp(dot(d, normalize(uN[1].xyz)), -1., 1.)) / uN[1].w, D = min(th - uN[0].w, .34) * 1.5 + (ray - .5) * uN[6].x + (iso - .5) * uN[6].y + clamp(m, -2., .75) * 1.05 + uN[7].w - max(0., .22 - th) * 3.; float e = exp(-abs(D) * 9.);
  return D + ((n3(p * 9.7 + 2.3).g - .5) * .15 + (n3(p * 23. + 5.3).g - .5) * .09) * (e * .9 + .03); }
void main(){ vec3 d = normalize(vD), S = normalize(uN[0].xyz); float c = dot(d, S), th = acos(clamp(c, -.9999, .9999)); vec3 r = normalize(d - S * c + 1e-5), sdv = normalize(cross(r, d)); float D0 = dens(d, S); if (D0 < -.05) discard;
  float D1 = dens(normalize(d - r * .009), S), D2 = dens(normalize(d - r * .050 + sdv * .018), S), D3 = dens(normalize(d - r * .13 - sdv * .05), S); float rim = clamp((D0 - D1) * 15., 0., 1.5), mid = clamp((D0 - D2) * 3.4 + .22, 0., 1.), big = clamp((D0 - D3) * 1.7 + .30, 0., 1.);
  float al = smoothstep(-.012, uN[5].w, D0), deep = smoothstep(.0, .70, D0); vec3 w = n3(d * 1.7 + uN[5].x).rgb - .5, q = r * uN[5].z * 1.15 + d * uN[5].y * .8 + th * .55 + w * .85; float t1 = 1. - abs(n3(q).g - .5) * 2., t2 = 1. - abs(n3(q * 2.6 + w + 1.9).g - .5) * 2., t3 = 1. - abs(n3(q * 6.3 + 4.9).g - .5) * 2., silk = pow(t1 * .46 + t2 * .34 + t3 * .20, 5.); float bl = exp(-max(0., th - uN[0].w) * uN[6].w), hue = n3(d * uN[5].y * .9 + 7.1 + w * .6).r;
  vec3 lit = mix(uN[3].rgb, uN[3].rgb * vec3(1.02, .62, .42), smoothstep(.40, .66, hue)), dk = mix(uN[4].rgb, uN[4].rgb * vec3(.55, .45, .50), smoothstep(.45, .7, n3(q * .45 + 3.3).r)); vec3 col = mix(uN[7].rgb, dk, deep) * (.45 + big * .9); col += lit * uN[3].w * (mid * mid * .75 + big * .35 + silk * uN[6].z * (.25 + mid)) * (.22 + bl * .95); col += uN[2].rgb * uN[2].w * rim * exp(-max(D0, 0.) * 7.) * (.20 + bl * 1.2) * (.7 + silk);
  float ex = .72 + .28 * smoothstep(.05, .4, D0 + silk * .3); o = vec4(max(col, 0.) * al * mix(1., ex, 1. - uN[4].w * .6), al * ex * uN[4].w); }`;
// uW: 0 centre + radius; 1 web colour + strength; 2 knot colour + strength; 3 inner glow colour + strength; 4 seed, shell width, scale, squash; 5 axis; 6 outer shell colour + strength
// A nebula with real depth: a bank of gas and dust marched through as a solid volume. The bright skin faces the star that lights it.
// It is painted into the sky from where the ship is, again and again as she flies, together with a picture of how far away each part is;
// the sky shader uses that to slide near gas past far gas between paintings.
// uN: 0 middle + radius; 1 star + size of the hollow it has blown; 2 lit skin + strength; 3 inner glow + strength; 4 dust + how solid; 5 seed, grain, stretch away from the star, amount;
//     6 big, middle, fine relief, steepness; 7 second gas colour + share; 8 steam coming off the skin + strength; 9 reach of the starlight, shadow strength, shell (1 = a hollow bubble), softness. uO: where the ship is
const G_NEB = `uniform vec4 uN[10]; uniform vec3 uO; uniform float uSt;
float field(vec3 p, bool fine, out vec3 n, out float r){ vec3 q = p - uN[1].xyz; r = length(q); n = q / r; vec3 u = n * uN[5].z + p * uN[5].y + uN[5].x; vec4 A = n3(u * .52); float b = n3(u * 1.43 + (A.rgb - .5) * .42 + 2.7).r, m = length(p - uN[0].xyz) / uN[0].w, e = r - uN[1].w; e = mix(e, min(e, uN[9].z - e), step(.001, uN[9].z));
  float d = e * uN[6].w + (A.r - .5) * uN[6].x + (b - .5) * uN[6].y - m * m * m * .7 - smoothstep(.62, 1., m) * 2.6 + uN[5].w; if (fine) d += (n3(u * 4.3 + (b - .5) * .8).g - .5) * uN[6].z + (n3(p * uN[5].y * 13. + b * .6).g - .5) * uN[6].z * .5; return d; }
bool span(vec3 d, out float t0, out float t1){ vec3 C = uN[0].xyz - uO; float R = uN[0].w * 1.12, b = dot(d, C), h = b * b - dot(C, C) + R * R; if (h <= 0.) return false; h = sqrt(h); t0 = max(.03, b - h); t1 = b + h; return t1 > .04; }
`;
const NEB_FS = `in vec3 vD; out vec4 o; ${G_N3}${G_NEB}
void main(){ vec3 d = normalize(vD); float t0, t1; if (!span(d, t0, t1)) discard; float ds = (t1 - t0) / uSt, t = t0 + ds * .8 * ign(gl_FragCoord.xy), Tr = 1.; vec3 col = vec3(0.);
  for (int i = 0; i < 200; i++) { if (t > t1 || Tr < .012) break; vec3 p = d * t + uO, n; float r, f = field(p, true, n, r), dt = ds * mix(.42, 2.4, smoothstep(.02, .55, -f)); t += dt; if (f < -.42) continue; float rho = smoothstep(0., uN[9].w, f), st = exp(min(f, 0.) * 8.) * (1. - rho * .8);
    vec3 nn; float rr, s1 = field(p - n * .022, false, nn, rr), s2 = field(p - n * .070, false, nn, rr), s3 = field(p - n * .18, false, nn, rr), tau = max(s1 + .05, 0.) + max(s2, 0.) * 2.4 + max(s3, 0.) * 3.2, T = exp(-tau * uN[9].y), fo = 1. / (1. + pow(r / uN[9].x, 2.) * 1.6);
    float hue = smoothstep(.38, .64, n3(p * uN[5].y * .45 + 5.1).r) * uN[7].w; vec3 g = mix(uN[3].rgb, uN[7].rgb, hue), e = uN[2].rgb * uN[2].w * rho * T * T * T * 3. + g * uN[3].w * rho * T * 1.4 + uN[4].rgb * rho + uN[8].rgb * uN[8].w * st * T * T; col += Tr * e * fo * dt * 9.; Tr *= exp(-rho * uN[4].w * dt); }
  o = vec4(max(col, 0.), 1. - Tr); }`;
// how far away the gas in each direction is, and how much light from behind gets through
const NEBZ_FS = `in vec3 vD; out vec4 o; uniform float uMain; ${G_N3}${G_NEB}
void main(){ vec3 d = normalize(vD); float t0, t1; if (!span(d, t0, t1)) discard; float dt = (t1 - t0) / 30., t = t0 + dt * .5, Tr = 1., w = 0., z = 0.; for (int i = 0; i < 30; i++) { vec3 n; float r, f = field(d * t + uO, false, n, r), rho = smoothstep(0., uN[9].w, f), k = Tr * (rho + .02 * exp(min(f, 0.) * 7.)); w += k; z += k * t; Tr *= exp(-rho * uN[4].w * dt); t += dt; }
  o = vec4(clamp(z / max(w, 1e-5), .03, 40.), Tr, 0., max(uMain, clamp(w * 1.5, 0., 1.))); }`;
// Gas in the same space as the ships, marched at low resolution every frame. uG: 0 star direction + 1/size; 1 lit colour + thickness; 2 second colour + threshold; 3 dim colour + shadow; 4 where the camera is + seed; 5 near fade from, to, reach, steps
const GAS_FS = `in vec2 vUV; out vec4 o; uniform vec4 uG[6]; ${G_DEPTH}${G_N3}
float gas(vec3 p, bool fine){ vec3 u = p * uG[0].w + uG[4].w; vec4 A = n3(u); float b = n3(u * 3.3 + (A.rgb - .5) * .30 + 1.7).r; float d = A.r * .62 + b * .38; if (fine) d += (n3(u * 12.7 + b * .4).g - .5) * .16; return smoothstep(uG[2].w, uG[2].w + .17, d); }
void main(){ float d0 = textureLod(uDepth, vUV, 0.).r; vec3 ray = rayOf(vUV); float zs = d0 > .99999 ? 1e6 : zOf(d0), len = length(ray), tm = min(zs * len, uG[5].z); vec3 d = ray / len, C = uG[4].xyz; ivec2 q = ivec2(gl_FragCoord.xy) & 3; float j = float(((q.x * 5 + q.y * 10 + q.x * q.y * 3) & 15)) / 16. + .03; float N = uG[5].w, k = pow(uG[5].z / uG[5].x, 1. / N), t = uG[5].x, Tr = 1.; vec3 col = vec3(0.); float mu = dot(d, uG[0].xyz), ph = .34 + .9 * pow(max(mu, 0.), 4.) + 1.6 * pow(max(mu, 0.), 24.);
  if (tm > uG[5].x) for (int i = 0; i < 64; i++) { if (float(i) >= N || Tr < .02) break; float t2 = t * k, s = mix(t, t2, j); if (s > tm) break; float dt = min(t2, tm) - t; vec3 p = C + d * s; float D = gas(p, s < 5000.) * smoothstep(uG[5].x, uG[5].y, s) * smoothstep(uG[5].z, uG[5].z * .55, s); t = t2; if (D < .004) continue; float a = gas(p + uG[0].xyz * 260., false), b = gas(p + uG[0].xyz * 900., false), T = exp(-(a * .9 + b * 1.8 + D * .4) * uG[3].w); vec3 c = mix(uG[1].rgb, uG[2].rgb, smoothstep(.40, .62, n3(p * uG[0].w * .8 + 4.4).r)); float ex = D * uG[1].w * dt * .001, st = 1. - exp(-ex); col += Tr * st * (c * T * ph + uG[3].rgb); Tr *= 1. - st; }
  o = vec4(col, Tr); }`;
// the sixteen different starting points above cancel out over a four by four block
const GASB_FS = `in vec2 vUV; out vec4 o; uniform sampler2D uSrc; ${G_DEPTH}
void main(){ vec2 e = 1. / vec2(textureSize(uSrc, 0)); float z0 = sceneZ(vUV), w = 0.; vec4 c = vec4(0.); for (int y = -1; y < 3; y++) for (int x = -1; x < 3; x++) { vec2 u = vUV + vec2(x, y) * e; float z = sceneZ(u), k = 1. / (.02 + abs(z - z0) / (z0 + z)); c += texelFetch(uSrc, clamp(ivec2(u / e), ivec2(0), textureSize(uSrc, 0) - 1), 0) * k; w += k; } o = c / w; }`;
const GASC_FS = `in vec2 vUV; out vec4 o; uniform sampler2D uSrc; ${G_DEPTH}
void main(){ vec2 S = vec2(textureSize(uSrc, 0)), p = vUV * S - .5, f = fract(p); ivec2 i = ivec2(floor(p)); float z0 = sceneZ(vUV), w = 0.; vec4 c = vec4(0.); for (int k = 0; k < 4; k++) { ivec2 q = clamp(i + ivec2(k & 1, k >> 1), ivec2(0), ivec2(S) - 1); float z = sceneZ((vec2(q) + .5) / S), b = ((k & 1) == 1 ? f.x : 1. - f.x) * (k > 1 ? f.y : 1. - f.y) + .02, g = b / (.012 + abs(z - z0) / (z0 + z)); c += texelFetch(uSrc, q, 0) * g; w += g; } o = c / w; }`;
const WEB_FS = `in vec3 vD; out vec4 o; uniform vec4 uW[8]; ${G_N3}
float rid(vec3 p){ return 1. - abs(n3(p).r - .5) * 2.; } float rig(vec3 p){ return 1. - abs(n3(p).g - .5) * 2.; }
void main(){ vec3 d = normalize(vD), C = normalize(uW[0].xyz), ax = normalize(uW[5].xyz); vec3 q = d - ax * dot(d - C, ax) * uW[4].w; float th = length(q - C), sd = uW[4].x; vec3 w = n3(d * 1.1 + sd).rgb - .5, w2 = n3(d * 3.3 + w * .7 + sd).rgb - .5; vec3 p = d * uW[4].z + w * .55 + w2 * .20 + sd; float R = uW[0].w * (1. + (n3(d * 1.9 + sd * 2.).r - .5) * .55), x = (th - R) / uW[4].y;
  float sh = exp(-x * x), sh2 = exp(-pow((th - R * 1.38) / (uW[4].y * .9), 2.)), a = pow(rid(p), 7.), b = pow(rig(p * 2.1 + w2 * .4), 6.), c = pow(rig(p * 5.2 + 1.3), 5.); float web = a * .9 + b * .7 * (.3 + a) + c * .4 * (.2 + a + b); float cl = smoothstep(.40, .58, n3(d * 2.2 + sd * 1.7).r * .6 + n3(d * 6.3).g * .4);
  float kn = pow(rig(p * 1.5 + 4.4), 5.) * smoothstep(.46, .74, n3(p * 7.7 + 2.).g * .55 + n3(p * 19. + 5.).g * .45) * cl; vec3 col = uW[1].rgb * uW[1].w * web * (sh * .16 + sh2 * 1.0 * smoothstep(.40, .62, n3(d * 1.6 + sd * 2.6).r) + exp(-th * th * 14.) * .5) + uW[2].rgb * uW[2].w * (kn * 4.2 + (b * .9 + c * .5) * cl * .55) * sh; col += vec3(1., .95, .9) * pow(kn * sh, 2.) * uW[2].w * 2.; col += uW[3].rgb * uW[3].w * exp(-pow(th / (uW[0].w * .8), 2.) * 2.) * (.4 + n3(p * .8).r); float os = exp(-pow((th - uW[0].w * 1.62) / .035, 2.)) + exp(-max(0., uW[0].w * 1.62 - th) * 9.) * step(th, uW[0].w * 1.62) * .45; col += uW[6].rgb * uW[6].w * os * (.35 + n3(d * 5. + w).r * 1.1);
  float al = clamp((web * .5 + kn) * sh, 0., .75); o = vec4(max(col, 0.), al); }`;
const G_PLAN = `uniform vec3 uSunS; uniform vec4 uP[8];   // 0 centre (in planet radii) + kind; 1 axis + spin; 2 land; 3 sea + clouds; 4 air + thickness; 5 ring normal + inner; 6 ring colour + outer; 7 city light + seed
vec2 hit(vec3 d, vec3 c, float r){ float b = dot(d, c), q = b * b - dot(c, c) + r * r; return q < 0. ? vec2(-1.) : vec2(b - sqrt(q), b + sqrt(q)); }
`;
const G_RING = `float ringD(float r){ float x = (r - uP[5].w) / (uP[6].w - uP[5].w); if (x < 0. || x > 1.) return 0.; float a = n3(vec3(r * 1.9, .3, .7)).r, b = n3(vec3(r * 7.3, .6, .2)).r, c = n3(vec3(r * 27., .1, .9)).a; float g = smoothstep(.0, .04, x) * smoothstep(1., .9, x); g *= 1. - .92 * smoothstep(.03, .0, abs(x - .62)) ; return g * clamp((a - .28) * 1.5 + (b - .5) * .9 + (c - .5) * .5, 0., 1.); }
`;
const PLAN_FS = `in vec3 vD; out vec4 o; uniform vec4 uSpin; uniform vec3 uLiv; ${G_N3}${G_PLAN}${G_RING}
vec3 roll(vec3 v){ float c = cos(uSpin.w), s = sin(uSpin.w); return v * c - cross(uSpin.xyz, v) * s + uSpin.xyz * dot(uSpin.xyz, v) * (1. - c); }
float clouds(vec3 n){ vec3 w = n3(n * .9 + 2.1).rgb - .5; vec3 p = n * 1.25 + w * .55; p.y *= 1.7; float a = n3(p).r, b = n3(p * 2.9 + w * .7).g, c = n3(p * 8.3).g, e = n3(p * 21.).g; float f = n3(p * 46.).g; return smoothstep(.55, .72, a * .46 + b * .27 + c * .14 + e * .08 + f * .05 + (uP[3].w - .5) * .3); }
void main(){ vec3 d = normalize(vD); vec2 h = hit(d, uP[0].xyz, 1.); if (h.x < 0.) discard; vec3 n = d * h.x - uP[0].xyz, L = uSunS, ax = uP[1].xyz; vec3 bx = normalize(cross(ax, vec3(.31, .2, .9))), nr = roll(n), m = vec3(dot(nr, bx), dot(nr, ax), dot(nr, cross(bx, ax))); float sd = uP[7].w, nl = dot(n, L); vec3 col; float day = smoothstep(-.10, .22, nl), cl = 0.;
  if (uP[0].w < .5) { vec3 w = n3(m * .5 + sd).rgb - .5; float c0 = n3(m * .62 + w * .35 + sd).r * .55 + n3(m * 1.9 + w * .3).r * .25 + n3(m * 6.1).g * .13 + n3(m * 17.).g * .07, land = smoothstep(.505, .525, c0), alt = clamp((c0 - .515) * 5., 0., 1.), arid = n3(m * 1.1 + 4.4).r, ice = smoothstep(.80, .90, abs(m.y) + (c0 - .5) * .6);
    vec3 g = mix(uP[2].rgb, uP[2].rgb * vec3(.42, .62, .40), smoothstep(.42, .60, arid)); g = mix(g, vec3(.30, .25, .20), alt * .8) * (.7 + .7 * n3(m * 13.).g); vec3 s = uP[3].rgb * (.55 + .9 * smoothstep(.44, .515, c0)); vec3 V = -d, H = normalize(L + V); float gl = pow(max(dot(n, H), 0.), 90.) * 1.6 * (1. - land); col = mix(s, g, land); col = mix(col, vec3(.8, .85, .9), ice) * max(nl, 0.) * 1.15 + gl * vec3(1., .85, .6) * step(0., nl);
    cl = clouds(m); float c2 = clouds(normalize(m + vec3(dot(L, bx), dot(L, ax), dot(L, cross(bx, ax))) * .012)), c3 = clouds(normalize(m + vec3(dot(L, bx), dot(L, ax), dot(L, cross(bx, ax))) * .03)); col *= 1. - .55 * c3; float lit = clamp(1. - c2 * .62 + cl * .25, .2, 1.2); col = mix(col, vec3(.95, .96, 1.) * lit * max(nl, 0.) * 1.25, cl * .96);
    float ct = smoothstep(.60, .78, n3(m * 5.3 + 1.1).g) * land, dots = pow(n3(m * 47.).a, 5.) * 5. + pow(n3(m * 23.).g, 6.) * 5.; col += uP[7].rgb * ct * dots * (1. - day) * (1. - cl * .85) * .9; }
  else { float y = m.y + (n3(m * 1.3 + sd).r - .5) * .10; vec3 w = n3(vec3(m.x * 1.2, y * 6., m.z * 1.2) + sd).rgb - .5; float b1 = n3(vec3(.3, y * 1.15 + w.x * .030, .7 + sd)).r, b2 = n3(vec3(.6, y * 4.1 + w.y * .05, .1)).r, sw = n3(vec3(m.x, y * 3., m.z) * 2.6 + w * .5).g; float t = clamp(b1 * .75 + b2 * .35 + (sw - .5) * .35, 0., 1.); col = mix(uP[2].rgb, uP[3].rgb, smoothstep(.35, .70, t)) * (.72 + .55 * b2 + (sw - .5) * .5) * max(nl, 0.) * 1.2; col += uP[7].rgb * smoothstep(.72, .85, sw) * (1. - day) * .3; }
  float rs = 0.; if (uP[6].w > 1.) { vec3 q = n, rn = uP[5].xyz; float k = dot(L, rn), t = -dot(q, rn) / (abs(k) < 1e-3 ? 1e-3 : k); if (t > 0.) rs = ringD(length(q + L * t)); } col *= 1. - rs * .8;
  float rim = 1. - max(dot(n, -d), 0.); vec3 air = uP[4].rgb; col = mix(col, air * day * .95, clamp(pow(rim, 3.2) * 1.15 + .10, 0., 1.) * uP[4].w); vec3 dusk = vec3(1., .42, .16); col += dusk * exp(-pow((nl - .03) / .085, 2.)) * (.10 + pow(rim, 2.) * .6) * uP[4].w * (1. - cl * .3);
  o = vec4(col * uSunC.rgb * .22 * uLiv, 1.); }`;
// The glow of air above the limb, and rings in front of and behind the planet
const AIR_FS = `in vec3 vD; out vec4 o; uniform vec3 uLiv; ${G_N3}${G_PLAN}${G_RING}
void main(){ vec3 d = normalize(vD), C = uP[0].xyz, L = uSunS; vec2 h = hit(d, C, 1.); vec4 c = vec4(0.); float tc = dot(d, C);
  if (h.x < 0. && tc > 0. && uP[4].w > .01) { vec3 q = d * tc - C; float r = length(q), k = (r - 1.) / (.020 * uP[4].w + .004); vec3 n = q / r; float nl = dot(n, L), day = smoothstep(-.22, .25, nl); vec3 a = mix(vec3(1., .40, .14), uP[4].rgb, smoothstep(-.05, .32, nl)); c.rgb = a * (exp(-k * 1.0) * .95 + exp(-k * .30) * .15) * day * 1.1 * uP[4].w * smoothstep(0., .5, tc); c.a = exp(-k * 2.2) * .5 * uP[4].w; }
  if (uP[6].w > 1.) { vec3 rn = uP[5].xyz; float k = dot(d, rn), t = dot(C, rn) / (abs(k) < 1e-4 ? 1e-4 : k); if (t > 0. && (h.x < 0. || t < h.x)) { vec3 p = d * t - C; float D = ringD(length(p)); float sb = dot(p, L), sm = length(p - L * sb), sh = sb < 0. ? mix(.03, 1., smoothstep(.985, 1.03, sm)) : 1.; if (D > .001) { float ph = pow(max(dot(d, L), 0.), 6.); vec3 rc = uP[6].rgb * (.7 + .5 * n3(vec3(length(p) * 11., .4, .4)).r) * (abs(dot(L, rn)) * 1.3 + .22 + ph * 1.5) * sh; float a = clamp(D * 1.15, 0., .96); c.rgb = mix(c.rgb, rc, a); c.a = mix(c.a, 1., a); } } }
  o = vec4(c.rgb * uSunC.rgb * .22 * uLiv, c.a); }`;
const ENV_FS = `in vec3 vD; out vec4 o; uniform samplerCube uSky, uFront; vec3 at(vec3 d){ vec4 f = textureLod(uFront, d, 0.); return textureLod(uSky, d, 0.).rgb * (1. - f.a) + f.rgb; } void main(){ vec3 d = normalize(vD), c = vec3(0.), t = normalize(cross(d, abs(d.y) > .9 ? vec3(1, 0, 0) : vec3(0, 1, 0))), b = cross(d, t); for (int i = 0; i < 12; i++) { float a = float(i) * 2.4, r = sqrt(float(i) + .5) * .010; c += min(at(d + t * cos(a) * r + b * sin(a) * r), vec3(6.)); } o = vec4(c / 12., 1.); }`;

// ---------- effects, drawn after the picture is resolved; they read the depth picture to fade softly into hulls ----------
// Sprites, four vec4: position + size, colour + opacity, stretch axis + spin, (cell, softness, lit smoke, white core)
const SPR_VS = `layout(location=0) in vec4 aP; layout(location=1) in vec4 aC; layout(location=2) in vec4 aX; layout(location=3) in vec4 aD; out vec2 vU; out vec4 vC; flat out vec4 vD; out vec4 vS; out vec3 vR; uniform float uNear;
void main(){ vec2 q = vec2[6](vec2(-1,-1), vec2(1,-1), vec2(1,1), vec2(-1,-1), vec2(1,1), vec2(-1,1))[gl_VertexID]; vec3 P = aP.xyz; float s = aP.w, l = length(aX.xyz), z = max(dot(P, uCF.xyz), .01), mn = z * uVw.w * uCU.w * 1.1, k = 1.; if (s < mn) { k = l > 0. ? s / mn : s * s / (mn * mn); s = mn; } vec3 e;
  if (l > 0.) { vec3 a = aX.xyz / l, v = normalize(P + 1e-5), u = cross(a, v); float ul = length(u); u = ul > 1e-3 ? u / ul : uCU.xyz; float hl = max(l, s); e = a * q.x * hl + u * q.y * s; } else { float c = cos(aX.w), n = sin(aX.w); vec2 r = vec2(q.x * c - q.y * n, q.x * n + q.y * c) * s; e = uCR.xyz * r.x + uCU.xyz * r.y; }
  vec2 cell = vec2(mod(aD.x, 4.), floor(aD.x / 4.)); vU = (cell + clamp(q * .5 + .5, .01, .99)) * .25; vC = aC; vC.rgb *= k; vC.a *= min(1., k * 2.); vD = aD; vR = P + e; vS = (uNear > .5 ? uVPn : uVP) * vec4(vR, 1.); gl_Position = vS; }`;
const SPR_FS = `in vec2 vU; in vec4 vC; flat in vec4 vD; in vec4 vS; in vec3 vR; out vec4 o; uniform sampler2D uSpr; ${G_DEPTH}
void main(){ float z = dot(vR, uCF.xyz), sz = sceneZ(gl_FragCoord.xy * uVw.zw), f = clamp((sz - z) / max(vD.y, .001) + (vD.y <= 0. ? 1. : 0.), 0., 1.); if (sz < z && vD.y <= 0.) discard; if (f <= 0.) discard; vec2 t = texture(uSpr, vU).rg; f *= clamp((z - .4) / (vD.y * .6 + .3), 0., 1.);
  if (vD.z > .5) { float a = t.r * vC.a * f; vec3 c = vC.rgb * (uSunC.rgb * (.10 + t.g * t.g * .62) + textureLod(uSpr, vec2(.5), 9.).r * 0. + uAmbU.rgb + uPlC.rgb * .5); o = vec4(c * a, a); }
  else { vec3 c = (vC.rgb * t.r + vec3(1.) * vD.w * pow(t.r, 5.)) * f; o = vec4(c, t.r * vC.a * f); } }`;
// Fireballs: a sphere of noise marched through, hot inside, cooling to lit smoke. a: centre + radius; b: age 0..1, seed, heat, density; c: tint, stretch
const FIRE_VS = `layout(location=0) in vec4 aP; layout(location=1) in vec4 aQ; layout(location=2) in vec4 aT; flat out vec4 vP; flat out vec4 vQ; flat out vec4 vT; out vec3 vR;
void main(){ vec2 q = vec2[6](vec2(-1,-1), vec2(1,-1), vec2(1,1), vec2(-1,-1), vec2(1,1), vec2(-1,1))[gl_VertexID]; vec3 P = aP.xyz; float d = length(P), r = aP.w; vP = aP; vQ = aQ; vT = aT; vec3 f = P / max(d, 1e-3), u = normalize(cross(f, abs(f.y) > .95 ? vec3(1, 0, 0) : vec3(0, 1, 0))), v = cross(u, f); float k = d > r * 1.02 ? r * d / sqrt(d * d - r * r) : r * 6.; vR = P + (u * q.x + v * q.y) * min(k, r * 6.); gl_Position = uVP * vec4(vR, 1.); }`;
const FIRE_FS = `flat in vec4 vP; flat in vec4 vQ; flat in vec4 vT; in vec3 vR; out vec4 o; uniform sampler3D uN3; uniform float uSteps; ${G_DEPTH}
vec3 hot(float t){ return vec3(1., .30, .055) * smoothstep(0., .55, t) * 1.2 + vec3(1., .62, .22) * smoothstep(.35, 1., t) * 3.4 + vec3(.95, .95, 1.) * smoothstep(.85, 1.7, t) * 16.; }
void main(){ vec3 d = normalize(vR), C = vP.xyz; float R = vP.w, b = dot(d, C), h = b * b - dot(C, C) + R * R; if (h < 0.) discard; h = sqrt(h); float t0 = max(b - h, .2), t1 = min(b + h, sceneZ(gl_FragCoord.xy * uVw.zw) / max(dot(d, uCF.xyz), .05)); if (t1 <= t0) discard;
  float dt = (t1 - t0) / uSteps, t = t0 + dt * ign(gl_FragCoord.xy + vQ.y * 17.), age = vQ.x, a = 0.; vec3 c = vec3(0.), sd = vec3(vQ.y, vQ.y * 1.7, vQ.y * 2.3), L = uSunD.xyz; float th = .30 + age * .42;
  for (int i = 0; i < 16; i++) { if (float(i) >= uSteps || a > .97) break; vec3 p = (d * t - C) / R; float r = length(p); vec3 q = p * (.62 - age * .22) + sd; vec4 n = texture(uN3, q * .5 + p * -.05), m = texture(uN3, q * 1.55 + n.rgb * .16); float f = n.r * .5 + n.b * .25 + m.g * .25; float den = smoothstep(th, th + .22, f + (1. - r) * .62 - .22) * smoothstep(1., .82, r);
    if (den > .003) { float T = vQ.z * (1.15 - age * 1.25) * (.35 + den * .8 + (m.g - .45) * .9 - r * .35); float al = 1. - exp(-den * vQ.w * dt / R * 7.); float s = texture(uN3, (q + L * .09) * .5).r; vec3 sm = vec3(.085, .075, .07) * (uSunC.rgb * clamp(.62 - (s - n.r) * 3.2 + dot(p, L) * .35, .04, 1.) * .5 + uAmbU.rgb); vec3 e = hot(max(T, 0.)) * vT.rgb * vQ.z; c += (1. - a) * al * (sm + e); a += (1. - a) * al; } t += dt; }
  o = vec4(c, a * mix(1., .75, age)); }`;
// Scorch marks and molten holes, pressed onto whatever surface the depth picture shows. a: centre + radius; b: normal + depth; c: seed, heat, char, kind
const DEC_VS = `layout(location=0) in vec4 aP; layout(location=1) in vec4 aN; layout(location=2) in vec4 aQ; flat out vec4 vP; flat out vec4 vN; flat out vec4 vQ;
void main(){ vec2 q = vec2[6](vec2(-1,-1), vec2(1,-1), vec2(1,1), vec2(-1,-1), vec2(1,1), vec2(-1,1))[gl_VertexID]; vP = aP; vN = aN; vQ = aQ; vec3 P = aP.xyz; float r = aP.w * 1.5; gl_Position = uVP * vec4(P + (uCR.xyz * q.x + uCU.xyz * q.y) * r, 1.); if (dot(P, uCF.xyz) < 2.) gl_Position = vec4(2., 2., 2., 1.); }`;
const DEC_FS = `flat in vec4 vP; flat in vec4 vN; flat in vec4 vQ; out vec4 o; uniform sampler3D uN3; ${G_DEPTH}
void main(){ vec2 uv = gl_FragCoord.xy * uVw.zw; vec3 P = rayOf(uv) * sceneZ(uv) - vP.xyz; float h = dot(P, vN.xyz); if (abs(h) > vN.w) discard; vec3 q = (P - vN.xyz * h) / vP.w; float r = length(q); if (r > 1.) discard; vec3 s = q * .33 + vQ.x; float n = texture(uN3, s).r, m = texture(uN3, s * 3.1).g, e = r + (n - .5) * .75 + (m - .5) * .32;
  float hole = smoothstep(.40, .30, e), rim = exp(-pow((e - .37) / .075, 2.)), ch = smoothstep(1., .30, e) * vQ.z; float k = vQ.y; vec3 g = vec3(1., .22, .035) * rim * (k * 22. + k * k * 60.) + vec3(1., .5, .2) * hole * k * k * 40. + vec3(1., .16, .02) * smoothstep(.62, .85, m) * smoothstep(.95, .4, e) * k * 7.; float a = clamp(ch * .84 + hole * .9 * vQ.z, 0., .97) * smoothstep(1., .85, r); o = vec4(g * smoothstep(1., .8, r), a); }`;
// Energy shields: honeycomb that lights up around each hit. uH: hit points + time since
const SHLD_VS = `layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=7) in vec4 iA; layout(location=8) in vec4 iB; layout(location=9) in vec4 iC; layout(location=11) in vec4 iE; uniform float uNear; out vec3 vP; out vec3 vN; out vec3 vL; flat out vec4 vE; void main(){ vec4 p = vec4(aP, 1.); vP = vec3(dot(iA, p), dot(iB, p), dot(iC, p)); vN = normalize(vec3(dot(iA.xyz, aN.xyz), dot(iB.xyz, aN.xyz), dot(iC.xyz, aN.xyz))); vL = vec3(dot(iA.xyz, aP), dot(iB.xyz, aP), dot(iC.xyz, aP)); vE = iE; gl_Position = (uNear > .5 ? uVPn : uVP) * vec4(vP, 1.); }`;
const SHLD_FS = `in vec3 vP; in vec3 vN; in vec3 vL; flat in vec4 vE; out vec4 o; uniform vec4 uH[8]; uniform vec4 uCol; uniform vec4 uSp; uniform sampler3D uN3; ${G_DEPTH}
float hex(vec2 p){ p = abs(p); return max(dot(p, vec2(.5, .8660254)), p.x); }
vec2 cellHex(vec2 p, out vec2 id){ vec2 r = vec2(1., 1.7320508), a = mod(p, r) - r * .5, b = mod(p - r * .5, r) - r * .5; vec2 g = dot(a, a) < dot(b, b) ? a : b; id = p - g; return g; }
void main(){ float z = dot(vP, uCF.xyz), sz = sceneZ(gl_FragCoord.xy * uVw.zw); if (sz < z) discard; vec3 V = normalize(-vP), N = normalize(vN), w = abs(N); vec2 q = w.x > w.y && w.x > w.z ? vL.zy : w.y > w.z ? vL.xz : vL.xy; vec2 id, g = cellHex(q / uSp.x, id); float e = smoothstep(.40, .5, hex(g)), hr = h21(id + 3.); float fr = pow(1. - abs(dot(N, V)), 3.), I = 0.; for (int i = 0; i < 8; i++) { if (uH[i].w <= 0.) continue; float d = distance(vP, uH[i].xyz) / uSp.y, t = 1. - uH[i].w; I += uH[i].w * (exp(-d * d * 5.) * (.5 + hr) * 1.6 + exp(-pow((d - t * 2.2) / .16, 2.)) * .8); }
  float n = texture(uN3, vL / uSp.x * .013 + vec3(0., uCF.w * .05, 0.)).r, base = fr * uSp.z * (.5 + n) * (.35 + e * .9); float a = base + I * (.22 + e * 1.4 + hr * .25); float ds = vE.y; if (ds > 0.) { float c = n * .7 + hr * .3; if (c < ds) discard; float gl = clamp(.5 + dot(g, vec2(cos(hr * 6.28), sin(hr * 6.28))), 0., 1.); a += smoothstep(.16, 0., c - ds) * (e * 2.4 + .14 + .85 * gl * gl * gl); } o = vec4(uCol.rgb * a * uCol.w * clamp((sz - z) / 2., 0., 1.), 0.); }`;
// Engine exhaust. a: nozzle + radius; b: direction + length; c: colour, seed
const PLUM_VS = `layout(location=0) in vec4 aP; layout(location=1) in vec4 aX; layout(location=2) in vec4 aC; out vec2 vQ; out vec3 vR; flat out vec4 vC; flat out float vK; void main(){ vec2 q = vec2[6](vec2(-1,-1), vec2(1,-1), vec2(1,1), vec2(-1,-1), vec2(1,1), vec2(-1,1))[gl_VertexID]; vec3 P = aP.xyz, a = aX.xyz, v = normalize(P), u = cross(a, v); float k = length(u); u /= max(k, 1e-3); vK = k; vQ = vec2(q.x * .5 + .5, q.y); vC = aC; vR = P + a * (vQ.x * aX.w) + u * q.y * aP.w * 1.9; gl_Position = uVP * vec4(vR, 1.); }`;
const PLUM_FS = `in vec2 vQ; in vec3 vR; flat in vec4 vC; flat in float vK; out vec4 o; uniform sampler3D uN3; ${G_DEPTH}
void main(){ float z = dot(vR, uCF.xyz), f = clamp((sceneZ(gl_FragCoord.xy * uVw.zw) - z) * .25, 0., 1.); if (f <= 0.) discard; float s = vQ.x, n = texture(uN3, vec3(s * .8 - uCF.w * 2.4, vQ.y * .16, vC.w)).g; float w = mix(.56, .20, pow(s, .7)) * (1. + (n - .5) * .5 * s), y = vQ.y / w; float b = exp(-y * y * 2.4), core = exp(-y * y * 14.) * exp(-s * 5.), di = .75 + .45 * cos(s * 46.) * exp(-s * 4.) * exp(-y * y * 5.); float a = (b * exp(-s * 3.4) * (.55 + n * .7) * di + core * 2.6) * (1. - s) * smoothstep(0., .02, s) * smoothstep(1., .85, abs(vQ.y)); o = vec4((vC.rgb * a * 7. + vec3(1.) * core * 9.) * f * smoothstep(.05, .35, vK), 0.); }`;
// Beams: a: start + width; b: end + kind; c: colour, age
const BEAM_VS = `layout(location=0) in vec4 aP; layout(location=1) in vec4 aB; layout(location=2) in vec4 aC; uniform float uNear; out vec2 vQ; out vec3 vR; flat out vec4 vC; flat out vec2 vK; void main(){ vec2 q = vec2[6](vec2(-1,-1), vec2(1,-1), vec2(1,1), vec2(-1,-1), vec2(1,1), vec2(-1,1))[gl_VertexID]; vec3 A = aP.xyz, B = aB.xyz, P = q.x < 0. ? A : B, a = B - A; float L = length(a); a /= max(L, 1e-3); vec3 u = cross(a, normalize(P + 1e-4)); float ul = length(u); u = ul > 1e-3 ? u / ul : uCU.xyz; float w = max(aP.w, length(P) * uVw.w * uCU.w * 1.6); vQ = vec2((q.x * .5 + .5) * L, q.y); vR = P + u * q.y * w * 3.; vC = aC; vK = vec2(aB.w, w); gl_Position = (uNear > .5 ? uVPn : uVP) * vec4(vR, 1.); }`;
const BEAM_FS = `in vec2 vQ; in vec3 vR; flat in vec4 vC; flat in vec2 vK; out vec4 o; uniform sampler3D uN3; ${G_DEPTH}
void main(){ float z = dot(vR, uCF.xyz); if (sceneZ(gl_FragCoord.xy * uVw.zw) < z - vK.y * 2.) discard; float s0 = vQ.x / vK.y, y = vQ.y * 3. / mix(1., mix(.15, 1., smoothstep(0., 18., s0)), vK.x), n = texture(uN3, vec3(vQ.x * .02 / vK.y - uCF.w * 1.7, vQ.y * .2, uCF.w * .3)).g, q = y + (n - .5) * .8; float c = exp(-q * q * 5.), g = exp(-abs(y) * 1.9) * (1. - vQ.y * vQ.y), s = exp(-pow((abs(y) - .9 - .5 * sin(vQ.x * .35 / vK.y - uCF.w * 26.)) * 4., 2.)) * .35 * vK.x; o = vec4((vC.rgb * (g * 1.6 + c * 4. + s * 3.) * (.7 + n * .6) + vec3(1.) * c * c * 9.) * vC.a * mix(1., smoothstep(0., .9, s0), vK.x), 0.); }`; // a lance starts thin at the muzzle and widens

// ---------- whole picture ----------
const AO_FS = `in vec2 vUV; out vec4 o; uniform float uTaps; ${G_DEPTH}
vec3 at(vec2 uv){ return rayOf(uv) * sceneZ(uv); }
void main(){ float d = textureLod(uDepth, vUV, 0.).r; if (d > .99999) { o = vec4(1.); return; } vec3 P = rayOf(vUV) * zOf(d); vec2 e = uVw.zw; vec3 r = at(vUV + vec2(e.x, 0.)) - P, l = P - at(vUV - vec2(e.x, 0.)), u = at(vUV + vec2(0., e.y)) - P, b = P - at(vUV - vec2(0., e.y)); vec3 dx = dot(r, r) < dot(l, l) ? r : l, dy = dot(u, u) < dot(b, b) ? u : b, N = normalize(cross(dy, dx)); if (dot(N, P) > 0.) N = -N;
  float z = dot(P, uCF.xyz), R = z * .055 + .02, a = ign(gl_FragCoord.xy) * 6.2831, s = 0.; for (int i = 0; i < 16; i++) { float f = float(i); if (f >= uTaps) break; float k = sqrt((f + .6) / uTaps), t = f * 2.399963 + a; vec2 q = vUV + vec2(cos(t), sin(t)) * k * R / z * .5 / vec2(uCR.w, uCU.w); vec3 v = at(q) - P; float D = length(v); s += max(dot(v / (D + 1e-4), N) - .10, 0.) * smoothstep(R * 1.6, R * .4, D); } o = vec4(clamp(1. - s / uTaps * 2.3, 0., 1.), clamp(z / 4000., 0., 1.), 0., 1.); }`;
const AOB_FS = `in vec2 vUV; out vec4 o; uniform sampler2D uSrc; uniform vec2 uDir; void main(){ vec2 c = textureLod(uSrc, vUV, 0.).rg; float s = c.r, w = 1.; for (int i = -3; i <= 3; i++) { if (i == 0) continue; vec2 q = textureLod(uSrc, vUV + uDir * float(i), 0.).rg; float k = exp(-abs(q.g - c.g) * 900.) * (1. - abs(float(i)) * .2); s += q.r * k; w += k; } o = vec4(s / w, c.g, 0., 1.); }`;
const AOM_FS = `in vec2 vUV; out vec4 o; uniform sampler2D uAO; void main(){ float a = textureLod(uAO, vUV, 0.).r; o = vec4(vec3(mix(1., a, .82)), 1.); }`;
const DOWN_FS = `in vec2 vUV; out vec4 o; uniform sampler2D uSrc; uniform vec4 uT; vec3 g(vec2 d){ vec3 c = textureLod(uSrc, vUV + d * uT.xy, 0.).rgb; c = min(max(c, 0.), vec3(500.)); return uT.z > .5 ? c / (1. + max(c.r, max(c.g, c.b)) * .06) : c; }
void main(){ vec3 c = g(vec2(0.)) * .125 + (g(vec2(-1, -1)) + g(vec2(1, -1)) + g(vec2(-1, 1)) + g(vec2(1, 1))) * .125 + (g(vec2(-2, 0)) + g(vec2(2, 0)) + g(vec2(0, -2)) + g(vec2(0, 2))) * .0625 + (g(vec2(-2, -2)) + g(vec2(2, -2)) + g(vec2(-2, 2)) + g(vec2(2, 2))) * .03125; if (uT.z > .5) c = max(c - .55, 0.) * .9 + c * .10; o = vec4(c, 1.); }`;
const UP_FS = `in vec2 vUV; out vec4 o; uniform sampler2D uSrc; uniform vec4 uT; vec3 g(float x, float y){ return textureLod(uSrc, vUV + vec2(x, y) * uT.xy, 0.).rgb; } void main(){ vec3 c = g(0., 0.) * 4. + (g(-1., 0.) + g(1., 0.) + g(0., -1.) + g(0., 1.)) * 2. + g(-1., -1.) + g(1., -1.) + g(-1., 1.) + g(1., 1.); o = vec4(c / 16. * uT.w, 1.); }`;
const SHF_FS = `in vec2 vUV; out vec4 o; uniform vec4 uS; uniform vec3 uSunS; ${G_DEPTH} void main(){ float d = textureLod(uDepth, vUV, 0.).r; vec3 r = normalize(rayOf(vUV)); float m = max(dot(r, uSunS), 0.); o = vec4(d > .99999 ? uSunC.rgb * (pow(m, 900.) * 3. + pow(m, 60.) * .35) : vec3(0.), 1.); }`;
const SHB_FS = `in vec2 vUV; out vec4 o; uniform sampler2D uSrc; uniform vec4 uS; void main(){ vec2 d = (uS.xy - vUV) * uS.z, u = vUV + d * ign(gl_FragCoord.xy) * .0; vec3 c = vec3(0.); float w = 1., t = 0.; for (int i = 0; i < 12; i++) { c += textureLod(uSrc, u, 0.).rgb * w; t += w; w *= .93; u += d; } o = vec4(c / t, 1.); }`;
// Final picture: bloom, light shafts, canopy glass, exposure, film response, grade, grain
const FIN_FS = `in vec2 vUV; out vec4 o; uniform sampler2D uSrc, uBloom, uShaft, uGlass, uDepth; uniform vec4 uA, uB, uC, uD, uE, uG;
// uA: bloom, shafts, aberration, damage   uB: grade lift + saturation   uC: grade gain + vignette   uD: sun on screen, visible, glass   uE: hurt side, flash, grey, crack   uG: white-out, fade, shield tint, flash
vec3 aces(vec3 c){ c = mat3(.59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777) * c; vec3 a = c * (c + .0245786) - .000090537, b = c * (.983729 * c + .432951) + .238081; return clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * (a / b), 0., 1.); }
void main(){ vec2 q = vUV - .5; float r2 = dot(q, q); vec2 ca = q * r2 * uA.z; vec3 c = vec3(textureLod(uSrc, vUV + ca, 0.).r, textureLod(uSrc, vUV, 0.).g, textureLod(uSrc, vUV - ca, 0.).b); c = min(max(c, 0.), vec3(900.)); vec3 bl = textureLod(uBloom, vUV, 0.).rgb; c += bl * uA.x + textureLod(uShaft, vUV, 0.).rgb * uA.y;
  float asp = uVw.x * uVw.w; vec2 gu = (q * vec2(min(asp * .5, 1.), 1.)) * vec2(1., 1.) + .5; vec4 g = textureLod(uGlass, gu, 0.); vec2 sd = (vUV - uD.xy) * vec2(asp, 1.); float sg = uD.z * (exp(-dot(sd, sd) * 5.) * .75 + .07); c += uSunC.rgb * sg * (g.r * .045 + g.g * .035) * uD.w + bl * (g.r * .16 + g.g * .22) * uD.w; float cr = smoothstep(1. - uE.w - .04, 1. - uE.w + .02, g.b) * step(.02, g.b) * step(.01, uE.w); c = c * (1. - cr * .35) + cr * (uSunC.rgb * .045 * (uD.z * .6 + .5) + bl * .5 + .03);
  c *= uMisc.z; c = aces(c); float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, uB.w * (1. - uE.z)); c = c * uC.rgb + uB.rgb * (1. - c) * .5; c *= 1. - uC.w * smoothstep(.12, .62, r2);
  float ed = smoothstep(.10, .5, r2 + dot(normalize(q + 1e-4), uE.xy) * .12 * length(uE.xy)); c = mix(c, vec3(.62, .05, .02), ed * uA.w * .75); c += vec3(.05, .20, .28) * uG.z * smoothstep(.16, .52, r2) * .55; c = mix(c, vec3(1., .94, .86), uG.w * .55); c = mix(c, vec3(.74, .82, .90), uG.x * uG.x * (3. - 2. * uG.x)); c = pow(max(c, 0.), vec3(1. / 2.2)); c += (h21(gl_FragCoord.xy + fract(uCF.w * 7.) * 91.) - .5) * .018; c = mix(c, vec3(1.), 0.) * (1. - uG.y); o = vec4(c, 1.); }`;
const FXAA_FS = `in vec2 vUV; out vec4 o; uniform sampler2D uSrc; float l(vec3 c){ return dot(c, vec3(.299, .587, .114)); } void main(){ vec2 e = uVw.zw; vec3 m = textureLod(uSrc, vUV, 0.).rgb; float a = l(textureLod(uSrc, vUV + vec2(-1, -1) * e, 0.).rgb), b = l(textureLod(uSrc, vUV + vec2(1, -1) * e, 0.).rgb), c = l(textureLod(uSrc, vUV + vec2(-1, 1) * e, 0.).rgb), d = l(textureLod(uSrc, vUV + vec2(1, 1) * e, 0.).rgb), k = l(m), lo = min(k, min(min(a, b), min(c, d))), hi = max(k, max(max(a, b), max(c, d))); vec2 v = vec2(-((a + b) - (c + d)), (a + c) - (b + d)); float q = max((a + b + c + d) * .03125, .0078); v = clamp(v / (min(abs(v.x), abs(v.y)) + q), -8., 8.) * e; vec3 A = .5 * (textureLod(uSrc, vUV - v * .16667, 0.).rgb + textureLod(uSrc, vUV + v * .16667, 0.).rgb), B = A * .5 + .25 * (textureLod(uSrc, vUV - v * .5, 0.).rgb + textureLod(uSrc, vUV + v * .5, 0.).rgb); float j = l(B); o = vec4(j < lo || j > hi ? A : B, 1.); }`;

const P_ = {
  surf: program('surf', SURF_VS, SURF_FS), rock: program('rock', SURF_VS, ROCK_FS), shad: program('shad', SHAD_VS, SHAD_FS), mark: program('mark', SURF_VS, MARK_FS), lamp: program('lamp', LAMP_VS, LAMP_FS),
  sky: program('sky', SKY_VS, SKY_FS), star: program('star', STAR_VS, STAR_FS), haze: program('haze', CUBE_VS, HAZE_FS), dust: program('dust', CUBE_VS, DUST_FS), neb: program('neb', CUBE_VS, NEB_FS), nebz: program('nebz', CUBE_VS, NEBZ_FS), gas: program('gas', FS_VS, GAS_FS), gasb: program('gasb', FS_VS, GASB_FS), gasc: program('gasc', FS_VS, GASC_FS), web: program('web', CUBE_VS, WEB_FS), plan: program('plan', CUBE_VS, PLAN_FS), air: program('air', CUBE_VS, AIR_FS), planS: program('planS', SKY_VS, PLAN_FS), airS: program('airS', SKY_VS, AIR_FS), env: program('env', CUBE_VS, ENV_FS),
  spr: program('spr', SPR_VS, SPR_FS), fire: program('fire', FIRE_VS, FIRE_FS), dec: program('dec', DEC_VS, DEC_FS), shld: program('shld', SHLD_VS, SHLD_FS), plum: program('plum', PLUM_VS, PLUM_FS), beam: program('beam', BEAM_VS, BEAM_FS),
  ao: program('ao', FS_VS, AO_FS), aob: program('aob', FS_VS, AOB_FS), aom: program('aom', FS_VS, AOM_FS), down: program('down', FS_VS, DOWN_FS), up: program('up', FS_VS, UP_FS), shf: program('shf', FS_VS, SHF_FS), shb: program('shb', FS_VS, SHB_FS), fin: program('fin', FS_VS, FIN_FS), fxaa: program('fxaa', FS_VS, FXAA_FS),
};
