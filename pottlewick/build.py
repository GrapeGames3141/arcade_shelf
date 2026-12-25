#!/usr/bin/env python3
"""Joins parts/* into pottlewick.html. Edit the parts, never the HTML."""
import base64, pathlib, re
here = pathlib.Path(__file__).parent; P = here / 'parts'
css = ''
for fam, wt, f in [('PWStory', 400, 'milonga.woff2'), ('PWReader', 400, 'andika.woff2')]:
    css += "@font-face{font-family:%s;font-weight:%d;font-display:swap;src:url(data:font/woff2;base64,%s) format('woff2')}\n" % (fam, wt, base64.b64encode((P / 'fonts' / f).read_bytes()).decode())
t = lambda n: (P / n).read_text(encoding='utf-8')
out = t('10-head.html').replace('/*FONTS*/', css)
out += '\n<script id="pw-core">\n' + t('20-core.js') + '</script>\n'
for n in ['30-paint.js', '40-art.js', '50-scene.js', '60-audio.js', '70-ui.js']:
    out += '<script id="pw-%s">\n%s</script>\n' % (re.sub(r'^\d+-|\.js$', '', n), t(n))
out += '</body>\n</html>\n'
(here / 'pottlewick.html').write_text(out, encoding='utf-8', newline='\n')
print('pottlewick.html', len(out.encode()), 'bytes (%.1f KB)' % (len(out.encode()) / 1024))
