/* The Arcade Shelf browser: the library screen, the same on every platform.
 *
 * All decisions are made here: what to download, what is allowed in kid mode, which game was played last. The app
 * around it (browser/android, browser/desktop) only does what a page cannot: it stores packs, starts games in full
 * screen and keeps the settings. They talk in short JSON messages, described in browser/README.md.
 */
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const make = (tag, cls, ...inside) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...inside.filter(x => x || x === 0)); return e; };
  const button = (cls, text, go) => { const b = make('button', cls, text); b.type = 'button'; if (go) b.addEventListener('click', go); return b; };
  const size = n => n < 1e6 ? Math.max(1, Math.round(n / 1e3)) + ' KB' : (n / 1e6).toFixed(n < 1e7 ? 1 : 0) + ' MB';
  const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const send = message => { const text = JSON.stringify(message); if (window.shelfHost) window.shelfHost.postMessage(text); else if (window.ipc) window.ipc.postMessage(text); };

  // ---------- what we know ----------
  let shell = { kind: 'android', ver: '', code: 0, engine: '', hz: 60 }, have = {}, list = { games: [], names: {} }, live = null, ready = false, offline = false;
  let lib = { set: { sharp: 'auto', fps: false, rate: 0, auto: true }, recent: [], web: [], kid: { on: false, allow: [], pin: null, stay: false }, tips: 0, seen: 0, hidden: '', old: {} };
  const save = () => send({ cmd: 'save', lib });
  const games = () => [...list.games, ...lib.web.map(w => ({ id: w.id, n: w.n, t: new URL(w.url).hostname, c: 'web', s: w.url, url: w.url, own: false }))];
  const game = id => games().find(g => g.id === id);
  const allowed = g => !lib.kid.on || lib.kid.allow.includes(g.id);
  const place = () => shell.kind !== 'android' ? 'this computer' : Math.min(screen.width, screen.height) >= 600 ? 'this tablet' : 'this phone';
  const picture = g => { const i = make('img'); i.alt = ''; i.loading = 'lazy'; i.decoding = 'async'; i.onerror = () => { i.style.visibility = 'hidden'; }; i.src = have[g.id] ? `pack/${g.id}/card.webp?v=${have[g.id]}` : `net/${g.img || ''}${/\?/.test(g.img || '') ? '&' : '?'}pv=${g.v || ''}`; return i; };
  const letter = g => { const d = make('div', 'letter', g.n.trim()[0].toUpperCase()); let h = 0; for (const c of g.url || g.n) h = (h * 31 + c.charCodeAt(0)) % 360; d.style.setProperty('--c1', `hsl(${h} 45% 38%)`); d.style.setProperty('--c2', `hsl(${(h + 50) % 360} 50% 20%)`); return d; };
  const face = g => g.c === 'web' ? letter(g) : picture(g);
  const kindName = c => c === 'web' ? 'From the web' : list.names[c] || c;

  // ---------- downloads ----------
  // One small file per game. Four at a time, the one somebody is waiting for first.
  const jobs = new Map(), busy = new Set(), kept = new Map(), LANES = 4;
  let batch = null;
  function want(id, then, first) {
    const g = game(id); if (!g || !g.v) return;
    if (have[id] === g.v) { then && then(); return; }
    let j = jobs.get(id);
    if (!j) { j = { id, v: g.v, n: 0, of: g.z, tries: 0, then: [], first: false, wait: false }; jobs.set(id, j); if (batch) { batch.all++; batch.of += g.z; } }
    if (then) j.then.push(then); if (first) j.first = true;
    pump(); paint(id);
  }
  function pump() {
    const line = [...jobs.values()].filter(j => !busy.has(j.id) && !j.wait).sort((a, b) => b.first - a.first);
    for (const j of line) { if (busy.size >= LANES + (j.first ? 1 : 0)) break; busy.add(j.id); send({ cmd: 'get', id: j.id, v: j.v, z: j.of }); }
    deviceBar();
  }
  function wantAll(ids) {
    const missing = ids.filter(id => { const g = game(id); return g && g.v && have[id] !== g.v; });
    if (!missing.length) return;
    batch = { all: jobs.size, of: [...jobs.values()].reduce((s, j) => s + j.of, 0), done: 0, got: 0, failed: 0 };
    missing.forEach(id => want(id));
  }
  function stopAll() { for (const [id, j] of [...jobs]) if (!busy.has(id) && !j.first) jobs.delete(id); batch = null; deviceBar(); draw(); }
  function finish(j) {
    jobs.delete(j.id); busy.delete(j.id);
    if (batch) { batch.done++; batch.got += j.of; if (!jobs.size) { const b = batch; batch = null; toast(b.failed ? `${count(b.failed, 'game')} could not be saved. Try again later.` : 'Done. These games now work without internet.'); } }
    pump();
  }
  // A few games load a font or a library from another site. Keep those too, so they work without internet.
  function keep(url) { return new Promise(done => { kept.set(url, done); send({ cmd: 'keep', url }); setTimeout(() => done(''), 20000); }).finally(() => kept.delete(url)); }
  async function keepExtras(g) {
    for (const url of g.ext || []) {
      const css = await keep(url); if (!css) continue;
      const latin = [...css.matchAll(/\/\*\s*latin\s*\*\/\s*@font-face\s*{[^}]*url\((https:[^)]+)\)/g)], all = latin.length ? latin : [...css.matchAll(/url\((https:[^)]+)\)/g)];
      for (const m of all.slice(0, 24)) await keep(m[1]);
    }
  }

  // ---------- playing ----------
  const prefs = g => ({ name: g.n, kind: shell.kind, sharp: lib.set.sharp, fps: lib.set.fps, rate: lib.set.rate, hz: shell.hz, keys: g.k || [], move: g.own === false ? 1 : g.mv || 0, pad: !!g.pad, kids: lib.kid.on, own: g.own !== false, tip: lib.tips < 3 && !lib.kid.on });
  function play(id, fresh) {
    const g = game(id); if (!g || !allowed(g)) return;
    if (g.v && !have[id]) {
      if (!navigator.onLine) return toast('This game is not on ' + place() + ' yet. Connect to the internet once to get it.');
      return want(id, () => start(g, fresh), true);
    }
    start(g, fresh);
  }
  function start(g, fresh) {
    lib.recent = [g.id, ...lib.recent.filter(x => x !== g.id)].slice(0, 12); if (lib.tips < 3) lib.tips++; save();
    if (sheet.open) sheet.close();
    $('#search').blur();                    // else the keyboard is back as soon as the library is
    if (g.url) send({ cmd: 'open', id: g.id, url: g.url, name: g.n, fresh: !!fresh, cfg: prefs(g) });
    else { const o = lib.old[g.id], at = o && o.v === have[g.id] ? o : g; send({ cmd: 'play', id: g.id, v: have[g.id], p: at.p, cs: at.cs || '', name: g.n, fresh: !!fresh, cfg: prefs(g) }); }
    live = g.id;
  }

  // ---------- drawing ----------
  let filter = 'all', words = '';
  const newest = (a, b) => (b.no || 0) - (a.no || 0);
  function card(g, small) {
    const b = button('card', '', () => play(g.id)); b.dataset.c = g.c; b.dataset.id = g.id; b.setAttribute('aria-label', 'Play ' + g.n);
    const kind = make('p', 'kind', kindName(g.c).toUpperCase()), text = make('div', 'text', kind, make('h3', '', g.n));
    b.append(face(g), text); dress(b, g);
    if (small || lib.kid.on) return b;
    const more = button('more', '⋯', () => about(g.id)); more.setAttribute('aria-label', 'More about ' + g.n);
    return make('div', 'cell', b, more);
  }
  // The changing parts of a card: size while it is not here, progress while it comes.
  function dress(b, g) {
    b.querySelector('.away')?.remove(); b.querySelector('.load')?.remove();
    const j = jobs.get(g.id);
    if (j && (j.first || busy.has(g.id))) { const l = make('div', 'load', j.first ? 'Starting…' : 'Saving…', make('i')); l.lastChild.style.setProperty('--p', Math.round(100 * j.n / (j.of || 1)) + '%'); b.append(l); }
    else if (g.v && !have[g.id]) b.querySelector('.kind').append(make('span', 'away', '↓ ' + size(g.z)));
    else if (live === g.id) b.querySelector('.kind').append(make('span', 'away', 'still open'));
  }
  const paint = id => { const g = game(id); if (g) document.querySelectorAll(`.card[data-id="${CSS.escape(id)}"]`).forEach(b => dress(b, g)); };
  const swap = (box, ...kids) => box.replaceChildren(...kids.filter(Boolean));
  let drawing = 0;
  const drawSoon = () => { drawing = drawing || requestAnimationFrame(() => { drawing = 0; draw(); }); };

  function draw() {
    if (!ready) return;
    const kid = lib.kid.on, all = games().filter(allowed).sort(newest), at = document.activeElement?.closest('#grid') ? document.activeElement.dataset.id : '';
    document.body.classList.toggle('kids', kid);
    $('#settings').hidden = $('#search-box').hidden = kid; $('#parents').hidden = !kid;
    notes(); hero(all); deviceBar(); chips(all);
    if (!all.length && !list.games.length && !offline) {        // the very first start: the list of games is on its way
      $('#none').hidden = true; $('#grid').className = 'grid'; swap($('#hero'), make('div', 'wait')); swap($('#grid'), ...Array.from({ length: 12 }, () => make('div', 'wait'))); return;
    }
    const found = all.filter(g => (filter === 'all' || (filter === 'here' ? have[g.id] || g.url : g.c === filter)) && words.split(/\s+/).every(w => `${g.n} ${g.t} ${g.s} ${kindName(g.c)}`.toLowerCase().includes(w)));
    const box = $('#grid'); $('#none').hidden = found.length > 0 || !all.length;
    const same = () => { if (at) box.querySelector(`.card[data-id="${CSS.escape(at)}"]`)?.focus({ preventScroll: true }); };     // the cards are new, the place is not
    if (kid || filter !== 'all' || words) { box.className = 'grid'; swap(box, ...found.map(g => card(g))); same(); return; }
    // The overview: the newest games, then two rows of every kind.
    box.className = 'shelves';
    const wide = Math.min(1500, innerWidth) - 28, across = innerWidth <= 420 ? 2 : Math.max(2, Math.floor((wide + 14) / (innerWidth < 700 ? 172 : 226))), rows = across > 4 ? 1 : 2;
    const part = (c, title, some, total) => {
      if (!some.length) return null;
      const h = make('div', 'head', make('h2', '', title, total ? make('small', '', total) : null)); if (total > some.length) h.append(button('all', 'See all', () => { pickKind(c); }));
      const s = make('section', 'shelf', h, make('div', 'grid', ...some.map(g => card(g)))); s.dataset.c = c; return s;
    };
    const order = Object.keys(list.names).filter(c => all.some(g => g.c === c));
    swap(box, part('web', 'From the web', all.filter(g => g.c === 'web').slice(0, across), all.filter(g => g.c === 'web').length),
      part('new', 'New', all.filter(g => g.no && g.c !== 'experiments').slice(0, across * rows)), part('up', 'Just updated', updated(all).slice(0, across)),
      ...order.map(c => { const some = all.filter(g => g.c === c); return part(c, kindName(c), some.slice(0, across * rows), some.length); }));
    same();
  }
  const updated = all => { const fresh = new Set(all.filter(g => g.c !== 'experiments').slice(0, 10).map(g => g.id)); return all.filter(g => g.up && !fresh.has(g.id)).sort((a, b) => a.up - b.up); };
  function pickKind(c) { filter = c; words = ''; $('#search').value = ''; draw(); scrollTo(0, Math.max(0, $('#chips').offsetTop - 72)); }

  function chips(all) {
    const box = $('#chips'); box.hidden = lib.kid.on || !all.length; if (box.hidden) return;
    const chip = (c, text, n) => { const b = button('chip', text, () => pickKind(c)); b.dataset.c = c; if (n) b.append(make('small', '', n)); b.setAttribute('aria-pressed', filter === c); return b; };
    const of = c => all.filter(g => g.c === c).length, here = all.filter(g => have[g.id]).length;
    swap(box, chip('all', 'All games', all.length), here > 0 && here < list.games.length ? chip('here', 'On ' + place(), here) : null, ...Object.keys(list.names).filter(of).map(c => chip(c, kindName(c), of(c))), of('web') ? chip('web', 'From the web', of('web')) : null);
  }
  function hero(all) {
    const box = $('#hero'), last = lib.recent.map(id => all.find(g => g.id === id)).filter(Boolean);
    box.hidden = !!(words || filter !== 'all'); if (box.hidden) return;
    const g = last[0] || all.find(x => x.c !== 'experiments') || all[0]; if (!g) { swap(box); return; }
    const open = live === g.id, big = make('div', 'big', face(g));
    big.append(make('p', 'over', open ? 'STILL OPEN' : last[0] ? 'LAST PLAYED' : 'NEWEST GAME'), make('h1', '', g.n), g.t ? make('p', '', g.t) : null);
    const row = make('div', 'row', button('go', open ? '▶ Continue' : '▶ Play', () => play(g.id)));
    if (open) row.append(button('soft', 'Start again', () => play(g.id, true)));
    if (!lib.kid.on) row.append(button('soft', 'Surprise me', surprise));
    big.append(row);
    const rest = last.slice(1, 4);
    swap(box, big, rest.length === 3 ? make('div', 'recent', ...rest.map(x => card(x, true))) : null);
  }
  function surprise() {
    const all = games().filter(g => allowed(g) && g.c !== 'tools' && g.id !== lib.recent[0] && (have[g.id] || navigator.onLine)), some = all.filter(g => !lib.recent.includes(g.id));
    const from = some.length ? some : all; if (from.length) play(from[Math.floor(Math.random() * from.length)].id);
  }
  let barText = '';
  function deviceBar() {
    const box = $('#device'); if (!ready) return;
    const mine = list.games.filter(g => g.v && allowed(g)), here = mine.filter(g => have[g.id]), away = mine.filter(g => !have[g.id]), left = away.reduce((s, g) => s + g.z, 0);
    box.hidden = !mine.length || (lib.kid.on && !away.length) || !!(words || (filter !== 'all' && filter !== 'here')); if (box.hidden) { barText = ''; return; }
    const say = make('p'), kids = [say];
    if (batch) {
      const n = batch.got + [...jobs.values()].reduce((s, j) => s + j.n, 0);
      say.append(make('b', '', `Saving ${batch.done} of ${batch.all}`), ` · ${size(n)} of ${size(batch.of)}`);
      kids.push(button('soft', 'Stop', stopAll)); const bar = make('div', 'bar', make('i')); bar.firstChild.style.width = Math.min(100, 100 * n / (batch.of || 1)) + '%'; kids.push(bar);
    } else if (away.length) {
      if (here.length) say.append(make('b', '', `${here.length} of ${mine.length} games`), ` are on ${place()} and work without internet.`);
      else say.append(make('b', '', (shell.kind === 'android' ? 'Tap' : 'Click') + ' a game to play.'), ` It stays on ${place()} and then works without internet.`);
      const little = mine.filter(g => g.c === 'kids' && !have[g.id]);
      kids.push(button('soft', `Get all · ${size(left)}`, () => wantAll(mine.map(g => g.id))));
      if (little.length && little.length < away.length && !lib.kid.on) kids.push(button('soft', `Kids games · ${size(little.reduce((s, g) => s + g.z, 0))}`, () => wantAll(little.map(g => g.id))));
    } else say.append(make('b', '', `All ${mine.length} games`), ` are on ${place()}. They work without internet.`);
    const text = kids.map(k => k.textContent).join('|'); if (text === barText && !batch) return; barText = text;
    if (batch && box.querySelector('.bar') && box.children.length === 3) { box.children[0].replaceWith(say); box.querySelector('.bar i').style.width = kids[2].firstChild.style.width; return; }
    swap(box, ...kids);
  }
  function notes() {
    const out = [], newer = list.shells && list.shells[shell.kind];
    const note = (html, text, label, go, hide) => { const d = make('div'); const b = make('b', '', html + ' '); d.append(b, text); const n = make('div', 'note', d, label ? button('soft', label, go) : null); if (hide) { const x = button('round', '✕', () => { lib.hidden = hide; save(); draw(); }); x.setAttribute('aria-label', 'Hide'); n.append(x); } return n; };
    if (!lib.kid.on) {
      if (newer && newer.code > shell.code && lib.hidden !== 'v' + newer.code) out.push(note('New version.', 'There is a newer version of this app.', 'Get it', () => send({ cmd: 'link', url: newer.url }), 'v' + newer.code));
      if (!list.games.length && offline) out.push(note('No connection.', 'Connect to the internet once to see the games.', 'Try again', () => refresh(true)));
    }
    swap($('#notes'), ...out);
  }

  // ---------- sheets ----------
  const sheet = $('#sheet');
  // Enter in a text field. Without preventDefault the same key press also lands on the button that gets the focus next, and closes the next sheet at once.
  const enter = (field, then) => field.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); then(); } });
  function show(...inside) {
    const x = button('x', '✕', () => sheet.close()); x.setAttribute('aria-label', 'Close'); swap(sheet, x, ...inside); sheet.scrollTop = 0; if (!sheet.open) sheet.showModal();
    (sheet.querySelector('[data-first]') || x).focus({ preventScroll: true });
  }
  sheet.addEventListener('click', e => { if (e.target === sheet) { const r = sheet.getBoundingClientRect(); if (e.clientY < r.top || e.clientX < r.left || e.clientX > r.right || e.clientY > r.bottom) sheet.close(); } });
  const lines = (tag, some) => make(tag, '', ...some.map(x => make('li', '', x)));

  async function about(id) {
    const g = game(id); if (!g) return;
    const box = make('div', 'in', make('h2', '', g.n), make('p', '', g.t || '')), row = make('div', 'row');
    const go = button('go', live === id ? '▶ Continue' : '▶ Play', () => play(id)); go.dataset.first = ''; row.append(go);
    if (g.c === 'web') row.append(button('soft', 'Remove', () => { lib.web = lib.web.filter(w => w.id !== id); lib.recent = lib.recent.filter(x => x !== id); save(); sheet.close(); draw(); }));
    else if (have[id]) row.append(button('soft', 'Remove from ' + place(), () => { send({ cmd: 'drop', id }); sheet.close(); toast('Removed. Your progress in the game stays.'); }));
    else row.append(button('soft', 'Save for later · ' + size(g.z), () => { want(id); sheet.close(); }));
    if (shell.pins && !lib.kid.on && have[id]) row.append(button('soft', 'Put on home screen', () => send({ cmd: 'pin', id, name: g.n })));
    box.append(row);
    const facts = [g.v && have[id] ? `Uses ${size(g.z)} on ${place()}` : '', g.pad ? 'Has its own controller support' : '', g.mp ? 'Playing together needs internet' : ''].filter(Boolean);
    if (facts.length) box.append(make('p', '', make('br'), facts.join(' · ')));
    const pic = g.c === 'web' ? null : picture(g); if (pic) pic.className = 'pic';
    show(pic, box);
    if (!have[id]) return;
    try {
      const guide = await (await fetch(`pack/${id}/guide.json?v=${have[id]}`)).json();
      box.append(make('p', '', guide.summary), make('h3', '', 'How to play'), lines('ol', guide.how), make('h3', '', 'Controls'), lines('ul', guide.controls), make('h3', '', 'Tips'), lines('ul', guide.tips));
    } catch (_) { /* a game without a guide */ }
  }

  const SHARP = { auto: ['Automatic', 'Sharp, and lower only if a game runs slowly'], sharp: ['Sharpest', 'Always full detail'], fast: ['Fastest', 'Less detail, more speed'] };
  const line = (title, more, value, go) => { const b = button('set', make('span', '', title, more ? make('small', '', more) : null), go); if (value) b.append(make('b', '', value)); return b; };
  function settings() {
    const s = lib.set, again = change => () => { change(); save(); settings(); };
    const here = list.games.filter(g => have[g.id]), used = here.reduce((n, g) => n + g.z, 0);
    show(make('div', 'in', make('h2', '', 'Settings'),
      line('Picture', SHARP[s.sharp][1], SHARP[s.sharp][0], again(() => { const all = Object.keys(SHARP); s.sharp = all[(all.indexOf(s.sharp) + 1) % 3]; })),
      shell.kind === 'desktop' ? line('Full screen', (/Macintosh/.test(navigator.userAgent) ? 'Also ⌃⌘F.' : 'Also F11.') + ' In a game, holding Esc opens the menu', 'Switch', () => send({ cmd: 'full' })) : null,
      shell.hz > 65 ? line('Screen speed', s.rate === 60 ? 'Saves battery' : 'The smoothest your screen can do', s.rate === 60 ? '60' : `Up to ${Math.round(shell.hz)}`, again(() => { s.rate = s.rate === 60 ? 0 : 60; })) : null,
      line('Speed counter', 'Shows pictures per second while you play', s.fps ? 'On' : 'Off', again(() => { s.fps = !s.fps; })),
      line('Keep games up to date', 'Only games that changed are downloaded', s.auto ? 'On' : 'Off', again(() => { s.auto = !s.auto; if (s.auto) update(); })),
      line('Add a game from the web', 'Any address, with the same full screen and menu', '+', addWeb),
      line('Kid mode', 'Only the games you allow, behind a PIN', '🔒', kidMode),
      here.length ? line('Remove all saved games', `${count(here.length, 'game')}, ${size(used)}. Your progress stays`, '', () => { here.forEach(g => send({ cmd: 'drop', id: g.id })); sheet.close(); toast('Removed. Games come back when you play them.'); }) : null,
      line('Website', 'thearcadeshelf.com', '↗', () => send({ cmd: 'link', url: 'https://thearcadeshelf.com/' })),
      make('p', '', make('br'), `App ${shell.ver || '?'} · screens ${shell.app || 'built in'} · ${shell.engine || 'engine unknown'}`)));
  }
  function addWeb(preset) {
    const url = make('input'), name = make('input'), bad = make('p', 'bad'); url.placeholder = 'Address, like example.com/game'; url.inputMode = 'url'; url.autocapitalize = 'off'; url.spellcheck = false; name.placeholder = 'Name (you choose)'; name.maxLength = 40; url.dataset.first = '';
    if (typeof preset === 'string') url.value = preset;
    const parse = () => { let t = url.value.trim(); if (!/^[a-z][a-z0-9+.-]*:/i.test(t)) t = 'https://' + t; try { const u = new URL(t); if (/^https?:$/.test(u.protocol) && /\.|^localhost$/.test(u.hostname)) return u; } catch (_) { /* not an address */ } bad.textContent = 'That does not look like a web address.'; return null; };
    const add = button('go', 'Add and play', () => { const u = parse(); if (!u) return; const w = { id: 'web:' + Date.now().toString(36), n: name.value.trim() || u.hostname.replace(/^www\./, ''), url: u.href }; lib.web.unshift(w); save(); draw(); play(w.id); });
    enter(url, () => add.click()); enter(name, () => add.click());
    show(make('div', 'in', make('h2', '', 'Add a game from the web'), make('p', '', 'It opens in full screen, with the same menu, speed counter and controller help. Games from other sites need internet, and nobody here has checked them.'),
      make('div', 'field', url), make('div', 'field', name), bad,
      make('div', 'row', add, button('soft', 'Just try it', () => { const u = parse(); if (!u) return; sheet.close(); send({ cmd: 'open', id: 'try', url: u.href, name: u.hostname, fresh: true, cfg: prefs({ n: u.hostname, own: false }) }); }))));
  }

  // ---------- kid mode ----------
  // SHA-256, small, because not every platform offers it to a page like this one.
  function sha(text) {
    const K = [], H = []; for (let n = 2, i = 0; i < 64; n++) { let p = true; for (let d = 2; d * d <= n; d++) if (n % d === 0) { p = false; break; } if (p) { if (i < 8) H[i] = (Math.sqrt(n) % 1 * 4294967296) | 0; K[i++] = (Math.cbrt(n) % 1 * 4294967296) | 0; } }
    const b = [...new TextEncoder().encode(text)], bits = b.length * 8; b.push(128); while (b.length % 64 !== 56) b.push(0); for (let i = 7; i >= 0; i--) b.push(Math.floor(bits / 2 ** (i * 8)) & 255);
    const r = (x, n) => x >>> n | x << 32 - n;
    for (let o = 0; o < b.length; o += 64) {
      const w = []; for (let i = 0; i < 64; i++) w[i] = i < 16 ? b[o + i * 4] << 24 | b[o + i * 4 + 1] << 16 | b[o + i * 4 + 2] << 8 | b[o + i * 4 + 3] : (r(w[i - 2], 17) ^ r(w[i - 2], 19) ^ w[i - 2] >>> 10) + w[i - 7] + (r(w[i - 15], 7) ^ r(w[i - 15], 18) ^ w[i - 15] >>> 3) + w[i - 16] | 0;
      let [a, c, d, e, f, g, h, j] = H;
      for (let i = 0; i < 64; i++) { const t = j + (r(f, 6) ^ r(f, 11) ^ r(f, 25)) + (f & g ^ ~f & h) + K[i] + w[i] | 0, u = (r(a, 2) ^ r(a, 13) ^ r(a, 22)) + (a & c ^ a & d ^ c & d) | 0; j = h; h = g; g = f; f = e + t | 0; e = d; d = c; c = a; a = t + u | 0; }
      [a, c, d, e, f, g, h, j].forEach((x, i) => { H[i] = H[i] + x | 0; });
    }
    return H.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
  }
  const pinInput = (label, first) => { const i = make('input'); i.type = 'password'; i.inputMode = 'numeric'; i.maxLength = 8; i.autocomplete = 'off'; i.placeholder = label; i.setAttribute('aria-label', label); if (first) i.dataset.first = ''; return i; };
  let wrong = 0, closedUntil = 0;
  function askPin(then) {
    const pin = pinInput('PIN', true), bad = make('p', 'bad');
    const check = () => {
      if (Date.now() < closedUntil) { bad.textContent = `Wait ${Math.ceil((closedUntil - Date.now()) / 1000)} seconds.`; return; }
      if (sha(lib.kid.pin.salt + ':' + pin.value) === lib.kid.pin.hash) { wrong = 0; then(); return; }
      closedUntil = Date.now() + Math.min(60, 2 ** ++wrong) * 1000; bad.textContent = 'That PIN is not right.'; pin.value = '';
    };
    enter(pin, check);
    show(make('div', 'in', make('h2', '', 'Parents'), make('p', '', 'Enter your PIN to change kid mode.'), make('div', 'field', pin), bad, make('div', 'row', button('go', 'Unlock', check))));
  }
  function kidMode(newPin) {
    const k = lib.kid, first = newPin === true || !k.pin, a = pinInput('New PIN, 4 to 8 digits', first), b = pinInput('The same PIN again'), bad = make('p', 'bad'), all = games().sort(newest);
    const on = new Set(k.allow.length ? k.allow : all.filter(g => g.c === 'kids').map(g => g.id)), picks = make('div', 'picks'), total = make('b'), stay = make('input'); stay.type = 'checkbox'; stay.checked = !!k.stay;
    const recount = () => { total.textContent = count(on.size, 'game'); };
    for (const c of ['kids', ...Object.keys(list.names).filter(x => x !== 'kids'), 'web']) {
      const some = all.filter(g => g.c === c); if (!some.length) continue; const h = make('h4', '', kindName(c)); h.dataset.c = c; picks.append(h);
      for (const g of some) { const i = make('input'); i.type = 'checkbox'; i.checked = on.has(g.id); i.dataset.g = g.id; i.dataset.c = c; i.addEventListener('change', () => { i.checked ? on.add(g.id) : on.delete(g.id); recount(); }); picks.append(make('label', '', i, face(g), make('span', '', g.n))); }
    }
    const mark = test => { picks.querySelectorAll('input').forEach(i => { i.checked = test(i); i.checked ? on.add(i.dataset.g) : on.delete(i.dataset.g); }); recount(); };
    const done = () => {
      if (!on.size) { bad.textContent = 'Allow at least one game.'; return; }
      if (first) {
        if (!/^\d{4,8}$/.test(a.value)) { bad.textContent = 'Choose a PIN of 4 to 8 digits.'; return; }
        if (a.value !== b.value) { bad.textContent = 'The two PINs are not the same.'; return; }
        const salt = [...crypto.getRandomValues(new Uint8Array(8))].map(x => x.toString(16).padStart(2, '0')).join(''); k.pin = { salt, hash: sha(salt + ':' + a.value) };
      }
      Object.assign(k, { on: true, allow: [...on], stay: stay.checked }); filter = 'all'; words = ''; save(); sheet.close(); draw(); scrollTo(0, 0);
      send({ cmd: 'stay', on: k.stay }); wantAll(k.allow);
    };
    show(make('div', 'in', make('h2', '', 'Kid mode'), make('p', '', 'Shows only the games you tick. Turning it off needs your PIN.'),
      first ? make('div', 'field', a) : null, first ? make('div', 'field', b) : null,
      shell.kind === 'android' ? make('label', 'set', make('span', '', 'Stay in this app', make('small', '', `Pins the app to the screen. Set a screen lock on ${place()}, so that only you can unpin it`)), stay) : null,
      make('div', 'row', button('soft', 'Kids games', () => mark(i => i.dataset.c === 'kids')), button('soft', 'All', () => mark(() => true)), button('soft', 'None', () => mark(() => false))),
      make('h3', '', 'Allowed: ', total), picks,
      make('div', 'end', bad, make('div', 'row', button('go', k.on ? 'Save' : 'Turn on kid mode', done), k.on ? button('soft', 'Turn off', () => { k.on = false; save(); send({ cmd: 'stay', on: false }); sheet.close(); draw(); }) : null, !first ? button('soft', 'New PIN', () => kidMode(true)) : null))));
    enter(a, () => b.focus()); enter(b, () => b.blur());     // no keyboard in front of the list any more
    recount();
  }

  // ---------- small things ----------
  let toastTimer = 0;
  function toast(text) { const t = $('#toast'); t.textContent = text; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 3800); }
  $('#settings').addEventListener('click', settings);
  $('#parents').addEventListener('click', () => askPin(() => kidMode()));
  $('#search').addEventListener('input', e => { words = e.target.value.trim().toLowerCase(); if (words) filter = 'all'; draw(); });
  enter($('#search'), () => { const hit = words && $('#grid .card'); if (hit) hit.focus({ preventScroll: true }); else $('#search').blur(); });     // the keyboard goes and the games are in view
  $('#clear').addEventListener('click', () => pickKind('all'));
  let wasWide = 0; addEventListener('resize', () => { if (innerWidth !== wasWide) { wasWide = innerWidth; draw(); } });
  addEventListener('online', () => refresh()); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - checked > 3 * 3600e3) refresh(); });

  // ---------- arrow keys and controllers ----------
  function walk(dx, dy) {
    document.body.classList.add('nav');
    const from = document.activeElement && document.activeElement !== document.body ? document.activeElement : null, area = sheet.open ? sheet : document;
    const spots = [...area.querySelectorAll('button:not(.more),input,[tabindex="0"]')].filter(e => e !== from && !e.disabled && e.getClientRects().length);
    if (!from) { (area.querySelector('.go') || spots[0])?.focus(); return; }
    const mid = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r]; }, [x, y, me] = mid(from); let best = null, score = 1e9;
    for (const e of spots) {
      const [ex, ey, r] = mid(e), ahead = dx ? (dx > 0 ? r.left - me.right : me.left - r.right) : (dy > 0 ? r.top - me.bottom : me.top - r.bottom); if (ahead < -6) continue;
      const aside = dx ? Math.max(0, Math.max(r.top - me.bottom, me.top - r.bottom)) * 4 + Math.abs(ey - y) : Math.max(0, Math.max(r.left - me.right, me.left - r.right)) * 3 + Math.abs(ex - x) * .5, s = Math.max(0, ahead) + aside; if (s < score) { score = s; best = e; }
    }
    if (best) { best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  }
  addEventListener('keydown', e => {
    if (e.key === 'F11' && shell.kind === 'desktop') { e.preventDefault(); if (!e.repeat) send({ cmd: 'full' }); return; }
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return;
    const typing = e.target.matches && e.target.matches('input:not([type=checkbox])'); if (typing && d[0]) return;
    e.preventDefault(); walk(...d);
  });
  addEventListener('pointerdown', () => document.body.classList.remove('nav'));
  addEventListener('contextmenu', e => { if (!e.target.closest('input')) e.preventDefault(); });       // "Reload" has no place in an app
  const was = {}; let looping = false, repeat = 0;
  function pads() {
    const p = navigator.getGamepads && [...navigator.getGamepads()].find(Boolean); if (!p) { looping = false; return; }
    requestAnimationFrame(pads); if (document.hidden) return;
    const b = i => !!(p.buttons[i] && p.buttons[i].pressed), x = p.axes[0] || 0, y = p.axes[1] || 0, hit = (n, v) => { const o = was[n]; was[n] = v; return v && !o; };
    const way = b(14) || x < -.5 ? [-1, 0] : b(15) || x > .5 ? [1, 0] : b(12) || y < -.5 ? [0, -1] : b(13) || y > .5 ? [0, 1] : null, t = performance.now();
    if (!way) repeat = 0; else if (!repeat || t > repeat) { repeat = t + (repeat ? 130 : 380); walk(...way); }
    if (hit('a', b(0))) document.activeElement?.click(); if (hit('b', b(1))) back();
    if (hit('y', b(3))) { const id = document.activeElement?.dataset?.id; if (id && !lib.kid.on) about(id); }
  }
  addEventListener('gamepadconnected', () => { if (!looping) { looping = true; pads(); } });
  function back() {
    if (sheet.open) sheet.close(); else if (filter !== 'all' || words) pickKind('all'); else if (!lib.kid.on || !lib.kid.stay) send({ cmd: 'quit' });
  }

  // ---------- the list of games, and updates ----------
  let checked = 0, first = '';
  const get = async where => { const r = await fetch(where, { cache: 'no-store' }); if (!r.ok) throw new Error(r.status); return r.json(); };
  async function refresh(loud) {
    try { const l = await get('net/packs/shelf.json'); if (!l || l.v !== 1 || !Array.isArray(l.games)) return; checked = Date.now(); offline = false; moved(l.games); list = l; draw(); update(); }
    catch (_) { offline = true; if (!list.games.length) draw(); if (loud) toast('Still no connection.'); }
  }
  // A game can move to another address and keep its ID. An older pack on this device still belongs to the old address.
  function moved(now) {
    for (const g of now) { const o = list.games.find(x => x.id === g.id), v = have[g.id], known = lib.old[g.id]; if (o && o.p !== g.p && v && v !== g.v && !(known && known.v === v)) { lib.old[g.id] = { v, p: o.p, cs: o.cs }; save(); } }
  }
  // Fetch only what changed: games that are here in an older version, and the app's own screens.
  function update() {
    if (!lib.set.auto) return;
    for (const g of list.games) if (g.v && have[g.id] && have[g.id] !== g.v) want(g.id);
    const a = list.app; if (a && a.needs <= shell.needs && a.v !== shell.app && have._app !== a.v) send({ cmd: 'get', id: '_app', v: a.v, z: a.z });
  }

  // ---------- messages from the app ----------
  const on = {
    async state(m) {
      shell = m; have = m.have || {}; live = m.live || null;
      if (m.lib) { lib = { ...lib, ...m.lib, set: { ...lib.set, ...(m.lib.set || {}) }, kid: { ...lib.kid, ...(m.lib.kid || {}) } }; }
      ready = true; lib.seen++;
      try { list = await get('last/shelf.json'); } catch (_) { /* the very first start */ }
      draw(); if (lib.kid.on) send({ cmd: 'stay', on: !!lib.kid.stay }); refresh(); save(); if (first) { const id = first; first = ''; play(id); }
    },
    // A game's own icon on the home screen was tapped.
    launch(m) { if (ready && list.games.length) play(m.id); else first = m.id; },
    part(m) { const j = jobs.get(m.id); if (j) { j.n = m.n; const p = Math.round(100 * m.n / (j.of || 1)) + '%'; document.querySelectorAll(`.card[data-id="${CSS.escape(m.id)}"] .load i`).forEach(i => i.style.setProperty('--p', p)); if (batch) deviceBar(); } },
    async got(m) {
      have[m.id] = m.v; const j = jobs.get(m.id), g = game(m.id); if (!j) return;
      if (g && g.ext) await keepExtras(g);
      finish(j); paint(m.id); j.then.forEach(f => f());
    },
    miss(m) {
      const j = jobs.get(m.id); if (!j) return; busy.delete(m.id); j.n = 0;
      if (m.why === 'gone' && j.tries++ < 1) { j.wait = true; refresh().then(() => { const g = game(j.id); j.wait = false; if (g) { j.v = g.v; j.of = g.z; } pump(); }); return; }
      if (m.why === 'net' && j.tries++ < 3 && navigator.onLine) { j.wait = true; setTimeout(() => { j.wait = false; pump(); }, 700 * 2 ** j.tries); pump(); return; }
      if (batch) batch.failed++; if (j.first) toast({ space: 'There is not enough free space for this game.', bad: 'The download was damaged. Try again.' }[m.why] || 'The download did not work. Check the connection and try again.');
      finish(j); paint(m.id);
    },
    dropped(m) { delete have[m.id]; drawSoon(); },
    kept(m) { const f = kept.get(m.url); if (f) f(m.text || ''); },
    back(m) { live = m.live ? m.id : null; draw(); if (m.why === 'crash') toast('The game stopped by itself. That can happen when memory runs out.'); if (m.why === 'web') toast('That page could not be opened.'); },
    pref(m) { if (m.key in lib.set) { lib.set[m.key] = m.value; save(); } },
    ended() { live = null; draw(); },
    backkey: back,
    shared(m) { const u = String(m.text || '').match(/https?:\/\/\S+/); if (u && !lib.kid.on) addWeb(u[0]); },
    toast(m) { toast(m.text); },
  };
  window.shelf = { on(m) { const f = on[m.ev]; if (f) f(m); return true; } };
  send({ cmd: 'hello' });
})();
