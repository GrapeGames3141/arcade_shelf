#!/usr/bin/env python3
"""Build jimbosjamboree.html from parts/. Edit the parts, never the HTML."""
import base64, glob, os, re, shutil, subprocess, tempfile
here = os.path.dirname(os.path.abspath(__file__)); parts = os.path.join(here, 'parts')
rd = lambda f: open(os.path.join(parts, f), encoding='utf-8').read()
shell, css = rd('shell.html'), rd('style.css')
for f in ('londrina', 'marker', 'barlow', 'barlowb', 'stencil'):
    css = css.replace('@@' + f + '@@', base64.b64encode(open(os.path.join(here, 'art', 'fonts', f + '.woff2'), 'rb').read()).decode())
code = '\n'.join('// ===== ' + os.path.basename(f) + ' =====\n' + open(f, encoding='utf-8').read() for f in sorted(glob.glob(os.path.join(parts, '*.js'))))
# a // in the middle of a one-line statement silently switches off the rest of the line: refuse to build
for n, l in enumerate(code.split('\n'), 1):
    m = re.search(r'//(?!\S*[\'"`])(.*)$', re.sub(r"'(?:\\.|[^'\\])*'|\"(?:\\.|[^\"\\])*\"|`(?:\\.|[^`\\])*`", "''", l))
    if m and (re.search(r'[;{]\s*$|; ?(const |let |if |for |return |[\w.]+ ?(=|\())', m.group(1)) or m.group(1).count('}') > m.group(1).count('{')): print('code lost behind a // comment:', n, m.group(1)[:200]); raise SystemExit(1)
if shutil.which('node'):  # syntax and duplicate names across all parts
    t = tempfile.NamedTemporaryFile('w', suffix='.js', delete=False, encoding='utf-8'); t.write(code); t.close()
    r = subprocess.run(['node', '--check', t.name], capture_output=True, text=True); os.unlink(t.name)
    if r.returncode: print(r.stderr[:1600]); raise SystemExit(1)
if '</script' in code.lower(): print('a closing script tag inside the code'); raise SystemExit(1)
out = shell.replace('/*@CSS*/', css).replace('/*@JS*/', code); dst = os.path.join(here, 'jimbosjamboree.html')
open(dst, 'w', encoding='utf-8', newline='\n').write(out); print('built', dst, f'{os.path.getsize(dst) / 1024:.1f} KB')
