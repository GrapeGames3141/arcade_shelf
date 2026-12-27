// What is really on a picture of the screen? A web engine can have words on a page that it never draws, or leave old parts standing, and no script notices.
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

/** The pixels of a PNG (a file, or what is in it): three bytes each, for red, green and blue. */
export function pixels(from) {
  const png = typeof from === 'string' ? readFileSync(from) : from, data = []; let width, height, depth, type, palette;
  for (let at = 8; at < png.length;) {
    const size = png.readUInt32BE(at), kind = png.toString('latin1', at + 4, at + 8), d = png.subarray(at + 8, at + 8 + size); at += 12 + size;
    if (kind === 'IHDR') { width = d.readUInt32BE(0); height = d.readUInt32BE(4); depth = d[8]; type = d[9]; if (depth < 8 || d[12]) throw new Error(`a kind of picture that nobody can read here: ${depth} bits`); }
    if (kind === 'PLTE') palette = d; if (kind === 'IDAT') data.push(d);
  }
  const bytes = depth / 8, step = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type] * bytes, row = width * step, raw = inflateSync(Buffer.concat(data)), rgb = Buffer.alloc(width * height * 3); let above = Buffer.alloc(row), to = 0;
  for (let y = 0; y < height; y++) {
    const how = raw[y * (row + 1)], line = raw.subarray(y * (row + 1) + 1, (y + 1) * (row + 1));
    for (let i = 0; i < row; i++) {
      const a = i < step ? 0 : line[i - step], b = above[i], c = i < step ? 0 : above[i - step], pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c);
      line[i] += how === 1 ? a : how === 2 ? b : how === 3 ? (a + b) >> 1 : how === 4 ? (pa <= pb && pa <= pc ? a : pb <= pc ? b : c) : 0;
    }
    for (let i = 0; i < row; i += step) for (let k = 0; k < 3; k++) rgb[to++] = type === 3 ? palette[3 * line[i] + k] : line[i + (type === 2 || type === 6 ? k * bytes : 0)];
    above = line;
  }
  return { width, height, rgb };
}
/** How many pixels are like this, and the box around all of them: left, top, right, bottom. The first rows can be left out, and boxes on the way. */
function count({ width, height, rgb }, is, top = 0, but = []) {
  const box = [Infinity, Infinity, 0, 0]; let n = 0;
  for (let y = top, at = top * width * 3; y < height; y++) {
    const out = but.filter(b => y >= b[1] && y < b[3]);
    for (let x = 0; x < width; x++, at += 3) if (is(rgb, at) && !out.some(b => x >= b[0] && x < b[2])) { n++; if (x < box[0]) box[0] = x; if (y < box[1]) box[1] = y; if (x >= box[2]) box[2] = x + 1; box[3] = y + 1; }
  }
  return { count: n, box };
}
/** The pixels of this colour. */
export const find = (from, colour, near = 3) => count(from.rgb ? from : pixels(from), (p, at) => colour.every((v, k) => Math.abs(p[at + k] - v) <= near));
export const painted = (from, colour, near) => find(from, colour, near).count;
/** The pixels that are not the same on two pictures. The fine edges in a photo can differ by some 60 of 255 when it is painted a second time. */
export const differ = (one, two, top, but, near = 96) => { const b = two.rgb; return count(one, (p, at) => Math.abs(p[at] - b[at]) > near || Math.abs(p[at + 1] - b[at + 1]) > near || Math.abs(p[at + 2] - b[at + 2]) > near, top, but); };
// The box in place of a part that parents have not allowed (play.js), 300 by 180 in the test page. Macs mix their own colours.
export const boxes = (file, mac) => painted(file, [30, 37, 31], mac ? 12 : 3);
