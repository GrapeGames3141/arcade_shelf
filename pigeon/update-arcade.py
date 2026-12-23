"""Run this when the new Pigeon and Peregrine are released, not before.

Updates the shared arcade files for both games: card pictures (assets/arcade/*.webp), their ?v= hash, alt text and search words in
index.html, the two guides in guides/part2.json, one sentence in README.md and the old section in SPLAT-GUIDE.md.
A file that already has uncommitted edits from other work is left alone and named. Safe to run again. It does not commit or push.
"""
from hashlib import sha256
from pathlib import Path
import json
import re
import shutil
import subprocess

ROOT = Path(__file__).resolve().parents[1]
REF = Path(__file__).resolve().parent / "references"
CARDS = {
    "pigeon": ("A pigeon flies past painted city fronts at sunset, about to hit a man in a suit; a woman in a red coat has already been hit in Pigeon",
               "pigeon poop droppings bombing city street people cars taxi falcon combo funny comedy painted city sunset mayor statue burrito narrator action"),
    "peregrine": ("A peregrine falcon in a leather helmet dives over painted rooftops at a pigeon carrying his sandwich in Peregrine",
                  "peregrine falcon dive stoop pigeon chase sandwich lunch thieves city rooftops funny comedy painted sunset narrator action"),
}
GUIDE_NOTE = """## A painted city with moving paintings (Peregrine, Pigeon)

Rebuilt in December 2026 around the Godot project's own paintings (embedded; no splats, no meshes). Every object is a textured quad in a real perspective space, drawn back to front with soft edges in one draw call of a few hundred quads. Painted birds and people are cut into parts at build time and jointed in the game: wings are sheets hinged at the shoulder that foreshorten as they beat, limbs bend at the elbow and knee with a smooth weight along the sprite. Ground textures, haze by depth, silhouettes laid on the ground as cast shadows, mirrored quads for river reflections. Details, tools and findings: `pigeon/AGENTS.md`.

"""


def clean(name):
    r = subprocess.run(["git", "-C", str(ROOT), "status", "--porcelain", "--", name], capture_output=True, text=True)
    if r.returncode == 0 and r.stdout.strip():
        print(f"SKIPPED {name}: it has uncommitted edits. Commit those, then run this again.")
        return False
    return True


def save(name, text, old):
    if text == old:
        print(f"no change  {name}")
        return
    (ROOT / name).write_text(text, encoding="utf-8", newline="")
    print(f"updated    {name}")


def read(name):
    return (ROOT / name).read_bytes().decode("utf-8")


def main():
    for game in CARDS:
        shutil.copyfile(REF / f"card-{game}.webp", ROOT / "assets" / "arcade" / f"{game}.webp")
        print(f"copied     assets/arcade/{game}.webp")
    if clean("index.html"):
        old = text = read("index.html")
        for game, (alt, words) in CARDS.items():
            tag = sha256((ROOT / "assets" / "arcade" / f"{game}.webp").read_bytes()).hexdigest()[:8]
            text, n = re.subn(rf'(<article class="game-card" data-id="game:{game}" data-category="[^"]*" data-search=")[^"]*("><a [^>]*><img src="assets/arcade/{game}\.webp)[^"]*("[^>]*alt=")[^"]*(")',
                              lambda m: m[1] + words + m[2] + f"?v={tag}" + m[3] + alt + m[4], text)
            if n != 1:
                raise SystemExit(f"index.html: expected one card for {game}, found {n}")
        save("index.html", text, old)
    if clean("guides/part2.json"):
        old = text = read("guides/part2.json")
        fresh = json.loads((REF / "guide.json").read_text(encoding="utf-8"))
        eol = "\r\n" if "\r\n" in text else "\n"
        for game, entry in fresh.items():
            at = re.search(rf'^"{game}": ', text, re.M).end()
            end = at + json.JSONDecoder().raw_decode(text[at:])[1]
            text = text[:at] + json.dumps(entry, indent=1, ensure_ascii=False).replace("\n", eol) + text[end:]
        json.loads(text)
        save("guides/part2.json", text, old)
    if clean("README.md"):
        old = read("README.md")
        save("README.md", old.replace("(today the canvas-only Peregrine, Pigeon and Volcanic Island Walk)", "(today only Volcanic Island Walk)"), old)
    if clean("SPLAT-GUIDE.md"):
        old = read("SPLAT-GUIDE.md")
        eol = "\r\n" if "\r\n" in old else "\n"
        save("SPLAT-GUIDE.md", re.sub(r"## Mesh birds, painted cards and splat mess \(Peregrine, Pigeon\)\r?\n.*?(?=^## )", lambda m: GUIDE_NOTE.replace("\n", eol), old, flags=re.S | re.M), old)


if __name__ == "__main__":
    main()
