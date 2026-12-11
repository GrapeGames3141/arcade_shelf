// ---------- HUD, score sheet, menu / pause / final pages, world labels ----------
const HOWTO = `<b>You are the ball.</b> Knock down ten pins in each of ten frames, two rolls a frame, scored as real ten-pin bowling: a strike counts ten plus your next two rolls, a spare ten plus your next one.<br><br>
<b>Aim</b> left and right, then <b>ROLL</b>. While rolling, <b>steer</b>, push <b>up to speed up</b> and pull <b>down to brake</b>. <b>HOP</b> jumps: over barriers, across a gutter into the next lane, or straight down onto a pin.<br><br>
Keyboard: A / D steer, W / S speed, Space to roll and hop, P to pause. Touch: left thumb is the stick, the button on the right hops. A gamepad works too.<br><br>
A roll ends when the ball reaches the pit, drops into a gutter, or has passed every pin still standing. Pins that knock each other over count. So do pins that slip.`;
const RANKS = [[300, 'PERFECT GAME'], [260, 'THE REASON THEY HAVE LEGS'], [220, 'LANE MENACE'], [180, 'PIN PROBLEM'], [140, 'LEAGUE NIGHT REGULAR'], [100, 'ENTHUSIASTIC AMATEUR'], [60, 'FRIEND OF THE PINS'], [0, 'GUTTER PHILOSOPHER']];
const UI = {
  stampT: 0, wipeT: 0, _chip: '', _hop: '',
  show(id) { for (const p of ['menu', 'pause', 'over']) $(p).classList.toggle('hidden', p !== id); $('hud').classList.toggle('hidden', !(id === 'hud' || id === 'pause')); if (id !== 'hud' && id !== 'pause') { $('card').classList.add('hidden'); this.hideStamp(); } },
  buildMenu() {
    const D = DIFFS[SETTINGS.diff], bs = BALLS[SETTINGS.ball];
    $('diffBtn').textContent = 'MODE: ' + D.name; $('diffNote').textContent = D.note; $('ballBtn').querySelector('span').textContent = bs.name.toUpperCase(); $('ballDot').style.background = bs.col;
    $('sndBtn').textContent = 'SOUND: ' + (SETTINGS.sound ? 'ON' : 'OFF'); $('qBtn').textContent = 'QUALITY: ' + QUALITY[SETTINGS.quality].name; $('pSnd').textContent = $('sndBtn').textContent; $('pQ').textContent = $('qBtn').textContent;
    $('toc').innerHTML = FRAMES.map((f, i) => `<button data-i="${i}" class="${f.cosmic ? 'cos' : ''}"><span class="n">${i + 1}</span><span class="t">${esc(f.name)}</span></button>`).join('');
    for (const b of $('toc').querySelectorAll('button')) b.onclick = () => { AU.init(); AU.sfx('ui'); startGame(+b.dataset.i); };
    const bl = DIFFS.map((d, i) => BEST[i] ? `${d.name} ${BEST[i]}` : '').filter(Boolean).join(' · '); $('bestLine').textContent = bl ? 'Best games: ' + bl : '';
  },
  menu() { this.buildMenu(); this.show('menu'); },
  card(fi) {
    const F = FRAMES[fi]; $('cNum').textContent = (G.practice ? 'PRACTICE · ' : '') + 'FRAME ' + (fi + 1) + ' OF 10'; $('cName').textContent = F.name; $('cSub').textContent = F.sub; $('cTip').textContent = F.tip;
    $('cSkip').textContent = IN.touch ? 'tap to skip' : 'space to skip'; const c = $('card'); c.classList.remove('hidden'); c.style.animation = 'none'; void c.offsetWidth; c.style.animation = '';
  },
  hideCard() { $('card').classList.add('hidden'); },
  sheetHTML(cur) {
    const tot = sheetTotals(G.sheet); let h = '';
    for (let i = 0; i < 10; i++) {
      const r = G.sheet[i], m = sheetMarks(i, r), nm = i === 9 ? 3 : 2; let cells = '';
      for (let k = 0; k < nm; k++) { const v = m[k] === undefined ? '' : m[k]; cells += `<i class="${v === 'X' || v === '/' ? 'x' : ''}">${v}</i>`; }
      h += `<div class="fr ${i === cur ? 'cur' : ''}"><div class="n">${i + 1}</div><div class="m">${cells}</div><div class="t">${tot[i] === null ? '' : tot[i]}</div></div>`;
    }
    return h;
  },
  sheet() { $('sheet').innerHTML = this.sheetHTML(G.phase === 'over' ? -1 : G.fi); },
  // the pin deck indicator: which of the ten are still up (back row on top, as the bowler sees it)
  deck() {
    const rows = [[7, 8, 9, 10], [4, 5, 6], [2, 3], [1]]; let h = '';
    for (const r of rows) h += '<div class="r">' + r.map(n => { const p = G.pins[n - 1], was = G.roll.startUp[n - 1]; return `<i class="${p && p.st === 'up' ? 'up' : was ? 'fell' : ''}"></i>`; }).join('') + '</div>';
    $('deck').innerHTML = h;
  },
  hint(on) { const e = $('hint'); e.classList.toggle('hidden', !on); if (on) e.textContent = IN.touch ? 'Slide to aim, then ROLL' : 'A / D to aim, Space to roll'; },
  stamp(text, cls, sub) { const e = $('stamp'); e.className = cls || ''; e.querySelector('b').textContent = text; const s = e.querySelector('span'); s.textContent = sub || ''; s.style.display = sub ? '' : 'none'; e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; this.stampT = 2.6; },
  wipe() { const w = $('wipe'); w.classList.remove('go'); void w.offsetWidth; w.classList.add('go'); },
  pause(on) { if (on) { $('pRule').textContent = G.fr.tip; this.buildMenu(); this.show('pause'); } else this.show('hud'); },
  over(score, best) {
    const S = G.stats, rank = RANKS.find(r => score >= r[0])[1];
    $('oHead').textContent = G.practice ? 'PRACTICE · FRAME ' + (G.fi + 1) + ' · PINS DOWN' : 'FINAL SCORE · ' + DIFFS[G.diff].name; $('oScore').textContent = score;
    $('oStamp').textContent = G.practice ? FRAMES[G.fi].name.toUpperCase() : best ? 'NEW BEST!' : 'BEST ' + (BEST[G.diff] || score); $('oTitle').textContent = G.practice ? (sheetMarks(G.fi, G.sheet[G.fi]).join(' ') + ' · ' + (S.strikes ? 'Nobody was spared.' : S.spares ? 'Picked clean.' : score ? 'Some of them got away.' : 'They are still laughing.')) : rank;
    $('oText').textContent = G.practice ? 'Practice frames are not kept on the board. Bowl all ten for a real score.' : score >= 200 ? 'The pins have filed a complaint. Management has filed it under "skill issue".' : score >= 140 ? 'A respectable night. Several pins have requested a transfer to another alley.' : score >= 80 ? 'The pins are cautiously optimistic about next week.' : 'The pins are having a party in lane three. You are not invited.';
    $('oSheet').innerHTML = this.sheetHTML(-1); $('oSheet').style.display = G.practice ? 'none' : '';
    const li = [[S.pins, 'pins down in all'], [S.strikes, S.strikes === 1 ? 'strike' : 'strikes'], [S.spares, S.spares === 1 ? 'spare' : 'spares'], [S.gutters, S.gutters === 1 ? 'gutter ball' : 'gutter balls'],
      [S.action, 'pins taken out by other pins'], [S.debris, 'pins flattened by flying furniture'], [S.stomps, 'pins landed on'], [S.slips, 'pins who slipped on the oil'], [S.clonks, 'house balls taken to the face'], [S.crashes, 'barriers driven through'], [S.turkeys, S.turkeys === 1 ? 'turkey' : 'turkeys'], [S.splitsMade, 'splits converted']];
    $('oStats').innerHTML = li.filter((x, i) => i < 4 || x[0] > 0).map(x => `<li><b>${x[0]}</b> ${x[1]}</li>`).join('');
    $('oAgain').textContent = G.practice ? 'AGAIN' : 'BOWL AGAIN'; this.show('over');
  },
  hideStamp() { this.stampT = 0; $('stamp').classList.add('hidden'); },
  // timers, on simulation time
  tick(dt) {
    if (this.stampT > 0) { this.stampT -= dt; if (this.stampT <= 0) $('stamp').classList.add('hidden'); }
    for (let i = G.pops.length - 1; i >= 0; i--) { G.pops[i].t += dt; if (G.pops[i].t > 1.5) G.pops.splice(i, 1); }
  },
  // every rendered frame
  frame() {
    if (G.phase === 'menu' || G.phase === 'over') return;
    const r = G.sheet[G.fi].length + 1, chip = `FRAME ${G.fi + 1} · BALL ${Math.min(r, G.fi === 9 ? 3 : 2)}<small>${esc(G.fr.name)}</small>`;
    if (chip !== this._chip) { $('chip').innerHTML = chip; this._chip = chip; }
    const hb = $('hopBtn'), lab = G.phase === 'aim' ? 'ROLL' : G.phase === 'intro' || G.phase === 'result' ? 'SKIP' : 'HOP';
    if (lab !== this._hop) { hb.querySelector('span').textContent = lab; this._hop = lab; hb.classList.toggle('go', lab === 'ROLL'); }
    hb.classList.toggle('cd', G.phase === 'roll' && (BALL.air || BALL.gutter || BALL.hopCd > 0));
  },
  _pp: [0, 0, 0],
  labels() {
    let h = ''; const pp = this._pp;
    if (['intro', 'aim', 'roll', 'settle', 'result'].includes(G.phase)) {
      for (const q of G.bubs) { const p = q.p; if (p.st === 'out') continue; const y = (p.st === 'up' ? pinBottom(p) + LEG + PIN_H : p.y + 0.6) + 0.22;
        if (project(p.x, y, -p.s, pp) && pp[2] < 70) h += `<div class="bub ${pp[2] > 26 ? 'far' : ''}" style="left:${pp[0].toFixed(0)}px;top:${pp[1].toFixed(0)}px;opacity:${Math.min(1, q.t * 4).toFixed(2)}">${esc(q.text)}</div>`; }
      for (const p of G.pops) {
        if (project(p.x, p.y + p.t * 0.9, p.z, pp)) h += `<div class="pop ${p.cls}" style="left:${pp[0].toFixed(0)}px;top:${pp[1].toFixed(0)}px;opacity:${(1 - Math.max(0, p.t - 1.0) * 2).toFixed(2)}">${esc(p.text)}</div>`; }
      if (G.phase === 'roll') for (const o of G.hballs) if (o.vs < 0 && o.s > BALL.s + 6 && project(o.x, 1.5, -o.s, pp)) h += `<div class="warn" style="left:${pp[0].toFixed(0)}px;top:${pp[1].toFixed(0)}px">!</div>`;
    }
    if (h !== this._lh) { $('labels').innerHTML = h; this._lh = h; }
  },
  wire() {
    $('playBtn').onclick = () => { AU.init(); AU.sfx('ui'); startGame(); };
    $('diffBtn').onclick = () => { SETTINGS.diff = (SETTINGS.diff + 1) % DIFFS.length; saveSettings(); AU.init(); AU.sfx('ui'); showMenuScene(); };
    $('ballBtn').onclick = () => { SETTINGS.ball = (SETTINGS.ball + 1) % BALLS.length; saveSettings(); AU.init(); AU.sfx('ui'); this.buildMenu(); };
    const snd = () => { SETTINGS.sound = !SETTINGS.sound; AU.init(); AU.setOn(SETTINGS.sound); saveSettings(); this.buildMenu(); };
    const q = () => { SETTINGS.quality = (SETTINGS.quality + 1) % QUALITY.length; saveSettings(); this.buildMenu(); };
    $('sndBtn').onclick = snd; $('pSnd').onclick = snd; $('qBtn').onclick = q; $('pQ').onclick = q;
    $('howBtn').onclick = () => $('how').classList.toggle('hidden'); $('how').innerHTML = HOWTO;
    $('pauseBtn').onclick = () => togglePause(); $('pResume').onclick = () => togglePause(false);
    $('pRestart').onclick = () => { const pr = G.practice ? G.fi : undefined; G.paused = false; startGame(pr); };
    $('pQuit').onclick = () => { G.paused = false; showMenuScene(); };
    $('oAgain').onclick = () => { AU.sfx('ui'); startGame(G.practice ? G.fi : undefined); }; $('oMenu').onclick = () => showMenuScene();
  }
};
