/* The gaming browser: the play layer.
 *
 * The app puts this in front of every game, before the game's own code runs, on every platform. The games know nothing
 * about it and need no changes. It adds what a normal browser tab does not have:
 *   - a pause menu that really stops the game: pictures, timers and sound
 *   - picture sharpness: "Automatic" lowers it when a game runs slowly on this device, and only if that helps
 *   - a speed counter
 *   - controllers: games without controller support get keys and a pointer from it
 *   - on a computer: F10, or holding Escape, for the menu, and F11 for the full screen
 *   - on Android: saving pictures, sharing and turning the screen, which its web view cannot do alone
 *   - in games: the link home has the name of this app, not that of the website
 *   - on websites: a button for the menu, with "Back one page", and the word why a page does not open
 *   - on websites that no parent has allowed: kids type no passwords or addresses there, and such a site gets no files and not
 *     the clipboard
 *
 * The app talks to it through window.__shelfPlay and sets window.__shelfCfg just before this file:
 *   {name, app:what the app is called, kind:'android'|'desktop', sharp:'auto'|'sharp'|'fast', fps:bool, keys:[...], move:0..3, pad:bool, kids:bool,
 *    hz:highest screen speed, rate:chosen screen speed, tip:bool, own:bool, swipe:bool (Android: gestures, no buttons),
 *    only:[hosts whose pages may open, if that is not up to the gate alone], known:[hosts that parents allow],
 *    words:{why: [title, text]} (web.js), site:the first page of a website, look:bool (its name and icon are still wanted),
 *    search:bool (it began with a search, or with an address that somebody typed), chats:[patterns of addresses (web.js)]}
 */
