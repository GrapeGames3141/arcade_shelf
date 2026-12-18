'use strict';
// Formicarium: a realistic glass ant farm you keep. Units are millimetres, x right, y up, the front glass is z = 0.
const FC_VERSION = 1;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let RNG = mulberry32(1);
const rnd = () => RNG();
const rr = (a, b) => a + (b - a) * RNG();
const ri = (a, b) => Math.floor(a + (b - a + 1) * RNG());
const pick = (arr) => arr[Math.floor(RNG() * arr.length)];
const chance = (p) => RNG() < p;

function hash2(x, y) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), u), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u), v);
}
function fbm(x, y, oct) {
  let s = 0, a = 0.5, f = 1, n = 0;
  for (let i = 0; i < oct; i++) { s += a * vnoise(x * f + i * 17.1, y * f - i * 9.3); n += a; f *= 2.03; a *= 0.5; }
  return s / n;
}

// localStorage can throw (private mode, sandboxed previews); every access is wrapped.
const store = {
  get(k) { try { return localStorage.getItem('formicarium.' + k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem('formicarium.' + k, v); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem('formicarium.' + k); } catch (e) { /* ignore */ } },
};

// Bytes <-> base64, chunked so big arrays do not blow the call stack.
function b64(u8) {
  let s = '';
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s);
}
function unb64(str) {
  const s = atob(str), u8 = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u8[i] = s.charCodeAt(i);
  return u8;
}
// Run-length encoding for byte arrays with long runs (materials, plan ids).
function rle(u8) {
  const out = [];
  for (let i = 0; i < u8.length;) {
    const v = u8[i]; let n = 1;
    while (i + n < u8.length && u8[i + n] === v && n < 255) n++;
    out.push(n, v); i += n;
  }
  return Uint8Array.from(out);
}
function unrle(enc, len) {
  const u8 = new Uint8Array(len);
  let o = 0;
  for (let i = 0; i + 1 < enc.length && o < len; i += 2) { u8.fill(enc[i + 1], o, Math.min(len, o + enc[i])); o += enc[i]; }
  return u8;
}

// One-time console messages (optional APIs can fail every frame inside sandboxed frames).
const _said = new Set();
function sayOnce(key, ...msg) { if (_said.has(key)) return; _said.add(key); try { console.warn(...msg); } catch (e) { /* ignore */ } }

// sRGB (0-255) to linear 0-1
const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
const linRGB = (r, g, b) => [lin(r), lin(g), lin(b)];
