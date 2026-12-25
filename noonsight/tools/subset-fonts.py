"""Cut the fonts down and rename them (both families reserve or use their own names). python tools/subset-fonts.py <folder with node_modules>"""
import sys, pathlib
from fontTools import subset
from fontTools.ttLib import TTFont
D = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '/home/claude/dl') / 'node_modules/@fontsource'; O = pathlib.Path(__file__).resolve().parent.parent / 'parts/fonts'
CH = ''.join(chr(i) for i in range(32, 127)) + '°′″×·’‘“”–—…½¼¾éãíúáóçñü÷±→←↑↓−£'
for src, dst, fam in [('im-fell-english/files/im-fell-english-latin-400-normal.woff2', 'title.woff2', 'NSTitle'), ('im-fell-english/files/im-fell-english-latin-400-italic.woff2', 'title-i.woff2', 'NSTitle'), ('alegreya-sans/files/alegreya-sans-latin-400-normal.woff2', 'text.woff2', 'NSText'), ('alegreya-sans/files/alegreya-sans-latin-700-normal.woff2', 'text-b.woff2', 'NSText'), ('alegreya-sans/files/alegreya-sans-latin-400-italic.woff2', 'text-i.woff2', 'NSText')]:
    f = TTFont(D / src); o = subset.Options(); o.layout_features = ['kern', 'liga', 'lnum', 'tnum']; o.flavor = 'woff2'; o.hinting = False; s = subset.Subsetter(o); s.populate(text=CH); s.subset(f)
    cm = f.getBestCmap(); miss = [c for c in CH if ord(c) not in cm]
    for r in f['name'].names:
        if r.nameID in (1, 3, 4, 6, 16): r.string = fam
    f.flavor = 'woff2'; f.save(O / dst); print(dst, (O / dst).stat().st_size, 'missing', ''.join(miss))
