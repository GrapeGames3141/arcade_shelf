// A history position is the count of events already applied. A checkpoint keeps
// the wetness and relief as well as colour, so resuming a painting is lossless.
(function(root) {
  'use strict';
  const B=typeof module!=='undefined' ? require('./paint.js') : root.Bristle;
  class Timeline {
    constructor(doc) {
      this.doc=B.validate(doc);
      this.surface=new B.Surface(doc);
      this.index=0;
      this.cache=new Map();
      this.limit=Math.max(2,Math.min(10,Math.floor(85000000/(doc.width*doc.height*6))));
      this.passes=[];
      this.counts=[0];
      this.events.forEach((e,i)=>this.record(e,i));
    }
    get events(){return this.doc.events;}
    get length(){return this.events.length;}
    get count(){return this.counts[this.index];}
    get pass(){return this.passes.findLast(p=>p.index<=this.index);}
    record(e,i){
      if(e.type==='layer') this.passes.push({name:e.name,index:i+1});
      this.counts[i+1]=this.counts[i]+(e.type==='stroke'?1:0);
    }
    remember(){
      if(!this.index || this.cache.has(this.index)) return;
      if(this.cache.size>=this.limit) this.cache.delete(this.cache.keys().next().value);
      this.cache.set(this.index,this.surface.snapshot());
    }
    // Pick the nearest earlier checkpoint. Playback bypasses this function.
    prepare(target){
      if(!Number.isInteger(target) || target<0 || target>this.length) throw Error('Invalid history position.');
      let from=this.index<=target?this.index:0;
      for(const i of this.cache.keys()) if(i<=target && i>from) from=i;
      if(this.index===from) return;
      if(from===0) this.surface.ground(this.doc.paper,this.doc.seed);
      else this.surface.restore(this.cache.get(from));
      this.index=from;
    }
    advance(){
      if(this.index===this.length) return;
      this.surface.apply(this.events[this.index++]);
      if(this.index===this.length || this.events[this.index]?.type==='layer' ||
          (this.index%600===0 && this.events[this.index-1].size>=40)) this.remember();
    }
    // Seek only when moving backwards or jumping. Normal edits paint directly.
    seek(target){
      this.prepare(target);
      while(this.index<target) this.advance();
    }
    append(e,painted=false){
      if(this.index<this.length){
        this.events.length=this.index;
        this.counts.length=this.index+1;
        this.passes=this.passes.filter(p=>p.index<=this.index);
        for(const i of this.cache.keys()) if(i>this.index) this.cache.delete(i);
      }
      if(!painted) this.surface.apply(e);
      this.record(e,this.index);
      this.events.push(e);
      ++this.index;
    }
    current(){ return {...this.doc,events:this.events.slice(0,this.index)}; }
  }
  if(typeof module!=='undefined') module.exports=Timeline;
  else root.Timeline=Timeline;
})(globalThis);
