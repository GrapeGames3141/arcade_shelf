// Shaders: lit surfaces (static, instanced, skinned, decals), depth, particles, fog, occlusion, bloom, final picture.
const GEO_VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec4 aNrm; layout(location=2) in vec2 aUV; layout(location=3) in vec4 aCol; layout(location=4) in uvec4 aMat;
layout(location=10) in vec4 aTint; layout(location=11) in vec4 aExt;
#ifdef SKIN
layout(location=5) in uvec4 aBI; layout(location=6) in vec4 aBW;
uniform highp sampler2D uBones; uniform int uRow;
#else
layout(location=7) in vec4 aI0; layout(location=8) in vec4 aI1; layout(location=9) in vec4 aI2;
#endif
uniform mat4 uPVP; uniform vec4 uPush[8]; uniform int uPushN;
invariant gl_Position;
out vec3 vP; out vec3 vLoc; flat out uvec4 vMat; flat out vec4 vExt;
#ifndef DEPTH
out vec3 vN; out vec3 vNL; out vec2 vUV; out vec4 vCol; out vec3 vTx; out vec3 vTy; flat out float vGlow;
#endif
void main(){
  vec3 N;
#ifdef SKIN
  vec4 r0 = vec4(0.), r1 = vec4(0.), r2 = vec4(0.);
  for (int k = 0; k < 4; k++) { float w = aBW[k]; if (w <= 0.) continue; int x = int(aBI[k]) * 3;
    r0 += w * texelFetch(uBones, ivec2(x, uRow), 0); r1 += w * texelFetch(uBones, ivec2(x + 1, uRow), 0); r2 += w * texelFetch(uBones, ivec2(x + 2, uRow), 0); }
  vec4 q = vec4(aPos, 1.); vP = vec3(dot(r0, q), dot(r1, q), dot(r2, q));
  N = normalize(vec3(dot(r0.xyz, aNrm.xyz), dot(r1.xyz, aNrm.xyz), dot(r2.xyz, aNrm.xyz)) + 1e-6);
  vLoc = aPos;
#else
  vec4 q = vec4(aPos, 1.); vP = vec3(dot(aI0, q), dot(aI1, q), dot(aI2, q));
  vec3 cx = vec3(aI0.x, aI1.x, aI2.x), cy = vec3(aI0.y, aI1.y, aI2.y), cz = vec3(aI0.z, aI1.z, aI2.z);
  vec3 sc = vec3(dot(cx, cx), dot(cy, cy), dot(cz, cz));
  N = normalize(cx * (aNrm.x / sc.x) + cy * (aNrm.y / sc.y) + cz * (aNrm.z / sc.z));
  vLoc = aPos * sqrt(sc);
#endif
  if ((aMat.w & 2u) != 0u) vP += N * (sin(uCam.w * 1.9 + vP.x * .9 + vP.y * 1.7 + vP.z * .8) + sin(uCam.w * 1.13 + vP.z * 1.9 - vP.x * .6)) * .011;
  if ((aMat.w & 64u) != 0u) {                       // plants: a slow sway, and they lean away from whatever walks through them
    float k = abs(aNrm.w); vec2 o = vec2(sin(uCam.w * 1.1 + vP.x * .7 + vP.z * .3), cos(uCam.w * .9 + vP.z * .8)) * .035;
    for (int i = 0; i < 8; i++) { if (i >= uPushN) break; vec2 d = vP.xz - uPush[i].xz; float r = uPush[i].w, l = length(d); if (l < r && l > .001) o += d / l * (1. - l / r) * r * .55; }
    vP.xz += o * k; vP.y -= dot(o, o) * k * .5; }
  vMat = aMat; vExt = aExt;
#ifndef DEPTH
  vN = N; vNL = aNrm.xyz; vUV = aUV; vCol = vec4(aCol.rgb * aCol.rgb * aTint.rgb, aCol.a); vGlow = aTint.w;
#ifdef SKIN
  vTx = vec3(r0.x, r1.x, r2.x); vTy = vec3(r0.y, r1.y, r2.y);
#else
  vTx = cx / sqrt(sc.x); vTy = cy / sqrt(sc.y);
#endif
#endif
  gl_Position = uPVP * vec4(vP, 1.);
}`;
const DEPTH_FS = `
in vec3 vP; in vec3 vLoc; flat in uvec4 vMat; flat in vec4 vExt;
void main(){ if (vExt.y > 0.) { float n = vn(vLoc * 14.) * .7 + vn(vLoc * 37.) * .3; if (n < vExt.y) discard; } }`;

// lights, shadows, reflections, light volume: shared by surfaces
const GLSL_LIGHT = `
uniform sampler2DShadow uAtlas; uniform sampler2DShadow uLampSh; uniform sampler3D uVol; uniform samplerCube uEnv;
uniform ivec4 uLI[3]; uniform int uLN; uniform vec4 uBoxA, uBoxB, uProbe; uniform float uVM;
float atlasSh(int t, vec3 P){ vec4 c = uSM[t] * vec4(P, 1.); if (c.w <= 0.) return 0.; c.xyz /= c.w; vec2 e = 1.15 / uMisc.zw;
  return (texture(uAtlas, c.xyz + vec3(-e.x * .4, -e.y, 0.)) + texture(uAtlas, c.xyz + vec3(e.x, -e.y * .4, 0.)) + texture(uAtlas, c.xyz + vec3(e.x * .4, e.y, 0.)) + texture(uAtlas, c.xyz + vec3(-e.x, e.y * .4, 0.))) * .25; }
float lampShadow(vec3 P, float jit){
  if (uOpt.x < .5) return 1.;
  vec4 c = uLampVP * vec4(P, 1.); if (c.w <= 0.) return 0.; c.xyz /= c.w; if (abs(c.x - .5) > .5 || abs(c.y - .5) > .5) return 1.;
  int n = int(uOpt.x); if (n <= 1) return texture(uLampSh, c.xyz);
  float s = 0., r = 2.1 / uOpt.w, a = jit * 6.2832;
  for (int i = 0; i < 16; i++) { if (i >= n) break; float an = a + float(i) * 2.39996, rr = r * sqrt((float(i) + .5) / float(n)); s += texture(uLampSh, vec3(c.xy + vec2(cos(an), sin(an)) * rr, c.z)); }
  return s / float(n); }
