(()=>{
const $=s=>document.querySelector(s),cv=$('#c');
const store={get(k,d){try{const v=localStorage.getItem('hf_'+k);return v===null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem('hf_'+k,JSON.stringify(v))}catch(e){}}};
const phone=matchMedia('(pointer:coarse)').matches&&Math.min(screen.width,screen.height)<900;
const TIER={low:{n:208,it:14,px:.9e6,tex:1400,dpr:1},medium:{n:288,it:18,px:1.7e6,tex:2400,dpr:1.5},high:{n:400,it:26,px:3.8e6,tex:2400,dpr:2},max:{n:576,it:44,px:1e9,tex:2400,dpr:4}};
const ORDER=['low','medium','high','max'];
const SIZE={embers:{p:.46,a:.44,bed:.36,fire:.62},low:{p:.68,a:.62,bed:.55,fire:.85},cozy:{p:.90,a:.88,bed:.85,fire:1},roaring:{p:1.10,a:1.22,bed:1.1,fire:1.12}};
let opt={size:store.get('size','cozy'),q:store.get('q','auto'),vol:store.get('vol',.8),sound:store.get('sound',true)};
if(!SIZE[opt.size])opt.size='cozy';if(opt.q!=='auto'&&!TIER[opt.q])opt.q='auto';
let autoTier=phone?'medium':'high',tier;
const gl=cv.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:false});
const fail=m=>{const l=$('#load');if(l){l.classList.remove('off');l.classList.add('err');$('#load p').textContent=m}else toast(m)};
if(!gl||!(gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float'))){fail('This fire needs WebGL 2 with HDR support, and this browser does not offer it.');return}
gl.getExtension('OES_texture_float_linear');
const seed=Math.random()*97,R=Math.random,DOM=[.22,.205,.56,.455],MPU=1.9;

// ---------- GL helpers
function prog(vs,fs){const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(h)+s.split('\n').map((l,i)=>i+1+' '+l).slice(0,0).join('\n'));gl.attachShader(p,h)}
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));const u={},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);let unit=0;
 for(let i=0;i<n;i++){const a=gl.getActiveUniform(p,i),k=a.name.replace('[0]','');u[k]={l:gl.getUniformLocation(p,a.name),t:a.type,s:a.size};if(a.type===gl.SAMPLER_2D||a.type===gl.SAMPLER_3D)u[k].u=unit++}return{p,u}}
function use(P,v){gl.useProgram(P.p);for(const k in P.u){const u=P.u[k],x=v[k];if(x===undefined)throw Error('missing uniform '+k);
 switch(u.t){case gl.SAMPLER_2D:gl.activeTexture(gl.TEXTURE0+u.u);gl.bindTexture(gl.TEXTURE_2D,x.t||x);gl.uniform1i(u.l,u.u);break;case gl.SAMPLER_3D:gl.activeTexture(gl.TEXTURE0+u.u);gl.bindTexture(gl.TEXTURE_3D,x);gl.uniform1i(u.l,u.u);break;
 case gl.FLOAT:u.s>1?gl.uniform1fv(u.l,x):gl.uniform1f(u.l,x);break;case gl.FLOAT_VEC2:gl.uniform2fv(u.l,x);break;case gl.FLOAT_VEC4:gl.uniform4fv(u.l,x);break}}}
