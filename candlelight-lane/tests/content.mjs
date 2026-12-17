import assert from 'node:assert/strict';
import {pieces,extras} from '../js/pieces.js';
import {cast} from '../js/characters.js';
import {sundays} from '../js/wreath.js';
import {carols,score} from '../js/carols.js';
assert.equal(pieces.length,24);
assert.equal(new Set([...pieces,...extras].map(p=>p.id)).size,24+extras.length);
for(const p of pieces){
  assert.ok(cast[p.resident],p.id);
  assert.doesNotMatch(p.template(3,true),/undefined|NaN/);
}
for(let y=2000;y<=2040;y++){
  const days=sundays(y);
  assert.ok(days.every(d=>d.getDay()===0));
  assert.ok(days[3].getDate()>=18 && days[3].getDate()<=24);
}
for(const song of carols){
  for(const [notes,lyrics] of song.phrases)
    assert.equal(notes.split(' ').length,lyrics.split(' ').length,song.name+' '+lyrics);
  assert.ok(score(song,true).duration>score(song).duration);
}
console.log('Art, cast, Advent Sundays and lyric alignment passed');