// the lamp's beam pattern: a hot centre, a wide soft spill and a faint ring from the lens
float lampBeam(vec3 l){ float c = dot(-l, uLampD.xyz); if (c <= uLampD.w) return 0.;
  float r = sqrt(max(1. - c * c, 0.)) / c / (sqrt(1. - uLampD.w * uLampD.w) / uLampD.w);
  return (exp(-r * r * 9.) * 1.25 + exp(-r * r * 2.6) * .42 + .05 * exp(-pow((r - .8) / .06, 2.))) * (1. - smoothstep(.86, 1., r)); }
`;
const LIT_FS = `
in vec3 vP; in vec3 vLoc; flat in uvec4 vMat; flat in vec4 vExt;
in vec3 vN; in vec3 vNL; in vec2 vUV; in vec4 vCol; in vec3 vTx; in vec3 vTy; flat in float vGlow;
out vec4 o;
uniform sampler2DArray uAlb; uniform sampler2DArray uNrm; uniform sampler2D uAO; uniform sampler2D uDecal;
uniform vec4 uInf;     // growth, seed, frost, wetness
uniform vec4 uPush[8]; uniform int uPushN;
` + GLSL_LIGHT + `
vec3 gN, gV; vec3 gF0; float gA2, gA, gNV, gWrap, gLeaf;
void addL(vec3 l, vec3 c, inout vec3 D, inout vec3 S){
  float nl = dot(gN, l); D += c * max((nl + gWrap) / (1. + gWrap), 0.); if (gLeaf > 0. && nl < 0.) D += c * -nl * gLeaf * vec3(.62, .80, .22);
  if (nl > 0.) { vec3 h = normalize(l + gV); float nh = max(dot(gN, h), 0.), vh = max(dot(gV, h), 0.); float d = (nh * gA2 - nh) * nh + 1.;
    S += c * nl * min(gA2 / (d * d), 90.) * (.5 / (mix(2. * nl * gNV, nl + gNV, gA) + 1e-3)) * (gF0 + (1. - gF0) * pow(1. - vh, 5.)); } }
void tri(int L, float T, vec3 p, vec3 n, out vec4 A, out vec4 B, out vec3 dn){   // three-way projection for bodies and rock
  vec3 w = pow(abs(n), vec3(5.)); w /= w.x + w.y + w.z; A = vec4(0.); B = vec4(0.); dn = vec3(0.); vec3 q = p / T;
  if (w.x > .02) { vec4 b = texture(uNrm, vec3(q.zy, L)); A += w.x * texture(uAlb, vec3(q.zy, L)); B += w.x * b; dn += w.x * vec3(0., b.y * 2. - 1., b.x * 2. - 1.); }
  if (w.y > .02) { vec4 b = texture(uNrm, vec3(q.xz, L)); A += w.y * texture(uAlb, vec3(q.xz, L)); B += w.y * b; dn += w.y * vec3(b.x * 2. - 1., 0., b.y * 2. - 1.); }
  if (w.z > .02) { vec4 b = texture(uNrm, vec3(q.xy, L)); A += w.z * texture(uAlb, vec3(q.xy, L)); B += w.z * b; dn += w.z * vec3(b.x * 2. - 1., b.y * 2. - 1., 0.); } }
