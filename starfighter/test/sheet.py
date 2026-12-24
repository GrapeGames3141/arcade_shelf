"""Tiles pictures from test/out into one sheet: python test/sheet.py out.jpg cols width name name ..."""
import sys, os
from PIL import Image
O = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out'); out, cols, W = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); a = [Image.open(os.path.join(O, n + '.png')).convert('RGB') for n in sys.argv[4:]]
w = W // cols; h = max(round(m.height * w / m.width) for m in a); rows = -(-len(a) // cols); s = Image.new('RGB', (W, h * rows))
for i, m in enumerate(a): s.paste(m.resize((w, round(m.height * w / m.width)), Image.LANCZOS), ((i % cols) * w, (i // cols) * h))
s.save(os.path.join(O, out), quality=90)
