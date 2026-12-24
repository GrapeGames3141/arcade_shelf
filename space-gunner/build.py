#!/usr/bin/env python3
"""Build space-gunner.html from parts/. Edit the parts, never the HTML."""
import glob, os, shutil, subprocess, tempfile
here = os.path.dirname(os.path.abspath(__file__))
parts = os.path.join(here, 'parts')
shell = open(os.path.join(parts, 'shell.html'), encoding='utf-8').read()
css = open(os.path.join(parts, 'style.css'), encoding='utf-8').read()
js = []
for f in sorted(glob.glob(os.path.join(parts, '*.js'))):
    js.append('// ===== ' + os.path.basename(f) + ' =====\n' + open(f, encoding='utf-8').read())
code = '\n'.join(js)
if shutil.which('node'):  # syntax and duplicate names across all parts
    t = tempfile.NamedTemporaryFile('w', suffix='.js', delete=False, encoding='utf-8'); t.write(code); t.close()
    r = subprocess.run(['node', '--check', t.name], capture_output=True, text=True); os.unlink(t.name)
    if r.returncode: print(r.stderr[:1600]); raise SystemExit(1)
fonts = open(os.path.join(parts, 'fonts.css'), encoding='utf-8').read()
out = shell.replace('/*@FONTS*/', fonts).replace('/*@CSS*/', css).replace('/*@JS*/', code)
dst = os.path.join(here, 'space-gunner.html')
open(dst, 'w', encoding='utf-8', newline='\n').write(out)
print('built', dst, f'{os.path.getsize(dst)/1024:.1f} KB')
