#!/usr/bin/env python3
"""Build splatcraft.html from parts/. Edit the parts, never the HTML.
Parts 00 to 19 go into the first script, which the page also hands to its background workers; the rest is the game."""
import glob, os, re, shutil, subprocess, sys, tempfile
here = os.path.dirname(os.path.abspath(__file__))
parts = os.path.join(here, 'parts')
rd = lambda f: open(os.path.join(parts, f), encoding='utf-8').read()
files = sorted(os.path.basename(f) for f in glob.glob(os.path.join(parts, '*.js')))
core = [f for f in files if f < '20']; game = [f for f in files if f >= '20']
# a // comment in the middle of a long one-line statement silently switches off the rest of it
for f in files:
    for n, line in enumerate(rd(f).split('\n'), 1):
        if len(line) > 400 and re.search(r'(?<![:\'"`\\])//(?!/)(?=.{160,})', line): print(f'{f}:{n}: a // comment hides the rest of a long line'); raise SystemExit(1)
js = lambda L: '\n'.join('// ===== ' + f + ' =====\n' + rd(f) for f in L)
a, b = js(core), js(game)
if shutil.which('node'):  # syntax and duplicate names across all parts
    t = tempfile.NamedTemporaryFile('w', suffix='.js', delete=False, encoding='utf-8'); t.write(a + '\n' + b.replace("'use strict';", '')); t.close()
    r = subprocess.run(['node', '--check', t.name], capture_output=True, text=True); os.unlink(t.name)
    if r.returncode: print(r.stderr[:1800]); raise SystemExit(1)
if '</script' in (a + b).lower(): print('a part contains a closing script tag'); raise SystemExit(1)
out = rd('shell.html').replace('/*@CSS*/', rd('style.css')).replace('/*@CORE*/', a).replace('/*@GAME*/', b)
dst = os.path.join(here, 'splatcraft.html')
open(dst, 'w', encoding='utf-8', newline='\n').write(out)
print('built', dst, f'{os.path.getsize(dst)/1024:.1f} KB')
