import assert from 'node:assert/strict';
import {defaults,clock,parseSave} from '../js/save.js';
const s=defaults();
s.settings.test=true;
for (const [date,day,practice] of [['2026-12-01',1,false],['2026-12-16',16,false],['2026-12-31',24,false],['2027-01-01',1,true]]) {
  s.settings.date=date;
  assert.equal(clock(s).day,day);
  assert.equal(clock(s).practice,practice);
}
s.opened=[1,3];
assert.equal(clock(s).target,2);
s.settings.date='2026-12-03';
assert.equal(clock(s).target,2);
assert.deepEqual(parseSave(JSON.stringify(s)),s);
assert.throws(()=>parseSave('{"version":1}'));
const bad={...s,layout:[{id:'missing',x:50,y:50,r:0,flip:false}]};
assert.throws(()=>parseSave(JSON.stringify(bad)));
s.settings.date='2027-01-04';
s.opened=[];
for(let i=1;i<=24;i++){
  assert.equal(clock(s).target,i);
  s.opened.push(i);
}
assert.equal(clock(s).target,undefined);
console.log('Date boundaries, catch-up and save checks passed');
