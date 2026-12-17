import {action,icon,svg,star,times} from './ui.js';
import {clock} from './save.js';
import {path,line,group,box,tree,dot,oval,bulb,snow,gold,pine,teal,red,ink,brown} from './ink.js';
import {character} from './characters.js';
import {chapel,home,wagon,lamp,byId} from './pieces.js';

// Custom brush lettering. Each glyph has a heavy downstroke and a fine joining stroke.
const pen={
 C:[87,'M70 39C103-4 51-6 23 35C-14 91 26 126 74 83','M71 39C51 31 85-4 109 14M71 85Q87 73 94 58'],
 a:[54,'M40 58C19 32-12 93 12 100Q30 104 40 59M42 52L40 86Q39 113 61 84','M25 49Q43 47 40 69M55 91L70 69'],
 n:[57,'M6 55L4 97M5 90C17 54 44 32 42 64L40 87Q40 110 59 86','M-7 76L6 54M56 90L71 69'],
 d:[57,'M40 58C19 32-12 93 12 100Q30 104 40 59M43 10L40 84Q39 112 61 84','M25 49Q43 47 40 69M57 89L71 66'],
 l:[32,'M10 42Q1 100 16 100Q26 101 36 83','M-6 79C48 32 34-30 13 28L9 49M30 92L45 70'],
 e:[47,'M7 81C48 70 34 38 15 56C-6 79 5 122 46 86','M-6 83C45 76 41 46 24 51M42 91L59 68'],
 i:[28,'M9 54L7 83Q6 113 30 86','M-4 76L9 54M27 90L43 68'],
 g:[55,'M41 56C25 35 2 64 5 88C10 115 37 90 41 62M43 53L39 117Q36 149 13 145','M16 145C-6 144-8 124 15 117Q51 107 69 68'],
 h:[56,'M10 12L5 97M6 89C20 52 45 33 42 66L40 86Q39 111 59 85','M-7 78Q22 48 25 25Q28 0 11 15M54 92L69 66'],
 t:[44,'M19 21L14 81Q13 122 49 76','M-2 47L39 43M-2 81L18 47M46 81Q57 63 69 66'],
 L:[92,'M28 99C57 69 23 0 70 6C100 14 75 52 53 50M5 102C14 75 54 116 98 89','M2 64C-2 32 44-2 72 5M7 102Q18 108 32 94M95 91L106 72']
};
function hand(word,c){
  let x=0;
  return [...word].map(letter=>{
    const [width,thick,thin]=pen[letter];
    const mark=group(line(thick,c,letter===letter.toUpperCase()?17:14)+line(thin,c,6)+(letter==='i'?dot(12,31,8,c):''),x,0);
    x+=width;
    return mark;
  }).join('');
}
function flourish(x,y,flip){
  return group(line('M0 0Q-54-23-101-4','#eab75b',2)+times(7,i=>group(
    path('M0 0Q-18-9-23-24Q-5-21 0 0',i%2?'#6ab9a0':'#88cfb1')+
    path('M-3 1Q-19 4-25 14Q-9 16-3 1','#559990'),-i*13,-(i<4?i:7-i)*2.7))+
    dot(-8,-11,7,red)+dot(-16,-3,7,'#f4624d')+dot(-4,3,7,red),x,y,flip?' -1 1':'1 1');
}
export function logo(){
  const brush=(c,y)=>`<g transform="translate(62 ${29+y}) rotate(-4 277 90) skewX(-11)">
    ${hand('Candlelight',c||snow)}${group(hand('Lane',c||'#ffce68'),153,113,1.05)}</g>`;
  return svg(brush('#092138',8)+brush('#bd563b',4)+brush('',0)+flourish(161,208,false)+flourish(466,189,true)+
    star(159,55,14)+star(528,145,9)+star(63,155,9)+star(585,34,19)+star(30,76,17)+star(102,177,7,snow),'0 0 630 275','wordmark');
}
export function strand(){
  const string=svg(times(3,j=>group(
    line('M0 0Q240 127 480 0','#07182e',6)+line('M0 0Q240 127 480 0','#487176',1.5)+
    times(9,i=>{const t=(i+.5)/9;return bulb(j*9+i,t*480,254*t*(1-t),1.72)}),480*j,-9)),'0 0 1440 120','strand');
  return string;
}
function hillside(compact){
  const w=compact?800:1440;
  const ridge=path(`M0 229Q${w*.37} 431 ${w} 196V640H0Z`,'#52999e')+
    times(compact?27:48,i=>tree(i*31,292+Math.sin(3.14*i*31/w)*116,(i%5)*.11+.42,i%3?'#245b69':'#1b4a57'))+
    path(`M0 240Q${w*.48} 435 ${w} 248V640H0Z`,'#accfc9');
  const smallTown=times(9,i=>group(i%4===0?chapel(2):home(1),w*(i+1)/11-61,248+Math.sin(i*.38)*57,.72));
  const ground=path(`M0 355Q${w*.35} 449 ${w} 337V650H0Z`,'#e0ede1')+
    path(`M0 398Q${w*.4} 355 ${w} 430V650H0Z`,snow)+
    group(path('M-15 0C155 1 388 46 131 90S31 200 255 265H-161C-332 67 150 95 163 58Q161 14-15 0','#8ebbbb')+
      line('M21 3C388 55 250 56 54 105S49 218 144 253','#bddee0',9),w*.43,389);
  const left=tree(73,425,2.38,'#114f4e',true)+group(chapel(3),78,64,2.14)+
    group(home(1),-85,239,1.43)+tree(367,459,1.03,'#226659')+lamp(425,482,1.3);
  const right=group(byId('bakery').template(1),-435,105,1.78)+group(home(2),-268,193,1.65)+tree(-84,410,2.28,pine,true)+tree(-354,462,1.06,pine,true);
  const scale=compact?.73:1;
  return svg(ridge+smallTown+ground+group(left,0,compact?75:0,scale)+group(right,w,compact?70:0,scale)+
    group(wagon(),w-(compact?285:488),compact?322:241,compact?1.13:1.70)+
    group(character('nia',201,552,1.52)+character('ben',291,564,1.43)+character('scout',371,572,1.57)+
      character('pip',131,521,1.05),compact?-7:0,compact?63:0,compact?.86:1)+
    tree(13,580,compact?2.2:3.14,pine,true)+tree(w-15,604,compact?1.87:3.14,'#114847',true)+
    path(`M0 558Q${w*.2} 632 ${w*.6} 583T${w} 568V640H0Z`,'#d2e7de')+
    times(25,i=>star(i*w/25,600+i%3*11,5,'#fff9e6')),'0 0 '+w+' 640','hills').replace('<svg ','<svg preserveAspectRatio="none" ');
}
export function cover(state) {
  const c=clock(state);
  const compact=innerWidth/innerHeight<1;
  return `<section class="cover">
    <div class="moonrise" aria-hidden="true">${svg(dot(76,76,61,'#ffdf9920')+dot(76,76,46,'#ffdd9230')+path('M84 36A39 39 0 1 0 112 87A36 36 0 0 1 84 36',snow)+star(104,46,10),'0 0 150 150')}</div>
    ${strand()}${hillside(compact)}
    <div class="front">
    <h1><span class="sr">Candlelight Lane</span>${logo()}</h1>
    <div class="eyebrow">✦ &nbsp;${c.label} &nbsp;✦</div>
    ${action('today',icon('calendar')+(c.target?(c.practice?'Open Next Door':c.target!==c.day?'Open a Missed Door':'Open Today’s Door'):'Advent Calendar'),'primary main-button')}
    ${action('calendar','Continue '+icon('arrow'),'continue')}
    </div>
    <div class="foot row">${action('settings',icon('gear')+'Settings','plain')+action('parent',icon('key')+'Parent corner','plain')}</div>
    </section>`;
}
