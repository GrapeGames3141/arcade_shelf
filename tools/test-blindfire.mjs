// node --test tools/test-blindfire.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { compileFunction } from 'node:vm';

// Run the game's own simulation without starting its browser loop or renderer.
const html = readFileSync(new URL('../blindfire/blindfire.html', import.meta.url), 'utf8');
const source = html.match(/<script>([\s\S]*?)<\/script>/)[1].split('\nlayout();')[0];
const el = { addEventListener() {}, getContext() {} };
const document = { ...el, getElementById: () => el, createElement: () => ({}), querySelectorAll: () => [] };
const load = compileFunction(source + `
  drawTerrain = glNewMap = () => {};
  return { cells, CS, TW, TH, GRASS, WATER, ROCK, mkPlayer, moveP, recoverDrive,
    generate(seed, n) {
      genMap(seed, n);
      return { bases: SPAWNS, starts: SPAWNS.map((_, i) => spawnPt(i)) };
    }
  };`, ['document', 'window', 'navigator', 'location', 'addEventListener', 'localStorage']);
const { cells, CS, TW, TH, GRASS, WATER, ROCK, mkPlayer, moveP, recoverDrive, generate } =
  load(document, {}, {}, { search: '?test' }, () => {}, {});
const index = (x, y) => Math.floor(y / CS) * TW + Math.floor(x / CS);

test('every base and randomized start has a wide route to the others without gear', () => {
  // These seeds used to strand players. Independently flood the actual collision
  // cells, excluding diagonal shortcuts and corridors narrower than three cells.
  const offsets = [-TW - 1, -TW, -TW + 1, -1, 0, 1, TW - 1, TW, TW + 1];
  const steps = [-TW, -1, 1, TW];
  for (const [seed, n] of [[58, 2], [220, 2], [9, 3], [9, 4], [9, 5], [10, 6]]) {
    const { bases, starts } = generate(seed, n);
    const open = new Uint8Array(cells.length), queue = new Int32Array(cells.length);
    for (let k = 0; k < cells.length; k++) {
      open[k] = 1;
      for (const d of offsets) if (cells[k + d] >= WATER) { open[k] = 0; break; }
    }
    const root = index(...starts[0]);
    assert.equal(open[root], 1);
    let tail = 1;
    queue[0] = root; open[root] = 2;
    for (let head = 0; head < tail; head++) for (const d of steps) {
      const q = queue[head] + d;
      if (open[q] === 1) { open[q] = 2; queue[tail++] = q; }
    }
    for (const [x, y] of [...bases, ...starts]) {
      assert.equal(open[index(x, y)], 2, `seed ${seed}, ${n} players at ${x},${y}`);
      for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) {
        assert.ok(cells[index(x, y) + i + j * TW] < WATER, 'room to steer');
      }
    }
    assert.ok(cells.includes(WATER) && cells.includes(ROCK));
  }
});

test('recreating an online match reproduces the map and hidden starts', () => {
  const first = generate(10, 6), terrain = cells.slice();
  generate(58, 2);
  assert.deepEqual(generate(10, 6), first);
  assert.deepEqual(cells, terrain);
});

test('a launcher cannot slip through a blocked corner, but can slide and reverse', () => {
  cells.fill(GRASS);
  const p = mkPlayer(0, 99.9, 99.9);
  cells[index(100, 90)] = WATER;
  cells[index(90, 100)] = ROCK;
  p.mx = p.my = 1;
  for (let i = 0; i < 20; i++) moveP(p, 0.05);
  assert.deepEqual([p.x, p.y], [99.9, 99.9]);
  assert.ok(p.blockedT >= 0.6);
  cells[index(100, 100)] = WATER;
  p.my = -1;
  moveP(p, 0.05);
  assert.ok(p.x === 99.9 && p.y < 99.9 && !p.blockedT);
  p.mx = -1;
  moveP(p, 0.05);
  assert.ok(p.x < 99.9);
});

test('rejoining corrects rounded coordinates and isolated pockets while honoring terrain gear', () => {
  generate(58, 2);
  cells.fill(GRASS);
  const p = mkPlayer(0, 100, 35);
  cells[index(100, 35)] = WATER;
  recoverDrive(p);
  assert.deepEqual([p.x, p.y], [99, 35]);
  p.lv.float = 1;
  p.x = 100;
  recoverDrive(p);
  assert.deepEqual([p.x, p.y], [100, 35]);
  for (const d of [-TW, -1, 1, TW]) cells[index(100, 35) + d] = ROCK;
  recoverDrive(p);
  assert.equal(cells[index(p.x, p.y)], GRASS);
  p.x = TW * CS - 30; p.y = TH * CS - 30;
  recoverDrive(p);
  assert.deepEqual([p.x, p.y], [TW * CS - 30, TH * CS - 30]);
});