function target(w,h,f,mip){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,mip?1+Math.log2(Math.max(w,h))|0:1,f,w,h);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mip?gl.LINEAR_MIPMAP_NEAREST:gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 const b=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,b);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);return{t,b,w,h,free(){gl.deleteTexture(t);gl.deleteFramebuffer(b)}}}
const pair=(w,h,f)=>{let a=target(w,h,f),b=target(w,h,f);return{get r(){return a},get w(){return b},flip(){[a,b]=[b,a]},free(){a.free();b.free()}}};
const vao=gl.createVertexArray();
function draw(P,dst,v){use(P,v);gl.bindFramebuffer(gl.FRAMEBUFFER,dst?dst.b:null);gl.viewport(0,0,dst?dst.w:cv.width,dst?dst.h:cv.height);gl.bindVertexArray(vao);gl.drawArrays(gl.TRIANGLES,0,3)}
// tileable 3-D noise, four independent channels
const N3=(()=>{const n=32,g=[];for(let c=0;c<4;c++){const a=new Float32Array(n*n*n);for(let i=0;i<a.length;i++)a[i]=R()*R()<.25?R():R();g.push(a)}const d=new Uint8Array(n*n*n*4),m=n-1;
 for(let z=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++)for(let c=0;c<4;c++){const a=g[c],i=(X,Y,Z)=>a[((z+Z)&m)*n*n+((y+Y)&m)*n+((x+X)&m)];const s=.55*i(0,0,0)+.075*(i(1,0,0)+i(-1,0,0)+i(0,1,0)+i(0,-1,0)+i(0,0,1)+i(0,0,-1));d[((z*n+y)*n+x)*4+c]=Math.max(0,Math.min(255,(s-.5)*330+127.5))}
 const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_3D,t);gl.texImage3D(gl.TEXTURE_3D,0,gl.RGBA8,n,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,d);gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);return t})();

let P={},art={},sim=null,post=null,T=0;
function build(){for(const k in FS)P[k]=prog(VS,FS[k]);P.spark=prog(SPV,SPF)}
async function loadArt(){const META=window.ART.meta;const size=Math.min(TIER[tier].tex,gl.getParameter(gl.MAX_TEXTURE_SIZE));let i=0;
 for(const k of['A','B','M','H','E']){const im=new Image();let url=window.ART[k],ob;
  if(url.startsWith('data:')){const s=atob(url.slice(url.indexOf(',')+1)),b=new Uint8Array(s.length);for(let j=0;j<s.length;j++)b[j]=s.charCodeAt(j);url=ob=URL.createObjectURL(new Blob([b],{type:'image/jpeg'}))}
  await new Promise((ok,no)=>{im.onload=ok;im.onerror=()=>no(Error('picture '+k));im.src=url});if(im.decode)await im.decode().catch(()=>{});
  let src=im;if(im.naturalWidth>size){src=document.createElement('canvas');src.width=src.height=size;const x=src.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(im,0,0,size,size)}
  const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,src);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  if(art[k])gl.deleteTexture(art[k]);art[k]=t;if(ob)URL.revokeObjectURL(ob);i++;const bar=$('#bar i');if(bar)bar.style.width=i*20+'%'}
 art.size=size;art.g=META}
function makeSim(){const n=TIER[tier].n,m=Math.round(n*DOM[3]/DOM[2]);const old=sim;sim={n,m,it:TIER[tier].it,h:DOM[2]*MPU/n,V:pair(n*4,m,gl.RG16F),S:pair(n*4,m,gl.RGBA16F),P:pair(n*4,m,gl.R16F),C:target(n*4,m,gl.R16F),D:target(n*4,m,gl.R16F),Q:target(n*4,m,gl.R16F),L:target(64,64,gl.RGBA16F,true)};
 if(old){for(const[a,b]of[[old.V,sim.V],[old.S,sim.S]]){gl.bindFramebuffer(gl.READ_FRAMEBUFFER,a.r.b);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,b.r.b);gl.blitFramebuffer(0,0,a.r.w,a.r.h,0,0,b.r.w,b.r.h,gl.COLOR_BUFFER_BIT,gl.NEAREST)}old.V.free();old.S.free();old.P.free();old.C.free();old.D.free();old.Q.free();old.L.free()}
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('render targets unsupported')}
let scale=1;
function resize(){const t=TIER[tier],cw=cv.clientWidth||innerWidth,ch=cv.clientHeight||innerHeight,d=Math.min(devicePixelRatio||1,t.dpr),k=Math.min(1,Math.sqrt(t.px/(cw*ch*d*d)))*d*scale,w=Math.max(2,Math.round(cw*k)),h=Math.max(2,Math.round(ch*k));
 if(post&&post.w===w&&post.h===h)return;cv.width=w;cv.height=h;if(post){post.H.free();post.B.forEach(b=>{b.a.free();b.b.free()})}
 post={w,h,H:target(w,h,gl.RGBA16F),B:[]};let x=w,y=h;for(let i=0;i<7&&Math.min(x,y)>8;i++){x=Math.max(2,x>>1);y=Math.max(2,y>>1);post.B.push({a:target(x,y,gl.RGBA16F),b:target(x,y,gl.RGBA16F)})}
 // frame the firebox: wide screens fill with the hearth, tall phones show mantel to floor
 const a=w/h;let W=Math.min(1,Math.max(.86,.455*a)),H=W/a;if(H>1){H=1;W=a}const cy=Math.max(H/2,Math.min(1-H/2,.428+.06*Math.max(0,H-.5)));view=[.5-W/2,cy-H/2,W,H]}
