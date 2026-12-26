/* The Arcade Shelf browser: what parents can set, and what follows from it. The same on every platform.
 *
 * First the rules, which have no screen: what is allowed, for how long, which websites. Then the PIN and the parents area,
 * which is always behind it. The settings live in lib.kid. The app keeps them and reads a few itself, because only it can
 * stop a page from opening ("Parental controls" in browser/README.md).
 */
window.shelfParents = kit => {
  'use strict';
  const { lib, make, button, line, count, send, save, show, sheet, toast, place, sha } = kit, kid = lib.kid;
  const DAY = [0, -1, 15, 30, 45, 60, 75, 90, 105, 120, 150, 180, 210, 240, 300, 360], daily = min => min < 0 ? 'not at all' : min ? span(min) : 'no limit';      // minutes, 0: no limit, -1: nothing

  // ---------- the clock ----------
  // The app may know the right time even if somebody has set the clock of the tablet.
  let ahead = 0;
  const now = () => Date.now() + ahead;
  const two = n => String(n).padStart(2, '0'), key = t => { const d = new Date(t); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
  const span = min => min < 60 ? min + ' min' : Math.floor(min / 60) + ' h' + (min % 60 ? ' ' + min % 60 + ' min' : '');
  const clock = t => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }), clockAt = min => clock(new Date(2000, 0, 3, 0, min));

  // ---------- the rules ----------
  const limit = t => kid.time[new Date(t).getDay() % 6 ? 'week' : 'end'];
  const used = day => Object.entries(kid.log[day] || {}).reduce((s, [id, n]) => s + (kid.free.includes(id) ? 0 : n), 0);
  const total = day => Object.values(kid.log[day] || {}).reduce((s, n) => s + n, 0);
  /** Bedtime as two moments: the one that is now, or the next one. */
  function night(t) {
    const { bed, from, to, late } = kid.time, d = new Date(t); if (!bed) return null;
    for (const day of [-1, 0, 1]) {
      const at = min => +new Date(d.getFullYear(), d.getMonth(), d.getDate() + day, 0, min), a = at(from + (new Date(at(0)).getDay() > 4 ? late : 0)), b = at(to > from ? to : to + 1440);
      if (a < b && t < b) return { from: a, to: b };
    }
    return null;
  }
  const limitLeft = t => limit(t) ? (Math.max(0, limit(t)) + (kid.more.day === key(t) ? kid.more.min : 0)) * 60 - used(key(t)) : Infinity;
  const bedLeft = t => { const n = night(t); return n ? (Math.max(n.from, kid.more.until) - t) / 1000 : Infinity; };
  /** Seconds until something stops the kids. */
  const left = (t = now()) => Math.min(limitLeft(t), bedLeft(t));
  /** What stops them now: '' nothing, 'shut' a parent, 'bed' or 'limit'. */
  const why = (t = now()) => !kid.on ? '' : kid.shut ? 'shut' : bedLeft(t) <= 0 ? 'bed' : limitLeft(t) <= 0 ? 'limit' : '';
  /** Is it on the list of the parents, and may it be played right now? */
  const listed = g => !kid.on || !!g.site || kid.allow.includes(g.id);
  const free = id => kid.free.includes(id), may = g => { const w = why(); return listed(g) && (!w || w !== 'shut' && free(g.id)); };

  // ---------- websites ----------
  const hostOf = url => { try { return new URL(url).hostname.replace(/^www\./, '').replace(/\.$/, ''); } catch (_) { return ''; } };
  const always = () => [...kid.sites.map(s => s.h), ...lib.web.filter(w => kid.allow.includes(w.id)).map(w => hostOf(w.url))].filter(Boolean);
  const inside = host => always().some(h => host === h || host.endsWith('.' + h));
  /** Every host whose pages may open in kid mode, with those that a parent has allowed only for today. The app checks them. */
  const hosts = () => [...new Set([...always(), ...(kid.today.day === key(now()) ? kid.today.hosts : [])])];
  const sites = () => kid.on && kit.shell().guard ? kid.sites.filter(s => !s.part).map(s => ({ id: 'site:' + s.h, n: s.n, t: s.h, c: 'site', s: s.h, url: s.url, own: false, site: true, pic: s.pic })) : [];
  /** "part": only what other pages show of it, so it gets no card. */
  function addSite(url, name, part) {
    const h = hostOf(url); if (!h) return; const s = kid.sites.find(x => x.h === h);
    if (!s) kid.sites.push({ h, n: name || h, url, ...(part ? { part: true } : {}) }); else if (!part) delete s.part;
    kid.asked = kid.asked.filter(a => !inside(hostOf(a.url))); save();
  }

  // ---------- counting ----------
  let kept = 0, said = 0, shown = '', parent = false;
  /** The app reports the time every few seconds while it is in front: {ms, id: the game in front, now, end}. */
  function tick(m) {
    if (m.now && Math.abs(m.now - now()) > 2000) ahead = m.now - Date.now();
    if (!kid.on) return;
    const t = now(), day = key(t), mine = free(m.id), counts = m.id || kit.shell().kind === 'android';        // on a computer the window of the shelf may stand open all day
    if (m.ms > 0 && counts && !parent && (mine ? !kid.shut : !why(t))) { const d = kid.log[day] ||= {}, id = m.id || 'shelf'; d[id] = Math.round(((d[id] || 0) + Math.min(m.ms, 60000) / 1000) * 10) / 10; }
    if (kid.today.hosts.length && kid.today.day !== day) { kid.today = { day, hosts: [] }; save(); }                  // the app must know that it is over
    const w = why(t), s = left(t);
    if (w && m.id && (w === 'shut' || !mine)) send({ cmd: 'front' });           // the time is up while a game runs
    else if (m.id && !mine) for (const min of [1, 5]) if (s <= min * 60) { if (said !== min && said !== 1) { said = min; send({ cmd: 'tip', text: count(Math.ceil(s / 60), 'minute') + ' left' }); } break; }
    if (s > 330) said = 0;
    if (m.end || w !== shown || t - kept > 60000) { kept = t; for (const d of Object.keys(kid.log).sort().slice(0, -15)) delete kid.log[d]; save(); }
    if (w !== shown) kit.draw(); else kit.left();
  }
  /** "25 min" for the kids, once there is an end in sight. */
  const pill = () => { const s = left(); return kid.on && !why() && s < 4 * 3600 ? span(Math.max(1, Math.ceil(s / 60))) : ''; };

  /** More time, in minutes. 0 means: no limit today, or until the morning. For that long nothing stops them, whatever the reason was. */
  function give(min) {
    const t = now(), n = night(t); kid.shut = false;
    if (limit(t)) kid.more = { ...kid.more, day: key(t), min: min ? Math.ceil((Math.max(0, limitLeft(t)) + used(key(t))) / 60 + min - Math.max(0, limit(t))) : 1440 };
    if (min) kid.more.until = Math.max(kid.more.until, t + min * 60000); else if (n && t >= n.from) kid.more.until = n.to;
    said = 0; save(); sheet.close(); kit.draw();
  }

  // ---------- the PIN ----------
  const digits = n => [...crypto.getRandomValues(new Uint32Array(n))].map(x => x % 10).join('');
  const seal = code => { const salt = [...crypto.getRandomValues(new Uint8Array(8))].map(x => x.toString(16).padStart(2, '0')).join(''); return { salt, hash: sha(salt + ':' + code), n: code.length }; };
  const fits = (lock, code) => !!lock && sha(lock.salt + ':' + code) === lock.hash;
  let up = null, waiting = null, typing = null, trying = null, tasting = false, timer = 0;
  /** Another page comes, or none. What the app was told only for this one is over. */
  function over() {
    up = waiting = typing = null; clearInterval(timer);
    if (trying) { trying = null; send({ cmd: 'try', on: false }); } if (tasting) { tasting = false; send({ cmd: 'level' }); }
  }
  sheet.addEventListener('close', () => { over(); redraw = null; parent = false; });
  function page(title, back, ...parts) {
    over(); up = back; const b = back && button('back', '‹', back); if (b) b.setAttribute('aria-label', 'Back');
    show(make('div', 'in', make('h2', 'top', b, title), ...parts));
  }
  /** Keys of its own: the keyboard of a tablet can be switched off too. "check" gets the digits after every key and answers with an error, true, or nothing yet. */
  function pad(title, text, back, length, check, ...more) {
    let code = '', keyed = false; const dots = make('div', 'dots'), bad = make('p', 'bad'), keys = make('div', 'pad');
    const paint = () => { dots.replaceChildren(...Array.from({ length: Math.max(length || 4, code.length) }, (_, i) => make('i', i < code.length ? 'on' : ''))); dots.setAttribute('aria-label', count(code.length, 'digit')); };
    const press = k => { if (k === '⌫') code = code.slice(0, -1); else if (k !== 'OK') { if (code.length >= 12) return; code += k; } bad.textContent = ''; const r = check(code, k === 'OK'); if (r === true) return; if (r) { code = ''; bad.textContent = r; } paint(); };
    for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', 'OK']) { const b = button(k === 'OK' ? 'ok' : '', k, () => press(k)); if (k === '⌫') b.setAttribute('aria-label', 'Delete'); if (k === '1') b.dataset.first = ''; keys.append(b); }
    page(title, back, make('p', 'mid', text), dots, bad, keys, ...more); paint();
    typing = e => {
      if (/^\d$/.test(e.key) || e.key === 'Backspace') { keyed = true; press(e.key === 'Backspace' ? '⌫' : e.key); } else if (e.key === 'Enter' && keyed) press('OK'); else { if (/^Arrow/.test(e.key)) keyed = false; return; }
      e.preventDefault(); e.stopPropagation();
    };
    return bad;
  }
  addEventListener('keydown', e => { if (typing && sheet.open) typing(e); }, true);
  function newPin(then, back) {
    pad('Choose a PIN', '4 to 8 digits, then OK. Pick one that your kids do not know.', back, 0, (first, ok) => {
      if (!ok) return; if (first.length < 4 || first.length > 8) return 'Choose 4 to 8 digits.';
      pad('The same PIN again', 'So that no typing mistake locks you out.', () => newPin(then, back), first.length, (second, ok2) => {
        if (!ok2 && second.length < first.length) return; if (second !== first) return 'That was not the same PIN.';
        kid.pin = seal(first); kid.tries = kid.wait = 0; save(); then(); return true;
      }); return true;
    });
  }
  /** A code of 12 digits for the day when nobody remembers the PIN. It is shown once. */
  function newCode(then) {
    const code = digits(12); kid.rescue = seal(code); save();
    page('Your recovery code', null, make('p', '', 'If you forget the PIN, this code opens the parents area. Write it down, or take a picture with your phone. It is shown only now.'), make('div', 'code', code.replace(/(\d{4})(?=\d)/g, '$1 ')), make('div', 'row', button('go', 'I wrote it down', then)));
  }
  function askPin(then, text = 'For parents.') {
    parent = false; if (kid.wait > now() + 900000) kid.wait = now() + 900000;       // somebody has set the clock back
    const minutes = () => Math.ceil((kid.wait - now()) / 60000), closed = () => minutes() > 0 ? `Too many wrong tries. Wait ${count(minutes(), 'minute')}${kid.rescue ? ', or use the recovery code' : ''}.` : '';
    const bad = pad('Enter the PIN', text, null, kid.pin.n || 0, (code, ok) => {
      if (code.length < 4 || !ok && code.length !== kid.pin.n) return ok ? 'The PIN has at least 4 digits.' : '';
      if (closed()) return closed();
      if (fits(kid.pin, code)) { kid.pin.n = code.length; kid.tries = kid.wait = 0; save(); then(); return true; }
      kid.wait = now() + [0, 0, 0, 0, 0, 1, 2, 5, 10, 15][Math.min(9, ++kid.tries)] * 60000; save(); return closed() || 'That PIN is not right.';
    }, make('div', 'under', ...ways().map(w => button('soft', w === 'parents' ? `Use the ${tablet()}’s parental controls` : `Use the ${tablet()}’s screen lock`, () => { waiting = then; send({ cmd: 'unlock', how: w }); })), kid.rescue ? button('all', 'Forgot the PIN?', () => pad('Recovery code', 'Type the 12 digits you wrote down.', () => askPin(then, text), 12, (code, ok) => {
      if (code.length < 12) return ok ? 'It has 12 digits.' : ''; if (!fits(kid.rescue, code)) return 'That code is not right.'; newPin(() => newCode(then)); return true;
    })) : null));
    if (closed()) bad.textContent = closed();
    timer = setInterval(() => { if (/^Too many/.test(bad.textContent)) bad.textContent = closed(); }, 5000);
  }

  // ---------- holding the tablet, and its own ways to know a parent ----------
  let hold = null;                                // the last word of the app about it, or null where there is no such thing
  const android = () => kit.shell().kind === 'android', strong = () => android() && kit.shell().guard > 1;        // strong: this app has a way out of its own, and can hold the volume
  const ways = () => (hold && hold.ways || []).filter(w => kid.ways.includes(w));
  function held(m) {
    const same = JSON.stringify(m) === JSON.stringify(hold); hold = m; if (kid.on && buttonsOff()) save();              // locked by an older version, which left the volume alone
    if (same || !redraw || !sheet.open) return;
    const said = sheet.querySelector('.bad')?.textContent; redraw(); const b = sheet.querySelector('.bad'); if (b && said) b.textContent = said;       // an answer of a moment ago stays
  }
  /** The way out works on this device: a parent has just used it. */
  function tried() { const then = trying; trying = null; hold = { ...hold, tried: 1 }; if (then) { toast('That works.'); then(); } }
  /** A parent has unlocked the device without this page: on the number pad of the app itself, or from a computer ("all"), and then the PIN is gone too. */
  function released(m) { Object.assign(kid, { on: false, shut: false }, m.all ? { pin: null, rescue: null, tries: 0, wait: 0, ways: [], stay: false } : {}); save(); sheet.close(); kit.fresh(); }
  /** The app has asked for the PIN itself. */
  function area() { kid.tries = kid.wait = 0; save(); hub(); }
  function unlocked(m) {
    const then = waiting; waiting = null;
    if (m.ok && then) { kid.tries = kid.wait = 0; save(); then(); } else if (!m.ok && then && sheet.open) { const b = sheet.querySelector('.bad'); if (b) b.textContent = redraw === pinPage ? 'That did not work. Is it set up on this device?' : 'That did not work. Use the PIN.'; }
  }

  // ---------- small parts of the screens ----------
  const text = (...t) => make('p', '', ...t), flip = (title, more, on, change) => { const i = make('input', 'switch'); i.type = 'checkbox'; i.checked = on; i.addEventListener('change', () => change(i.checked, i)); return make('label', 'set', make('span', '', title, more ? make('small', '', more) : null), i); };
  const step = (title, more, value, move) => { const v = make('b', '', value()), b = (sign, d, what) => { const x = button('round', sign, () => { move(d); v.textContent = value(); save(); }); x.setAttribute('aria-label', `${title}: ${what}`); return x; }; const row = make('div', 'set', make('span', '', title, more ? make('small', '', more) : null), make('div', 'step', b('−', -1, 'less'), v, b('+', 1, 'more'))); return row; };
  const next = (list, value, d) => list[Math.max(0, Math.min(list.length - 1, (list.indexOf(value) < 0 ? 0 : list.indexOf(value)) + d))];
  const tablet = () => place().replace('this ', '');
  let redraw = null;

  // ---------- the parents area ----------
  function open(then = hub) { redraw = null; if (kid.pin) askPin(then); else setup(); }
  function setup() {
    page('Parental controls', null, text('Your kids see only the games and websites you allow, for as long as you allow. Everything else needs your PIN.'), make('div', 'row', button('go', 'Choose a PIN', () => newPin(() => newCode(() => { if (!kid.allow.length) kid.allow = kit.games().filter(g => g.c === 'kids').map(g => g.id); save(); hub(); }), setup))));
  }
  function today() {
    const t = now(), w = why(t), l = left(t), n = night(t); if (w === 'shut') return 'Paused by you.'; if (w === 'bed') return `Bedtime until ${clock(n.to)}.`; if (w) return 'The time for today is used up.';
    return `Today ${span(Math.round(used(key(t)) / 60))}` + (l < 86400 ? `, ${span(Math.max(1, Math.ceil(l / 60)))} left.` : '.');
  }
  const week = () => Array.from({ length: 7 }, (_, i) => { const d = new Date(now()); return key(+new Date(d.getFullYear(), d.getMonth(), d.getDate() - 6 + i, 12)); });
  function hub() {
    redraw = null; parent = true; const { time } = kid, guard = kit.shell().guard, minutes = Math.round(week().reduce((s, d) => s + total(d), 0) / 60);
    const limits = [time.week || time.end ? (time.week === time.end ? daily(time.week) + ' a day' : `${daily(time.week)} on school days, ${daily(time.end)} on weekends`) : '', time.bed ? 'bedtime ' + clockAt(time.from) : ''].filter(Boolean).join(', ');
    page('Parents', null,
      flip('Kid mode', 'Only what you allow, and leaving it needs the PIN', kid.on, on => { on ? turnOn() : turnOff(); }),
      android() ? lockFlip(hub) : null,
      kid.on && guard ? make('div', 'now', make('p', '', today()), make('div', 'row', why() || limits ? button('go', why() === 'shut' ? 'Go on' : 'More time', () => why() === 'shut' && !under() ? give0() : moreTime()) : null, why() === 'shut' ? null : button('soft', 'Pause now', () => { kid.shut = true; save(); sheet.close(); kit.draw(); }),
        hold && kid.stay ? button('soft', 'Leave for a moment', leave) : null)) : null,
      line('Games', `${count(kid.allow.length, 'game')} allowed`, '›', gamesPage),
      guard ? line('Websites', kid.sites.length ? `Only ${kid.sites.slice(0, 2).map(s => s.n).join(', ')}${kid.sites.length > 2 ? ` and ${kid.sites.length - 2} more` : ''}` : 'None allowed', '›', () => sitesPage()) : null,
      guard ? line('Time', limits ? limits[0].toUpperCase() + limits.slice(1) : 'No limits', '›', timePage) : null,
      strong() ? line('Volume and screen', soundText(), '›', soundPage) : null,
      guard ? line('Activity', minutes ? `${span(minutes)} in the last 7 days` : 'Nothing yet', '›', () => activityPage()) : null,
      android() ? line('Lock and ways out', firmText(), '›', lockPage) : null,
      line('PIN', kid.rescue ? 'PIN, recovery code and other ways to unlock' : 'There is no recovery code yet', '›', pinPage),
      !guard ? text(make('br'), 'Websites, time limits and activity need the newest version of this app.') : android() && !strong() ? text(make('br'), 'Volume, and a way out that also works when a game hangs, need the newest version of this app.') : null,
      kid.on ? null : make('div', 'row last', button('go', kid.stay && android() ? `🔒 Lock this ${tablet()} now` : 'Turn on kid mode', () => turnOn())));
  }
  // Is there still a limit under a lock that a parent has set?
  const under = () => { kid.shut = false; const w = why(); kid.shut = true; return w; }, give0 = () => { kid.shut = false; save(); sheet.close(); kit.draw(); };
  /** "back": where the first trial of the way out leads back to. */
  function turnOn(back = hub) {
    if (kid.stay && strong() && !(hold && hold.tried)) return tryOut(() => turnOn(back), back);
    Object.assign(kid, { on: true, shut: false, vol: volume() }); buttonsOff(); save(); sheet.close(); kit.fresh(); send({ cmd: 'stay', on: !!kid.stay }); kit.wantAll(kid.allow);
    toast(!kid.stay || !android() ? 'Kid mode is on.' : strong() && hold.tried < 2 ? 'Locked. To get out, hold a volume button for 3 seconds.' : 'Locked. To get out, tap “Parents” at the top.', 8000);
  }
  function turnOff() { Object.assign(kid, { on: false, shut: false }); save(); send({ cmd: 'stay', on: false }); sheet.close(); kit.fresh(); }
  /** One tap on the shelf. To lock needs no PIN, only to unlock does. So nothing here may lead into the parents area. */
  function lockNow() { if (kid.pin) turnOn(null); else open(); }
  /** What the button on the shelf says. */
  const lockWord = () => kid.stay && android() ? 'Lock' : 'Kid mode';
  function leave() { sheet.close(); send({ cmd: 'page', name: 'leave' }); }
  function moreTime() {
    redraw = null; const bed = why() === 'bed' || kid.shut && under() === 'bed';
    page('More time', hub, text(today()), make('div', 'many', ...[15, 30, 60].map(m => button('soft', span(m).replace('min', 'minutes').replace('1 h', '1 hour'), () => give(m))), button('soft', bed ? 'Until the morning' : 'No limit today', () => give(0))));
  }

  /** The list of games with ticks, for "allowed" and "always allowed". */
  function picks(all, chosen, change) {
    const box = make('div', 'picks'), names = kit.names();
    for (const c of ['kids', ...Object.keys(names).filter(x => x !== 'kids'), 'web', 'site']) {
      const some = all.filter(g => g.c === c); if (!some.length) continue; const h = make('h4', '', kit.kindName(c)); h.dataset.c = c; box.append(h);
      for (const g of some) { const i = make('input'); i.type = 'checkbox'; i.checked = chosen.includes(g.id); i.dataset.g = g.id; i.dataset.c = c; i.addEventListener('change', () => change(g.id, i.checked)); box.append(make('label', '', i, kit.face(g), make('span', '', g.n, g.mp ? make('small', '', 'Can be played online with others') : null))); }
    }
    return box;
  }
  const mark = (list, id, on) => { const at = list.indexOf(id); if (on && at < 0) list.push(id); else if (!on && at >= 0) list.splice(at, 1); };
  function gamesPage() {
    redraw = null; const all = kit.games().filter(g => !g.site).sort(kit.newest), total = make('b'), say = () => { total.textContent = count(kid.allow.length, 'game'); };
    const box = picks(all, kid.allow, (id, on) => { mark(kid.allow, id, on); say(); save(); }), set = test => { kid.allow = all.filter(test).map(g => g.id); box.querySelectorAll('input').forEach(i => { i.checked = kid.allow.includes(i.dataset.g); }); say(); save(); };
    page('Games', hub, make('div', 'row', button('soft', 'Kids games', () => set(g => g.c === 'kids')), button('soft', 'All', () => set(() => true)), button('soft', 'None', () => set(() => false))), make('h3', '', 'Allowed: ', total), box); say();
  }

  function timePage() {
    redraw = null; const { time } = kid, bed = make('div', 'more-lines'), max = v => { const x = daily(v); return x[0].toUpperCase() + x.slice(1); }, turn = (name, d) => { time[name] = (time[name] + d * 15 + 1440) % 1440; }; bed.hidden = !time.bed;
    const always = () => line('Always allowed', kid.free.length ? `${count(kid.free.length, 'thing')} that work even when the time is up` : 'What works even when the time is up, for example to learn', '›', freePage);
    bed.append(step('From', '', () => clockAt(time.from), d => turn('from', d)), step('Until', 'The next morning', () => clockAt(time.to), d => turn('to', d)), step('Friday and Saturday', '', () => time.late ? span(time.late) + ' later' : 'The same', d => { time.late = Math.max(0, Math.min(180, time.late + d * 30)); }));
    page('Time', hub, make('h3', '', 'A day'), step('School days', 'Monday to Friday', () => max(time.week), d => { time.week = next(DAY, time.week, d); }), step('Weekend', 'Saturday and Sunday', () => max(time.end), d => { time.end = next(DAY, time.end, d); }),
      make('h3', '', 'Bedtime'), flip('Bedtime', 'Nothing can be opened at night', time.bed, on => { time.bed = on; bed.hidden = !on; save(); }), bed, make('h3', '', 'Except'), always(), text(make('br'), 'Only time in this app counts, and only while kid mode is on.'));
  }
  function freePage() {
    redraw = null; const all = kit.games().filter(g => g.site || kid.allow.includes(g.id)).sort(kit.newest);
    page('Always allowed', timePage, text('These work even when the time is up or at bedtime, and their time does not count.'), all.length ? picks([...all, ...(kid.on ? [] : kid.sites.filter(s => !s.part).map(s => ({ id: 'site:' + s.h, n: s.n, c: 'site', url: s.url, pic: s.pic, site: true })))], kid.free, (id, on) => { mark(kid.free, id, on); save(); }) : text('Allow some games or websites first.'));
  }

  // Well-known sites, only as a start. They belong to others.
  const IDEAS = [['PBS KIDS', 'https://pbskids.org/'], ['Nat Geo Kids', 'https://kids.nationalgeographic.com/'], ['NASA Space Place', 'https://spaceplace.nasa.gov/'], ['Starfall', 'https://www.starfall.com/h/'], ['Scratch', 'https://scratch.mit.edu/'], ['Khan Academy', 'https://www.khanacademy.org/'], ['Storyline Online', 'https://storylineonline.net/'], ['Simple Wikipedia', 'https://simple.wikipedia.org/wiki/Main_Page']];
  const letterOf = s => kit.face({ n: s.n, url: s.url, c: 'site', pic: s.pic });
  function sitesPage(say = '') {
    redraw = null; const field = make('input'), bad = make('p', 'bad', say); field.placeholder = 'Address, like pbskids.org'; field.inputMode = 'url'; field.autocapitalize = 'off'; field.spellcheck = false; field.setAttribute('aria-label', 'Address');
    const add = button('go', 'Allow', () => { const u = kit.address(field.value); if (!u) { bad.textContent = 'That does not look like a web address.'; return; } if (inside(hostOf(u.href))) { bad.textContent = 'That site is already allowed.'; return; } addSite(u.href); sitesPage(); }); kit.enter(field, () => add.click());
    const row = (s, title, small, act) => make('div', 'site', letterOf(s), make('span', '', title, make('small', '', small)), act), x = s => { const b = button('round', '✕', () => { kid.sites = kid.sites.filter(o => o !== s); kid.free = kid.free.filter(id => id !== 'site:' + s.h); save(); sitesPage(); }); b.setAttribute('aria-label', 'Remove ' + s.n); return b; };
    const ideas = IDEAS.filter(([, url]) => !inside(hostOf(url))), blocked = kid.asked.filter(a => !inside(hostOf(a.url)));
    page('Websites', hub, text('Your kids can open these sites and nothing else. Links to any other site are blocked.'), make('div', 'field', field, add), bad,
      ...(kid.sites.length ? [make('h3', '', 'Allowed'), ...kid.sites.map(s => row(s, s.n, s.part ? 'Only as a part of other pages' : s.n === s.h ? 'All its pages' : s.h, x(s)))] : []),
      ...(blocked.length ? [make('h3', '', 'Blocked lately'), ...blocked.slice(0, 8).map(a => { const h = hostOf(a.url); return row({ n: h, url: a.url }, h, `${a.part ? 'A part of a page. ' : ''}${key(a.t) === key(now()) ? 'Today' : new Date(a.t).toLocaleDateString([], { weekday: 'long' })}, ${clock(a.t)}`, button('soft', 'Allow', () => { addSite(a.url, '', a.part); sitesPage(); })); })] : []),
      ...(ideas.length ? [make('h3', '', 'Well-known sites'), make('div', 'many', ...ideas.map(([n, url]) => button('soft', '+ ' + n, () => { addSite(url, n); sitesPage(); }))), text(make('br'), 'They belong to others. Look at a site yourself before you allow it.')] : []));
  }
  /** A page was blocked. "part": only a frame inside a page. "gone": there was no page to go back to, so say it here. */
  function blocked(m) {
    const h = hostOf(m.url); if (!h) return; kid.asked = [{ url: m.url.slice(0, 500), t: now(), ...(m.part ? { part: true } : {}) }, ...kid.asked.filter(a => hostOf(a.url) !== h)].slice(0, 12); save();
    if (m.gone) { redraw = null; page('Not on your list', null, text('This page is on ', make('b', '', h), '. A parent has to allow it first.'), make('div', 'row', button('go', 'OK', () => sheet.close()), button('soft', 'Ask a parent', () => ask(m)))); }
  }
  /** "Ask a parent" on a page that is not on the list. */
  function ask(m) {
    const h = hostOf(m.url), go = () => { sheet.close(); kit.draw(); kit.visit(kit.games().some(g => g.id === m.id) ? m.id : 'site:' + h, m.url); }; if (!h) return; redraw = null;
    askPin(() => page('Allow this site?', null, make('div', 'code', h), text('With all its pages.'), make('div', 'row', button('go', 'Allow', () => { addSite(m.url); go(); }), button('soft', 'Only today', () => { const day = key(now()); kid.today = { day, hosts: [...(kid.today.day === day ? kid.today.hosts : []), h] }; save(); go(); }), button('soft', 'No', () => sheet.close()))), 'To open ' + h);
  }
  /** What a site says about itself: its name and its icon, for the card. */
  function about(m) {
    const s = kid.sites.find(x => 'site:' + x.h === m.id); if (!s) return; const was = s.n + s.pic, name = String(m.title || '').split(/\s[|–—·:-]\s/)[0].trim().slice(0, 40);
    if (s.n === s.h && name) s.n = name; if (/^data:image\/(png|webp|jpeg);base64,[\w+/=]{60,16000}$/.test(m.pic || '')) s.pic = m.pic; if (s.n + s.pic !== was) { save(); kit.draw(); }
  }

  /** The last seven days. One bar for each, a tap shows the day. */
  function activityPage(day = key(now())) {
    redraw = null; const days = week(), sums = days.map(total), top = Math.max(1800, ...sums), name = d => d === key(now()) ? 'Today' : new Date(d + 'T12:00').toLocaleDateString([], { weekday: 'long' });
    const time = s => s < 60 ? 'under 1 min' : span(Math.round(s / 60)), chart = make('div', 'chart'), hours = top > 5400 ? Math.ceil(top / 3600) * 60 : Math.ceil(top / 1800) * 30;
    chart.append(make('i', 'rule', make('small', '', span(hours))), ...days.map((d, i) => { const b = button('', '', () => activityPage(d)), bar = make('i', 'bar-day'); bar.style.height = sums[i] ? Math.max(3, 100 * sums[i] / (hours * 60)) + '%' : '0'; b.append(make('span', '', bar), make('small', '', new Date(d + 'T12:00').toLocaleDateString([], { weekday: 'short' }))); b.setAttribute('aria-label', `${name(d)}: ${sums[i] ? time(sums[i]) : 'nothing'}`); b.title = `${name(d)}: ${sums[i] ? time(sums[i]) : 'nothing'}`; b.setAttribute('aria-pressed', d === day); return b; }));
    const all = kit.games(), what = Object.entries(kid.log[day] || {}).sort((a, b) => b[1] - a[1]), sum = sums.reduce((s, n) => s + n, 0);
    page('Activity', hub, make('div', 'figure', total(day) ? time(total(day)) : 'Nothing', make('small', '', name(day))), chart,
      ...what.map(([id, s]) => { const site = kid.sites.find(x => 'site:' + x.h === id), g = all.find(x => x.id === id) || site && { n: site.n, url: site.url, c: 'site', pic: site.pic }; return make('div', 'site', g ? kit.face(g) : kit.face({ n: id === 'shelf' ? 'Shelf' : '?', url: id, c: 'web' }), make('span', '', id === 'shelf' ? 'Choosing on the shelf' : g ? g.n : 'Something you removed', free(id) ? make('small', '', 'Always allowed, does not count') : null), make('b', '', time(s))); }),
      text(make('br'), sum ? `${time(sum)} in the last 7 days. ` : '', `Counted only in kid mode. It stays on this ${tablet()} and is sent nowhere.`));
  }

  // ---------- the lock, the volume, and the ways out ----------
  const code = text => make('div', 'code small', text), item = (title, ...more) => make('li', '', make('b', '', title), ' ', ...more);
  const volume = () => hold && hold.vol >= 0 ? hold.vol : null;
  /** The lock takes the volume buttons too, until a parent decides about them. The volume stays as it is at that moment. */
  function buttonsOff() { const now = kid.stay && strong() && kid.keys === null; if (now) Object.assign(kid, { keys: false, vol: volume() }); return now; }
  const lockFlip = here => flip(`Lock this ${tablet()}`, `While kid mode is on: no home screen, no other apps${strong() && kid.keys !== true ? ', no volume buttons' : ''}`, kid.stay, (on, i) => {
    const set = () => { kid.stay = on; if (kid.on) buttonsOff(); save(); if (kid.on) send({ cmd: 'stay', on }); here(); };
    if (on && strong() && !(hold && hold.tried)) { i.checked = false; tryOut(set, here); } else set();
  });
  /** Nobody gets locked in: before the first lock, a parent has to get out once with the number pad of the app itself. It counts for this device only. */
  function tryOut(then, back) {
    redraw = null; const none = () => {
      trying = null; hold = { ...hold, tried: 2 }; send({ cmd: 'try', on: false, none: true });
      page('Then use “Parents”', back, text(`“Parents” at the top of the shelf and your PIN lead out. In a game, go back to the shelf first. If a page hangs, press Back: the question that comes has “For parents” too.`), make('div', 'row', button('go', 'OK', then)));
    };
    page('Try the way out first', back, text(`Once this ${tablet()} is locked, nobody can leave this app. This is how you still can. Try it now:`),
      make('ol', 'steps', item('Hold a volume button for 3 seconds.', 'A number pad opens.'), item('Enter your PIN, then OK.')),
      text('It works everywhere in here, also while a game hangs.'), make('div', 'row', button('soft', `This ${tablet()} has no volume buttons`, none)));
    trying = then; send({ cmd: 'try', on: true });
  }
  const steps = () => [!strong() || hold.tried === 1, hold.home, hold.secure].filter(x => !x).length;
  const firmText = () => !hold ? 'How your kids stay in this app' : hold.owner ? 'Full lock. How you always get out' : !kid.stay ? 'How you always get out' : steps() ? `${count(steps(), 'step')} left to make it firm` : 'Firm. How you always get out';

  function lockPage() {
    redraw = lockPage; const h = hold || {}, title = 'Lock and ways out', y = sheet.scrollTop, again = sheet.open && sheet.querySelector('h2')?.textContent.includes(title), it = 'this ' + tablet();
    page(title, hub, lockFlip(lockPage), text(h.owner ? 'The full lock is ready: only your PIN or the recovery code ends it.' : 'Android asks each time whether to pin the app: tap “Got it”.'),
      line('Ways out', 'Whatever your kids do, you can always get out', '›', waysPage),
      hold && !h.owner ? make('div', 'more-lines', make('h3', '', 'Make it firm'),
        strong() ? line('The way out', h.tried === 1 ? `Tried on ${it}: hold a volume button, then the PIN` : 'Hold a volume button for 3 seconds, then the PIN', h.tried === 1 ? '✓' : 'Try it', () => tryOut(lockPage, lockPage)) : null,
        flip('Home button leads here', 'Then the lock also holds after a restart. Android asks which home app to use: choose Arcade Shelf', !!h.home, (on, i) => { i.checked = !!h.home; send({ cmd: 'home', on }); }),
        h.secure ? line('Screen lock', `It is set. Your kids do not need it: while ${it} is locked in this app, it wakes up without it`, '✓', () => send({ cmd: 'page', name: 'security' }))
          : make('div', 'now', make('p', '', make('b', '', 'No screen lock yet. '), `Anyone can end the pinning with a gesture. Set a screen lock on ${it} that only you know: then the gesture ends at the lock screen.`), make('div', 'row', button('soft', 'Set a screen lock', () => send({ cmd: 'page', name: 'security' }))))) : null,
      hold ? make('div', 'more-lines', make('h3', '', 'More'), h.owner ? null : line('With Google Family Link', 'What to set there', '›', familyPage), line('Full lock', h.owner ? `This app holds all of ${it}` : 'Without any gesture out. Needs a computer once', '›', fullPage)) : null);
    if (again) sheet.scrollTop = y;
  }
  function waysPage() {
    redraw = waysPage; const h = hold || {}, it = 'this ' + tablet(), others = ways();
    page('Ways out', lockPage, text('With a code that only you know:'), make('ul', 'steps',
      strong() && h.tried !== 2 ? item('Hold a volume button for 3 seconds,', 'then the PIN. It works everywhere in this app, also while a game hangs.') : null,
      item('Tap “Parents”', 'at the top of the shelf, then the PIN.'),
      kid.rescue ? item('The recovery code', 'works instead of the PIN, even after too many wrong tries.') : item('No recovery code yet.', 'Make one under “PIN”, for the day when nobody remembers the PIN.'),
      others.length ? item(others.includes('device') ? 'The screen lock' : 'Android’s parental controls', `of ${it} can open it too, as you have allowed under “PIN”.`) : null),
    make('h3', '', 'If all codes are lost'), make('ul', 'steps',
      h.owner ? null : h.home ? item('Safe mode:', 'hold the power button (on some tablets together with “volume up”), then hold “Power off” on the screen until Android asks. In safe mode no installed app runs, so you can remove this one in the settings. Then restart again, and look whether airplane mode is still on.')
        : item(`Restart ${it}`, `with its power button. The lock is gone after that, because “Home button leads here” is off.${h.secure ? ' Only the screen lock is still there.' : ''} Then you can remove this app in the settings.`),
      strong() ? item('A computer:', `with USB debugging switched on in the developer options of ${it}, this command ends the lock and kid mode and forgets the PIN.`, code('adb shell am broadcast -n com.thearcadeshelf.app/.Free')) : null,
      item('A factory reset', `is never blocked by this app. It erases ${it}.`)),
    h.owner ? null : text(`Google Family Link may not allow ${h.home ? 'safe mode and ' : ''}USB debugging. But it has two spare keys of its own: see “With Google Family Link”.`),
    make('h3', '', 'If nothing moves at all'), text(strong() ? 'Wait half a minute. Then the app starts again by itself, still locked, and your ways out work again. If not, restart ' : 'Restart ', `${it} with its power button: no app can prevent that. If the app ever fails to start four times in a row, it lets go of ${it}.`));
  }
  function familyPage() {
    redraw = null; const it = 'this ' + tablet();
    page('With Google Family Link', lockPage, text(`Open Family Link on your own phone and block the other apps on ${it}. Then there is nowhere else to go, and you can lock, unlock and limit Arcade Shelf from afar, like any app.`),
      text('If you lock in here too, set the time limits in this app. Android never pauses its home screen, and it shows no lock screen while an app is pinned, so a limit or a lock from Family Link may not arrive.'),
      text('If Family Link allows only approved websites, add “thearcadeshelf” there, without “.com”, and the websites of your kids. It watches over the pages in this app too.'),
      make('h3', '', 'Spare keys on your own phone'), make('ul', 'steps',
        item('Block Arcade Shelf in Family Link:', `Android then ends the lock and closes the app. It does not do that while “Home button leads here” is on.`),
        item(`Give ${it} a new screen lock from afar:`, `your child → Controls → Signed-in devices → ${it} → Lock screen settings. It opens this area if you have allowed that before, under “PIN”.`)),
      text('Try the one you count on once, while you still have your codes.'));
  }
  function fullPage() {
    redraw = fullPage; const h = hold || {}, it = 'this ' + tablet();
    if (h.owner) return page('Full lock', lockPage, text(make('b', '', 'Full lock is ready. '), `It holds while kid mode is on, also after a restart. If Android says that ${it} belongs to your organization, it means this app.`),
      text('Leave USB debugging switched on: then a computer can still end the lock if both codes are lost.'),
      make('div', 'row last', button('soft', 'Remove the full lock', () => page('Remove the full lock?', fullPage, text(`This app can then no longer hold ${it} by itself. To bring the full lock back, you need a computer again.`), make('div', 'row', button('go', 'Remove', () => { send({ cmd: 'free' }); toast('Removed.'); hold = { ...hold, owner: false }; lockPage(); }), button('soft', 'Keep it', fullPage))))));
    page('Full lock', lockPage, text(`Android itself then keeps your kids in this app: no gesture, no other home screen and no safe mode lead out, only your PIN or the recovery code. It is for a ${tablet()} without a Google account and without Family Link, and it needs a computer once.`),
      make('ol', 'steps', ...[`Remove all accounts in the settings of the ${tablet()}.`, 'Switch on USB debugging in its developer options, and connect it to the computer.', 'Run this on the computer (“adb” is part of Google’s free “platform tools”):'].map(x => make('li', '', x))), code('adb shell dpm set-device-owner com.thearcadeshelf.app/.Guard'),
      text(strong() ? 'Leave USB debugging switched on: then a computer can still end the lock if you ever lose both codes.' : `Keep the PIN and the recovery code: without them, only a factory reset frees the ${tablet()}.`));
  }

  const percent = n => n + '%', round = (n, d) => Math.max(0, Math.min(100, Math.round((n + d * 10) / 10) * 10));
  const soundText = () => [hold && hold.vol < 0 ? '' : kid.keys === false ? 'Volume buttons off' : kid.stay && kid.keys === null ? 'Volume buttons off while it is locked' : kid.loud < 100 ? 'Not louder than ' + percent(kid.loud) : 'Kids can change the volume', kid.light ? 'brightness ' + percent(kid.light) : ''].filter(Boolean).join(', ') || 'Brightness';
  /** A parent hears and sees at once what it will be like. The page is left, and all is as before. */
  function taste(more) { tasting = true; send({ cmd: 'level', loud: -1, light: kid.light, ...more }); }
  let speaker = null;
  function tone() {
    try { speaker ||= new AudioContext(); speaker.resume(); } catch (_) { return; }
    const t = speaker.currentTime + .15; for (const [i, hz] of [523, 784].entries()) { const o = speaker.createOscillator(), g = speaker.createGain(); o.type = 'triangle'; o.frequency.value = hz; g.gain.setValueAtTime(0, t + i * .16); g.gain.linearRampToValueAtTime(.7, t + i * .16 + .02); g.gain.exponentialRampToValueAtTime(.001, t + i * .16 + .32); o.connect(g).connect(speaker.destination); o.start(t + i * .16); o.stop(t + i * .16 + .34); }
  }
  function soundPage() {
    redraw = null; const it = 'this ' + tablet(), fixed = !hold || !(hold.vol >= 0), off = kid.keys === false || kid.keys === null && kid.stay, bright = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 0];
    page('Volume and screen', hub, make('h3', '', 'Volume'), ...(fixed ? [text(`The volume of ${it} cannot be changed by an app.`)] : [
      flip('Volume buttons', 'Kids can change the volume. Holding a button always opens the way out for you', !off, on => { kid.keys = on; if (!on) kid.vol = volume(); save(); soundPage(); }),
      !off ? step('Not louder than', '', () => kid.loud < 100 ? percent(kid.loud) : 'No limit', d => { kid.loud = Math.max(10, round(kid.loud, d)); taste({ loud: kid.loud }); tone(); })
        : kid.on ? step('Volume', 'It stays like this', () => percent(kid.vol ?? hold.vol), d => { kid.vol = round(kid.vol ?? hold.vol, d); tone(); })
          : text(`The volume stays as it is when you turn on kid mode. Now it is at ${percent(hold.vol)}.`)]),
    make('h3', '', 'Screen'), step('Brightness', 'While kid mode is on', () => kid.light ? percent(kid.light) : `As on ${it}`, d => { kid.light = bright[Math.max(0, Math.min(10, bright.indexOf(kid.light) + d))]; save(); taste(); }),
    make('h3', '', 'Power button'), hold && hold.owner ? flip('Power menu', `Kids can switch ${it} off and restart it`, kid.power !== false, on => { kid.power = on; save(); }) : text(`It always works, so that ${it} can be switched off and restarted. Only the full lock can take its menu away.`));
  }

  function pinPage() {
    redraw = pinPage; const list = hold && hold.ways || [], way = (w, title, more) => flip(title, more, kid.ways.includes(w), (on, i) => { if (!on) { mark(kid.ways, w, false); save(); return; } i.checked = false; waiting = () => { mark(kid.ways, w, true); save(); pinPage(); toast('That works.'); }; send({ cmd: 'unlock', how: w }); });
    page('PIN', hub, line('Change the PIN', '', '›', () => newPin(pinPage, pinPage)), line(kid.rescue ? 'New recovery code' : 'Make a recovery code', 'Opens this area if you forget the PIN', '›', () => newCode(pinPage)),
      ...(hold ? [make('h3', '', 'Also unlock with'), list.includes('parents') ? way('parents', `The ${tablet()}’s parental controls`, 'Android asks for the parent’s PIN, and that opens this area too. You try it once now. If you ever remove those controls, switch this off first') : null, list.includes('device') ? way('device', `The ${tablet()}’s screen lock`, 'Its PIN or your fingerprint. Only if your kids cannot open it') : null,
        make('p', 'bad'), list.includes('device') ? null : text(`A screen lock can open this area too, once the ${tablet()} has one.`),
        hold.sdk >= 37 ? make('div', 'row', button('soft', 'Android’s parental controls', () => send({ cmd: 'page', name: 'parents' }))) : text(`From Android 17 on, the PIN of the ${tablet()}’s own parental controls can open this area too.`)] : []));
  }

  // ---------- what the kids see when nothing can be opened ----------
  function stop() {
    const w = shown = why(); if (!w) return null; const n = night(now());
    const [sign, title, more] = { shut: ['⏸', 'Paused', 'A parent has to turn it on again.'], bed: ['🌙', 'It is bedtime', n ? `The shelf opens again at ${clock(n.to)}.` : ''], limit: ['⏳', 'Time is up for today', 'The shelf opens again tomorrow.'] }[w];
    return make('div', 'stop', make('div', 'sign', sign), make('h1', '', title), make('p', '', more), button('go', 'Ask a parent', () => open(() => w === 'shut' && !under() ? give0() : moreTime())));
  }

  /** The settings as they were saved, by any version of the app. */
  function load(saved) {
    const old = saved || {}; Object.assign(kid, { pin: null, rescue: null, tries: 0, wait: 0, shut: false }, old); kid.time = { week: 0, end: 0, bed: false, from: 1200, to: 420, late: 0, ...(old.time || {}) }; kid.more = { day: '', min: 0, until: 0, ...(old.more || {}) }; kid.today = { day: '', hosts: [], ...(old.today || {}) };
    for (const k of ['allow', 'sites', 'free', 'ways', 'asked']) if (!Array.isArray(kid[k])) kid[k] = []; if (!kid.log || typeof kid.log !== 'object') kid.log = {};
    for (const [k, v] of Object.entries({ stay: false, keys: null, loud: 100, vol: null, light: 0, power: true })) kid[k] ??= v;        // keys, null: nobody has chosen, so only the lock switches the volume buttons off
  }
  load({});
  return { load, why, may, listed, hosts, sites, tick, pill, stop, open, lockNow, lockWord, held, tried, released, area, unlocked, blocked, ask, about, back: () => { if (up) up(); else sheet.close(); } };
};
