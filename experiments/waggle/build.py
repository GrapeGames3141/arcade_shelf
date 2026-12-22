import pathlib
d=pathlib.Path(__file__).parent;r=lambda n:(d/'parts'/n).read_text()

import base64
def fonts(L):
    o=''
    for fam,w,f in L: o+="@font-face{font-family:'%s';font-weight:%s;font-display:swap;src:url(data:font/woff2;base64,%s) format('woff2')}\n"%(fam,w,base64.b64encode((d/'fonts'/f).read_bytes()).decode())
    return o
FONTS=[('Bagel Fat One', 400, 'bagel-fat-one-latin-400-normal.woff2'), ('Nunito Sans', 600, 'nunito-sans-latin-600-normal.woff2'), ('Nunito Sans', 800, 'nunito-sans-latin-800-normal.woff2')]
sim=r('10-sim.js').replace("if (typeof module !== 'undefined') module.exports = WS;\n","")
(d/'waggle.html').write_text(r('00-head.html').replace('/*FONTS*/',fonts(FONTS))+'<script id="wg-sim">\n'+sim+'</script>\n<script id="wg-game">\n'+r('20-game.js')+'</script>\n</body>\n</html>\n')
print((d/'waggle.html').stat().st_size)
