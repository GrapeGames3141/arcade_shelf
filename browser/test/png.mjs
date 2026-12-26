// How many pixels of a picture have this colour? A web engine can have words on a page that it never draws, and no script notices.
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

export const painted = (file, colour, near) => find(file, colour, near).count;
/** How many, and the box around all of them: left, top, right, bottom. */
export function find(file, colour, near = 3) {
  const png = readFileSync(file), data = [], box = [Infinity, Infinity, 0, 0]; let width, height, depth, type, palette, count = 0;
  for (let at = 8; at < png.length;) {
    const size = png.readUInt32BE(at), kind = png.toString('latin1', at + 4, at + 8), d = png.subarray(at + 8, at + 8 + size); at += 12 + size;
    if (kind === 'IHDR') { width = d.readUInt32BE(0); height = d.readUInt32BE(4); depth = d[8]; type = d[9]; if (depth < 8 || d[12]) throw new Error(`a kind of picture that nobody can read here: ${depth} bits`); }
    if (kind === 'PLTE') palette = d; if (kind === 'IDAT') data.push(d);
  }
  const bytes = depth / 8, step = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type] * bytes, row = width * step, raw = inflateSync(Buffer.concat(data)); let above = Buffer.alloc(row);
  const is = (r, g, b) => Math.abs(r - colour[0]) <= near && Math.abs(g - colour[1]) <= near && Math.abs(b - colour[2]) <= near;
  for (let y = 0; y < height; y++) {
    const how = raw[y * (row + 1)], line = raw.subarray(y * (row + 1) + 1, (y + 1) * (row + 1));
    for (let i = 0; i < row; i++) {
      const a = i < step ? 0 : line[i - step], b = above[i], c = i < step ? 0 : above[i - step], pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c);
      line[i] += how === 1 ? a : how === 2 ? b : how === 3 ? (a + b) >> 1 : how === 4 ? (pa <= pb && pa <= pc ? a : pb <= pc ? b : c) : 0;
    }
    for (let i = 0; i < row; i += step) {
      const v = line[i], x = i / step; if (!(type === 3 ? is(palette[3 * v], palette[3 * v + 1], palette[3 * v + 2]) : type === 2 || type === 6 ? is(v, line[i + bytes], line[i + 2 * bytes]) : is(v, v, v))) continue;
      count++; if (x < box[0]) box[0] = x; if (y < box[1]) box[1] = y; if (x >= box[2]) box[2] = x + 1; box[3] = y + 1;
    }
    above = line;
  }
  return { count, box };
}
// The box in place of a part that parents have not allowed (play.js), 300 by 180 in the test page. Macs mix their own colours.
export const boxes = (file, mac) => painted(file, [30, 37, 31], mac ? 12 : 3);