let view=[0,0,1,1];

// ---------- the fire's own moods
const logs=window.ART.logs,logA=new Float32Array(20),logR=new Float32Array(5);logs.forEach((l,i)=>{logA.set([...l.p0,...l.p1],i*4);logR[i]=l.r});
//             back front mid lean small
const BASE=[[0,.95,0,0,.45],[0,0,.95,.70,0],[0,.35,.60,.35,.85],[1.05,0,0,.45,0]];
const act=new Float32Array(20),walk=Array.from({length:20},()=>({v:.8+.4*R(),t:.9,n:0}));
let cur={...SIZE[opt.size]},kindle=0,breath={v:1,t:1,n:0},flash=0,jets=[0,1].map(()=>({on:0,a:0,x:0,y:0,k:0,dx:0,dy:0,n:4+R()*9})),flare={i:-1,a:0,end:0};
function mood(dt){const s=SIZE[opt.size];for(const k in cur)cur[k]+=(s[k]-cur[k])*(1-Math.exp(-dt/1.6));kindle=Math.min(1,kindle+dt/5);
 for(const w of walk){if((w.n-=dt)<0){w.n=1.5+R()*6.5;w.t=.45+R()*.85;if(R()<.14)w.t=.12}w.v+=(w.t-w.v)*(1-Math.exp(-dt/1.4))}
 if((breath.n-=dt)<0){breath.n=1.2+R()*5;breath.t=.84+R()*.32}breath.v+=(breath.t-breath.v)*(1-Math.exp(-dt/.9));
 // every so often one log flares up
 if(flare.i<0&&R()<dt*.09){flare.i=R()*20|0;flare.end=1.5+R()*3.5}if(flare.i>=0){flare.end-=dt;flare.a+=((flare.end>0?1:0)-flare.a)*(1-Math.exp(-dt/.5));if(flare.end<-2)flare={i:-1,a:0,end:0}}
 const k=kindle*kindle*(3-2*kindle);for(let i=0;i<20;i++){const b=BASE[i/5|0][i%5];act[i]=b*walk[i].v*cur.a*k*(1+(flare.i===i?.7*flare.a:0))}
 for(const j of jets){if(!j.on){if((j.n-=dt)<0){j.n=9+R()*22;if(cur.a>.5){const l=logs[R()*5|0],t=.15+.7*R(),sg=R()<.5?-1:1;j.x=l.p0[0]+(l.p1[0]-l.p0[0])*t;const up=R()<.45;j.y=l.p0[1]+(l.p1[1]-l.p0[1])*t+l.r*(up?1:-.75);j.k=R()*4|0;const an=(up?.35+R()*1.1:-.1+R()*.6),v=1.3+R()*1.5;j.dx=sg*Math.cos(an)*v;j.dy=Math.sin(an)*v;j.on=.7+R()*2.6;A.jet(true)}}}else if((j.on-=dt)<=0){j.on=0;A.jet(false)}
  j.a+=((j.on>0?.75+.35*Math.sin(T*31+j.x*90)*R():0)-j.a)*(1-Math.exp(-dt/.06))}
 flash*=Math.exp(-dt/.11)}

