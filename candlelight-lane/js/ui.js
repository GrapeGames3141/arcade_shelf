export const $=(selector,root=document)=>root.querySelector(selector);
export const times=(count,fn)=>Array.from({length:count},(_,i)=>fn(i)).join('');
export const svg=(body,box='0 0 200 180',cls='')=>`<svg class="${cls}" viewBox="${box}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}</svg>`;
export const star=(x,y,r,c='#ffd876')=>`<path fill="${c}" transform="translate(${x} ${y}) scale(${r/10})" d="M0-12Q1-1 9 0Q1 1 0 12Q-1 1-9 0Q-1-1 0-12"/>`;
export const action=(a,label,cls='',attr='')=>`<button class="${cls}" data-do="${a}" ${attr}>${label}</button>`;
export const icon=(name)=>{
  const d={
    calendar:'M4 5h16v16H4zM4 10h16M8 3v4m8-4v4M9 15h1m4 0h1',
    home:'M2 11l10-9 10 9M5 9v12h5v-7h4v7h5V9',
    village:'M1 12l6-6 6 6M3 10v11h8V10m3-2 4-6 5 7M15 8v13h6V8m-14 9v4',
    music:'M9 18V6l12-3v12M9 18a3.5 3 0 1 1-7 0 3.5 3 0 0 1 7 0m12-3a3.5 3 0 1 1-7 0 3.5 3 0 0 1 7 0M9 10l12-3',
    gear:'M9 3l1-2h4l1 3 3 1 3 0 2 4-3 3 1 3 1 2-3 4-4-1-1 3h-4l-1-3-4 1-3-4 2-4-3-4 2-4 4 0zM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
    wreath:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M8 22l4-4 4 4M7 4l5 3 5-3',
    lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3',
    key:'M11 9a5 5 0 1 1-5-5 5 5 0 0 1 5 5Zm0 0h11v5m-5-5v3',
    close:'M5 5l14 14M19 5 5 19', sound:'M3 9h4l6-5v16l-6-5H3zM16 8q4 4 0 8M19 5q6 7 0 14',
    mute:'M3 9h4l6-5v16l-6-5H3zM17 9l6 6m0-6-6 6',
    camera:'M2 7h5l2-3h6l2 3h5v13H2zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
    arrow:'M4 12h15m-6-7 7 7-7 7'
  };
  return svg(`<path d="${d[name]}" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" fill="none"/>`,'0 0 24 24','icon');
};
export const toggle=(key,name,s)=>`<label class="setting">${name}<input type="checkbox" data-setting="${key}" ${s[key]?'checked':''}></label>`;
export function modal(title,body) {
  document.dispatchEvent(new Event('modal-open'));
  const el=$('dialog');
  el.innerHTML=`${action('close',icon('close'),'close','aria-label="Close"')}<h2 id="dialog-title">${title}</h2>${body}`;
  if(!el.open) el.showModal();
  el.scrollTop=0;
}
let toastID;
export function toast(message){
  clearTimeout(toastID);
  $('#notice').textContent=message;
  toastID=setTimeout(()=>$('#notice').textContent='',3600);
}
export function download(url,name) {
  const a=document.createElement('a');
  a.download=name;
  a.href=url;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
