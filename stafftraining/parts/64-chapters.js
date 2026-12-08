// ---------- lessons 7-18 go in after Basic Training and before the Advanced Course ----------
const STORY = STORY_EVERYDAY.concat(STORY_COMPANY, STORY_HOLIDAYS);
LESSONS.splice(BASIC_COUNT, 0, ...STORY);
const ADV_START = BASIC_COUNT + STORY.length;
// the index of the last lesson in each chapter (Basic, Everyday Life, Company, Holidays)
const CHAPTER_END = [BASIC_COUNT - 1, BASIC_COUNT + STORY_EVERYDAY.length - 1, BASIC_COUNT + STORY_EVERYDAY.length + STORY_COMPANY.length - 1, ADV_START - 1];
const lessonIndex = id => LESSONS.findIndex(L => L.id === id);

// lesson-only props (ornaments, the gravy boat): defined in plan coordinates, added after the usual set
{
  const base = propsReset;
  propsReset = function () {
    base();
    const L = LESSON; if (L && L.hideProps) for (let i = PROPS.length - 1; i >= 0; i--) if (L.hideProps.includes(PROPS[i].def.id)) PROPS.splice(i, 1);   // clear a surface for the lesson's own set dressing
    if (!L || !L.props) return;
    for (const d of L.props) { const f = FBY[d.surf]; if (!f) continue;
      const def = Object.assign({ frag: false, annoy: 8, loud: 0.6 }, d, { frag: !!d.frag }); propPlace(def);
      PROPS.push({ def, x: def.x, y: f.top, z: def.z, st: 'home', vx: 0, vy: 0, vz: 0, rot: (def.x * 7 + def.z * 3) % 6.28, tilt: 0, t: 0, shards: null, fetcher: null, by: 0 }); }
  };
  const shape = drawPropShape;
  drawPropShape = function (p, x, y, z, ry, rx) {
    const s = p.def.shape;
    if (s === 'ornament') { pushXf(x, y, z, ry, rx, 0); sph(0, 0.055, 0, 0.05, C(p.def.col || '#d9442e', p.def.frag ? 0.2 : 0)); cyl(0, 0.11, 0, 0.012, 0.016, C('#d9b24a')); popXf(); return; }
    if (s === 'treats') { pushXf(x, y, z, ry, rx, 0); put('box', 0, 0.075, 0, 0, 0, 0, 0.12, 0.15, 0.05, C('#e2534a')); put('box', 0, 0.158, 0, 0, 0, 0, 0.12, 0.02, 0.03, C('#c23d35')); put('sph', 0, 0.085, 0.027, 0, 0, 0, 0.06, 0.06, 0.01, C('#f6e7b5')); popXf(); return; }
    if (s === 'gravy') { pushXf(x, y, z, ry, rx, 0); put('sph', 0, 0.04, 0, 0, 0, 0, 0.16, 0.08, 0.09, C('#f6f3ea')); put('sph', 0, 0.075, 0, 0, 0, 0, 0.12, 0.02, 0.07, C('#8a5a34')); popXf(); return; }
    shape(p, x, y, z, ry, rx);
  };
  // broken ornaments and gravy leave the right colours behind
  PCOL.ornament = C('#bfe3ff'); PCOL.gravy = C('#f6f3ea'); PCOL.treats = C('#e2534a');
}
