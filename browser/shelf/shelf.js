/* The gaming browser: the library screen, the same on every platform.
 *
 * All decisions are made here and in parents.js: what to download, what kids may open and for how long, which game was
 * played last. The app around it (browser/android, browser/desktop) only does what a page cannot: it stores packs, starts
 * games in full screen and keeps the settings. They talk in short JSON messages, described in browser/README.md.
 */
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const make = (tag, cls, ...inside) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...inside.filter(x => x || x === 0)); return e; };
  const button = (cls, text, go) => { const b = make('button', cls, text); b.type = 'button'; if (go) b.addEventListener('click', go); return b; };
  const size = n => n < 1e6 ? Math.max(1, Math.round(n / 1e3)) + ' KB' : (n / 1e6).toFixed(n < 1e7 ? 1 : 0) + ' MB';
  const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const web = window.shelfWeb;
  const send = message => { const text = JSON.stringify(message); if (window.shelfHost) window.shelfHost.postMessage(text); else if (window.ipc) window.ipc.postMessage(text); };

  // ---------- what we know ----------
  let shell = { kind: 'android', ver: '', code: 0, engine: '', hz: 60 }, have = {}, list = { games: [], names: {} }, live = null, stale = '', ready = false, offline = false;
  const lib = { set: { sharp: 'auto', fps: false, rate: 0, auto: true, engine: 'duck', guard: true }, recent: [], web: [], kid: { on: false, allow: [], pin: null, stay: false }, trust: [], tips: 0, seen: 0, hidden: '', old: {} };
  const save = () => { lib.kid.hosts = parents.hosts(); lib.kid.out = parents.out(); lib.gate = web.gate(lib, parents.reach()); send({ cmd: 'save', lib }); };
  const games = () => [...list.games, ...lib.web.map(w => ({ id: w.id, n: w.n, t: new URL(w.url).hostname, c: 'web', s: w.url, url: w.url, own: false })), ...parents.sites(), ...parents.apps()];
  const game = id => games().find(g => g.id === id);
  const allowed = g => parents.may(g);
  const place = () => shell.kind !== 'android' ? 'this computer' : Math.min(screen.width, screen.height) >= 600 ? 'this tablet' : 'this phone';
  const picture = g => { const i = make('img'); i.alt = ''; i.loading = 'lazy'; i.decoding = 'async'; i.onerror = () => { i.style.visibility = 'hidden'; }; i.src = have[g.id] ? `pack/${g.id}/card.webp?v=${have[g.id]}` : `net/${g.img || ''}${/\?/.test(g.img || '') ? '&' : '?'}pv=${g.v || ''}`; return i; };
  const letter = g => { const d = make('div', 'letter', g.n.trim()[0].toUpperCase()); let h = 0; for (const c of g.url || g.n) h = (h * 31 + c.charCodeAt(0)) % 360; d.style.setProperty('--c1', `hsl(${h} 45% 38%)`); d.style.setProperty('--c2', `hsl(${(h + 50) % 360} 50% 20%)`); if (g.pic) { const i = make('img'), plain = d.textContent; i.alt = ''; i.onerror = () => d.replaceChildren(plain); if (g.app) i.loading = 'lazy'; i.src = g.pic; d.replaceChildren(i); } return d; };
  const face = g => g.url || g.app ? letter(g) : picture(g);
  const kindName = c => ({ web: 'From the web', site: 'Website', app: 'App' })[c] || list.names[c] || c;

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
    if (batch) { batch.done++; batch.got += j.of; if (!jobs.size) { const b = batch; batch = null; if (!lib.kid.on) toast(b.failed ? `${count(b.failed, 'game')} could not be saved. Try again later.` : 'Done. These games now work without internet.'); } }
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
  const prefs = g => ({ name: g.n, app: document.title, kind: shell.kind, sharp: lib.set.sharp, fps: lib.set.fps, rate: lib.set.rate, hz: shell.hz, keys: g.k || [], move: g.own === false ? 1 : g.mv || 0, pad: !!g.pad, kids: lib.kid.on, own: g.own !== false, tip: lib.tips < 3 && !lib.kid.on, ...(g.site ? { site: g.url, look: !g.pic } : {}), ...(g.own === false ? { words: web.WORDS } : {}), ...(g.own === false && lib.kid.on && shell.guard ? { known: parents.hosts(), chats: lib.kid.open.includes('ai') ? [] : web.CHATS, ...(parents.reach() < 2 ? { only: [...parents.hosts(), ...(parents.reach() ? engine().at : [])] } : {}) } : {}) });
  function play(id, fresh) {
    const g = game(id); if (!g || !allowed(g)) return;
    if (g.v && !have[id]) {
      if (!navigator.onLine) return toast('This game is not on ' + place() + ' yet. Connect to the internet once to get it.');
      return want(id, () => start(g, fresh), true);
    }
    start(g, fresh);
  }
  function start(g, fresh, to) {
    if (!g.app) { fresh ||= stale === g.id; stale = ''; if (fresh || to || live !== g.id) parents.begins(); if (lib.tips < 3) lib.tips++; }
    lib.recent = [g.id, ...lib.recent.filter(x => x !== g.id)].slice(0, 12); save();
    if (sheet.open) sheet.close();
    $('#search').blur();                    // else the keyboard is back as soon as the library is
    if (g.app) { setTimeout(draw, 800); return send({ cmd: 'app', p: g.app, left: parents.rest(g.id) }); }          // another app of the device. A game that is still open in here stays open
    if (g.url) send({ cmd: 'open', id: g.id, url: to || g.url, name: g.n, fresh: !!fresh, ...(to ? { to: true } : {}), cfg: prefs(g) });
    else { const o = lib.old[g.id], at = o && o.v === have[g.id] ? o : g; send({ cmd: 'play', id: g.id, v: have[g.id], p: at.p, cs: at.cs || '', name: g.n, fresh: !!fresh, cfg: prefs(g) }); }
    live = g.id;
  }

  // ---------- the web outside of the shelf ----------
  // A search, or an address that somebody has typed. One page at a time, and its name is "web".
  let home = '', page = null;               // where it began, and what the app has told about the page that is open now
  const engine = () => lib.kid.on ? web.engine(lib.kid.engine, 'kiddle') : web.engine(lib.set.engine, 'duck');
  /** Kids can search only if a parent has chosen that, and if this app can check every page. */
  const searching = () => !lib.kid.on || parents.reach() > 0 && !parents.why();
  /** Without an address: back to the page that is still open. */
  function surf(url) {
    if (!searching()) return; if (!navigator.onLine) return toast(`Websites need internet. The games on ${place()} work without it.`);
    const fresh = stale === 'web'; stale = ''; if (fresh || url || live !== 'web') parents.begins(); home = url || home || 'https://' + engine().at[0] + '/';
    if (sheet.open) sheet.close(); $('#search').blur();
    send({ cmd: 'open', id: 'web', url: home, name: 'Web', fresh, ...(url ? { to: true } : {}), ...(lib.kid.on ? {} : { apart: true }), cfg: { ...prefs({ n: '', own: false, site: true, url: home, pic: true }), search: true } }); live = 'web';
  }
  const seek = text => { const u = web.typed(text); surf(u ? u.href : web.search(engine(), text, lib.kid.on)); };
  /** What the words in the search field can mean outside of the shelf. */
  function outside() {
    const box = $('#web'), text = $('#search').value.trim(), u = web.typed(text); box.hidden = !words || !searching(); if (box.hidden) return swap(box);
    const row = (sign, title, more, go) => { const b = button('hit', make('i', '', sign), go); b.append(make('span', '', title, make('small', '', more))); return b; };
    swap(box, u ? row('↗', 'Open ' + web.hostOf(u.href), 'The website itself', () => surf(u.href)) : null, row($('#search-box svg').cloneNode(true), `Search the web for “${text}”`, 'With ' + engine().n, () => surf(web.search(engine(), text, lib.kid.on))));
  }

  // ---------- drawing ----------
  let filter = 'all', words = '';
  const newest = (a, b) => (b.no || 0) - (a.no || 0);
  function card(g, small) {
    const b = button('card', '', () => play(g.id)); b.dataset.c = g.c; b.dataset.id = g.id; b.setAttribute('aria-label', (g.app ? 'Open ' : 'Play ') + g.n);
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
    const kid = lib.kid.on, all = games().filter(allowed).sort(newest), at = document.activeElement?.closest('#grid') ? document.activeElement.dataset.id : '', box = $('#grid'), stop = parents.stop();
    document.body.classList.toggle('kids', kid); document.body.classList.toggle('seek', kid && searching());
    $('#settings').hidden = $('#lock').hidden = kid; $('#search-box').hidden = kid && !searching(); $('#search').placeholder = searching() ? 'Search games & web' : 'Search games'; $('#lock span').textContent = parents.lockWord(); $('#parents').hidden = !kid; left(); outside();
    const plain = (c, title, some) => { const s = make('section', 'shelf', make('div', 'head', make('h2', '', title)), make('div', 'grid', ...some.map(g => card(g)))); s.dataset.c = c; return s; };
    if (stop) {                                                 // the time is up, or a parent has locked the shelf
      $('#none').hidden = $('#device').hidden = $('#chips').hidden = true; $('#hero').hidden = false; swap($('#notes')); swap($('#hero'), stop);
      box.className = 'shelves'; swap(box, all.length ? plain('kids', 'Always allowed', all) : null); return;
    }
    notes(); hero(all); deviceBar(); chips(all); $('#none').firstChild.data = kid && !words ? 'Nothing is allowed yet. A parent can choose games and websites under “Parents”.' : 'No game fits that. '; $('#clear').hidden = kid && !words;
    if (!all.length && !list.games.length && !offline) {        // the very first start: the list of games is on its way
      $('#none').hidden = true; box.className = 'grid'; swap($('#hero'), make('div', 'wait')); swap(box, ...Array.from({ length: 12 }, () => make('div', 'wait'))); return;
    }
    const found = all.filter(g => (filter === 'all' || (filter === 'here' ? have[g.id] || g.url : g.c === filter)) && words.split(/\s+/).every(w => `${g.n} ${g.t} ${g.s} ${kindName(g.c)}`.toLowerCase().includes(w)));
    $('#none').hidden = found.length > 0 || !all.length && !kid;
    const same = () => { if (at) box.querySelector(`.card[data-id="${CSS.escape(at)}"]`)?.focus({ preventScroll: true }); };     // the cards are new, the place is not
    const apps = found.filter(g => g.app), sites = found.filter(g => g.site), rest = found.filter(g => !g.site && !g.app);
    if (sites.length || apps.length) { box.className = 'shelves'; swap(box, apps.length ? plain('app', 'Apps', apps) : null, sites.length ? plain('site', 'Websites', sites) : null, rest.length ? plain('kids', 'Games', rest) : null); same(); return; }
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
  /** How long the kids may still play, at the top. */
  function left(text = parents.pill()) { const box = $('#left'); box.hidden = !text; box.textContent = text && text + ' left'; }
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
    big.append(make('p', 'over', open ? 'STILL OPEN' : last[0] ? g.app ? 'LAST OPENED' : 'LAST PLAYED' : 'NEWEST GAME'), make('h1', '', g.n), ...(g.t ? [make('p', '', g.t)] : []));
    const row = make('div', 'row', button('go', open ? '▶ Continue' : g.app ? '▶ Open' : '▶ Play', () => play(g.id)));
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
    if (live === 'web') out.push(note('Still open:', page && (page.title.slice(0, 60) || web.hostOf(page.url)) || 'a page from the web', 'Continue', () => surf()));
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
    const g = game(id); if (!g || lib.kid.on) return;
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
      line('Search the web with', web.engine(s.engine, 'duck').t, web.engine(s.engine, 'duck').n, again(() => { const all = Object.keys(web.ENGINES); s.engine = all[(all.indexOf(s.engine) + 1) % all.length]; })),
      shell.gate ? line('Block dangerous websites', 'Asks Cloudflare and Quad9 about each one, only by its name', s.guard ? 'On' : 'Off', again(() => { s.guard = !s.guard; })) : null,
      line('Add a game from the web', 'Any address, with the same full screen and menu', '+', addWeb),
      line('Parental controls', shell.gate ? 'Allowed games and websites, a safe search, time limits, a PIN' : shell.guard ? 'Allowed games and websites, time limits, a PIN' : 'Only the games you allow, behind a PIN', '🔒', () => parents.open()),
      here.length ? line('Remove all saved games', `${count(here.length, 'game')}, ${size(used)}. Your progress stays`, '', () => { here.forEach(g => send({ cmd: 'drop', id: g.id })); sheet.close(); toast('Removed. Games come back when you play them.'); }) : null,
      line('Website', 'thearcadeshelf.com', '↗', () => send({ cmd: 'link', url: 'https://thearcadeshelf.com/' })),
      make('p', '', make('br'), `${shell.name || 'App'} ${shell.ver || '?'} · screens ${shell.app || 'built in'} · ${shell.engine || 'engine unknown'}`)));
  }
  /** A web address as somebody types it, or null. */
  function address(text) { let t = text.trim(); if (!/^[a-z][a-z0-9+.-]*:/i.test(t)) t = 'https://' + t; try { const u = new URL(t); if (/^https?:$/.test(u.protocol) && /\.|^localhost$/.test(u.hostname)) return u; } catch (_) { /* not an address */ } return null; }
  function addWeb(preset) {
    const url = make('input'), name = make('input'), bad = make('p', 'bad'); url.placeholder = 'Address, like example.com/game'; url.inputMode = 'url'; url.autocapitalize = 'off'; url.spellcheck = false; name.placeholder = 'Name (you choose)'; name.maxLength = 40; url.dataset.first = '';
    if (typeof preset === 'string') url.value = preset;
    const parse = () => { const u = address(url.value); if (!u) bad.textContent = 'That does not look like a web address.'; return u; };
    const add = button('go', 'Add and play', () => { const u = parse(); if (!u) return; const w = { id: 'web:' + Date.now().toString(36), n: name.value.trim() || u.hostname.replace(/^www\./, ''), url: u.href }; lib.web.unshift(w); save(); draw(); play(w.id); });
    enter(url, () => add.click()); enter(name, () => add.click());
    show(make('div', 'in', make('h2', '', 'Add a game from the web'), make('p', '', 'It opens in full screen, with the same menu, speed counter and controller help. Games from other sites need internet, and nobody here has checked them.'),
      make('div', 'field', url), make('div', 'field', name), bad,
      make('div', 'row', add, button('soft', 'Just try it', () => { const u = parse(); if (!u) return; sheet.close(); send({ cmd: 'open', id: 'try', url: u.href, name: u.hostname, fresh: true, cfg: prefs({ n: u.hostname, own: false }) }); }))));
  }

  // ---------- kid mode and everything for parents ----------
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
  const parents = window.shelfParents({
    lib, make, button, line, count, send, save, show, sheet, toast, place, sha, enter, address, games, face, kindName, newest, draw, left, wantAll, web,
    shell: () => shell, names: () => list.names,
    // Kid mode was switched. A game that is still open has the menu and the rights of before, so it has to start again.
    fresh() { stale = live || stale; live = null; filter = 'all'; words = ''; $('#search').value = ''; draw(); scrollTo(0, 0); },
    visit(id, url) { const g = game(id); if (id === 'web') surf(url); else if (g && allowed(g)) start(g, false, url); },
    /** The next time it starts from the beginning. */
    anew(id) { stale = id; },
  });

  // ---------- small things ----------
  let toastTimer = 0;
  function toast(text, ms = 3800) { const t = $('#toast'); t.textContent = text; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, ms); }
  $('#settings').addEventListener('click', settings);
  $('#parents').addEventListener('click', () => parents.open());
  $('#lock').addEventListener('click', parents.lockNow);
  $('#search').addEventListener('input', e => { words = e.target.value.trim().toLowerCase(); if (words) filter = 'all'; draw(); });
  // Games come first: the keyboard goes and they are in view. If none fits, or if it is an address, it is for the web.
  enter($('#search'), () => { const text = $('#search').value.trim(), hit = words && $('#grid .card'); if (words && searching() && (!hit || web.typed(text))) seek(text); else if (hit) hit.focus({ preventScroll: true }); else $('#search').blur(); });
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
    if (sheet.open) parents.back(); else if (filter !== 'all' || words) pickKind('all'); else if (!lib.kid.on || !lib.kid.stay) send({ cmd: 'quit' });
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
      if (m.lib) { const { set, kid, ...more } = m.lib; Object.assign(lib, more); Object.assign(lib.set, set); parents.load(kid); }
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
    back(m) { live = m.live ? m.id : null; if (m.id === 'web' && words) { words = ''; $('#search').value = ''; } draw(); if (m.why === 'crash') toast('The game stopped by itself. That can happen when memory runs out.'); if (m.why === 'web') toast('That page could not be opened.'); },
    pref(m) { if (['sharp', 'fps', 'rate'].includes(m.key)) { lib.set[m.key] = m.value; save(); } },        // any page can send this, so nothing else may follow from it
    ended() { live = null; draw(); },
    backkey: back,
    /** A page from another site is there. */
    went(m) { if (m.id === 'web') { page = { url: m.url, title: String(m.title || '') }; drawSoon(); } parents.went(m); },
    tick: parents.tick, hold: parents.held, tried: parents.tried, released: parents.released, area: parents.area, unlocked: parents.unlocked, blocked: parents.blocked, ask: parents.ask, about: parents.about, checked: parents.checked, stopped: parents.stopped, safety: parents.safety, installed: parents.installed,
    /** The kids were in another app that is not on the shelf, and are back here. */
    strayed(m) { toast(`“${m.n}” is closed in kid mode.`); parents.stopped({ n: { app: 1 } }); },
    /** An app from the shelf did not open. "gone": it is not on this device any more. */
    noapp(m) { toast(m.gone ? `That app is not on ${place()} any more.` : 'That did not open. Try it again.'); draw(); },
    shared(m) { const u = String(m.text || '').match(/https?:\/\/\S+/); if (u && !lib.kid.on) addWeb(u[0]); },
    toast(m) { toast(m.text); },
  };
  window.shelf = { on(m) { const f = on[m.ev]; if (f) f(m); return true; } };
  send({ cmd: 'hello' });
})();