// ---------- sparks
const SP=[],MAXS=360,sbuf=gl.createBuffer(),sdat=new Float32Array(MAXS*8),svao=gl.createVertexArray();
gl.bindVertexArray(svao);gl.bindBuffer(gl.ARRAY_BUFFER,sbuf);gl.bufferData(gl.ARRAY_BUFFER,sdat.byteLength,gl.DYNAMIC_DRAW);for(let i=0;i<2;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,32,i*16);gl.vertexAttribDivisor(i,1)}gl.bindVertexArray(null);
function spark(x,y,L,vx,vy,o={}){if(SP.length>=MAXS)return;SP.push({x,y,px:x,py:y,L,vx,vy,life:o.life||.5+R()*R()*2.2,t:0,s:(o.s||1)*(.00034+.00042*R()*R()),b:o.b||0,fl:0,p:R()*99,g:.6+R()*.8})}
function onLog(){const i=R()*6|0;if(i===5)return[.5+(R()-.5)*.24,.292+R()*.012,R()*3|0];const l=logs[i],t=.1+.8*R();return[l.p0[0]+(l.p1[0]-l.p0[0])*t,l.p0[1]+(l.p1[1]-l.p0[1])*t+l.r*(R()*1.4-.7),[3,0,1,1,2][i]]}
function burst(n,at,hard){const[x,y,L]=at||onLog();for(let i=0;i<n;i++){const a=Math.PI*(.12+.76*R()),v=(.5+2.3*R()*R())*(hard||1);spark(x+(R()-.5)*.006,y+(R()-.5)*.004,L,Math.cos(a)*v,Math.sin(a)*v+.4)}
 // a few are thrown out onto the hearth
 if(R()<.75)for(let i=0,m=1+R()*4|0;i<m;i++)spark(x,y,3,(R()-.5)*1.7,.5+R()*1.5,{life:1.2+R()*2.2,b:.203+R()*.03,s:1.25})}
function stepSparks(dt){if(R()<dt*(1.1+3.4*cur.a)*kindle){const[x,y,L]=onLog();spark(x,y,L,(R()-.5)*.5,.5+R()*.9)}
 for(let i=SP.length-1;i>=0;i--){const s=SP[i];s.t+=dt;s.px=s.x;s.py=s.y;
  if(s.b){s.vy-=9.8*dt;s.vx*=1-.5*dt;if(s.y+s.vy*dt/MPU<s.b){if(s.vy<-.25){s.vy*=-.28-.2*R();s.vx*=.55;s.t+=.1}else{s.vy=0;s.vx*=.8}s.y=Math.max(s.y,s.b)}}
  else{const up=(.9+1.1*s.g)*(s.y<.58?1:.7),w=T*2.6+s.p;s.vy+=(up-s.vy)*dt*2.6;s.vx+=((Math.sin(w+s.y*70)+.8*Math.sin(w*2.7+s.x*130+s.p))*.75-(s.x-.5)*1.1-s.vx)*dt*3.4;s.vx+=(R()-.5)*dt*16*R();s.vy+=(R()-.5)*dt*12*R()}
  s.x+=s.vx*dt/MPU;s.y+=s.vy*dt/MPU;if(s.t>s.life||s.y>1||(s.L<3&&Math.abs(s.x-.5)>.262)){SP[i]=SP[SP.length-1];SP.pop()}}}
