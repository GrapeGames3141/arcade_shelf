#!/usr/bin/env python3
"""Joins parts/* into noonsight.html. Edit the parts, never the HTML. Run: python build.py"""
import base64, pathlib, re, sys
here = pathlib.Path(__file__).parent; P = here / 'parts'
css = ''
for fam, sty, wt, f in [('NSTitle', 'normal', 400, 'title.woff2'), ('NSTitle', 'italic', 400, 'title-i.woff2'), ('NSText', 'normal', 400, 'text.woff2'), ('NSText', 'normal', 700, 'text-b.woff2'), ('NSText', 'italic', 400, 'text-i.woff2')]:
    p = P / 'fonts' / f
    if p.exists():
        css += "@font-face{font-family:%s;font-style:%s;font-weight:%d;font-display:swap;src:url(data:font/woff2;base64,%s) format('woff2')}\n" % (fam, sty, wt, base64.b64encode(p.read_bytes()).decode())
t = lambda n: (P / n).read_text(encoding='utf-8')
out = t('10-head.html').replace('/*FONTS*/', css)
for n in ['15-data.js', '20-core.js', '30-gl.js', '31-shaders.js', '40-ship.js', '50-scene.js', '60-chart.js', '65-audio.js', '70-sextant.js', '80-game.js']:
    if not (P / n).exists(): continue
    src = t(n)
    for i, l in enumerate(src.split('\n'), 1):   # a // comment inside a long line silently switches off the rest of it
        if n[:2] not in ('15', '31') and re.search(r'[;}] ?// .*[;{}]\s*\w+[=(]', l): sys.exit('%s:%d: code after a // comment' % (n, i))
    out += '<script id="ns-%s">\n%s</script>\n' % (re.sub(r'^\d+-|\.js$', '', n), src)
out += '</body>\n</html>\n'
(here / 'noonsight.html').write_text(out, encoding='utf-8', newline='\n')
b = len(out.encode()); print('noonsight.html', b, 'bytes (%.1f KB)' % (b / 1024))
