'use strict';
// Maths, random numbers, saved settings. No page or graphics calls in here: the Node tests load this file too.
const PAGE = typeof document !== 'undefined';
const URLP = new URLSearchParams(PAGE ? location.search : '');
const TEST = URLP.has('test') || !PAGE;
const PI = Math.PI, TAU = PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, sat = (v) => clamp(v, 0, 1);
const lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const angD = (a, b) => { let d = (b - a) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return d; };
const hyp = Math.hypot, sin = Math.sin, cos = Math.cos;
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
let RND = mulberry(7);                       // the game's own dice: seeded, so tests can repeat a run
const rnd = (a, b) => a === undefined ? RND() : b === undefined ? RND() * a : a + RND() * (b - a);
const pick = (l) => l[Math.floor(RND() * l.length)];
const VR = mulberry(99), vr = (a, b) => a === undefined ? VR() : b === undefined ? VR() * a : a + VR() * (b - a); // looks only: never changes the outcome
const hash2 = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
function noise2(x, y) { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return lerp(lerp(hash2(i, j), hash2(i + 1, j), u), lerp(hash2(i, j + 1), hash2(i + 1, j + 1), u), v); }
const fbm2 = (x, y, o = 3) => { let s = 0, a = .5, n = 0; for (let i = 0; i < o; i++) { s += a * noise2(x, y); n += a; x = x * 2.03 + 11.7; y = y * 2.03 + 5.3; a *= .5; } return s / n; };

const SAVE = {
  k: 'slashandburn.', mem: {},
  get(n, d) { try { const v = localStorage.getItem(this.k + n); return v === null ? (n in this.mem ? this.mem[n] : d) : JSON.parse(v); } catch (e) { return n in this.mem ? this.mem[n] : d; } },
  set(n, v) { this.mem[n] = v; try { localStorage.setItem(this.k + n, JSON.stringify(v)); } catch (e) {} },
  del(n) { delete this.mem[n]; try { localStorage.removeItem(this.k + n); } catch (e) {} },
};

// The game calls these for looks, sound and words. The page fills them in; the Node tests leave them empty.
const NOOP = () => {};
const FX = new Proxy({}, { get: (t, k) => t[k] || NOOP, set: (t, k, v) => { t[k] = v; return true; } });
const SND = new Proxy({}, { get: (t, k) => t[k] || NOOP, set: (t, k, v) => { t[k] = v; return true; } });
const HUD = new Proxy({}, { get: (t, k) => t[k] || NOOP, set: (t, k, v) => { t[k] = v; return true; } });
