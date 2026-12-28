// Plays every design back and writes a contact sheet (PPM) of its steps, straight from the ff-core script in the HTML:
//   node test/sheet.js out.ppm [id,id]
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'foamfriends.html'), 'utf8'), src = html.split('<script id="ff-core">')[1].split('</script>')[0];
const F = new Function('module', src + '; return FFCore;')({}), { N, C, R } = F;
const ids = process.argv[3] ? process.argv[3].split(',') : F.DESIGNS.map(d => d.id), ds = F.DESIGNS.filter(d => ids.includes(d.id));
const cols = Math.max(...ds.map(d => d.steps.length)), w = cols * N, h = ds.length * N, px = Buffer.alloc(w * h * 3, 40);
ds.forEach((d, row) => {
  const t = process.hrtime.bigint(), st = F.brewNow(d); console.log(d.id, Number(process.hrtime.bigint() - t) / 1e6 | 0, 'ms', 'self', F.likeness(Object.assign(new F.Cup(), { A: Float32Array.from(st.at(-1).a), D: Float32Array.from(st.at(-1).d), cocoa: st.at(-1).cocoa }), d).toFixed(2));
  st.forEach((s, col) => {
    const put = (x, y, c) => { const o = ((row * N + y) * w + col * N + x) * 3; px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const r = Math.hypot(x - C, y - C); if (r > R) continue; const v = Math.max(s.a[y * N + x], s.d[y * N + x]) / 18, k = F.clamp(v / 1.6 + .5, 0, 1); put(x, y, [F.lerp(150, 255, k), F.lerp(88, 243, k), F.lerp(40, 222, k)]); }
    for (const c of s.cocoa) for (const q of c.p) for (let j = -c.r; j <= c.r; j++) for (let i = -c.r; i <= c.r; i++) if (i * i + j * j <= c.r * c.r) put(q[0] + i | 0, q[1] + j | 0, [70, 36, 20]);
  });
});
fs.writeFileSync(process.argv[2], Buffer.concat([Buffer.from(`P6 ${w} ${h} 255\n`), px]));
