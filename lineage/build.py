"""Builds lineage.html from parts/ and art/. Edit the parts, never the HTML."""
import base64, glob, os
here = os.path.dirname(os.path.abspath(__file__))
parts = os.path.join(here, 'parts')
shell = open(os.path.join(parts, 'shell.html'), encoding='utf-8').read()
css = open(os.path.join(parts, 'style.css'), encoding='utf-8').read()
js = []
for f in sorted(glob.glob(os.path.join(parts, '*.js'))):
    js.append('// ===== ' + os.path.basename(f) + ' =====\n' + open(f, encoding='utf-8').read())
art = ',\n'.join('%s:"data:image/webp;base64,%s"' % (os.path.basename(f)[:-5], base64.b64encode(open(f, 'rb').read()).decode())
                 for f in sorted(glob.glob(os.path.join(here, 'art', '*.webp'))))
names = [os.path.basename(f) for f in sorted(glob.glob(os.path.join(parts, '*.js')))]
js.insert(0, 'const PARTS=' + str(names).replace("'", '"') + ';')
out = shell.replace('/*@CSS*/', css).replace('/*@ART*/', 'const ART={\n' + art + '};').replace('/*@JS*/', '\n'.join(js))
dst = os.path.join(here, 'lineage.html')
open(dst, 'w', encoding='utf-8', newline='\n').write(out)
print('built', dst, f'{os.path.getsize(dst)/1024:.1f} KB')
