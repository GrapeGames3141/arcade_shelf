/* On-screen number pad, so the iPad's own keyboard never covers the puzzle.
   A real keyboard works too: digits, Backspace and Enter. */
BQ.Keypad = function (host) {
  let on = null;                                   // the current listener, or null when the pad is off
  const press = key => {
    if (!on) return;
    if (key !== 'check') BQ.sound.play('tap');
    on(key);
  };
  const key = (label, value, cls, name) =>
    BQ.el('button', { class: 'key ' + (cls || ''), type: 'button', 'data-key': value, 'aria-label': name || label, onclick: () => press(value) }, label);
  const pad = BQ.el('div', { class: 'keypad', role: 'group', 'aria-label': 'Number pad' },
    ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => key(String(n), String(n))),
    key('Erase', 'back', 'key-back', 'Rub out the last digit'),
    key('0', '0'),
    key('✓', 'check', 'key-check', 'Check my answer'));
  host.replaceChildren(pad);

  const typed = e => {
    if (!on || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('.sheet')) return;
    if (/^[0-9]$/.test(e.key)) press(e.key);
    else if (e.key === 'Backspace') { e.preventDefault(); press('back'); }
    else if (e.key === 'Enter' && !(document.activeElement && document.activeElement.matches('button'))) press('check');
  };
  window.addEventListener('keydown', typed);

  return {
    listen(fn) { on = fn; pad.classList.toggle('off', !fn); pad.querySelectorAll('button').forEach(b => { b.disabled = !fn; }); },
    destroy() { on = null; window.removeEventListener('keydown', typed); }
  };
};
