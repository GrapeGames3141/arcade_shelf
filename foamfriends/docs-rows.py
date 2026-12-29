#!/usr/bin/env python3
"""Add Foam Friends' rows to the root CLAUDE.md and README.md game tables. Safe to run again: it skips a file that already has the row.
Run from anywhere: python foamfriends/docs-rows.py"""
import os
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROWS = {
    'CLAUDE.md': ('| Source game | Source file | Drive release copy |', '| Foam Friends | `foamfriends\\foamfriends.html` | none yet |'),
    'README.md': ('| Game | Source | Local URL |', '| Foam Friends | `foamfriends/foamfriends.html` | `http://127.0.0.1:8000/foamfriends/foamfriends.html` |'),
}
for name, (header, row) in ROWS.items():
    path = os.path.join(root, name)
    with open(path, encoding='utf-8', newline='') as f:
        text = f.read()
    if 'foamfriends' in text:
        print(name, 'already has the row')
        continue
    nl = '\r\n' if '\r\n' in text else '\n'
    lines = text.split(nl)
    try:
        i = next(k for k, l in enumerate(lines) if l.strip() == header)
    except StopIteration:
        print(name, 'table header not found; add the row by hand:', row)
        continue
    j = i + 1
    while j < len(lines) and lines[j].startswith('|'):
        j += 1
    lines.insert(j, row)
    with open(path, 'w', encoding='utf-8', newline='') as f:
        f.write(nl.join(lines))
    print(name, 'row added')
