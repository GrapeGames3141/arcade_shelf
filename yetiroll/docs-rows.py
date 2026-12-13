# Adds the Yeti, Set, Roll! rows to the root CLAUDE.md and README.md game tables (idempotent). Run from the repo root.
import os, sys
root = sys.argv[1] if len(sys.argv) > 1 else '.'
def ins(fn, row):
    p = os.path.join(root, fn); t = open(p, encoding='utf-8', newline='').read()
    if '| Yeti, Set, Roll! |' in t: return False
    lines = t.split('\n'); idx = [i for i, l in enumerate(lines) if l.startswith('| Doorbusters |')]
    if not idx: print('no anchor in', fn); return False
    i = idx[0]
    while i + 1 < len(lines) and lines[i + 1].startswith('| '): i += 1   # end of that table
    cr = '\r' if lines[i].endswith('\r') else ''
    lines.insert(i + 1, row + cr); open(p, 'w', encoding='utf-8', newline='').write('\n'.join(lines)); print('added Yeti, Set, Roll! to', fn); return True
ins('CLAUDE.md', '| Yeti, Set, Roll! | `yetiroll\\yetiroll.html` | none yet |')
ins('README.md', '| Yeti, Set, Roll! | `yetiroll/yetiroll.html` | `http://127.0.0.1:8000/yetiroll/yetiroll.html` |')
