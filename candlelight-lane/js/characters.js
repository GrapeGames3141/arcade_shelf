import {box,dot,line,path,group,oval,pine,red,teal,ink,gold,snow,brown} from './ink.js';
import {times} from './ui.js';

export const dyes=[red,teal,'#e9a332','#476195',pine,'#9d5072'];
// Name, description, story, skin, hair shape, hair color, coat, accessory, width.
const neighbors={
 tess:['Tess','Schoolchild in a gold coat','Tess and her dads make gift tags with potato stamps.',5,'braids',0,2,'',.88],
 jo:['Jo','Mail carrier in a navy coat','Jo knows which houses need an extra mitten.',3,'curls',1,3,'',1.2],
 ari:['Ari','A parent carrying baby Bea','Ari sings the low notes. Bea loves the high ones.',2,'straight',1,1,'baby',1.05],
 iris:['Iris','Gray curls above a white apron','Iris makes wooden toys for her grandson Ben and his friends.',1,'curls',3,4,'apron',1.19],
 mina:['Mina','Ice cream maker with dark braids','Mina invented a peppermint sundae with extra crunch.',3,'braids',0,5,'apron',.97],
 lou:['Lou','Grandmother with silver hair and a berry coat','Lou and Kit run the tree lot with help from the grandkids.',4,'coils',3,0,'',1.12],
 kit:['Kit','Grandpa in a gold coat with gray hair','Kit plants a new tree for each one that leaves the lot.',2,'bald',3,2,'',1.18],
 sam:['Sam','Stationmaster wearing a bow tie','Sam keeps a step stool handy for the smallest passengers.',5,'straight',0,3,'bow',1.12],
 june:['June','Librarian with auburn curls','June saves the best voices for story time.',0,'curls',2,4,'',.95],
 anil:['Anil','Schoolteacher with glasses and straight dark hair','Anil helps the class turn paper scraps into village lights.',3,'straight',0,2,'glasses',1],
 nia:['Nia','Child with coily hair and a turquoise wheelchair','Nia makes up songs with her two moms. Listen for her high notes!',4,'coils',0,0,'wheels',1],
 ben:['Ben','Child with round glasses and a red pompom hat','Ben and his dad put paper stars in their window.',1,'straight',2,1,'glasses',.88],
 rosa:['Rosa','Baker with curls and a white apron','Rosa saves the first warm cookies for the singers.',3,'curls',1,0,'apron',1.17],
 ellis:['Ellis','Lamplighter with gray hair and a cane','Ellis lights the lane just as the first star comes out.',5,'bald',3,4,'cane',1.02],
 mae:['Mae','Farmer with braids in a blue coat','Mae grows pumpkins and loves a good sleigh ride.',2,'braids',0,3,'',1]
};
const creatures={
 sprig:['Sprig','Cinnamon squirrel with a curled tail','Sprig hides acorns by the clock.','squirrel','#a76b46'],
 cat:['Marmalade','Orange tabby cat','Marmalade sleeps in the sundae shop window.','cat','#db9449'],
 penguin:['Puck','Black and white penguin','Puck is practicing a one-foot glide.','penguin',ink],
 goldie:['Goldie','Golden retriever with floppy ears','Goldie fetches the Sunday paper.','dog','#d89a44'],
 dot:['Dot','A Dalmatian with black spots','Dot can carry three letters at once.','dog',snow],
 deer:['Clover','Reindeer in a woolly scarf','Clover always shares the sleigh bells.','deer','#9c6245'],
 scout:['Scout','A singing beagle','Scout holds the last note longer than anyone.','dog','#cc8b53'],
 mouse:['Pipkin','Gray mouse in a tiny scarf','Pipkin sings from inside a mitten.','mouse','#9f9186'],
 redbird:['Ruby','A bright red cardinal','Ruby keeps time with a hopping dance.','bird',red],
 goose:['Flo','A snowy goose','Flo honks to say hello.','goose',snow],
 sheep:['Woolly','A fluffy cream lamb','Woolly snoozes through the last verse.','sheep',snow],
 pip:['Pip','A red-breasted robin on a branch','Pip whistles the first note for the choir.','bird','#96674a'],
 oat:['Oat','A chestnut pony with a cream mane','Oat pulls the sleigh and nods to the beat.','pony','#ae6443'],
 owl:['Ollie','A small tawny owl','Ollie counts the chimes from the chapel roof.','owl','#9b664b'],
 bun:['Button','A white rabbit with long ears','Button leaves tiny tracks in the snow.','rabbit',snow],
 fox:['Fern','A fox with a white-tipped tail','Fern keeps warm in a big fluffy tail.','fox','#d76031']
};
export const cast=Object.fromEntries(Object.entries({...neighbors,...creatures}).map(([id,[name,alt,bio]])=>[id,{id,name,alt,bio,animal:!!creatures[id]}]));
const skins=['#ffdfb3','#f4bd8b','#db925e','#b87046','#884733','#573024'];
const hairColors=['#272032','#63382b','#aa5432','#e3dfce','#ffcd75'];
// Everyone stands on the same baseline (0,0) and can wear the choir scarves.
export function character(id,x=0,y=0,s=1,look={},live=false) {
  const who=cast[id];
  if(!who)return '';
  const scarf=dyes[look.scarf??2];
  const target=live?`<circle cy="${who.animal?-23:-44}" r="1" stroke="transparent" stroke-width="44" vector-effect="non-scaling-stroke" fill="transparent"/>`:'';
  const art=who.animal?animal(id,scarf,look.coat):person(id,scarf,look.coat);
  return group(`<title>${who.name} · ${who.alt}</title>${target}${art}`,x,y,s,
    live?`data-who="${id}" class="resident ${id}"`:'');
}
function person(id,scarf,outfit) {
  const [,,,tone,style,hue,coat,prop,width]=neighbors[id];
  const skin=skins[tone],hair=hairColors[hue],color=dyes[outfit??coat];
  const wheels=prop==='wheels';
  const hat=['straight','curls','braids'].includes(style)&&prop!=='apron';
  const locks=style==='coils'||style==='curls'?times(11,i=>dot(Math.cos(i*.38+2.8)*16,-59+Math.sin(i*.38+2.8)*15,style==='coils'?8:6,hair)):
    style==='braids'?times(8,i=>dot(i%2?17:-17,-57+Math.floor(i/2)*6,4.5,hair)):
    style==='bald'?oval(-16,-55,4,7,hair)+oval(16,-55,4,7,hair):path('M-17-58Q-17-88 17-62L19-54 6-64Q-4-57-17-58',hair);
  const body=times(2,i=>group(box(-4,-19,8,17,ink)+box(-6,-9,13,9,brown,3)+box(-5,-9,11,3,snow),i?8:-8,0))
    +line('M-11-36L-21-21M11-36L21-22',color,10)+dot(-21,-21,5,scarf)+dot(21,-22,5,scarf)
    +path('M-13-39Q0-50 13-39L18-14Q0-9-18-14Z',color)
    +times(3,i=>dot(0,-33+7*i,1.6,snow))
    +(prop==='apron'?path('M-7-38H7L8-28 15-14H-15L-8-28Z',snow)+line('M-6-23h12',red):'')
    +(prop==='cane'?line('M22-21q6-5 6 2v18',brown,3):'')
    +(prop==='baby'?oval(9,-29,13,16,gold)+dot(9,-35,8,skin)+dot(6,-36,1,ink)+dot(12,-36,1,ink)+line('M-2-28l21 6',snow,4):'')
    +box(-16,-46,32,9,scarf,4)+box(-12,-44,7,20,scarf,2)+line('M-12-29h7',snow,2)
    +(prop==='bow'?path('M0-39L-9-44V-34L0-39L9-44V-34Z',red):'');
  return (wheels?box(-24,-34,44,27,teal,5):'')+group(body,0,wheels?-4:0,`${width} 1`)
    +dot(-16,-55,4,skin)+dot(16,-55,4,skin)+oval(0,-58,17,16,skin)+locks
    +times(2,i=>dot(i?6:-6,-56,2,'#211c26')+oval(i?11:-11,-52,3,1.6,'#e65b4d88'))
    +line('M-3-51q3 4 6 0','#542331',1.7)
    +(prop==='glasses'?line('M-1-56a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0h2a5.5 5.5 0 1 1 11 0 5.5 5.5 0 0 1-11 0',ink,1.6):'')
    +(hat?path('M-18-65Q-15-87 0-82Q17-80 18-65Z',scarf)+box(-20,-68,40,7,snow,3)+dot(0,-83,6,snow):'')
    +(wheels?dot(-12,-16,16,ink)+dot(-12,-16,12,'#9be0d5')+times(4,i=>`<g transform="rotate(${i*45} -12 -16)">${line('M-12-28v24',teal,1.7)}</g>`)+dot(-12,-16,4,ink)+line('M4-10H20L13-23',teal,4)+dot(20,-5,5,ink):'');
}
function animal(id,scarf,coat){
  const [,,,kind,fur]=creatures[id], c=fur===snow?'#b0cecf':fur, bird=['bird','owl','penguin','goose'].includes(kind);
  const pony=['pony','deer'].includes(kind);
  const ears={rabbit:'M-11-32Q-24-67-11-60L-4-34M5-31Q4-66 16-59L12-30',fox:'M-14-30L-15-48 0-35 13-48 14-28',cat:'M-14-27L-14-44 0-34 15-44 14-27',dog:'M-7-35Q-24-41-18-16L-10-23M8-36Q23-42 18-16L9-24'};
  if(kind==='goose')return oval(0,-12,20,11,c)+line('M11-14Q6-34 14-39',c,10)+dot(15,-40,8,c)+dot(17,-42,1.6,ink)+path('M20-40L33-36 20-35Z',gold)+line('M6-25h9',scarf,5)+line('M-10-17l9 6',snow,5);
  if(kind==='sheep')return line('M-11-16v14M8-16v14',brown,5)+times(7,i=>dot(Math.sin(i*.9)*13,-21+Math.cos(i*.9)*8,10,c))+oval(10,-25,11,12,brown)+dot(6,-27,2,snow)+dot(14,-27,2,snow)+line('M2-14h16',scarf,5);
  if(pony)return line('M-18-19v17M-8-18v16M9-20v18M17-18v16',brown,5)+path('M-17-27q-21-8-18 17l12-10',snow)
    +oval(0,-23,24,12,c)+path('M4-27L14-50 22-59 26-48 40-38Q45-25 24-31L19-15Z',c)
    +line('M10-31Q11-49 19-48',snow,6)+dot(25,-42,2,ink)+oval(36,-34,6,4,snow)
    +line('M12-31L22-27',scarf,5)+(kind==='deer'?line('M19-51L11-66M15-59H7M23-54L27-67M25-60H34',brown,3):'');
  return (id==='pip'?line('M-26 0l51-3m-15 1 8-6',brown,3):'')
    +(kind==='fox'||kind==='squirrel'?path('M-6-6Q-40-5-32-35Q-11-32-6-6',c)+dot(-30,-32,5,snow):'')
    +oval(-7,-3,6,3,brown)+oval(7,-3,6,3,brown)+oval(0,-16,15,15,c)
    +oval(1,-13,10,11,kind==='bird'?red:snow)
    +path(ears[kind]||'',kind==='dog'?brown:c)
    +(kind==='mouse'?dot(-12,-37,8,c)+dot(12,-37,8,c):'')
    +dot(0,-29,14,c)
    +(id==='dot'?dot(-7,-32,5,ink)+dot(6,-9,3,ink):'')
    +(id==='redbird'?path('M-8-36L-5-51 5-40Z',red):'')
    +(kind==='cat'?line('M-6-41l2 5M0-42v6M6-41l-2 5',brown,2):'')
    +times(2,i=>(kind==='owl'?dot(i?6:-6,-29,6,snow):'')+dot(i?6:-6,-29,2.3,ink))
    +path('M-4-25H4L0-20Z',bird?gold:ink)
    +line('M-13-19Q0-15 13-19M-10-17l-6 9',scarf,4)
    +(coat==null?'':path('M-14-35Q0-57 14-35Z',dyes[coat])+dot(0,-46,4,snow));
}
