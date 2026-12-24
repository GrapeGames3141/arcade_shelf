// Settings the shared kit reads: save key, quality steps, frame uniforms, texture units.
const QUAL = [
  { n: 'LOW', dpr: 1, px: .95e6, msaa: 0, sh: 1024, bloom: 4, refl: 0, tex: 256, adapt: 1, motes: 14 }, { n: 'MEDIUM', dpr: 1.3, px: 1.9e6, msaa: 2, sh: 1536, bloom: 5, refl: .4, tex: 512, adapt: 1, motes: 30 },
  { n: 'HIGH', dpr: 1.75, px: 3.6e6, msaa: 4, sh: 2048, bloom: 5, refl: .5, tex: 512, adapt: 1, motes: 50 }, { n: 'MAX', dpr: 3, px: 9e6, msaa: 4, sh: 4096, bloom: 6, refl: 1, tex: 1024, adapt: 0, motes: 80 },
];
const NPL = 10; // lamps the shader adds up
const UBF = [['mat4', 'uVP'], ['mat4', 'uShVP'], ['vec4', 'uCam'], ['vec4', 'uSunD'], ['vec4', 'uSunC'], ['vec4', 'uSky'], ['vec4', 'uGnd'], ['vec4', 'uRoom'], ['vec4', 'uScr'], ['vec4', 'uMisc'], ['vec4', 'uPL', NPL], ['vec4', 'uPC', NPL]];
const TU = { uTex: 0, uSh: 1, uAO: 2, uRefl: 3, uSrc: 4, uBloom: 5 };
