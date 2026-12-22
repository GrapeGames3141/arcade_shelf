#!/usr/bin/env python3
"""Builds whentanksfly.html from parts/. Edit the parts, never the HTML. Run: python build.py"""
import base64, os, re, sys
here = os.path.dirname(os.path.abspath(__file__)); rd = lambda *p: open(os.path.join(here, *p), encoding='utf-8').read()
b64 = lambda f: base64.b64encode(open(os.path.join(here, 'fonts', f), 'rb').read()).decode()
js = '\n'.join(rd('parts', f) for f in sorted(os.listdir(os.path.join(here, 'parts'))) if f.endswith('.js'))
js = re.sub(r"if \(typeof module !== 'undefined'\)[^\n]*\n", '', js)
assert '</script' not in js.lower()
html = rd('parts', '00-head.html').replace('/*FONT_D*/', b64('saira-extra-condensed-800.woff2')).replace('/*FONT_U5*/', b64('saira-semi-condensed-500.woff2')).replace('/*FONT_U6*/', b64('saira-semi-condensed-600.woff2')).replace('/*CODE*/', js)
out = os.path.join(here, 'whentanksfly.html'); open(out, 'w', encoding='utf-8', newline='\n').write(html); print('whentanksfly.html', os.path.getsize(out), 'bytes')
