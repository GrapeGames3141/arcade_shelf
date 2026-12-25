"""Contact sheet. python test/sheet.py out.jpg cols cellw img..."""
import sys
from PIL import Image
o, c, w, fs = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4:]
ims = [Image.open(f).convert('RGB') for f in fs]; h = max(int(i.height * w / i.width) for i in ims); r = -(-len(ims) // c)
W = Image.new('RGB', (c * w, r * h)); [W.paste(i.resize((w, int(i.height * w / i.width))), ((k % c) * w, (k // c) * h)) for k, i in enumerate(ims)]; W.save(o, quality=88)