function drawSparks(){const n=SP.length;if(!n)return;for(let i=0;i<n;i++){const s=SP[i],k=s.t/s.life,h=1-k,tw=.75+.25*Math.sin(T*47*s.g+s.p);sdat.set([s.px,s.py,s.x+(s.x-s.px)*.15,s.y+(s.y-s.py)*.15,h*h*.95,(10+46*h*h)*Math.min(1,h*5)*tw,s.s,s.L],i*8)}
 gl.bindVertexArray(svao);gl.bindBuffer(gl.ARRAY_BUFFER,sbuf);gl.bufferSubData(gl.ARRAY_BUFFER,0,sdat.subarray(0,n*8));use(P.spark,{view,res:[post.w,post.h],tM:art.M});gl.bindFramebuffer(gl.FRAMEBUFFER,post.H.b);gl.viewport(0,0,post.w,post.h);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,n);gl.disable(gl.BLEND);gl.bindVertexArray(null)}

const A=makeAudio(e=>{if(e.k==='pop'){const at=onLog();burst(9+R()*26*e.g|0,at,.8+.6*e.g);flash=Math.max(flash,.10*e.g)}else if(e.k==='snap'&&R()<.6)burst(1+R()*3|0);else if(e.k==='flurry'&&R()<.5)burst(3+R()*7|0)});
// with the sound off the pops still happen, just silently
let quiet=3;function quietPops(dt){if(A.on&&A.ctx&&A.ctx.state==='running')return;if((quiet-=dt)<0){quiet=2+R()*8;const g=.4+.6*R();burst(6+R()*24*g|0,null,.8+.5*g);flash=.09*g}}

const TUNE={burn:3.5,cool:3.,buoy:13,conf:9,turb:30,drag:1.,expn:5,fireG:.94,emberG:1,ambG:.66,flameG:.56,ex:.95,light:3.4,emL:.75,speed:.80};
let GT=0;function step(dt){T+=dt;GT+=dt*TUNE.speed;mood(dt);const{n,m,h,V,S,P:Pr,C,D}=sim,g={N:[n,m],dom:DOM,dt:dt*TUNE.speed,h,time:GT%4000,seed,tN:N3,tV:V.r,tS:S.r,tC:C,tD:D,logA,logR,act,power:cur.p*breath.v,bed:cur.bed*kindle,jet:new Float32Array(jets.flatMap(j=>[j.x,j.y,j.k,j.a])),jetD:new Float32Array(jets.flatMap(j=>[j.dx,j.dy,0,0])),...TUNE};
 draw(P.curl,C,g);draw(P.vel,V.w,g);V.flip();g.tV=V.r;draw(P.div,D,g);
 for(let i=0;i<sim.it;i++){g.tP=Pr.r;draw(P.jac,Pr.w,g);Pr.flip()}g.tP=Pr.r;draw(P.proj,V.w,g);V.flip();g.tV=V.r;g.tQ=sim.Q;draw(P.src,sim.Q,g);draw(P.scal,S.w,g);S.flip();stepSparks(dt);quietPops(dt)}
let shown=0;
function render(){const{H,B}=post,M=art.g;draw(P.lite,sim.L,{tS:sim.S.r,dom:DOM});gl.bindTexture(gl.TEXTURE_2D,sim.L.t);gl.generateMipmap(gl.TEXTURE_2D);
 const L=TUNE.light*9.;draw(P.comp,H,{tA:art.A,tB:art.B,tM:art.M,tH:art.H,tE:art.E,tS:sim.S.r,tL:sim.L,tQ:sim.Q,tN:N3,view,dom:DOM,N:[sim.n,sim.m],time:T%4000,seed,fireG:TUNE.fireG*L,emberG:TUNE.emberG*(.55+.45*cur.fire)*(.8+.2*breath.v),ambG:TUNE.ambG,flash,flameG:TUNE.flameG,gA:[M.L0,M.L1,M.L2,M.L3],gB:[M.L4,M.E,1,TUNE.emL*3]});
 drawSparks();let src=H,k=1;B.forEach((b,i)=>{draw(P.down,b.a,{t:src,px:[1/src.w,1/src.h],first:i?0:1});src=b.a});
 for(let i=B.length-1;i>=0;i--){draw(P.up,B[i].b,{t:src,px:[1/src.w,1/src.h],k:i===B.length-1?1:.5});
  if(i<B.length-1||1){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);draw(P.up,B[i].b,{t:B[i].a,px:[0,0],k:.5});gl.disable(gl.BLEND)}src=B[i].b}
 shown=Math.min(1,shown+.02);draw(P.fin,null,{tC:H,tB:B[0].b,res:[post.w,post.h],ex:TUNE.ex,time:T,fade:shown*shown})}

