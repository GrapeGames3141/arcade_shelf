// Makes every icon of the apps, and the two pictures on the shelf, from the one drawing in gator.svg. After a change there:   node browser/icon/make.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';
import { chromium } from '../test/shell.mjs';
const at = path => new URL(path, import.meta.url), drawing = readFileSync(at('gator.svg'), 'utf8');
const parts = [...drawing.matchAll(/<(path|circle) (?:data-is="(\w+)" )?([^>]*)\/>/g)].map(([, kind, name, rest]) => ({ kind, name, ...Object.fromEntries([...rest.matchAll(/([\w-]+)="([^"]*)"/g)].map(m => [m[1], m[2]])) })).filter(p => p.name), part = name => parts.find(p => p.name === name);
// The colours of its skin: from where to where, and from which to which
const shade = drawing.match(/<linearGradient[^>]*x1="(\d+)" y1="(\d+)" x2="(\d+)" y2="(\d+)"><stop stop-color="(#\w+)"\/><stop offset="1" stop-color="(#\w+)"\/>/).slice(1).map(v => v[0] === '#' ? v : Number(v));
const ring = ({ cx, cy, r }) => `M${+(cx - r).toFixed(1)} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`, line = p => p.d || ring(p);

// ---------- Android: drawings, so they are sharp on every screen ----------
// The middle of the gator is (49.5, 49.5), and only the inner circle of an icon is sure to be seen: 33 of its 54 parts.
const vector = inside => `<?xml version="1.0" encoding="utf-8"?>\n<!-- Made by browser/icon/make.mjs. -->\n<vector xmlns:android="http://schemas.android.com/apk/res/android" xmlns:aapt="http://schemas.android.com/aapt"\n    android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">\n    <group android:scaleX="0.56" android:scaleY="0.56" android:translateX="26.3" android:translateY="26.3">\n${inside}\n    </group>\n</vector>\n`;
const colour = (what, c) => c && c !== 'none' ? ` android:${what}Color="${c.toUpperCase()}"` : '';
const path = p => {
  const pen = p.stroke ? `${colour('stroke', p.stroke)} android:strokeWidth="${p['stroke-width']}"${p['stroke-linejoin'] ? ' android:strokeLineJoin="round"' : ''}${p['stroke-linecap'] ? ' android:strokeLineCap="round"' : ''}` : '', open = `        <path android:pathData="${line(p)}"`;
  if (!p.fill.startsWith('url')) return `${open}${colour('fill', p.fill)}${pen} />`;
  const [x, y, x2, y2, a, b] = shade;
  return `${open}>\n            <aapt:attr name="android:fillColor"><gradient android:type="linear" android:startX="${x}" android:startY="${y}" android:endX="${x2}" android:endY="${y2}" android:startColor="${a.toUpperCase()}" android:endColor="${b.toUpperCase()}" /></aapt:attr>\n        </path>`;
};
// In one colour (Android's themed icons, and the button on websites): the eye and the nose are holes.
const one = `${line(part('body'))}${ring(part('eye'))}${ring(part('pupil'))}${ring(part('nose'))}`, rest = [part('back'), part('teeth')];
const android = name => at(`../android/src/main/res/${name}`);
writeFileSync(android('drawable/icon_front.xml'), vector(parts.map(path).join('\n')));
writeFileSync(android('drawable/icon_one.xml'), vector([...rest.map(p => path({ ...p, fill: '#ffffff', stroke: '#ffffff' })), `        <path android:pathData="${one}" android:fillColor="#FFFFFF" android:fillType="evenOdd" />`].join('\n')));

// ---------- pictures ----------
const browser = await chromium.launch(), page = await browser.newPage();
/** A drawing as plain pixels (red, green, blue, cover), or as a file for a web page. */
const paint = async (svg, size, file = false) => Buffer.from(await page.evaluate(async ([svg, size, file]) => {
  const i = new Image(); i.src = 'data:image/svg+xml,' + encodeURIComponent(svg); await i.decode(); const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'); x.drawImage(i, 0, 0, size, size);
  if (file) return c.toDataURL('image/webp', .85).split(',')[1];
  const dots = x.getImageData(0, 0, size, size).data; let text = ''; for (let n = 0; n < dots.length; n += 9999) text += String.fromCharCode(...dots.subarray(n, n + 9999)); return btoa(text);
}, [svg, size, file]), 'base64');
// The shelf: awake in its logo, asleep when nobody may play. As drawings, Android's web engine did not get along with their big curves: it left old parts of the page standing around them.
for (const [name, size, other] of [['gator', 102, 'asleep'], ['asleep', 450, 'awake']]) writeFileSync(at(`../shelf/${name}.webp`), await paint(drawing.replace('<svg ', `<svg width="${size}" height="${size}" `).replace(`class="${other}"`, 'display="none"'), size, true));
/** A gradient out of plain stripes, too fine to see. Chromium's own ones have noise in them, and such a PNG is ten times as big. */
const stripes = ([x, y, x2, y2, a, b]) => {
  const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), [from, to] = [rgb(a), rgb(b)], n = Math.ceil(Math.max(...from.map((v, i) => Math.abs(v - to[i]))) / 2), [dx, dy] = [x2 - x, y2 - y]; let all = '';
  for (let i = 0; i <= n; i++) { const t = i ? (i - .5) / n : -9, [px, py] = [x + dx * t, y + dy * t]; all += `<path fill="rgb(${from.map((v, k) => Math.round(v + (to[k] - v) * i / n))})" d="M${px - dy * 9} ${py + dx * 9}l${dy * 18} ${-dx * 18}l${dx * 19} ${dy * 19}l${-dy * 18} ${dx * 18}Z"/>`; }
  return all;
};
/** The gator on its lime tile, as plain pixels (red, green, blue, cover). `room`: empty border, `big`: how much of the tile it fills, `small`: without what nobody sees in a tiny picture. */
const picture = async (size, { room = 0, round = .23, big = .78, small = false } = {}) => {
  const side = 100 - 2 * room, skin = part('body'), tag = p => `<path fill="${p.fill}" d="${line(p)}"${p.stroke ? ` stroke="${p.stroke}" stroke-width="${p['stroke-width']}" stroke-linejoin="round" stroke-linecap="round"` : ''}/>`;
  const inside = parts.filter(p => !small || !['tongue', 'light', 'nose', 'smile'].includes(p.name)).map(p => p === skin ? `<g mask="url(#body)">${stripes(shade)}</g>` : tag(p)).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100"><mask id="tile"><rect x="${room}" y="${room}" width="${side}" height="${side}" rx="${side * round}" fill="#fff"/></mask><mask id="body"><path fill="#fff" d="${skin.d}"/></mask><g mask="url(#tile)">${stripes([room, room, 100 - room, 100 - room, '#e6ff8a', '#b9dc45'])}</g><g transform="translate(50 50) scale(${side * big / 100}) translate(-49.5 -49.5)">${inside}</g></svg>`;
  return paint(svg, size);
};
const png = async (size, o) => {
  const raw = await picture(size, o), wide = size * 4, rows = [], chunk = (name, data) => { const b = Buffer.concat([Buffer.from(name), data]), head = Buffer.alloc(4), end = Buffer.alloc(4); head.writeUInt32BE(data.length); end.writeUInt32BE(crc32(b)); return Buffer.concat([head, b, end]); };
  const nearest = (a, b, c) => { const p = a + b - c, d = Math.abs(p - a), e = Math.abs(p - b), f = Math.abs(p - c); return d <= e && d <= f ? a : e <= f ? b : c; };
  let above = Buffer.alloc(wide + 4);
  for (let y = 0; y < size; y++) {                                    // each row as the difference to its neighbours that is easiest to pack
    const row = Buffer.concat([Buffer.alloc(4), raw.subarray(y * wide, (y + 1) * wide)]), up = above; let best = Infinity, pick; above = row;
    [() => 0, x => row[x - 4], x => up[x], x => row[x - 4] + up[x] >> 1, x => nearest(row[x - 4], up[x], up[x - 4])].forEach((guess, n) => {
      const b = Buffer.alloc(wide + 1, n); let sum = 0; for (let x = 4; x < wide + 4; x++) { const v = b[x - 3] = row[x] - guess(x) & 255; sum += v < 128 ? v : 256 - v; } if (sum < best) { best = sum; pick = b; }
    });
    rows.push(pick);
  }
  const head = Buffer.alloc(13); head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head[8] = 8; head[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(Buffer.concat(rows), { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
};
writeFileSync(android('mipmap-xxxhdpi/ic_launcher.png'), await png(192, { room: 4 }));
writeFileSync(at('linux.png'), await png(256, { room: 3 }));
writeFileSync(at('mac.png'), await png(1024, { room: 9.8, round: .225 }));        // Apple's own measures: the tile fills 824 of 1024

// Windows: small sizes as plain pixels with fewer details, the big one as a PNG
const images = [];
for (const size of [16, 20, 24, 32, 40, 48, 64]) {
  const raw = await picture(size, { small: size < 32, big: size < 32 ? .94 : .82 }), head = Buffer.alloc(40), dots = Buffer.alloc(size * size * 4), mask = Buffer.alloc(Math.ceil(size / 32) * 4 * size);
  head.writeUInt32LE(40, 0); head.writeInt32LE(size, 4); head.writeInt32LE(size * 2, 8); head.writeUInt16LE(1, 12); head.writeUInt16LE(32, 14); head.writeUInt32LE(dots.length + mask.length, 20);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const from = (y * size + x) * 4, to = ((size - 1 - y) * size + x) * 4; dots.set([raw[from + 2], raw[from + 1], raw[from], raw[from + 3]], to); }
  images.push([size, Buffer.concat([head, dots, mask])]);
}
images.push([256, await png(256, { room: 1 })]);
const list = Buffer.alloc(6 + 16 * images.length); list.writeUInt16LE(1, 2); list.writeUInt16LE(images.length, 4); let place = list.length;
images.forEach(([size, data], n) => { const o = 6 + 16 * n; list[o] = list[o + 1] = size % 256; list.writeUInt16LE(1, o + 4); list.writeUInt16LE(32, o + 6); list.writeUInt32LE(data.length, o + 8); list.writeUInt32LE(place, o + 12); place += data.length; });
writeFileSync(at('windows.ico'), Buffer.concat([list, ...images.map(i => i[1])]));
await browser.close();
console.log('Icons made. The gator in one colour, for GATOR in play.js:\n' + one + rest.map(line).join(''));
