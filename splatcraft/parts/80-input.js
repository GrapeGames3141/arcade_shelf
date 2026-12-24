/* =========================================================================
   Hands on: mouse and keys, touch, gamepad. All of them fill IN and call act().
   ========================================================================= */
const CFG = { q: '', snd: .8, mus: .5, sens: 1, inv: false, fov: 64, shake: 1, paint: 0, bright: 1, fps: false, tips: true, wait: true, lefty: false, seenHelp: false };
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private window: settings last until the page closes */ } } };
(function () { try { const c = JSON.parse(store.get('splatcraft.cfg') || '{}'); for (const k in CFG) if (typeof c[k] === typeof CFG[k]) CFG[k] = c[k]; } catch (e) { /* unreadable settings: start fresh */ } })();
const saveCfg = () => store.set('splatcraft.cfg', JSON.stringify(CFG));
const HELD = {}, MS = { lock: false, free: false, l: false, r: false, dx: 0, dy: 0, x: 0, y: 0, in: false, tried: 0, seen: 0 }, TCH = { on: false, joy: null, look: null, b: {}, tap: null }, GPD = { on: false, p: {}, lx: 0, ly: 0 };
let DEV = 'key';                                         // what the player last used: key, touch, pad
const playing = () => G && !G.demo && !UI.scr && UI.live;
const KEYS = { KeyW: 'fwd', ArrowUp: 'fwd', KeyS: 'back', ArrowDown: 'back', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', ShiftLeft: 'run', ShiftRight: 'run', Space: 'jump', KeyC: 'dodge' };
const TAPS = { Tab: 'bag', KeyI: 'bag', KeyE: 'bag', KeyB: 'build', KeyF: 'do', KeyR: 'rotate', KeyM: 'map', KeyJ: 'journal', KeyG: 'free', KeyQ: 'prevp', KeyX: 'takedown', KeyT: 'nextp', KeyH: 'help', KeyP: 'pause', Escape: 'esc' };
addEventListener('keydown', e => {
  if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.code !== 'Escape') return; DEV = 'key'; audioStart(); const c = e.code; if (c === 'Tab' || c === 'Space' && UI.live && !UI.scr || c === 'F1' || /^Arrow/.test(c) && !UI.scr) e.preventDefault(); if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (!e.repeat && KEYS[c]) { HELD[KEYS[c]] = true; if (KEYS[c] === 'jump') spaceTwice(); if (KEYS[c] === 'dodge') IN.dodge = true; } if (e.repeat) return; if (/^Digit[1-8]$/.test(c)) { act('slot', +c[5] - 1); return; } if (TAPS[c]) act(TAPS[c]);
});
addEventListener('keyup', e => { const k = KEYS[e.code]; if (k) HELD[k] = false; });
let spT = 0; function spaceTwice() { const n = performance.now(); if (playing() && G.mode === 'build' && n - spT < 320) { G.P.fly = !G.P.fly; G.P.vy = 0; HOOK.toast(G.P.fly ? 'Flying. Space goes up, C goes down' : 'Walking'); spT = 0; } else spT = n; }
const letGo = () => { for (const k in HELD) HELD[k] = false; MS.l = MS.r = false; IN.use = IN.alt = IN.held = false; IN.mx = IN.mz = 0; IN.jump = IN.sprint = IN.down = false; TCH.joy = TCH.look = null; TCH.b = {}; };
addEventListener('blur', () => { letGo(); if (playing()) act('pause'); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { letGo(); if (playing()) act('pause'); saveNow('leave'); } }); addEventListener('pagehide', () => saveNow('leave'));

