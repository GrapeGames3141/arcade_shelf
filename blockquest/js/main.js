/* Starts the game and switches between screens. */
(function () {
  const app = document.getElementById('app');
  let leave = null;

  /* A screen is a function(app, args) that fills the page and returns its clean-up. */
  BQ.go = function (name, args) {
    document.querySelectorAll('.sheet').forEach(s => s.remove());
    if (leave) leave();
    app.replaceChildren();
    BQ.where = { name, args };
    leave = BQ.screens[name](app, args || {}) || null;
  };

  BQ.soundButton = function () {
    const b = BQ.el('button', { class: 'btn btn-sound', type: 'button', onclick: () => { BQ.sound.toggle(); paint(); } });
    const paint = () => { b.textContent = BQ.sound.muted ? 'Sound off' : 'Sound on'; b.setAttribute('aria-pressed', String(!BQ.sound.muted)); };
    paint();
    return b;
  };

  /* Pinch and double-tap zoom get in the way of fast tapping on an iPad. */
  document.addEventListener('gesturestart', e => e.preventDefault());
  document.addEventListener('dblclick', e => e.preventDefault());

  BQ.rewards.sync();                         // finished levels always own their blocks
  const start = () => BQ.go('map');
  if (document.fonts && document.fonts.load) document.fonts.load('20px "Block Quest"').then(start, start); else start();
})();
