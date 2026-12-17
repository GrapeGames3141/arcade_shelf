import {download,toast} from './ui.js';

// Serialize only the illustrated SVG. No game controls or outside resources enter the image.
export async function photo(svg,name,width=2400) {
  const copy=svg.cloneNode(true);
  const box=svg.viewBox.baseVal;
  const height=Math.round(width*box.height/box.width);
  copy.setAttribute('width',width);
  copy.setAttribute('height',height);
  const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)],{type:'image/svg+xml;charset=utf-8'}));
  try{
    const img=new Image();
    img.src=url;
    await img.decode();
    const canvas=document.createElement('canvas');
    canvas.width=width;
    canvas.height=height;
    canvas.getContext('2d').drawImage(img,0,0,width,height);
    const png=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    if(!png)throw Error();
    download(URL.createObjectURL(png),name+'.png');
    toast('Your picture is ready!');
  }catch{toast('The picture couldn’t be saved. Try again.')}
  finally{URL.revokeObjectURL(url)}
}