// ---------- loop, with automatic quality
let last=0,acc=0,run=false,ft=[],grace=90;
function setTier(t){if(t===tier&&sim)return Promise.resolve();const old=tier;tier=t;makeSim();scale=1;post&&(post.w=0);resize();const want=Math.min(TIER[t].tex,gl.getParameter(gl.MAX_TEXTURE_SIZE));grace=60;ft=[];return art.size&&want!==art.size?loadArt().catch(e=>console.error(e)):Promise.resolve()}
function frame(now){if(!run)return;requestAnimationFrame(frame);let d=(now-last)/1000;last=now;if(d>.25)d=1/60;resize();A.poll();
 const H=1/60;if(Math.abs(d-H)<.003){acc=0;step(H)}else{acc=Math.min(acc+d,H*3);let g=0;while(acc>=H*.98&&g++<3){step(H);acc-=H}}
 render();
 if(opt.q==='auto'){if(grace>0)grace--;else if(ft.push(d)>=75){ft.sort((a,b)=>a-b);const m=ft[45];ft=[];if(m>.0235){const i=ORDER.indexOf(tier);if(i>0){setTier(ORDER[i-1])}else if(scale>.55){scale*=.8;grace=40}}}}}
function go(){if(run)return;run=true;last=performance.now();requestAnimationFrame(frame)}

// ---------- controls
const fsEl=()=>document.fullscreenElement||document.webkitFullscreenElement;let idle=0,clean=false;
function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('on'),4200)}
function wake(ms){document.body.classList.remove('idle');clearTimeout(idle);idle=setTimeout(()=>{if($('#panel').hidden&&!document.activeElement.matches('.ui :focus-visible,.home:focus-visible'))document.body.classList.add('idle')},ms>0?ms:3200)}
async function full(){const el=document.documentElement;try{if(fsEl()){await(document.exitFullscreen||document.webkitExitFullscreen).call(document);return}
  const f=el.requestFullscreen||el.webkitRequestFullscreen;if(!f)throw 0;await f.call(el,{navigationUI:'hide'});$('#panel').hidden=true;$('#b-set').setAttribute('aria-expanded','false');wake();lock()}
 catch(e){clean=true;$('#panel').hidden=true;$('#b-set').setAttribute('aria-expanded','false');document.body.classList.add('idle');toast('This browser won’t allow full screen here, so the controls are hidden instead. Tap to bring them back.')}}
let wl=null;async function lock(){try{wl=await navigator.wakeLock.request('screen')}catch(e){}}
function ui(){const f=!!fsEl();$('#b-full span').textContent=f?'Exit full screen':'Full screen';$('#b-full').classList.toggle('on',f);const s=A.on;$('#b-snd').setAttribute('aria-pressed',s);$('#b-snd span').textContent=s?'Sound on':'Sound off';
 document.querySelectorAll('[data-size]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.size===opt.size));document.querySelectorAll('[data-q]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.q===opt.q));$('#vol').value=opt.vol*100}
