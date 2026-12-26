"""Builds plotarmor.html from parts/*. Edit the parts, never the HTML."""
import base64, pathlib, re, sys
here = pathlib.Path(__file__).resolve().parent
read = lambda n: (here / 'parts' / n).read_text(encoding='utf-8')
JS = ('10-core.js', '15-pages.js', '20-paper.js', '25-cast.js', '26-cast-two.js', '27-bits.js', '27-bits-two.js', '28-places.js', '29-places-two.js', '30-gl.js', '40-view.js', '50-audio.js', '60-ui.js')
for n in JS:  # a // comment in the middle of a one-line statement silently switches off the rest
    for i, line in enumerate(read(n).split('\n'), 1):
        s = re.sub(r"'(?:\\.|[^'\\])*'|\"(?:\\.|[^\"\\])*\"|`(?:\\.|[^`\\])*`", '""', line)
        m = re.search(r'\S.*?[^:]//', s)
        if m and re.search(r'//.*[;{}]\s*$', s) and not s.strip().startswith('//'):
            sys.exit(f'{n}:{i}: a // comment seems to swallow code')
head = re.sub(r'@@FONT:([\w-]+)@@', lambda m: base64.b64encode((here / 'fonts' / (m[1] + '.woff2')).read_bytes()).decode(), read('00-head.html'))
out = head + ''.join(f'<script>\n{read(n)}</script>\n' for n in JS) + '</body>\n</html>\n'
(here / 'plotarmor.html').write_text(out, encoding='utf-8', newline='\n')
print('plotarmor.html', len(out.encode('utf-8')), 'bytes')
