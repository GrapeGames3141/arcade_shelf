"""Minify redline/src/core.js into the JS1024 entry and paste it into redline.html.

    python redline/tools/pack.py

Needs Node (npx fetches terser the first time). Writes redline/redline-1k.js, replaces the code between the two
/*1K*/ markers in redline/redline.html, and fails if the entry is over 1024 bytes.
"""
import pathlib, re, subprocess, sys

HERE = pathlib.Path(__file__).resolve().parent.parent
LIMIT = 1024
TERSER = ['npx', '--yes', 'terser@5', str(HERE / 'src' / 'core.js'), '--toplevel', '-m',
          '-c', 'passes=3,unsafe,unsafe_math,unsafe_arrows,pure_getters']

code = subprocess.run(TERSER, check=True, capture_output=True, text=True).stdout.strip().rstrip(';')
size = len(code.encode('utf-8'))
(HERE / 'redline-1k.js').write_text(code, encoding='utf-8')
page = HERE / 'redline.html'
html = page.read_text(encoding='utf-8')
new, n = re.subn(r'/\*1K\*/.*?/\*1K\*/', lambda m: '/*1K*/' + code + '/*1K*/', html, flags=re.S)
if n != 1: sys.exit('redline.html must contain exactly one /*1K*/ ... /*1K*/ block')
page.write_text(new, encoding='utf-8')
print(f'redline-1k.js: {size} bytes ({LIMIT - size} to spare)')
if size > LIMIT: sys.exit(f'over the {LIMIT}-byte limit by {size - LIMIT}')
