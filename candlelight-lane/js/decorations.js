import {times,star} from './ui.js';
import {group,box,line,dot,path,oval,lights,wreath,pine,gold,snow,red,teal,brown} from './ink.js';

// Coordinates are local to the miniature. A roof can slope, a doorway can
// sit off-center, and a tree has its own tip. None of these are map positions.
const shop={rail:[19,44,181,44],door:[45,127],flags:[27,106,173]};
const mounts={
  chapel:{rail:[80,73,169,106],door:[59,130],flags:[81,110,162]},
  home:{rail:[52,67,187,97],door:[79,130],flags:[24,103,167]},
  barn:{rail:[32,88,165,88],door:[83,119],flags:[48,100,118]},
  bakery:{...shop,rail:[36,36,162,36]},
  dime:shop,radio:shop,diner:shop,toys:shop,cream:shop,library:shop,
  clock:{rail:[53,54,147,54],door:[100,131],flags:[62,106,138]},
  theater:{rail:[22,53,178,53],door:[100,136],flags:[16,112,184]},
  hall:{rail:[12,89,188,89],door:[100,72],flags:[24,135,176]},
  depot:{rail:[27,81,168,81],door:[82,105],flags:[103,118,152]},
  fire:{rail:[24,56,178,56],door:[48,128],flags:[78,96,161]},
  carousel:{rail:[15,78,185,78],door:[100,57],flags:[20,92,180]},
  tree:{tip:[100,15],rail:[72,97,128,97],door:[100,70],flags:[64,128,136]},
  pines:{tip:[110,10],rail:[81,97,139,97],door:[110,69],flags:[74,129,146]},
  lot:{tip:[87,13],rail:[59,94,115,94],door:[87,68],flags:[28,120,150]}
};
const rules={
  garland:'a building or tree',wreath:'a building or tree',lights:'a building or tree',
  bunting:'a building or tree',ornament:'a building or tree',star:'a tree',
  cocoa:'a building',cookies:'a building'
};
export const isDecoration=id=>Object.hasOwn(rules,id);
export const needs=id=>rules[id];
export function fits(id,host){
  if(!isDecoration(id)||!Object.hasOwn(mounts,host))return false;
  if(id==='star')return !!mounts[host].tip;
  if(id==='cookies'||id==='cocoa')return !mounts[host].tip&&host!=='carousel';
  return true;
}
export function onPiece(attachments,host){
  return Object.keys(attachments).filter(id=>attachments[id]===host);
}
export function removePiece(state,host){
  state.layout=state.layout.filter(item=>item.id!==host);
  for(const id of onPiece(state.decorations,host))delete state.decorations[id];
}

// Garlands and bulbs share a curve so the wire follows the greenery.
function strand([x,y,end,bottom],green,lit) {
  const w=Math.hypot(end-x,bottom-y), slope=Math.atan2(bottom-y,end-x)*180/Math.PI;
  const sag=Math.min(12,w*.105), count=Math.max(4,Math.round(w/15));
  const curve=`M0 0Q${w/2} ${2*sag} ${w} 0`;
  let art='';
  if(green)art=line(curve,pine,9)+times(count*2+1,i=>{
    const t=i/(2*count), h=4*sag*t*(1-t);
    return dot(w*t,h-1,4.5,i%2?'#247658':'#408458')+dot(w*t,h,2,i%2?gold:red);
  })+times(3,i=>group(path('M0 0L-8-5V5L0 1L8 5V-5Z',red)+dot(0,0,2,gold),i*w/2,i===1?sag:0));
  if(lit)art+=lights(0,green?3:0,w,count,.62,sag);
  return `<g transform="translate(${x} ${y}) rotate(${slope})">${art}</g>`;
}
function pennants([x,y,end]){
  const w=end-x, count=Math.max(4,Math.round(w/15)), step=w/count;
  return group(line(`M0 0Q${w/2} 10 ${w} 0`,brown,2)+times(count,i=>{
    const t=(i+.5)/count;
    return group(path(`M1 0H${step-1}L${step/2} 13Z`,[red,gold,teal][i%3],snow,.8),step*i,20*t*(1-t));
  }),x,y);
}
function treats(mug,cookies){
  return box(-25,-9,50,5,brown,2)+box(-21,-5,5,7,pine)+box(16,-5,5,7,pine)
    +(mug?group(line('M5-21q14 3 0 9',red,3)+box(-8,-24,16,15,red,3)+oval(0,-24,8,2,brown)+star(0,-17,4,snow),cookies?-13:0,0):'')
    +(cookies?group(oval(0,-11,13,3,teal)+times(3,i=>dot(i*7-7,-15,5,brown)+star(i*7-7,-15,3,snow)),mug?11:0,0):'');
}
export function trim(host,attachments){
  const ids=onPiece(attachments,host);
  if(!ids.length)return '';
  const has=id=>ids.includes(id);
  const {rail,door,flags,tip}=mounts[host];
  let art=strand(rail,has('garland'),has('lights'));
  if(has('bunting'))art+=pennants(flags);
  if(has('wreath'))art+=group(dot(0,0,18,snow)+dot(0,0,15,pine)+wreath(0,0,1.15)
    +path('M0 9L-10 21-4 20 0 14 5 21 10 21Z',red)+dot(0,10,3,gold),...door);
  if(has('ornament'))art+=group(line('M0 0v13',gold,2)+box(-4,11,8,6,brown)+dot(0,23,11,snow)
    +dot(0,23,10,red)+star(0,23,6,gold)+dot(-5,18,2,snow),rail[2]-7,rail[3]);
  if(has('star'))art+=group(star(0,0,23,gold)+star(0,0,13,snow),...tip);
  if(has('cocoa')||has('cookies'))art+=group(treats(has('cocoa'),has('cookies')),host==='barn'?45:140,host==='depot'?138:163);
  return `<g data-trim="${ids.join(' ')}">${art}</g>`;
}
