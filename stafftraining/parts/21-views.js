// ---------- the view out of each window: four different scenes, each painted for night, dawn, day and dusk ----------
// WINDOWS[i] shows atlas rect 'view<i><tod.win>'. Rects follow each window's shape so nothing is stretched.
const VIEW_SKY = {
  night: { top: '#081032', bot: '#2b3566', amb: '#1a2348', k: 0.62, stars: true, lit: 0.85, sun: [0.78, 0.2, '#f4f1d0', 13] },
  dawn: { top: '#5a6fb0', bot: '#f7b98c', amb: '#e0a08a', k: 0.22, stars: false, lit: 0.25, sun: [0.18, 0.74, '#ffe6a8', 17] },
  day: { top: '#5fa9ea', bot: '#d8efff', amb: '#ffffff', k: 0, stars: false, lit: 0, sun: [0.8, 0.16, '#fff6c8', 15] },
  dusk: { top: '#3b3f7a', bot: '#f2905c', amb: '#b0607a', k: 0.3, stars: false, lit: 0.55, sun: [0.76, 0.78, '#ffc27a', 19] }
};
const VIEW_SIZE = [[320, 156], [480, 154], [150, 260], [300, 156]];
const VIEW_KIND = ['park', 'street', 'tree', 'city'];
function paintView(g, w, h, kind, T) {
  let seed = 7 + VIEW_KIND.indexOf(kind) * 101; const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  // tint a colour toward the hour's ambient light (night darkens and blues everything outdoors)
  const tn = (c, extra = 0) => { const a = hex(c), b = hex(T.amb), k = Math.min(0.9, T.k + extra), d = T.stars ? 0.45 : 1 - T.k * 0.3;
    return 'rgb(' + a.map((v, i) => Math.round((v * (1 - k) + b[i] * k * (T.stars ? 0.5 : 1)) * d)).join(',') + ')'; };
  const fill = (c, f) => { g.fillStyle = c; g.beginPath(); f(); g.fill(); };
  const lit = () => R() < T.lit;
  // sky, stars, sun or moon, a few soft clouds
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, T.top); gr.addColorStop(1, T.bot); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  if (T.stars) { g.fillStyle = '#fff'; for (let i = 0; i < w * h / 900; i++) { const s = R() < 0.15 ? 2 : 1; g.globalAlpha = 0.5 + R() * 0.5; g.fillRect(R() * w, R() * h * 0.55, s, s); } g.globalAlpha = 1; }
  const [sx, sy, sc, sr] = T.sun, glow = g.createRadialGradient(sx * w, sy * h, 0, sx * w, sy * h, sr * 3.2);
  glow.addColorStop(0, sc); glow.addColorStop(0.3, sc + '88'); glow.addColorStop(1, sc + '00'); g.fillStyle = glow; g.fillRect(0, 0, w, h);
  fill(sc, () => g.arc(sx * w, sy * h, sr, 0, TAU)); if (T.stars) fill(T.top, () => g.arc(sx * w + sr * 0.45, sy * h - sr * 0.2, sr * 0.85, 0, TAU));
  g.fillStyle = T.stars ? 'rgba(120,130,170,0.18)' : 'rgba(255,255,255,' + (0.5 - T.k * 0.6) + ')';
  for (let i = 0; i < 4; i++) { const cx = R() * w, cy = h * (0.1 + R() * 0.25), cw = 30 + R() * 40; g.beginPath(); for (let j = 0; j < 4; j++) g.ellipse(cx + (j - 1.5) * cw * 0.35, cy + (j % 2) * 3, cw * 0.32, 7 + j % 2 * 4, 0, 0, TAU); g.fill(); }
  const win = (x, y, ww, hh) => { g.fillStyle = lit() ? '#ffd77a' : tn('#9db4c8', 0.15); g.fillRect(x, y, ww, hh); };
  const tree = (x, y, r, col) => { g.fillStyle = tn('#5a3d26'); g.fillRect(x - r * 0.12, y - r * 0.4, r * 0.24, r * 1.1);
    for (let k = 0; k < 5; k++) fill(tn(k % 2 ? col : '#3f8a46', k * 0.04), () => g.arc(x + (k - 2) * r * 0.35, y - r * (0.6 + (k % 3) * 0.3), r * (0.55 + (k % 2) * 0.12), 0, TAU)); };
  const lamp = (x, y, hh) => { g.fillStyle = tn('#2e3440'); g.fillRect(x - 1.5, y - hh, 3, hh); g.fillRect(x - 1, y - hh, 10, 2);
    if (T.lit > 0.4) { const lg = g.createRadialGradient(x + 9, y - hh + 4, 0, x + 9, y - hh + 4, 34); lg.addColorStop(0, 'rgba(255,220,140,0.75)'); lg.addColorStop(1, 'rgba(255,220,140,0)'); g.fillStyle = lg; g.fillRect(x - 30, y - hh - 30, 80, 80); }
    fill(T.lit > 0.4 ? '#ffe7a0' : tn('#c9d0d8'), () => g.arc(x + 9, y - hh + 3, 3, 0, TAU)); };

  if (kind === 'park') {
    // rolling hills, a park lawn with a path, a pond holding the sky, trees, a bench and a lamp
    fill(tn('#7fa8b8', 0.25), () => { g.moveTo(0, h * 0.62); for (let x = 0; x <= w; x += 8) g.lineTo(x, h * (0.56 + 0.05 * Math.sin(x * 0.02 + 1))); g.lineTo(w, h); g.lineTo(0, h); });
    fill(tn('#6aa35a'), () => { g.moveTo(0, h * 0.7); for (let x = 0; x <= w; x += 8) g.lineTo(x, h * (0.66 + 0.04 * Math.sin(x * 0.03))); g.lineTo(w, h); g.lineTo(0, h); });
    for (let i = 0; i < 9; i++) tree(R() * w, h * (0.66 + R() * 0.03), 8 + R() * 5, '#4f9a4c');
    const pg = g.createLinearGradient(0, h * 0.78, 0, h * 0.95); pg.addColorStop(0, T.bot); pg.addColorStop(1, T.top);
    fill(pg, () => g.ellipse(w * 0.62, h * 0.86, w * 0.2, h * 0.07, 0, 0, TAU)); g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1;
    for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(w * (0.52 + i * 0.06), h * (0.84 + i * 0.02)); g.lineTo(w * (0.58 + i * 0.06), h * (0.84 + i * 0.02)); g.stroke(); }
    fill(tn('#d8c7a0'), () => { g.moveTo(w * 0.05, h); g.quadraticCurveTo(w * 0.3, h * 0.8, w * 0.42, h * 0.7); g.lineTo(w * 0.46, h * 0.7); g.quadraticCurveTo(w * 0.36, h * 0.84, w * 0.2, h); });
    tree(w * 0.12, h * 0.9, 26, '#3f8a46'); tree(w * 0.88, h * 0.86, 22, '#58a052');
    g.fillStyle = tn('#7b5232'); g.fillRect(w * 0.3, h * 0.83, 26, 3); g.fillRect(w * 0.3, h * 0.79, 26, 3); g.fillStyle = tn('#2e3440'); g.fillRect(w * 0.3 + 2, h * 0.83, 2, 7); g.fillRect(w * 0.3 + 22, h * 0.83, 2, 7);
    lamp(w * 0.47, h * 0.86, 34);
    if (T.k < 0.4) { fill(tn('#f4f4f4'), () => g.ellipse(w * 0.66, h * 0.85, 4, 2.5, 0, 0, TAU)); fill(tn('#f4f4f4'), () => g.arc(w * 0.66 + 3, h * 0.83, 2, 0, TAU)); }   // a duck
  } else if (kind === 'street') {
    // the houses across the street, sidewalk, road with a parked car, a lamp and a mailbox
    for (let i = 0; i < 3; i++) tree(R() * w, h * 0.44, 12, '#4a8f4a');
    const cols = ['#d9a066', '#9fc3d6', '#e6d5a8', '#c97b6b', '#a9c79a', '#e0b7c8'];
    let x = -10; for (let i = 0; x < w; i++) {
      const bw = 70 + R() * 30, bh = h * (0.28 + R() * 0.1), y0 = h * 0.72, rf = bh * 0.45, c = cols[i % cols.length];
      fill(tn(c), () => g.rect(x, y0 - bh, bw, bh)); fill(tn(i % 2 ? '#6a4a3e' : '#4e5560'), () => { g.moveTo(x - 6, y0 - bh); g.lineTo(x + bw / 2, y0 - bh - rf); g.lineTo(x + bw + 6, y0 - bh); });
      if (i % 2) { g.fillStyle = tn('#8a6a5a'); g.fillRect(x + bw * 0.72, y0 - bh - rf * 0.8, 7, rf * 0.6); }
      win(x + 8, y0 - bh + 8, 16, 14); win(x + bw - 24, y0 - bh + 8, 16, 14); win(x + bw / 2 - 8, y0 - bh - rf * 0.55, 16, 12);
      g.fillStyle = tn('#5a3a2a'); g.fillRect(x + bw / 2 - 7, y0 - 22, 14, 22); g.fillStyle = tn('#e8e0cc'); g.fillRect(x + bw / 2 - 10, y0 - 24, 20, 2);
      fill(tn('#4f8f4a'), () => g.ellipse(x + 14, y0 - 2, 12, 6, 0, 0, TAU)); fill(tn('#4f8f4a'), () => g.ellipse(x + bw - 14, y0 - 2, 12, 6, 0, 0, TAU));
      x += bw + 14;
    }
    g.fillStyle = tn('#bfbab0'); g.fillRect(0, h * 0.72, w, h * 0.06); g.fillStyle = tn('#4a4d55'); g.fillRect(0, h * 0.78, w, h * 0.22);
    g.fillStyle = tn('#e8d27a'); for (let i = 0; i < w; i += 40) g.fillRect(i, h * 0.9, 22, 2);
    // a red hatchback at the kerb
    const cx = w * 0.56, cy = h * 0.86; fill(tn('#c8423a'), () => { g.moveTo(cx, cy); g.lineTo(cx + 4, cy - 12); g.lineTo(cx + 18, cy - 14); g.lineTo(cx + 30, cy - 24); g.lineTo(cx + 58, cy - 24); g.lineTo(cx + 70, cy - 12); g.lineTo(cx + 78, cy - 10); g.lineTo(cx + 78, cy); });
    g.fillStyle = tn('#a9cbe0', 0.2); g.fillRect(cx + 32, cy - 21, 12, 8); g.fillRect(cx + 47, cy - 21, 12, 8);
    for (const wx of [cx + 16, cx + 62]) { fill('#1c1c20', () => g.arc(wx, cy, 7, 0, TAU)); fill(tn('#9aa0a8'), () => g.arc(wx, cy, 3, 0, TAU)); }
    if (T.lit > 0.4) { g.fillStyle = 'rgba(255,90,70,0.8)'; g.fillRect(cx, cy - 10, 3, 4); }
    lamp(w * 0.2, h * 0.76, 50); g.fillStyle = tn('#3a5aa8'); g.fillRect(w * 0.85, h * 0.66, 9, 8); g.fillStyle = tn('#2e3440'); g.fillRect(w * 0.85 + 3.5, h * 0.7, 2, 8);
  } else if (kind === 'tree') {
    // close up: the neighbour's fence, a big trunk, one branch with a bird feeder and its visitor
    fill(tn('#8fb3c4', 0.2), () => { g.moveTo(0, h * 0.6); g.lineTo(w * 0.4, h * 0.55); g.lineTo(w, h * 0.62); g.lineTo(w, h); g.lineTo(0, h); });
    g.fillStyle = tn('#c9a877'); for (let x = 0; x < w; x += 13) g.fillRect(x, h * 0.66, 11, h * 0.34); g.fillStyle = tn('#a6845a'); g.fillRect(0, h * 0.72, w, 4); g.fillRect(0, h * 0.88, w, 4);
    for (let k = 0; k < 7; k++) fill(tn(k % 2 ? '#4f9a4c' : '#3c7d3f', 0.05), () => g.arc(w * (0.75 + (k % 3) * 0.12), h * (0.08 + k * 0.05), 26 + (k % 3) * 6, 0, TAU));
    g.fillStyle = tn('#5e4330'); g.fillRect(w * 0.78, h * 0.1, w * 0.24, h * 0.9); g.fillStyle = tn('#4a3424'); for (let y = h * 0.15; y < h; y += 14) g.fillRect(w * 0.8 + (y % 28 ? 4 : 10), y, 3, 8);
    fill(tn('#5e4330'), () => { g.moveTo(w * 0.8, h * 0.3); g.quadraticCurveTo(w * 0.4, h * 0.2, -4, h * 0.26); g.lineTo(-4, h * 0.31); g.quadraticCurveTo(w * 0.4, h * 0.27, w * 0.8, h * 0.37); });
    for (let k = 0; k < 9; k++) { const lx = w * (0.05 + k * 0.09), ly = h * (0.22 + (k % 2) * 0.03); fill(tn(k % 2 ? '#5aa84f' : '#4b9447'), () => g.ellipse(lx, ly - 5, 8, 4, (k % 3 - 1) * 0.6, 0, TAU)); }
    // feeder on a wire
    const fx = w * 0.36, fy = h * 0.5; g.strokeStyle = tn('#333'); g.lineWidth = 1; g.beginPath(); g.moveTo(fx, h * 0.27); g.lineTo(fx, fy - 18); g.stroke();
    fill(tn('#a0522d'), () => { g.moveTo(fx - 18, fy - 12); g.lineTo(fx, fy - 22); g.lineTo(fx + 18, fy - 12); }); g.fillStyle = tn('#d8c9a0', 0.1); g.fillRect(fx - 11, fy - 12, 22, 20);
    g.fillStyle = tn('#b88a3a'); g.fillRect(fx - 11, fy, 22, 8); g.fillStyle = tn('#a0522d'); g.fillRect(fx - 16, fy + 8, 32, 3);
    if (!T.stars) {   // a cardinal on the perch (the cat's favourite programme)
      const bx = fx + 14, by = fy + 3; fill('#c8202a', () => g.ellipse(bx, by, 7, 5, -0.3, 0, TAU)); fill('#c8202a', () => g.arc(bx + 5, by - 5, 4, 0, TAU));
      fill('#c8202a', () => { g.moveTo(bx + 4, by - 9); g.lineTo(bx + 7, by - 13); g.lineTo(bx + 8, by - 7); }); fill('#f0a020', () => { g.moveTo(bx + 8, by - 6); g.lineTo(bx + 12, by - 4); g.lineTo(bx + 8, by - 3); });
      g.fillStyle = '#111'; g.fillRect(bx + 6, by - 6, 2, 2); fill('#9a1820', () => { g.moveTo(bx - 6, by); g.lineTo(bx - 15, by + 6); g.lineTo(bx - 4, by + 3); });
      fill(tn('#8a6b4a'), () => g.ellipse(w * 0.2, h * 0.24, 5, 4, 0, 0, TAU)); fill(tn('#8a6b4a'), () => g.arc(w * 0.2 + 4, h * 0.21, 3, 0, TAU));   // a sparrow on the branch
    } else {   // an owl, eyes catching the light
      const ox = w * 0.62, oy = h * 0.22; fill('#4a3c30', () => g.ellipse(ox, oy, 10, 13, 0, 0, TAU)); fill('#4a3c30', () => { g.moveTo(ox - 9, oy - 9); g.lineTo(ox - 7, oy - 16); g.lineTo(ox - 2, oy - 11); g.moveTo(ox + 9, oy - 9); g.lineTo(ox + 7, oy - 16); g.lineTo(ox + 2, oy - 11); });
      for (const s of [-1, 1]) { fill('#ffd24a', () => g.arc(ox + s * 4, oy - 5, 3, 0, TAU)); g.fillStyle = '#111'; g.fillRect(ox + s * 4 - 1, oy - 6, 2, 2); }
    }
  } else {
    // the city across the river: layered towers, water tanks, a bridge, the river holding the lights
    for (let layer = 0; layer < 2; layer++) {
      let x = -5; while (x < w) {
        const bw = 14 + R() * (layer ? 26 : 18), bh = h * (layer ? 0.18 + R() * 0.34 : 0.3 + R() * 0.25), y0 = h * 0.66;
        g.fillStyle = layer ? tn(['#6d7a8c', '#8a8f9a', '#5d6b7d', '#a08f80'][Math.floor(R() * 4)], 0.1) : tn('#9fb0c4', 0.3); g.fillRect(x, y0 - bh, bw, bh);
        if (layer) { for (let yy = y0 - bh + 4; yy < y0 - 4; yy += 7) for (let xx = x + 3; xx < x + bw - 4; xx += 6) if (R() < 0.7) { g.fillStyle = lit() ? '#ffd77a' : tn('#b8cad8', 0.25); g.fillRect(xx, yy, 3, 4); }
          if (R() < 0.3) { g.fillStyle = tn('#6a4a34'); g.fillRect(x + bw * 0.3, y0 - bh - 9, 9, 8); g.fillRect(x + bw * 0.3 + 1, y0 - bh - 1, 2, 2); g.fillRect(x + bw * 0.3 + 6, y0 - bh - 1, 2, 2); fill(tn('#6a4a34'), () => { g.moveTo(x + bw * 0.3 - 1, y0 - bh - 9); g.lineTo(x + bw * 0.3 + 4.5, y0 - bh - 13); g.lineTo(x + bw * 0.3 + 10, y0 - bh - 9); }); }
          if (R() < 0.15) { g.fillStyle = tn('#4a5260'); g.fillRect(x + bw / 2, y0 - bh - 16, 1.5, 16); if (T.stars) { g.fillStyle = '#ff4040'; g.fillRect(x + bw / 2 - 1, y0 - bh - 18, 3, 3); } }
        }
        x += bw + (layer ? 3 : 1);
      }
    }
    const rg = g.createLinearGradient(0, h * 0.66, 0, h); rg.addColorStop(0, T.bot); rg.addColorStop(1, T.top); g.fillStyle = rg; g.fillRect(0, h * 0.66, w, h * 0.34);
    g.fillStyle = T.lit > 0.4 ? 'rgba(255,215,122,0.45)' : 'rgba(255,255,255,0.3)'; for (let i = 0; i < 40; i++) g.fillRect(R() * w, h * (0.68 + R() * 0.3), 6 + R() * 10, 1);
    // a suspension bridge
    g.fillStyle = tn('#55606e'); g.fillRect(0, h * 0.62, w, 4); for (const tx of [w * 0.25, w * 0.7]) g.fillRect(tx - 3, h * 0.36, 6, h * 0.3);
    g.strokeStyle = tn('#55606e'); g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, h * 0.5); g.quadraticCurveTo(w * 0.12, h * 0.6, w * 0.25, h * 0.37); g.quadraticCurveTo(w * 0.47, h * 0.62, w * 0.7, h * 0.37); g.quadraticCurveTo(w * 0.85, h * 0.6, w, h * 0.5); g.stroke();
    if (T.lit > 0.4) { g.fillStyle = '#ffe7a0'; for (let x = 4; x < w; x += 12) g.fillRect(x, h * 0.615, 2, 2); }
    g.fillStyle = tn('#6c7480'); g.fillRect(0, h * 0.9, w, h * 0.1);   // the near embankment
  }
}
ATLAS_EXTRA.push(() => {
  for (const tod in VIEW_SKY) VIEW_KIND.forEach((kind, i) => atlasRect('view' + i + tod, VIEW_SIZE[i][0], VIEW_SIZE[i][1], (g, w, h) => paintView(g, w, h, kind, VIEW_SKY[tod])));
});
