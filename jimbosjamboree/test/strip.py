"""Join pictures into one sheet: python3 test/strip.py out cols a b c ...  (names in test/out without extension)"""
import sys, os
from PIL import Image
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out'); out, cols, names = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
im = [Image.open(os.path.join(R, n + ('.png' if os.path.exists(os.path.join(R, n + '.png')) else '.jpg'))).convert('RGB') for n in names]; w, h = im[0].size; s = min(1, 1900 / (w * cols)); w, h = int(w * s), int(h * s); rows = -(-len(im) // cols)
S = Image.new('RGB', (w * cols, h * rows))
for i, m in enumerate(im): S.paste(m.resize((w, h), Image.LANCZOS), (i % cols * w, i // cols * h))
S.save(os.path.join(R, out + '.jpg'), quality=88)
