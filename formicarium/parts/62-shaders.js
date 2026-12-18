// GLSL. Everything renders in linear HDR millimetres; the composite pass tone maps.
const SH_COMMON = `
uniform mat4 uVP;
uniform vec3 uCam;
uniform float uTime;
uniform vec3 uLampPos, uLampCol, uAmbTop, uAmbBot, uAmbFront, uWinDir, uWinCol;
uniform sampler2D uDist, uGround;
uniform float uOutK;
const float FW = 300., FH = 200., CS = 0.5, TH = 12., DMAX = 6.0, RW = 2.3, PI = 3.14159265;
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 hash22(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), u.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), u.x), u.y); }
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= .5; } return s / .9375; }
float sdfAt(vec2 p) { vec2 rg = texture(uDist, p / vec2(FW, FH)).rg * 255.; return (rg.r - rg.g) * (CS / 8.); }
float groundAt(float x) {
  float gx = x / CS - .5, i0 = floor(gx), f = gx - i0;
  float a = texelFetch(uGround, ivec2(clamp(int(i0), 0, 599), 0), 0).r, b = texelFetch(uGround, ivec2(clamp(int(i0) + 1, 0, 599), 0), 0).r;
  return mix(a, b, f);
}
float depthAt(vec2 p) {
  if (p.x < 0. || p.x > FW || p.y < 0.) return 0.;
  float s = sdfAt(p);
  if (s <= 0.) return 0.;
  float o = smoothstep(-2.5, .5, p.y - groundAt(p.x));
  float t = min(1., s / RW);
  float dc = DMAX * sqrt(max(0., 1. - (1. - t) * (1. - t)));
  float dout = TH * smoothstep(0., .6, s);
  return mix(dc, dout, o);
}
// shadow inside the channels: march toward the light until the ray leaves through the front glass
float chanShadow(vec3 P, vec3 L) {
  if (-P.z < .02 || L.z <= .05) return 1.;
  float res = 1., tEnd = (-P.z) / L.z;
  for (int i = 1; i <= 7; i++) {
    float t = tEnd * float(i) / 7.;
    vec3 Q = P + L * t;
    float h = (-Q.z) - depthAt(Q.xy);
    if (h > 0.) res = min(res, clamp(1. - h / (.25 + .45 * t), 0., 1.));
  }
  return mix(.35, 1., res);
}
vec3 envCol(vec3 d) {
  vec3 c = mix(uAmbBot * .8, uAmbTop, smoothstep(-.5, .7, d.y));
  vec3 w = normalize(uWinDir), wr = normalize(cross(vec3(0., 1., 0.), w)), wu = cross(w, wr);
  float dw = dot(d, w);
  if (dw > 0.) {
    vec2 q = vec2(dot(d, wr), dot(d, wu)) / dw;
    float m = smoothstep(.46, .36, abs(q.x)) * smoothstep(.6, .48, abs(q.y - .05));
    m *= 1. - .9 * smoothstep(.03, .0, abs(q.x)) - .9 * smoothstep(.03, .0, abs(q.y - .1));
    c += uWinCol * max(m, 0.) * (1. - .3 * smoothstep(-.4, .5, q.y));
  }
  vec3 ld = normalize(uLampPos - vec3(FW * .5, FH * .5, 0.));
  float ll = max(dot(d, ld), 0.);
  c += uLampCol * (smoothstep(.9975, .9992, ll) * .9 + pow(ll, 40.) * .015);
  return c;
}
float D_GGX(float NoH, float a) { float a2 = a * a, d = NoH * NoH * (a2 - 1.) + 1.; return a2 / (PI * d * d); }
float V_Smith(float NoV, float NoL, float a) { float k = a * .5; return .25 / ((NoV * (1. - k) + k) * (NoL * (1. - k) + k)); }
vec3 F_Schlick(vec3 f0, float VoH) { return f0 + (1. - f0) * pow(1. - VoH, 5.); }
// lamp light at P: direction and intensity
vec3 lampAt(vec3 P, out vec3 L) {
  vec3 d = uLampPos - P; float r = length(d); L = d / r;
  return uLampCol * (1. / (1. + r * r / 250000.));
}
vec3 shade(vec3 P, vec3 N, vec3 V, vec3 alb, float rough, vec3 f0, float sh, float ao) {
  vec3 L; vec3 Li = lampAt(P, L);
  vec3 H = normalize(L + V);
  float NoL = max(dot(N, L), 0.), NoV = max(dot(N, V), 1e-3), NoH = max(dot(N, H), 0.), VoH = max(dot(V, H), 0.);
  float a = max(rough * rough, .002);
  vec3 F = F_Schlick(f0, VoH);
  vec3 spec = D_GGX(NoH, a) * V_Smith(NoV, NoL, a) * F;
  vec3 col = (alb * (1. - F) / PI + spec) * Li * NoL * sh * PI;
  vec3 amb = mix(uAmbBot, uAmbTop, N.y * .5 + .5) + uAmbFront * max(N.z, 0.);
  col += alb * amb * ao;
  vec3 R = reflect(-V, N);
  vec3 Fe = F_Schlick(f0, NoV);
  col += envCol(R) * Fe * ao * (1. - rough * .85) * .9;
  return col;
}
`;

