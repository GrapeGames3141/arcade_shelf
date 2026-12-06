"""Rebuild Aurora Slipway's sub-1 KB ISO-8859-15 HTML carrier.

Requires zopfli 0.4.3. Run with `python pack.py` from this source folder.
"""

from hashlib import sha256
from pathlib import Path
import re
import sys

import zopfli.zlib


SOURCE = Path(__file__).with_name("compact.html")
OUTPUT = Path(__file__).parents[1] / "aurora-slipway.html"
MASK = 47
QUOTE = 39
SPECIAL = {164, 166, 168, 180, 184, 188, 189, 190}


def javascript_escapes(value: bytes) -> bytes:
    escapes = {0: b"\\0", 10: b"\\n", 13: b"\\r", 92: b"\\\\", QUOTE: b"\\" + bytes([QUOTE])}
    escapes.update({byte: ("\\%o" % byte).encode() for byte in SPECIAL})
    encoded = bytearray()
    for index, byte in enumerate(value):
        if byte == 0 and index + 1 < len(value) and 48 <= value[index + 1] <= 57:
            encoded += b"\\x00"
        else:
            encoded += escapes.get(byte, bytes([byte]))
    return bytes(encoded)


def build() -> bytes:
    source = SOURCE.read_text(encoding="utf-8-sig").strip()
    script = re.search(r"<script>([\s\S]*)</script>", source, re.I).group(1)
    payload = ("a.style='position:fixed;inset:0;touch-action:none';" + script).encode()
    raw_deflate = zopfli.zlib.compress(payload, numiterations=15)[2:-4]
    masked = bytes(byte ^ MASK for byte in raw_deflate)
    quoted = javascript_escapes(masked)
    return (b"<meta charset=l9><canvas id=a><script>R=Response;new R(new R(Uint8Array.from('" + quoted
            + b"',c=>c.charCodeAt()^47)).body.pipeThrough(new DecompressionStream('deflate-raw'))).text().then(eval)</script>")


if __name__ == "__main__":
    carrier = build()
    if len(carrier) >= 1000:
        raise SystemExit(f"carrier is {len(carrier)} bytes, which exceeds the 999-byte limit")
    digest = sha256(carrier).hexdigest()
    if "--check" in sys.argv:
        if not OUTPUT.is_file() or OUTPUT.read_bytes() != carrier:
            raise SystemExit("current carrier does not match a fresh rebuild")
        print(f"verified {len(carrier)} bytes with SHA-256 {digest}")
    else:
        OUTPUT.write_bytes(carrier)
        print(f"wrote {len(carrier)} bytes with SHA-256 {digest}")
