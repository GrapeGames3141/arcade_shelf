// Real time, real two-finger touches (CDP), a stand-in player. node test/real.cjs [side|phone] [seconds]
const path = require('path'), { chromium } = require(process.env.PW || '/home/claude/.npm-global/lib/node_modules/playwright');
const which = process.argv[2] || 'phone', foe = process.argv[3] || 'kevin', [W, H] = which === 'side' ? [844, 390] : [390, 664];
(async () => {
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const cx = await br.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }), p = await cx.newPage(), cdp = await cx.newCDPSession(p); let bad = 0;
  p.on('pageerror', e => { bad++; console.log('ERR', e.message, (e.stack || '').split('\n')[1]); });
  await p.goto('file://' + path.join(__dirname, '../knightcycle.html')); await p.waitForTimeout(400);
  const R = { x: W * 0.82, y: H * 0.88, id: 1 }, Lf = { x: W * 0.18, y: H * 0.86, id: 2 }; let pts = [];
  const send = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  const down = async (q) => { pts.push(q); await send('touchStart', pts); }, up = async (q) => { const z = pts.filter(z => z.id === q.id); pts = pts.filter(z => z.id !== q.id); await send('touchEnd', z); } /* touchEnd lists the points that lift */, move = async (q, dx, dy) => { pts = pts.map(z => z.id === q.id ? { ...z, x: z.x + dx, y: z.y + dy } : z); await send('touchMove', pts); };
  const st = () => p.evaluate(() => { const b = KN.b; return b ? { T: b.T, ph: b.phase, pass: b.pass, h: KNCore.heightAt(b.you.a), foe: KNCore.tipOf(b, b.act === 'foe2' ? b.foe2 : b.foe), lead: b.F.lead, stance: b.stanceOn ? b.stance : null, lo: b.F.aimAt.low, hi: b.F.aimAt.high, id: b.foeId, res: b.result, hold: KN.inp.hold, lid: b.you.lid.t, pos: b.you.lid.pos, w: [b.you.w | 0, b.foe.w | 0], teach: KN.teach && KN.teach.step, tip: document.getElementById('tip').textContent, news: document.getElementById('news').classList.contains('on') } : null; });
  const tapBtn = async (id) => { const b = await p.$('#' + id), q = await b.boundingBox(); await p.touchscreen.tap(q.x + q.width / 2, q.y + q.height / 2); };
  const shot = (k) => p.screenshot({ path: path.join(__dirname, `../shots/real-${which}-${k}.png`) });
  // 1. practice pass, doing only what the prompts say
  if (foe !== 'kevin') { await p.evaluate((f) => { localStorage.setItem('knightcycle.seen', '1'); KN.choose(f); }, foe); }
  await tapBtn('play'); let seen = '', held = false, lidDone = false, t0 = Date.now(), pract = null;
  while (foe === 'kevin' && Date.now() - t0 < 45000) { const s = await st(); if (!s) break; if (s.teach == null && s.pass >= 1 && pract) break; if (s.teach != null) pract = s;
    if (s.tip !== seen) { seen = s.tip; console.log('  prompt:', seen, '| T', s.T.toFixed(2)); await shot('teach' + (s.teach)); }
    if (/Hold the right|Hold again|aim for his head/.test(seen) && !held) { held = true; await p.waitForTimeout(300); await down(R); }
    if (/let go/.test(seen) && held) { await p.waitForTimeout(260); held = false; await up(R); }
    if (/Tap the left/.test(seen) && !lidDone) { lidDone = true; await p.waitForTimeout(300); await down(Lf); await p.waitForTimeout(40); await up(Lf); }
    await p.waitForTimeout(25); }
  console.log('practice ended: ', JSON.stringify(pract && { w: pract.w, lid: lidDone }));
  // 2. a real bout: read his lid, aim round it, raise yours in time
  let pass = 0, plan = null, both = 0, lastH = 0; t0 = Date.now();
  while (Date.now() - t0 < 120000) { const s = await st(); if (!s) break; if (s.res) { console.log('result', s.res, 'after', s.pass, 'passes, wobble', s.w, 'vs', s.id); break; }
    if (s.pass !== pass && s.ph === 'ride') { pass = s.pass; plan = { step: 0 }; }
    if (s.ph === 'ride' && plan) { const to = s.stance === 'high' ? s.lo + 0.15 : s.hi + 0.12; if (plan.step === 0 && s.T < 2.5) { plan.step = 1; await down(R); } if (plan.step === 1 && s.h < to && s.stance) { plan.step = 2; await up(R); } if (!plan.l && s.T < 0.27 + s.lead) { plan.l = 1; await down(Lf); if (pts.length > 1) both++; if (s.foe < 1.03) { await move(Lf, 0, 34); } await up(Lf); } }
    await p.waitForTimeout(12); }
  if (pts.length) await up(R); let g = 0; while (g++ < 60 && !(await st()).news) { if (g === 3) await shot('fall'); await p.waitForTimeout(150); } await p.waitForTimeout(700); await shot('news'); console.log('paper shown:', (await st()).news, '|', await p.evaluate(() => document.getElementById('headline').textContent));
  // 3. rematch, then a lift-off that never arrives
  await tapBtn(await p.evaluate(() => document.getElementById('next').hidden) ? 'again' : 'next'); await p.waitForTimeout(200); console.log('next opponent:', (await st()).id); await p.waitForTimeout(2600); await down(R); await p.waitForTimeout(150); const a = await st();
  // the finger has left the glass but the page was never told: the next touch event simply doesn't list it
  await p.evaluate(([x, y]) => { const c = document.getElementById('stage'), t = new Touch({ identifier: 77, target: c, clientX: x, clientY: y }); c.dispatchEvent(new TouchEvent('touchstart', { touches: [t], changedTouches: [t], bubbles: true, cancelable: true })); c.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [t], bubbles: true, cancelable: true })); }, [W * 0.2, H * 0.8]);
  await p.waitForTimeout(60); const c = await st(); console.log('lost lift-off: held before', a.hold, '-> after the next touch', c.hold); await up(R);
  await down(R); await p.waitForTimeout(80); const d1 = await st(); await p.evaluate(() => dispatchEvent(new Event('blur'))); await p.waitForTimeout(60); console.log('blur lets go:', d1.hold, '->', (await st()).hold); await up(R);
  // 4. swipe down gives a low lid
  await p.waitForTimeout(700); await down(Lf); await p.waitForTimeout(30); await move(Lf, 2, 32); await p.waitForTimeout(50); const e = await st(); await up(Lf); console.log('swipe down:', e.pos, e.lid >= 0);
  // broom held and lid tapped at the same moment
  await p.evaluate(() => KN.start({ seed: 3, quick: true })); await p.waitForTimeout(150); await down(R); await p.waitForTimeout(250); await down(Lf); await p.waitForTimeout(60); const q1 = await st(); await up(Lf); await p.waitForTimeout(120); const q2 = await st(); await up(R); await p.waitForTimeout(60); const q3 = await st();
  console.log('two fingers: broom held', q1.hold, 'lid up', q1.lid >= 0, '| left lifts, broom still held', q2.hold && q2.h < q1.h, '| right lifts, broom locked', !q3.hold);
  // pause
  await tapBtn('pausebtn'); await p.waitForTimeout(100); const T1 = (await st()).T; await p.waitForTimeout(400); console.log('pause holds the clock:', Math.abs(T1 - (await st()).T) < 1e-6); await shot('pause'); await tapBtn('resume'); await p.waitForTimeout(200); console.log('resumes:', (await st()).T < T1);
  console.log('errors', bad, 'sounds asked for', await p.evaluate(() => SND.count)); await br.close();
})();