// ---------------- background: desk and blurred room ----------------
const SH_BG_VS = `
out vec2 vUV;
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUV = p; gl_Position = vec4(p * 2. - 1., 1., 1.); }`;
const SH_BG_FS = SH_COMMON + `
uniform mat4 uInvVP;
uniform float uDeskY, uDay;
in vec2 vUV;
out vec4 oCol;
float boxShadow(vec3 P, vec3 L) {
  // soft shadow of the farm block (frame included) on the desk
  vec3 bmin = vec3(-16., uDeskY, -19.), bmax = vec3(FW + 16., FH + 14., 7.);
  vec3 inv = 1. / L, t0 = (bmin - P) * inv, t1 = (bmax - P) * inv;
  vec3 tmin = min(t0, t1), tmax = max(t0, t1);
  float tn = max(max(tmin.x, tmin.y), tmin.z), tf = min(min(tmax.x, tmax.y), tmax.z);
  if (tf > max(tn, 0.)) return .2;
  // penumbra: distance from the shadow edge, approximated in xz
  vec3 Pp = P + L * ((FH * .5 - P.y) / L.y);
  float dx = max(max(bmin.x - Pp.x, Pp.x - bmax.x), max(bmin.z - Pp.z, Pp.z - bmax.z));
  return mix(.18, 1., smoothstep(0., 28., dx));
}
void main() {
  vec4 a = uInvVP * vec4(vUV * 2. - 1., -1., 1.), b = uInvVP * vec4(vUV * 2. - 1., 1., 1.);
  vec3 ro = a.xyz / a.w, rd = normalize(b.xyz / b.w - ro);
  vec3 col; float depth = 1.;
  float tDesk = rd.y < -1e-4 ? (uDeskY - ro.y) / rd.y : -1.;
  vec3 P = ro + rd * tDesk;
  if (tDesk > 0. && P.z > -900.) {
    // oak desk: long grain along x, a few planks
    float plank = floor((P.z + 400.) / 140.);
    vec2 g = vec2(P.x * .012 + plank * 7.3, (P.z + 400.) * .09 + plank * 3.1);
    float ring = fbm(vec2(g.x * .6, g.y * 6.)) * 1.2 + sin(g.y * 9. + fbm(g * 2.) * 4.) * .12;
    vec3 wood = mix(vec3(.2, .11, .055), vec3(.3, .18, .095), smoothstep(.25, .85, ring));
    wood *= .9 + .2 * vnoise(vec2(P.x * .5, P.z * .02));
    float seam = smoothstep(.0, 1.5, abs(mod(P.z + 400., 140.) - 0.) ) ;
    wood *= mix(.55, 1., seam);
    vec3 L; vec3 Li = lampAt(P, L);
    float sh = boxShadow(P, L);
    float contact = smoothstep(0., 22., max(max(-16. - P.x, P.x - FW - 16.), max(-19. - P.z, P.z - 7.)));
    vec3 N = vec3(0., 1., 0.), V = -rd;
    col = shade(P, N, V, wood, .38, vec3(.035), sh, mix(.45, 1., contact));
    vec4 c = uVP * vec4(P, 1.); depth = c.z / c.w * .5 + .5;
    // fade to the room far away
    col = mix(col, envCol(rd) * .5, smoothstep(900., 2600., tDesk));
  } else {
    // the room behind the farm: soft shapes, already out of focus
    vec3 d = rd;
    float tw = (-700. - ro.z) / min(d.z, -1e-3);
    vec3 W = ro + d * tw;
    vec3 wall = mix(vec3(.06, .05, .042), vec3(.1, .085, .07), smoothstep(-200., 500., W.y)) * (.55 + .45 * uDay);
    // a bookshelf left, a window glow right, a lamp glow
    float shelf = smoothstep(30., 0., abs(W.x + 260.) - 120.) * smoothstep(40., 0., abs(W.y - 160.) - 260.);
    vec3 books = mix(vec3(.12, .05, .04), vec3(.05, .09, .12), vnoise(vec2(floor(W.x / 22.), 3.))) * (.7 + .3 * vnoise(vec2(W.x * .05, W.y * .01)));
    books *= smoothstep(8., 0., abs(fract(W.y / 120.) * 120. - 6.)) * .3 + .7;
    wall = mix(wall, books * (.6 + .4 * uDay), shelf * .85);
    float win = smoothstep(60., 0., max(abs(W.x - 520.) - 170., abs(W.y - 250.) - 230.));
    wall += uWinCol * .35 * win * (.4 + .6 * smoothstep(-200., 400., W.y));
    float lampGlow = exp(-length((W.xy - vec2(-420., 420.)) / 160.));
    wall += uLampCol * .015 * lampGlow;
    // warm fairy lights along the shelf (it is December)
    for (int i = 0; i < 7; i++) {
      vec2 lp = vec2(-380. + float(i) * 42., 520. + sin(float(i) * 1.7) * 18.);
      float r = length(W.xy - lp);
      wall += vec3(1., .62, .25) * .25 * smoothstep(26., 14., r) * (.35 + .65 * (1. - uDay));
    }
    col = wall;
    depth = 1.;
  }
  oCol = vec4(col * uOutK, 1.);
  gl_FragDepth = depth;
}`;

