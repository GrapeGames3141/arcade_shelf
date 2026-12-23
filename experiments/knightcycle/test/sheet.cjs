// Character sheet: node test/sheet.cjs -> shots/sheet.png
const fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PW || '/home/claude/.npm-global/lib/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1700, height: 1200 } });
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.setContent('<body style="margin:0;background:#4a4a78"><canvas id=c width=1700 height=1200></canvas>');
  await p.addScriptTag({ content: fs.readFileSync(path.join(__dirname, '../parts/20-draw.js'), 'utf8') + `
  const x=document.getElementById('c').getContext('2d');
  const go=(id,px,py,S,o,f)=>{x.save();x.translate(px,py);const me=id==='you';x.scale(S*(me?1:-1),S);DR.use(x);if(!me)DR.setFoe(id);const st=me?DR.STYLE.you:DR.STYLE.foe;const b={hip:st.hip,torso:st.torso,...o};
    const J=id==='penny'?DR.pennyPose(b):DR.pose(b);const e={t:o.t||0,spin:1,face:f,lid:o.lid||0,dents:2,dog:o.dog};
    if(id==='tandem'){e.J2=DR.shift(DR.pose({...b,a:o.a2,lid:0,ready:0,len:2.7,pedal:o.pedal}),-0.90);e.face2='yell';}
    DR.mounted(me?'you':'foe',J,e);x.restore();};
  go('you',200,520,165,{pedal:1,a:20,t:.3},'focus');
  go('kevin',760,520,165,{pedal:2,a:14,t:.4,ready:1,readyY:-1.45},'smug');
  go('dot',1200,520,165,{pedal:2,a:10,t:.4,ready:1,readyY:-.56,lidX:.92,dog:0},'smug');
  go('dot',1620,520,165,{pedal:2,a:66,t:.4,lidX:.92,dog:1},'happy');
  go('penny',560,1150,165,{pedal:2,a:20,t:.4,ready:1,readyY:-1.52,tip:1.6,gap:2.8},'smug');
  go('penny',980,1150,165,{pedal:.4,a:80,t:.4,ready:1,readyY:-.46,tip:2.9,gap:2.8},'focus');
  go('tandem',1500,1150,165,{pedal:2,a:16,a2:-20,t:.4,ready:1,readyY:-.72},'yell');
  ['kevin','dot','penny','tandem'].forEach((id,i)=>{x.save();x.translate(20+i*110,560);x.fillStyle='#3b3670';x.fillRect(0,0,100,100);DR.portrait(x,id,100);x.restore();});
  x.save();x.translate(60,900);x.scale(165,165);DR.use(x);DR.umbrella(0.4,0,1);x.restore();` });
  await p.screenshot({ path: path.join(__dirname, '../shots/sheet.png') });
  await b.close();
})();
