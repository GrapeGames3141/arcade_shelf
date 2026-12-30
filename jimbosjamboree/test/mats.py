import os
import sys,base64
from playwright.sync_api import sync_playwright
P=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'parts')+'/'
js=''.join(open(P+f).read()+'\n' for f in ('00-util.js','30-gl.js','32-mats.js'))
html='''<canvas id=c width=1500 height=1200></canvas><script>'''+js+'''
(async()=>{initGL(document.getElementById('c'));initFrameBlock();QI=2;Q=QT[QI];const t0=performance.now();const L=startMats();const V=prog('view',FSV,`precision highp float;precision highp sampler2DArray;in vec2 vU;out vec4 o;uniform sampler2DArray tAlb,tNrm;void main(){vec2 g=vec2(vU.x,1.-vU.y)*vec2(5,4);float i=floor(g.x)+floor(g.y)*5.;vec2 f=fract(g);if(i>18.5){o=vec4(0);return;}vec3 c=texture(tAlb,vec3(f*1.5,i)).rgb;c*=c;vec4 n=texture(tNrm,vec3(f*1.5,i));vec3 N;N.xy=n.xy*2.-1.;N.z=sqrt(max(0.,1.-dot(N.xy,N.xy)));vec3 Lg=normalize(vec3(-.55,.5,.62));float d=max(0.,dot(N,Lg));vec3 h=normalize(Lg+vec3(0,0,1));float s=pow(max(0.,dot(N,h)),mix(120.,4.,n.z))*mix(1.2,.05,n.z);vec3 r=c*(d*2.6+.35)+s;o=vec4(pow(r/(1.+r*.25),vec3(1./2.2)),1.);}`);L.push(V);await finish(L);await paintMats();gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,1500,1200);use(V);tri();window.IMG=document.getElementById('c').toDataURL('image/jpeg',.9);window.OK=(PG.bad||'ok')+' '+(performance.now()-t0|0)+'ms err '+gl.getError();})()
</script>'''
open(P+'../test/out/m.html','w').write(html)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(); pg.on('console',lambda m:print(m.text[:1500])); pg.on('pageerror',lambda e:print('ERR',e))
    pg.goto('file://'+os.path.abspath(P+'../test/out/m.html')); pg.wait_for_function('window.OK',timeout=120000); print(pg.evaluate('OK'))
    open(P+'../test/out/mats.jpg','wb').write(base64.b64decode(pg.evaluate('IMG').split(',')[1])); b.close()