// ---------------- substrate: ray-marched relief behind the front glass ----------------
const SH_SUB_VS = `
uniform mat4 uVP;
layout(location = 0) in vec3 aPos;
out vec3 vW;
void main() { vW = aPos; gl_Position = uVP * vec4(aPos, 1.); }`;
const SH_SUB_FS = SH_COMMON + `
uniform sampler2D uGrid, uWet, uPal;
uniform float uRow, uSub, uDetail, uMarch;
in vec3 vW;
out vec4 oCol;
vec3 pal(float t) { return texture(uPal, vec2(t, (uRow + .5) / 4.)).rgb; }
// voronoi grains: x = F1, y = F2, z = cell hash, w unused; r = vector to the nearest feature point
vec4 vor(vec2 p, out vec2 r) {
  vec2 ip = floor(p), fp = fract(p); float f1 = 8., f2 = 8., h = 0.; r = vec2(0.);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(float(i), float(j)), o = hash22(ip + g) * .85 + .075, d = g + o - fp;
    float dd = dot(d, d);
    if (dd < f1) { f2 = f1; f1 = dd; h = hash12(ip + g + 3.7); r = d; } else if (dd < f2) f2 = dd;
  }
  return vec4(sqrt(f1), sqrt(f2), h, 0.);
}
void main() {
  vec3 ro = vW, rd = normalize(vW - uCam);
  float tEnd = TH / max(-rd.z, .06);
  float t = 0., tp = 0.;
  bool hit = depthAt(ro.xy) < .02;
  if (!hit) {
    int N = int(uMarch);
    float dt = tEnd / float(N);
    for (int i = 1; i <= 48; i++) {
      if (i > N) break;
      t = dt * float(i);
      vec3 p = ro + rd * t;
      float dq = depthAt(p.xy);
      if (-p.z >= dq && dq < TH - .05) { hit = true; break; }
      if (-p.z > TH - .05) break;
      tp = t;
    }
    if (hit) { float a = tp, b = t; for (int i = 0; i < 7; i++) { float m = (a + b) * .5; vec3 p = ro + rd * m; if (-p.z >= depthAt(p.xy)) b = m; else a = m; } t = b; }
  }
  if (!hit) discard; // straight through to the back glass above the ground
  vec3 P = ro + rd * t;
  float dep = -P.z;
  vec3 N = vec3(0., 0., 1.);
  float s = sdfAt(P.xy);
  if (dep > .025) {
    float e = .1;
    float dx = depthAt(P.xy + vec2(e, 0.)) - depthAt(P.xy - vec2(e, 0.));
    float dy = depthAt(P.xy + vec2(0., e)) - depthAt(P.xy - vec2(0., e));
    N = normalize(vec3(dx / (2. * e), dy / (2. * e), 1.));
  }
  // material: the nearest solid cell (the tunnel's back wall belongs to the substrate around it)
  vec2 mp = P.xy;
  if (s > 0.) {
    vec2 g = vec2(sdfAt(mp + vec2(.2, 0.)) - sdfAt(mp - vec2(.2, 0.)), sdfAt(mp + vec2(0., .2)) - sdfAt(mp - vec2(0., .2)));
    mp -= normalize(g + 1e-6) * (s + .3);
  }
  // jitter the cell lookup so material borders (pebbles, spoil, garden) are ragged, not square
  vec2 jit = (vec2(vnoise(P.xy * 2.3), vnoise(P.xy * 2.3 + 17.)) - .5) * .7;
  ivec2 ci = ivec2(clamp((mp + jit) / CS, vec2(0.), vec2(599., 399.)));
  vec4 cell = texelFetch(uGrid, ci, 0);
  int m = int(cell.r * 255. + .5);
  float tn = cell.g, aux = cell.b;
  float w = texture(uWet, mp / vec2(FW, FH)).r;
  // footprint of one pixel in mm, used to fade grain detail before it aliases
  float fw = max(length(dFdx(vW.xy)), length(dFdy(vW.xy)));
  vec3 alb; float rough = .85, grainAmt = 1., gscale = .3, gap = .55;
  if (m == 2) { // wood: ring colour plus fibres along the grain
    alb = pal(tn);
    float fib = vnoise(vec2(P.x * .9, P.y * 14.)) * .6 + vnoise(vec2(P.x * 3.1, P.y * 40.)) * .4;
    alb *= .82 + .3 * fib;
    float pore = smoothstep(.75, .95, vnoise(vec2(P.x * 1.7, P.y * 22.)));
    alb *= 1. - .35 * pore * (1. - smoothstep(.15, .5, fw));
    gscale = .18; gap = .2; rough = .7;
  } else if (m == 4) { // frass: pale chewed fibres
    alb = vec3(.62, .46, .3) * (.85 + .3 * vnoise(P.xy * vec2(6., 2.)));
    gscale = .16; gap = .7; rough = .9;
  } else if (m == 5) { // refuse
    alb = mix(vec3(.08, .065, .05), vec3(.2, .16, .12), vnoise(P.xy * 3.)) ;
    gscale = .35; gap = .6;
  } else if (m == 6) { // fungus garden: a grey-white sponge of cells with dark pores and white gongylidia
    vec2 rr1; vec4 v = vor(P.xy / .75, rr1);
    vec2 rr2; vec4 v2 = vor(P.xy / .3 + 9., rr2);
    float bump = 1. - smoothstep(.0, .6, v.x);
    float hole = smoothstep(.2, .08, v2.x) * step(.55, v2.z) + smoothstep(.16, .05, v.x) * step(.8, v.z);
    alb = mix(vec3(.58, .57, .52), vec3(.84, .83, .77), bump) * (.9 + .16 * v.z) * (.9 + .2 * vnoise(P.xy * 4.));
    alb = mix(alb, vec3(.09, .085, .075), clamp(hole, 0., 1.) * .85);
    float gon = smoothstep(.12, .0, length(rr2)) * step(.86, v2.z);
    alb = mix(alb, vec3(.97, .96, .91), gon * .9);
    N = normalize(N + vec3(-rr1 * .7 - rr2 * .35, 0.) * (1. - abs(N.z) * .3));
    grainAmt = 0.; rough = .55;
  } else if (m == 7) { // pebbles (or knots in wood)
    if (uSub > 2.5) alb = mix(vec3(.1, .05, .025), vec3(.26, .15, .07), sin(tn * 30. + vnoise(P.xy) * 4.) * .5 + .5);
    else {
      // a pebble: speckled stone, darker towards its rim where it curves away from the glass
      float hh = hash12(vec2(tn, 3.));
      vec3 base = hh < .35 ? vec3(.17, .13, .11) : hh < .7 ? vec3(.3, .2, .14) : hh < .9 ? vec3(.36, .3, .25) : vec3(.5, .45, .4);
      alb = base * (.8 + .35 * vnoise(P.xy * 3.)) * (.8 + .4 * step(.5, vnoise(P.xy * 18.)));
      float rimN = 0.;
      for (int k = 0; k < 6; k++) { float a = float(k) * 1.047; vec2 q = mp + vec2(cos(a), sin(a)) * .55; if (int(texelFetch(uGrid, ivec2(clamp(q / CS, vec2(0.), vec2(599., 399.))), 0).r * 255. + .5) != 7) rimN += 1.; }
      alb *= 1. - rimN / 6. * .55;
    }
    grainAmt = .1; rough = .32;
  } else {
    alb = pal(tn);
    if (m == 3) { gap = .75; alb *= .92; }
    if (uSub > .5 && uSub < 1.5) { gscale = .2; }   // loam: finer
    if (uSub > 1.5 && uSub < 2.5) { gscale = .36; } // desert sand: coarse
  }
  // large-scale mottling, then individual grains when they are big enough on screen
  alb *= .9 + .2 * fbm(P.xy * .12 + 4.) ;
  vec2 rv; vec4 g = vor(P.xy / gscale, rv);
  float gv = grainAmt * (1. - smoothstep(gscale * .3, gscale * 1.1, fw)) * uDetail;
  float h = g.z, h2 = hash12(vec2(h * 91.7, 3.1));
  vec3 gc = alb * (.84 + .3 * h) * vec3(1. + (h2 - .5) * .14, 1., 1. - (h2 - .5) * .2);
  if (m == 1 || m == 3) {
    if (h > .955) gc = alb * 1.22 + .04;               // clear quartz catches the light
    else if (h < .035) gc = alb * .32;                 // dark mineral grains
  }
  float edge = smoothstep(0., .14 * gap + .03, g.y - g.x);
  vec3 grainCol = gc * mix(1. - gap * .45, 1., edge);
  alb = mix(alb, grainCol, gv);
  float sp = grainAmt * (1. - gv) * (1. - smoothstep(.4, 1.6, fw));
  alb *= 1. + (vnoise(P.xy * 3.1) - .5) * .16 * sp + (hash12(floor(P.xy * 2.)) - .5) * .1 * sp;
  if (gv > .01 && dep > .025) N = normalize(N + vec3(-rv * .55 * gv, 0.) * (1. - abs(N.z) * .5));
  // damp darkens and glosses
  float wv = smoothstep(.15, .95, w) * (m == 7 || m == 6 ? 0. : 1.);
  alb *= mix(1., .55, wv);
  alb = mix(vec3(dot(alb, vec3(.33))), alb, 1. + wv * .25);
  rough = mix(rough, .28, wv * .8);
  // light: occlusion deep in narrow tunnels and right against the glass seam
  float ao = 1.;
  if (dep > .025) {
    ao = mix(.35, 1., smoothstep(0., 1.5, s)) * mix(1., .72, dep / TH * 2.5);
    ao *= .75 + .25 * N.z;
  }
  vec3 L; lampAt(P, L);
  float sh = chanShadow(P, L);
  vec3 V = -rd;
  vec3 col = shade(P, N, V, alb, rough, vec3(.03 + wv * .02), sh, ao);
  // glints off quartz grains under the lamp
  if ((m == 1 || m == 3) && gv > .2) { vec3 Hh = normalize(L + V); float gl = step(.965, h) * pow(max(dot(normalize(N + vec3(rv * 2., 0.)), Hh), 0.), 60.); col += uLampCol * gl * .6 * sh * gv; }
  oCol = vec4(col * uOutK, 1.);
  vec4 c = uVP * vec4(P, 1.);
  gl_FragDepth = c.z / c.w * .5 + .5;
}`;