void main(){
#ifdef GLASS
  { vec3 N = normalize(vN), Vd = normalize(uCam.xyz - vP); if (dot(N, Vd) < 0.) N = -N; float fr = .04 + .96 * pow(1. - max(dot(N, Vd), 0.), 5.); vec3 R = reflect(-Vd, N), rd = R; if (uProbe.w > .5) { vec3 ta = (uBoxA.xyz - vP) / R, tb = (uBoxB.xyz - vP) / R, tm = max(ta, tb); rd = vP + R * max(min(min(tm.x, tm.y), tm.z), 0.) - uProbe.xyz; }
    float dirt = smoothstep(.45, .85, vn(vP * 2.3) * .6 + vn(vP * 9.) * .4) * vCol.a; vec3 c = textureLod(uEnv, rd, 1.).rgb * uBoxB.w * fr; vec3 av = texture(uVol, (vP + Vd * .5 - uVolO.xyz) * uVolS.xyz).rgb * uVolO.w; c += av * dirt * .35 * vCol.rgb;
    if (uLampP.w > 0.) { vec3 Lv = uLampP.xyz - vP; float d2 = dot(Lv, Lv); vec3 l = Lv * inversesqrt(d2); float b = lampBeam(l); vec3 h = normalize(l + Vd); c += uLampC.rgb * uLampP.w * b / (d2 + .9) * (pow(max(dot(N, h), 0.), 1600.) * 12. + dirt * .06); }
    c += vCol.rgb * float(vMat.y) / 255. * vGlow; o = vec4(c, clamp(fr + dirt * .30 + float(vMat.z) / 255. * .5, 0., 1.)); return; }
#endif
  float dis = 0.; gLeaf = 0.;
  if (vExt.y > 0.) { float n = vn(vLoc * 14.) * .7 + vn(vLoc * 37.) * .3; if (n < vExt.y) discard; dis = 1. - smoothstep(vExt.y, vExt.y + .09, n); }
  vec3 Ng = normalize(vN); if (!gl_FrontFacing) Ng = -Ng; vec3 toC = uCam.xyz - vP; float dist = length(toC); gV = toC / max(dist, 1e-4);
  int L = int(vMat.x); uint fl = vMat.w; float jit = ign(gl_FragCoord.xy); vec4 A, B; vec3 N = Ng; float alpha = 1.;
  vec3 emi = vec3(0.); float gs = float(vMat.y) / 255.; gs = gs * gs * 26. * vGlow;
#ifdef DECAL
  A = texture(uDecal, vUV); alpha = A.a * vCol.a; if (alpha < .004) discard; A.rgb = A.rgb * A.rgb; emi = A.rgb * vCol.rgb * gs; B = vec4(.5, .5, 1., 0.); A.a = float(vMat.z) / 255.;
  if (vExt.w > 0.) { float e = 1.5 / 2048.; float hx = texture(uDecal, vUV + vec2(e, 0.)).a - texture(uDecal, vUV - vec2(e, 0.)).a, hy = texture(uDecal, vUV + vec2(0., e)).a - texture(uDecal, vUV - vec2(0., e)).a; N = normalize(Ng - (normalize(dFdx(vP)) * hx * sign(dFdx(vUV.x) + 1e-9) + normalize(dFdy(vP)) * hy) * vExt.w * 1.6); }
#else
  if ((fl & 1u) != 0u) { vec3 dn; float T = L == ${L_SKIN} ? .42 : L == ${L_CHITIN} ? .5 : L == ${L_FLESH} ? 1.6 : L == ${L_ICE} || L == ${L_ROCK} || L == ${L_SNOW} ? 3. : L == ${L_CLOTH} ? .3 : 1.;
    tri(L, T, vLoc, normalize(vNL), A, B, dn); if (!gl_FrontFacing) dn = -dn; N = normalize(Ng + (vTx * dn.x + vTy * dn.y + cross(vTx, vTy) * dn.z) * 1.1); }
  else { vec3 uvw = vec3(vUV, L); A = texture(uAlb, uvw); B = texture(uNrm, uvw);
    vec3 dp1 = dFdx(vP), dp2 = dFdy(vP); vec2 d1 = dFdx(vUV), d2 = dFdy(vUV); vec3 p2 = cross(dp2, Ng), p1 = cross(Ng, dp1);
    vec3 T = p2 * d1.x + p1 * d2.x, Bt = p2 * d1.y + p1 * d2.y; float im = inversesqrt(max(max(dot(T, T), dot(Bt, Bt)), 1e-20));
    vec2 t = B.xy * 2. - 1.; N = normalize(T * im * t.x + Bt * im * t.y + Ng * sqrt(max(1. - dot(t, t), .04))); }
  if ((fl & 32u) != 0u) emi = vCol.rgb * gs * uLQ[int(vMat.z)].y; else emi = vCol.rgb * gs;
#endif
  vec3 alb = A.rgb * vCol.rgb; float rough = A.a, metal = B.a, ao = B.z * vCol.a, wrap = 0., sss = 0.;
#ifndef DECAL
  if ((fl & 32u) == 0u) rough = clamp(rough * float(vMat.z) / 128., .045, 1.);
  if ((fl & 16u) != 0u) { wrap = .35; sss = 1.; }
  if (uMisc.x < 0. && (L == ${L_SNOW} || L == ${L_ICE})) { vec2 g = vP.xz; float d = length(g - vec2(118., 30.)), q = vn(vec3(g * .075, 3.)) * .66 + vn(vec3(g * .19, 7.)) * .24 + vn(vec3(g * .55, 5.)) * .10, e = 1. - smoothstep(0., .020, abs(q - .5)), h = exp(-abs(q - .5) * 26.), pu = pow(max(sin(uCam.w * 1.7 - d * .115), 0.), 5.), k = -uMisc.x, on = smoothstep(0., 9., k * 95. - d); emi += (vec3(1.5, .17, .045) * e * (.22 + 1.7 * pu) + vec3(.34, .030, .012) * h * (.25 + 1.2 * pu)) * on; }
  if (uMisc.x > 0. && (fl & 3u) == 3u && L == ${L_FLESH}) { float q = vn(vP * .85 + 3.) * .7 + vn(vP * 2.1) * .3, e = (1. - smoothstep(0., .013, abs(q - .5))) * smoothstep(.38, .60, vn(vP * .37 + 9.)), pu = pow(max(sin(uCam.w * 2.3 - length(vP.xz) * .42 + vP.y * .3), 0.), 9.); emi += vec3(1.15, .19, .05) * e * (.03 + pu * 1.3) * uMisc.x; }
  float icy = L == ${L_ICE} && (fl & 1u) != 0u ? 1. : 0.; if (icy > 0.) wrap = .28;
  if ((fl & 64u) != 0u) { wrap = .3; gLeaf = .9; }      // leaves let light through
  if ((fl & 128u) != 0u) { float t = uCam.w; vec2 p = vP.xz; vec3 wn = vec3(vn(vec3(p * 1.7, t * .45)) - .5 + .5 * (vn(vec3(p * 5.7 + 3., t * .8)) - .5), 0., vn(vec3(p.yx * 1.7 + 9., t * .5)) - .5 + .5 * (vn(vec3(p.yx * 5.7, t * .75)) - .5)) * .085;
    for (int i = 0; i < 8; i++) { if (i >= uPushN) break; vec2 d = p - uPush[i].xz; float l = length(d); wn.xz += d / max(l, .02) * cos(l * 21. - t * 10.) * exp(-l * 1.35) * smoothstep(0., .25, l) * .42 * uPush[i].y; }
    float sc = smoothstep(.55, .8, vn(vec3(p * 1.3, 4.)) * .6 + vn(vec3(p * 7., 1.)) * .4); N = normalize(vec3(0., 1., 0.) + wn); alb = vCol.rgb * (.10 + .5 * sc); rough = .05 + .35 * sc; metal = 0.; ao = 1.; }
  if (uInf.x > 0. && (fl & 8u) == 0u) {              // growth creeping over the station
    float nk = vn(vP * .55 + uInf.y) * .58 + vn(vP * 1.65 + uInf.y) * .27 + vn(vP * 5.1) * .15; float k = nk + (1. - vCol.a) * .28 + (Ng.y < -.5 ? .06 : 0.);
    float m = smoothstep(1. - uInf.x - .015, 1. - uInf.x + .05, k);
    if (m > 0.) { vec3 an = abs(Ng); vec2 u = (an.y > .6 ? vP.xz : an.x > an.z ? vP.zy : vP.xy) / 1.6; vec4 A2 = texture(uAlb, vec3(u, ${L_FLESH})), B2 = texture(uNrm, vec3(u, ${L_FLESH})); vec2 t = B2.xy * 2. - 1.;
      vec3 n2 = normalize(Ng + (an.y > .6 ? vec3(t.x, 0., t.y) : an.x > an.z ? vec3(0., t.y, t.x) : vec3(t.x, t.y, 0.)) * 1.2);
      float rim = smoothstep(0., .5, m) * (1. - smoothstep(.5, 1., m)); alb = mix(alb, A2.rgb * mix(1., .55, rim), m); N = normalize(mix(N, n2, m)); rough = mix(rough, A2.a, m); metal *= 1. - m; ao = mix(ao, B2.z * vCol.a, m); emi *= 1. - m * .9; }
    else ao *= 1. - .45 * smoothstep(1. - uInf.x - .16, 1. - uInf.x - .015, k); }
  if (uInf.z > 0. && (fl & 8u) == 0u) { float f = smoothstep(1. - uInf.z, 1.25 - uInf.z, vn(vP * .9 + 4.) * .5 + vn(vP * 4.3) * .3 + max(Ng.y, 0.) * .3 + (1. - vCol.a) * .3);
    float sp = vn(vP * 23.) * .5 + vn(vP * 57.) * .5; f *= .55 + .6 * sp; alb = mix(alb, vec3(.62, .70, .78) * (.7 + .4 * sp), f); rough = mix(rough, .55, f); metal *= 1. - f; N = normalize(mix(N, Ng, f * .5)); }
  if (uInf.w > 0. && (fl & 4u) != 0u) { float w = smoothstep(1. - uInf.w, 1.06 - uInf.w, vn(vec3(vP.xz * .55, 2.)) * .62 + vn(vec3(vP.xz * 1.9, 7.)) * .3 + (1. - B.z) * .12);
    vec3 wn = Ng; if (uInf.w > .8) { float t = uCam.w; wn = normalize(Ng + vec3(vn(vec3(vP.xz * 3., t * .8)) - .5, 0., vn(vec3(vP.zx * 3. + 5., t * .7)) - .5) * .09); }
    alb *= mix(1., .42, w); rough = mix(rough, .055, w); N = normalize(mix(N, wn, w)); metal *= 1. - w; ao = mix(ao, 1., w); }
#endif
  // keep thin highlights from sparkling at a distance
  vec3 dnx = dFdx(N), dny = dFdy(N); rough = min(1., sqrt(rough * rough + min(.18, .35 * (dot(dnx, dnx) + dot(dny, dny)))));
  if (vExt.z > 0.) { alb *= mix(1., .12, vExt.z); emi += vec3(1.6, .35, .04) * vExt.z * smoothstep(.55, .8, vn(vLoc * 19. + uCam.w * 1.5)); }
  float sao = uOpt.y > .5 && uVM < .5 ? texture(uAO, gl_FragCoord.xy / uClip.zw).r : 1.; ao *= sao;
  gN = N; gNV = max(dot(N, gV), 1e-3); gA = max(rough * rough, .003); gA2 = gA * gA; gWrap = wrap; gF0 = mix(vec3(.04), alb, metal); vec3 dc = alb * (1. - metal);
  vec3 D = vec3(0.), S = vec3(0.);
  for (int i = 0; i < 12; i++) { if (i >= uLN) break; int k = uLI[i >> 2][i & 3]; vec4 lp = uLP[k]; vec3 Lv = lp.xyz - vP; float d2 = dot(Lv, Lv), r2 = lp.w * lp.w; if (d2 > r2) continue;
    vec3 l = Lv * inversesqrt(max(d2, 1e-4)); if (dot(Ng, l) < -.35) continue; float w = 1. - d2 / r2, att = w * w / (d2 + uLQ[k].z); vec4 lc = uLC[k];
    if (lc.w > -1.5) { float cs = dot(-l, uLD[k].xyz); if (cs <= lc.w) continue; att *= smoothstep(lc.w, uLD[k].w, cs); }
    int t = int(uLQ[k].x); if (t >= 0 && uMisc.y > .5) att *= atlasSh(t, vP + Ng * (.018 + .010 * sqrt(d2)));
    if (att > 1e-5) { addL(l, lc.rgb * att, D, S); if (sss > 0.) D += lc.rgb * att * vec3(.55, .13, .09) * pow(max(dot(-l, gV), 0.), 3.) * .7; } }
  if (uLampP.w > 0.) { vec3 Lv = uLampP.xyz - vP; float d2 = dot(Lv, Lv); vec3 l = Lv * inversesqrt(d2);
    if (uVM > .5) { addL(normalize(vec3(uView[0][1], uView[1][1], uView[2][1]) * .8 + gV * .5 + vec3(uView[0][0], uView[1][0], uView[2][0]) * -.35), uLampC.rgb * uLampP.w * .010, D, S); }
    else { float b = lampBeam(l); if (b > 0.) { float att = uLampP.w * b / (d2 + 2.1) * clamp(1.4 - d2 / 1300., 0., 1.); att *= lampShadow(vP + Ng * (.012 + .0035 * sqrt(d2)), jit); if (att > 1e-5) { addL(l, uLampC.rgb * att, D, S); } } } }
#ifndef DECAL
  if (icy > 0. && uLampP.w > 0. && uVM < .5) { vec3 Lv = uLampP.xyz + uLampD.xyz * .8 - vP; float d2 = dot(Lv, Lv); D += vec3(.10, .34, .52) * uLampP.w * .16 / (d2 + 3.5) * (.35 + .65 * max(dot(N, Lv) * inversesqrt(d2), 0.)); }
#endif
  if (uSunD.w > 0.) addL(-uSunD.xyz, uSunC.rgb * uSunD.w, D, S);
  vec3 av = texture(uVol, (vP + N * .45 - uVolO.xyz) * uVolS.xyz).rgb * uVolO.w + uVolS.w * vec3(.55, .75, 1.);
  D += av * ao * (1. + wrap * .3);
  vec3 col = dc * D * mix(1., ao, .35);
  { vec3 Rv = reflect(-gV, N); vec3 rd = Rv; if (uProbe.w > .5) { vec3 ta = (uBoxA.xyz - vP) / Rv, tb = (uBoxB.xyz - vP) / Rv, tm = max(ta, tb); float t = min(min(tm.x, tm.y), tm.z); rd = vP + Rv * max(t, 0.) - uProbe.xyz; }
    float r1 = rough * (1.7 - .7 * rough); vec3 env = textureLod(uEnv, rd, r1 * uBoxA.w).rgb * uBoxB.w;
    vec4 rr = rough * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04); float a4 = min(rr.x * rr.x, exp2(-9.28 * gNV)) * rr.x + rr.y; vec2 ab = vec2(-1.04, 1.04) * a4 + rr.zw;
    float so = clamp(pow(gNV + ao, exp2(-16. * rough - 1.)) - 1. + ao, 0., 1.);
    col += (env + av * .25 * rough) * (gF0 * ab.x + ab.y) * so + S * mix(1., ao, .5); }
  col += emi;
  col += vec3(1.8, .5, .28) * vExt.x * (.12 + .88 * pow(1. - gNV, 2.));
  col += vec3(3., .8, .15) * dis * 2.5;
  if (uOpt.z < .5 && uVM < .5) { vec3 fc = (texture(uVol, (mix(uCam.xyz, vP, .6) - uVolO.xyz) * uVolS.xyz).rgb * uVolO.w + .004) * uFog.rgb; col = mix(fc, col, exp(-dist * uFog.w)); }
  o = vec4(max(col, 0.), alpha);
}`;

// ---------- particles: soft splats for steam, spores, breath, gore, sparks ----------
const PART_VS = `
layout(location=0) in vec2 aC; layout(location=1) in vec4 aP; layout(location=2) in vec4 aQ; layout(location=3) in vec4 aX; layout(location=4) in vec4 aZ;
uniform sampler3D uVol; uniform highp sampler2D uLampRaw; uniform ivec4 uPL; uniform int uPLN;
out vec2 vC; out vec4 vQ; flat out float vK; out float vZ; flat out float vSeed; out vec3 vL; flat out float vSoft;
void main(){
  vec3 R = vec3(uView[0][0], uView[1][0], uView[2][0]), U = vec3(uView[0][1], uView[1][1], uView[2][1]), F = -vec3(uView[0][2], uView[1][2], uView[2][2]); vec3 w; vC = aC;
  if (aX.w > .5 && aX.w < 1.5) { vec3 mid = aP.xyz + aX.xyz * .5, side = normalize(cross(aX.xyz, uCam.xyz - mid) + 1e-6) * aP.w; w = mid + aX.xyz * .5 * aC.y + side * aC.x; }
  else if (aX.w > 5.5) { vec3 n = normalize(aX.xyz), a = normalize(cross(n, abs(n.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))), b = cross(n, a); w = aP.xyz + (a * aC.x + b * aC.y) * aP.w; }
  else { float c = cos(aZ.x), s = sin(aZ.x); vec2 q = vec2(c * aC.x - s * aC.y, s * aC.x + c * aC.y); w = aP.xyz + (R * q.x + U * q.y) * aP.w; }
  vec3 L = vec3(1.);
  if (aZ.y > 0.) { L = texture(uVol, (aP.xyz - uVolO.xyz) * uVolS.xyz).rgb * uVolO.w * 1.3 + uVolS.w * vec3(.6, .8, 1.);
    if (uLampP.w > 0.) { vec3 v = uLampP.xyz - aP.xyz; float d2 = dot(v, v); vec3 l = v * inversesqrt(d2); float c = dot(-l, uLampD.xyz), b = smoothstep(uLampD.w, mix(uLampD.w, 1., .6), c); if (b > 0.) { float sh = 1.; if (uOpt.x > .5) { vec4 q = uLampVP * vec4(aP.xyz, 1.); if (q.w > 0.) { vec3 c = q.xyz / q.w; sh = c.z <= textureLod(uLampRaw, c.xy, 0.).r + .0004 ? 1. : 0.; } } L += uLampC.rgb * uLampP.w * b * sh / (d2 + 5.) * .55; } }
    for (int i = 0; i < 4; i++) { if (i >= uPLN) break; int k = uPL[i]; vec3 v = uLP[k].xyz - aP.xyz; float d2 = dot(v, v), r2 = uLP[k].w * uLP[k].w; if (d2 < r2) { float q = 1. - d2 / r2; L += uLC[k].rgb * q * q / (d2 + .4) * .5; } }
    L = mix(vec3(1.), L, aZ.y); }
  vL = L; vQ = aQ; vK = aX.w; vSeed = aZ.w; vSoft = aZ.z; vZ = dot(w - uCam.xyz, F); gl_Position = uVP * vec4(w, 1.);
}`;
const PART_FS = `
in vec2 vC; in vec4 vQ; flat in float vK; in float vZ; flat in float vSeed; in vec3 vL; flat in float vSoft; out vec4 o; uniform sampler2D uDepth;
void main(){
  float r2 = dot(vC, vC), a; vec3 c = vQ.rgb;
  if (vK < .5) a = exp(-r2 * 4.2) * (1. - smoothstep(.75, 1., r2));
  else if (vK < 1.5) a = exp(-vC.x * vC.x * 5.) * (1. - vC.y * vC.y);
  else if (vK < 2.5) { float n = vn(vec3(vC * 1.7 + vSeed, vSeed * 3. + uCam.w * .25)) * .65 + vn(vec3(vC * 4.1 - vSeed, vSeed)) * .35; a = smoothstep(1., .1, r2) * smoothstep(.18, .75, n + .25 - r2 * .35); }
  else if (vK < 3.5) { if (r2 > 1.) discard; vec3 n = vec3(vC, sqrt(1. - r2)); float s = pow(max(dot(n, normalize(vec3(.35, .55, .8))), 0.), 40.); a = 1. - smoothstep(.8, 1., r2); c = c * (.35 + .65 * n.z) + s * .35 * vL; }
  else if (vK < 4.5) a = exp(-pow((sqrt(r2) - .72) * 9., 2.));
  else if (vK < 5.5) { float n = vn(vec3(vC.x * 2. + vSeed, vC.y * 1.6 - uCam.w * 4., vSeed)); a = smoothstep(1., .2, r2 + (n - .5) * .9); c *= mix(vec3(1., .35, .08), vec3(1.6, 1.2, .7), smoothstep(.8, .1, r2)); }
  else a = exp(-pow((sqrt(r2) - .8) * 7., 2.)) * (1. - smoothstep(.9, 1., r2));
  float n = uClip.x, f = uClip.y, zs = 2. * n * f / (f + n - (texture(uDepth, gl_FragCoord.xy / uClip.zw).r * 2. - 1.) * (f - n));
  if (zs < n * 2.2) zs = 1e4;                        // the weapon never clips particles in front of it
  a *= clamp((zs - vZ) / max(vSoft, .001), 0., 1.) * smoothstep(.15, .75, vZ);
  float T = exp(-vZ * uFog.w * .8); o = vec4(c * vL * a * T, vQ.a * a);
}`;

// ---------- volumetric fog ----------
const FOG_FS = `
in vec2 vUV; out vec4 o; uniform sampler2D uDepth; uniform int uSteps; uniform int uVN; uniform ivec4 uVI[2];
` + GLSL_LIGHT.replace('uniform ivec4 uLI[3]; uniform int uLN; uniform vec4 uBoxA, uBoxB, uProbe; uniform float uVM;', '').replace('uniform samplerCube uEnv;', '') + `
void main(){
  float d = texture(uDepth, vUV).r; vec4 wp = uInvVP * vec4(vUV * 2. - 1., d * 2. - 1., 1.); vec3 ro = uCam.xyz, rd = wp.xyz / wp.w - ro; float T = length(rd); rd /= T; T = min(T, 38.);
  if (d < .06) T = .3;
  float jit = ign(gl_FragCoord.xy), Tr = 1., t0 = 0.; vec3 S = vec3(0.); int N = uSteps;
  for (int i = 0; i < 32; i++) { if (i >= N) break;
    float t1 = T * pow((float(i) + 1.) / float(N), 1.55), dt = t1 - t0, t = t0 + dt * jit; t0 = t1; vec3 p = ro + rd * t;
    float den = uFog.w * (1. + uFog2.w * (vn(p * .75 + vec3(uCam.w * .06, -uCam.w * .05, uCam.w * .08)) - .5) * 2.) + uFog2.z * exp(-max(p.y - uFog2.x, 0.) * uFog2.y) * (.35 + 1.3 * vn(p * vec3(.55, 1.2, .55) + vec3(uCam.w * .12, 0., -uCam.w * .09)));
    vec3 L = (texture(uVol, (p - uVolO.xyz) * uVolS.xyz).rgb * uVolO.w + uVolS.w * vec3(.6, .8, 1.)) * .75;
    if (uLampP.w > 0.) { vec3 v = uLampP.xyz - p; float d2 = dot(v, v); vec3 l = v * inversesqrt(d2); float b = lampBeam(l); if (b > 0.) { vec4 c = uLampVP * vec4(p, 1.); float sh = 1.; if (uOpt.x > .5 && c.w > 0.) sh = texture(uLampSh, c.xyz / c.w); L += uLampC.rgb * uLampP.w * b * sh / (d2 + 2.6) * .13; } }
    for (int j = 0; j < 8; j++) { if (j >= uVN) break; int k = uVI[j >> 2][j & 3]; vec3 v = uLP[k].xyz - p; float d2 = dot(v, v), r2 = uLP[k].w * uLP[k].w; if (d2 > r2) continue; vec3 l = v * inversesqrt(max(d2, 1e-4)); float w = 1. - d2 / r2, att = w * w / (d2 + max(uLQ[k].z, .25)); vec4 lc = uLC[k];
      if (lc.w > -1.5) { float cs = dot(-l, uLD[k].xyz); if (cs <= lc.w) continue; att *= smoothstep(lc.w, uLD[k].w, cs); }
      int q = int(uLQ[k].x); if (q >= 0 && uMisc.y > .5) { vec4 c = uSM[q] * vec4(p, 1.); if (c.w > 0.) att *= texture(uAtlas, c.xyz / c.w); }
      L += lc.rgb * att * .5; }
    if (uSunD.w > 0.) L += uSunC.rgb * uSunD.w * .6;
    float a = exp(-max(den, 0.) * dt); S += Tr * (1. - a) * L * uFog.rgb; Tr *= a; }
  o = vec4(S, Tr);
}`;
const FOGBLUR_FS = `
in vec2 vUV; out vec4 o; uniform sampler2D uSrc; uniform sampler2D uDepth; uniform vec2 uTexel;
float lz(vec2 u){ float n = uClip.x, f = uClip.y; return 2. * n * f / (f + n - (texture(uDepth, u).r * 2. - 1.) * (f - n)); }
void main(){ float z = lz(vUV); vec4 s = vec4(0.); float w = 0.;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 u = vUV + vec2(x, y) * uTexel; float dz = abs(lz(u) - z) / (z * .08 + .05), k = exp(-float(x * x + y * y) * .22 - dz * dz); s += texture(uSrc, u) * k; w += k; }
  o = s / max(w, 1e-4); }`;
const FOGUP_FS = `
in vec2 vUV; out vec4 o; uniform sampler2D uSrc; uniform sampler2D uDepth; uniform vec2 uTexel;
float lz(vec2 u){ float n = uClip.x, f = uClip.y; return 2. * n * f / (f + n - (texture(uDepth, u).r * 2. - 1.) * (f - n)); }
void main(){ float z = lz(vUV); vec2 p = vUV / uTexel - .5, i = floor(p), f = p - i; vec4 s = vec4(0.); float w = 0.;
  for (int k = 0; k < 4; k++) { vec2 g = vec2(k & 1, k >> 1), u = (i + g + .5) * uTexel; float b = mix(1. - f.x, f.x, g.x) * mix(1. - f.y, f.y, g.y), dz = abs(lz(u) - z) / (z * .06 + .04); float q = b * exp(-dz * dz) + 1e-4 * b; s += texture(uSrc, u) * q; w += q; }
  o = s / max(w, 1e-6); if (any(isnan(o))) o = vec4(0., 0., 0., 1.); }`;

// ---------- ambient occlusion ----------
const AO_FS = `
in vec2 vUV; out vec4 o; uniform sampler2D uDepth; uniform vec2 uPrj; uniform int uSteps;
float lz(float d){ float n = uClip.x, f = uClip.y; return 2. * n * f / (f + n - (d * 2. - 1.) * (f - n)); }
vec3 vp(vec2 u){ float z = lz(texture(uDepth, u).r); return vec3((u * 2. - 1.) / uPrj * z, z); }
void main(){ float d = texture(uDepth, vUV).r; if (d > .99999 || d < .06) { o = vec4(1.); return; }
  vec2 e = 1. / uClip.zw; vec3 P = vp(vUV), a = vp(vUV + vec2(e.x, 0.)) - P, b = P - vp(vUV - vec2(e.x, 0.)), c = vp(vUV + vec2(0., e.y)) - P, g = P - vp(vUV - vec2(0., e.y));
  vec3 N = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(g.z) ? c : g)); if (dot(N, P) > 0.) N = -N;
  float R = .62, rs = min(R * uPrj.y / P.z * .5, .22), s = 0., ph = ign(gl_FragCoord.xy) * 6.2832; float asp = uClip.w / uClip.z;
  for (int i = 0; i < 16; i++) { if (i >= uSteps) break; float t = (float(i) + .5) / float(uSteps), an = ph + float(i) * 2.39996; vec2 u = vUV + vec2(cos(an) * asp, sin(an)) * rs * t;
    float dd = texture(uDepth, u).r; if (dd < .06) continue; vec3 v = vp(u) - P; float vv = dot(v, v), k = max(dot(v, N) - .012 - P.z * .0016, 0.) / (vv + .008); s += k * smoothstep(R * R, 0., vv) * R; }
  o = vec4(clamp(1. - s * 1.55 / float(uSteps), 0., 1.)); }`;
const AOBLUR_FS = `
in vec2 vUV; out vec4 o; uniform sampler2D uSrc; uniform sampler2D uDepth; uniform vec2 uTexel;
float lz(vec2 u){ float n = uClip.x, f = uClip.y; return 2. * n * f / (f + n - (texture(uDepth, u).r * 2. - 1.) * (f - n)); }
void main(){ float z = lz(vUV), s = 0., w = 0.; for (int y = -2; y <= 1; y++) for (int x = -2; x <= 1; x++) { vec2 u = vUV + (vec2(x, y) + .5) * uTexel; float k = exp(-abs(lz(u) - z) * 9. / (z * .3 + .3)); s += texture(uSrc, u).r * k; w += k; } o = vec4(s / max(w, 1e-4)); }`;

// ---------- bloom and the final picture ----------
const DOWN_FS = `
in vec2 vUV; out vec4 o; uniform sampler2D uSrc; uniform vec2 uTexel; uniform float uKaris;
vec3 sm(vec2 u){ vec3 c = texture(uSrc, u).rgb; if (any(isnan(c)) || any(isinf(c))) c = vec3(0.); return min(c, vec3(300.)); }
void main(){ vec2 d = uTexel; vec3 a = sm(vUV + d * vec2(-1, -1)), b = sm(vUV + d * vec2(1, -1)), c = sm(vUV + d * vec2(-1, 1)), e = sm(vUV + d), m = sm(vUV);
  if (uKaris > .5) { vec3 k = vec3(.3, .6, .1); float wa = 1. / (1. + dot(a, k)), wb = 1. / (1. + dot(b, k)), wc = 1. / (1. + dot(c, k)), we = 1. / (1. + dot(e, k)), wm = 1. / (1. + dot(m, k)); o = vec4((a * wa + b * wb + c * wc + e * we + m * wm * 2.) / (wa + wb + wc + we + wm * 2.), 1.); }
  else o = vec4((a + b + c + e) * .125 + m * .5, 1.); }`;
const UP_FS = `
in vec2 vUV; out vec4 o; uniform sampler2D uSrc; uniform vec2 uTexel; uniform float uW;
void main(){ vec2 d = uTexel; vec3 s = texture(uSrc, vUV).rgb * 4.; s += (texture(uSrc, vUV + vec2(d.x, 0.)).rgb + texture(uSrc, vUV - vec2(d.x, 0.)).rgb + texture(uSrc, vUV + vec2(0., d.y)).rgb + texture(uSrc, vUV - vec2(0., d.y)).rgb) * 2.;
  s += texture(uSrc, vUV + d).rgb + texture(uSrc, vUV - d).rgb + texture(uSrc, vUV + vec2(d.x, -d.y)).rgb + texture(uSrc, vUV + vec2(-d.x, d.y)).rgb; o = vec4(s / 16. * uW, 1.); }`;
const COMP_FS = `
in vec2 vUV; out vec4 o; uniform sampler2D uScene; uniform sampler2D uBloom; uniform float uExpo, uBloomK, uHurt, uFade, uCA, uLow, uNoise, uGamma, uBlind; uniform vec3 uFadeCol, uTintG;
vec3 cl(vec3 c){ return (any(isnan(c)) || any(isinf(c))) ? vec3(0.) : c; }
vec3 aces(vec3 v){ v = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777) * v; vec3 a = v * (v + .0245786) - .000090537, b = v * (.983729 * v + .4329510) + .238081; return clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * (a / b), 0., 1.); }
void main(){
  vec2 q = vUV - .5; float r2 = dot(q, q); vec2 uv = vUV; float t = uCam.w;
  if (uNoise > 0.) { float ln = floor(vUV.y * 160.); uv.x += (h21(vec2(ln, floor(t * 24.))) - .5) * uNoise * .03 * step(.82, h21(vec2(ln * .37, floor(t * 13.)))); }
  vec3 c = cl(texture(uScene, uv).rgb); float ca = uCA + uNoise * .02 + uHurt * .012;
  if (ca > 0.) { vec2 off = q * (r2 + uHurt * .1) * ca * 1.2; c.r = cl(texture(uScene, uv + off).rgb).r; c.b = cl(texture(uScene, uv - off).rgb).b; }
  vec3 b = cl(texture(uBloom, uv).rgb);
  // smudges on the visor catch bright light
  float smd = vn(vec3(vUV * vec2(9., 5.), 1.)) * vn(vec3(vUV * vec2(34., 21.), 5.)); c += b * uBloomK * (1. + 2.4 * smd * smd);
  c *= uExpo; c *= uTintG;
  c *= 1. - smoothstep(.10, .62, r2 * (1. + .35 * q.y * q.y)) * .72;
  c = aces(c * 1.55);
  c = pow(c, vec3(1. / 2.2 * uGamma)); float l = dot(c, vec3(.3, .59, .11));
  c += vec3(-.010, .000, .012) * (1. - smoothstep(0., .4, l));
  float ed = smoothstep(.16, .62, length(q * vec2(1.25, 1.))), pl = .75 + .25 * sin(t * 7.);
  c = mix(c, vec3(.42, .015, .01) * (.4 + l), clamp(uHurt * ed * 1.2 + uLow * ed * ed * pl * .8, 0., .85));
  c = mix(c, vec3(l) * vec3(.55, .62, .5), uBlind * .5 * smoothstep(.0, .5, vn(vec3(vUV * 6., t * .3)) + r2));
  c += (h31(vec3(gl_FragCoord.xy, fract(t) * 91.)) - .5) * (.030 + uNoise * .16) * (1. - l * .6);
  c = mix(c, uFadeCol, uFade); o = vec4(c, 1.);
}`;

// ---------- what lies outside the windows: stars, a ringed giant, the ice plain, snow ----------
const SKY_FS = `
in vec2 vUV; out vec4 o; uniform vec4 uSky;   // mode, storm 0..1, lightning, unused
void main(){
  vec4 a = uInvVP * vec4(vUV * 2. - 1., 1., 1.); vec3 rd = normalize(a.xyz / a.w - uCam.xyz); vec3 c = vec3(0.); { float s = sin(uSky.w), k = cos(uSky.w); rd.xz = vec2(k * rd.x - s * rd.z, s * rd.x + k * rd.z); }
  float up = rd.y; vec3 st = floor(rd * 260.); float s = h31(st); c += vec3(.8, .9, 1.) * smoothstep(.9975, 1., s) * (.4 + .6 * h31(st + 3.)) * 1.6 * smoothstep(-.02, .12, up);
  c += vec3(.02, .035, .06) * pow(max(vn(rd * 3.) * vn(rd * 7. + 3.), 0.), 1.5) * 1.6;
  vec3 pd = normalize(vec3(uSunC.w > 5. ? .2 : -.35, .30, -1.)); float cp = dot(rd, pd), R = .42; vec3 q = rd - pd * cp; float r = length(q) / R; vec3 ux = normalize(cross(pd, vec3(.25, 1., 0.))), uy = cross(ux, pd); vec2 pp = vec2(dot(q, ux), dot(q, uy)) / R;
  vec3 sun = normalize(vec3(-.8, .5, .35)); float ring = length(vec2(pp.x, pp.y * 3.6)); float rb = smoothstep(1.32, 1.38, ring) * (1. - smoothstep(2.15, 2.25, ring)) * (.45 + .55 * vn(vec3(ring * 26., 1., 2.))) * (1. - .8 * smoothstep(1.72, 1.75, ring) * (1. - smoothstep(1.80, 1.83, ring)));
  if (cp > 0. && r < 1.) { vec3 n = vec3(pp, sqrt(1. - r * r)); float l = clamp(dot(n, sun), 0., 1.); float b = pp.y * 7. + vn(vec3(pp * 3., 1.)) * 1.3; vec3 pc = mix(vec3(.18, .30, .42), vec3(.46, .56, .60), .5 + .5 * sin(b * 2.3)) * (.75 + .4 * vn(vec3(pp.x * 3., pp.y * 26., 4.))); float sh = 1. - .55 * smoothstep(.03, .0, abs(pp.y * 3.6 - .9 * pp.x * .1 + .55) - .12); c = pc * (l * 1.15 * sh + .006) + vec3(.2, .45, .7) * pow(1. - n.z, 3.) * l * .7; if (pp.y < 0. ) c = mix(c, vec3(.55, .60, .62) * rb * .8, rb * .85); }
  else if (cp > 0.) c = mix(c, vec3(.52, .58, .62) * .75, rb * .8);
  float hz = up + .015 * vn(vec3(rd.xz * 5., 1.)) * 2. + .02 * vn(vec3(rd.xz * 13., 4.)) - .03;   // jagged ice on the horizon
  if (hz < 0.) { float d = 1.7 / max(-up, .004); vec2 g = uCam.xz + rd.xz / max(-up, .004) * 1.7; float h = vn(vec3(g * .06, 1.)) * .6 + vn(vec3(g * .31, 3.)) * .4; vec3 ic = mix(vec3(.05, .085, .12), vec3(.20, .28, .34), h) * (.6 + .5 * smoothstep(.3, .8, vn(vec3(g.x * .5, g.y * 2.2, 2.)))); c = mix(ic, vec3(.05, .08, .11), 1. - exp(-d * .006)); }
  c += vec3(.03, .05, .07) * exp(-abs(up) * 9.);
  if (uSky.y > 0.) { vec3 f = vec3(.050, .068, .085) * (1. + 2.4 * uSky.z) * (.8 + .4 * vn(rd * 4. + vec3(uCam.w * .5, 0., uCam.w * .3))); c = mix(c, f, clamp(uSky.y * 1.15 - max(up - .3, 0.) * .6, 0., 1.)); }
  o = vec4(c * uSky.x, 1.);
}`;

const PROG = {};
function startPrograms() { // begins building; finishPrograms collects them
  PROG.lit = programStart(GEO_VS, LIT_FS, '');
  PROG.skin = programStart(GEO_VS, LIT_FS, '#define SKIN');
  PROG.decal = programStart(GEO_VS, LIT_FS, '#define DECAL');
  PROG.glass = programStart(GEO_VS, LIT_FS, '#define GLASS');
  PROG.sky = programStart(FS_VS.replace('0., 1.); }', '1., 1.); }'), SKY_FS, '', true);
  PROG.dep = programStart(GEO_VS, DEPTH_FS, '#define DEPTH');
  PROG.depSkin = programStart(GEO_VS, DEPTH_FS, '#define DEPTH\n#define SKIN');
  PROG.part = programStart(PART_VS, PART_FS, '');
  PROG.fog = programStart(FS_VS, FOG_FS, ''); PROG.fogBlur = programStart(FS_VS, FOGBLUR_FS, '', true); PROG.fogUp = programStart(FS_VS, FOGUP_FS, '', true);
  PROG.ao = programStart(FS_VS, AO_FS, '', true); PROG.aoBlur = programStart(FS_VS, AOBLUR_FS, '', true);
  PROG.down = programStart(FS_VS, DOWN_FS, '', true); PROG.up = programStart(FS_VS, UP_FS, '', true); PROG.comp = programStart(FS_VS, COMP_FS, '', true);
  return Object.values(PROG);
}
