#!/usr/bin/env python3
"""Build slashandburn.html from parts/. Edit the parts, never the HTML."""
import base64, glob, os, re, shutil, subprocess, tempfile
here = os.path.dirname(os.path.abspath(__file__))
parts = os.path.join(here, 'parts')
shell = open(os.path.join(parts, 'shell.html'), encoding='utf-8').read()
css = open(os.path.join(parts, 'style.css'), encoding='utf-8').read()
for f in ('anton', 'bc500', 'bc700', 'bci'):
    css = css.replace('@@' + f + '@@', base64.b64encode(open(os.path.join(here, 'art', 'fonts', f + '.woff2'), 'rb').read()).decode())
js = ['// ===== ' + os.path.basename(f) + ' =====\n' + open(f, encoding='utf-8').read() for f in sorted(glob.glob(os.path.join(parts, '*.js')))]
code = '\n'.join(js)
# a // in the middle of a one-line statement silently switches off the rest of the line: refuse to build
for n, l in enumerate(code.split('\n'), 1):
    m = re.search(r'//(?!\S*[\'"`])(.*)$', re.sub(r"'(?:\\.|[^'\\])*'|\"(?:\\.|[^\"\\])*\"|`(?:\\.|[^`\\])*`", "''", l))
    if m and (re.search(r'[;{]\s*$|; ?(const |let |if |for |return |[\w.]+ ?(=|\())', m.group(1)) or m.group(1).count('}') > m.group(1).count('{')): print('code lost behind a // comment:', m.group(1)[:200]); raise SystemExit(1)
if shutil.which('node'):  # syntax and duplicate names across all parts
    t = tempfile.NamedTemporaryFile('w', suffix='.js', delete=False, encoding='utf-8'); t.write(code); t.close()
    r = subprocess.run(['node', '--check', t.name], capture_output=True, text=True); os.unlink(t.name)
    if r.returncode: print(r.stderr[:1600]); raise SystemExit(1)
out = shell.replace('/*@CSS*/', css).replace('/*@JS*/', code)
dst = os.path.join(here, 'slashandburn.html')
open(dst, 'w', encoding='utf-8', newline='\n').write(out)
print('built', dst, f'{os.path.getsize(dst)/1024:.1f} KB')
