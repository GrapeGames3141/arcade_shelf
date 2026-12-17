// Each row is one lyric phrase. A dash after the pitch holds another beat.
// A tilde is a syllable carried from the last note. The tunes are in C.
export const carols=[
  ['Silent Night',0,126,[
    ['G4-- A4 G4- E4----','Si· lent ~ night,'],
    ['G4-- A4 G4- E4----','ho· ly ~ night!'],
    ['D5--- D5- B4----','All is calm,'],
    ['C5--- C5- G4----','all is bright.']
  ]],
  ['Away in a Manger',1,135,[
    ['G4 G4- F4 E4- E4 D4-','A· way in a man· ger,'],
    ['C4 C4- B3 A3- G3---','no crib for a bed,'],
    ['G3 C4- C4 D4- E4','the lit· tle Lord Je·'],
    ['E4- D4 C4- D4 E4---','sus laid down his head.']
  ]],
  ['Joy to the World',2,152,[
    ['C5--- B4-- A4 G4-----','Joy to the world!'],
    ['F4- E4--- D4--- C4-----','The Lord is come.'],
    ['G4- A4--- A4- B4--- B4- C5-----','Let earth re· ceive her King!'],
    ['C5 C5 B4 A4 G4- G4','Let ev· ery heart pre· pare'],
    ['F4 E4 D4- C4-----','him ~ ~ room.']
  ]],
  ['Good King Wenceslas',0,143,[
    ['C4 C4 C4 D4 C4 C4 G3-','Good King Wen· ces· las looked out'],
    ['A3 G3 A3 B3 C4- C4-','on the feast of Ste· phen,'],
    ['C4 C4 C4 D4 C4 C4 G3-','when the snow lay round a· bout,'],
    ['A3 G3 A3 B3 C4- C4-','deep and crisp and e· ven.']
  ]],
  ['Deck the Halls',3,165,[
    ['G4-- F4 E4- D4- C4- D4- E4- C4-','Deck the halls with boughs of hol· ly,'],
    ['D4 E4 F4 D4 E4-- D4 C4- B3- C4---','Fa la la la la, la la la la!'],
    ['G4-- F4 E4- D4- C4- D4- E4- C4-','’Tis the sea· son to be jol· ly,'],
    ['D4 E4 F4 D4 E4-- D4 C4- B3- C4---','Fa la la la la, la la la la!']
  ]],
  ['Jingle Bells',0,154,[
    ['E4 E4 E4- E4 E4 E4-','Jin· gle bells, jin· gle bells,'],
    ['E4 G4 C4- D4 E4---','jin· gle all the way!'],
    ['F4 F4 F4 F4 F4 E4 E4 E4','Oh, what fun it is to ride in'],
    ['E4 D4 D4 E4 D4- G4-','a one-· horse o· pen sleigh!']
  ]],
  ['O Come, All Ye Faithful',4,112,[
    ['C4 C4- G3 C4 D4- G3-','O come, all ye faith· ful,'],
    ['E4 D4 E4 F4 E4- D4-','joy· ful and tri· um· phant!'],
    ['C4 C4- B3 A3 B3 C4 D4 E4 B3- A3 G3---','O come ye, O come ye to Beth· le· ~ hem.']
  ]],
  ['Hark! The Herald Angels Sing',0,109,[
    ['G3 C4 C4- B3 C4 E4 E4 D4-','Hark! The her· ald an· gels sing, ~'],
    ['G4 G4 G4- F4 E4 D4 E4---','Glo· ry to the new· born King!'],
    ['G3 C4 C4- B3 C4 E4 E4 D4-','Peace on earth and mer· cy mild, ~'],
    ['G4 D4 D4- B3 B3 A3 G3---','God and sin· ners re· con· ciled.']
  ]],
  ['We Wish You a Merry Christmas',5,146,[
    ['G3 C4 C4 D4 C4 B3 A3 A3-','We wish you a Mer· ry Christ· mas,'],
    ['A3 D4 D4 E4 D4 C4 B3 G3-','we wish you a Mer· ry Christ· mas,'],
    ['G3 E4 E4 F4 E4 D4 C4 A3-','we wish you a Mer· ry Christ· mas'],
    ['G3 G3 A3 D4 B3 C4---','and a Hap· py New Year!']
  ]]
].map(([name,week,bpm,phrases])=>({name,week,bpm,phrases}));

export function score(song,easy=false) {
  const unit=60000/song.bpm*(easy?1.36:1);
  const notes=[];
  let time=0;
  for(const [phrase,words] of song.phrases) {
    const syllables=words.split(' ');
    const lyric=syllables.filter(x=>x!=='~').join(' ').replaceAll('· ','');
    phrase.split(' ').forEach((token,i)=>{
      const [,pitch,oct,holds]=token.match(/^([A-G])([3-6])(-*)$/);
      const midi=(+oct+1)*12+{C:0,D:2,E:4,F:5,G:7,A:9,B:11}[pitch];
      const length=unit*(holds.length+1);
      notes.push({time,length,midi,lyric,index:i,count:syllables.length});
      time+=length;
    });
  }
  return {notes,duration:time};
}
