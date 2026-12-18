// Runs the simulation parts in Node (no rendering) for quick checks.
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'parts');
const files = fs.readdirSync(dir).filter((f) => /^[0-5]\d-.*\.js$/.test(f)).sort();
let src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
src += '\nmodule.exports = { newFarm, simStep, C, W, ANTS: () => ANTS, ITEMS: () => ITEMS, EL, TASKN, NEED, workers, broodCount, FIELDS, frontier, placeFood, mistAt, addDrops, openEls, chamberArea, EVENTS, mat, GW, GH, CS, M_LOOSE, M_FUNGUS, M_FRASS, M_REFUSE, sdf, depthAt, groundRaw };';
const m = { exports: {} };
new Function('module', 'require', src)(m, require);
const S = m.exports;
const sp = process.argv[2] || 'harvester', secs = +(process.argv[3] || 300), seed = +(process.argv[4] || 7);
const t0 = Date.now();
S.newFarm(sp, seed);
console.log('gen ms', Date.now() - t0, 'elements', S.EL.length, 'workers', S.workers(), 'brood', S.broodCount());
const counts = {};
let foodPlaced = false;
const steps = Math.round(secs * 30);
const t1 = Date.now();
for (let i = 0; i < steps; i++) {
  S.simStep();
  for (const e of S.EVENTS) counts[e.type] = (counts[e.type] || 0) + 1;
  S.EVENTS.length = 0;
  if (i === 30 * 20 && !foodPlaced) {
    foodPlaced = true;
    const sp2 = S.W.sp;
    S.placeFood(sp2.foods[0], 60); S.placeFood(sp2.foods[1], 240); S.placeFood(sp2.foods[2], 150);
    S.mistAt(100, 1); S.addDrops(100);
  }
  if (i % (30 * 30) === 0) {
    const ants = S.ANTS();
    let nan = ants.filter((a) => !isFinite(a.x) || !isFinite(a.y)).length;
    let out = ants.filter((a) => a.y > S.groundRaw[Math.floor(a.x / 0.5)] - 0.3).length;
    let loose = 0, fung = 0; for (let k = 0; k < S.mat.length; k++) { if (S.mat[k] === S.M_LOOSE || S.mat[k] === S.M_FRASS) loose++; if (S.mat[k] === S.M_FUNGUS) fung++; }
    console.log(`t=${(i / 30).toFixed(0)}s day ${S.C.day} ${(S.C.min / 60).toFixed(1)}h workers ${S.workers()} brood ${S.broodCount()} sugar ${S.C.sugar.toFixed(1)} prot ${S.C.protein.toFixed(1)} seeds ${S.C.seeds} dug ${S.C.stats.dug} born ${S.C.stats.born} died ${S.C.stats.died} open ${S.openEls().length} area ${S.chamberArea().toFixed(0)} fields ${S.FIELDS.size} frontier ${S.frontier.length} out ${out} nan ${nan} loose ${loose} fungus ${fung} water ${S.C.water.toFixed(2)}`);
    console.log('   tasks', JSON.stringify(S.TASKN), 'need', JSON.stringify(S.NEED));
  }
}
console.log('sim ms', Date.now() - t1, 'per step', ((Date.now() - t1) / steps).toFixed(2));
console.log('events', JSON.stringify(counts));