// ---------------- meshes: ants (skinned in the vertex shader), items, the frame ----------------
const SH_MESH_VS = `
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNrm;
layout(location = 2) in vec3 aBMR; // bone, material, radius
#ifdef INST
layout(location = 3) in vec4 iA; // pos, scale
layout(location = 4) in vec4 iB; // forward, phase
layout(location = 5) in vec4 iC; // up, move
layout(location = 6) in vec4 iD; // ants: callow, swell, mandibles, curl   items: colour, roughness
layout(location = 7) in vec4 iE; // ants: seed, act, crop, flags          items: kind, param, flags, -
#endif
uniform mat4 uVP;
uniform vec3 uCam;
uniform float uTime, uPxK;
uniform vec3 uPiv[28];
const float PI = 3.14159265;
uniform vec4 uGas; // gaster back x, front x, half height
uniform mat4 uModel;
uniform float uFoodK;
out vec3 vW, vN, vL;
out vec4 vD, vE;
flat out float vMat;
mat3 rotX(float a) { float c = cos(a), s = sin(a); return mat3(1., 0., 0., 0., c, s, 0., -s, c); }
mat3 rotY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0., -s, 0., 1., 0., s, 0., c); }
mat3 rotZ(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0., -s, c, 0., 0., 0., 1.); }
// the rotation that turns unit vector a onto unit vector b
mat3 rotTo(vec3 a, vec3 b) {
  vec3 v = cross(a, b); float c = dot(a, b);
  mat3 V = mat3(0., v.z, -v.y, -v.z, 0., v.x, v.y, -v.x, 0.);
  return mat3(1.) + V + V * V * (1. / max(1. + c, 1e-3));
}
void main() {
  vec3 p = aPos, n = aNrm;
  float mat = aBMR.y;
  vMat = mat;
#ifdef ANT
  int b = int(aBMR.x + .5);
  float phase = iB.w, move = iC.w, curl = iD.w, seed = iE.x, act = iE.y, mand = iD.z, swell = iD.y;
  float t = uTime + seed * 7.13;
  float pupa = act > 7.5 && act < 8.5 ? 1. : 0.;
  if (pupa > .5) curl = 1.;
  if (b >= 10) {
    int li = (b - 10) / 3, sg = (b - 10) - li * 3, pair = li - (li < 3 ? 0 : 3);
    float side = li < 3 ? -1. : 1.;
    float grp = pair == 1 ? 1. : 0.; if (li >= 3) grp = 1. - grp;
    float ph = fract(phase + grp * .5);
    float sw, lift;
    if (ph < .55) { sw = mix(1., -1., ph / .55); lift = 0.; }
    else { float u = (ph - .55) / .45; sw = mix(-1., 1., smoothstep(0., 1., u)); lift = sin(u * PI); }
    float amp = move * (pair == 0 ? .42 : pair == 1 ? .34 : .4);
    // folded legs: pupae press them back along the body; the dead curl them in
    float dead = act > 8.5 ? 1. : 0.;
    float back = curl * (1. - dead) * (pair == 0 ? .75 : pair == 1 ? 1.05 : 1.25);
    float yaw = sw * amp * side - side * back + dead * curl * side * (pair == 0 ? -.35 : pair == 2 ? .35 : 0.);
    // grooming: the front legs reach up to the head
    float groom = act > 3.5 && act < 4.5 && pair == 0 ? (.6 + .3 * sin(t * 9.)) : 0.;
    float hipL = -side * (lift * .5 * move + groom) + side * curl * (dead > .5 ? .55 : 1.05);
    float knee = lift * .45 * move + curl * (dead > .5 ? 2.1 : 1.75) + groom * .9;
    mat3 Rh = rotY(yaw) * rotX(hipL), Rk = rotX(side * knee), Ra = rotX(side * knee * .4);
    vec3 H = uPiv[10 + li * 3], K = uPiv[11 + li * 3], A = uPiv[12 + li * 3];
    if (pupa > .5) {
      // pupae: femora forward along the sides of the thorax, tibiae folded back beside them, tarsi along the gaster
      vec3 fd = normalize(pair == 0 ? vec3(.95, -.12, side * .2) : pair == 1 ? vec3(.9, -.16, side * .28) : vec3(.75, -.2, side * .3));
      vec3 td = normalize(pair == 0 ? vec3(-.97, .02, -side * .05) : pair == 1 ? vec3(-.97, .03, -side * .1) : vec3(-.96, .05, -side * .16));
      vec3 ad = normalize(vec3(-1., .04, -side * .1));
      vec3 K2 = H + fd * length(K - H), A2 = K2 + td * length(A - K);
      mat3 Q;
      if (sg == 0) { Q = rotTo(normalize(K - H), fd); p = H + Q * (p - H); }
      else if (sg == 1) { Q = rotTo(normalize(A - K), td); p = K2 + Q * (p - K); }
      else { Q = rotTo(normalize(vec3(0., -.41, side * .91)), ad); p = A2 + Q * (p - A); }
      n = Q * n;
    }
    else if (sg == 0) { p = H + Rh * (p - H); n = Rh * n; }
    else if (sg == 1) { vec3 K2 = H + Rh * (K - H); p = K2 + Rh * Rk * (p - K); n = Rh * Rk * n; }
    else { vec3 K2 = H + Rh * (K - H); vec3 A2 = K2 + Rh * Rk * (A - K); p = A2 + Rh * Rk * Ra * (p - A); n = Rh * Rk * Ra * n; }
  } else if (b >= 4 && b <= 7) { // antennae
    float side = b < 6 ? -1. : 1.;
    bool fun = b == 5 || b == 7;
    vec3 S = uPiv[b < 6 ? 4 : 6], E = uPiv[b < 6 ? 5 : 7];
    float tap = act > 4.5 && act < 5.5 ? 1. : 0.;
    float work = (act > 1.5 && act < 3.5) || (act > 5.5 && act < 6.5) ? 1. : 0.;
    float wig = sin(t * (2.3 + tap * 9.) + side) * (.12 + tap * .25) + sin(t * 5.1 + seed) * .06;
    float sy = side * (wig - work * .25) * (1. - curl) - side * curl * 1.6;
    float sp = (work * -.35 + sin(t * 1.7 + side * 2.) * .08) * (1. - curl) - curl * .5;
    mat3 Rs = rotY(sy) * rotZ(sp);
    float fb = (-.15 - work * .35 + tap * sin(t * 13.) * .3) * (1. - curl) - curl * .8;
    mat3 Rf = rotZ(fb);
    if (pupa > .5) {
      // pupae: scape back along the side of the head, funiculus laid back over the folded legs
      vec3 sd = normalize(vec3(-.45, -.8, side * .3)), fn = normalize(vec3(-.95, -.1, -side * .1));
      vec3 E2 = S + sd * length(E - S);
      mat3 Q;
      if (!fun) { Q = rotTo(normalize(E - S), sd); p = S + Q * (p - S); }
      else { Q = rotTo(normalize(vec3(.88, -.3, side * .34)), fn); p = E2 + Q * (p - E); }
      n = Q * n;
    } else {
      vec3 E2 = S + Rs * (E - S);
      if (!fun) { p = S + Rs * (p - S); n = Rs * n; }
      else { p = E2 + Rs * Rf * (p - E); n = Rs * Rf * n; }
    }
    // follow the head
    vec3 Hp = uPiv[1];
    float hp = (act > 1.5 && act < 3.5) || (act > 5.5 && act < 6.5) ? -.28 + .12 * sin(t * 11.) : 0.;
    mat3 Rh = rotZ(hp * (1. - curl) + curl * .2);
    p = Hp + Rh * (p - Hp); n = Rh * n;
  } else if (b >= 1 && b <= 3) { // head and mandibles
    if (b > 1) {
      float side = b == 2 ? -1. : 1.;
      vec3 M = uPiv[b];
      mat3 Rm = rotY(-side * mand * .55);
      p = M + Rm * (p - M); n = Rm * n;
    }
    vec3 Hp = uPiv[1];
    float hp = (act > 1.5 && act < 3.5) || (act > 5.5 && act < 6.5) ? -.28 + .12 * sin(t * 11.) : 0.;
    float hy = sin(t * .9 + seed) * .08 * (1. - curl);
    mat3 Rh = rotY(hy) * rotZ(hp * (1. - curl) + curl * .2);
    p = Hp + Rh * (p - Hp); n = Rh * n;
  } else if (b >= 8) { // waist and gaster
    vec3 G = uPiv[9];
    if (b == 9) {
      // repletes: the gaster balloons away from the ceiling they hang from
      float sx = 1. + swell * 1.5, sy = 1. + swell * 2.6;
      p = G + (p - G) * vec3(sx, sy, sy);
      p.y += swell * uGas.z * 1.9;
      n = normalize(n / vec3(sx, sy, sy));
      float gb = sin(phase * PI * 2.) * .04 * move + (act > 6.5 && act < 7.5 ? .0 : 0.);
      mat3 Rg = rotZ(gb - curl * .3);
      p = G + Rg * (p - G); n = Rg * n;
    }
  }
  // whole body bob while walking
  p.y += sin(phase * PI * 4.) * .012 * move * length(uPiv[1]);
  vD = iD; vE = iE;
#endif
#ifdef INST
  vec3 F = normalize(iB.xyz), U = normalize(iC.xyz - F * dot(iC.xyz, F)), R = cross(F, U);
  float sc = iA.w;
  // keep legs and antennae at least a fraction of a pixel wide so they do not shimmer away
  float rad = aBMR.z;
  if (rad > 0.) { float px = uPxK * length(iA.xyz - uCam) / sc; p += n * max(0., px * .55 - rad); }
  vec3 wp = iA.xyz + (F * p.x + U * p.y + R * p.z) * sc;
  vec3 wn = F * n.x + U * n.y + R * n.z;
#ifndef ANT
  vD = iD; vE = vec4(iB.w, iC.w, 0., 0.);
#endif
#else
  if (mat > .5 && mat < 1.5 && uFoodK < 1.) p.y = mix(.3, p.y, max(uFoodK, .08));
  vec3 wp = (uModel * vec4(p, 1.)).xyz;
  vec3 wn = mat3(uModel) * n;
  vD = vec4(0.); vE = vec4(0.);
#endif
  vW = wp; vN = wn; vL = aPos;
  gl_Position = uVP * vec4(wp, 1.);
}`;
const SH_MESH_FS = SH_COMMON + `
uniform vec3 uBody, uGaster, uLeg, uCallow;
uniform float uRough, uHair, uSp, uKind;
uniform vec4 uMatA, uMatB;
uniform vec4 uCuts[24];
uniform float uNCuts, uGlassPass;
uniform vec4 uGas;
uniform sampler2D uPlate;
in vec3 vW, vN, vL;
in vec4 vD, vE;
flat in float vMat;
out vec4 oCol;
void main() {
  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uCam - vW);
  if (dot(N, V) < 0.) N = normalize(N + V * (-dot(N, V) + .05));
  vec3 alb = vec3(.5); float rough = .5; vec3 f0 = vec3(.04); float trans = 0.; vec3 emit = vec3(0.);
  float mat = vMat;
#ifdef ANT
  float callow = vD.x, swell = vD.y, act = vE.y, flags = vE.w;
  bool pupa = act > 7.5 && act < 8.5, dead = act > 8.5;
  vec3 body = uBody, gas = uGaster, leg = uLeg;
  if (mat < .5) alb = body;
  else if (mat < 1.5) {
    alb = gas;
    // tergite bands: darker plates; on swollen repletes the plates drift apart on pale membrane
    float gu = clamp((vL.x - uGas.x) / max(uGas.y - uGas.x, .01), 0., 1.) * 4.2;
    float band = smoothstep(.62, .82, fract(gu)) * .45;
    if (swell > .05) {
      // a replete: amber honey seen through stretched membrane, the hard plates spread apart on top
      float plate = smoothstep(.4, .28, abs(fract(gu) - .35)) * smoothstep(-.1, .3, vL.y / max(uGas.z, .01));
      vec3 amber = vec3(.78, .34, .04);
      alb = mix(amber, gas * .55, plate * (1. - swell * .5));
      trans = .4 + swell * .9;
      rough = .08; f0 = vec3(.05);
    } else alb *= 1. - band * .4;
  }
  else if (mat < 2.5) alb = leg;
  else if (mat < 3.5) { alb = vec3(.02); rough = .18; }
  else if (mat < 4.5) { alb = body * .55; rough = .25; }
  else alb = body * .8;
  if (mat < .5 || mat > 1.5 && mat < 2.5 || mat > 3.5) rough = uRough;
  else if (mat < 1.5 && swell < .05) rough = uRough * .9;
  // callows are pale; pupae are white; the dead are dull
  alb = mix(alb, uCallow, callow);
  if (pupa) { alb = mix(vec3(.82, .78, .7), uCallow * .9, vE.z); rough = .45; trans = .4; }
  if (dead) { alb *= .6; rough = .8; }
  // fine pubescence: a soft sheen at grazing angles
  float rim = pow(1. - max(dot(N, V), 0.), 3.);
  emit += uHair * rim * (uSp > 2.5 ? vec3(.5, .4, .2) : vec3(.25)) * .12;
  // sculpture: small bumps
  if (mat < .5) N = normalize(N + (vec3(vnoise(vL.xy * 9.), vnoise(vL.yz * 9.), vnoise(vL.zx * 9.)) - .5) * .35 * uRough);
  if (mat > 2.5 && mat < 3.5) { // compound eyes: a facet pattern
    vec2 q = vL.xy * 34.; vec2 fq = fract(q) - .5;
    alb *= .7 + .6 * smoothstep(.5, .2, length(fq));
  }
  if (flags > .5 && flags < 1.5) emit += vec3(.05, .04, .02); // selected
#else
#ifdef ITEM
  float kind = vE.x;
  alb = vD.rgb; rough = vD.w;
  if (kind < 1.5) { trans = .55; }                 // egg
  else if (kind < 2.5) { trans = .45; alb *= .9 + .1 * sin(vL.x * 40.); } // larva
  else if (kind < 4.5) { alb *= .85 + .3 * vnoise(vL.xy * 30.); float spot = smoothstep(.36, .5, vL.x); alb = mix(alb, vec3(.12, .08, .05), spot * .7 * step(kind, 4.)); } // cocoon
  else if (kind > 20.5 && kind < 21.5) { alb = vec3(.02, .03, .035); rough = .03; f0 = vec3(.02); } // droplet
  else if (kind > 6.5 && kind < 7.5) { float vein = smoothstep(.03, .0, abs(vL.x)) + smoothstep(.02, 0., abs(fract(vL.y * 4. + abs(vL.x) * 2.) - .5) - .45) * .4; alb *= 1. - vein * .35; trans = .5; }
#else
  // static meshes: uKind 0 frame wood, 1 brass, 2 cork, 3 mesh, 4 honey cap/food via uMatA
  if (uKind < .5) {
    // walnut: streaks run along each piece (up the posts, along the rails and feet)
    vec3 q = vW;
    bool post = q.x < 0. || q.x > FW;
    float along = post ? q.y : q.x, across = post ? q.x * 1.3 + q.z : q.y * 1.3 + q.z;
    float streak = fbm(vec2(along * .018, across * .55));
    float fine = vnoise(vec2(along * .25, across * 5.));
    float g = streak * .75 + fine * .25;
    alb = mix(vec3(.05, .026, .015), vec3(.15, .078, .04), smoothstep(.28, .82, g));
    alb *= 1. - .25 * smoothstep(.7, .95, vnoise(vec2(along * 2.5, across * 9.)));
    rough = .3; f0 = vec3(.045);
  } else if (uKind < 1.5) {
    vec2 puv = vec2((vW.x - (FW * .5 - 46.)) / 92., (vW.y + 11.5) / 9.);
    float txt = texture(uPlate, vec2(puv.x, 1. - puv.y)).a;
    alb = vec3(.15, .1, .04); f0 = mix(vec3(.9, .64, .3), vec3(.18, .12, .05), txt); rough = mix(.28, .6, txt);
  }
  else if (uKind < 2.5) { alb = vec3(.55, .38, .22) * (.75 + .5 * vnoise(vW.xz * 3.)); rough = .8; }
  else if (uKind < 3.5) { float g = step(.5, fract(vW.x * 1.2)) * step(.5, fract(vW.z * 1.2)); alb = vec3(.05); f0 = vec3(.5); rough = .4; }
  else {
    alb = uMatA.rgb; rough = uMatA.w; f0 = vec3(uMatB.x); trans = uMatB.y;
    if (mat > .5 && mat < 1.5) { alb = uMatB.z > .5 ? vec3(.62, .3, .02) : vec3(.55, .05, .04); rough = uMatB.z > .5 ? .05 : .35; trans = uMatB.z > .5 ? .8 : 0.; if (uMatB.z > 1.5) { alb = vec3(.42, .3, .1); trans = .9; rough = .04; f0 = vec3(.03); } }
    if (mat > 1.5 && mat < 2.5) { if (uGlassPass < .5) discard; alb = vec3(.0); f0 = vec3(.04); rough = .02; }
    else if (uGlassPass > .5) discard;
    if (mat > 2.5 && mat < 3.5) { alb = vec3(.9, .88, .84) * (.8 + .3 * vnoise(vL.xy * 4.)); rough = .95; }
    // bite marks cut out of leaves and petals
    for (int i = 0; i < 24; i++) { if (float(i) >= uNCuts) break; vec4 c = uCuts[i]; if (length(vL.xz - c.xy) < c.z) discard; }
    // leaf veins: a midrib and paired side veins; petals get fine streaks
    if (uMatB.y > .15 && uMatB.y < .25) {
      float mid = smoothstep(.22, .0, abs(vL.z));
      float side = smoothstep(.12, .0, abs(fract((vL.x + abs(vL.z) * 1.3) * .38) - .5) * 2.6) * smoothstep(5., 1., abs(vL.z) * 1.);
      alb = mix(alb, alb * 2.1 + vec3(.02, .04, .0), clamp(mid + side * .6, 0., 1.));
      alb *= .85 + .3 * vnoise(vL.xz * 2.);
    } else if (uMatB.y > .25 && uMatB.y < .35) alb *= .85 + .25 * vnoise(vec2(vL.x * 6., vL.z * .8));
    if (uMatB.w > 0.) alb = mix(alb, vec3(.75, .78, .7), uMatB.w * smoothstep(.4, .7, vnoise(vL.xz * 1.5))); // mould
  }
#endif
#endif
  // inside a tunnel the substrate shades what is under it
  vec3 L; lampAt(vW, L);
  float sh = vW.z < -.05 && vW.y < groundAt(clamp(vW.x, 0., FW)) + 1. ? chanShadow(vW, L) : 1.;
  float ao = .55 + .45 * clamp(N.y * .5 + .5 + N.z * .3, 0., 1.);
  if (vW.z < -.05) ao *= mix(1., .7, clamp(-vW.z / TH * 2.5, 0., 1.));
  vec3 col = shade(vW, N, V, alb, rough, f0, sh, ao);
  // light passing through thin translucent parts
  if (trans > 0.) {
    vec3 Li = lampAt(vW, L);
    float bt = pow(max(dot(-L, V), 0.), 3.) * .6 + max(dot(-N, L), 0.) * .5;
    col += alb * Li * bt * trans * sh * .8 + alb * uAmbTop * trans * .3;
  }
  col += emit;
  float alpha = 1.;
#ifndef INST
  if (uGlassPass > .5) alpha = mix(.1, .75, pow(1. - max(dot(N, V), 0.), 2.5));
#endif
  oCol = vec4(col * uOutK, alpha);
}`;

