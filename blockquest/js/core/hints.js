/* The three-tier hint button, shared by every quest type.

   The quest supplies a function that returns the hints for the step the player
   is on right now:

     { key: 'r1-divide',          // changes when the step changes, which resets the tiers
       skill: 'division.divide',  // for the parent view
       nudge: 'text',             // tier 1: where to look
       bigger: 'text',            // tier 2: how to do it
       show: { text, fill } }     // tier 3: this one step, worked out

   `fill` is optional. It writes the step in for the player. Leave it out when the
   step is part of the final answer, and have `text` show the working instead, so
   the last bit of thinking always stays with the player. */
BQ.Hints = function (button, getHints, showHint) {
  let key = null, tier = 0;
  const names = ['Nudge', 'Bigger hint', 'Show this step'];
  const pips = [0, 1, 2].map(() => BQ.el('i', {}));
  const label = BQ.el('span', { class: 'hint-name' }, names[0]);
  button.replaceChildren(label, BQ.el('span', { class: 'hint-short' }, 'Hint'), BQ.el('span', { class: 'pips', 'aria-hidden': 'true' }, pips));

  const paint = () => {
    label.textContent = names[Math.min(tier, 2)];
    pips.forEach((p, i) => p.classList.toggle('used', i < tier));
  };
  const sync = () => {
    const h = getHints();
    button.disabled = !h;
    if (!h) { key = null; tier = 0; }
    else if (h.key !== key) { key = h.key; tier = 0; }
    paint();
    return h;
  };
  button.onclick = () => {
    const h = sync();
    if (!h) return;
    const now = Math.min(tier, 2), first = tier < 3;
    tier = Math.min(tier + 1, 3);
    if (first) BQ.save.skill(h.skill, 'hint' + (now + 1));
    BQ.sound.play('hint');
    button.classList.remove('wiggle');
    paint();
    if (now === 0) showHint('Nudge', h.nudge);
    else if (now === 1) showHint('Bigger hint', h.bigger);
    else { showHint('This step, worked out', h.show.text); if (h.show.fill) h.show.fill(); }
  };
  sync();
  return { sync, wiggle() { button.classList.remove('wiggle'); void button.offsetWidth; button.classList.add('wiggle'); } };
};
