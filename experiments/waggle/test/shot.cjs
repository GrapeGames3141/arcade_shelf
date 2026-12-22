const {chromium}=require('/opt/npm-tools/node_modules/playwright');
module.exports=async(file,size,fn,opt={})=>{
 const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox']});
 const c=await b.newContext({viewport:{width:size[0],height:size[1]},deviceScaleFactor:opt.dpr||1,hasTouch:!!opt.touch,isMobile:!!opt.touch});
 const p=await c.newPage();const log=[];p.on('console',m=>log.push(m.type()+': '+m.text()));p.on('pageerror',e=>log.push('ERR '+e.message.slice(0,1500)));
 await p.route('**/*',r=>r.request().url().startsWith('file:')||r.request().url().startsWith('data:')?r.continue():r.abort());
 await p.goto('file://'+file);await p.waitForTimeout(400);
 try{await fn(p,c)}catch(e){log.push('TEST '+e.message)}
 await b.close();const l=log.filter(x=>!/ERR_FAILED|GPU stall|GL Driver/.test(x));if(l.length)console.log(l.join('\n'));else console.log('no console messages')};