// ---------------- contact shadows under ants (soft blobs drawn onto the tunnel wall) ----------------
const SH_BLOB_VS = `
layout(location = 0) in vec3 aPos;
layout(location = 3) in vec4 iA; // centre, radius
layout(location = 4) in vec4 iB; // normal, strength
uniform mat4 uVP;
out vec2 vQ; out float vS;
void main() {
  vec3 Nn = normalize(iB.xyz), T = normalize(abs(Nn.y) < .9 ? cross(Nn, vec3(0., 1., 0.)) : cross(Nn, vec3(1., 0., 0.))), B = cross(Nn, T);
  vQ = aPos.xy; vS = iB.w;
  vec3 wp = iA.xyz + (T * aPos.x + B * aPos.y) * iA.w + Nn * .04;
  gl_Position = uVP * vec4(wp, 1.);
}`;
const SH_BLOB_FS = `
in vec2 vQ; in float vS;
out vec4 oCol;
void main() { float d = length(vQ); float a = smoothstep(1., .1, d) * vS; oCol = vec4(0., 0., 0., a); }`;

// ---------------- post: glass, depth of field, bloom, composite ----------------
const SH_FS_VS = `
out vec2 vUV;
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUV = p; gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
const SH_GLASS_FS = SH_COMMON + `
uniform sampler2D uScene, uDepth;
uniform mat4 uInvVP;
uniform vec4 uDrops[48];
uniform float uNDrops, uSmudge, uFrameIn;
uniform vec2 uRes;
in vec2 vUV;
out vec4 oCol;
float linZ(float d, mat4 ivp) { vec4 p = ivp * vec4(vUV * 2. - 1., d * 2. - 1., 1.); return p.z / p.w; }
void main() {
  vec4 a = uInvVP * vec4(vUV * 2. - 1., -1., 1.), b = uInvVP * vec4(vUV * 2. - 1., 1., 1.);
  vec3 ro = a.xyz / a.w, rd = normalize(b.xyz / b.w - ro);
  vec3 scene = texture(uScene, vUV).rgb / uOutK;
  float tg = (3. - ro.z) / rd.z;
  vec3 P = ro + rd * tg;
  if (tg > 0. && P.x > 0. && P.x < FW && P.y > 0. && P.y < FH) {
    // droplets on the glass refract what is behind them
    vec2 off = vec2(0.); float dropRim = 0., dropSpec = 0.;
    for (int i = 0; i < 48; i++) {
      if (float(i) >= uNDrops) break;
      vec4 d = uDrops[i];
      vec2 q = (P.xy - d.xy) / d.z;
      float r2 = dot(q, q);
      if (r2 < 1.) {
        float h = sqrt(1. - r2);
        vec3 n = normalize(vec3(q, h * 1.6));
        off += -n.xy * d.z * .55 * d.w;
        dropRim += smoothstep(.6, 1., r2) * d.w;
        dropSpec += (pow(max(dot(reflect(rd, n), normalize(uLampPos - P)), 0.), 90.) * 1.5 + smoothstep(.75, .95, r2) * max(n.y, 0.) * .06) * d.w;
      }
    }
    if (dot(off, off) > 0.) {
      vec4 pc = uVP * vec4(P.xy + off * 1.0, -2., 1.);
      vec2 uv2 = pc.xy / pc.w * .5 + .5;
      scene = texture(uScene, uv2).rgb / uOutK * (1. - .22 * dropRim) + envCol(vec3(0., .6, .8)) * .05 * dropRim;
    }
    vec3 Ng = vec3(0., 0., 1.);
    float cosT = max(dot(-rd, Ng), 0.);
    float F = .04 + .96 * pow(1. - cosT, 5.);
    // fingerprints and dust raise the reflection and scatter a little lamp light
    float sm = smoothstep(.55, .85, fbm(P.xy * .045 + 3.)) * .7 + smoothstep(.7, .95, fbm(P.xy * .12 - 7.)) * .3;
    float fp = smoothstep(.35, .65, sin(length(P.xy - vec2(220., 60.)) * 6.) * .5 + .5) * smoothstep(14., 6., length(P.xy - vec2(220., 60.)));
    sm = sm * uSmudge + fp * .5 * uSmudge;
    float dust = step(.9985, hash12(floor(P.xy * 4.))) * .8;
    vec3 refl = envCol(reflect(rd, Ng));
    vec3 L; vec3 Li = lampAt(P, L);
    vec3 col = scene * vec3(.965, .985, .975) * (1. - F);
    col += refl * (F + sm * .05);
    col += Li * (sm * .012 + dust * .02) * max(L.z, 0.);
    col += Li * dropSpec * 2.;
    // the glass edge inside the frame catches a green sliver of light
    float edge = min(min(P.x, FW - P.x), min(P.y, FH - P.y));
    col = mix(col, col * vec3(.6, .8, .7), smoothstep(1.2, 0., edge) * .5);
    // back pane: seen where the view goes straight through above the ground
    float dsc = texture(uDepth, vUV).r;
    if (dsc > .9999 || linZ(dsc, uInvVP) < -TH - 1.) col += envCol(reflect(rd, Ng)) * .025;
    oCol = vec4(col * uOutK, 1.);
  } else oCol = vec4(scene * uOutK, 1.);
}`;
const SH_DOF_FS = `
uniform sampler2D uScene, uDepth;
uniform vec2 uRes;
uniform float uFocus, uAper, uMaxCoc, uNear, uFar, uTaps, uOutK;
in vec2 vUV;
out vec4 oCol;
float lin(float d) { float z = d * 2. - 1.; return 2. * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); }
float coc(float d) { float z = lin(d); return min(uMaxCoc, uAper * abs(z - uFocus) / z); }
void main() {
  float c0 = coc(texture(uDepth, vUV).r);
  vec3 acc = texture(uScene, vUV).rgb; float wsum = 1.;
  if (c0 > .6 && uTaps > 0.) {
    const float GA = 2.39996;
    int N = int(uTaps);
    // rotate the spiral per pixel so small bright points spread as soft grain, not as copies of the tap pattern
    float rot = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
    for (int i = 1; i <= 40; i++) {
      if (i > N) break;
      float r = sqrt((float(i) - .5) / float(N)) * c0, a = float(i) * GA + rot;
      vec2 o = vec2(cos(a), sin(a)) * r / uRes;
      float cs = coc(texture(uDepth, vUV + o).r);
      float w = smoothstep(r - 1., r + .5, cs + .5);
      vec3 sc = texture(uScene, vUV + o).rgb;
      w /= 1. + .15 * dot(sc, vec3(.2126, .7152, .0722)) / uOutK;
      acc += sc * w; wsum += w;
    }
  }
  oCol = vec4(acc / wsum, 1.);
}`;
const SH_DOWN_FS = `
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uThresh;
in vec2 vUV;
out vec4 oCol;
void main() {
  vec3 c = texture(uTex, vUV).rgb * .5;
  c += texture(uTex, vUV + uTexel * vec2(-1., -1.)).rgb * .125 + texture(uTex, vUV + uTexel * vec2(1., -1.)).rgb * .125;
  c += texture(uTex, vUV + uTexel * vec2(-1., 1.)).rgb * .125 + texture(uTex, vUV + uTexel * vec2(1., 1.)).rgb * .125;
  if (uThresh > 0.) { float l = dot(c, vec3(.2126, .7152, .0722)); c *= smoothstep(uThresh, uThresh * 2.5, l); }
  oCol = vec4(c, 1.);
}`;
const SH_UP_FS = `
uniform sampler2D uTex;
uniform vec2 uTexel;
in vec2 vUV;
out vec4 oCol;
void main() {
  vec3 c = texture(uTex, vUV).rgb * .25;
  c += (texture(uTex, vUV + uTexel * vec2(-1., 0.)).rgb + texture(uTex, vUV + uTexel * vec2(1., 0.)).rgb + texture(uTex, vUV + uTexel * vec2(0., -1.)).rgb + texture(uTex, vUV + uTexel * vec2(0., 1.)).rgb) * .125;
  c += (texture(uTex, vUV + uTexel * vec2(-1., -1.)).rgb + texture(uTex, vUV + uTexel * vec2(1., -1.)).rgb + texture(uTex, vUV + uTexel * vec2(-1., 1.)).rgb + texture(uTex, vUV + uTexel * vec2(1., 1.)).rgb) * .0625;
  oCol = vec4(c, 1.);
}`;
const SH_COMP_FS = `
uniform sampler2D uScene, uBloom;
uniform float uExpo, uBloomK, uVig, uGrain, uTime, uCA, uHasBloom, uOutK;
uniform vec2 uRes;
in vec2 vUV;
out vec4 oCol;
vec3 aces(vec3 x) { const float a = 2.51, b = .03, c = 2.43, d = .59, e = .14; return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0., 1.); }
float h12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
void main() {
  vec2 d = vUV - .5;
  vec3 c;
  if (uCA > 0.) { c.r = texture(uScene, vUV - d * uCA).r; c.g = texture(uScene, vUV).g; c.b = texture(uScene, vUV + d * uCA).b; }
  else c = texture(uScene, vUV).rgb;
  if (uHasBloom > .5) c += texture(uBloom, vUV).rgb * uBloomK;
  c *= uExpo / uOutK;
  c *= 1. - uVig * dot(d, d) * 1.6;
  c = aces(c);
  c = pow(c, vec3(1. / 2.2));
  c += (h12(vUV * uRes + fract(uTime) * 91.7) - .5) * uGrain;
  oCol = vec4(c, 1.);
}`;
// LDR fallback when float render targets are missing: the scene shaders tone map at the end
const SH_LDR = `
vec3 ldr(vec3 x) { const float a = 2.51, b = .03, c = 2.43, d = .59, e = .14; x *= 1.15; return pow(clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0., 1.), vec3(1. / 2.2)); }`;
