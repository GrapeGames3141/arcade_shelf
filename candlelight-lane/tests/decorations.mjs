import assert from 'node:assert/strict';
import {pieces,extras} from '../js/pieces.js';
import {objects} from '../js/builder.js';
import {defaults,parseSave} from '../js/save.js';
import {isDecoration,fits,removePiece,trim} from '../js/decorations.js';

const piece=(id,y=400)=>({id,x:480,y,r:0,flip:false});
const roundTrip=s=>parseSave(JSON.stringify(s));
const state=defaults();
state.opened=[2,4,23,24];
state.rewards=extras.map(p=>p.id);
state.layout=[piece('home'),piece('wagon'),piece('tree')];

// The old game saved decorations as loose pieces, including a snapped topper.
const old=structuredClone(state);
delete old.decorations;
old.layout.push(piece('garland'),piece('wreath'),piece('star',270));
const migrated=roundTrip(old);
assert.deepEqual(migrated.layout,state.layout);
assert.deepEqual(migrated.decorations,{star:'tree'});
assert.deepEqual(migrated.rewards,state.rewards);
assert.deepEqual(roundTrip(migrated),migrated);
assert.equal(isDecoration('extra-lamp'),false);
assert.equal(fits('star','home'),false);
assert.equal(fits('wreath','wagon'),false);
assert.equal(fits('cookies','tree'),false);
assert.equal(fits('lights','lot'),true);
assert.equal(fits('ornament','pines'),true);
for(const p of pieces){
  const ids=[...state.rewards,'star'].filter(id=>fits(id,p.id));
  const attachments=Object.fromEntries(ids.map(id=>[id,p.id]));
  const art=trim(p.id,attachments);
  assert.doesNotMatch(art,/NaN|undefined/);
  assert.equal(!!art,ids.length>0);
  if(p.house)assert.ok(ids.includes('wreath')&&ids.includes('garland'));
}

state.decorations={wreath:'home',garland:'home',lights:'home',bunting:'home',star:'tree'};
assert.deepEqual(roundTrip(state),state);
const before=objects(state);
assert.equal((before.match(/class="placed"/g)||[]).length,3);
assert.match(before,/data-trim="wreath garland lights bunting"/);
const art=trim('home',state.decorations);
Object.assign(state.layout[0],{x:820,r:3,flip:true});
assert.notEqual(objects(state),before);
assert.ok(objects(state).includes(art));
assert.throws(()=>roundTrip({...state,decorations:{wreath:'wagon'}}));
assert.throws(()=>roundTrip({...state,decorations:{garland:'bakery'}}));
assert.throws(()=>roundTrip({...state,rewards:[]}));
removePiece(state,'home');
assert.deepEqual(roundTrip(state).decorations,{star:'tree'});
assert.ok(state.rewards.includes('wreath'));
console.log('Decoration mounts, transforms, old saves, validation and removal passed');
