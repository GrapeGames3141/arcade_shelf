// Bristle's raster core. Plain script for file://, CommonJS for the painting bench.
(function (root) {
  'use strict';
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(v, b));
  function random(seed) {
    return () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const hex = c => '#' + Array.from(c).slice(0, 3).map(v =>
    Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');

  // A three-band approximation of opaque pigment mixing. Interpolate absorption /
  // scattering ratios, then solve for reflectance. A small diffuse floor avoids
  // letting a single zero channel dominate a mixture.
  const ks = Float32Array.from({length: 256}, (_, v) => {
    const r = (v + 24) / 279;
    return (1 - r) ** 2 / (2 * r);
  });
  function channel(a, b, t) {
    const k = ks[a] * (1 - t) + ks[b] * t;
    return clamp(279 / (1 + k + Math.sqrt(k * (k + 2))) - 24, 0, 255);
  }
  function mix(a, b, t) {
    const x = rgb(a), y = rgb(b);
    return hex(x.map((v, i) => channel(v, y[i], clamp(t))));
  }
  const shapes = {
    filbert: {depth:.48, split:.075, curve:1, density:1.08},
    bright:  {depth:.29, split:.11, curve:0, density:.98},
    rake:    {depth:.24, split:.36, curve:.35, density:.58},
    round:   {depth:.92, split:.025, curve:1, density:1.25}
  };

  class Surface {
    constructor(doc) {
      this.w = doc.width;
      this.h = doc.height;
      const n = this.w * this.h;
      this.paint = new Uint8ClampedArray(n * 4);
      this.wet = new Uint8ClampedArray(n);
      this.height = new Uint8ClampedArray(n);
      this.tooth = new Uint8Array(n);
      this.display = new Uint8ClampedArray(n * 4);
      this.ground(doc.paper, doc.seed);
    }
    ground(paper, seed) {
      this.wet.fill(0); this.height.fill(0);
      const rand = random(seed), c = rgb(paper);
      const xs = Float32Array.from({length:this.w}, (_, x) =>
        Math.sin(x * 2.03 + rand() * .4) * .16 + (rand() - .5) * .15);
      for (let y = 0, i = 0; y < this.h; ++y) {
        const ys = Math.sin(y * 1.74 + rand() * .45) * .14 + (rand() - .5) * .13;
        for (let x = 0; x < this.w; ++x, ++i) {
          const f = clamp(.5 + xs[x] + ys + (rand() - .5) * .59);
          this.tooth[i] = f * 255;
          for (let k = 0; k < 3; ++k) this.paint[i*4+k] = c[k] + (f-.5)*8;
          this.paint[i*4+3] = 255;
        }
      }
      this.full();
    }
    full() { this.dirty = [0, 0, this.w, this.h]; }
    mark(left, top, right, bottom) {
      const d = this.dirty;
      d[0] = Math.min(left, d[0]); d[1] = Math.min(top, d[1]);
      d[2] = Math.max(right, d[2]); d[3] = Math.max(bottom, d[3]);
    }
    // Relief lighting is view-only. The brush samples pigment, never a baked shadow.
    develop() {
      const d = this.dirty, w = this.w, h = this.height, p = this.paint, out = this.display;
      if (d[2] <= d[0]) return null;
      const x1 = Math.max(0, d[0]-1), x2 = Math.min(w, d[2]+1);
      const y1 = Math.max(0, d[1]-1), y2 = Math.min(this.h, d[3]+1);
      for (let y=y1; y<y2; ++y) for (let x=x1; x<x2; ++x) {
        const i = y*w+x, j = 4*i;
        const slope = (x ? h[i]-h[i-1] : 0) * .24 + (y ? h[i]-h[i-w] : 0) * .36;
        const light = clamp(slope,-16,23) + (this.tooth[i]-127) * .039;
        out[j] = p[j]+light; out[j+1] = p[j+1]+light; out[j+2] = p[j+2]+light;
        out[j+3] = 255;
      }
      this.dirty = [w, this.h, 0, 0];
      return [x1,y1,x2-x1,y2-y1];
    }
    sample(x, y) {
      const j = 4*(Math.floor(clamp(y,0,this.h-1))*this.w + Math.floor(clamp(x,0,this.w-1)));
      return hex(this.paint.subarray(j, j+3));
    }
    snapshot() { return [this.paint.slice(), this.wet.slice(), this.height.slice()]; }
    restore(s) {
      this.paint.set(s[0]); this.wet.set(s[1]); this.height.set(s[2]); this.full();
    }
    apply(e) {
      if (e.type === 'dry' || (e.type === 'layer' && e.dry)) this.wet.fill(0);
      if (e.type === 'stroke') {
        const brush = new Brush(this, e);
        for (const point of e.points) brush.push(point);
        brush.end();
      }
    }
  }

  class Brush {
    constructor(surface, event) {
      this.s = surface;
      this.e = event;
      this.shape = shapes[event.brush];
      this.count = Math.max(3, Math.ceil(this.shape.density * event.size));
      const rand = random(event.seed), color = rgb(event.color);
      this.phase = rand() * 6.28;
      this.hairs = Array.from({length:this.count}, (_, i) => {
        const empty = rand() < this.shape.split && this.count > 6;
        const shift = (rand()-.5)*15 + Math.sin(i*.57+this.phase)*4;
        return {
          color: color.map(v => clamp(v+shift,0,255)),
          pigment: color.slice(),
          load: event.load * (.78 + .34 * rand()),
          strength: empty ? .028 : .52 + .64*rand(),
          tip: (rand()-.5)*.52,
          wear: .72 + .6 * rand()
        };
      });
      this.next = this.distance = 0;
    }
    // Carry spacing across input samples. Subdividing a straight stroke does not
    // change the amount of paint deposited along it.
    push(point) {
      const last = this.last;
      this.last = point;
      if (!last) return;
      const dx = point[0]-last[0], dy = point[1]-last[1];
      const len = Math.hypot(dx,dy);
      if (len < 1e-6) return;
      const target = Math.atan2(dy,dx);
      if (this.heading === undefined) this.heading = target;
      while (this.next < len) {
        const t = this.next / len;
        const pressure = last[2] + (point[2]-last[2])*t;
        const a = target-this.heading;
        this.heading += Math.atan2(Math.sin(a),Math.cos(a))*.42;
        const step = Math.max(.56, this.e.size*(.25+.75*pressure)*this.shape.depth*.265);
        this.dab(last[0]+t*dx, last[1]+t*dy, pressure, step);
        this.distance += step;
        this.next += step;
      }
      this.next -= len;
    }
    end() {
      if (this.last && !this.distance) {
        this.heading = 0;
        this.dab(...this.last, 1, true);
      }
    }
    dab(x,y,pressure,step,dot=false) {
      const {s,e,shape,hairs,count} = this;
      const {paint,wet,height,tooth,w,h} = s;
      const angle = this.heading + e.angle*Math.PI/180;
      const cos = Math.cos(angle), sin = Math.sin(angle);
      const r = Math.max(.74, e.size*(.22+.78*pressure)*.5);
      const depth = Math.max(.78, r*shape.depth);
      const rx = Math.abs(sin)*r + Math.abs(cos)*depth*1.35;
      const ry = Math.abs(cos)*r + Math.abs(sin)*depth*1.35;
      const x0 = Math.max(0, Math.floor(x-rx)), x1 = Math.min(w, Math.ceil(x+rx));
      const y0 = Math.max(0, Math.floor(y-ry)), y1 = Math.min(h, Math.ceil(y+ry));
      if (x0 >= x1 || y0 >= y1) return;
      s.mark(x0,y0,x1,y1);
      const sweep = Math.sin(this.phase + this.distance/(e.size+1)*1.9)*.65;
      const wear = step*(.5+.5*pressure)/(68+e.size*14);
      // Sample in front of the ferrule before any of this dab is laid down.
      for (let j=0; j<count; ++j) {
        const hair=hairs[j], q=((j+.5)/count*2-1)*r;
        const u=Math.floor(x-sin*q+cos*depth*.74), v=Math.floor(y+cos*q+sin*depth*.74);
        const i=v*w+u;
        const wetness = u>=0 && v>=0 && u<w && v<h ? wet[i]/255 : 0;
        const pickup = e.mix*wetness*(.55+.45*pressure);
        if (pickup > 0) {
          for (let k=0; k<3; ++k) {
            const c=hair.color[k];
            hair.color[k] = channel(Math.round(c),paint[4*i+k],pickup*.32);
          }
          hair.load = Math.min(1, hair.load + pickup*wear*1.7);
        }
        for (let k=0; k<3; ++k) hair.pigment[k] = Math.round(hair.color[k]);
        hair.charge = clamp(hair.load*2.2);
        hair.load = Math.max(0,hair.load-wear*hair.wear);
      }
      const gain = e.flow * (.39+.61*pressure) * (dot ? 1.75 : 1);
      for (let iy=y0; iy<y1; ++iy) {
        const dy = iy+.5-y;
        for (let ix=x0; ix<x1; ++ix) {
          const dx = ix+.5-x;
          const across = (dy*cos-dx*sin)/r;
          if (Math.abs(across)>=1) continue;
          const hair = hairs[clamp(Math.floor((across+1)*count*.5+sweep),0,count-1)];
          const along = (dx*cos+dy*sin)/depth - hair.tip;
          const edge = 1 - along*along - shape.curve*across*across;
          if (edge<=0 || hair.charge<=0) continue;
          const i=iy*w+ix, o=i*4;
          const grain = tooth[i]/255;
          const contact = clamp(hair.charge*1.56 + grain*.9 - .72 + height[i]*.001);
          const softness = Math.min(1, edge*3.6, (1-Math.abs(across))*Math.min(15,r+1));
          const alpha = clamp(gain*hair.strength*softness*contact*(.77+grain*.38));
          if (alpha < .003) continue;
          const blend = wet[i] * e.mix / 255;
          for (let k=0; k<3; ++k) {
            const a=paint[o+k], b=hair.pigment[k];
            const layer = a+(b-a)*alpha;
            paint[o+k] = blend>.005 ? layer + (channel(a,b,alpha)-layer)*blend : layer;
          }
          wet[i] += (255-wet[i])*alpha*.82;
          height[i] += alpha*(hair.charge*hair.strength*13 - height[i]*.14);
        }
      }
    }
  }

  const validColor = v => typeof v==='string' && /^#[\da-f]{6}$/i.test(v);
  const range = (v,a,b) => Number.isFinite(v) && a<=v && v<=b;
  const label = s => typeof s==='string' && s.length<=100 && s.trim().length;
  const uint = v => Number.isInteger(v) && range(v,0,4294967295);
  function validate(d) {
    if (!d || d.version!==1 || !uint(d.width) || !uint(d.height) ||
        !range(d.width,64,4096) || !range(d.height,64,4096) || d.width*d.height>4096*2160 ||
        !label(d.title) || !uint(d.seed) || !validColor(d.paper) ||
        !Array.isArray(d.events) || d.events.length>60000)
      throw Error('Invalid Bristle document or unsupported canvas size.');
    let points=0, cost=0;
    for (const e of d.events) {
      if (e && (e.type==='dry' || (e.type==='layer' && label(e.name) && typeof e.dry==='boolean'))) continue;
      if (!e || e.type!=='stroke' || typeof e.brush!=='string' || !Object.hasOwn(shapes,e.brush) ||
          !validColor(e.color) || !uint(e.seed) || !range(e.size,1,256) || !range(e.angle,-90,90) ||
          ![e.flow,e.mix,e.load].every(v=>range(v,0,1)) || !Array.isArray(e.points) ||
          e.points.length===0 || (points+=e.points.length)>2000000)
        throw Error('Invalid stroke in Bristle document.');
      let prev;
      cost+=e.size*e.size;
      for (const p of e.points) {
        if (!Array.isArray(p) || p.length!==3 || !range(p[0],-8192,8192) ||
            !range(p[1],-8192,8192) || !range(p[2],0,1)) throw Error('Invalid stroke point.');
        if(prev) cost+=e.size*Math.hypot(prev[0]-p[0],prev[1]-p[1]);
        if(cost>650000000) throw Error('This study is too large to replay.');
        prev=p;
      }
    }
    return d;
  }
  const api = {Surface,Brush,random,rgb,hex,mix,validate,clamp,shapes};
  if (typeof module!=='undefined') module.exports = api;
  else root.Bristle = api;
})(globalThis);