/* ---- mouse. Where the browser will not lock it, the pointer itself steers, and the edges keep turning ---- */
function lockMouse() { if (TCH.on || MS.lock || MS.free) return; if (!canvas.requestPointerLock) { MS.free = true; return; } MS.tried++; try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(e => { if (/security|sandbox|not supported|denied|allow/i.test((e && (e.name + e.message)) || '') || MS.tried > 3 && !MS.seen) freeMouse(); }); } catch (e) { freeMouse(); } }
function freeMouse() { if (MS.free) return; MS.free = true; HOOK.toast('This window will not hold the mouse, so just move it: the edges keep turning'); }
function unlockMouse() { if (MS.lock) { MS.mine = true; document.exitPointerLock(); } }
document.addEventListener('pointerlockchange', () => { MS.lock = document.pointerLockElement === canvas; if (MS.lock && !playing()) { MS.seen++; MS.mine = true; document.exitPointerLock(); } else if (MS.lock) { MS.seen++; MS.mine = false; UI.root.classList.add('locked'); } else { UI.root.classList.remove('locked'); letGo(); if (!MS.mine && playing()) act('pause'); MS.mine = false; } });
document.addEventListener('pointerlockerror', () => { if (MS.tried > 1 && !MS.seen) freeMouse(); });
document.addEventListener('mousemove', e => { MS.x = e.clientX / innerWidth; MS.y = e.clientY / innerHeight; MS.in = true; if (MS.lock || MS.free && playing()) { const l = 260; MS.dx += clamp(e.movementX, -l, l); MS.dy += clamp(e.movementY, -l, l); } }); document.addEventListener('mouseleave', () => { MS.in = false; });
canvas.addEventListener('mousedown', e => { if (TCH.on && performance.now() - TCH.last < 900) return; DEV = 'key'; audioStart(); e.preventDefault(); if (!playing()) return; if (!MS.lock && !MS.free) { lockMouse(); return; } if (e.button === 0) { MS.l = true; pressUse(); } else if (e.button === 2) { MS.r = true; pressAlt(); } else if (e.button === 1) act('do'); });
addEventListener('mouseup', e => { if (e.button === 0) MS.l = false; if (e.button === 2) MS.r = false; }); addEventListener('contextmenu', e => e.preventDefault());
addEventListener('wheel', e => { if (!playing()) return; const s = Math.sign(e.deltaY); if (!s) return; const n = performance.now(); if (n - (MS.wt || 0) < 45) return; MS.wt = n; if (G.build) { if (e.shiftKey) { G.build.rot += s; ui('click', .3); } else act(s > 0 ? 'nextp' : 'prevp'); } else act('slot', (G.P.sel + s + 8) % 8); }, { passive: true });
function pressUse() { if (!playing() || G.P.dead) return; if (G.build) { placeBuild(); G.build.rep = .42; } IN.held = true; }
function pressAlt() { if (!playing() || G.P.dead) return; if (G.build) { if (G.build.kind === 'shape') placeCut(); else breakPiece(); } }
function placeCut() { const B = G.build, k = B.key; B.key = 'cut'; placeBuild(); B.key = k; B.rep = .3; }

/* ---- touch: left thumb walks, right thumb looks; a finger the browser forgot to lift is let go ---- */
const JR = 58;
function touchOn() { if (!TCH.on) { TCH.on = true; UI.root.classList.add('touch'); UI.dirty = true; } DEV = 'touch'; }
function syncTouches(e) { const S = new Set(); for (const t of e.touches) S.add(t.identifier); if (TCH.joy && !S.has(TCH.joy.id)) { TCH.joy = null; UI.joy(null); } if (TCH.look && !S.has(TCH.look.id)) TCH.look = null; for (const k in TCH.b) if (!S.has(TCH.b[k])) { delete TCH.b[k]; UI.tbtn(k, false); } }
canvas.addEventListener('touchstart', e => {
  e.preventDefault(); touchOn(); audioStart(); syncTouches(e); if (!playing()) return; for (const t of e.changedTouches) { const left = CFG.lefty ? t.clientX > innerWidth * .56 : t.clientX < innerWidth * .44; if (left && !TCH.joy) { TCH.joy = { id: t.identifier, x0: t.clientX, y0: t.clientY, x: 0, y: 0 }; UI.joy(TCH.joy); } else if (!TCH.look) TCH.look = { id: t.identifier, x: t.clientX, y: t.clientY, x0: t.clientX, y0: t.clientY, t0: performance.now(), moved: 0 }; }
}, { passive: false });
canvas.addEventListener('touchmove', e => {
  e.preventDefault(); syncTouches(e); for (const t of e.changedTouches) { const J = TCH.joy, L = TCH.look; if (J && t.identifier === J.id) { let dx = t.clientX - J.x0, dy = t.clientY - J.y0; const l = hyp2(dx, dy); if (l > JR) { J.x0 += dx * (1 - JR / l); J.y0 += dy * (1 - JR / l); dx *= JR / l; dy *= JR / l; } J.x = dx / JR; J.y = dy / JR; UI.joy(J); } else if (L && t.identifier === L.id) { const dx = t.clientX - L.x, dy = t.clientY - L.y; L.x = t.clientX; L.y = t.clientY; L.moved += Math.abs(dx) + Math.abs(dy); MS.dx += dx * 2.0; MS.dy += dy * 2.0; } }
}, { passive: false });
const touchEnd = e => { e.preventDefault(); TCH.last = performance.now(); const L = TCH.look; if (L) for (const t of e.changedTouches) if (t.identifier === L.id && L.moved < 14 && performance.now() - L.t0 < 260 && e.type !== 'touchcancel') tapWorld(); syncTouches(e); }; canvas.addEventListener('touchend', touchEnd, { passive: false }); canvas.addEventListener('touchcancel', touchEnd, { passive: false });
function tapWorld() { if (!playing() || G.P.dead) return; if (G.build) { placeBuild(); return; } const w = lookedAt(); if (w && w.go) { w.go(); return; } TCH.tap = .12; }
/* the round buttons on the right: held ones fill TCH.b, the rest act at once */
function bindT_(el, k, hold) {
  el.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); touchOn(); audioStart(); syncTouches(e); el.classList.add('on'); TCH.b[k] = e.changedTouches[0].identifier; if (k === 'use') pressUse(); else if (k === 'alt') { pressAlt(); } else if (k === 'dodge') IN.dodge = true; else if (k === 'jump') spaceTwice(); else if (!hold) act(k); }, { passive: false });
  const up = e => { e.preventDefault(); e.stopPropagation(); TCH.last = performance.now(); el.classList.remove('on'); delete TCH.b[k]; syncTouches(e); }; el.addEventListener('touchend', up, { passive: false }); el.addEventListener('touchcancel', up, { passive: false }); el.addEventListener('mousedown', e => { e.preventDefault(); if (performance.now() - (TCH.last || -1e9) > 900) { if (k === 'use') pressUse(); else if (k === 'dodge') IN.dodge = true; else if (!hold) act(k); if (hold) { TCH.b[k] = -1; addEventListener('mouseup', () => delete TCH.b[k], { once: true }); } } });
}

