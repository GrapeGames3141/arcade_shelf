(() => {
  // ---------- kid mode: a parent's PIN-protected allow list ----------
  // Stored in localStorage as {on, allow:[game paths], pin:{salt, hash}}. Every other packaged page checks the same
  // list (tools/build-pages.py KIDS_GUARD) and sends anything not allowed back to this lobby.
  const KIDS_KEY = 'arcade-kids';
  // Keep old Kid-mode permissions for a renamed game. The browser package and recent-played card ID stay stable too.
  const LEGACY_GAME_PATHS = Object.freeze({ 'starfighter/starfighter': 'space-gunner/space-gunner' });
  const canonicalGamePath = path => LEGACY_GAME_PATHS[path] || path;
  const gamePath = href => canonicalGamePath(decodeURIComponent(new URL(href, location.href).pathname).replace(/^\/+|\/+$/g, '').replace(/\.html$/, ''));
  const readKids = () => { try { const k = JSON.parse(localStorage.getItem(KIDS_KEY) || 'null') || {}; if (Array.isArray(k.allow)) k.allow = k.allow.map(canonicalGamePath); return k; } catch (_) { return {}; } };
  const writeKids = k => { try { localStorage.setItem(KIDS_KEY, JSON.stringify(k)); return true; } catch (_) { return false; } };
  const allGames = [...document.querySelectorAll('#game-grid .game-card')].map(card => {
    const link = card.querySelector('.play-link');
    return { card, path: gamePath(link.getAttribute('href')), href: link.getAttribute('href'), category: card.dataset.category,
      title: card.querySelector('h3')?.textContent || '', img: card.querySelector('img')?.getAttribute('src') || '' };
  });
  const kids = readKids();
  if (kids.on) {
    const allow = new Set((kids.allow || []).map(canonicalGamePath));
    allGames.forEach(g => { if (!allow.has(g.path)) g.card.remove(); });
    document.body.classList.add('kid-mode');
    const eyebrow = document.querySelector('.hero .eyebrow');
    if (eyebrow) eyebrow.innerHTML = `<i></i> KID MODE · ${allow.size} ${allow.size === 1 ? 'GAME' : 'GAMES'}`;
  }

  const cards = [...document.querySelectorAll('#game-grid .game-card')];
  const filters = [...document.querySelectorAll('.filter')];
  const search = document.querySelector('#search');
  const count = document.querySelector('#result-count');
  const empty = document.querySelector('#empty-state');
  const grid = document.querySelector('#game-grid');
  const labels = Object.fromEntries(filters.map(b => [b.dataset.filter, b.childNodes[0].textContent.trim()]));
  let category = 'all';
  let recent = '';
  try { recent = localStorage.getItem('grapegames-last-played') || ''; } catch (_) { /* Storage is optional. */ }

  // Everything a player might type: title, category, tags and picture description.
  const text = card => [card.dataset.search, card.dataset.category, labels[card.dataset.category] || '',
    card.querySelector('h3')?.textContent || '', card.querySelector('img')?.alt || ''].join(' ').toLowerCase();
  const haystack = new Map(cards.map(card => [card, text(card)]));
  const SYN = { kid: 'kids', children: 'kids', child: 'kids', toddler: 'kids', learning: 'kids', learn: 'kids', education: 'kids', shooter: 'action', shooting: 'action', rts: 'strategy', tower: 'strategy', farm: 'farm', math: 'brain', maths: 'brain', mental: 'brain', logic: 'brain', teaser: 'brain', brainteaser: 'brain', thinking: 'brain' };
  const matches = (card, query) => query.split(/\s+/).filter(Boolean).every(word => {
    const h = haystack.get(card); return h.includes(word) || (SYN[word] && h.includes(SYN[word]));
  });

  // Category counts on the chips.
  for (const b of filters) {
    const slug = b.dataset.filter; if (slug === 'all') continue;
    const n = cards.filter(c => c.dataset.category === slug).length;
    if (n && !b.querySelector('span')) b.insertAdjacentHTML('beforeend', ` <span>${n}</span>`);
    b.hidden = !n;
  }
  const allCount = document.querySelector('.filter[data-filter="all"] span');
  if (allCount) allCount.textContent = String(cards.length).padStart(2, '0');

  // While nothing is filtered, the library is a set of short sections: newest games first,
  // then one per category. Each shows two rows (set in CSS) and "See all" opens the rest.
  const shelves = document.createElement('div'); shelves.className = 'shelves'; shelves.id = 'shelves';
  grid.before(shelves);
  const addShelf = (slug, title, list, seeAll) => {
    const sec = document.createElement('section'); sec.className = 'shelf'; sec.dataset.category = slug;
    sec.innerHTML = `<div class="shelf-head"><h3>${title} <span>${seeAll ? list.length : ''}</span></h3>${seeAll ? `<button type="button" class="see-all" data-filter="${slug}">See all ${list.length} <b>→</b></button>` : ''}</div><div class="game-grid"></div>`;
    const row = sec.querySelector('.game-grid'); list.forEach(c => row.append(c.cloneNode(true)));
    sec.querySelector('.see-all')?.addEventListener('click', () => { category = slug; update(); document.querySelector('#games').scrollIntoView({ block: 'start' }); });
    shelves.append(sec);
  };
  if (!kids.on) {
    const newest = cards.filter(c => c.dataset.category !== 'experiments').slice(-10).reverse();
    addShelf('new', 'New on the shelf', newest, false);
    const newIds = new Set(newest.map(card => card.dataset.id));
    const updated = cards.filter(card => card.dataset.updateRank && !newIds.has(card.dataset.id))
      .sort((a, b) => Number(a.dataset.updateRank) - Number(b.dataset.updateRank)).slice(0, 5);
    if (updated.length) addShelf('updated', 'Recently updated', updated, false);
  }
  for (const b of filters) {
    const slug = b.dataset.filter; if (slug === 'all') continue;
    const mine = cards.filter(c => c.dataset.category === slug); if (mine.length) addShelf(slug, labels[slug], mine, true);
  }

  function update() {
    const query = search.value.trim().toLowerCase();
    let shown = 0;
    cards.forEach(card => {
      const visible = (category === 'all' || card.dataset.category === category) && matches(card, query);
      card.hidden = !visible;
      if (visible) shown++;
    });
    filters.forEach(button => {
      const selected = button.dataset.filter === category;
      button.classList.toggle('active', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    document.body.classList.toggle('browsing', category === 'all' && !query);
    count.textContent = `SHOWING ${shown === cards.length ? 'ALL ' : ''}${String(shown).padStart(2, '0')} ${shown === 1 ? 'GAME' : 'GAMES'}${category !== 'all' ? ' · ' + (labels[category] || '').toUpperCase() : ''}${query ? ` · “${query.toUpperCase()}”` : ''}`;
    empty.hidden = shown !== 0;
  }

  function playRandom() {
    const visible = cards.filter(card => !card.hidden);
    const withoutRecent = visible.filter(card => card.dataset.id !== recent);
    const pool = withoutRecent.length ? withoutRecent : (visible.length ? visible : cards);
    const link = pool[Math.floor(Math.random() * pool.length)].querySelector('.play-link');
    if (link) link.click();
  }

  filters.forEach(button => button.addEventListener('click', () => { category = button.dataset.filter; update(); }));
  // Typing searches the whole shelf, not just the open category.
  search.addEventListener('input', () => { if (search.value.trim()) category = 'all'; update(); });
  document.querySelector('#reset-filters').addEventListener('click', () => { category = 'all'; search.value = ''; update(); search.focus(); });
  document.querySelectorAll('.play-link').forEach(link => link.addEventListener('click', () => {
    try { localStorage.setItem('grapegames-last-played', link.dataset.game); } catch (_) { /* Playing does not depend on storage. */ }
  }));
  document.querySelector('#random-game').addEventListener('click', playRandom);
  document.querySelector('#hero-random').addEventListener('click', playRandom);
  if (recent) {
    document.querySelectorAll(`.game-card[data-id="${CSS.escape(recent)}"] .category`).forEach(label => label.append(document.createTextNode(' · LAST PLAYED')));
  }
  update();

  // ---------- parents panel: PIN, allow list, offline saving ----------
  (function parents() {
    const nav = document.querySelector('.site-header nav');
    if (!nav || !window.crypto?.subtle) return;
    const open = document.createElement('button');
    open.type = 'button'; open.id = 'kid-mode-button';
    open.innerHTML = `🔒<span class="kid-label"> ${kids.on ? 'Parents' : 'Kid mode'}</span>`;
    open.setAttribute('aria-label', kids.on ? 'Parents' : 'Kid mode');
    nav.prepend(open);

    const dlg = document.createElement('dialog'); dlg.id = 'parents';
    document.body.append(dlg);
    const esc = t => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const hashPin = async (pin, salt) => {
      const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + pin));
      return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');
    };
    const validPin = pin => /^\d{4,8}$/.test(pin);
    let failures = 0, lockedUntil = 0;

    function askPin() {
      const k = readKids();
      dlg.innerHTML = `<form method="dialog" class="pin-form"><h2>Parents</h2><p>Enter your PIN to change kid mode.</p>
        <input id="pin-in" type="password" inputmode="numeric" autocomplete="off" maxlength="8" aria-label="PIN">
        <p class="pin-msg" role="alert"></p><div class="dlg-actions"><button class="button quiet" value="cancel">Cancel</button><button class="button primary" id="pin-go" value="">Unlock</button></div></form>`;
      const input = dlg.querySelector('#pin-in'), msg = dlg.querySelector('.pin-msg');
      dlg.querySelector('#pin-go').addEventListener('click', async e => {
        e.preventDefault();
        if (Date.now() < lockedUntil) { msg.textContent = `Wait ${Math.ceil((lockedUntil - Date.now()) / 1000)} seconds.`; return; }
        if (!k.pin || await hashPin(input.value, k.pin.salt) === k.pin.hash) { failures = 0; settings(); return; }
        failures++; lockedUntil = Date.now() + Math.min(60, 2 ** failures) * 1000;
        msg.textContent = 'That PIN is not right.'; input.value = ''; input.focus();
      });
      dlg.showModal(); input.focus();
    }

    function settings(newPin = false, keep = null) {
      const k = readKids();
      const askNew = newPin || !k.pin;
      const allow = new Set(keep || (k.allow && k.allow.length ? k.allow : allGames.filter(g => g.category === 'kids').map(g => g.path)));
      const groups = {};
      allGames.forEach(g => (groups[g.category] = groups[g.category] || []).push(g));
      const order = Object.keys(groups).sort((a, b) => (a === 'kids' ? -1 : b === 'kids' ? 1 : 0));
      const label = slug => labels[slug] || slug;
      dlg.innerHTML = `<form class="kid-form"><div class="dlg-head"><h2>Kid mode</h2><button type="button" class="dlg-close" aria-label="Close">✕</button></div>
        <p>In kid mode the shelf shows only the games you tick. Any other page sends them back here, and turning it off needs your PIN.</p>
        ${askNew ? `<fieldset class="pin-set"><legend>${k.pin ? 'Choose a new PIN' : 'Choose a PIN'} (4 to 8 digits)</legend><input id="pin-new" type="password" inputmode="numeric" maxlength="8" autocomplete="new-password" aria-label="New PIN" placeholder="PIN"><input id="pin-again" type="password" inputmode="numeric" maxlength="8" autocomplete="new-password" aria-label="Repeat PIN" placeholder="Repeat PIN"></fieldset>` : ''}
        <div class="allow-head"><b>Allowed games <span id="allow-count"></span></b><span><button type="button" class="linkish" data-pick="kids">Kids games only</button> · <button type="button" class="linkish" data-pick="all">All</button> · <button type="button" class="linkish" data-pick="none">None</button></span></div>
        <div class="allow-list">${order.map(cat => `<section data-category="${esc(cat)}"><h3>${esc(label(cat))}</h3>${groups[cat].map(g =>
          `<label><input type="checkbox" value="${esc(g.path)}"${allow.has(g.path) ? ' checked' : ''}><img src="${esc(g.img)}" alt="" loading="lazy">${esc(g.title)}</label>`).join('')}</section>`).join('')}</div>
        <div class="offline-box"><b>Play without internet</b><p id="offline-status">Save the ticked games on this device so they work with no Wi-Fi.</p><progress id="offline-progress" hidden></progress><button type="button" class="button quiet" id="offline-save">Save ticked games on this device</button></div>
        <p class="pin-msg" role="alert"></p>
        <div class="dlg-actions">${k.on ? '<button type="button" class="button quiet" id="kid-off">Turn off kid mode</button>' : ''}${k.pin && !askNew ? '<button type="button" class="button quiet" id="pin-change">Change PIN</button>' : ''}<button type="button" class="button primary" id="kid-on">${k.on ? 'Save changes' : 'Turn on kid mode'}</button></div></form>`;
      const boxes = [...dlg.querySelectorAll('.allow-list input')], msg = dlg.querySelector('.pin-msg');
      const ticked = () => boxes.filter(b => b.checked).map(b => b.value);
      const recount = () => { dlg.querySelector('#allow-count').textContent = `(${ticked().length})`; offlineStatus(ticked()); };
      boxes.forEach(b => b.addEventListener('change', recount));
      dlg.querySelectorAll('[data-pick]').forEach(btn => btn.addEventListener('click', () => {
        const pick = btn.dataset.pick;
        boxes.forEach(b => { b.checked = pick === 'all' || (pick === 'kids' && b.closest('section').dataset.category === 'kids'); });
        recount();
      }));
      dlg.querySelector('.dlg-close').addEventListener('click', () => dlg.close());
      dlg.querySelector('#pin-change')?.addEventListener('click', () => settings(true, ticked()));
      dlg.querySelector('#kid-off')?.addEventListener('click', () => { const c = readKids(); c.on = false; writeKids(c); location.reload(); });
      dlg.querySelector('#offline-save').addEventListener('click', () => saveOffline(ticked()));
      dlg.querySelector('#kid-on').addEventListener('click', async () => {
        const c = readKids(), list = ticked();
        if (!list.length) { msg.textContent = 'Tick at least one game.'; return; }
        if (askNew) {
          const a = dlg.querySelector('#pin-new').value, b = dlg.querySelector('#pin-again').value;
          if (!validPin(a)) { msg.textContent = 'Choose a PIN of 4 to 8 digits.'; return; }
          if (a !== b) { msg.textContent = 'The two PINs do not match.'; return; }
          const salt = [...crypto.getRandomValues(new Uint8Array(8))].map(x => x.toString(16).padStart(2, '0')).join('');
          c.pin = { salt, hash: await hashPin(a, salt) };
        }
        c.allow = list; c.on = true;
        if (!writeKids(c)) { msg.textContent = 'This browser will not save settings. Check that it is not in private mode.'; return; }
        location.reload();
      });
      recount();
      if (!dlg.open) dlg.showModal();
    }

    // ----- offline saving of the ticked games -----
    const CACHE = 'arcade-shelf-files';
    const key = href => {
      const u = new URL(href, location.href); if (u.origin !== location.origin) return u.href;
      let p = u.pathname; if (p.endsWith('/index.html')) p = p.slice(0, -10); else if (p.endsWith('.html')) p = p.slice(0, -5);
      return u.origin + p;
    };
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    async function offlineStatus(paths) {
      const el = dlg.querySelector('#offline-status'); if (!el || !window.caches || saving) return;
      try {
        const cache = await caches.open(CACHE);
        let have = 0;
        for (const p of paths) {
          const g = allGames.find(x => x.path === p);
          if (g && await cache.match(key(g.href))) have++;
        }
        el.textContent = paths.length ? `${have} of ${paths.length} ticked games are saved on this device.` : 'Tick some games first.';
      } catch (_) { /* Storage may be unavailable. */ }
    }
    async function store(cache, url, init) {
      for (let attempt = 0; attempt < 4; attempt++) {
        const res = await fetch(url, Object.assign({ cache: 'no-cache' }, init || {}));
        if (res.status === 429) { await sleep((Number(res.headers.get('Retry-After')) || 30) * 1000 + 500); continue; }
        if (!res.ok) throw new Error(res.status);
        if (/\bno-store\b/i.test(res.headers.get('Cache-Control') || '')) return res;
        await cache.put(key(res.url || url), res.clone());
        return res;
      }
      throw new Error('busy');
    }
    let saving = false;
    async function saveOffline(paths) {
      if (saving) return;
      const el = dlg.querySelector('#offline-status'), bar = dlg.querySelector('#offline-progress'), btn = dlg.querySelector('#offline-save');
      if (!window.caches) { el.textContent = 'This browser cannot save games for offline play.'; return; }
      if (!paths.length) { el.textContent = 'Tick some games first.'; return; }
      saving = true; btn.disabled = true; bar.hidden = false; bar.max = paths.length; bar.value = 0;
      // Ask the browser to keep these files instead of clearing them when space runs low.
      let kept = false; try { kept = await navigator.storage?.persist?.(); } catch (_) { /* optional */ }
      const cache = await caches.open(CACHE);
      for (const core of ['./', 'arcade.css', 'arcade.js', 'site.webmanifest', 'favicon.svg', 'icon-192.png', 'icon-512.png']) {
        try { await store(cache, core); } catch (_) { /* Best effort. */ }
      }
      let failed = 0, last = 0;
      for (let i = 0; i < paths.length; i++) {
        const g = allGames.find(x => x.path === paths[i]); if (!g) continue;
        el.textContent = `Saving ${g.title} (${i + 1} of ${paths.length})…`;
        // The server slows anyone opening more than 24 games a minute, so save about 20 a minute.
        await sleep(Math.max(0, last + 3000 - Date.now())); last = Date.now();
        try {
          await store(cache, g.href, { headers: { Accept: 'text/html' } });
          if (g.img) await store(cache, g.img).catch(() => {});
          const dir = new URL('./', new URL(g.href, location.href)).href;
          let list = { files: [], external: [] };
          try { const r = await fetch(dir + 'offline-files.json', { cache: 'no-cache' }); if (r.ok) list = await r.json(); } catch (_) { /* Single-file game. */ }
          for (const f of list.files || []) await store(cache, new URL(f, dir).href);
          for (const url of list.external || []) {
            const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
            if (!res.ok) continue;
            await cache.put(url, res.clone());
            // Font stylesheets name their font files; save those too.
            if (/fonts\.googleapis\.com/.test(url)) {
              for (const m of (await res.text()).matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)) {
                const font = await fetch(m[1], { mode: 'cors', credentials: 'omit' }).catch(() => null);
                if (font && font.ok) await cache.put(m[1], font);
              }
            }
          }
        } catch (_) { failed++; }
        bar.value = i + 1;
      }
      saving = false; btn.disabled = false; bar.hidden = true;
      el.textContent = (failed ? `Saved ${paths.length - failed} of ${paths.length} games. Connect and try again for the rest.` : `All ${paths.length} games are saved on this device.`)
        + (kept ? '' : ' This browser may still clear them if space runs low; installing the site as an app helps.');
    }

    open.addEventListener('click', () => (readKids().on ? askPin() : settings()));
  })();

  // ---------- offline status ----------
  (function offline() {
    const footLinks = document.querySelector('.foot-links');
    if (footLinks) {
      const info = document.createElement('a');
      info.href = 'about.html#offline'; info.textContent = 'Offline play';
      footLinks.append(document.createTextNode(' · '), info);
    }
    const banner = document.createElement('div'); banner.id = 'offline-banner';
    banner.setAttribute('role', 'status');
    banner.textContent = 'You’re offline. Try a game you’ve opened on this device before.';
    document.body.prepend(banner);
    const key = href => {
      const u = new URL(href, location.href); let p = u.pathname;
      if (p.endsWith('/index.html')) p = p.slice(0, -10);
      else if (p.endsWith('.html')) p = p.slice(0, -5);
      return u.origin + p;
    };
    async function markSaved() {
      const off = !navigator.onLine; document.body.classList.toggle('is-offline', off);
      const all = document.querySelectorAll('.game-card');
      if (!off) { all.forEach(c => c.classList.remove('needs-net')); return; }
      try {
        if (!window.caches) return;
        const cache = await caches.open('arcade-shelf-files');
        for (const c of all) {
          const a = c.querySelector('a.play-link'); if (!a) continue;
          const local = new URL(a.href, location.href).origin === location.origin;
          c.classList.toggle('needs-net', !local || !(await cache.match(key(a.href))));
        }
      } catch (_) { /* Storage access is optional. */ }
    }
    addEventListener('online', markSaved); addEventListener('offline', markSaved); markSaved();
  })();
})();
