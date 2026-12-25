# Put pictures side by side: python3 test/join.py out.png columns scale a.png b.png ...
import sys
from PIL import Image
out, cols, sc, *f = sys.argv[1:]; cols = int(cols); sc = float(sc)
im = [Image.open(x).convert('RGB') for x in f]; im = [i.resize((int(i.width * sc), int(i.height * sc)), Image.LANCZOS) for i in im]
w = max(i.width for i in im); h = max(i.height for i in im); rows = -(-len(im) // cols)
o = Image.new('RGB', (w * cols + 8 * (cols - 1), h * rows + 8 * (rows - 1)), '#ff00ff')
for k, i in enumerate(im): o.paste(i, ((k % cols) * (w + 8), (k // cols) * (h + 8)))
o.save(out); print(o.size)
