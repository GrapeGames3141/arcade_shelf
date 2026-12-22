import pathlib
d=pathlib.Path(__file__).parent;r=lambda n:(d/'parts'/n).read_text()

import base64
def fonts(L):
    o=''
    for fam,w,f in L: o+="@font-face{font-family:'%s';font-weight:%s;font-display:swap;src:url(data:font/woff2;base64,%s) format('woff2')}\n"%(fam,w,base64.b64encode((d/'fonts'/f).read_bytes()).decode())
    return o
FONTS=[('Caprasimo', 400, 'caprasimo-latin-400-normal.woff2'), ('Figtree', 500, 'figtree-latin-500-normal.woff2'), ('Figtree', 700, 'figtree-latin-700-normal.woff2')]
sim=r('10-sim.js').replace("if (typeof module !== 'undefined') module.exports = GS;\n","")
(d/'gaffer.html').write_text(r('00-head.html').replace('/*FONTS*/',fonts(FONTS))+'<script id="gf-sim">\n'+sim+'</script>\n<script id="gf-render">\n'+r('20-render.js')+'</script>\n<script id="gf-game">\n'+r('30-game.js')+'</script>\n</body>\n</html>\n')
print((d/'gaffer.html').stat().st_size)
