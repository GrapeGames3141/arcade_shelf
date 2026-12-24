/* The Arcade Shelf browser: the play layer.
 *
 * The app puts this in front of every game, before the game's own code runs, on every platform. The games know nothing
 * about it and need no changes. It adds what a normal browser tab does not have:
 *   - a pause menu that really stops the game: pictures, timers and sound
 *   - picture sharpness: "Automatic" lowers it when a game runs slowly on this device, and only if that helps
 *   - a speed counter
 *   - controllers: games without controller support get keys and a pointer from it
 *   - on a computer: F10, or holding Escape, for the menu, and F11 for the full screen
 *   - on Android: saving pictures, sharing and turning the screen, which its web view cannot do alone
 *
 * The app talks to it through window.__shelfPlay and sets window.__shelfCfg just before this file:
 *   {name, kind:'android'|'desktop', sharp:'auto'|'sharp'|'fast', fps:bool, keys:[...], move:0..3, pad:bool, kids:bool,
 *    hz:highest screen speed, rate:chosen screen speed, tip:bool, own:bool, swipe:bool (Android: gestures, no buttons)}
 */
(() => {
  'use strict';
  if (window.__shelfPlay || window.top !== window.self) return;
  const cfg = Object.assign({ name: '', kind: 'desktop', sharp: 'auto', fps: false, keys: [], move: 1, pad: false, kids: false, hz: 60, rate: 0, tip: false, own: true }, window.__shelfCfg || {});
  try { delete window.__shelfCfg; } catch (_) { /* not important */ }
  // Settings changed in the menu must survive "Start again", which loads the page anew with the first settings.
  const CHANGED = '__shelf-set';
  try { Object.assign(cfg, JSON.parse(sessionStorage.getItem(CHANGED) || '{}')); } catch (_) { /* no storage */ }
  function prefer(key, value) {
    cfg[key] = value; tell({ cmd: 'pref', key, value });
    try { sessionStorage.setItem(CHANGED, JSON.stringify({ sharp: cfg.sharp, fps: cfg.fps, rate: cfg.rate })); } catch (_) { /* no storage */ }
  }
  // The app keeps the games itself. The site's offline worker would only store them a second time.
  if (cfg.own && window.ServiceWorkerContainer) ServiceWorkerContainer.prototype.register = function register() { return Promise.reject(new DOMException('The app keeps this game itself', 'NotSupportedError')); };
  const tell = message => {
    try {
      const text = JSON.stringify(message);
      if (window.shelfHost) window.shelfHost.postMessage(text); else if (window.ipc) window.ipc.postMessage(text);
    } catch (_) { /* the app is not listening */ }
  };
  const now = performance.now.bind(performance);

  // ---------- pictures: count them, and hold them while paused ----------
  const raf = window.requestAnimationFrame.bind(window), caf = window.cancelAnimationFrame.bind(window);
  const held = new Map(), moved = new Map();
  let paused = false;
  const STEP = new Float32Array(240);
  let steps = 0, lastFrame = 0;
  function countFrame(t) {
    if (t === lastFrame) return;
    const d = t - lastFrame; lastFrame = t;
    if (d > 0 && d < 1000) { STEP[steps % STEP.length] = d; steps++; tune(t, d); }
  }
  const ask = (cb, own) => {
    const id = raf(t => {
      if (own !== undefined) moved.delete(own);
      if (paused) { held.set(own === undefined ? id : own, cb); return; }
      countFrame(t);
      cb.call(window, t);
    });
    return id;
  };
  window.requestAnimationFrame = function requestAnimationFrame(cb) { return typeof cb === 'function' ? ask(cb) : raf(cb); };
  window.cancelAnimationFrame = function cancelAnimationFrame(id) {
    held.delete(id);
    if (moved.has(id)) { caf(moved.get(id)); moved.delete(id); } else caf(id);
  };
  // Average speed and the slowest frames of the last few seconds.
  function speed() {
    const n = Math.min(steps, STEP.length); if (n < 10) return null;
    const a = Array.from(STEP.subarray(0, n)).sort((x, y) => x - y);
    const mean = a.reduce((s, x) => s + x, 0) / n;
    return { fps: 1000 / mean, low: 1000 / a[Math.floor(n * .99)] };
  }

  // ---------- timers ----------
  const setT = window.setTimeout.bind(window), clearT = window.clearTimeout.bind(window), setI = window.setInterval.bind(window);
  const late = new Map();
  window.setTimeout = function setTimeout(fn, ms, ...args) {
    if (typeof fn !== 'function') return setT(fn, ms);
    const id = setT(() => { if (paused) late.set(id, () => fn.apply(window, args)); else fn.apply(window, args); }, ms);
    return id;
  };
  window.setInterval = function setInterval(fn, ms, ...args) {
    return typeof fn === 'function' ? setI(() => { if (!paused) fn.apply(window, args); }, ms) : setI(fn, ms);
  };
  window.clearTimeout = function clearTimeout(id) { late.delete(id); clearT(id); };
  window.clearInterval = function clearInterval(id) { late.delete(id); clearT(id); };

  // ---------- sound ----------
  const sounds = new Set(), quiet = [];
  for (const name of ['AudioContext', 'webkitAudioContext']) {
    if (typeof window[name] !== 'function') continue;
    window[name] = new Proxy(window[name], { construct(make, args, target) { const ctx = Reflect.construct(make, args, target); sounds.add(new WeakRef(ctx)); return ctx; } });
  }
  if (window.HTMLMediaElement) {
    const start = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function play() { if (!this.__shelfSeen) { Object.defineProperty(this, '__shelfSeen', { value: true }); sounds.add(new WeakRef(this)); } return start.call(this); };
  }
  function hush() {
    for (const ref of sounds) {
      const s = ref.deref(); if (!s) { sounds.delete(ref); continue; }
      if (s.suspend ? s.state === 'running' : !s.paused) { quiet.push(s); try { s.suspend ? s.suspend().catch(() => {}) : s.pause(); } catch (_) { /* already gone */ } }
    }
  }
  function unhush() { for (const s of quiet.splice(0)) try { const p = s.resume ? s.resume() : s.play(); if (p) p.catch(() => {}); } catch (_) { /* already gone */ } }

  function pause() { if (paused) return; paused = true; hush(); }
  function resume() {
    if (!paused) return;
    paused = false; lastFrame = 0; tuning.from = 0; unhush();
    for (const [id, cb] of [...held]) { held.delete(id); moved.set(id, ask(cb, id)); }
    for (const [id, fn] of [...late]) { late.delete(id); setT(fn, 0); }
  }

  // ---------- sharpness ----------
  // Games multiply their size by devicePixelRatio. Lowering the number they see draws fewer dots and runs faster.
  const ratio = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio') || Object.getOwnPropertyDescriptor(Window.prototype, 'devicePixelRatio') || { get: () => 1 };
  const real = () => (ratio.get ? ratio.get.call(window) : 1) || 1;
  const MEMO = '__shelf-sharp';
  let cap = 0;
  const shown = () => { const r = real(); return cap && cap < r ? cap : r; };
  try {
    Object.defineProperty(window, 'devicePixelRatio', { configurable: true, enumerable: true, get: shown, set(v) { Object.defineProperty(window, 'devicePixelRatio', { value: v, writable: true, configurable: true, enumerable: true }); } });
  } catch (_) { /* then the setting has no effect */ }
  const memo = v => { try { const k = MEMO + ':' + location.pathname; if (v === undefined) return +localStorage.getItem(k) || 0; v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch (_) { /* no storage */ } return 0; };
  const lower = () => { const r = shown(); return (real() > 1.25 ? [2, 1.5, 1.25, 1] : [1, .75]).find(x => x < r - .05) || 0; };
  function setCap(v) { if (v === cap) return; cap = v; window.dispatchEvent(new Event('resize')); }
  // Automatic: if a game stays under 42 pictures a second for four seconds, draw fewer dots. If that does not make it
  // at least a tenth faster, dots were not the problem: go back to the sharp picture and leave it alone.
  const tuning = { on: false, from: 0, n: 0, slow: 0, before: 0, back: 0, wait: 0, log: [] };
  function tune(t, d) {
    if (!tuning.on || paused) return;
    if (!tuning.from) { tuning.from = t; tuning.n = 0; return; }
    if (t < tuning.wait) { tuning.from = t; tuning.n = 0; return; }
    tuning.n++;
    if (t - tuning.from < 2000) return;
    const fps = tuning.n * 1000 / (t - tuning.from); tuning.from = t; tuning.n = 0;
    if (tuning.before) {
      const better = fps > tuning.before * 1.1;
      tuning.log.push([shown(), Math.round(tuning.before), Math.round(fps), better]);
      if (!better) { tuning.on = false; tuning.before = 0; setCap(tuning.back); memo(tuning.back); return; }
      tuning.before = 0; memo(cap);
    }
    if (fps >= 42) { tuning.slow = 0; return; }
    if (++tuning.slow < 2) return;
    const next = lower(); tuning.slow = 0;
    if (!next) { tuning.on = false; return; }
    tuning.before = fps; tuning.back = cap; tuning.wait = t + 1500;
    setCap(next);
  }
  function sharpness(mode, first) {
    cfg.sharp = mode; tuning.on = mode === 'auto'; tuning.from = tuning.before = tuning.slow = 0; tuning.wait = now() + (first ? 3000 : 500);
    const want = mode === 'fast' ? (real() > 1.25 ? 1.25 : .75) : mode === 'auto' ? memo() : 0;
    if (first) cap = want; else { if (mode === 'auto') memo(0); setCap(mode === 'auto' ? 0 : want); }
  }
  sharpness(cfg.sharp, true);

  // ---------- the menu ----------
  const CSS = `:host{all:initial;font:16px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#f3f1e4;-webkit-user-select:none;user-select:none}
*{box-sizing:border-box}[hidden]{display:none!important}
.fps{position:absolute;left:max(8px,env(safe-area-inset-left));top:max(8px,env(safe-area-inset-top));padding:3px 9px;border-radius:9px;background:#000b;font:600 12px/1.5 ui-monospace,Menlo,Consolas,monospace;color:#d8f56b}
.tip{position:absolute;left:50%;bottom:7%;transform:translateX(-50%);width:max-content;max-width:calc(100% - 28px);padding:10px 18px;border-radius:22px;text-align:center;background:#121713e6;box-shadow:0 6px 24px #0009;font-weight:600;font-size:14px;transition:opacity .4s}
.dot{position:absolute;width:26px;height:26px;margin:-13px;border-radius:50%;border:3px solid #d8f56b;box-shadow:0 0 0 2px #000a,inset 0 0 0 2px #000a}
.back{position:absolute;inset:0;display:grid;place-items:center;background:#0a0d0bcc;pointer-events:auto;touch-action:none;padding:14px;overflow:auto}
.card{width:min(400px,100%);padding:20px;border-radius:22px;background:linear-gradient(#232b25,#171d18);box-shadow:0 1px 0 #ffffff1c inset,0 24px 60px #000c}
@media (max-height:470px){.card{width:min(660px,100%);padding:14px;columns:2;column-gap:12px}.card>*{break-inside:avoid}.card h2{font-size:18px!important}.card button{min-height:42px;margin-bottom:7px}}
.card h2{margin:0 0 2px;font:800 21px/1.2 inherit;font-size:21px;font-weight:800;letter-spacing:-.02em}.card p{margin:0 0 14px;font-size:13px;color:#a8b1a4}
button{all:unset;box-sizing:border-box;display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:50px;margin:0 0 9px;padding:8px 16px;border-radius:14px;background:#ffffff12;font-weight:650;cursor:pointer}
button b{font-weight:650;color:#d8f56b;text-align:right}button.on,button:hover{background:#ffffff24}button.on{box-shadow:0 0 0 2px #d8f56b}
button.main{background:#d8f56b;color:#121713;justify-content:center}button.main.on{box-shadow:0 0 0 2px #121713,0 0 0 5px #d8f56b}`;
  let root = null, el = {}, open = false, pick = 0, items = [];
  function layer() {
    if (root) { if (!root.isConnected) (document.documentElement || document).append(root); return; }
    root = document.createElement('div'); root.id = 'shelf-layer';
    // Set on the element itself, so that no rule of a game's own style sheet can move or hide it.
    for (const [k, v] of Object.entries({ display: 'block', position: 'fixed', inset: '0', width: 'auto', height: 'auto', 'max-width': 'none', 'max-height': 'none', margin: '0', padding: '0', border: '0', background: 'none', opacity: '1', visibility: 'visible', transform: 'none', filter: 'none', animation: 'none', transition: 'none', overflow: 'visible', 'pointer-events': 'none', 'z-index': '2147483647' })) root.style.setProperty(k, v, 'important');
    const shade = root.attachShadow({ mode: 'closed' });
    try { const sheet = new CSSStyleSheet(); sheet.replaceSync(CSS); shade.adoptedStyleSheets = [sheet]; } catch (_) { const s = document.createElement('style'); s.textContent = CSS; shade.append(s); }
    for (const name of ['fps', 'tip', 'dot', 'back']) { el[name] = document.createElement('div'); el[name].className = name; el[name].hidden = true; shade.append(el[name]); }
    (document.documentElement || document).append(root);
  }
  // Above everything, even above a game's own dialogs and full screen parts.
  function front() { layer(); try { if (root.showPopover) { root.popover = 'manual'; if (root.matches(':popover-open')) root.hidePopover(); root.showPopover(); } } catch (_) { /* the z-index still helps */ } }
  const SHARP = { auto: 'Automatic', sharp: 'Sharpest', fast: 'Fastest' };
  const KEYNAME = { Space: 'Space', Enter: 'Enter', ShiftLeft: 'Shift' };
  function entries() {
    const list = [
      { text: 'Continue', main: true, go: close },
      { text: 'Start again', go: () => { close(); location.reload(); } },
      { text: 'Picture', value: SHARP[cfg.sharp] + (shown() < real() ? ` (${+shown().toFixed(2)} of ${+real().toFixed(2)})` : ''), go: () => { const all = Object.keys(SHARP); sharpness(all[(all.indexOf(cfg.sharp) + 1) % all.length]); prefer('sharp', cfg.sharp); } },
    ];
    if (cfg.kind === 'desktop') list.push({ text: 'Full screen', value: 'F11', go: () => fullKey() });
    if (cfg.hz > 65) list.push({ text: 'Screen speed', value: cfg.rate === 60 ? '60, saves battery' : `Up to ${Math.round(cfg.hz)}`, go: () => prefer('rate', cfg.rate === 60 ? 0 : 60) });
    list.push({ text: 'Speed counter', value: cfg.fps ? 'On' : 'Off', go: () => { prefer('fps', !cfg.fps); meter(); } });
    list.push({ text: cfg.kids ? 'Back to my games' : 'Back to the shelf', go: leave });
    return list;
  }
  function leave() { close(); pause(); tell({ cmd: 'leave' }); }
  function draw() {
    items = entries(); pick = Math.min(pick, items.length - 1);
    const s = speed(), card = document.createElement('div'); card.className = 'card';
    const h = document.createElement('h2'); h.textContent = cfg.name || document.title || location.hostname;
    const p = document.createElement('p'); p.textContent = (cfg.own ? '' : location.hostname + ' · ') + (s ? `Paused at ${Math.round(s.fps)} pictures a second` : 'Paused') + (padHelp() ? ' · ' + padHelp() : '');
    card.append(h, p);
    items.forEach((item, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.i = i; if (item.main) b.classList.add('main'); if (i === pick) b.classList.add('on');
      b.append(item.text); if (item.value) { const v = document.createElement('b'); v.textContent = item.value; b.append(v); }
      card.append(b);
    });
    el.back.replaceChildren(card);
  }
  function openMenu() {
    if (open) return; layer(); open = true; pick = 0; pause(); letGo();
    try { if (document.pointerLockElement) document.exitPointerLock(); } catch (_) { /* fine */ }
    draw(); el.back.hidden = false; el.tip.hidden = true; front();
  }
  function close() { if (!open) return; open = false; el.back.hidden = true; resume(); }
  const act = i => { const item = items[i]; if (!item) return; pick = i; item.go(); if (open) draw(); };
  function tip(text, ms = 3200) { layer(); el.tip.textContent = text; el.tip.style.opacity = 1; el.tip.hidden = false; front(); setT(() => { el.tip.style.opacity = 0; setT(() => { el.tip.hidden = true; }, 450); }, ms); }
  let meterTimer = 0;
  function meter() {
    clearT(meterTimer); layer(); el.fps.hidden = !cfg.fps; if (!cfg.fps) return; front();
    meterTimer = setI(() => { const s = speed(); el.fps.textContent = s && now() - lastFrame < 1500 ? `${Math.round(s.fps)} fps · slowest ${Math.round(s.low)} · ×${+shown().toFixed(2)}` : 'still picture'; }, 500);
  }

  // While the menu is open the game must not see any input. These listeners are registered before the game's own, so
  // they come first; they are passive, so they never slow scrolling down.
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'mousedown', 'mousemove', 'mouseup', 'click', 'dblclick', 'contextmenu', 'touchstart', 'touchmove', 'touchend', 'touchcancel', 'wheel'])
    window.addEventListener(type, e => {
      if (!open) return;
      e.stopImmediatePropagation();
      if (type !== 'click') return;
      const x = e.clientX, y = e.clientY;
      for (const b of el.back.querySelectorAll('button')) { const r = b.getBoundingClientRect(); if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return act(+b.dataset.i); }
    }, { capture: true, passive: true });
  let escTimer = 0;
  for (const type of ['keydown', 'keyup', 'keypress'])
    window.addEventListener(type, e => {
      if (cfg.kind === 'desktop' && (e.key === 'F10' || e.key === 'F11')) { e.preventDefault(); e.stopImmediatePropagation(); if (type === 'keydown' && !e.repeat) e.key === 'F10' ? toggle() : fullKey(); return; }
      // Some keyboards hide F10 behind another key, so holding Escape does the same.
      if (cfg.kind === 'desktop' && e.key === 'Escape' && e.isTrusted) { if (type === 'keyup') { clearT(escTimer); escTimer = 0; } else if (!escTimer && !open) escTimer = setT(openMenu, 700); }
      if (!open) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (type === 'keydown' && (!e.repeat || e.key.startsWith('Arrow'))) steer(({ ArrowUp: 'up', ArrowDown: 'down', Enter: 'go', ' ': 'go', Escape: 'close' })[e.key]);
    }, { capture: true });
  function steer(what) {
    if (what === 'close') close(); else if (what === 'go') act(pick);
    else if (what) { pick = (pick + (what === 'up' ? items.length - 1 : 1)) % items.length; draw(); }
  }
  const toggle = () => { open ? close() : openMenu(); return true; };

  // ---------- controllers ----------
  const PAD = 97531;                       // the pointer number of the controller's pointer
  const pads = navigator.getGamepads ? navigator.getGamepads.bind(navigator) : () => [];
  let asks = false, looping = false, startHeld = 0, startDone = false;
  if (navigator.getGamepads) try { Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: function getGamepads() { asks = true; return open || paused ? [] : pads(); } }); } catch (_) { /* fine */ }
  const CODE = { Space: [' ', 32], Enter: ['Enter', 13], Escape: ['Escape', 27], Tab: ['Tab', 9], ShiftLeft: ['Shift', 16], ArrowLeft: ['ArrowLeft', 37], ArrowUp: ['ArrowUp', 38], ArrowRight: ['ArrowRight', 39], ArrowDown: ['ArrowDown', 40] };
  const down = new Set();
  function key(code, press) {
    if (!code || press === down.has(code)) return;
    press ? down.add(code) : down.delete(code);
    const [name, number] = CODE[code] || [code.slice(3).toLowerCase(), code.charCodeAt(3)];
    const e = new KeyboardEvent(press ? 'keydown' : 'keyup', { key: name, code, keyCode: number, which: number, bubbles: true, cancelable: true, composed: true, shiftKey: down.has('ShiftLeft') });
    if (e.keyCode !== number) for (const k of ['keyCode', 'which']) Object.defineProperty(e, k, { get: () => number });
    (document.activeElement || document.body || document).dispatchEvent(e);
  }
  const spot = { x: innerWidth / 2, y: innerHeight / 2, seen: 0, held: null, grab: null, buttons: 0 };
  for (const [name, fake] of [['setPointerCapture', el2 => { spot.grab = el2; }], ['releasePointerCapture', () => { spot.grab = null; }], ['hasPointerCapture', el2 => spot.grab === el2]]) {
    const own = Element.prototype[name]; if (!own) continue;
    Element.prototype[name] = function (id) { return id === PAD ? fake(this) : own.call(this, id); };
  }
  function point(type, button, dx = 0, dy = 0) {
    const at = spot.grab || document.elementFromPoint(spot.x, spot.y) || document.body; if (!at) return;
    const init = { bubbles: true, cancelable: true, composed: true, view: window, clientX: spot.x, clientY: spot.y, screenX: spot.x, screenY: spot.y, movementX: dx, movementY: dy, button, buttons: spot.buttons };
    if (type !== 'click') at.dispatchEvent(new PointerEvent('pointer' + type, { ...init, pointerId: PAD, pointerType: 'mouse', isPrimary: true, pressure: spot.buttons ? .5 : 0 }));
    at.dispatchEvent(new MouseEvent(type === 'click' ? 'click' : 'mouse' + type, init));
  }
  function press(button, isDown) {
    const bit = button === 2 ? 2 : 1, was = !!(spot.buttons & bit); if (was === isDown) return;
    if (isDown) { spot.buttons |= bit; spot.held = document.elementFromPoint(spot.x, spot.y); point('down', button); return; }
    spot.buttons &= ~bit; point('up', button);
    const end = document.elementFromPoint(spot.x, spot.y); spot.grab = null;
    if (button === 0 && end && (end === spot.held || end.contains(spot.held) || spot.held && spot.held.contains(end))) {
      point('click', 0);
      if (end.matches && end.matches('input,select,textarea')) end.focus();
    }
  }
  function letGo() { for (const code of [...down]) key(code, false); if (spot.buttons & 1) press(0, false); if (spot.buttons & 2) press(2, false); }
  const actions = () => cfg.keys.filter(k => !['Space', 'Enter', 'Escape', 'Tab', 'KeyP'].includes(k));
  const first = (...codes) => codes.find(c => cfg.keys.includes(c));
  function padHelp() {
    if (cfg.pad || asks || ![...pads()].some(Boolean)) return '';
    const k = actions(), names = [['A', first('Space', 'Enter')], ['B', k[0]], ['X', k[1]], ['Y', k[2]]].filter(x => x[1]);
    return 'Controller: ' + names.map(([b, c]) => `${b} = ${KEYNAME[c] || c.slice(3)}`).join(', ') + (names.length ? ', ' : '') + 'right stick = pointer';
  }
  const before = {}; let lastPad = 0;
  function readPads(t) {
    const pad = [...pads()].find(Boolean);
    if (!pad) { looping = false; letGo(); el.dot && (el.dot.hidden = true); return; }
    raf(readPads);
    const dt = Math.min(50, t - lastPad); lastPad = t;
    const b = i => !!(pad.buttons[i] && (pad.buttons[i].pressed || pad.buttons[i].value > .4)), ax = i => { const v = pad.axes[i] || 0; return Math.abs(v) < .18 ? 0 : v; };
    const hit = (n, v) => { const was = before[n]; before[n] = v; return v && !was; };
    const up = b(12) || ax(1) < -.5, dn = b(13) || ax(1) > .5, lf = b(14) || ax(0) < -.5, rt = b(15) || ax(0) > .5;
    // Hold Start for a moment, or press the middle button: the menu.
    if (b(9)) { startHeld = startHeld || t; if (t - startHeld > 700 && !startDone) { startDone = true; toggle(); } } else { if (startHeld && !startDone && !open && !cfg.pad && !asks) { const c = first('KeyP', 'Escape', 'Enter'); key(c, true); setT(() => key(c, false), 60); } startHeld = 0; startDone = false; }
    if (hit('guide', b(16))) toggle();
    if (open) { if (hit('mu', up)) steer('up'); if (hit('md', dn)) steer('down'); if (hit('ma', b(0))) steer('go'); if (hit('mb', b(1))) steer('close'); return; }
    if (cfg.pad || asks || paused) return;
    const wasd = cfg.move === 2 || cfg.move === 3;
    key(wasd ? 'KeyW' : 'ArrowUp', up); key(wasd ? 'KeyS' : 'ArrowDown', dn); key(wasd ? 'KeyA' : 'ArrowLeft', lf); key(wasd ? 'KeyD' : 'ArrowRight', rt);
    // The right stick moves the pointer. In a game without movement keys the left one does too.
    const none = !cfg.move, px = ax(2) || (none ? ax(0) : 0), py = ax(3) || (none ? ax(1) : 0);
    if (px || py) {
      const v = Math.min(innerWidth, innerHeight) * .0011 * dt, dx = px * Math.abs(px) * v, dy = py * Math.abs(py) * v;
      spot.x = Math.max(1, Math.min(innerWidth - 1, spot.x + dx)); spot.y = Math.max(1, Math.min(innerHeight - 1, spot.y + dy)); spot.seen = t;
      point('move', -1, dx, dy);
    }
    const pointing = none || t - spot.seen < 3500;
    if (!root) layer();
    if (el.dot.hidden === pointing) { el.dot.hidden = !pointing; if (pointing) front(); }
    if (pointing) { el.dot.style.left = spot.x + 'px'; el.dot.style.top = spot.y + 'px'; if (b(0)) spot.seen = t; }
    const k = actions(), a = b(0), main = first('Space', 'Enter');
    if (pointing || !main) { press(0, a || b(7)); key(main, false); } else { key(main, a); press(0, b(7)); }
    press(2, b(6)); key(k[0], b(1)); key(k[1], b(2)); key(k[2], b(3)); key(k[3], b(4)); key(k[4], b(5)); key(first('Tab', 'Escape'), b(8));
  }
  function wakePads() { if (!looping && [...pads()].some(Boolean)) { looping = true; lastPad = now(); raf(readPads); } }
  window.addEventListener('gamepadconnected', wakePads);

  // ---------- full screen on a computer ----------
  // A game's own full screen button: the window has to follow.
  const fullKey = () => { if (document.fullscreenElement) Promise.resolve(document.exitFullscreen()).catch(() => {}); else tell({ cmd: 'full' }); };
  if (cfg.kind === 'desktop' && !/Linux/.test(navigator.userAgent)) document.addEventListener('fullscreenchange', () => tell({ cmd: 'full', on: !!document.fullscreenElement }));
  // On Linux this layer answers the page itself. The web engine of Ubuntu 22.04 crashes when a page asks for the full screen, and
  // takes the whole app with it. A game fills the window already, so nothing is lost: only the window has to grow.
  else if (cfg.kind === 'desktop') {
    const sheet = new CSSStyleSheet(), needs = what => Promise.reject(new TypeError(what)); let big = null;
    sheet.replaceSync('[data-shelf-full]:not(:root){position:fixed!important;inset:0!important;margin:0!important;box-sizing:border-box!important;min-width:0!important;max-width:none!important;min-height:0!important;max-height:none!important;width:100%!important;height:100%!important;transform:none!important;z-index:2147483646!important;object-fit:contain}');
    const changed = (e, on) => { tell({ cmd: 'full', on }); return new Promise(ok => raf(() => { for (const type of ['fullscreenchange', 'webkitfullscreenchange']) (e.isConnected ? e : document).dispatchEvent(new Event(type, { bubbles: true, composed: true })); ok(); })); };
    const small = () => { const e = big; big = null; if (e) e.removeAttribute('data-shelf-full'); return e; };
    const enter = function requestFullscreen() {
      if (!this.isConnected || navigator.userActivation && !navigator.userActivation.isActive) return needs('Full screen needs a click or a key');
      small(); big = this; this.setAttribute('data-shelf-full', '');
      const home = this.getRootNode(); if (!home.adoptedStyleSheets.includes(sheet)) home.adoptedStyleSheets = [...home.adoptedStyleSheets, sheet];
      return changed(this, true);
    };
    const exit = function exitFullscreen() { const e = small(); return e ? changed(e, false) : needs('Not in full screen'); };
    const give = (where, names, what) => { for (const n of names) Object.defineProperty(where, n, { configurable: true, enumerable: true, ...what }); };
    give(Element.prototype, ['requestFullscreen', 'webkitRequestFullscreen', 'webkitRequestFullScreen'], { writable: true, value: enter });
    give(HTMLVideoElement.prototype, ['webkitEnterFullscreen', 'webkitEnterFullScreen'], { writable: true, value: enter });
    give(Document.prototype, ['exitFullscreen', 'webkitExitFullscreen', 'webkitCancelFullScreen'], { writable: true, value: exit });
    give(Document.prototype, ['fullscreenElement', 'webkitFullscreenElement', 'webkitCurrentFullScreenElement'], { get: () => big && big.isConnected ? big : null });
    give(Document.prototype, ['fullscreen', 'webkitIsFullScreen'], { get: () => !!(big && big.isConnected) });
    give(Document.prototype, ['fullscreenEnabled', 'webkitFullscreenEnabled'], { get: () => true });
  }

  // ---------- what Android's web view cannot do alone ----------
  if (cfg.kind === 'android') {
    // Saving a picture or a file: games click a link with a "download" name and a blob or data address.
    const save = a => {
      if (!a || !a.hasAttribute('download') || !/^(blob|data):/.test(a.href)) return false;
      fetch(a.href).then(r => r.blob()).then(blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok([blob, r.result]); r.onerror = no; r.readAsDataURL(blob); }))
        .then(([blob, url]) => tell({ cmd: 'file', name: a.download || 'arcade-shelf', type: blob.type || 'application/octet-stream', data: url.slice(url.indexOf(',') + 1) })).catch(() => tip('That file could not be saved.'));
      return true;
    };
    const click = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () { if (!save(this)) click.call(this); };
    window.addEventListener('click', e => { const a = e.composedPath().find(n => n.tagName === 'A'); if (save(a)) e.preventDefault(); }, true);
    if (!navigator.share) Object.defineProperty(navigator, 'share', { configurable: true, value: d => { tell({ cmd: 'share', title: String(d && d.title || ''), text: [d && d.text, d && d.url].filter(Boolean).join('\n') }); return Promise.resolve(); } });
    if (window.ScreenOrientation) {
      ScreenOrientation.prototype.lock = function lock(way) { tell({ cmd: 'turn', way: String(way) }); return Promise.resolve(); };
      ScreenOrientation.prototype.unlock = function unlock() { tell({ cmd: 'turn', way: 'any' }); };
    }
  }

  window.__shelfPlay = Object.freeze({
    menu: toggle, sleep() { if (open) { open = false; el.back.hidden = true; } pause(); return true; }, wake() { resume(); return true; }, tip,
    state: () => ({ open, paused, cap, shown: shown(), real: real(), speed: speed(), tuned: tuning.log.slice(), sharp: cfg.sharp, frames: steps, asks }),
  });
  const begin = () => {
    if (cfg.fps) meter();
    if (cfg.tip) tip(cfg.kind === 'desktop' ? 'Hold Esc for the menu' : cfg.swipe ? 'For the menu, swipe in from the side, near the top' : 'Back opens the menu', 4500);
    wakePads();
    tell({ cmd: 'ready' });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', begin, { once: true }); else begin();
})();
