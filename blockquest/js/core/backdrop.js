/* Side-on biome scenery for quest screens, built from the same 8 x 8 textures.
   BQ.backdrop(biomeId, W, H) returns { canvas, ground, tick(g, time) }.
   W and H are in art pixels; `ground` is the y where things stand. */
(function () {
  const B = 8;
  const themes = {
    plains: { sky: ['#8fd6f2', '#a9e1f5', '#c6edf8'], far: '#8cc8b4', near: '#6fb27c', top: 'grass', side: 'grass', cloud: '#ffffff', hills: 1 },
    forest: { sky: ['#86c7cf', '#9fd6d2', '#bfe5d6'], far: '#5f9f92', near: '#3f7f6b', top: 'moss', side: 'moss', cloud: '#e6f6ef', hills: 1.3 },
    desert: { sky: ['#f7b86a', '#fbcb86', '#fde0ab'], far: '#e39a5c', near: '#d5874c', top: 'sand', side: 'sand', cloud: '#fff1d2', hills: .8 },
    cave:   { sky: ['#1d2140', '#232849', '#2b3155'], far: '#333a63', near: '#3e4570', top: 'cave', side: 'cave', hills: 1.2, roof: 'cave' },
    lava:   { sky: ['#451a28', '#5e2029', '#7d2a28'], far: '#5a1f28', near: '#3c1721', top: 'basalt', side: 'basalt', hills: 1.4, roof: 'basalt' }
  };

  BQ.backdrop = function (biome, W, H) {
    const t = themes[biome], r = BQ.rng(biome.length * 977 + biome.charCodeAt(0));
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    const ground = H - Math.max(B, Math.round(H * 0.16));
    const tile = (look, face, x, y) => g.drawImage(BQ.blocks.texture(look, face), x, y);

    t.sky.forEach((col, i) => { g.fillStyle = col; g.fillRect(0, Math.floor(H * i / 3), W, Math.ceil(H / 3) + 1); });

    /* Two rows of stepped hills. Each step is one block wide. */
    const ridge = (col, low, high, drift) => {
      let h = low + r() * (high - low);
      for (let x = 0; x < W; x += B) {
        h = Math.max(low, Math.min(high, h + (r() - 0.5) * drift));
        const y = ground - Math.round(h / B) * B;
        g.fillStyle = col; g.fillRect(x, y, B, ground - y);
        g.fillStyle = 'rgba(255,255,255,.10)'; g.fillRect(x, y, B, 2);
      }
    };
    ridge(t.far, H * .22 * t.hills, H * .52 * t.hills, B * 2.6);
    ridge(t.near, H * .06, H * .26 * t.hills, B * 2);

    if (t.roof) for (let x = 0; x < W; x += B) {
      const deep = r() < 0.2 ? 2 : r() < 0.55 ? 1 : 0;
      for (let k = 0; k <= deep; k++) tile(t.roof, 'side', x, k * B - 4);
    }
    /* Trees, cacti and crystals stand behind the track. */
    const put = (look, face, col, row) => tile(look, face, col * B, ground - (row + 1) * B);
    for (let x = 1; x < W / B - 2; x += 1) {
      const roll = r();
      if (biome === 'plains' && roll < .07) { put('trunk', 'side', x, 0); put('trunk', 'side', x, 1); for (const [a, b] of [[-1, 2], [0, 2], [1, 2], [0, 3]]) put('leaf', 'side', x + a, b); x += 3; }
      if (biome === 'forest' && roll < .3) { put('trunk', 'side', x, 0); for (const [a, b] of [[-1, 1], [0, 1], [1, 1], [0, 2], [0, 3]]) put('pine', 'side', x + a, b); x += 2; }
      if (biome === 'desert' && roll < .09) { for (let k = 0; k < 3; k++) put('cactus', 'side', x, k); put('cactus', 'side', x + 1, 1); x += 4; }
      if (biome === 'cave' && roll < .12) { put('crystal', 'side', x, 0); if (r() < .5) put('crystal', 'side', x, 1); x += 3; }
      if (biome === 'lava' && roll < .12) { const top = 2 + Math.floor(r() * 3); for (let k = 0; k < top; k++) put('lava', 'side', x, k); put('basalt', 'side', x, top); x += 3; }
    }
    for (let x = 0; x < W; x += B) for (let y = ground, k = 0; y < H; y += B, k++) {
      if (k === 0) { tile(t.side, 'side', x, y); } else {
        g.save(); g.drawImage(BQ.blocks.texture(t.side, 'side'), 0, 4, 8, 4, x, y, 8, 8); g.restore();
      }
    }

    const clouds = t.cloud ? [0, 1, 2, 3].map(i => ({ x: (i + r() * .6) * W / 4, y: 4 + r() * H * .22, w: 3 + Math.floor(r() * 3) })) : [];
    const sparks = t.roof ? Array.from({ length: 14 }, () => ({ x: r() * W, y: r() * ground, s: .3 + r() })) : [];
    return {
      canvas: c, ground,
      tick(g2, time) {
        g2.drawImage(c, 0, 0);
        g2.fillStyle = t.cloud || '#fff';
        for (const k of clouds) {
          const x = Math.round((k.x + time * .0015) % (W + 60)) - 50;
          g2.globalAlpha = .85;
          g2.fillRect(x, Math.round(k.y) + 4, k.w * B, 4); g2.fillRect(x + B, Math.round(k.y), (k.w - 2) * B, 4);
          g2.globalAlpha = 1;
        }
        g2.fillStyle = biome === 'lava' ? '#ffb347' : '#7df0e0';
        for (const s of sparks) {
          const up = biome === 'lava' ? (s.y - time * .008 * s.s + ground * 50) % ground : s.y;
          g2.globalAlpha = .35 + .35 * Math.sin(time * .002 * s.s + s.x);
          g2.fillRect(Math.round(s.x), Math.round(up), 1, 1);
        }
        g2.globalAlpha = 1;
      }
    };
  };
})();