(() => {
  'use strict';
  if (window.__shelfPlay) return;
  const cfg = Object.assign({ name: '', app: '', kind: 'desktop', sharp: 'auto', fps: false, keys: [], move: 1, pad: false, kids: false, hz: 60, rate: 0, tip: false, own: true, only: null, known: null, words: {}, site: '', search: false, chats: [] }, window.__shelfCfg || {});
  try { delete window.__shelfCfg; } catch (_) { /* not important */ }

  // ---------- kids on websites ----------
  // A video call or a chat of this kind would go around the gate. And no website needs to see the screen, or a whole folder.
  if (cfg.kids && !cfg.own) {
    const quiet = w => {
      try { for (const name of ['RTCPeerConnection', 'webkitRTCPeerConnection', 'RTCDataChannel', 'showOpenFilePicker', 'showSaveFilePicker', 'showDirectoryPicker']) delete w[name]; if (w.MediaDevices) delete w.MediaDevices.prototype.getDisplayMedia; } catch (_) { /* none, or one from another site, where this file runs as well */ } return w;
    };
    quiet(window);
    // This file does not run in an empty part, but the page around it can reach into that.
    for (const kind of [HTMLIFrameElement, HTMLObjectElement]) for (const [name, view] of [['contentWindow', w => w], ['contentDocument', d => d && d.defaultView]]) {
      const own = Object.getOwnPropertyDescriptor(kind.prototype, name); if (own && own.configurable) Object.defineProperty(kind.prototype, name, { ...own, get() { const it = own.get.call(this); quiet(view(it)); return it; } });
    }
  }
  const listed = (some, host) => some.some(h => host === h || host.endsWith('.' + h)), short = host => host.replace(/^www\./, '');
  /** Is this a field for a password, or for something that tells who and where they are? */
  const secret = f => !!f && !!f.matches && f.matches('input,textarea') && (/^(password|email|tel)$/.test(f.type) || /\b(cc-|email|tel|password|street|address|postal|bday)/.test(f.getAttribute('autocomplete') || '')
    || /pass(word|wd|code|phrase)|e-?mail|phone|card.?(num|no\b)|\bcv[vc]\b|street|postal|zip.?code/i.test([f.name, f.id, f.placeholder, f.getAttribute('aria-label')].join(' ')));
  /** Such fields take nothing on a page that no parent has allowed, and it gets no files and not the clipboard. "say" tells it, if somebody has touched something like that. */
  function guard(say) {
    if (!cfg.kids || cfg.own || !cfg.known) return; const tops = location.ancestorOrigins, top = window.top === window.self ? location.hostname : tops && tops.length ? new URL(tops[tops.length - 1]).hostname : '';
    if (listed(cfg.known, top || location.hostname)) return;
    const touched = () => { if (!navigator.userActivation || navigator.userActivation.isActive) say(); }, no = e => { e.preventDefault(); e.stopImmediatePropagation(); };
    for (const type of ['focus', 'beforeinput', 'input', 'paste', 'drop']) window.addEventListener(type, e => {
      const f = e.composedPath()[0]; if (!secret(f)) return; e.stopImmediatePropagation(); if (type !== 'focus') { e.preventDefault(); f.value = ''; }
      f.blur(); if (type === 'focus') touched();
    }, true);
    // The pictures and files of the family stay where they are.
    const picks = f => !!f && !!f.matches && f.matches('input[type=file]'), around = (kind, name) => { const own = kind.prototype[name]; if (own) kind.prototype[name] = function () { if (picks(this)) touched(); else return own.call(this); }; };
    window.addEventListener('click', e => { if (picks(e.composedPath()[0])) { no(e); touched(); } }, true); around(HTMLElement, 'click'); around(HTMLInputElement, 'showPicker');
    for (const type of ['dragover', 'drop']) window.addEventListener(type, e => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) no(e); }, true);
    // Some pages put a command into the clipboard, and then they tell people to paste and run it. What somebody copies here is what they see, and a page cannot look at it.
    for (const type of ['copy', 'cut']) window.addEventListener(type, e => e.stopImmediatePropagation(), true);
    if (window.Clipboard) for (const name of ['read', 'readText', 'write', 'writeText']) Clipboard.prototype[name] = () => Promise.reject(new DOMException('Not on this page.', 'NotAllowedError'));
    const does = Document.prototype.execCommand; Document.prototype.execCommand = function (what, ...more) { return !/^(copy|cut|paste)$/i.test(what) && does.call(this, what, ...more); };
  }

  // ---------- parts of a page (frames) ----------
  // A part that must not open stays empty and says why. Videos in a part stop with the page around it.
  const HUSH = '__shelf-hush', GO_ON = '__shelf-go-on', PART = '__shelf-part=', SECRET = '__shelf-secret', FOR_GOOD = /^(bad|adult|ad|net)$/;     // nothing that a parent could allow: such a part says nothing
  const inside = what => { for (let i = 0; i < window.length; i++) window[i].postMessage(what, '*'); };
  if (window.top !== window.self) {
    const stopped = [], instead = location.href.startsWith('about:blank#' + PART), page = instead ? location.hash.slice(PART.length + 1) : location.href;
    window.addEventListener('message', e => {
      if (e.data !== HUSH && e.data !== GO_ON || e.source !== window.parent) return;
      e.stopImmediatePropagation(); inside(e.data);
      if (e.data === GO_ON) for (const m of stopped.splice(0)) m.play().catch(() => {}); else for (const m of document.querySelectorAll('video,audio')) if (!m.paused) { stopped.push(m); m.pause(); }
    }, true);
    guard(() => window.top.postMessage(SECRET, '*'));
    if (!/^https?:\/\/./.test(page)) return;
    const from = new URL(page), at = short(from.hostname);
    // The app may have put an empty page here, which carries the reason. Some web engines are here before the page has a root for it.
    const said = () => document.documentElement && document.documentElement.getAttribute('data-shelf') || '';
    const instantly = go => { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go, { once: true }); else go(); };
    const show = () => {
      if (FOR_GOOD.test(said())) return;
      // Small parts are mostly advertisements and counters: they say nothing. WebKit gives a part its size only a moment later.
      let told = false; const fit = () => {
        document.body.textContent = innerWidth < 200 || innerHeight < 90 ? '' : `This part comes from ${at}. A parent has to allow it first.`;
        if (!told && innerWidth >= 240 && innerHeight >= 150) { told = true; window.top.postMessage(PART + from.origin, '*'); }
      };
      document.body.style.cssText = 'margin:0;display:grid;place-items:center;height:100vh;box-sizing:border-box;padding:12px;background:#1e251f;color:#cdd5ca;font:600 15px/1.4 system-ui,sans-serif;text-align:center';
      fit(); window.addEventListener('resize', fit); for (const ms of [50, 400, 2000]) setTimeout(fit, ms);
    };
    // Where the app cannot do that, the list of the parents is looked up here, and an empty page takes the place of the part. Chromium does not
    // draw a page that was stopped before it began, and WebKit does not tell the page around it, which then waits for ever.
    if (instead) instantly(show);
    else if (cfg.only && !listed(cfg.only, from.hostname)) { if (said()) instantly(show); else { window.stop(); location.replace('about:blank#' + PART + page); } }
    else instantly(() => { if (said()) show(); });
    return;
  }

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
    HTMLMediaElement.prototype.play = function play() { know(this); return start.call(this); };
  }
  function know(media) { if (!media.__shelfSeen) { Object.defineProperty(media, '__shelfSeen', { value: true }); sounds.add(new WeakRef(media)); } }
  function hush() {
    document.querySelectorAll('video,audio').forEach(know); inside(HUSH);           // also what somebody started with its own button
    for (const ref of sounds) {
      const s = ref.deref(); if (!s) { sounds.delete(ref); continue; }
      if (s.suspend ? s.state === 'running' : !s.paused) { quiet.push(s); try { s.suspend ? s.suspend().catch(() => {}) : s.pause(); } catch (_) { /* already gone */ } }
    }
  }
  function unhush() { inside(GO_ON); for (const s of quiet.splice(0)) try { const p = s.resume ? s.resume() : s.play(); if (p) p.catch(() => {}); } catch (_) { /* already gone */ } }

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
  sharpness(cfg.site ? 'sharp' : cfg.sharp, true);

  // ---------- the menu ----------
  const FONT = '16px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif', CSS = `:host{all:initial;font:${FONT};color:#f3f1e4;-webkit-user-select:none;user-select:none}
*{box-sizing:border-box}[hidden]{display:none!important}
.fps{position:absolute;left:max(8px,env(safe-area-inset-left));top:max(8px,env(safe-area-inset-top));padding:3px 9px;border-radius:9px;background:#000b;font:600 12px/1.5 ui-monospace,Menlo,Consolas,monospace;color:#d8f56b}
.tip{position:absolute;left:50%;bottom:7%;transform:translateX(-50%);width:max-content;max-width:calc(100% - 28px);padding:10px 18px;border-radius:22px;text-align:center;background:#121713e6;box-shadow:0 6px 24px #0009;font-weight:600;font-size:14px;transition:opacity .4s}
.dot{position:absolute;width:26px;height:26px;margin:-13px;border-radius:50%;border:3px solid #d8f56b;box-shadow:0 0 0 2px #000a;background:radial-gradient(#0000 7.5px,#000a 8.5px)}
.back{position:absolute;inset:0;display:grid;place-items:center;background:#0a0d0bcc;pointer-events:auto;touch-action:none;padding:14px;overflow:auto}.back.full{background:#0a0d0b}
.card{width:min(400px,100%);padding:20px;border-radius:22px;background:linear-gradient(#ffffff1c,#ffffff1c) top/100% 1px no-repeat,linear-gradient(#232b25,#171d18);box-shadow:0 24px 60px #000c}
@media (max-height:470px){.card{width:min(660px,100%);padding:14px;columns:2;column-gap:12px}.card>*{break-inside:avoid}.card h2{font-size:18px!important}.card button{min-height:42px;margin-bottom:7px}}
.card .bad{color:#ff9d85}.card h2{margin:0 0 2px;font:800 21px/1.2 inherit;font-size:21px;font-weight:800;letter-spacing:-.02em}.card p{margin:0 0 14px;font-size:13px;color:#a8b1a4}
button{all:unset;box-sizing:border-box;display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:50px;margin:0 0 9px;padding:8px 16px;border-radius:14px;background:#ffffff12;font-weight:650;cursor:pointer}
button b{font-weight:650;color:#d8f56b;text-align:right}button.on,button:hover{background:#ffffff24}button.on{box-shadow:0 0 0 2px #d8f56b}
.tab{position:absolute;left:0;top:58%;width:34px;min-height:58px;height:58px;margin:0;padding:0;justify-content:center;border-radius:0 16px 16px 0;background:#d8f56be6;color:#172019;font-size:20px;font-weight:900;box-shadow:0 2px 12px #0009;pointer-events:auto}.tab:hover{background:#d8f56b}.tab svg{width:28px;height:28px}
button.main{background:#d8f56b;color:#121713;justify-content:center}button.main.on{box-shadow:0 0 0 2px #121713,0 0 0 5px #d8f56b}`;
  let root = null, el = {}, open = false, pick = 0, items = [], notice = null;
  function layer() {
    if (root) { if (!root.isConnected) (document.documentElement || document).append(root); return; }
    root = document.createElement('div'); root.id = 'shelf-layer';
    // Set on the element itself, so that no rule of a game's own style sheet can move or hide it, and no website gives it its own letters.
    for (const [k, v] of Object.entries({ display: 'block', position: 'fixed', inset: '0', width: 'auto', height: 'auto', 'max-width': 'none', 'max-height': 'none', margin: '0', padding: '0', border: '0', background: 'none', opacity: '1', visibility: 'visible', transform: 'none', filter: 'none', animation: 'none', transition: 'none', overflow: 'visible', 'pointer-events': 'none', 'z-index': '2147483647', font: FONT, color: '#f3f1e4', 'letter-spacing': 'normal', 'text-transform': 'none', 'text-shadow': 'none' })) root.style.setProperty(k, v, 'important');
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
    if (notice) return notice.items;
    const full = { text: 'Full screen', value: /Macintosh/.test(navigator.userAgent) ? '⌃⌘F' : 'F11', go: () => fullKey() };         // a Mac keeps F11 for itself
    if (cfg.site) return [{ text: 'Continue', main: true, go: close }, ...(history.length > 1 ? [{ text: 'Back one page', go() { close(); history.back(); } }] : []), { text: 'Load this page again', go: () => location.reload() },
      ...(cfg.search && location.href === cfg.site ? [] : [{ text: cfg.search && /[?&]q=/.test(cfg.site) ? 'Back to the search' : 'First page', go() { close(); location.href = cfg.site; } }]), ...(cfg.kind === 'desktop' ? [full] : []), { text: 'Back to my shelf', go: leave }];
    const list = [
      { text: 'Continue', main: true, go: close },
      { text: 'Start again', go: () => location.reload() },
      { text: 'Picture', value: SHARP[cfg.sharp] + (shown() < real() ? ` (${+shown().toFixed(2)} of ${+real().toFixed(2)})` : ''), go: () => { const all = Object.keys(SHARP); sharpness(all[(all.indexOf(cfg.sharp) + 1) % all.length]); prefer('sharp', cfg.sharp); } },
    ];
    if (cfg.kind === 'desktop') list.push(full);
    if (cfg.hz > 65) list.push({ text: 'Screen speed', value: cfg.rate === 60 ? '60, saves battery' : `Up to ${Math.round(cfg.hz)}`, go: () => prefer('rate', cfg.rate === 60 ? 0 : 60) });
    list.push({ text: 'Speed counter', value: cfg.fps ? 'On' : 'Off', go: () => { prefer('fps', !cfg.fps); meter(); } });
    list.push({ text: cfg.kids ? 'Back to my games' : 'Back to the shelf', go: leave });
    return list;
  }
  // To the library, or a new start: straight from the pause, without waking the game and its sound for a moment.
  function sleep() { if (open) { open = false; el.back.hidden = true; } pause(); return true; }
  function leave() { sleep(); tell({ cmd: 'leave' }); }
  function draw() {
    items = entries(); pick = Math.min(pick, items.length - 1);
    const s = speed(), card = document.createElement('div'); card.className = 'card';
    const h = document.createElement('h2'); h.textContent = notice ? notice.title : cfg.name || document.title.slice(0, 80) || location.hostname;
    if (notice && notice.bad) h.className = 'bad'; const p = document.createElement('p'); p.textContent = notice ? notice.text : cfg.site ? location.hostname : (cfg.own ? '' : location.hostname + ' · ') + (s ? `Paused at ${Math.round(s.fps)} pictures a second` : 'Paused') + (padHelp() ? ' · ' + padHelp() : '');
    card.append(h, p);
    items.forEach((item, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.i = i; if (item.main) b.classList.add('main'); if (i === pick) b.classList.add('on');
      b.append(item.text); if (item.value) { const v = document.createElement('b'); v.textContent = item.value; b.append(v); }
      card.append(b);
    });
    el.back.replaceChildren(card); el.back.classList.toggle('full', !!(notice && notice.full));
  }
  function openMenu() {
    if (open) return; layer(); open = true; pick = 0; pause(); letGo();
    try { if (document.pointerLockElement) document.exitPointerLock(); } catch (_) { /* fine */ }
    draw(); el.back.hidden = false; el.tip.hidden = true; front();
  }
  function close() { if (!open) return; const { then } = notice || {}; open = false; notice = null; el.back.hidden = true; resume(); if (then) then(); }
  const OK = { text: 'OK', main: true, go: () => close() };
  function say(title, text, ...items) { notice = { title, text, items: [OK, ...items] }; pick = 0; if (open) draw(); else openMenu(); return true; }
  const toParent = (text, more) => ({ text, go() { sleep(); notice = null; tell({ cmd: 'ask', ...more }); } });
  /** The app has stopped a page. "why" is a word of web.js. Without kid mode a parent sits here, and only dangerous pages are stopped. */
  function blocked(url, why) {
    let host = url; try { host = short(new URL(url).hostname); } catch (_) { /* then the whole address */ }
    const [title, text] = cfg.words[why || 'list'] || ['Not on your list', 'This page is on %s. A parent has to allow it first.'];
    say(title, text.replace('%s', () => host), ...(why === 'ad' ? [] : [why === 'net' ? { text: 'Try again', go() { close(); location.href = url; } } : toParent(cfg.kids ? 'Ask a parent' : 'Open it anyway')]));
    if (why === 'bad') { notice.bad = true; draw(); } return true;
  }
  /** A chat with a computer, at the address of a search engine (CHATS in web.js). It stays behind a wall, and "OK" leads back to the search. */
  const chats = (cfg.kids && !cfg.own && cfg.chats || []).map(c => new RegExp(c)); let left = -1e9;
  function chat() {
    if (open || !document.documentElement || now() - left < 4000 || !chats.some(c => c.test(location.href))) return;
    say(...cfg.words.chat); Object.assign(notice, { full: true, then() { left = now(); if (history.length > 1) history.back(); else leave(); } }); draw();
  }
  const hold = () => say('Keep that to yourself', `Passwords, addresses and your own pictures are secret. ${short(location.hostname)} gets them only if a parent allows it.`, toParent('Ask a parent', { here: true }));
  const act = i => { const item = items[i]; if (!item) return; pick = i; item.go(); if (open) draw(); };
  function tip(text, ms = 3200) { layer(); el.tip.textContent = text; el.tip.style.opacity = 1; el.tip.hidden = false; front(); setT(() => { el.tip.style.opacity = 0; setT(() => { el.tip.hidden = true; }, 450); }, ms); }
  let meterTimer = 0;
  function meter() {
    clearT(meterTimer); layer(); el.fps.hidden = !cfg.fps; if (!cfg.fps) return; front();
    meterTimer = setI(() => { const s = speed(); el.fps.textContent = s && now() - lastFrame < 1500 ? `${Math.round(s.fps)} fps · slowest ${Math.round(s.low)} · ×${+shown().toFixed(2)}` : 'still picture'; }, 500);
  }

  // A website has no pause menu that children would look for, so there it gets a button of its own. It also tells its name and icon once, for the card on the shelf.
  const GATOR = 'M18 18A11 11 0 0 1 39.4 14.5A13.5 13.5 0 0 1 64 13.4L77.9 7.1A7 7 0 0 1 89.2 15.2A10.5 10.5 0 0 1 85.4 25.8L55.7 48.5Q52.6 51 55.6 53.6L83.9 78.2A9 9 0 0 1 73.6 92.8L40 73.8V82A11 11 0 0 1 18 82ZM42.6 19.5a9.4 9.4 0 1 0 18.8 0a9.4 9.4 0 1 0 -18.8 0ZM49 20a5.5 5.5 0 1 0 11 0a5.5 5.5 0 1 0 -11 0ZM81.5 10.8a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0ZM21 15L10.5 21.2Q8 23 10.5 25L21 30ZM21 32.5L10.5 38.7Q8 40.5 10.5 42.5L21 47.5ZM21 50L10.5 56.2Q8 58 10.5 60L21 65ZM21 67.5L10.5 73.7Q8 75.5 10.5 77.5L21 82.5ZM62.5 44.5L69.5 49.5L69.5 39ZM71.5 37.5L79.5 42.5L79 32ZM80.5 30.5L89 35L86.5 25ZM65 61L73 58.5L71.5 66.5ZM74.5 69.5L83 66.5L82 76Z';     // from ../icon/make.mjs
  function website() {
    layer(); const b = document.createElement('button'), [face, line] = ['svg', 'path'].map(n => document.createElementNS('http://www.w3.org/2000/svg', n)); b.type = 'button'; b.className = 'tab'; b.setAttribute('aria-label', 'Menu of this browser');
    face.setAttribute('viewBox', '0 0 100 100'); line.setAttribute('d', GATOR); line.setAttribute('fill', '#172019'); line.setAttribute('fill-rule', 'evenodd'); face.append(line); b.append(face); b.addEventListener('click', e => { e.stopPropagation(); openMenu(); }); el.back.before(b);
    if (cfg.look) window.addEventListener('load', () => setT(look, 600), { once: true });
  }
  async function look() {
    const size = l => /apple/.test(l.rel) ? 180 : parseInt(l.sizes && l.sizes[0]) || 32, links = [...document.querySelectorAll('link[rel~="icon"],link[rel^="apple-touch-icon"]')].sort((a, b) => size(b) - size(a)); let pic = '';
    for (const src of [...links.map(l => l.href), location.origin + '/favicon.ico'].slice(0, 5)) try {
      const i = new Image(), c = document.createElement('canvas'); if (new URL(src).origin !== location.origin) i.crossOrigin = 'anonymous'; i.src = src; await i.decode();
      c.width = c.height = 96; c.getContext('2d').drawImage(i, 0, 0, 96, 96); pic = c.toDataURL('image/png'); if (pic.length > 16000) pic = c.toDataURL('image/webp', .8); break;
    } catch (_) { /* not readable from here, try the next one */ }
    tell({ cmd: 'about', title: document.title, pic });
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
  // No menu of the web engine over a game: its "Reload" would end it. Text fields keep theirs, for copy and paste.
  // In kid mode not even those: on a Mac that menu leads to a search in another browser.
  window.addEventListener('contextmenu', e => { if (cfg.kids || !cfg.search && !(e.target.closest && e.target.closest('input,textarea,[contenteditable]'))) e.preventDefault(); }, true);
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
  /** "back": there is a page to go back to, so a website shows that one first. */
  const toggle = back => { if (open) close(); else if (back === true && cfg.site) history.back(); else openMenu(); return true; };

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
  if (cfg.kind === 'desktop') document.addEventListener('fullscreenchange', () => tell({ cmd: 'full', on: !!document.fullscreenElement }));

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

  // A part can be there before the page around it is.
  if (cfg.kids && !cfg.own) window.addEventListener('message', e => {
    if (e.data === SECRET) { e.stopImmediatePropagation(); if (!open) hold(); return; }
    if (typeof e.data !== 'string' || !e.data.startsWith(PART)) return;
    e.stopImmediatePropagation(); const from = e.data.slice(PART.length); if (/^https?:\/\/[^/]+$/.test(from)) tell({ cmd: 'frame', url: from + '/' });
  }, true);
  /** WebKit: the gate has not let a part through, so nothing of ours is in it. An empty page that says why takes its place. */
  function part(url, why) { if (!FOR_GOOD.test(why)) for (const f of document.querySelectorAll('iframe')) if (f.src === url) f.contentWindow.location.replace('about:blank#' + PART + url); }
  guard(hold);
  // Such a page can also begin without being loaded, so it is looked at again and again.
  if (chats.length) { chat(); setI(chat, 400); if (!document.documentElement) new MutationObserver((_, me) => { me.disconnect(); chat(); }).observe(document, { childList: true }); }
  window.__shelfPlay = Object.freeze({
    menu: toggle, sleep, wake() { resume(); return true; }, tip, blocked, part,
    state: () => ({ open, says: notice ? notice.title : '', paused, cap, shown: shown(), real: real(), speed: speed(), tuned: tuning.log.slice(), sharp: cfg.sharp, frames: steps, asks }),
  });
  /** Games have a link home, their own or the tab of the website (`tools/build-pages.py`), and it is marked. In here it leads to the shelf of this app. */
  const home = () => {
    const say = text => text.replace(/(?:the\s+)?arcade\s+shelf/gi, old => old === old.toUpperCase() ? cfg.app.toUpperCase() : cfg.app);
    for (const link of document.querySelectorAll('#arcade-home,[data-arcade-home]')) for (const e of [link, ...link.querySelectorAll('*')]) {
      for (const n of ['title', 'aria-label']) if (e.hasAttribute(n)) e.setAttribute(n, say(e.getAttribute(n)));
      for (const t of e.childNodes) if (t.nodeType === 3 && say(t.data) !== t.data) t.data = say(t.data);
    }
  };
  const begin = () => {
    if (cfg.site) website();
    if (cfg.own && cfg.app) home();
    if (cfg.fps) meter();
    if (cfg.tip) tip(cfg.kind === 'desktop' ? 'Hold Esc for the menu' : cfg.swipe ? 'For the menu, swipe in from the side, near the top' : 'Back opens the menu', 4500);
    wakePads();
    tell({ cmd: 'ready' });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', begin, { once: true }); else begin();
})();
