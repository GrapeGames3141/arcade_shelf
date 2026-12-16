/* The quest screen: scenery on top, then the instruction card, the board and the
   number pad. Quest files fill these areas through the `api` object below. */
(function () {
  const el = BQ.el;
  let live = null;                                                  // whatever is running now, so it can be cleaned up

  const PRAISE = {
    fixed: ['You found your own slip and fixed it. That’s what good builders do.', 'You went back, checked, and got it. Sticking with it paid off.', 'A mistake, a second look, and then it worked. That’s real problem solving.'],
    hint: ['You asked for a hint, then did the thinking yourself. Smart move.', 'You used a hint as a tool and kept going.'],
    clean: ['You took it one careful step at a time.', 'You kept track of every piece, from the biggest to the smallest.', 'You worked through the whole thing on your own.'],
    both: ['That one fought back, and you kept at it.', 'Slips, hints, and you still finished. That’s grit.']
  };

  function haul(blocks) {
    return el('div', { class: 'haul' }, Object.entries(blocks).filter(([, n]) => n).map(([k, n]) =>
      el('span', { class: 'haul-item' }, BQ.blocks.icon(BQ.blocks.kinds.find(b => b.id === k).looks[0][0], 40), el('b', {}, '+' + n), el('span', { class: 'haul-name' }, BQ.blocks.kinds.find(b => b.id === k).name))));
  }
  const merge = (a, b) => { const o = Object.assign({}, a); for (const k in b) o[k] = (o[k] || 0) + b[k]; return o; };

  /* A card over the screen. Returns a function that closes it. */
  function sheet(...kids) {
    const s = el('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true' }, el('div', { class: 'sheet-card' }, ...kids));
    document.getElementById('app').append(s);
    const main = s.querySelector('.btn-main') || s.querySelector('button'); if (main) main.focus({ preventScroll: true });
    return () => s.remove();
  }
  BQ.sheet = sheet;

  /* Square chips that fly out when something goes right. */
  function burst(host, look) {
    if (BQ.calm()) return;
    const box = host.getBoundingClientRect(), src = BQ.blocks.texture(look, 'side');
    for (let i = 0; i < 16; i++) {
      const c = el('canvas', { class: 'chip', width: 4, height: 4 });
      c.getContext('2d').drawImage(src, -(i % 2) * 4, -(i % 4 > 1) * 4);
      c.style.left = box.left + box.width / 2 + 'px'; c.style.top = box.top + box.height / 2 + 'px';
      document.body.append(c);
      const a = Math.random() * 6.28, d = 60 + Math.random() * 130;
      c.animate([{ transform: 'translate(-50%,-50%)' }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d - 50}px)`, offset: .5 }, { transform: `translate(${Math.cos(a) * d * 1.4}px,${Math.sin(a) * d + 130}px)`, opacity: 0 }],
        { duration: 750 + Math.random() * 250, easing: 'ease-out' }).onfinish = () => c.remove();
    }
  }
  BQ.burst = burst;

  BQ.screens.play = function (app, { quest: questId, level: n }) {
    const quest = BQ.quest(questId), level = quest.levels[n - 1], biome = BQ.biome(level.biome);
    const rng = BQ.rng(BQ.seedOverride || BQ.newSeed());
    const mainLook = BQ.blocks.kinds.find(k => k.id === Object.keys(level.each)[0]).looks[0][0];
    app.className = 'play biome-' + biome.id;

    const dots = Array.from({ length: level.problems }, () => el('i', {}));
    const scene = el('div', { class: 'scene' }), board = el('div', { class: 'board' }), pad = el('div', { class: 'pad' });
    const title = el('h2', {}), note = el('p', { class: 'step-note' }), strip = el('ol', { class: 'strip' }), prompt = el('p', { class: 'prompt' });
    const choices = el('div', { class: 'choices' }), answer = el('div', { class: 'answer-line' });
    const aside = el('div', { class: 'aside' }), bubble = el('div', { class: 'bubble', role: 'status', 'aria-live': 'polite' }), hintBtn = el('button', { class: 'btn btn-hint', type: 'button' });
    app.replaceChildren(
      el('header', { class: 'bar' },
        el('button', { class: 'btn', type: 'button', onclick: () => BQ.go('map') }, 'Map'),
        el('div', { class: 'bar-title' }, el('span', {}, `Level ${n}`), el('b', {}, level.title)),
        el('div', { class: 'dots', role: 'img', 'aria-label': level.problems + ' piles in this level' }, dots),
        BQ.soundButton()),
      scene,
      el('main', { class: 'desk' },
        el('section', { class: 'card' },
          el('div', { class: 'card-body' }, el('div', { class: 'step-head' }, title, strip), note, prompt, answer, bubble, aside), hintBtn),
        board, pad));

    const keypad = BQ.Keypad(pad); pad.append(choices);                // choice buttons take the number pad's place
    let quest_ = null, hints = null, slips = 0, used = 0, count = 0;
    const earlier = [], total = {};
    live = { destroy() { if (quest_) quest_.destroy(); keypad.destroy(); } };

    const say = (kind, ...text) => {
      bubble.className = 'bubble ' + kind; bubble.replaceChildren(...text);
      bubble.classList.remove('arrive'); void bubble.offsetWidth; bubble.classList.add('arrive');
      bubble.scrollIntoView({ block: 'nearest' });
    };
    const clearSay = () => { bubble.className = 'bubble'; bubble.replaceChildren(); };

    const api = {
      scene, board, keypad, biome: biome.id,
      ready(c) { quest_ = c; },
      hints: { sync: () => hints && hints.sync(), wiggle: () => hints && hints.wiggle() },
      /* Sets the instruction card. actions is an optional row of named moves. */
      step({ title: t, actions, active, prompt: p, note: extra }) {
        title.textContent = t; prompt.textContent = p; note.textContent = extra || '';
        strip.replaceChildren(...(actions || []).map(([id, sign, name], i) =>
          el('li', { class: i === active ? 'now' : '', 'aria-current': i === active ? 'step' : null }, el('b', { class: 'move move-' + id }, sign), el('span', {}, name))));
        answer.replaceChildren();
      },
      choices(list) { pad.classList.toggle('choosing', !!list); choices.replaceChildren(...(list || []).map(c => el('button', { class: 'btn btn-choice', type: 'button', onclick: c.pick }, c.text))); },
      answer(v) { answer.replaceChildren(el('div', { class: 'answer-big' + (v ? '' : ' empty'), 'aria-live': 'polite' }, v || '?')); },
      aside(node) { aside.replaceChildren(node); },                  // extra help, shown only where there is room
      say(kind, text) { say(kind, text); },
      right(skill, first) { BQ.save.skill(skill, first ? 'first' : 'right'); BQ.sound.play('right'); clearSay(); },
      wrong(skill, tries) { slips++; BQ.save.skill(skill, 'wrong'); BQ.sound.play('think'); if (tries >= 2) hints.wiggle(); },
      solved({ sum, note: text }) {
        dots[count].className = 'done'; hints.sync(); clearSay();
        const grit = slips > 0 ? 1 : 0, won = merge(level.each, grit ? { stone: 1 } : {});
        BQ.save.addBlocks(won); Object.assign(total, merge(total, won));
        const mood = slips && used ? 'both' : slips ? 'fixed' : used ? 'hint' : 'clean', problem = earlier[count];
        setTimeout(() => {
          if (!app.contains(scene)) return;                         // the player left already
          BQ.sound.play('solve'); burst(scene, mainLook);
          const last = count === level.problems - 1, why = quest.explain && level.explainAt === count ? quest.explain(n, problem, rng) : null;
          const close = sheet(
            el('p', { class: 'sum' }, sum), el('p', {}, text),
            el('p', { class: 'praise' }, rng.pick(PRAISE[mood])),
            haul(won), grit ? el('p', { class: 'small' }, 'The extra stone is for fixing a slip yourself.') : null,
            el('button', { class: 'btn btn-main', type: 'button', onclick: () => { close(); why ? explainIt(why) : onward(last); } }, why ? 'Explain it' : last ? 'Open the chest' : 'Next pile'));
        }, BQ.calm() ? 100 : 850);
      }
    };

    /* "Explain It": a wrong pick gets a reason and another go. */
    function explainIt(q) {
      let missed = false;
      const tell = el('p', { class: 'why', 'aria-live': 'polite' });
      const opts = rng.shuffle(q.options).map(o => el('button', { class: 'btn btn-reason', type: 'button', onclick: e => {
        if (o.right) {
          BQ.save.skill(questId + '.explain', missed ? 'right' : 'first'); BQ.sound.play('right');
          opts.forEach(b => { b.disabled = true; }); e.currentTarget.classList.add('picked-right');
          const bonus = { [Object.keys(level.each)[0]]: 2 }; BQ.save.addBlocks(bonus); Object.assign(total, merge(total, bonus));
          tell.replaceChildren(o.why, haul(bonus)); go.hidden = false; go.focus({ preventScroll: true });
        } else {
          missed = true; BQ.save.skill(questId + '.explain', 'wrong'); BQ.sound.play('think');
          e.currentTarget.disabled = true; tell.textContent = o.why + ' Try another reason.';
        }
      } }, o.text));
      const go = el('button', { class: 'btn btn-main', type: 'button', hidden: true, onclick: () => { close(); onward(count === level.problems - 1); } }, count === level.problems - 1 ? 'Open the chest' : 'Next pile');
      const close = sheet(el('h2', {}, 'Explain it'), el('p', { class: 'ask' }, q.ask), el('div', { class: 'reasons' }, opts), tell, go);
    }

    function onward(last) {
      count++;
      if (!last) return problem();
      BQ.save.addBlocks(level.chest); Object.assign(total, merge(total, level.chest));
      BQ.save.levelDone(questId, n); BQ.sound.play('chest'); burst(scene, BQ.blocks.kinds.find(k => k.id === Object.keys(level.chest)[0]).looks[0][0]);
      const more = n < quest.levels.length;
      const close = sheet(
        el('h2', {}, `Level ${n} complete`), el('p', {}, `Everything you mined in ${level.title}:`), haul(total),
        el('div', { class: 'row' },
          el('button', { class: 'btn btn-main', type: 'button', onclick: () => { close(); more ? BQ.go('play', { quest: questId, level: n + 1 }) : BQ.go('base'); } }, more ? `Go to level ${n + 1}` : 'Build with it'),
          more ? el('button', { class: 'btn', type: 'button', onclick: () => { close(); BQ.go('base'); } }, 'Build my base') : null,
          el('button', { class: 'btn', type: 'button', onclick: () => { close(); BQ.go('map'); } }, 'Map')));
    }

    function problem() {
      if (quest_) quest_.destroy();
      slips = used = 0; clearSay(); api.choices(null); aside.replaceChildren(); answer.replaceChildren();
      dots.forEach((d, i) => { d.className = i < count ? 'done' : i === count ? 'now' : ''; });
      const p = quest.generate(n, count, rng, earlier); earlier.push(p);
      quest_ = null;
      hints = BQ.Hints(hintBtn, () => quest_ && quest_.hints(), (name, text) => { used++; say('hint', el('b', {}, name), typeof text === 'string' ? el('span', {}, text) : text); });
      quest.mount(api, p);
    }

    problem();
    const close = sheet(el('p', { class: 'where' }, `${biome.name}, level ${n}`), el('h2', {}, level.title), el('p', {}, level.idea),
      el('button', { class: 'btn btn-main', type: 'button', onclick: () => close() }, 'Start'));
    BQ._play = { get quest() { return quest_; }, get problem() { return earlier[count]; } };     // for the automatic play test

    return () => { if (live) live.destroy(); live = null; };
  };
})();
