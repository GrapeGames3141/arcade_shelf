import {times,star,svg} from './ui.js';
import {group,path,line,box,dot,oval,type,tree,wreath,lights,snow,gold,red,teal,pine,ink,brown} from './ink.js';
import {character} from './characters.js';

export const districts=['Country Lane','Main Street','The Square','Town Center'];
export const themes=['Hope','Peace','Joy','Love'];
export const glow=['#ffbd4f','#fdda74','#ffac53','#ffda92'];
function windowpane(x,y,w,h,on=true,c=gold){
  return group(box(-3,-3,w+6,h+6,snow,2)+box(0,0,w,h,on?c:'#325466')+
    (on?box(2,2,w-4,h-4,'#ffe897',1):'')+
    line(`M0 ${h*.4}h${w}M${w/2} 0v${h}`,brown,2)+box(-5,h+1,w+10,4,snow,2),x,y);
}
function door(x,y,c=red){
  return group(box(-14,-45,28,46,snow,3)+box(-11,-43,22,43,c,2)+dot(7,-17,1.6,gold)+wreath(0,-30,.55)+box(-18,0,36,5,'#c0dcd9',2),x,y);
}
export function chimney(x,y) {
  return group(box(-7,0,14,31,brown)+box(-9,-3,18,6,snow,2)+`<g class="smoke">${dot(0,-11,5,'#fff6e39a')+dot(5,-19,7,'#fff6e378')+dot(12,-27,9,'#fff6e34a')}</g>`,x,y);
}
export function chapel(n=0){
  return path('M72 163V103L119 65 171 106V163Z','#f5d5a0')+
    path('M116 78H63L26 114H85Z',teal)+path('M116 78L172 114H185L121 67 51 67 19 107H32L59 78Z',snow)
    +box(35,66,45,97,'#d9b58e')+box(40,64,40,98,snow)+path('M30 66L59 6 89 66Z',pine)+path('M59 6L89 66H59Z',teal)
    +star(59,12,10)+box(31,64,57,7,snow,3)+box(48,77,22,29,ink,11)+path('M50 97Q55 91 54 88A5 5 0 0 1 64 88Q63 91 68 97Z',gold)+dot(59,99,2,gold)
    +times(3,i=>group(box(0,0,15,34,ink,8)+box(2,3,11,28,i<=n?gold:teal,6)+dot(7.5,10,4,red)+line('M2 17H13M7.5 4v27',brown,1.5),91+i*26,115))
    +door(59,162)+wreath(123,94,.68)+lights(32,66,53,7,.29,6)+tree(166,166,.48);
}
export function home(n=0){
  return chimney(131,64)+box(20,100,160,63,red)+times(9,i=>line(`M21 ${106+i*6}h158`,'#a83338',1))
    +path('M6 106L51 64 186 95V111L54 83Z',pine)+path('M6 105Q0 99 9 95L48 60Q52 56 59 60L187 90Q200 97 184 101L53 72Z',snow)
    +lights(60,80,120,12,.32,5)+windowpane(31,111,21,32,n>0)+door(79,162,pine)+box(102,108,65,43,snow)+box(105,111,59,37,'#ffe488')
    +(n?path('M117 147v-8q4-8 9 0v8Z',brown)+dot(121,133,4,brown):'')
    +tree(134,148,.25,pine,true)+line('M115 111v37M154 111v37',brown,2)+box(99,148,71,5,snow,2)
    +tree(14,165,.39)+tree(181,165,.33);
}
export function wagon(){
  return group(box(10,108,177,38,red,12)+path('M25 110L37 75H126L155 110Z',red)
    +path('M32 105L41 80H76V105ZM81 80H112V105H81ZM117 80H124L146 105H117Z','#afd9cd')
    +line('M22 119H176L88 125H18',snow,4)+box(31,72,103,6,snow,3)+box(5,136,189,8,'#8eacac',4)
    +dot(179,121,7,gold)+dot(181,119,4,snow)+times(2,i=>group(dot(0,0,17,ink)+dot(0,0,12,snow)+dot(0,0,7,teal),i?147:46,146))
    +path('M14 52L65 32 54 42 102 26 94 38 135 26 127 49 145 56 125 57 133 72 86 62 92 71 51 58 57 64Z',pine)+line('M16 52L65 32 54 42 102 26 94 38 134 26',snow,5)+line('M63 41V73M108 35V73','#d18a45',2));
}
function barn(){
  return path('M23 163V95L45 57 98 32 150 57 176 95V163Z',red)+times(13,i=>line(`M${28+i*12} 94v68`,'#9b3536',2))
    +line('M16 99L43 55 98 28 153 55 181 99',pine,13)+line('M15 92L40 50 98 23 155 50 183 92',snow,10)
    +windowpane(87,57,22,23)+box(49,99,71,63,brown)+box(52,103,61,60,red)
    +line('M52 103L114 162M114 103L52 162M52 162V103H114V162',snow,4)+wreath(83,117,.82)
    +path('M122 157h41l-8-15h-35Z',gold)+line('M117 161q59 6 60-6',brown,3);
}
function snowfolk(){
  return times(3,i=>group(oval(0,-23,24,25,snow)+dot(0,-54,18,snow)+box(-21,-72,42,6,ink,2)+box(-14,-88,28,18,ink,2)
    +line('M-13-44q12 8 27 0l3 19',i?red:teal,6)+dot(-6,-58,2,ink)+dot(5,-58,2,ink)+path('M0-55L16-52 0-50Z','#ea823a')
    +line('M-21-30l-15-12M21-30l13-14',brown,3)+dot(0,-27,2,ink)+dot(0,-17,2,ink),46+i*52,165,[1.25,.72,1][i]));
}
function shop(sign,c,style){
  return n=>{
    let display=times(3,i=>windowpane(78+i*27,110,19,31,n>=i));
    if(style==='bread')display=box(72,110,84,39,gold)+times(5,i=>oval(81+i*16,139,7,5,brown)+line(`M${80+i*16} 136l2 4`,snow,1.4));
    if(style==='radio')display=times(3,i=>group(box(0,0,30,25,brown,5)+box(3,3,21,17,i%2?'#98efe2':gold,5)+dot(27,9,1,snow)+line('M14 1L5-9M14 1l8-9',ink),65+i*33,116));
    if(style==='diner')display=box(70,110,88,41,gold)+line('M70 132h88',red,6)+times(3,i=>group(box(-3,0,6,13,ink)+oval(0,0,9,4,teal),85+i*28,138));
    if(style==='toys')display=box(70,110,88,35,gold)+times(3,i=>group(box(0,0,21,19,i%2?red:pine)+line('M10 0v19M0 7h21',snow,3),75+i*28,125));
    if(style==='ice')display=times(3,i=>group(path('M-10 0H10L0 23Z','#bb7841')+dot(0,-3,11,[red,snow,gold][i]),84+i*29,123));
    const roof=style==='bread'?path('M9 76L33 34H164L192 76Z',red)+line('M22 53L32 32H163L175 54',snow,9):
      box(13,45,174,33,c,4)+box(11,40,177,9,snow,4)+times(5,i=>windowpane(30+i*32,53,12,19,i<=n));
    return chimney(136,24)+box(21,72,158,91,c)+times(14,i=>line(`M23 ${79+i*6}h152`,'#63273430',1.5))+roof+
      door(45,163,c===red?teal:red)+display+
      times(10,i=>box(16+i*17,93,17,14,i%2?snow:c===red?pine:red,5))+
      path('M10 65L105 74 187 61 180 93H20Z',style==='diner'?ink:pine,snow,2)+
      type(100,88,sign,sign.length>10?11:14,style==='diner'?'#ffa29b':gold)+star(25,79,6)+star(172,78,6)+
      (n>0?lights(22,90,150,14,.32,7):'');
  };
}
function tower(n){
  return box(58,46,84,117,'#bd6343')+path('M50 55L100 10 150 55Z',teal)+line('M50 55L100 10 150 55',snow,6)
    +dot(100,79,24,ink)+dot(100,79,20,gold)+line('M100 63V79L111 86',ink,3)+
    windowpane(68,120,12,24,n>0)+windowpane(120,120,12,24,true)+door(100,163,pine)+tree(46,163,.62)+tree(159,163,.48);
}
export function lamp(x=100,y=163,s=1){
  return group(box(-4,-107,8,107,ink)+box(-11,-9,22,10,ink,4)+times(5,i=>`<g transform="rotate(${i*55-110} 0 -98)">${line('M0-98V-123',ink,4)+dot(0,-125,16,'#ffbb492f')+dot(0,-125,9,gold)+dot(-2,-127,5,snow)}</g>`)+wreath(0,-62,.95),x,y,s);
}
function lot(){
  return tree(43,160,.8)+tree(87,161,1.02,pine,true)+tree(141,166,.85,teal)+tree(171,167,.54)+line('M42 163V123',brown,6)+box(10,105,64,24,red,5)+type(42,122,'TREES',12);
}
function movie(n){
  return box(18,54,164,108,teal)+box(59,24,82,78,red,9)+box(67,15,66,65,red,9)+star(100,39,19)+
    box(8,62,184,53,brown,5)+box(13,68,174,41,snow)+type(100,94,['LET IT SNOW','JOY TO ALL','PEACE ON EARTH','MERRY CHRISTMAS'][n],14,red)+
    times(15,i=>dot(16+i*12,65,3,gold)+dot(16+i*12,111,3,gold))+door(100,162)+windowpane(34,125,29,25,n>0)+windowpane(136,125,29,25);
}
function pond(n,live){
  return tree(32,124,.68)+tree(152,129,.84)+oval(100,141,98,33,snow)+oval(100,142,90,25,'#74c6ca')+line('M38 138h55m21 9h43m-104 7h61',snow,2)+
    `<g class="skater">${character('ben',72,144,.7,{},live)+line('M62 146h22',ink)}</g>`+character('penguin',166,155,.63,{},live);
}
function carousel(){
  return oval(100,157,85,14,red)+oval(100,152,85,12,gold)+box(93,30,14,125,red)+times(3,i=>line(`M${45+i*53} 82v75`,brown,3)+character('oat',44+i*54,135,.65))+
    path('M8 83L100 22 192 83Z',red)+path('M40 83L100 22 71 83H127L100 22 162 83Z',snow)+times(9,i=>dot(19+i*20,82,10,teal)+dot(19+i*20,82,5,gold))+star(100,22,14);
}
function hall(n){
  return box(20,72,160,90,'#d7ae77')+box(76,29,48,50,teal)+dot(100,48,11,gold)+line('M100 0V29',brown)+path('M100 3l25 6-25 8',red)+
    times(5,i=>windowpane(33+i*29,102,15,36,i<=n)+box(24+i*29,90,7,65,snow))+box(170,90,7,65,snow)+
    path('M9 88L100 49 191 88Z',red,snow,6)+wreath(100,75,.9)+door(100,157,pine)+box(13,157,174,8,snow);
}
function depot(n){
  return group(home(n),20,3,.79)+box(62,51,77,21,pine)+type(100,66,'STATION',12)+
    line('M14 140a87 22 0 1 0 174 0a87 22 0 1 0-174 0',brown,5)+
    `<g transform="translate(100 140)"><g class="train">${box(-24,-24,18,20,teal)+box(-24,-10,50,15,red,3)+box(12,-22,9,16,ink)+dot(-15,4,6,ink)+dot(16,4,6,ink)+dot(25,-3,4,gold)}</g></g>`;
}
function firehouse(n){
  return box(20,60,160,102,red)+box(18,52,164,13,snow)+box(24,32,45,91,red)+box(21,26,52,9,snow)+
    windowpane(35,46,22,36,n>0)+box(79,72,88,20,ink)+type(123,86,'ENGINE 1',13)+box(76,98,92,64,snow,9)+
    box(82,104,80,58,pine,5)+box(87,127,70,30,red,4)+box(95,114,53,21,red,4)+windowpane(104,118,36,14)+dot(99,145,6,gold)+dot(145,145,6,gold)+door(48,162,pine);
}
const bigTree=()=>tree(100,162,1.02,pine,true)+tree(46,165,.53,teal)+tree(155,165,.44);
const topper=()=>star(100,100,65,gold)+star(100,100,40,snow)+star(49,67,13)+star(147,121,8)+line('M100 141v21',gold,5);
// Each painter is independent of placement and returns SVG in a 200 × 180 frame.
const catalog=[
 ['chapel','Stone chapel',205,'A silver bell and three tall stained glass windows.','Ollie wakes up just in time to ring the little bell.',chapel,'owl',94,77,.55],
 ['home','Holly House',200,'A red ranch house with a tree in the picture window.','Ben and Dad slip a paper star onto the very top branch.',home,'ben',53,171,.5],
 ['barn','Sleigh barn',190,'A snowy red barn with a little sleigh.','Mae jingles the harness. Oat nods and steps into the snow.',barn,'oat',154,166,.88],
 ['wagon','Family wagon',148,'A cherry-red car carrying a fir tree.','Pip rides along on the softest branch.',wagon,'pip',122,52,.6],
 ['pines','Bottle-brush grove',140,'Three evergreens tipped with cotton snow.','Fern makes a path beneath the lowest bough.',()=>tree(46,165,.8)+tree(110,164,1.07,pine,true)+tree(158,165,.53,teal),'fox',76,174,.8],
 ['snowfolk','Snow family',138,'Three snow friends in their Sunday hats.','Button finds three carrots and leaves all three noses alone.',snowfolk,'bun',163,171,.6],
 ['bakery','Rosa’s bakery',202,'Striped awning and fresh loaves in a glowing window.','Rosa bakes star cookies. There’s one for each singer!',shop('BAKERY',red,'bread'),'rosa',21,172,.72],
 ['dime','The Lucky Nickel',177,'A turquoise five-and-dime with striped trim.','Tess finds bright ribbon for her two dads.',shop('LUCKY NICKEL',teal),'tess',22,172,.59],
 ['radio','Moonbeam Radio',179,'Three little glowing television sets.','Jo tunes in to the school concert. Listen for Nia!',shop('TV &amp; RADIO','#b9743c','radio'),'jo',63,168,.58],
 ['diner','Starlight Diner',204,'A neon sign and three red counter stools.','Ari sets a place for the mail carrier and warms up the cocoa.',shop('STARLIGHT',teal,'diner'),'ari',22,170,.68],
 ['clock','Clock tower',157,'A copper roof above a golden clock.','Sprig stashes a nut before the clock strikes twelve.',tower,'sprig',136,154,.75],
 ['lamps','Star lamps',134,'Two branching lamps wearing tiny wreaths.','Ellis tips a hat to every neighbor on the evening walk.',()=>lamp(46,165,1)+lamp(153,165,.76),'ellis',104,170,.93],
 ['toys','Iris’s toy shop',180,'A row of hand-wrapped presents.','Iris winds a toy train. Her grandson Ben calls out the stops.',shop('TOYS',red,'toys'),'iris',22,175,.73],
 ['cream','Snowdrop Sundaes',181,'A mint-green parlor with three colorful scoops.','Mina saves a snowy window seat for Marmalade the tabby.',shop('SUNDAES',teal,'ice'),'cat',143,144,.62],
 ['lot','Evergreen lot',175,'A hand-painted sign among three tall firs.','Grandma Lou and Grandpa Kit tie a bell on every tree.',(n,live)=>lot()+character('kit',126,171,.73,{},live),'lou',87,170,.73],
 ['theater','Starlight Cinema',208,'A bright marquee with a changing holiday greeting.','Nia picks a front-row spot for the snowy matinee.',movie,'nia',57,172,.8],
 ['pond','Skating pond',230,'Skaters and penguins on turquoise ice.','Puck slides past Ben and spins all the way back.',pond,'penguin',128,163,.85],
 ['carousel','Carousel',197,'Striped canopy and three carved ponies.','Goldie waits until the last pony gets home.',carousel,'goldie',40,168,.75],
 ['hall','Town hall',222,'A bright red pediment over snowy columns.','Ari brings baby Bea to hear the school sing.',hall,'ari',117,172,.65],
 ['depot','Northbound depot',214,'A miniature railway loops around the station.','Sam waves a green mitten. All aboard for home!',depot,'sam',66,137,.63],
 ['library','Little library',190,'A warm reading room under a red roof.','June reads to three generations curled up together.',shop('LIBRARY',pine),'june',65,173,.66],
 ['fire','Firehouse',196,'A little red fire engine and a spotted dog.','Dot brings a mitten to the station. Now to find its twin!',firehouse,'dot',84,173,.8],
 ['tree','Town tree',227,'Glass baubles, tinsel and strings of bright lights.','Clover sniffs the lowest branch. Is that a cookie?',bigTree,'deer',143,173,.92],
 ['star','Christmas Eve star',112,'A golden star to crown the village.','Pip carries the last light to the top. The whole lane sings!',topper,'pip',63,150,.85]
];
export const pieces=catalog.map(([id,name,width,description,story,paint,resident,x,y,s],i)=>{
  const day=i+1, week=Math.floor(i/6)+1;
  return {id,day,week,house:[1,2,3,7,8,9,10,11,13,14,16,19,20,21,22,23].includes(day),district:districts[week-1],name,width,footprint:[width,Math.round(width*.29)],
    light:glow[(week-1)%4],description,story,resident,
    template:(n=0,live=false,trim='')=>oval(100,166,96,11,'#a9cccf')+oval(100,163,95,10,snow)+paint(n,live)
      +trim+character(resident,x,y,s,{},live)+(n>1?lights(31,140,137,10,.38,9):'')+(n>2?star(165,61,19)+star(29,97,11):'')};
});
export const extras=[
 ['cocoa','Hot cocoa',()=>box(38,87,90,71,red,12)+line('M128 97q66 24 0 44',red,11)+oval(83,88,45,10,brown)+star(82,123,20)+line('M72 74q-22-15 0-31M99 74q-22-15 0-31',snow,6)],
 ['cookies','Star cookies',()=>oval(100,140,94,30,teal)+times(3,i=>dot(40+i*58,125,29,'#b96b38')+star(40+i*58,124,19,snow))],
 ['ornament','Glass ornament',()=>box(87,45,26,26,gold)+dot(100,111,51,red)+star(100,111,28)+dot(74,88,8,snow)],
 ['extra-lamp','Extra lamppost',()=>lamp()],
 ['garland','Garland',()=>line('M21 89Q100 185 179 89',pine,14)+lights(20,89,160,9,.73,48)],
 ['wreath','Wreath',()=>wreath(100,106,4)],
 ['bunting','Bunting',()=>line('M15 83H185',brown,4)+times(7,i=>group(path('M0 0H24L12 37Z',i%2?red:teal),16+i*24,83))],
 ['lights','Bulb lights',()=>lights(13,75,174,9,1.1,47)]
].map(([id,name,draw])=>({id,name,width:118,description:'A festive '+name.toLowerCase()+' decoration.',story:'A little extra sparkle for the lane.',template:draw}));
export const byId=id=>[...pieces,...extras].find(p=>p.id===id);
export const preview=(p,decoration='')=>svg(p.template(1,false,decoration));
