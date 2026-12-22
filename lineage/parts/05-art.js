// ===== art: decode the embedded image sheets into textures (the images are in the page as data URIs, see build.py) =====
// SURF: sRGB colour array (12 surfaces). SURFN: normal xy, height, spare (16 surfaces), made here from the height sheet.
// LEAFT: the plant sheet with its coverage in alpha. WAVET: a tiling patch of open-water waves (normal xy, height).
const SF={GRASS:0,SOIL:1,LITTER:2,SAND:3,CLIFF:4,STONE:5,DIRT:6,SNOW:7,OAK:8,PINE:9,SCALETREE:10,FERNTREE:11,SCALES:12,HIDE:13,FUR:14,FEATHER:15};
const SF_BUMP=[2.2,2.2,3,1.6,5,6,2.4,1.2,5,5,4,3.5,3.2,3.2,2.6,2.4];
const LEAF={oak:[0,0,512,768],ash:[512,0,512,768],aspen:[1024,0,512,768],pine:[1536,0,512,768],fern:[0,768,256,1024],fern2:[256,768,256,1024],cycad:[512,768,256,1024],reed:[768,768,256,1024],
  crown:[1024,768,512,512],whorl:[1536,768,512,512],grass:[1024,1280,512,512],twig:[1536,1280,512,512],rosette:[0,1792,256,256],white:[256,1792,256,256],yellow:[512,1792,256,256],violet:[768,1792,256,256],turf:[1024,1792,512,256],straw:[1536,1792,512,256]};
const ARTX={surf:null,surfN:null,leaf:null,wave:null,ready:false,err:null};
const ANISO=(gl=>gl.getExtension('EXT_texture_filter_anisotropic'));
function texParams(gl,target,wrap,aniso){gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(target,gl.TEXTURE_WRAP_S,wrap);gl.texParameteri(target,gl.TEXTURE_WRAP_T,wrap);
  const e=ANISO(gl);if(e&&aniso)gl.texParameterf(target,e.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(aniso,gl.getParameter(e.MAX_TEXTURE_MAX_ANISOTROPY_EXT)||1))}
// flat stand-ins so the first frames can draw before the images are decoded
function artStub(gl){const ar=(px,n,fmt)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D_ARRAY,t);const d=new Uint8Array(4*n);for(let i=0;i<n;i++)d.set(px(i),i*4);gl.texImage3D(gl.TEXTURE_2D_ARRAY,0,fmt,1,1,n,0,gl.RGBA,gl.UNSIGNED_BYTE,d);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.NEAREST);return t};
  const one=(px,fmt)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,fmt,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(px));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);return t};
  const c=[[100,104,50],[104,92,56],[92,72,54],[184,160,122],[118,110,100],[108,102,92],[70,54,38],[232,236,244],[88,74,58],[92,66,48],[86,76,62],[76,58,40]];
  ARTX.surf=ar(i=>[...c[i],255],12,gl.SRGB8_ALPHA8);ARTX.surfN=ar(()=>[128,128,128,255],16,gl.RGBA8);ARTX.leaf=one([80,110,40,255],gl.SRGB8_ALPHA8);ARTX.wave=one([128,128,128,255],gl.RGBA8)}
function artPixels(im,x,y,w,h){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,x,y,w,h,0,0,w,h);return g.getImageData(0,0,w,h).data}
function artLoadImg(src){return new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(new Error('image did not decode'));i.src=src})}
// open-water waves: a sum of travelling wave trains with sharpened crests, tileable, as normals plus height
function waveTexture(gl){const n=256,h=new Float32Array(n*n),r=RNG(4),W=[];for(let i=0;i<34;i++){const k=2+Math.floor(Math.pow(r(),1.6)*26),a=(r()-.5)*2.3+.7,kx=Math.round(Math.cos(a)*k),ky=Math.round(Math.sin(a)*k),l=Math.hypot(kx,ky)||1;W.push([kx,ky,r()*TAU,Math.pow(l,-1.25)])}
  for(const[kx,ky,p,am]of W){const sx=new Float32Array(n);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const s=Math.sin((kx*x+ky*y)/n*TAU+p);h[y*n+x]+=am*(s+.35*s*s)}}
  const d=new Uint8Array(n*n*4);let lo=1e9,hi=-1e9;for(const v of h){lo=Math.min(lo,v);hi=Math.max(hi,v)}
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const a=h[y*n+(x+1)%n]-h[y*n+(x+n-1)%n],b=h[((y+1)%n)*n+x]-h[((y+n-1)%n)*n+x],o=(y*n+x)*4;d[o]=clamp(128-a*330,0,255);d[o+1]=clamp(128-b*330,0,255);d[o+2]=(h[y*n+x]-lo)/(hi-lo)*255;d[o+3]=255}
  const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,d);gl.generateMipmap(gl.TEXTURE_2D);texParams(gl,gl.TEXTURE_2D,gl.REPEAT,8);return t}
async function artLoad(gl){try{ARTX.wave=waveTexture(gl);const S=512,[lc,la,sc,sh]=await Promise.all([ART.leaf_rgb,ART.leaf_a,ART.surf_rgb,ART.surf_h].map(artLoadImg));
    // surfaces
    const T=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D_ARRAY,T);gl.texStorage3D(gl.TEXTURE_2D_ARRAY,10,gl.SRGB8_ALPHA8,S,S,12);
    for(let i=0;i<12;i++)gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,i,S,S,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(artPixels(sc,i%4*S,(i>>2)*S,S,S).buffer));
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);texParams(gl,gl.TEXTURE_2D_ARRAY,gl.REPEAT,8);ARTX.surf=T;
    const M=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D_ARRAY,M);gl.texStorage3D(gl.TEXTURE_2D_ARRAY,10,gl.RGBA8,S,S,16);const out=new Uint8Array(S*S*4),hh=new Float32Array(S*S);
    for(let i=0;i<16;i++){const px=artPixels(sh,i%4*S,(i>>2)*S,S,S),k=SF_BUMP[i]*.5;for(let q=0;q<S*S;q++)hh[q]=px[q*4]/255;
      for(let y=0;y<S;y++){const u=((y+S-1)&511)*S,d=((y+1)&511)*S,r=y*S;for(let x=0;x<S;x++){const l=(x+S-1)&511,g=(x+1)&511,nx=(hh[r+l]-hh[r+g])*k,ny=(hh[u+x]-hh[d+x])*k,o=(r+x)*4;out[o]=clamp(128+nx*127,0,255);out[o+1]=clamp(128+ny*127,0,255);out[o+2]=px[(r+x)*4];out[o+3]=255}}
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,i,S,S,1,gl.RGBA,gl.UNSIGNED_BYTE,out)}
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);texParams(gl,gl.TEXTURE_2D_ARRAY,gl.REPEAT,8);ARTX.surfN=M;
    // plants
    const n=lc.naturalWidth,a=artPixels(lc,0,0,n,n),b=artPixels(la,0,0,n,n);for(let q=0;q<n*n;q++)a[q*4+3]=b[q*4];
    const L=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,L);gl.texStorage2D(gl.TEXTURE_2D,7,gl.SRGB8_ALPHA8,n,n);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,n,n,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(a.buffer));gl.generateMipmap(gl.TEXTURE_2D);texParams(gl,gl.TEXTURE_2D,gl.CLAMP_TO_EDGE,4);ARTX.leaf=L;
    ARTX.ready=true}catch(e){ARTX.err=String(e);console.warn('art sheets unavailable:',e)}}
