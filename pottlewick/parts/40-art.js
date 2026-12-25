// The cast and the garden, painted with the kit above. Feet stand at (0, 0) and up is negative y.
const Art = (() => {
  'use strict';
  const { el, rect, wash, ink, shape, dot, dabs, glow, R, G, sprite, rgba, mix, dark, light, trace, finish, canvas } = Paint;

  const SNOW = '#f4f3fb', SNOWSH = '#b9bfe0', PINE = '#2f5b4c', LEAF = '#4f7f5c', BERRY = '#c22f35', GOLD = '#e8b04a', WOOD = '#9a6b4b', IRON = '#3b4050';

  // The three rabbits: same drawing, different coats and hats.
  const COATS = {
    easy: { fur: '#b9aca4', ear: '#93857f', cream: '#f7efe6', hat: '#c5443f', trim: '#f8ecd8', scarf: '#4f8464', stripe: '#f2e3bd' },
    medium: { fur: '#dd9a5b', ear: '#c27a3e', cream: '#fbeed9', hat: '#6b4d86', trim: '#f4e4f0', scarf: '#d9a02f', stripe: '#fff2d0' },
    hard: { fur: '#a9764f', ear: '#7f5233', cream: '#f6e7d2', hat: '#2f6b50', trim: '#f8ecd8', scarf: '#c2363a', stripe: '#fbe9cf' }
  };

  function bobbleHat(c, k, x, y, rot) {
    c.save(); c.translate(x, y); c.rotate(rot || 0);
    shape(c, [[-22, 0], [-21, -12], [-12, -23], [0, -26], [12, -23], [21, -12], [22, 0], [0, 3]], k.hat);
    for (let i = -2; i <= 2; i++) ink(c, [[i * 8, -2], [i * 6.4, -13], [i * 2.5, -23]], 1, { col: '#fff7e6', a: 0.35 });
    shape(c, rect(-25, -5, 50, 10, 5), k.trim, { pool: 0.2 });
    for (let i = -5; i <= 5; i++) ink(c, [[i * 4.3, -3], [i * 4.3 + 0.6, 3]], 1, { a: 0.3 });
    shape(c, el(0, -29, 8.5, 8, 0, 9), k.trim, { j: 1.8, pool: 0.25 });
    c.restore();
  }
  function scarfFront(c, k, x, y, w, tailX, fly) {
    const t = fly ? [[tailX, y], [tailX - 16, y - 2], [tailX - 32, y - 9], [tailX - 34, y + 3], [tailX - 16, y + 11], [tailX - 2, y + 9]] : [[tailX - 6, y + 2], [tailX + 6, y + 1], [tailX + 9, y + 16], [tailX + 8, y + 28], [tailX - 5, y + 28], [tailX - 5, y + 14]];
    shape(c, t, k.scarf);
    c.save(); trace(c, t); c.clip();
    for (let i = 0; i < 3; i++) { c.fillStyle = rgba(k.stripe, 0.85); if (fly) c.fillRect(tailX - 12 - i * 9, y - 14, 4, 30); else c.fillRect(tailX - 10, y + 9 + i * 7, 24, 3.4); }
    c.restore();
    const b = [[x - w, y - 5], [x, y - 1], [x + w, y - 5], [x + w + 1, y + 4], [x, y + 9], [x - w - 1, y + 4]];
    shape(c, b, k.scarf);
    c.save(); trace(c, b); c.clip(); c.fillStyle = rgba(k.stripe, 0.85); for (let i = -2; i <= 2; i++) c.fillRect(x + i * w * 0.42 - 2, y - 9, 4, 22); c.restore();
  }

  // dir: d (toward us), u (away), s (to the right). pose: 0 sitting, 1 mid-hop.
  function rabbit(c, key, dir, pose, scarf) {
    const k = COATS[key], hop = pose === 1;
    if (dir === 's') {
      shape(c, el(-31, hop ? -30 : -20, 9, 8.5, 0, 9), k.cream, { j: 1.6 });
      if (hop) { shape(c, el(-30, -9, 17, 6, 0.35), k.fur); shape(c, el(22, -13, 13, 5.5, -0.35), k.fur); }
      const body = hop ? [[-30, -20], [-28, -38], [-10, -48], [10, -48], [22, -34], [18, -18], [-6, -12]] : [[-29, -8], [-32, -27], [-19, -45], [3, -49], [18, -36], [18, -10], [-5, -3]];
      shape(c, body, k.fur);
      wash(c, hop ? el(4, -20, 14, 7, -0.2) : el(9, -20, 9, 13), k.cream, { edge: 0.1, a: 0.5 });
      dabs(c, body, 22, [-30, -46, 46, 40], [k.ear, light(k.fur, 0.4)], [2, 4.5], { rot: 0.5, asp: 0.25, a0: 0.2, a1: 0.5 });
      if (!hop) { shape(c, el(-12, -5, 17, 6.4), light(k.fur, 0.25)); shape(c, el(14, -7, 6.5, 8), k.fur); }
      if (scarf) scarfFront(c, k, 9, -47, 15, 0, hop);
      const hx = 14, hy = -66;
      shape(c, el(hx, hy, 25, 22, 0.05), k.fur);
      wash(c, el(hx + 15, hy + 8, 12, 10), k.cream, { edge: 0.12 });
      dot(c, hx + 9, hy - 3, 4.4, '#2b1f2a'); dot(c, hx + 10.4, hy - 4.8, 1.5, '#ffffff');
      wash(c, el(hx + 5, hy + 9, 5.5, 3.6), '#e58c80', { n: 1, a: 0.5, edge: 0, pool: 0 });
      shape(c, el(hx + 25.5, hy + 2.5, 3.6, 3, 0, 8), '#d8737a', { ink: 1.1 });
      ink(c, [[hx + 24, hy + 6], [hx + 21, hy + 11], [hx + 15, hy + 11]], 1.3);
      ink(c, [[hx + 20, hy + 5], [hx + 33, hy + 3]], 0.7, { a: 0.4 }); ink(c, [[hx + 20, hy + 7.5], [hx + 33, hy + 9]], 0.7, { a: 0.4 });
      const ear = hop ? [[hx - 4, hy - 18], [hx - 20, hy - 22], [hx - 38, hy - 14], [hx - 44, hy - 5], [hx - 34, hy - 1], [hx - 17, hy - 5]] : [[hx - 2, hy - 18], [hx - 14, hy - 15], [hx - 22, hy + 2], [hx - 21, hy + 20], [hx - 13, hy + 24], [hx - 6, hy + 12], [hx - 1, hy - 3]];
      shape(c, ear, k.ear);
      bobbleHat(c, k, hx + 1, hy - 16, -0.1);
      return;
    }
    const back = dir === 'u';
    const lift = hop ? -4 : 0;
    if (hop) { shape(c, el(-13, -3, 8, 9, 0.2), k.fur); shape(c, el(13, -3, 8, 9, -0.2), k.fur); }
    const body = [[-22, -7 + lift], [-26, -25 + lift], [-19, -43], [0, -49], [19, -43], [26, -25 + lift], [22, -7 + lift], [0, -2 + lift]];
    shape(c, body, k.fur);
    dabs(c, body, 24, [-26, -46, 52, 42], [k.ear, light(k.fur, 0.4)], [2, 4.5], { rot: 1.5, asp: 0.25, a0: 0.2, a1: 0.5 });
    if (!back) wash(c, el(0, -22 + lift, 14, 16), k.cream, { edge: 0.12 });
    if (!hop) { shape(c, el(-14, -4, 12, 6), light(k.fur, 0.3)); shape(c, el(14, -4, 12, 6), light(k.fur, 0.3)); }
    if (!back) { shape(c, el(-10, -30, 5, 7.5, hop ? 0.7 : -0.25), k.fur); shape(c, el(10, -30, 5, 7.5, hop ? -0.7 : 0.25), k.fur); }
    else shape(c, el(0, -15 + lift, 10, 9.5, 0, 9), k.cream, { j: 2 });
    if (scarf) scarfFront(c, k, 0, -47, 20, back ? -9 : 10, false);
    shape(c, [[-28, -66], [-24, -83], [0, -91], [24, -83], [28, -66], [20, -51], [0, -46], [-20, -51]], k.fur);
    if (!back) {
      wash(c, el(0, -57, 15, 10), k.cream, { edge: 0.12 });
      dabs(c, null, 12, [-24, -84, 48, 18], [k.ear, light(k.fur, 0.5)], [1.6, 3.6], { rot: 1.5, asp: 0.25, a0: 0.15, a1: 0.4 });
      for (const s of [-1, 1]) {
        dot(c, s * 12, -69, 4.7, '#2b1f2a'); dot(c, s * 12 + 1.5, -71, 1.6, '#ffffff');
        wash(c, el(s * 20, -60, 5.5, 3.6), '#e58c80', { n: 1, a: 0.55, edge: 0, pool: 0 });
        ink(c, [[s * 9, -57], [s * 24, -56]], 0.7, { a: 0.4 }); ink(c, [[s * 9, -55], [s * 23, -51]], 0.7, { a: 0.4 });
      }
      shape(c, [[-4, -63], [0, -64], [4, -63], [0, -58.5]], '#d8737a', { ink: 1.1 });
      ink(c, [[0, -58], [0, -55], [-5, -52]], 1.3); ink(c, [[0, -55], [5, -52]], 1.3);
    } else dabs(c, null, 16, [-22, -80, 44, 24], [k.ear, light(k.fur, 0.5)], [2, 4], { rot: 1.5, asp: 0.25, a0: 0.15, a1: 0.4 });
    for (const s of [-1, 1]) {
      const e = hop ? [[17, -84], [30, -86], [44, -78], [48, -68], [40, -65], [28, -70]] : [[17, -85], [30, -80], [37, -62], [37, -46], [30, -41], [24, -50], [22, -66]];
      shape(c, e.map(q => [q[0] * s, q[1]]), k.ear);
      if (!back && !hop) wash(c, el(s * 31, -56, 2.6, 10, s * -0.08), '#e2a596', { n: 1, a: 0.5, edge: 0, pool: 0 });
    }
    bobbleHat(c, k, 0, -82, 0.06);
  }

  function lantern(c, x, y, s, lit) {
    c.save(); c.translate(x, y); c.scale(s, s);
    if (lit !== false) glow(c, 0, 0, 26, '#ffd98a', 0.85);
    shape(c, rect(-8, -10, 16, 19, 3), '#ffd87a', { pool: 0.15, ink: 1.5 });
    dot(c, 0, 1, 4, '#fff6cf', 0.95); dot(c, 0, -2, 2.5, '#fffdf0', 1);
    ink(c, [[-3, -10], [-3, 9]], 1.1, { col: IRON }); ink(c, [[3, -10], [3, 9]], 1.1, { col: IRON });
    shape(c, [[-11, -10], [-5, -16], [5, -16], [11, -10], [0, -9]], IRON); shape(c, rect(-10, 8, 20, 5, 2), IRON);
    ink(c, [[-5, -16], [-4, -23], [4, -23], [5, -16]], 1.8, { col: IRON });
    c.restore();
  }

  // Mr. Pottlewick: tall, round in the middle, battered top hat with holly, walrus moustache, plum coat, lantern.
  const COAT = '#74456f', MUFF = '#dba23a', SKIN = '#f0bda0';
  function topHat(c, x, y, rot) {
    c.save(); c.translate(x, y); c.rotate(rot || 0);
    shape(c, [[-17, 0], [-18, -16], [-21, -33], [0, -36], [18, -31], [17, -15], [17, 0], [0, 3]], '#4a4560');
    shape(c, [[-18, -8], [0, -5], [18, -8], [17.5, 0], [0, 3], [-17.5, 0]], '#8e3140', { ink: 1.2 });
    shape(c, el(0, 1, 28, 6), '#4a4560');
    wash(c, [[-20, -33], [-8, -38], [8, -37], [18, -31], [6, -29], [-10, -29]], SNOW, { pool: 0.1 });
    shape(c, [[8, -6], [16, -14], [23, -12], [18, -4]], '#3f7a4f', { ink: 1.1 }); shape(c, [[8, -4], [14, 2], [22, 1], [17, -5]], '#3f7a4f', { ink: 1.1 });
    dot(c, 9, -6, 2.8, BERRY); dot(c, 12, -2.5, 2.6, '#d8453f'); dot(c, 8.2, -6.8, 0.9, '#ffffff', 0.8);
    c.restore();
  }
  function gardener(c, dir, step, cross) {
    const l = step === 1 ? 1 : step === 2 ? -1 : 0;
    if (dir === 's') {
      shape(c, el(-6 + l * 13, -6 - (l < 0 ? 3 : 0), 14, 7), '#3a3440'); shape(c, el(6 - l * 13, -6 - (l > 0 ? 3 : 0), 14, 7), '#453e4c');
      const coat = [[-15, -92], [-25, -62], [-29, -18], [0, -11], [27, -18], [27, -56], [14, -92], [0, -96]];
      shape(c, coat, COAT); ink(c, [[10, -90], [16, -56], [14, -16]], 1.4); ink(c, [[-20, -40], [-4, -37]], 1.4);
      dabs(c, coat, 16, [-28, -90, 56, 76], [dark(COAT, 0.3), light(COAT, 0.25)], [3, 7], { rot: 1.4, asp: 0.2, a0: 0.15, a1: 0.35 });
      shape(c, [[-15, -96], [0, -90], [15, -97], [15, -87], [0, -81], [-16, -87]], MUFF); shape(c, [[-13, -90], [-22, -76], [-30, -68], [-24, -62], [-12, -72], [-6, -84]], MUFF);
      shape(c, el(2, -112, 18, 18), SKIN); shape(c, el(-5, -111, 4, 5), SKIN, { ink: 1.2 });
      wash(c, el(9, -106, 6, 4), '#e58070', { n: 1, a: 0.6, edge: 0, pool: 0 });
      shape(c, el(20, -110, 7.5, 6.5), '#dd7d6d');
      shape(c, [[4, -104], [16, -106], [26, -100], [24, -93], [12, -94], [2, -90], [-1, -97]], '#fbf6ee', { pool: 0.2 });
      ink(c, [[8, -98], [18, -99]], 0.9, { a: 0.4 });
      dot(c, 12, -116, 2.4, '#2b1f2a'); ink(c, el(12, -116, 6, 6), 1.3, { closed: true, col: '#6d5130' }); ink(c, [[6, -117], [-5, -114]], 1.2, { col: '#6d5130' });
      ink(c, cross ? [[6, -127], [18, -120]] : [[6, -124], [17, -125]], 3.4, { col: '#f7f1e6', a: 1, flat: 1 });
      topHat(c, 1, -127, cross ? -0.1 : -0.05);
      if (cross) { shape(c, [[-8, -86], [2, -88], [14, -112], [24, -132], [15, -136], [4, -116]], COAT); shape(c, el(20, -138, 7, 7), '#8d5a3c'); }
      shape(c, [[-3, -86], [8, -88], [24, -74], [38, -72], [38, -62], [20, -62], [2, -70]], dark(COAT, 0.12)); shape(c, el(42, -67, 6.5, 6), '#8d5a3c');
      lantern(c, 44, -42, 0.95);
      return;
    }
    const back = dir === 'u';
    shape(c, el(-13, -6 - (l > 0 ? 7 : 0), 13, 8), '#3a3440'); shape(c, el(13, -6 - (l < 0 ? 7 : 0), 13, 8), '#3a3440');
    const coat = [[-18, -93], [-29, -62], [-34, -20], [0, -12], [34, -20], [29, -62], [18, -93], [0, -96]];
    if (back) lanternArm(c, -1);
    shape(c, coat, COAT);
    dabs(c, coat, 20, [-32, -92, 64, 78], [dark(COAT, 0.3), light(COAT, 0.25)], [3, 7], { rot: 1.5, asp: 0.2, a0: 0.15, a1: 0.35 });
    if (!back) {
      ink(c, [[0, -88], [1, -50], [0, -14]], 1.5);
      for (let i = 0; i < 4; i++) { dot(c, 6, -76 + i * 15, 2.7, '#8a6a2c'); dot(c, 5.4, -76.6 + i * 15, 1.8, GOLD); }
      shape(c, [[-27, -46], [-11, -45], [-12, -30], [-27, -31]], dark(COAT, 0.1), { ink: 1.2 });
      shape(c, [[-22, -47], [-20, -58], [-16, -47]], '#e2813a', { ink: 1.1 }); ink(c, [[-20, -58], [-23, -65]], 2, { col: LEAF, a: 1 }); ink(c, [[-20, -58], [-17, -66]], 2, { col: LEAF, a: 1 });
    } else { ink(c, [[0, -60], [1, -14]], 1.5); shape(c, rect(-14, -58, 28, 7, 3), dark(COAT, 0.15), { ink: 1.2 }); }
    // free arm
    if (cross) { shape(c, [[-18, -88], [-30, -92], [-42, -114], [-37, -122], [-26, -104], [-14, -84]], COAT); shape(c, el(-41, -124, 7, 7), '#8d5a3c'); }
    else { const s = back ? 1 : -1; shape(c, [[17 * s, -88], [30 * s, -76], [37 * s, -52], [28 * s, -48], [20 * s, -66]], COAT); shape(c, el(34 * s, -46, 6.5, 7), '#8d5a3c'); }
    shape(c, [[-18, -97], [0, -91], [18, -97], [18, -87], [0, -80], [-18, -87]], MUFF);
    if (!back) shape(c, [[-12, -87], [-3, -85], [-3, -66], [-7, -60], [-14, -62]], MUFF);
    shape(c, el(-19, -112, 4, 5.5), SKIN, { ink: 1.2 }); shape(c, el(19, -112, 4, 5.5), SKIN, { ink: 1.2 });
    shape(c, el(0, -112, 19, 18), SKIN);
    if (back) { wash(c, [[-19, -114], [-17, -100], [0, -95], [17, -100], [19, -114], [0, -118]], '#efe8df', { pool: 0.25 }); }
    else {
      wash(c, el(-13, -106, 5, 4), '#e58070', { n: 1, a: 0.6, edge: 0, pool: 0 }); wash(c, el(13, -106, 5, 4), '#e58070', { n: 1, a: 0.6, edge: 0, pool: 0 });
      if (cross) shape(c, el(0, -93, 5, 4.5), '#7a2f38', { ink: 1.2 });
      for (const s of [-1, 1]) {
        shape(c, [[0, -104], [s * 9, -106], [s * 20, -100], [s * 25, -92], [s * 17, -92], [s * 8, -95], [0, -98]], '#fbf6ee', { pool: 0.2 });
        dot(c, s * 8, -115, 2.4, '#2b1f2a'); ink(c, el(s * 8, -115, 6, 6), 1.3, { closed: true, col: '#6d5130' });
        ink(c, cross ? [[s * 3, -120], [s * 14, -126]] : [[s * 3, -124], [s * 13, -123]], 3.4, { col: '#f7f1e6', a: 1, flat: 1 });
      }
      shape(c, el(0, -108, 7.5, 6.5), '#dd7d6d');
    }
    topHat(c, 0, -126, back ? 0.05 : -0.05);
    if (!back) lanternArm(c, 1);
    function lanternArm(c, s) {
      shape(c, [[16 * s, -88], [29 * s, -80], [42 * s, -64], [36 * s, -57], [24 * s, -66]], COAT); shape(c, el(41 * s, -58, 6.5, 6), '#8d5a3c'); lantern(c, 42 * s, -34, 0.95);
    }
  }

  // Figgy the cat: smoky grey with a red collar and a gold bell.
  const FUR = '#7f8aa6', FURD = '#566081';
  function catFace(c, x, y, s, eyes) {
    c.save(); c.translate(x, y); c.scale(s, s);
    for (const q of [-1, 1]) { shape(c, [[q * 5, -13], [q * 15, -25], [q * 17, -8]], FUR); wash(c, [[q * 9, -13], [q * 14, -20], [q * 14, -10]], '#e2a2a0', { n: 1, edge: 0, pool: 0 }); }
    shape(c, el(0, 0, 18, 15), FUR); wash(c, el(0, 6, 9, 7), '#f1ece8', { edge: 0.1 });
    for (const q of [-6, 0, 6]) ink(c, [[q, -14], [q * 0.8, -7]], 2.4, { col: FURD, a: 0.8 });
    if (eyes === 'shut') for (const q of [-1, 1]) ink(c, [[q * 11, -1], [q * 7.5, 2], [q * 4, -1]], 1.8);
    else for (const q of [-1, 1]) { shape(c, el(q * 7.5, -1, 4.6, 4.8), '#e8d14a', { ink: 1.2, pool: 0.1 }); c.fillStyle = '#231a28'; c.beginPath(); c.ellipse(q * 7.5, -1, 1.6, 4, 0, 0, 7); c.fill(); }
    shape(c, [[-2.6, 3.6], [2.6, 3.6], [0, 6.4]], '#d8737a', { ink: 0.9 }); ink(c, [[-4, 9.4], [0, 7], [4, 9.4]], 1.2);
    for (const q of [-1, 1]) { ink(c, [[q * 8, 5], [q * 23, 3]], 0.8, { a: 0.45 }); ink(c, [[q * 8, 7], [q * 22, 9]], 0.8, { a: 0.45 }); }
    c.restore();
  }
  function cushion(c) {
    shape(c, [[-40, -8], [-36, -20], [0, -25], [36, -20], [40, -8], [30, 2], [0, 4], [-30, 2]], '#a8323c'); shape(c, el(0, -14, 31, 9), '#c4545a', { ink: 1.1 });
    for (const s of [-1, 1]) { shape(c, el(s * 40, -6, 4.5, 4.5), GOLD, { ink: 1.1 }); }
  }
  function cat(c, pose) {
    if (pose === 'sleep') {
      cushion(c);
      const b = [[-26, -18], [-24, -38], [0, -48], [25, -40], [31, -22], [18, -12], [-10, -11]]; shape(c, b, FUR);
      for (let i = 0; i < 4; i++) ink(c, [[-4 + i * 9, -45 + i * 2], [2 + i * 8, -34], [0 + i * 8, -26]], 3.4, { col: FURD, a: 0.65 });
      ink(c, [[29, -24], [22, -11], [2, -8], [-8, -11]], 10, { col: '#4b3644', flat: 1, a: 0.9 }); ink(c, [[29, -24], [22, -11], [2, -8], [-8, -11]], 7, { col: FUR, flat: 1, a: 1 });
      catFace(c, -20, -24, 0.95, 'shut'); return;
    }
    const leg = (x, y, r) => shape(c, el(x, y, 5.5, 11, r), FUR);
    if (pose === 's0' || pose === 's1') {
      const a = pose === 's0' ? 1 : -1;
      ink(c, [[-26, -32], [-42, -40], [-46, -58], [-38, -68]], 10, { flat: 1 }); ink(c, [[-26, -32], [-42, -40], [-46, -58], [-38, -68]], 7, { col: FUR, flat: 1, a: 1 });
      leg(-20 - a * 9, -10, a * 0.7); leg(16 + a * 9, -10, -a * 0.7);
      const b = [[-28, -26], [-22, -42], [4, -43], [24, -40], [26, -24], [4, -17], [-20, -17]]; shape(c, b, FUR);
      for (let i = 0; i < 5; i++) ink(c, [[-18 + i * 8, -42], [-17 + i * 8, -30]], 3.2, { col: FURD, a: 0.65 });
      leg(-16 + a * 8, -9, -a * 0.6); leg(12 - a * 8, -9, a * 0.6);
      shape(c, el(22, -34, 6, 12, 0.3), BERRY, { ink: 1.1 }); catFace(c, 30, -46, 0.98, 'open'); shape(c, el(25, -29, 4, 4), GOLD, { ink: 1 }); return;
    }
    const back = pose === 'u';
    if (back) { leg(-10, -8, 0.1); leg(10, -8, -0.1); shape(c, [[-18, -10], [-20, -30], [0, -44], [20, -30], [18, -10], [0, -5]], FUR); catFaceBack(); ink(c, [[0, -20], [10, -34], [6, -58], [16, -68]], 10, { flat: 1 }); ink(c, [[0, -20], [10, -34], [6, -58], [16, -68]], 7, { col: FUR, flat: 1, a: 1 }); return; }
    ink(c, [[12, -30], [28, -44], [24, -64]], 10, { flat: 1 }); ink(c, [[12, -30], [28, -44], [24, -64]], 7, { col: FUR, flat: 1, a: 1 });
    shape(c, [[-18, -10], [-20, -30], [0, -42], [20, -30], [18, -10], [0, -5]], FUR); wash(c, el(0, -20, 9, 11), '#f1ece8', { edge: 0.1 }); leg(-9, -8, 0.05); leg(9, -8, -0.05);
    shape(c, el(0, -36, 15, 5), BERRY, { ink: 1.1 }); catFace(c, 0, -50, 1.05, 'open'); shape(c, el(0, -32, 4, 4), GOLD, { ink: 1 });
    function catFaceBack() { for (const q of [-1, 1]) shape(c, [[q * 5, -60], [q * 15, -73], [q * 17, -55]], FURD); shape(c, el(0, -48, 18, 15), FUR); for (const q of [-6, 0, 6]) ink(c, [[q, -62], [q * 0.8, -50]], 2.4, { col: FURD, a: 0.8 }); }
  }

  function apple(c, s) {
    c.save(); c.scale(s || 1, s || 1);
    shape(c, [[0, -30], [-10, -34], [-20, -27], [-20, -12], [-10, -1], [0, -3], [10, -1], [20, -12], [20, -27], [10, -34]], '#cc2b30', { deep: 0.35 });
    wash(c, el(-9, -22, 4.5, 6.5, 0.4), '#ffd9cc', { n: 2, a: 0.5, edge: 0, pool: 0 }); wash(c, el(6, -10, 9, 6), '#e8a23c', { n: 1, a: 0.28, edge: 0, pool: 0 });
    ink(c, [[0, -30], [1, -38], [5, -42]], 2.8, { col: '#5a3a26', a: 1 }); shape(c, [[3, -37], [12, -45], [22, -42], [14, -35]], '#4c8a52', { ink: 1.2 });
    c.restore();
  }
  function key(c) {
    c.save(); c.translate(0, -18); c.rotate(-0.5);
    for (const [w, col] of [[10, '#5b4020'], [6.5, GOLD]]) { ink(c, el(-13, 0, 9, 9), w, { closed: true, col, a: 1, flat: 1 }); ink(c, [[-4, 0], [22, 0]], w, { col, a: 1, flat: 1 }); ink(c, [[21, 0], [21, 10]], w, { col, a: 1, flat: 1 }); ink(c, [[12, 0], [12, 8]], w, { col, a: 1, flat: 1 }); }
    ink(c, [[-18, -5], [-13, -9.4], [-7, -7]], 1.6, { col: '#fff3c9', a: 0.9 });
    shape(c, [[-22, 2], [-30, 9], [-26, 15], [-18, 9]], BERRY, { ink: 1 }); shape(c, [[-20, 5], [-20, 17], [-13, 18], [-14, 8]], BERRY, { ink: 1 });
    c.restore();
  }
  function wateringCan(c) {
    const col = '#4b8a86';
    ink(c, [[28, -56], [50, -50], [48, -22], [28, -14]], 9, { flat: 1, a: 1 }); ink(c, [[28, -56], [50, -50], [48, -22], [28, -14]], 5.5, { col, flat: 1, a: 1 });
    shape(c, [[-28, -20], [-46, -50], [-52, -60], [-44, -65], [-36, -52], [-24, -36]], col);
    shape(c, [[-60, -62], [-44, -73], [-39, -64], [-54, -52]], dark(col, 0.1));
    const b = [[-32, -52], [-34, -26], [-32, -6], [0, 0], [32, -6], [34, -26], [32, -52], [0, -46]]; shape(c, b, col);
    ink(c, [[-33, -38], [0, -31], [33, -38]], 1.4, { a: 0.6 }); ink(c, [[-33, -14], [0, -7], [33, -14]], 1.4, { a: 0.6 });
    wash(c, el(-15, -26, 4, 13, 0.05), '#e6fbf2', { n: 2, a: 0.35, edge: 0, pool: 0 });
    shape(c, [[-6, -28], [0, -33], [6, -28], [0, -18]], '#f1d9a2', { ink: 1 });
    wash(c, [[-34, -54], [-20, -50], [0, -47], [-6, -42], [-20, -43], [-32, -46]], SNOW, { pool: 0.1, edge: 0.25 });
  }
  function wateringCanBack(c) { shape(c, el(0, -53, 33, 10), '#23413f', { pool: 0.6 }); }
  function pot(c, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s, s); const t = '#cf7449';
    shape(c, [[-20, -36], [-16, -12], [-13, -2], [0, 0], [13, -2], [16, -12], [20, -36], [0, -33]], t); shape(c, rect(-24, -48, 48, 14, 4), light(t, 0.12));
    wash(c, el(-9, -18, 3, 10, 0.1), '#ffe2c8', { n: 1, a: 0.5, edge: 0, pool: 0 });
    wash(c, [[-24, -46], [-16, -55], [0, -58], [16, -54], [24, -46], [8, -43], [-8, -44]], SNOW, { pool: 0.12, edge: 0.3 }); c.restore();
  }
  function pots(c) { pot(c, -25, -8, 0.86); pot(c, 27, -9, 0.8); pot(c, 1, 2, 1.06); }
  function cabbage(c, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s, s);
    for (const [a, r] of [[-2.5, 1], [-0.6, 1], [3.6, 0.95], [0.5, 0.95], [1.6, 0.9]]) {
      const cx = Math.cos(a) * 14, cy = -15 + Math.sin(a) * 8; shape(c, el(cx, cy, 14 * r, 11 * r, a * 0.3, 9), '#7fa98a', { j: 2.4 });
    }
    shape(c, el(0, -20, 15, 13, 0, 10), '#a9cc9c', { j: 1.6 });
    ink(c, [[-10, -14], [-3, -24], [6, -30]], 1.3, { col: '#4f7a58', a: 0.7 }); ink(c, [[0, -9], [3, -20], [10, -26]], 1.2, { col: '#4f7a58', a: 0.6 }); ink(c, [[-14, -8], [-20, -14]], 1.1, { col: '#4f7a58', a: 0.6 });
    wash(c, [[-11, -28], [0, -35], [11, -28], [4, -26], [-4, -27]], SNOW, { pool: 0.1, edge: 0.25 }); c.restore();
  }
  function cabbages(c) { cabbage(c, -2, -22, 0.95); cabbage(c, -26, -4, 1.02); cabbage(c, 25, -4, 1.02); cabbage(c, 0, 4, 0.92); }

  function fir(c, s, lights) {
    c.save(); c.scale(s, s);
    shape(c, rect(-7, -20, 14, 20, 3), WOOD);
    const tiers = [[46, -16, -72], [38, -52, -106], [29, -88, -138], [18, -118, -164]];
    for (const [w, y0, y1] of tiers) {
      const p = [[0, y1], [-w * 0.45, (y0 + y1) / 2 - 2], [-w, y0 - 3], [-w * 0.55, y0 + 3], [-w * 0.2, y0 - 2], [w * 0.2, y0 + 4], [w * 0.6, y0], [w, y0 - 4], [w * 0.45, (y0 + y1) / 2 - 2]];
      shape(c, p, PINE); dabs(c, p, 26, [-w, y1, w * 2, y0 - y1], ['#1f4a3e', '#4f8a63', '#2f6a55'], [3, 8], { rot: 1.2, asp: 0.22 });
      wash(c, [[-w * 0.95, y0 - 5], [-w * 0.5, (y0 + y1) / 2 - 6], [-w * 0.3, (y0 + y1) / 2 + 3], [-w * 0.6, y0 - 6]], SNOW, { pool: 0.1, edge: 0.25 });
      wash(c, [[w * 0.3, (y0 + y1) / 2 - 8], [w * 0.75, y0 - 10], [w * 0.92, y0 - 5], [w * 0.45, (y0 + y1) / 2 + 2]], SNOW, { pool: 0.1, edge: 0.25 });
    }
    if (lights) {
      const cols = ['#ffd46b', '#ff7d5e', '#ffe9a8', '#ffb84a'];
      [[-24, -26], [4, -22], [27, -30], [-12, -48], [16, -52], [-20, -66], [22, -72], [-2, -80], [-12, -98], [13, -104], [0, -124], [-7, -138]].forEach((q, i) => { glow(c, q[0], q[1], 9, cols[i % 4], 0.75); dot(c, q[0], q[1], 2.7, '#fff4cc'); });
      const st = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 5 : 12; st.push([Math.cos(a) * r, -168 + Math.sin(a) * r]); }
      glow(c, 0, -168, 24, '#ffd98a', 0.8); poly(c, st, '#ffd45e');
    }
    c.restore();
  }
  function poly(c, p, col) { c.beginPath(); p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); c.fillStyle = rgba(col, 1); c.fill(); c.strokeStyle = 'rgba(120,80,30,.7)'; c.lineWidth = 1.2; c.lineJoin = 'round'; c.stroke(); }
  function lampPost(c) {
    wash(c, el(0, -2, 20, 7), SNOW, { edge: 0.3 });
    shape(c, [[-9, 0], [-7, -10], [-4, -16], [-3.4, -90], [3.4, -90], [4, -16], [7, -10], [9, 0]], IRON);
    shape(c, [[-13, -96], [-9, -90], [9, -90], [13, -96], [16, -124], [-16, -124]], '#ffdc85', { pool: 0.12, ink: 1.8 });
    glow(c, 0, -108, 30, '#ffe2a0', 0.9); dot(c, 0, -106, 5, '#fffbe2');
    ink(c, [[-5, -92], [-6, -123]], 1.5, { col: IRON }); ink(c, [[5, -92], [6, -123]], 1.5, { col: IRON });
    shape(c, [[-20, -124], [-8, -136], [8, -136], [20, -124], [0, -122]], IRON); wash(c, [[-19, -127], [-9, -139], [0, -143], [10, -138], [19, -127], [4, -130]], SNOW, { pool: 0.1, edge: 0.3 });
    ink(c, el(0, -74, 11, 11), 7, { closed: true, col: '#2f6a50', a: 1, flat: 1 }); for (let i = 0; i < 6; i++) dot(c, Math.cos(i) * 11, -74 + Math.sin(i) * 11, 1.8, BERRY);
    shape(c, [[0, -63], [-10, -68], [-11, -57]], BERRY, { ink: 1.1 }); shape(c, [[0, -63], [10, -68], [11, -57]], BERRY, { ink: 1.1 });
  }
  function robinBird(c, s, flap) {
    c.save(); c.scale(s, s);
    ink(c, [[-3, 0], [-3, -7]], 1.8, { col: '#6b4a35', a: 1 }); ink(c, [[4, 0], [4, -7]], 1.8, { col: '#6b4a35', a: 1 });
    shape(c, [[-14, -18], [-30, -24], [-32, -17], [-16, -10]], '#7a6350');
    const b = [[-17, -18], [-12, -32], [2, -38], [15, -31], [18, -18], [9, -6], [-8, -6]]; shape(c, b, '#8b7460');
    wash(c, [[2, -34], [14, -29], [18, -18], [10, -8], [0, -10], [0, -22]], '#d8502f', { edge: 0.2 }); wash(c, el(2, -8, 8, 4), '#f7ead8', { edge: 0.1 });
    if (flap) shape(c, [[-4, -24], [-20, -46], [-30, -42], [-16, -20]], '#6d5645'); else shape(c, [[-3, -26], [-15, -22], [-18, -12], [-6, -14]], '#6d5645');
    dot(c, 8, -29, 2.3, '#231a22'); dot(c, 8.7, -29.8, 0.8, '#ffffff'); shape(c, [[16, -28], [24, -25], [16, -23]], '#d9a441', { ink: 1 });
    c.restore();
  }
  function robinPost(c) {
    wash(c, el(0, -2, 26, 8), SNOW, { edge: 0.3 });
    shape(c, [[-20, 0], [-17, -9], [17, -9], [20, 0], [0, 3]], '#a39fae'); shape(c, [[-8, -8], [-6, -38], [6, -38], [8, -8]], '#b5b0be'); shape(c, el(0, -41, 28, 8), '#b5b0be'); wash(c, el(0, -44, 24, 5), SNOW, { edge: 0.25, pool: 0.1 });
  }
  function snowman(c, scarf) {
    ink(c, [[-24, -52], [-44, -64], [-52, -78]], 3.6, { col: '#6b4a35', a: 1 }); ink(c, [[-44, -64], [-55, -64]], 2.4, { col: '#6b4a35', a: 1 }); ink(c, [[24, -52], [44, -60], [50, -76]], 3.6, { col: '#6b4a35', a: 1 }); ink(c, [[44, -60], [55, -58]], 2.4, { col: '#6b4a35', a: 1 });
    shape(c, el(0, -24, 36, 27), '#f3f2fc', { deep: 0.3, pool: 0.3 }); shape(c, el(0, -58, 26, 22), '#f3f2fc', { deep: 0.3, pool: 0.25 }); shape(c, el(0, -88, 20, 18), '#f6f5fd', { deep: 0.3, pool: 0.2 });
    for (const y of [-66, -54, -30]) dot(c, 0, y, 2.9, '#3a3342');
    dot(c, -7, -92, 2.7, '#2f2938'); dot(c, 7, -92, 2.7, '#2f2938'); shape(c, [[0, -89], [15, -83], [0, -83]], '#e2813a', { ink: 1.2 });
    for (let i = -2; i <= 2; i++) dot(c, i * 4, -79 + Math.abs(i) * -1.4 + 2, 1.3, '#2f2938');
    shape(c, [[-22, -103], [-20, -110], [20, -110], [22, -103], [0, -99]], '#8a5b3a'); shape(c, [[-14, -108], [-15, -125], [15, -125], [14, -108]], '#8a5b3a'); wash(c, [[-15, -124], [0, -130], [15, -124], [0, -121]], SNOW, { edge: 0.2 });
    if (scarf) scarfFront(c, COATS.hard, 0, -73, 20, 11, false);
  }
  function scarfIcon(c) { c.save(); c.translate(0, -8); scarfFront(c, COATS.hard, 0, -26, 22, 10, false); c.restore(); }

  function gate(c, open, lock) {
    const w = '#a87850';
    for (const s of [-1, 1]) { shape(c, rect(s * 43 - 7, -74, 14, 74, 3), dark(w, 0.15)); wash(c, el(s * 43, -75, 10, 5), SNOW, { edge: 0.3 }); }
    if (open) { shape(c, [[-36, -58], [-26, -52], [-26, 2], [-36, -4]], w); ink(c, [[-31, -54], [-31, 0]], 1.3); return; }
    for (let i = -2; i <= 2; i++) shape(c, [[i * 14 - 5.5, -3], [i * 14 - 5.5, -56 - (2 - Math.abs(i)) * 4], [i * 14, -65 - (2 - Math.abs(i)) * 4], [i * 14 + 5.5, -56 - (2 - Math.abs(i)) * 4], [i * 14 + 5.5, -3]], w);
    shape(c, rect(-37, -48, 74, 8, 2), light(w, 0.1)); shape(c, rect(-37, -18, 74, 8, 2), light(w, 0.1));
    if (lock) { ink(c, [[-7, -34], [-7, -45], [0, -50], [7, -45], [7, -34]], 4.4, { col: '#6d5130', a: 1, flat: 1 }); shape(c, [[0, -14], [-13, -26], [-11, -36], [0, -33], [11, -36], [13, -26]], GOLD); dot(c, 0, -28, 2.8, '#4a3420'); c.fillStyle = '#4a3420'; c.fillRect(-1.2, -28, 2.4, 7); }
  }

  // Clipped hedge; n = which neighbours are also hedge (1 up, 2 right, 4 down, 8 left).
  const HH = 34;
  // Outline of a square with arms reaching to the joined sides, in many short steps so it paints as one mass.
  function plus(x0, x1, y0, y1, n, ext, yb) {
    const u = n & 1, r = n & 2, d = n & 4, l = n & 8, q = [];
    q.push([x0, y0]); if (u) q.push([x0, y0 - ext], [x1, y0 - ext]); q.push([x1, y0]);
    if (r) q.push([100 + 3, y0], [100 + 3, y1]); q.push([x1, y1]);
    if (d) q.push([x1, yb], [x0, yb]); q.push([x0, y1]);
    if (l) q.push([-3, y1], [-3, y0]);
    const out = [];
    for (let i = 0; i < q.length; i++) {
      const a = q[i], b = q[(i + 1) % q.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.round(L / 13));
      for (let k = 0; k < m; k++) out.push([a[0] + (b[0] - a[0]) * k / m, a[1] + (b[1] - a[1]) * k / m]);
    }
    return out;
  }
  function hedge(c, n) {
    const u = n & 1, r = n & 2, d = n & 4, l = n & 8, x0 = l ? -2 : 5, x1 = r ? 102 : 95, top = -HH + 4, fy = 64;
    const green = ['#2c5446', '#3c6b52', '#5b8a63', '#22463c', '#4a7a58'];
    if (!d) {
      const f = [[x0, fy - 12], [30, fy - 12], [70, fy - 12], [x1, fy - 12], [x1, 80], [x1 - (r ? 0 : 3), 97], [75, 99], [50, 97], [25, 99], [x0 + (l ? 0 : 3), 97], [x0, 80]];
      wash(c, f, '#35604e', { edge: 0.4, j: 1.4, deep: 0.6, pool: 0.6 });
      dabs(c, f, 80, [x0, fy - 8, x1 - x0, 42], green, [3, 6.5], { asp: 0.5, a0: 0.4, a1: 0.9 });
      for (let i = 0; i < 4; i++) dot(c, R(x0 + 10, x1 - 10), R(fy + 8, 92), 2.3, BERRY, 0.9);
      ink(c, [[x0 + (l ? 0 : 3), 98], [25, 100], [50, 98], [75, 100], [x1 - (r ? 0 : 3), 98]], 1.7, { flat: 1 });
      if (!l) ink(c, [[x0, fy - 6], [x0 - 1, 80], [x0 + 3, 97]], 1.6); if (!r) ink(c, [[x1, fy - 6], [x1 + 1, 80], [x1 - 3, 97]], 1.6);
    }
    const leaf = plus(5, 95, top, fy, n, 12, 72);
    c.save(); trace(c, leaf); c.clip();
    c.fillStyle = '#497a5d'; c.fillRect(-10, -60, 130, 170);
    dabs(c, null, 110, [-6, -50, 114, 160], green, [3, 6.5], { asp: 0.5, a0: 0.4, a1: 0.85 }); c.restore();
    // snow lies on top in a soft heap and leaves a leafy rim
    const s = Paint.jit(plus(24, 76, top + 17, fy - 15, n, 34, 94), 2.6);
    for (let i = 0; i < 3; i++) { trace(c, Paint.jit(s, 1.2)); c.fillStyle = rgba(SNOW, 0.66); c.fill(); }
    c.save(); trace(c, s); c.clip();
    const g = c.createLinearGradient(0, top, 0, fy); g.addColorStop(0, rgba(SNOWSH, 0)); g.addColorStop(0.55, rgba(SNOWSH, 0.1)); g.addColorStop(1, rgba(SNOWSH, d ? 0.1 : 0.8)); c.fillStyle = g; c.fillRect(-10, -60, 130, d ? 124 + 60 : 180);
    const h = c.createLinearGradient(0, 0, 100, 0); h.addColorStop(l ? 0 : 0.5, rgba(SNOWSH, 0)); h.addColorStop(1, rgba(SNOWSH, r ? 0 : 0.35)); c.fillStyle = h; c.fillRect(-10, -60, 130, 180);
    c.restore();
    dabs(c, s, 12, [10, top, 80, 90], green, [2.5, 5], { asp: 0.5, a0: 0.5, a1: 0.85 });
    // light flecks of snow caught on the leaves
    dabs(c, leaf, 16, [2, top, 96, d ? 100 : 60], [SNOW], [1.6, 4], { asp: 0.6, a0: 0.5, a1: 0.9 });
    const I = (p, w) => ink(c, p, w || 1.6, { flat: 1 });
    if (!u) I([[l ? -2 : 5, top], [35, top - 1], [65, top + 1], [r ? 102 : 95, top]]); else { if (l) I([[-2, top], [5, top - 1], [5, top - 12]]); if (r) I([[102, top], [95, top - 1], [95, top - 12]]); }
    if (!l) I([[5, u ? top - 12 : top], [4, 15], [5, d ? 72 : fy]]); else if (d) I([[4, fy], [5, 72]]);
    if (!r) I([[95, u ? top - 12 : top], [96, 15], [95, d ? 72 : fy]]); else if (d) I([[96, fy], [95, 72]]);
  }

  // ---- little pictures for the riddles ----
  function bell(c) {
    shape(c, [[-22, -8], [-17, -20], [-15, -38], [0, -50], [15, -38], [17, -20], [22, -8], [0, -3]], GOLD); shape(c, el(0, -3, 6, 6), '#b07f2c'); ink(c, [[-18, -15], [0, -10], [18, -15]], 1.3);
    wash(c, el(-7, -32, 3, 8, 0.2), '#fff6d8', { n: 1, a: 0.6, edge: 0, pool: 0 }); shape(c, [[0, -50], [-15, -60], [-16, -46]], BERRY); shape(c, [[0, -50], [15, -60], [16, -46]], BERRY); dot(c, 0, -50, 3.6, BERRY);
  }
  function mitten(c) {
    for (const s of [-1, 1]) { c.save(); c.translate(s * 15, 0); c.rotate(s * 0.14); c.scale(s, 1); shape(c, [[-12, -16], [-13, -36], [-4, -50], [8, -46], [11, -32], [20, -34], [22, -26], [11, -16]], BERRY); shape(c, rect(-14, -17, 27, 13, 4), '#f8ecd8'); ink(c, [[-7, -34], [0, -28], [6, -34]], 2, { col: '#f8ecd8', a: 1 }); c.restore(); }
  }
  function candle(c) {
    glow(c, 0, -54, 26, '#ffd98a', 0.9); shape(c, el(0, -4, 25, 7), GOLD); shape(c, rect(-9, -40, 18, 36, 3), '#f7efe0'); shape(c, [[-9, -40], [-4, -36], [-4, -24], [-9, -22]], '#fffaf0', { ink: 1 });
    ink(c, [[0, -40], [0, -45]], 1.6); shape(c, [[0, -63], [6, -52], [3, -45], [-3, -45], [-6, -52]], '#f6a23a', { ink: 1.1 }); dot(c, 0, -49, 2.4, '#fff6c8');
  }
  function snowflake(c) { c.save(); c.translate(0, -30); for (let i = 0; i < 6; i++) { c.save(); c.rotate(i * Math.PI / 3); ink(c, [[0, 0], [0, -27]], 3.4, { col: '#6f8fc4', a: 1, flat: 1 }); ink(c, [[-8, -24], [0, -16], [8, -24]], 2.8, { col: '#6f8fc4', a: 1, flat: 1 }); ink(c, [[-6, -13], [0, -7], [6, -13]], 2.4, { col: '#6f8fc4', a: 1, flat: 1 }); c.restore(); } c.restore(); }
  function icicle(c) { shape(c, rect(-28, -62, 56, 9, 3), WOOD); for (const [x, h, w] of [[-18, 30, 6], [0, 52, 8], [17, 36, 6.5]]) shape(c, [[x - w, -52], [x + w, -52], [x + w * 0.4, -52 + h * 0.6], [x, -52 + h], [x - w * 0.5, -52 + h * 0.55]], '#bfdcf0'); wash(c, [[-29, -62], [0, -68], [29, -62], [10, -57], [-12, -57]], SNOW, { edge: 0.3 }); }
  function stocking(c, torn) {
    shape(c, [[-12, -56], [-12, -28], [-16, -16], [-12, -4], [2, -1], [22, -4], [28, -13], [22, -21], [10, -24], [11, -56]], BERRY); shape(c, rect(-16, -66, 32, 14, 5), '#f8ecd8');
    shape(c, [[16, -21], [22, -21], [28, -13], [22, -4], [14, -3]], '#2f6b50', { ink: 1.2 }); shape(c, [[-12, -24], [-16, -15], [-12, -5], [-4, -10], [-5, -20]], '#2f6b50', { ink: 1.2 });
    for (const y of [-46, -36]) ink(c, [[-10, y], [0, y + 3], [9, y]], 2, { col: '#f8ecd8', a: 0.9 });
    if (torn) { shape(c, [[13, -14], [20, -16], [27, -14], [24, -9], [28, -5], [19, -4], [14, -7]], '#3a2230', { ink: 1.2, pool: 0.1 }); ink(c, [[12, -16], [16, -20]], 1.4, { col: '#f8ecd8', a: 1 }); }
    ink(c, [[-12, -65], [-17, -74], [-10, -76], [-7, -66]], 2, { col: BERRY, a: 1 });
  }
  const cabbageOne = c => cabbage(c, 0, 0, 1.35), firSmall = c => fir(c, 0.38, true), snowmanSmall = c => { c.scale(0.5, 0.5); snowman(c, true); };
  const PIC = { bell, mitten, candle, snowflake, icicle, stocking, apple: c => apple(c, 1.25), tree: firSmall, cabbage: cabbageOne, snowman: snowmanSmall };
  function heart(c) { shape(c, [[0, -4], [-17, -20], [-18, -34], [-8, -39], [0, -31], [8, -39], [18, -34], [17, -20]], '#cf3238', { deep: 0.3 }); wash(c, el(-9, -30, 3.6, 4.6, 0.5), '#ffe0d8', { n: 2, a: 0.6, edge: 0, pool: 0 }); }
  function starShape(c, fill) {
    const p = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 12.5 : 26; p.push([Math.cos(a) * r, -27 + Math.sin(a) * r]); }
    const path = () => { c.beginPath(); p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); };
    path(); c.fillStyle = '#e4d8c4'; c.fill();
    if (fill > 0) { c.save(); path(); c.clip(); c.beginPath(); c.rect(-30, -60, fill >= 1 ? 60 : 30, 70); c.clip(); c.fillStyle = '#f0b73e'; c.fillRect(-30, -60, 60, 70); const g = c.createRadialGradient(-8, -36, 2, 0, -26, 30); g.addColorStop(0, 'rgba(255,248,210,.9)'); g.addColorStop(1, 'rgba(205,120,30,.4)'); c.fillStyle = g; c.fillRect(-30, -60, 60, 70); c.restore(); }
    path(); c.strokeStyle = 'rgba(90,60,40,.85)'; c.lineWidth = 2.2; c.lineJoin = 'round'; c.stroke();
  }
  // A picture as a data URL for the page's own <img> tags. Box is in garden units.
  function pic(fn, w, h, ax, ay, k) { return sprite(w, h, ax, ay, k || 2, fn).cv.toDataURL(); }

  // ---- build every sprite once ----
  let S = {};
  const K = 1.5;
  function* build() {
    Paint.textures(); Paint.seed(21);
    S.hedge = [];
    for (let n = 0; n < 16; n++) { S.hedge[n] = [0, 1].map(() => sprite(112, 150, 6, 42, K, c => hedge(c, n), { bloom: 0.1 })); if (n % 4 === 3) yield; }
    S.fir = sprite(150, 210, 75, 200, K, c => fir(c, 1, true)); S.firPlain = sprite(120, 190, 60, 184, K, c => fir(c, 1, false)); yield;
    S.lamp = sprite(90, 165, 45, 155, K, lampPost); S.robinPost = sprite(80, 70, 40, 62, K, robinPost); S.robin = sprite(80, 60, 40, 54, K, c => robinBird(c, 1)); S.robinFly = sprite(80, 70, 40, 60, K, c => robinBird(c, 1, true)); yield;
    S.snowman = [0, 1].map(i => sprite(130, 150, 65, 140, K, c => snowman(c, !!i))); yield;
    S.can = sprite(130, 100, 68, 90, K, wateringCan); S.canBack = sprite(130, 100, 68, 90, K, wateringCanBack); S.pots = sprite(120, 90, 60, 80, K, pots); S.cabbages = sprite(120, 90, 60, 80, K, cabbages); yield;
    S.apple = sprite(56, 56, 28, 50, K, c => apple(c, 1)); S.key = sprite(80, 60, 40, 44, K, key);
    S.gateShut = sprite(120, 100, 60, 90, K, c => gate(c, false, true)); S.gateOpen = sprite(120, 100, 60, 90, K, c => gate(c, true)); yield;
    S.cat = {}; for (const p of ['sleep', 's0', 's1', 'u', 'd']) S.cat[p] = sprite(130, 100, 65, 88, K, c => cat(c, p)); S.cushion = sprite(110, 50, 55, 38, K, cushion); yield;
    S.man = {}; for (const d of ['d', 'u', 's']) { for (const x of [0, 1]) { for (const s of [0, 1, 2]) S.man[d + s + x] = sprite(140, 200, 70, 188, K, c => { Paint.seed(300 + s); gardener(c, d, s, !!x); }); yield; } }
    S.rabbit = {}; for (const k of ['easy', 'medium', 'hard']) { for (const d of ['d', 'u', 's']) for (const p of [0, 1]) for (const f of k === 'hard' ? [0, 1] : [1]) S.rabbit[k + d + p + f] = sprite(130, 140, 65, 128, K, c => { Paint.seed(500 + p); rabbit(c, k, d, p, !!f); }); yield; }
  }
  return { S: () => S, build, PIC, heart, starShape, pic, stocking, rabbit, gardener, cat, apple, key, fir, lampPost, lantern, robinBird, robinPost, snowman, scarfIcon, gate, cabbage, cabbages, pots, wateringCan, hedge, HH, COATS, SNOW, SNOWSH, BERRY, GOLD, PINE, poly };
})();
