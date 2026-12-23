"""Builds knightcycle.html from parts/*. Edit the parts, never the HTML."""
import base64, pathlib, re
here = pathlib.Path(__file__).resolve().parent
read = lambda n: (here / 'parts' / n).read_text(encoding='utf-8')
head = re.sub(r'@@FONT:([\w-]+)@@', lambda m: base64.b64encode((here / 'fonts' / (m[1] + '.woff2')).read_bytes()).decode(), read('00-head.html'))
js = ''.join(f'<script>\n{read(n)}</script>\n' for n in ('10-core.js', '20-draw.js', '30-scene.js', '40-audio.js', '50-game.js'))
out = head + js + '</body>\n</html>\n'
(here / 'knightcycle.html').write_text(out, encoding='utf-8', newline='\n')
print('knightcycle.html', len(out.encode('utf-8')), 'bytes')
