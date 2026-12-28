/* The gaming browser: what parents can set, and what follows from it. The same on every platform.
 *
 * First the rules, which have no screen: what is allowed, for how long, which websites. Then the PIN and the parents area,
 * which is always behind it. The settings live in lib.kid. The app keeps them and reads a few itself, because only it can
 * stop a page from opening ("Parental controls" in browser/README.md).
 */
window.shelfParents = kit => {
  'use strict';
  const { lib, make, button, line, count, send, save, show, sheet, toast, place, sha, web } = kit, kid = lib.kid;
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
  const listed = g => !kid.on || !!g.site || !!g.app || kid.allow.includes(g.id);
  const free = id => kid.free.includes(id), may = g => { const w = why(); return listed(g) && (!w || w !== 'shut' && free(g.id)); };

  // ---------- websites ----------
  const { hostOf } = web;
  /** Can this app look at every connection of a page? Without that there is only the list. */
  const gate = () => !!kit.shell().gate, reach = () => gate() ? kid.reach : 0;
  const always = () => [...kid.sites.map(s => s.h), ...lib.web.filter(w => kid.allow.includes(w.id)).map(w => hostOf(w.url))].filter(Boolean);
  const inside = host => always().some(h => host === h || host.endsWith('.' + h));
  /** Every host whose pages may open in kid mode, with those that a parent has allowed only for today. The app checks them. */
  const hosts = () => [...new Set([...always(), ...(kid.today.day === key(now()) ? kid.today.hosts : [])])];
  const sites = () => kid.on && kit.shell().guard ? kid.sites.filter(s => !s.part).map(s => ({ id: 'site:' + s.h, n: s.n, t: s.h, c: 'site', s: s.h, url: s.url, own: false, site: true, pic: s.pic })) : [];
  /** "part": only what other pages show of it, so it gets no card. */
  function addSite(url, name, part) {
    const h = hostOf(url); if (!h) return; const s = kid.sites.find(x => x.h === h);
    if (!s) kid.sites.push({ h, n: name || h, url, ...(part ? { part: true } : {}) }); else if (!part) delete s.part;
    kid.asked = kid.asked.filter(a => !inside(hostOf(a.url))); kid.never = kid.never.filter(n => n !== h && !n.endsWith('.' + h) && !h.endsWith('.' + n)); save();
  }

  // ---------- other apps ----------
  // Screens of Android itself that may come in front of an app from the shelf for a moment, like a sign-in or the question for a
  // permission: "app", "app/EndOfTheScreen", and * for any app, or for the rest of its name. Anything else leads back to the shelf.
  const PASS = ['com.android.systemui', 'com.android.phone', 'com.android.server.telecom', 'com.google.android.gms', 'com.google.android.gsf*', 'com.android.credentialmanager', 'com.google.android.photopicker', 'com.google.android.apps.kids.familylinkhelper',
    ...['GrantPermissionsActivity', 'PhotoPickerActivity', 'CellBroadcastAlertDialog', 'AlarmActivity', 'DreamActivity'].map(x => '*/' + x), ...['SuspendedAppActivity', 'BlockedAppActivity', 'UnlaunchableAppActivity'].map(x => 'android/' + x)];
  /** What this device lets the app do: 2: hold the kids in other apps too. 1: only with the full lock. 0: this version of the app does not know how. */
  const others = () => kit.shell().kind === 'android' && kit.shell().apps || 0;
  /** It takes three things: the lock, the home button, and Android telling which app is open. The full lock needs only the first. In Android 10 it needs the last one too: there, a page of another app may open inside of an allowed one. */
  const looks = () => !hold.owner || hold.sdk < 30, missing = () => !hold ? 3 : [kid.stay, hold.owner || hold.home, !looks() || hold.seen].filter(x => !x).length;
  const works = () => !!hold && (others() === 2 || others() === 1 && hold.owner) && !missing(), beyond = () => kid.apps.length > 0 && works();
  const appCard = a => ({ id: 'app:' + a.p, n: a.n, t: '', s: '', c: 'app', app: a.p, own: false, pic: 'apps/' + a.p });
  const apps = () => kid.on && works() ? kid.apps.filter(a => !(hold.lack || []).includes(a.p)).map(appCard) : [];
  /** What the app itself has to know about them: it does the watching. */
  const out = () => kid.apps.length ? { apps: kid.apps.map(a => a.p), free: kid.apps.map(a => a.p).filter(p => free('app:' + p)), pass: PASS } : null;
  /** How many seconds the kids have for it now. -1: no end. */
  const rest = id => free(id) || left() > 1e6 ? -1 : Math.max(0, Math.round(left()));
  /** The app that was opened last may go on playing behind the shelf, or in a small picture above it. When the time is up, it has to be quiet too. */
  const sounds = () => { const last = lib.recent.find(id => id.startsWith('app:')); return !!last && !free(last) && beyond(); };

  // ---------- counting ----------
  let kept = 0, said = 0, shown = '', parent = false, at = {};
  /** A site that is always allowed has led to another one. Then its time counts like any other. */
  const strayed = id => { const s = at.id === id && kid.sites.find(x => 'site:' + x.h === id); return !!s && at.h !== s.h && !at.h.endsWith('.' + s.h); };
  /** The app reports the time every few seconds while it is in front: {ms, id: the game in front, now, end}. */
  function tick(m) {
    if (m.now && Math.abs(m.now - now()) > 2000) ahead = m.now - Date.now();
    if (!kid.on) return;
    const t = now(), day = key(t), off = strayed(m.id), mine = free(m.id) && !off, counts = m.id || kit.shell().kind === 'android';        // on a computer the window of the shelf may stand open all day
    if (m.ms > 0 && counts && !parent && (mine ? !kid.shut : !why(t))) { const d = kid.log[day] ||= {}, id = off ? 'web' : m.id || 'shelf'; d[id] = Math.round(((d[id] || 0) + Math.min(m.ms, 60000) / 1000) * 10) / 10; }
    if (kid.today.hosts.length && kid.today.day !== day) { kid.today = { day, hosts: [] }; save(); }                  // the app must know that it is over
    const w = why(t), s = left(t);
    if (w && (m.id ? w === 'shut' || !mine : sounds())) { if (off) kit.anew(m.id); send({ cmd: 'front', ...(sounds() ? { hush: true } : {}) }); }           // the time is up while a game or another app runs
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
  sheet.addEventListener('close', () => { const was = parent; over(); redraw = null; parent = false; if (was) kit.draw(); });           // what a parent has just allowed is there at once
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
    const same = JSON.stringify(m) === JSON.stringify(hold), before = apps().length; hold = m; if (kid.on && buttonsOff()) save();              // locked by an older version, which left the volume alone
    if (apps().length !== before) kit.draw();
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
  const tablet = () => place().replace('this ', ''), called = () => kit.shell().name || 'Arcade Shelf';     // the name in Android's own lists. Before version 1.4 the app did not tell it
  let redraw = null;
  /** The same page once more, after a change on it: it stays where it was scrolled to. */
  const onPage = title => sheet.open && !!sheet.querySelector('h2')?.textContent.endsWith(title), stay = (title, draw) => { const y = onPage(title) ? sheet.scrollTop : 0; draw(); if (y) sheet.scrollTop = y; };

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
      kid.on && guard ? make('div', 'now', make('p', '', today()), make('div', 'row', why() || limits ? button('go', why() === 'shut' ? 'Go on' : 'More time', () => why() === 'shut' && !under() ? give0() : moreTime()) : null, why() === 'shut' ? null : button('soft', 'Pause now', () => { kid.shut = true; save(); sheet.close(); kit.draw(); if (sounds()) send({ cmd: 'front', hush: true }); }),
        hold && kid.stay ? button('soft', 'Leave for a moment', leave) : null)) : null,
      line('Games', `${count(kid.allow.length, 'game')} allowed`, '›', gamesPage),
      guard ? line(gate() ? 'Websites and search' : 'Websites', reach() ? `Search with ${web.engine(kid.engine, 'kiddle').n}. ${reach() > 1 ? 'Every website that passes the check' : 'You allow each new website'}` : kid.sites.length ? `Only ${kid.sites.slice(0, 2).map(s => s.n).join(', ')}${kid.sites.length > 2 ? ` and ${kid.sites.length - 2} more` : ''}` : 'None allowed', '›', () => sitesPage()) : null,
      others() ? line('Other apps', appsText(), '›', () => appsPage()) : null,
      guard ? line('Time', limits ? limits[0].toUpperCase() + limits.slice(1) : 'No limits', '›', timePage) : null,
      strong() ? line('Volume and screen', soundText(), '›', soundPage) : null,
      guard ? line('Activity', minutes ? `${span(minutes)} in the last 7 days` : 'Nothing yet', '›', () => activityPage()) : null,
      android() ? line('Lock and ways out', firmText(), '›', lockPage) : null,
      gate() ? line('Safety check', 'What protects your kids here, and what you can still do', '›', safetyPage) : null,
      line('PIN', kid.rescue ? 'PIN, recovery code and other ways to unlock' : 'There is no recovery code yet', '›', pinPage),
      !guard ? text(make('br'), 'Websites, time limits and activity need the newest version of this app.') : android() && !strong() ? text(make('br'), 'Volume, and a way out that also works when a game hangs, need the newest version of this app.') : gate() ? android() && !others() ? text(make('br'), 'Other apps on the shelf, like a movie player, need the newest version of this app.') : null : text(make('br'), kit.shell().gate === 0 ? `A safe search for your kids needs a newer web engine. ${android() ? 'Update “Android System WebView” in the Play Store' : `Update the system of this ${tablet()}`}.` : 'A safe search for your kids needs the newest version of this app.'),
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
    for (const c of ['kids', ...Object.keys(names).filter(x => x !== 'kids'), 'web', 'site', 'app']) {
      const some = all.filter(g => g.c === c); if (!some.length) continue; const h = make('h4', '', kit.kindName(c)); h.dataset.c = c; box.append(h);
      for (const g of some) { const i = make('input'); i.type = 'checkbox'; i.checked = chosen.includes(g.id); i.dataset.g = g.id; i.dataset.c = c; i.addEventListener('change', () => change(g.id, i.checked)); box.append(make('label', '', i, kit.face(g), make('span', '', g.n, g.mp ? make('small', '', 'Can be played online with others') : null))); }
    }
    return box;
  }
  const mark = (list, id, on) => { const at = list.indexOf(id); if (on && at < 0) list.push(id); else if (!on && at >= 0) list.splice(at, 1); };
  function gamesPage() {
    redraw = null; const all = kit.games().filter(g => !g.site && !g.app).sort(kit.newest), total = make('b'), say = () => { total.textContent = count(kid.allow.length, 'game'); };
    const box = picks(all, kid.allow, (id, on) => { mark(kid.allow, id, on); say(); save(); }), set = test => { kid.allow = all.filter(test).map(g => g.id); box.querySelectorAll('input').forEach(i => { i.checked = kid.allow.includes(i.dataset.g); }); say(); save(); };
    page('Games', hub, make('div', 'row', button('soft', 'Kids games', () => set(g => g.c === 'kids')), button('soft', 'All', () => set(() => true)), button('soft', 'None', () => set(() => false))), make('h3', '', 'Allowed: ', total), box); say();
  }

  function timePage() {
    redraw = null; const { time } = kid, bed = make('div', 'more-lines'), max = v => { const x = daily(v); return x[0].toUpperCase() + x.slice(1); }, turn = (name, d) => { time[name] = (time[name] + d * 15 + 1440) % 1440; }; bed.hidden = !time.bed;
    const always = () => line('Always allowed', kid.free.length ? `${count(kid.free.length, 'thing')} that work even when the time is up` : 'What works even when the time is up, for example to learn', '›', freePage);
    bed.append(step('From', '', () => clockAt(time.from), d => turn('from', d)), step('Until', 'The next morning', () => clockAt(time.to), d => turn('to', d)), step('Friday and Saturday', '', () => time.late ? span(time.late) + ' later' : 'The same', d => { time.late = Math.max(0, Math.min(180, time.late + d * 30)); }));
    page('Time', hub, make('h3', '', 'A day'), step('School days', 'Monday to Friday', () => max(time.week), d => { time.week = next(DAY, time.week, d); }), step('Weekend', 'Saturday and Sunday', () => max(time.end), d => { time.end = next(DAY, time.end, d); }),
      make('h3', '', 'Bedtime'), flip('Bedtime', 'Nothing can be opened at night', time.bed, on => { time.bed = on; bed.hidden = !on; save(); }), bed, make('h3', '', 'Except'), always(), text(make('br'), `Only time in this app${beyond() ? ', and in the other apps on the shelf,' : ''} counts, and only while kid mode is on.`));
  }
  function freePage() {
    redraw = null; const all = [...kit.games().filter(g => !g.site && !g.app && kid.allow.includes(g.id)).sort(kit.newest), ...kid.sites.filter(s => !s.part).map(s => ({ id: 'site:' + s.h, n: s.n, c: 'site', url: s.url, pic: s.pic, site: true })), ...(others() ? kid.apps.map(appCard) : [])];
    page('Always allowed', timePage, text('These work even when the time is up or at bedtime, and their time does not count.'), all.length ? picks(all, kid.free, (id, on) => { mark(kid.free, id, on); save(); }) : text('Allow some games or websites first.'));
  }

  // What an app says about itself is often missing or wrong, so the well-known ones are sorted here. They belong to others.
  const GROUPS = [['Movies and videos', 2, 'com.google.android.apps.youtube.kids com.netflix.mediaclient com.disney.disneyplus com.amazon.avod.thirdpartyclient org.pbskids.video com.hulu.plus com.wbd.stream com.plexapp.android org.videolan.vlc org.xbmc.kodi org.jellyfin.mobile com.mxtech.videoplayer.ad com.google.android.videos com.google.android.youtube'],
    ['Games', 0, 'com.mojang.minecraftpe com.roblox.client org.khankids.android'], ['Music and stories', 1, 'com.spotify.music com.google.android.apps.youtube.music'], ['More apps', -1, '']].map(([title, kind, some]) => ({ title, kind, some: some.split(' ') }));
  const groupOf = a => GROUPS.find(g => g.some.includes(a.p)) || GROUPS.find(g => g.kind === a.k) || GROUPS[3];
  const warn = a => a.p === 'com.google.android.youtube' ? 'Not made for children. There is YouTube Kids' : a.w ? 'A browser. Nothing in here checks its websites' : a.s ? 'A store. There, kids can buy and install apps' : a.k === 4 ? 'Strangers can write to your kids there' : '';
  let there = null;                                // the apps of this device, as the app has told them
  function installed(m) {
    there = m.list || []; let news = false; for (const a of kid.apps) { const now = there.find(x => x.p === a.p); if (now && now.n !== a.n) { a.n = now.n; news = true; } }
    if (news) save(); if (onPage('Other apps')) appsPage();
  }
  const appsText = () => !kid.apps.length ? 'None. You can add a movie player, or a game from the Play Store' : `${kid.apps.slice(0, 2).map(a => a.n).join(', ')}${kid.apps.length > 2 ? ` and ${kid.apps.length - 2} more` : ''}${works() ? '' : others() === 1 ? '. This needs the full lock' : `. ${count(missing(), 'step')} left`}`;
  /** Apps from outside of this one. They get a card on the shelf, and leaving one leads back there. */
  function appsPage() {
    redraw = appsPage; const h = hold || {}, it = 'this ' + tablet(), me = called(), title = 'Other apps'; if (!onPage(title)) { there = null; send({ cmd: 'apps' }); }
    if (others() === 1 && !h.owner) return page(title, hub, text(`Your kids can also open other apps from the shelf, like a movie player, and land on the shelf again when they leave one. Up to Android 9 and from Android 12 on, that works by itself. In Android 10 and 11, no app may come back to the front like that, so ${it} needs the full lock for it.`), make('div', 'row', button('go', 'Full lock', fullPage)));
    const row = (a, more) => {
      const i = make('input'); i.type = 'checkbox'; i.checked = kid.apps.some(x => x.p === a.p); i.dataset.g = a.p;
      i.addEventListener('change', () => { if (i.checked) kid.apps.push({ p: a.p, n: a.n }); else { kid.apps = kid.apps.filter(x => x.p !== a.p); mark(kid.free, 'app:' + a.p, false); } save(); kit.draw(); sum(); });
      return make('label', '', i, kit.face(appCard(a)), make('span', '', a.n, more ? make('small', '', more) : null));
    };
    const total = make('b'), sum = () => { total.textContent = count(kid.apps.length, 'app'); }, box = make('div', 'picks'), lost = kid.apps.filter(a => there && !there.some(x => x.p === a.p)), byName = (a, b) => a.n.localeCompare(b.n);
    for (const g of GROUPS) { const some = (there || []).filter(a => groupOf(a) === g).sort(byName); if (some.length) box.append(make('h4', '', g.title), ...some.map(a => row(a, warn(a)))); }
    if (lost.length) box.append(make('h4', '', `Not on ${it}`), ...lost.map(a => row(a, 'You have removed it, or it is switched off'))); sum();
    const allow = (title, more, done, name) => line(title, more, done ? '✓' : 'Allow', () => send({ cmd: 'page', name }));
    stay(title, () => page(title, hub, text('What you tick here gets a card on the shelf. When your kids leave such an app, they land on the shelf again. Your time limits count there too.'),
      h.weak && !h.owner ? make('div', 'now', make('p', '', make('b', 'warn', 'Careful. '), `${me} once could not come back to the front on ${it}, so other apps do not hold your kids here. Use the full lock, or block everything else in Google Family Link.`)) : null,
      missing() ? make('h3', '', 'First, once') : null,
      missing() ? lockFlip(appsPage, 'nothing but this app, and what you tick below') : null,
      missing() && !h.owner ? flip('Home button leads here', 'So your kids get back to the shelf from anywhere. Android asks which home app to use: choose ' + me, !!h.home, (on, i) => { i.checked = !!h.home; send({ cmd: 'home', on }); }) : null,
      missing() && looks() ? allow('See which app is open', `Android calls it “usage access” or “app usage data”. If it shows a list, choose ${me} there. What it tells stays on ${it}`, h.seen, 'seen') : null,
      !h.owner && !h.seen && h.sdk > 34 ? make('div', 'now', make('p', '', make('b', '', '“Denied access”, or “Restricted setting”? '), `Android says that once, because ${me} did not come from the Play Store. Then open the page of this app, tap ⋮ at the top, choose “Allow restricted settings”, and try it again.`), make('div', 'row', button('soft', 'Open that page', () => send({ cmd: 'page', name: 'me' })))) : null,
      h.notes === false && !h.owner && !missing() ? allow('Say “5 minutes left” in other apps too', 'Android calls it “notifications”', false, 'notes') : null,
      make('h3', '', 'On the shelf: ', total), there ? box : text('Looking for your apps…'),
      make('h3', '', 'Good to know'), make('ul', 'steps',
        item('Open each app once yourself', 'before your kids do: sign in, answer its questions, and choose its profile for children if it has one.'),
        item('Inside of an app, only that app decides', `what your kids see. The checks of ${me} do not reach in there.${h.sdk > 27 ? ' “Safety check” shows how to set a filter for all apps.' : ''}`),
        item('Links, stores and settings', 'that an app opens lead back to the shelf.'),
        h.owner ? null : item('It is not quite as firm as in here:', `another app can show up for a moment before the shelf is back, and the quick settings at the top still open. After a pause, ${it} asks for its screen lock. The full lock has none of this.`),
        h.owner || !h.users ? null : item('Guests:', `${it} can have more than one user, and nothing holds a guest. Switch that off in its settings, under “Users”.`))));
  }

  // Well-known sites, only as a start. They belong to others.
  const IDEAS = [['PBS KIDS', 'https://pbskids.org/'], ['Nat Geo Kids', 'https://kids.nationalgeographic.com/'], ['NASA Space Place', 'https://spaceplace.nasa.gov/'], ['Starfall', 'https://www.starfall.com/h/'], ['Scratch', 'https://scratch.mit.edu/'], ['Khan Academy', 'https://www.khanacademy.org/'], ['Storyline Online', 'https://storylineonline.net/'], ['Simple Wikipedia', 'https://simple.wikipedia.org/wiki/Main_Page']];
  const letterOf = s => kit.face({ n: s.n, url: s.url, c: 'site', pic: s.pic });
  const LEVELS = [['Only the websites you allow', 'The strictest choice. There is no search'], ['Search, but ask you for every new website', 'They see what a search finds. To open a website that is not on your list, they need you and the PIN'], ['Search, and open what passes the safety check', 'Dangerous websites and those for adults stay closed. No check finds everything, so stay close by']];
  const small = a => [a.part ? 'A part of a page' : '', a.why && a.why !== 'list' ? web.SHORT[a.why] : '', (key(a.t) === key(now()) ? 'Today' : new Date(a.t).toLocaleDateString([], { weekday: 'long' })) + ', ' + clock(a.t)].filter(Boolean).join('. ');
  const siteRow = (s, title, more, act) => make('div', 'site', letterOf(s), make('span', '', title, make('small', '', more)), act), cross = (label, go) => { const b = button('round', '✕', go); b.setAttribute('aria-label', label); return b; };
  function sitesPage(say = '') {
    redraw = null; const name = gate() ? 'Websites and search' : 'Websites', field = make('input'), bad = make('p', 'bad', say); field.placeholder = 'Address, like pbskids.org'; field.inputMode = 'url'; field.autocapitalize = 'off'; field.spellcheck = false; field.setAttribute('aria-label', 'Address');
    const add = button('go', 'Allow', () => { const u = kit.address(field.value); if (!u) { bad.textContent = 'That does not look like a web address.'; return; } if (inside(hostOf(u.href))) { bad.textContent = 'That site is already allowed.'; return; } addSite(u.href); sitesPage(); look(u.href); }); kit.enter(field, () => add.click());
    const drop = s => cross('Remove ' + s.n, () => { kid.sites = kid.sites.filter(o => o !== s); kid.free = kid.free.filter(id => id !== 'site:' + s.h); kid.trust = kid.trust.filter(h => h !== s.h); save(); sitesPage(); });
    const ideas = IDEAS.filter(([, url]) => !inside(hostOf(url))), blocked = kid.asked.filter(a => !inside(hostOf(a.url)) && !kid.never.includes(hostOf(a.url))), level = reach(), kinds = (what, title, more) => flip(title, more, kid.open.includes(what), on => { mark(kid.open, what, on); save(); });
    const choice = ([title, more], n) => { const i = make('input'); i.type = 'radio'; i.name = 'reach'; i.checked = level === n; i.addEventListener('change', () => { kid.reach = n; save(); sitesPage(); kit.draw(); }); return make('label', 'set', make('span', '', title, make('small', '', more)), i); };
    stay(name, () => page(name, hub,
      ...(gate() ? [make('h3', '', 'What may your kids open?'), ...LEVELS.map(choice)] : [text('Your kids can open these sites and nothing else. Links to any other site are blocked.')]),
      ...(level ? [make('h3', '', 'Search with'), make('div', 'many', ...Object.entries(web.ENGINES).map(([id, e]) => { const b = button('soft', e.n, () => { kid.engine = id; save(); sitesPage(); }); b.setAttribute('aria-pressed', web.engine(kid.engine, 'kiddle') === e); return b; })), text(web.engine(kid.engine, 'kiddle').t, '. ', web.engine(kid.engine, 'kiddle').k || '')] : []),
      ...(level > 1 ? [make('h3', '', 'Open these too'), kinds('social', 'Social media and chats', 'Strangers can write to your kids there'), kinds('video', 'Video websites', 'YouTube then runs in its strict mode'), kinds('ai', 'AI chats', 'Most of them are not made for children')] : []),
      ...(gate() ? [make('h3', '', 'On every page'), flip('Block advertisements', 'And trackers. A lot of danger comes with them', !kid.open.includes('ad'), on => { mark(kid.open, 'ad', !on); save(); })] : []),
      make('h3', '', level ? 'Always allowed' : 'Allowed'), make('div', 'field', field, add), bad,
      ...kid.sites.map(s => siteRow(s, s.n, s.bad ? kid.trust.includes(s.h) ? 'Known as dangerous. You have opened it anyway' : 'Known as dangerous, so it stays closed' : s.part ? 'Only as a part of other pages' : s.n === s.h ? 'All its pages' : s.h, drop(s))),
      ...(kid.never.length ? [make('h3', '', 'Closed by you'), ...kid.never.map(h => siteRow({ n: h, url: 'https://' + h }, h, 'With all its pages', cross('Open again: ' + h, () => { kid.never = kid.never.filter(n => n !== h); save(); sitesPage(); })))] : []),
      ...(blocked.length ? [make('h3', '', 'Blocked lately'), ...blocked.slice(0, 8).map(a => { const h = hostOf(a.url); return siteRow({ n: h, url: a.url }, h, small(a), button('soft', a.why === 'bad' ? 'Why?' : 'Allow', () => { if (a.why && a.why !== 'list' && !a.part) return allowPage(a, 'kids', () => sitesPage(), () => sitesPage()); addSite(a.url, '', a.part); sitesPage(); look(a.url); })); })] : []),
      ...(ideas.length ? [make('h3', '', 'Well-known sites'), make('div', 'many', ...ideas.map(([n, url]) => button('soft', '+ ' + n, () => { addSite(url, n); sitesPage(); }))), text(make('br'), 'They belong to others. Look at a site yourself before you allow it.')] : []),
      gate() ? text(make('br'), 'For the check, the name of each website goes to Cloudflare, AdGuard and Quad9: “nasa.gov”, but not which page, which search, or who asks.') : null));
  }

  // ---------- what the services know about a site ----------
  const inquiries = new Map();
  /** Ask them now. "then" gets the reason why it would be closed, '' for nothing bad, 'net' for no answer. */
  function inquire(url, then) { inquiries.set(url, then); send({ cmd: 'check', url, ask: web.family() }); }
  function checked(m) { const then = inquiries.get(m.url); inquiries.delete(m.url); if (then) then(m.why); }
  /** A parent has just typed an address and allowed it. If that was a dangerous one, better say so now. */
  function look(url) {
    if (gate()) inquire(url, why => {
      const s = kid.sites.find(x => x.h === hostOf(url)); if (!s || !/^(bad|adult)$/.test(why)) return; if (why === 'bad') { s.bad = true; save(); }
      if (onPage('Websites and search')) sitesPage(why === 'bad' ? `The safety check knows ${s.h} as dangerous, so it stays closed.` : `The safety check says that ${s.h} is not for children. It is open now, because you have allowed it.`);
    });
  }
  const FOUND = { bad: ['Dangerous.', 'It is known for stealing passwords or for harming devices.'], adult: ['Not for children.', 'The safety check knows it as a site for adults.'], ad: ['Advertising.', 'The safety check knows it as a place for advertisements.'], net: ['No answer.', 'The safety check does not answer right now.'] };
  /** "Allow this site?", with what is known about it. "for": 'kids', or 'me' for a parent who wants to open a dangerous site without kid mode. */
  function allowPage(m, who, then, back = null) {
    const h = hostOf(m.url), kids = who === 'kids', note = make('p'), row = make('div', 'row'); redraw = null;
    const allow = (today, bad) => {
      if (bad) mark(kids ? kid.trust : lib.trust, h, true);
      if (kids && today) { const day = key(now()); kid.today = { day, hosts: [...(kid.today.day === day ? kid.today.hosts : []), h] }; } else if (kids) { addSite(m.url); const s = kid.sites.find(x => x.h === h); if (s && bad) s.bad = true; else if (s) delete s.bad; }
      save(); then();
    };
    const say = why => {
      const no = button('soft', kids ? 'No' : 'No, stay away', () => back ? back() : sheet.close()), found = FOUND[why];
      if (gate()) note.replaceChildren(make('b', /bad|adult/.test(why) ? 'warn' : '', found ? found[0] : '✓'), ' ' + (found ? found[1] : 'The safety check knows nothing bad about it.'));
      row.replaceChildren(...(why === 'bad' ? [no, button('soft', 'Open it anyway', () => allow(false, true))] : [button('go', 'Allow', () => allow()), button('soft', 'Only today', () => allow(true)), no]));
    };
    page(kids ? 'Allow this site?' : 'Open it anyway?', back, make('div', 'code', h), note, text(kids ? 'With all its pages.' : 'After that, this app does not warn you about it any more.'), row); say(m.why === 'bad' ? 'bad' : '');
    if (gate() && m.why !== 'bad') { note.textContent = 'Asking the safety check…'; inquire(m.url, why => { if (note.isConnected) say(why); }); }
  }
  /** A page was stopped. "part": only a frame inside a page. "gone": there was no page to go back to, so say it here. */
  function blocked(m) {
    const h = hostOf(m.url), why = m.why || 'list'; if (!h) return;
    if (kid.on && !/^(ad|net)$/.test(why)) { kid.asked = [{ url: m.url.slice(0, 500), t: now(), ...(why === 'list' ? {} : { why }), ...(m.part ? { part: true } : {}) }, ...kid.asked.filter(a => hostOf(a.url) !== h)].slice(0, 12); save(); }
    if (m.gone && !m.part) { redraw = null; const [title, more] = web.words(why, h); page(title, null, text(more), make('div', 'row', button('go', 'OK', () => sheet.close()), why === 'ad' ? null : button('soft', why === 'net' ? 'Try again' : kid.on ? 'Ask a parent' : 'Open it anyway', () => why === 'net' ? again(m) : ask(m)))); }
  }
  function again(m) {
    const all = kit.games().map(g => g.id); sheet.close(); kit.draw();
    kit.visit(m.id === 'web' ? 'web' : [m.id, 'site:' + hostOf(m.url)].find(id => all.includes(id)) || 'web', m.url);
  }
  /** "Ask a parent" on a page that did not open. Without kid mode the parent is the one who asks. */
  function ask(m) { const h = hostOf(m.url); if (!h) return; redraw = null; if (kid.on) askPin(() => allowPage(m, 'kids', () => again(m)), 'To open ' + h); else if (m.why === 'bad') allowPage(m, 'me', () => again(m)); }
  /** What a site says about itself: its name and its icon, for the card. */
  function about(m) {
    const s = kid.sites.find(x => 'site:' + x.h === m.id); if (!s) return; const was = s.n + s.pic, name = String(m.title || '').split(/\s[|–—·:-]\s/)[0].trim().slice(0, 40);
    if (s.n === s.h && name) s.n = name; if (/^data:image\/(png|webp|jpeg);base64,[\w+/=]{60,16000}$/.test(m.pic || '')) s.pic = m.pic; if (s.n + s.pic !== was) { save(); kit.draw(); }
  }

  /** The kids have opened a page: what they searched for, or which site it was. Only on this device, for the page about their activity. */
  function went(m) {
    const q = web.searched(m.url).slice(0, 80), h = hostOf(m.url), t = now(), last = kid.seen[0]; if (!h) return; at = { id: m.id, h }; if (!kid.on) return;
    if (last && last.h === h && (last.q || '') === q) last.t = t; else kid.seen.unshift({ t, h, ...(q ? { q } : {}) });
    kid.seen = kid.seen.filter(s => t - s.t < 7 * 864e5).slice(0, 150); save();
  }
  /** Another page begins. Until the app says which one it is, it is the one that was asked for. */
  const begins = () => { at = {}; };
  /** What the gate has stopped since the last time: {ad: 12, bad: 1}. It is saved with the next minute. */
  function stopped(m) {
    const day = key(now()), d = kid.stops[day] ||= {}; for (const [why, n] of Object.entries(m.n || {})) d[why] = (d[why] || 0) + n;
    for (const old of Object.keys(kid.stops).sort().slice(0, -8)) delete kid.stops[old];
  }
  const STOPS = { bad: ['dangerous website', 'dangerous websites'], adult: ['site for adults', 'sites for adults'], ad: ['advertisement or tracker', 'advertisements and trackers'], social: ['part of social media', 'parts of social media'], video: ['video website', 'video websites'], ai: ['AI chat', 'AI chats'] };

  /** The last seven days. One bar for each, a tap shows the day. */
  function activityPage(day = key(now())) {
    redraw = null; const days = week(), sums = days.map(total), top = Math.max(1800, ...sums), name = d => d === key(now()) ? 'Today' : new Date(d + 'T12:00').toLocaleDateString([], { weekday: 'long' });
    const time = s => s < 60 ? 'under 1 min' : span(Math.round(s / 60)), chart = make('div', 'chart'), hours = top > 5400 ? Math.ceil(top / 3600) * 60 : Math.ceil(top / 1800) * 30;
    chart.append(make('i', 'rule', make('small', '', span(hours))), ...days.map((d, i) => { const b = button('', '', () => activityPage(d)), bar = make('i', 'bar-day'); bar.style.height = sums[i] ? Math.max(3, 100 * sums[i] / (hours * 60)) + '%' : '0'; b.append(make('span', '', bar), make('small', '', new Date(d + 'T12:00').toLocaleDateString([], { weekday: 'short' }))); b.setAttribute('aria-label', `${name(d)}: ${sums[i] ? time(sums[i]) : 'nothing'}`); b.title = `${name(d)}: ${sums[i] ? time(sums[i]) : 'nothing'}`; b.setAttribute('aria-pressed', d === day); return b; }));
    const all = kit.games(), what = Object.entries(kid.log[day] || {}).sort((a, b) => b[1] - a[1]), sum = sums.reduce((s, n) => s + n, 0), seen = kid.seen.filter(s => key(s.t) === day), stops = Object.entries(kid.stops[day] || {}).filter(([why]) => STOPS[why]), engine = web.engine(kid.engine, 'kiddle').at;
    const close = h => { const s = kid.sites.find(x => h === x.h || h.endsWith('.' + x.h)); if (s) return null; if (kid.never.includes(h)) return make('b', '', 'Closed'); const b = button('soft', 'Close', () => { mark(kid.never, h, true); save(); activityPage(day); toast(`${h} is closed now.`); }); b.setAttribute('aria-label', 'Close ' + h); return b; };
    stay('Activity', () => page('Activity', hub, make('div', 'figure', total(day) ? time(total(day)) : 'Nothing', make('small', '', name(day))), chart,
      ...what.map(([id, s]) => { const site = kid.sites.find(x => 'site:' + x.h === id), app = kid.apps.find(x => 'app:' + x.p === id), g = all.find(x => x.id === id) || site && { n: site.n, url: site.url, c: 'site', pic: site.pic } || app && appCard(app); return make('div', 'site', g ? kit.face(g) : kit.face({ n: id === 'shelf' ? 'Shelf' : id === 'web' ? 'Web' : '?', url: id, c: 'web' }), make('span', '', id === 'shelf' ? 'Choosing on the shelf' : id === 'web' ? 'Searching and reading' : g ? g.n : 'Something you removed', free(id) ? make('small', '', 'Always allowed, does not count') : null), make('b', '', time(s))); }),
      ...(seen.length ? [make('h3', '', 'Searches and websites'), ...seen.slice(0, 60).map(s => make('div', 'site went', make('small', '', clock(s.t)), make('span', '', s.q ? `🔍 ${s.q}` : s.h), s.q || web.inside(s.h, engine) || web.inside('www.' + s.h, engine) ? null : close(s.h)))] : []),
      ...(stops.length ? [make('h3', '', 'Stopped by the safety check'), make('ul', '', ...stops.sort((a, b) => b[1] - a[1]).map(([why, n]) => make('li', '', make('b', '', n.toLocaleString()), ' ' + STOPS[why][n === 1 ? 0 : 1])))] : []),
      (kid.stops[day] || {}).app ? text(make('br'), `${count(kid.stops[day].app, 'time')} led back to the shelf from an app that is not on it.`) : null,
      text(make('br'), sum ? `${time(sum)} in the last 7 days. ` : '', `Counted only in kid mode. It stays on this ${tablet()} and is sent nowhere.`)));
  }

  // ---------- the safety check ----------
  const DNS = 'family.adguard-dns.com', monthsAgo = t => Math.floor((now() - t) / (30.4 * 864e5));
  /** About how many months behind the newest one, or null: there is a new Chromium every four weeks at least, and 143 came on 2 December 2025. */
  const oldEngine = () => { const v = +(/(?:Chromium|WebView2) (\d+)/.exec(kit.shell().engine) || [])[1]; return v ? Math.max(0, Math.floor((143 + (now() - Date.UTC(2025, 11, 2)) / (28 * 864e5) - v) * 28 / 30.4)) : null; };
  const results = {}; let device = {};            // what the services and the app have answered
  function safety(m) { device = m; if (onPage('Safety check')) safetyPage(); }
  function safetyPage() {
    redraw = safetyPage; const it = 'this ' + tablet(), months = oldEngine(), { patch, dns = '', sdk = 0 } = device, day = patch ? new Date(patch + 'T12:00') : null, month = day && day.toLocaleDateString([], { month: 'long', year: 'numeric' });
    const row = (state, title, more, act) => make('div', 'site check', make('b', state === false ? 'warn' : '', state === undefined ? '…' : state ? '✓' : '!'), make('span', '', title, more ? make('small', '', more) : null), act || null);
    const tests = [['bad', 'https://malware.testcategory.com/', 'Dangerous websites', 'They steal passwords or harm devices. Closed for everybody'], ['adult', 'https://nudity.testcategory.com/', 'Websites for adults', 'Closed in kid mode'], ['ad', 'https://pagead2.googlesyndication.com/', 'Advertisements and trackers', kid.open.includes('ad') ? 'You have opened them' : 'Closed in kid mode']];
    if (!onPage('Safety check')) { send({ cmd: 'safety' }); for (const [, url] of tests) { delete results[url]; inquire(url, why => { results[url] = why; if (onPage('Safety check')) safetyPage(); }); } }
    const here = [
      months === null ? null : months > 6 ? row(false, 'The web engine is old', `About ${count(months, 'month')} behind. ${android() ? 'Update “Android System WebView” in the Play Store' : 'Windows updates it by itself while the computer is online'}: every update closes holes`) : row(true, 'The web engine is new enough', kit.shell().engine),
      !day ? null : monthsAgo(+day) > 12 ? row(false, `No security updates since ${month}`, `Look for a system update in the settings. If there is none any more, keep the strictest choice for websites, and use ${it} for no passwords that matter`) : row(true, 'Android gets security updates', 'The last one is from ' + month),
      !android() || !hold ? null : hold.secure ? row(true, 'There is a screen lock') : row(false, 'There is no screen lock', `Anybody who finds ${it} can use it`, button('soft', 'Set one', () => send({ cmd: 'page', name: 'security' })))].filter(Boolean);
    stay('Safety check', () => page('Safety check', hub, make('h3', '', 'On websites in this app'),
      ...tests.map(([want, url, title, more]) => { const got = results[url]; return row(got === undefined ? undefined : got === want, title, got === undefined ? 'Trying it now…' : got === want ? more : got === 'net' ? 'There is no answer. Until there is one, new websites stay closed for your kids' : 'The test was not stopped. A service did not answer in time, or something in your network answers in its place'); }),
      row(true, 'Search', reach() ? 'Safe search is locked at the strictest setting' : 'Off for your kids: they open only the websites you allow'),
      row(true, 'What no website can do here', `${android() ? 'Save files, open other apps' : 'Open other programs'}, use the camera, the microphone or the location. ${android() ? 'And one' : 'In kid mode it saves no files either. And one'} that you have not allowed gets no password, no picture and nothing else from your kids that is secret`),
      kit.shell().apart === undefined ? null : kit.shell().apart ? row(true, 'Your visits stay yours', 'What you open with the search while kid mode is off has a memory of its own: where you have signed in, your kids are not') : row(false, 'Sign out before your kids come', `The web engine of ${it} cannot keep your visits apart from theirs. Update “Android System WebView” in the Play Store, or sign out everywhere before you turn on kid mode`),
      ...(here.length ? [make('h3', '', 'On ' + it), ...here] : []),
      ...(android() && sdk >= 28 ? [make('h3', '', 'In all other apps'), /family|kids|child|parent/i.test(dns) ? row(true, 'There is a family filter for all apps', `“${dns}” is set as Private DNS`) : row(false, 'There is no family filter for other apps', `This app can protect only itself. But Android can use the same kind of filter everywhere${dns ? `. Now “${dns}” is set there` : ''}`),
        make('ol', 'steps', make('li', '', 'Open the settings of Android, then “Network & internet”. Some brands call it “Connections”.'), make('li', '', 'Tap “Private DNS” and choose “Private DNS provider hostname”.'), make('li', '', 'Type this, then save it:', make('div', 'code small', DNS))), make('div', 'row', button('soft', 'Open the settings', () => send({ cmd: 'page', name: 'network' }))),
        text(make('br'), 'It is free, belongs to the company AdGuard, and closes advertisements, dangerous websites and those for adults. “Automatic” in the same place undoes it.')] : [])));
  }

  // ---------- the lock, the volume, and the ways out ----------
  const code = text => make('div', 'code small', text), item = (title, ...more) => make('li', '', make('b', '', title), ' ', ...more);
  const volume = () => hold && hold.vol >= 0 ? hold.vol : null;
  /** The lock takes the volume buttons too, until a parent decides about them. The volume stays as it is at that moment. */
  function buttonsOff() { const now = kid.stay && strong() && kid.keys === null; if (now) Object.assign(kid, { keys: false, vol: volume() }); return now; }
  const lockFlip = (here, more) => flip(`Lock this ${tablet()}`, 'While kid mode is on: ' + (more || `no home screen, ${kid.apps.length && others() ? 'only the apps you allow' : 'no other apps'}${strong() && kid.keys !== true ? ', no volume buttons' : ''}`), kid.stay, (on, i) => {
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
      text('It works everywhere in here, also while a game hangs.', kid.apps.length && others() ? ' In another app, press the home button first: it leads back to the shelf.' : ''), make('div', 'row', button('soft', `This ${tablet()} has no volume buttons`, none)));
    trying = then; send({ cmd: 'try', on: true });
  }
  const steps = () => [!strong() || hold.tried === 1, hold.home, hold.secure || beyond()].filter(x => !x).length;
  const firmText = () => !hold ? 'How your kids stay in this app' : hold.owner ? 'Full lock. How you always get out' : !kid.stay ? 'How you always get out' : steps() ? `${count(steps(), 'step')} left to make it firm` : 'Firm. How you always get out';

  function lockPage() {
    redraw = lockPage; const h = hold || {}, title = 'Lock and ways out', y = sheet.scrollTop, again = sheet.open && sheet.querySelector('h2')?.textContent.includes(title), it = 'this ' + tablet();
    page(title, hub, lockFlip(lockPage), text(h.owner ? 'The full lock is ready: only your PIN or the recovery code ends it.' : beyond() ? `With other apps on the shelf, Android does not pin this app. Instead, the shelf comes back as soon as your kids are anywhere else.` : 'Android asks each time whether to pin the app: tap “Got it”.'),
      line('Ways out', 'Whatever your kids do, you can always get out', '›', waysPage),
      hold && !h.owner ? make('div', 'more-lines', make('h3', '', 'Make it firm'),
        strong() ? line('The way out', h.tried === 1 ? `Tried on ${it}: hold a volume button, then the PIN` : 'Hold a volume button for 3 seconds, then the PIN', h.tried === 1 ? '✓' : 'Try it', () => tryOut(lockPage, lockPage)) : null,
        flip('Home button leads here', 'Then the lock also holds after a restart. Android asks which home app to use: choose ' + called(), !!h.home, (on, i) => { i.checked = !!h.home; send({ cmd: 'home', on }); }),
        h.secure ? line('Screen lock', beyond() ? `It is set. With other apps on the shelf, ${it} asks for it after every pause` : `It is set. Your kids do not need it: while ${it} is locked in this app, it wakes up without it`, '✓', () => send({ cmd: 'page', name: 'security' }))
          : beyond() ? null : make('div', 'now', make('p', '', make('b', '', 'No screen lock yet. '), `Anyone can end the pinning with a gesture. Set a screen lock on ${it} that only you know: then the gesture ends at the lock screen.`), make('div', 'row', button('soft', 'Set a screen lock', () => send({ cmd: 'page', name: 'security' }))))) : null,
      hold ? make('div', 'more-lines', make('h3', '', 'More'), h.owner ? null : line('With Google Family Link', 'What to set there', '›', familyPage), line('Full lock', h.owner ? `This app holds all of ${it}` : 'Without any gesture out. Needs a computer once', '›', fullPage)) : null);
    if (again) sheet.scrollTop = y;
  }
  function waysPage() {
    redraw = waysPage; const h = hold || {}, it = 'this ' + tablet(), others = ways();
    page('Ways out', lockPage, text('With a code that only you know:'), make('ul', 'steps',
      strong() && h.tried !== 2 ? item('Hold a volume button for 3 seconds,', 'then the PIN. It works everywhere in this app, also while a game hangs.') : null,
      beyond() ? item('From another app,', 'press the home button first. It leads to the shelf.') : null,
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
    page('With Google Family Link', lockPage, text(`Open Family Link on your own phone and block ${beyond() ? 'every app that is not on the shelf' : `the other apps on ${it}`}. Then there is nowhere else to go, and you can lock, unlock and limit ${called()} from afar, like any app.`),
      text('If you lock in here too, set the time limits in this app. Android never pauses its home screen, and it shows no lock screen while an app is pinned, so a limit or a lock from Family Link may not arrive.'),
      text('If Family Link allows only approved websites, add “thearcadeshelf” there, without “.com”, and the websites of your kids. It watches over the pages in this app too.'),
      make('h3', '', 'Spare keys on your own phone'), make('ul', 'steps',
        item(`Block ${called()} in Family Link:`, `Android then ends the lock and closes the app. It does not do that while “Home button leads here” is on.`),
        item(`Give ${it} a new screen lock from afar:`, `your child → Controls → Signed-in devices → ${it} → Lock screen settings. It opens this area if you have allowed that before, under “PIN”.`)),
      text('Try the one you count on once, while you still have your codes.'));
  }
  function fullPage() {
    redraw = fullPage; const h = hold || {}, it = 'this ' + tablet();
    if (h.owner) return page('Full lock', lockPage, text(make('b', '', 'Full lock is ready. '), `It holds while kid mode is on, also after a restart. If Android says that ${it} belongs to your organization, it means this app.`),
      text('Leave USB debugging switched on: then a computer can still end the lock if both codes are lost.'),
      make('div', 'row last', button('soft', 'Remove the full lock', () => page('Remove the full lock?', fullPage, text(`This app can then no longer hold ${it} by itself. To bring the full lock back, you need a computer again.`), make('div', 'row', button('go', 'Remove', () => { send({ cmd: 'free' }); toast('Removed.'); hold = { ...hold, owner: false }; lockPage(); }), button('soft', 'Keep it', fullPage))))));
    page('Full lock', lockPage, text(`Android itself then keeps your kids in this app${others() ? ', and in the other apps you allow' : ''}: no gesture, no other home screen and no safe mode lead out, only your PIN or the recovery code. It is for a ${tablet()} without a Google account and without Family Link, and it needs a computer once.`),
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
    make('h3', '', 'Screen'), step('Brightness', beyond() ? 'While kid mode is on, but only in this app' : 'While kid mode is on', () => kid.light ? percent(kid.light) : `As on ${it}`, d => { kid.light = bright[Math.max(0, Math.min(10, bright.indexOf(kid.light) + d))]; save(); taste(); }),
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
    return make('div', 'stop', make('div', 'sign', Object.assign(new Image(), { src: 'asleep.webp', alt: '' }), make('i', '', sign)), make('h1', '', title), make('p', '', more), button('go', 'Ask a parent', () => open(() => w === 'shut' && !under() ? give0() : moreTime())));
  }

  /** The settings as they were saved, by any version of the app. */
  function load(saved) {
    const old = saved || {}; Object.assign(kid, { pin: null, rescue: null, tries: 0, wait: 0, shut: false }, old); kid.time = { week: 0, end: 0, bed: false, from: 1200, to: 420, late: 0, ...(old.time || {}) }; kid.more = { day: '', min: 0, until: 0, ...(old.more || {}) }; kid.today = { day: '', hosts: [], ...(old.today || {}) };
    for (const k of ['allow', 'sites', 'free', 'ways', 'asked', 'open', 'never', 'trust', 'seen', 'apps']) if (!Array.isArray(kid[k])) kid[k] = []; for (const k of ['log', 'stops']) if (!kid[k] || typeof kid[k] !== 'object') kid[k] = {};
    for (const [k, v] of Object.entries({ stay: false, keys: null, loud: 100, vol: null, light: 0, power: true, reach: 0, engine: 'kiddle' })) kid[k] ??= v;        // keys, null: nobody has chosen, so only the lock switches the volume buttons off. reach: which row of LEVELS
  }
  load({});
  return { load, why, may, listed, hosts, reach, sites, apps, out, rest, installed, tick, pill, stop, open, lockNow, lockWord, held, tried, released, area, unlocked, blocked, ask, about, checked, went, begins, stopped, safety, back: () => { if (up) up(); else sheet.close(); } };
};
