"""Joins source/ into shadowcabinet.html. Edit the files in source/, never the HTML."""
import re, pathlib
here = pathlib.Path(__file__).resolve().parent
parts = here / 'source'
js = '\n'.join(p.read_text(encoding='utf-8') for p in sorted(parts.glob('*.js')))
import subprocess, tempfile, os, shutil
if shutil.which('node'):  # catch a clash of names or a typo before it reaches a browser
    f = tempfile.NamedTemporaryFile('w', suffix='.js', delete=False, encoding='utf-8'); f.write("'use strict';\n" + js); f.close()
    r = subprocess.run(['node', '--check', f.name], capture_output=True, text=True); os.unlink(f.name)
    if r.returncode: raise SystemExit(r.stderr[-900:])
assert '</script' not in js, 'a part contains </script'
html = (parts / 'shell.html').read_text(encoding='utf-8').replace('/*CSS*/', (parts / 'style.css').read_text(encoding='utf-8').replace('/*FONTS*/', (parts / 'fonts.css').read_text(encoding='utf-8'))).replace('/*JS*/', js)
out = here / 'shadowcabinet.html'
out.write_text(html, encoding='utf-8', newline='\n')
print(out.name, len(html.encode('utf-8')), 'bytes')