function sound(on){opt.sound=on;store.set('sound',on);A.vol=opt.vol;A.level=LV[opt.size];on?A.start()||toast('This browser has no sound support for this page.'):A.stop();ui()}
const LV={embers:.18,low:.6,cozy:1,roaring:1.4};
$('#b-full').onclick=()=>{full()};$('#b-snd').onclick=e=>{e.stopPropagation();sound(!A.on)};
$('#b-set').onclick=()=>{const p=$('#panel');p.hidden=!p.hidden;$('#b-set').setAttribute('aria-expanded',!p.hidden);wake()};
document.querySelectorAll('[data-size]').forEach(b=>b.onclick=()=>{opt.size=b.dataset.size;A.level=LV[opt.size];store.set('size',opt.size);ui()});
document.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{opt.q=b.dataset.q;store.set('q',opt.q);ui();setTier(opt.q==='auto'?autoTier:opt.q)});
$('#vol').oninput=e=>{opt.vol=e.target.value/100;store.set('vol',opt.vol);A.vol=opt.vol;if(A.on)A.gain(opt.vol*opt.vol,.05);else if(opt.vol>0)sound(true)};
// browsers only allow sound after a tap or key press, so the first one starts it
let first=true;function gesture(e){if(first){first=false;if(opt.sound&&!(e.target.closest&&e.target.closest('#b-snd')))sound(true);lock()}if(A.on&&A.ctx&&A.ctx.state!=='running')A.ctx.resume().catch(()=>{})}
addEventListener('click',gesture,true);addEventListener('keydown',gesture,true);
let downAt=0;cv.addEventListener('pointerdown',()=>{downAt=performance.now()});
cv.addEventListener('click',e=>{const hidden=document.body.classList.contains('idle');wake();if(!$('#panel').hidden){$('#panel').hidden=true;$('#b-set').setAttribute('aria-expanded','false');return}
 // tapping the fire pokes it
 const r=cv.getBoundingClientRect(),x=view[0]+(e.clientX-r.left)/r.width*view[2],y=view[1]+(1-(e.clientY-r.top)/r.height)*view[3];if(Math.abs(x-.5)<.2&&y>.25&&y<.5){burst(16+R()*16|0,[x,Math.min(y,.43),1+R()*2|0],1);flash=.12;A.poke();flare={i:5+R()*10|0,a:.3,end:1.6}}});
addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&(e.movementX||e.movementY))wake()});addEventListener('focusin',()=>wake());
addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey||e.target.matches('input'))return;if(e.key==='f'||e.key==='F')full();else if(e.key==='m'||e.key==='M')sound(!A.on);else if(e.key==='Escape'){$('#panel').hidden=true;$('#b-set').setAttribute('aria-expanded','false')}});
for(const e of['fullscreenchange','webkitfullscreenchange'])document.addEventListener(e,()=>{ui();wake()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){run=false;if(A.on)A.tick()}else if(sim){if(wl)lock();A.q.length=0;go()}});
cv.addEventListener('webglcontextlost',e=>{e.preventDefault();run=false;toast('The graphics were interrupted. Reloading the fire…');setTimeout(()=>location.reload(),1500)});

// the way back only makes sense where the arcade is two folders up
if(!/\/experiments\/hearthfire\/hearthfire(\.html)?\/?$/i.test(location.pathname))$('.home').remove();
tier=opt.q==='auto'?autoTier:opt.q;ui();
(async()=>{try{await new Promise(r=>setTimeout(r,30));build();await loadArt();makeSim();resize();
 if(!window.HF_TEST){for(let i=0;i<2;i++)step(1/60);go()}$('#load').classList.add('off');setTimeout(()=>$('#load').remove(),1600);wake(9000);window.HF.ready=true}catch(e){console.error(e);fail('The fire could not start: '+e.message.slice(0,160))}})();
window.HF={TUNE,SIZE,A,opt,step,render,resize,burst,setTier,sparks:SP,get sim(){return sim},get T(){return T},get tier(){return tier},set kindle(v){kindle=v},set shown(v){shown=v},get act(){return act},jets,flareUp(i){flare={i,a:1,end:3}},
 power(){const b=sim.L;gl.bindFramebuffer(gl.FRAMEBUFFER,b.b);const a=new Float32Array(64*64*4);gl.readPixels(0,0,64,64,gl.RGBA,gl.FLOAT,a);const s=[0,0,0,0];for(let i=0;i<a.length;i++)s[i&3]+=a[i]/4096;return s}};
})();
