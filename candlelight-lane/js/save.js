import {byId} from './pieces.js';
import {cast} from './characters.js';
import {isDecoration,fits} from './decorations.js';
export const KEY = 'candlelight-lane-v1';
export const defaults = () => ({
  version: 1, opened: [], layout: [], decorations: {}, stars: {}, rewards: [], gifts: [], lights: [],
  band: ['nia','ben','pip'].map((id,i)=>({id, coat:i, scarf:(i+1)%4})),
  settings: {snow:true, motion:'full', text:true, mute:false, volume:55, snap:true,
    test:false, date:localDay(), easy:false, mode:'play', song:0}
});

export function localDay(d=new Date()) {
  return [String(d.getFullYear()).padStart(4,'0'), d.getMonth()+1, d.getDate()]
    .map(n=>String(n).padStart(2,'0')).join('-');
}
export function clock(state) {
  const s=state.settings;
  const date=s.test ? new Date(s.date+'T12:00:00') : new Date();
  const practice=date.getMonth()!==11;
  const next=Array.from({length:24},(_,i)=>i+1).find(i=>!state.opened.includes(i));
  const day=practice ? next || 24 : Math.min(24,date.getDate());
  const today=practice ? next : state.opened.includes(day) ? undefined : day;
  const target=today || (next<=day ? next : undefined);
  const week=Math.ceil(day/6);
  return {date,practice,day,target,week,key:localDay(date),
    label: practice ? 'Practice mode' : date.toLocaleDateString('en-US',{month:'long',day:'numeric'})};
}

export function parseSave(raw) {
  const v=JSON.parse(raw), fresh=defaults();
  const check=ok=>{if(!ok) throw Error('That file doesn’t look like a Candlelight Lane save.')};
  const int=(n,max,min=0)=>Number.isInteger(n)&&n>=min&&n<=max;
  const word=s=>typeof s==='string' && /^[a-z][a-z0-9-]{0,31}$/.test(s);
  const list=(a,max,fn)=>Array.isArray(a)&&a.length<=max&&a.every(fn);
  const validDate=s=>typeof s==='string' && /^\d{4}-\d\d-\d\d$/.test(s) &&
    localDay(new Date(s+'T12:00:00'))===s;
  check(v?.version===1 && v.settings);
  check(list(v.opened,24,n=>int(n,24,1)) && new Set(v.opened).size===v.opened.length);
  check(list(v.band,5,b=>word(b.id)&&int(b.coat,5)&&int(b.scarf,5)) && v.band.length>=3);
  check(list(v.layout,48,p=>word(p.id)&&int(p.x,1200)&&int(p.y,760)&&int(p.r,23)&&typeof p.flip==='boolean'));
  check(new Set(v.layout.map(p=>p.id)).size===v.layout.length);
  check(v.stars && Object.entries(v.stars).every(([k,n])=>word(k)&&int(n,3,1)));
  check(list(v.rewards,48,word)&&list(v.gifts,48,word)&&list(v.lights,10000,validDate));
  check(v.band.every(b=>Object.hasOwn(cast,b.id))&&new Set(v.band.map(b=>b.id)).size===v.band.length);
  check(v.layout.every(p=>byId(p.id)&&(v.opened.includes(byId(p.id).day)||v.rewards.includes(p.id))));
  check(typeof v.stars==='object'&&!Array.isArray(v.stars)&&Object.keys(v.stars).every(k=>byId(k)?.house));
  // Older saves used loose tabletop pieces for trim. Keep the earned items
  // in the tray and preserve the one old snap point, the town tree's star.
  if(v.decorations===undefined)v.decorations={};
  const tree=v.layout.find(item=>item.id==='tree');
  const star=v.layout.find(item=>item.id==='star');
  if(tree&&star&&star.x===tree.x&&star.y===Math.max(90,tree.y-130))v.decorations.star='tree';
  v.layout=v.layout.filter(item=>!isDecoration(item.id));
  check(v.decorations&&typeof v.decorations==='object'&&!Array.isArray(v.decorations));
  check(Object.entries(v.decorations).every(([id,host])=>
    word(host)&&fits(id,host)&&v.layout.some(p=>p.id===host)&&
    (id==='star'?v.opened.includes(24):v.rewards.includes(id))));
  const s=v.settings;
  for(const k in fresh.settings) check(typeof s[k]===typeof fresh.settings[k]);
  check(int(s.volume,100)&&int(s.song,8)&&validDate(s.date)&&['play','listen','sing'].includes(s.mode)&&['full','gentle','off'].includes(s.motion));
  return v;
}

export function load() {
  try { return parseSave(localStorage.getItem(KEY)); } catch {return defaults()}
}
export function save(state) {
  try {localStorage.setItem(KEY,JSON.stringify(state))}
  catch {document.querySelector('#notice').textContent='This browser can’t save. Please export a copy.'}
}
