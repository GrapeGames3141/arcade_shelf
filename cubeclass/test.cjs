'use strict';
// Run with node cubeclass/test.cjs. Exercise the actual standalone game's rules.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const html = fs.readFileSync(__dirname+'/cubeclass.html','utf8');
const source = html.match(/<script id="logic">([\s\S]*?)<\/script>/)[1];
const {solved,turn,play,moves,edges,corners,scramble,lessonPlan,resolveCube,validation,won,inverse} =
  new Function(source+';return {solved,turn,play,moves,edges,corners,scramble,lessonPlan,resolveCube,validation,won,inverse}')();
let seed=681;
const random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
const rotated=(s,g)=>{
  const r=s.slice();
  g.forEach((k,j)=>r[k]=s[g[(j+1)%g.length]]);
  return r;
};
for(const m of moves){
  const s=turn(solved,m);
  assert.deepEqual(play(s,[inverse(m)]),solved);
  assert.deepEqual(play(s,[m,m,m]),solved);
  assert.equal(validation(s),'');
  assert.equal(lessonPlan(s).flatMap(g=>g.ms).length,1);
}
// A clockwise front turn carries the bottom row of U to the left column of R.
const numbered=solved.map((_,i)=>i);
assert.deepEqual([9,12,15].map(i=>turn(numbered,'F')[i]),[6,7,8]);
assert.match(resolveCube(rotated(solved,edges[0])).error,/flipped/);
assert.match(resolveCube(rotated(solved,corners[0])).error,/twisted/);
assert.match(resolveCube(rotated(solved,corners[3].slice(1))).error,/mirrored/);
let impossible=rotated(solved,[edges[0][1],edges[1][1]]);
assert.match(resolveCube(impossible).error,/swapped/);
impossible[0]=-1;
assert.ok(resolveCube(impossible).error);
const empty=resolveCube(solved.map(()=>-1));
assert.ok(empty.ambiguous && won(empty.state));
const allStages=new Set();
let longest=0;
for(let i=0;i<1000;i++){
  const original=play(solved,scramble(random));
  const palette=[3,0,4,2,5,1];
  const chance=[0,.07,.18,.4,.7][i%5];
  const visible=original.map(c=>random()<chance?-1:palette[c]);
  const r=resolveCube(visible);
  assert.equal(r.error,undefined);
  assert.equal(validation(r.state),'');
  assert.ok(visible.every((v,j)=>v===-1||r.full[j]===v));
  if(!r.ambiguous)assert.deepEqual(r.state,original);
  let state=r.state, length=0;
  for(const group of lessonPlan(state)){
    state=play(state,group.ms);
    length+=group.ms.length;
    allStages.add(group.stage);
    if(group.stage>0&&group.stage<6)
      assert.ok(edges.slice(0,4).flat().every(x=>state[x]===solved[x]));
    if(group.stage>1&&group.stage<6)
      assert.ok(corners.slice(0,4).flat().every(x=>state[x]===solved[x]));
  }
  longest=Math.max(length,longest);
  assert.ok(won(state));
}
assert.equal(allStages.size,7);
console.log('All turns, legality checks, seven stages and 1,000 full or partial solves passed. Longest solve',longest);
