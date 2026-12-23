"""Put several screenshots on one sheet: python test/sheet.py out.jpg a b c d [cols]"""
import sys, os
from PIL import Image
here = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out'); a = sys.argv[1:]; cols = 2
if a[-1].isdigit(): cols = int(a.pop())
ims = [Image.open(os.path.join(here, n + '.png')).convert('RGB') for n in a[1:]]
w, h = ims[0].size; rows = (len(ims) + cols - 1) // cols; S = Image.new('RGB', (w * cols, h * rows))
for i, m in enumerate(ims): S.paste(m.resize((w, h)), ((i % cols) * w, (i // cols) * h))
k = min(1, 1900 / S.width); S = S.resize((int(S.width * k), int(S.height * k)), Image.LANCZOS); S.save(os.path.join(here, a[0]), quality=88); print(S.size)