/* ---- gamepad ---- */
const PB = { 0: 'jump', 1: 'dodge', 2: 'do', 3: 'bag', 4: 'prev', 5: 'next', 8: 'map', 9: 'pause', 10: 'run', 11: 'rotate', 12: 'build', 13: 'journal', 14: 'prevp', 15: 'nextp' };
function padTick(dt) {
  GPD.mx = GPD.mz = 0; GPD.jump = GPD.use = GPD.alt = GPD.run = GPD.down = false; let g = null; try { for (const p of navigator.getGamepads ? navigator.getGamepads() : []) if (p && p.connected && p.axes.length >= 4) { g = p; break; } } catch (e) { return; } if (!g) return; const dz = v => Math.abs(v) < .16 ? 0 : (v - Math.sign(v) * .16) / .84, a = g.axes.map(dz), was = GPD.p, now = {}; for (let i = 0; i < 16; i++) now[i] = !!(g.buttons[i] && (g.buttons[i].pressed || g.buttons[i].value > .4)); GPD.p = now; const any = a.some(v => v) || Object.values(now).some(v => v); if (any) { DEV = 'pad'; if (Object.values(now).some(v => v)) audioStart(); }
  if (UI.scr || !UI.live) { for (const i in now) if (now[i] && !was[i]) { if (i === '0') UI.navGo(); else if (i === '1') act('esc'); else if (i === '9') act('esc'); else if (i === '3' && (UI.scr === 'bag' || UI.scr === 'chest')) act('bag'); else if (+i >= 12) UI.nav(i === '12' ? 'u' : i === '13' ? 'd' : i === '14' ? 'l' : 'r'); } GPD.nt = (GPD.nt || 0) - dt; if (GPD.nt <= 0 && (Math.abs(a[0]) > .5 || Math.abs(a[1]) > .5)) { GPD.nt = .2; UI.nav(Math.abs(a[0]) > Math.abs(a[1]) ? (a[0] > 0 ? 'r' : 'l') : a[1] > 0 ? 'd' : 'u'); } if (!a[0] && !a[1]) GPD.nt = 0; return; }
  GPD.mx = a[0]; GPD.mz = -a[1]; MS.dx += Math.sign(a[2]) * a[2] * a[2] * 1450 * dt; MS.dy += Math.sign(a[3]) * a[3] * a[3] * 1000 * dt; GPD.jump = now[0]; GPD.use = now[7]; GPD.alt = now[6]; if (now[10] && !was[10]) GPD.runs = !GPD.runs; if (hyp2(a[0], a[1]) < .3) GPD.runs = false; GPD.run = GPD.runs; GPD.down = now[1] && (G.P.fly || G.P.water === 2);
  for (const i in now) if (now[i] && !was[i]) { if (i === '0') spaceTwice(); if (i === '7') pressUse(); if (i === '6') pressAlt(); const k = PB[i]; if (k === 'dodge') IN.dodge = true; else if (k === 'prev') act('slot', (G.P.sel + 7) % 8); else if (k === 'next') act('slot', (G.P.sel + 1) % 8); else if (k && k !== 'jump' && k !== 'run') act(k); }
}

