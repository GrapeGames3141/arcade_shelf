"""Pigeon and Peregrine are one program. pigeon.html is the source; this writes ../peregrine/peregrine.html from it.

    python pigeon/mirror.py            write peregrine.html
    python pigeon/mirror.py --check    only say whether the two match
"""
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
SRC, OUT = HERE / "pigeon.html", HERE.parent / "peregrine" / "peregrine.html"
SWAPS = [  # (text in pigeon.html, text in peregrine.html, how many times it occurs)
    ("<title>Pigeon</title>", "<title>Peregrine</title>", 1),
    ('content="One bird. One city. One natural weapon."', 'content="The fastest animal alive would like its sandwich back."', 1),
    ("🐦</text></svg>", "🦅</text></svg>", 1),
    ("<h1>PIGEON</h1><p>One bird. One city. One natural weapon.</p>", "<h1>PEREGRINE</h1><p>The fastest animal alive would like its sandwich back.</p>", 1),
    ("#logo h1{font-size:6.9em}", "#logo h1{font-size:4.75em}", 1),
    ("/* Pigeon: ported from", "/* Peregrine: ported from", 1),
    ("const CFG = { mode: 'pigeon' };", "const CFG = { mode: 'peregrine' };", 1),
]


def main():
    text = SRC.read_text(encoding="utf-8")
    for old, new, count in SWAPS:
        if text.count(old) != count:
            sys.exit(f"mirror.py: expected {count} of {old!r} in pigeon.html, found {text.count(old)}. Update SWAPS.")
        text = text.replace(old, new)
    same = OUT.exists() and OUT.read_text(encoding="utf-8") == text
    if "--check" in sys.argv:
        print("peregrine.html matches" if same else "peregrine.html is OUT OF DATE: run python pigeon/mirror.py")
        sys.exit(0 if same else 1)
    OUT.write_text(text, encoding="utf-8", newline="\n")
    print(f"wrote {OUT} ({len(text.encode('utf-8')) / 1024:.1f} KB){' (no change)' if same else ''}")


if __name__ == "__main__":
    main()
