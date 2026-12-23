import glob, sys
from PIL import Image
n, cols, sc = sys.argv[1], int(sys.argv[2]), float(sys.argv[3])
fs = sorted(glob.glob(f'shots/{n}-[0-9]*.png')); ims = [Image.open(f).convert('RGB') for f in fs]
w, h = ims[0].size; a, b = int(w * sc), int(h * sc); rows = -(-len(ims) // cols)
S = Image.new('RGB', (cols * (a + 8), rows * (b + 8)), 'white')
for i, m in enumerate(ims): S.paste(m.resize((a, b), Image.LANCZOS), ((i % cols) * (a + 8), (i // cols) * (b + 8)))
S.save(f'shots/sheet-{n}.png')
