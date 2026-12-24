// Settings the shared kit reads: quality steps, frame uniforms, texture units.
const QUAL = [
  { n: 'LOW', dpr: 1, px: .95e6, msaa: 0, sh: 1024, cast: 768, bloom: 4, tex: 256, adapt: 1, motes: 16 }, { n: 'MEDIUM', dpr: 1.35, px: 1.9e6, msaa: 2, sh: 1536, cast: 1024, bloom: 5, tex: 512, adapt: 1, motes: 30 },
  { n: 'HIGH', dpr: 1.8, px: 3.6e6, msaa: 4, sh: 2048, cast: 1536, bloom: 5, tex: 512, adapt: 1, motes: 46 }, { n: 'MAX', dpr: 3, px: 9e6, msaa: 4, sh: 4096, cast: 2048, bloom: 6, tex: 1024, adapt: 0, motes: 70 },
];
const UBF = [['mat4', 'uVP'], ['mat4', 'uLVP'], ['vec4', 'uCam'], ['vec4', 'uLamp'], ['vec4', 'uLampC'], ['vec4', 'uSky'], ['vec4', 'uGnd'], ['vec4', 'uFill'], ['vec4', 'uFillC'], ['vec4', 'uMisc'], ['vec4', 'uShow']];
const TU = { uTex: 0, uSh: 1, uCast: 2, uOver: 3, uSrc: 4, uBloom: 5, uC1: 6, uC2: 7 };
