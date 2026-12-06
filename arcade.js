(() => {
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

  // On phones, the unfiltered library is a set of sideways-scrolling shelves, one per category.
  const shelves = document.createElement('div'); shelves.className = 'shelves'; shelves.id = 'shelves';
  grid.before(shelves);
  for (const b of filters) {
    const slug = b.dataset.filter; if (slug === 'all') continue;
    const mine = cards.filter(c => c.dataset.category === slug); if (!mine.length) continue;
    const sec = document.createElement('section'); sec.className = 'shelf';
    sec.innerHTML = `<div class="shelf-head"><h3>${labels[slug]} <span>${mine.length}</span></h3><button type="button" class="see-all" data-filter="${slug}">See all ↗</button></div><div class="shelf-row"></div>`;
    const row = sec.querySelector('.shelf-row'); mine.forEach(c => row.append(c.cloneNode(true)));
    sec.querySelector('.see-all').addEventListener('click', () => { category = slug; update(); document.querySelector('.tools').scrollIntoView({ block: 'start' }); });
    shelves.append(sec);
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
  search.addEventListener('input', update);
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

  // ---------- offline play: sw.js saves the whole shelf once the site is installed, or when the player asks ----------
  (function offline() {
    if (!('serviceWorker' in navigator) || !window.caches) return;
    const footLinks = document.querySelector('.foot-links');
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'offline-link'; btn.textContent = 'Play offline';
    if (footLinks) { footLinks.append(document.createTextNode(' · ')); footLinks.append(btn); }
    const pill = document.createElement('div'); pill.id = 'offline-pill'; pill.setAttribute('role', 'status');
    pill.innerHTML = '<span></span><div class="bar"><i></i></div>'; document.body.append(pill);
    const banner = document.createElement('div'); banner.id = 'offline-banner';
    banner.textContent = 'You are offline. Games saved on this device still play; the rest need the internet.';
    document.body.prepend(banner);
    const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
    let hideTimer = 0, asked = false;
    const say = (text, pct, done) => {
      pill.querySelector('span').textContent = text; pill.querySelector('.bar i').style.width = (pct || 0) + '%';
      pill.classList.toggle('done', !!done); pill.classList.add('show'); clearTimeout(hideTimer);
      if (done) hideTimer = setTimeout(() => pill.classList.remove('show'), 5000);
    };
    const post = msg => navigator.serviceWorker.ready.then(r => r.active && r.active.postMessage(msg));
    function pack(quiet) {
      asked = quiet !== true; post({ type: 'arcade-offline-pack' });
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
      if (asked) say('Getting ready to save the games…', 0);
    }
    btn.addEventListener('click', () => { if (!btn.disabled) pack(); });
    navigator.serviceWorker.addEventListener('message', e => {
      const m = e.data; if (!m || m.type !== 'arcade-offline') return;
      if (m.ready) {
        btn.textContent = '✓ Saved for offline'; btn.disabled = true; btn.title = 'Every game is saved on this device';
        if (asked || m.finished) say(`✓ All ${cards.length} games are saved. They play without internet.`, 100, true);
        asked = false;
      } else if (m.running) {
        const pct = m.totalBytes ? Math.round(m.bytes / m.totalBytes * 100) : 0;
        btn.textContent = `Saving for offline… ${pct}%`; btn.disabled = true;
        say(`Saving games for offline play… ${pct}% (${(m.bytes / 1e6).toFixed(0)} of ${(m.totalBytes / 1e6).toFixed(0)} MB)`, pct);
      } else if (m.pack && m.finished && m.failed) {
        btn.textContent = 'Play offline (finish saving)'; btn.disabled = false;
        say(`Saved most games; ${m.failed} file${m.failed === 1 ? '' : 's'} will be tried again next time.`, 100, true);
      } else if (m.pack && !m.running && navigator.onLine) {
        post({ type: 'arcade-offline-pack' });   // an earlier download was interrupted: carry on where it stopped
      }
    });
    navigator.serviceWorker.ready.then(() => {
      if (installed) pack(true); else post({ type: 'arcade-offline-status' });
    });
    addEventListener('appinstalled', () => pack());
    // offline: say so, and grey out the games that are not saved on this device yet
    const key = href => { const u = new URL(href, location.href); let p = u.pathname; if (p.endsWith('/index.html')) p = p.slice(0, -10); else if (p.endsWith('.html')) p = p.slice(0, -5); return u.origin + p; };
    async function markSaved() {
      const off = !navigator.onLine; document.body.classList.toggle('is-offline', off);
      const all = document.querySelectorAll('.game-card');
      if (!off) { all.forEach(c => c.classList.remove('needs-net')); return; }
      const cache = await caches.open('arcade-shelf-files');
      for (const c of all) {
        const a = c.querySelector('a.play-link'); if (!a) continue;
        const local = new URL(a.href, location.href).origin === location.origin;
        c.classList.toggle('needs-net', !local || !(await cache.match(key(a.href))));
      }
    }
    addEventListener('online', markSaved); addEventListener('offline', markSaved); markSaved();
  })();
})();