/* ---- once a frame: everything held, turned into what the rules read ---- */
function inputTick(dt) {
  padTick(dt); const live = playing() && !G.P.dead; if (!live) { IN.mx = IN.mz = 0; IN.jump = IN.sprint = IN.use = IN.alt = IN.down = IN.held = false; IN.dodge = false; MS.dx = MS.dy = 0; return; }
  const J = TCH.joy, b = TCH.b; let mx = (HELD.right ? 1 : 0) - (HELD.left ? 1 : 0) + (GPD.mx || 0), mz = (HELD.fwd ? 1 : 0) - (HELD.back ? 1 : 0) + (GPD.mz || 0); if (J) { mx += J.x; mz -= J.y; } IN.mx = clamp(mx, -1, 1); IN.mz = clamp(mz, -1, 1); IN.jump = !!(HELD.jump || GPD.jump || b.jump !== undefined); IN.sprint = !!(HELD.run || GPD.run || (J && hyp2(J.x, J.y) > .93 && J.y < -.5)); IN.down = !!((HELD.dodge || GPD.down || b.dodge !== undefined) && (G.P.fly || G.P.water === 2 || true) && (G.P.fly || G.P.water === 2 || G.P.climb > 0)); if (IN.down && (G.P.fly || G.P.water === 2)) IN.dodge = false;
  if (TCH.tap > 0) TCH.tap -= dt; IN.held = MS.l || GPD.use || b.use !== undefined; IN.use = !G.build && (IN.held || TCH.tap > 0); IN.alt = !G.build && (MS.r || GPD.alt || b.alt !== undefined); if (G.build) { const B = G.build; if (IN.held && (B.rep -= dt) <= 0) { const s = B.kind === 'shape'; if (s) placeBuild(); B.rep = s ? .26 : 9; } if (MS.r && B.kind === 'shape' && (B.rep2 = (B.rep2 || .4) - dt) <= 0) { placeCut(); B.rep2 = .26; } if (!MS.r) B.rep2 = .4; }
  if (MS.free && !TCH.on && MS.in) { const e = .07; if (MS.x < e) MS.dx -= (1 - MS.x / e) * 900 * dt; if (MS.x > 1 - e) MS.dx += (1 - (1 - MS.x) / e) * 900 * dt; if (MS.y < e) MS.dy -= (1 - MS.y / e) * 500 * dt; if (MS.y > 1 - e) MS.dy += (1 - (1 - MS.y) / e) * 500 * dt; }
  const P = G.P, z = VIEW.fov / (64 * PI / 180), k = .00215 * CFG.sens * z; HV.dx = (HV.dx || 0) + MS.dx; HV.dy = (HV.dy || 0) + MS.dy; P.yaw -= MS.dx * k; P.pitch = clamp(P.pitch - MS.dy * k * (CFG.inv ? -1 : 1), -1.54, 1.54); P.yaw = ((P.yaw + PI) % TAU + TAU) % TAU - PI; MS.dx = MS.dy = 0;
}

/* ---- what the buttons mean ---- */
function act(k, v) {
  const S = UI.scr; if (k === 'esc') { UI.back(); return; } if (!G || G.demo || !UI.live) return; if (S) { if (k === 'bag' && (S === 'bag' || S === 'chest')) UI.close(); else if (k === 'build' && S === 'build') UI.close(); else if (k === 'map' && S === 'map') UI.close(); else if (k === 'journal' && S === 'journal') UI.close(); else if (k === 'pause' && S === 'pause') UI.close(); else if (k === 'slot' && S === 'bag') UI.hot(v); else if (k === 'help' && S === 'help') UI.back(); return; }
  const P = G.P; if (k === 'pause') { UI.open('pause'); return; } if (P.dead) return;
  switch (k) {
    case 'bag': UI.open('bag'); break; case 'map': UI.open('map'); break; case 'journal': UI.open('journal'); break; case 'help': UI.open('help'); break; case 'build': if (G.build) buildMenu(null); UI.open('build'); break;
    case 'do': if (G.build) { act('build'); break; } { const w = lookedAt(); if (w && w.go) w.go(); else { const h = lookAt(3.7, null, null, true); if (h && h.kind === 'mob') break; } } break;
    case 'slot': if (G.build) buildMenu(null); if (P.sel !== v) { P.sel = v; ui('click', .22); P.eat = P.draw = 0; UI.named = 2; } UI.dirty = true; break; case 'rotate': if (G.build) { G.build.rot++; ui('click', .3); } break; case 'free': if (G.build && G.build.kind === 'piece') { G.build.free = !G.build.free; HOOK.toast(G.build.free ? 'Placing freely' : 'Pieces snap together'); } break; case 'takedown': if (G.build) breakPiece(); break; case 'nextp': case 'prevp': if (G.build) UI.cycle(k === 'nextp' ? 1 : -1); break; case 'stop': buildMenu(null); break;
  }
}
