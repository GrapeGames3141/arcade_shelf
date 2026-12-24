// Start-up and the frame loop. window.GS is the test handle.
let LAST = 0, TIME = 0, READY = false;
function frame(now) { requestAnimationFrame(frame); const dt = Math.min(.05, Math.max(.001, (now - LAST) / 1000 || .016)); LAST = now; if (!READY || GS.manual) return; step(dt); }
function step(dt) { TIME += dt; INPUT.poll(); if (G.scr !== 'menu') tick(dt); pace(dt); band(); render(TIME, dt); HUD.tags(); }
const boot = (async () => {
  const say = t => { $('bootmsg').textContent = t; }, rest = () => new Promise(r => setTimeout(r)); HUD.build(); initGL(); await finishPrograms(async (a, n) => { say('Winding the clocks · ' + Math.round(a / n * 80) + '%'); await rest(); }); try { if (document.fonts && document.fonts.load) await Promise.race([Promise.all([document.fonts.load('20px Limelight'), document.fonts.load('20px "Special Elite"')]), new Promise(r => setTimeout(r, 1500))]); } catch (e) {} say('Polishing the brass · 90%'); await rest(); initAssets(); await rest(); fitCanvas(); SAVE.del('resets');
  G.scr = 'title'; openRoom('camp', nextCamp()); HUD.title(); const at = SAVE.get('at', null); SAVE.del('at'); if (at && typeof at === 'object' && ((at.l === 'camp' && ROOMS[at.i]) || (['over', 'day'].includes(at.l) && BANK[at.i]))) go(at.l, at.i, true);
  addEventListener('resize', () => { fitCanvas(); layout(); reflow(); }); READY = true; $('boot').classList.add('hidden'); requestAnimationFrame(frame);
})(); boot.catch(e => { console.error(e && e.stack || e); if (gl && !gl.isContextLost()) { $('bootmsg').textContent = 'Something went wrong while starting. Reload the page to try again.'; } });
window.GS = { manual: false, SAFE, tick, ready: () => READY, G, VW, CORE, ROOMS, BANK, BOOK, HUD, act, undo, rewind, go, step, walkTo, plan, room: () => ROOM, screen: p => toScreen(p),
  // plays a whole room from its stored solution, as a person would: shift by shift
  solve(fast) { const P = plan(), run = () => { while (G.anim || G.rew) tick(.05); }; for (let i = 0; i < P.length; i++) { for (const a of P[i]) { if (!act(a) && !G.anim) break; run(); if (G.done || G.caught) return { done: G.done, caught: G.caught, t: G.S.t }; } if (i === P.length - 1) { let n = 0; while (!G.done && !G.caught && n++ < 60) { act('W'); run(); } } else { rewind(i + 1); run(); } } return { done: G.done, caught: G.caught, t: G.S.t }; } };
