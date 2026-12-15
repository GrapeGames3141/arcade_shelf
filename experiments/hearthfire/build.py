# Packs parts/* and art/* into one self-contained hearthfire.html. Run: python build.py
import json, base64, os
H = os.path.dirname(os.path.abspath(__file__)); J = os.path.join
R = lambda f: open(J(H, 'parts', f), encoding='utf-8', newline='').read()
logs = [dict(p0=[round(x, 5) for x in l['p0']], p1=[round(x, 5) for x in l['p1']], r=round(l['r'], 5)) for l in json.load(open(J(H, 'art', 'logs.json')))]
A = {'meta': json.load(open(J(H, 'art', 'meta.json'))), 'logs': logs}
for k in 'ABMHE':
    A[k] = 'data:image/jpeg;base64,' + base64.b64encode(open(J(H, 'art', k + '.jpg'), 'rb').read()).decode()
h = R('shell.html').replace('/*SCRIPTS*/', '<script>window.ART=' + json.dumps(A, separators=(',', ':')) + '</script>\n<script>\n' + R('shaders.js') + R('audio.js') + R('main.js') + '</script>')
open(J(H, 'hearthfire.html'), 'w', encoding='utf-8', newline='').write(h)
print('hearthfire.html', round(len(h) / 1e6, 2), 'MB')
