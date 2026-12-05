#!/usr/bin/env python3
"""Pack Chimera Counter's art from the shared asset library into chimera-counter/art.

  python tools/pack_art.py [--library "F:\\game assets"]

Reads the sliced part cells (256 px, transparent) that assetkit wrote for jobs
ga-289..ga-292, the customer portraits and the shop backdrop, then writes:

  art/heads.webp, torsos.webp, legs.webp, backs.webp   4x4 atlases, 1024 px
  art/customers.webp                                    8x8 atlas of 176 px portraits
  art/shop.webp                                         backdrop
  art/anchors.js                                        where the parts join (window.CHIMERA_ANCHORS)

Anchor points are measured from each part's silhouette. TWEAK at the bottom of this
file nudges the few that the measurement gets wrong.
"""
import argparse, json, os, sys
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.dirname(HERE)
ART = os.path.join(GAME, "art")
CELL = 256

HEADS = "lion eagle elephant frog shark rabbit owl goat crocodile bee cat boar unicorn dragon walrus stag".split()
TORSOS = "bear turtle tiger penguin gorilla crab ladybird lizard chicken zebra armadillo fish sheep kangaroo hedgehog gold_dragon".split()
LEGS = "chicken frog horse octopus mermaid kangaroo elephant duck spider bear snake goat stork crab penguin lion".split()
BACKS = ("bat_wing swan_wing butterfly_wing dragon_wing peacock_feathers bee_wing dragonfly_wings porcupine_quills "
         "fox_tail scorpion_tail monkey_tail crocodile_tail squirrel_tail parrot_wing lion_tail skunk_tail").split()
CUSTOMERS = [("portraits_townsfolk", n) for n in ("blacksmith", "innkeeper", "witch", "guard")] + \
            [("portraits_expr", n) for n in ("adv", "knight", "villager", "wizard")] + \
            [("portraits_crew", n) for n in ("captain", "mate", "cook", "officer")] + \
            [("portraits_foes", n) for n in ("goblin", "skeleton", "pirate", "robot")]
EXPR = ("neutral", "happy", "angry", "surprised")

# Per-part nudges in atlas pixels, applied after measuring. Keys match the anchor fields.
TWEAK = {
    "head": {},
    "torso": {},
    "legs": {},
    "back": {},
}


def load_cells(lib, group, names):
    cells = []
    for n in names:
        p = os.path.join(lib, "packs", "characters", group, n + ".png")
        im = Image.open(p).convert("RGBA")
        if im.size != (CELL, CELL):
            raise SystemExit("%s is %s, expected 256x256 (was the recipe sliced with trim off?)" % (p, im.size))
        cells.append(im)
    return cells


def atlas(cells, cols, size, path, quality=90):
    rows = (len(cells) + cols - 1) // cols
    sheet = Image.new("RGBA", (cols * size, rows * size), (0, 0, 0, 0))
    for i, c in enumerate(cells):
        if c.size != (size, size):
            c = c.resize((size, size), Image.LANCZOS)
        sheet.paste(c, ((i % cols) * size, (i // cols) * size))
    sheet.save(path, "WEBP", quality=quality, method=6)
    return os.path.getsize(path)


def mask(im):
    return np.asarray(im.getchannel("A")) > 60


def rows_extent(m):
    """For each row: (xmin, xmax) of the silhouette, or None."""
    out = []
    for y in range(m.shape[0]):
        xs = np.where(m[y])[0]
        out.append((int(xs[0]), int(xs[-1])) if len(xs) else None)
    return out


def head_anchor(im):
    m = mask(im); ext = rows_extent(m)
    ys = [y for y, e in enumerate(ext) if e]
    top, bot = ys[0], ys[-1]
    # The neck stub is the narrow run at the very bottom. Walk up until the outline widens.
    base = [ext[y] for y in range(max(top, bot - 7), bot + 1) if ext[y]]
    sx0 = int(np.median([e[0] for e in base])); sx1 = int(np.median([e[1] for e in base]))
    w = sx1 - sx0
    sy = bot - 12
    if w < 110:
        for y in range(bot, top, -1):
            e = ext[y]
            if e is None:
                continue
            if (e[1] - e[0]) > w * 1.45 + 8 or e[0] < sx0 - 14 or e[1] > sx1 + 14:
                sy = y + 1
                break
        sy = max(sy, bot - 60)
    else:                                   # no visible stub: treat the bottom centre as the neck
        cx = int(np.where(m)[1].mean()); sx0, sx1 = cx - 30, cx + 30
    return {"nx": (sx0 + sx1) // 2, "ny": bot - 4, "sx0": sx0, "sx1": sx1, "sy": int(sy), "top": int(top)}


def torso_anchor(im):
    m = mask(im)
    ys, xs = np.where(m)
    x0, x1 = int(xs.min()), int(xs.max())
    cx = (x0 + x1) // 2                      # torsos are symmetrical, so the silhouette middle is the spine
    band = m[:, cx - 16:cx + 17].any(axis=1)
    by = np.where(band)[0]
    y0, y1 = int(by[0]), int(by[-1])
    return {"nx": cx, "ny": y0 + 24, "hx": cx, "hy": y1 - 26, "bx": cx, "by": int(y0 + .30 * (y1 - y0))}


def legs_anchor(im):
    m = mask(im)
    ys, xs = np.where(m)
    y0 = int(ys.min())
    top = np.where(m[y0:y0 + 14])[1]              # the flat hip cut is the first thing at the top
    return {"hx": int(round(top.mean())), "hy": y0 + 20, "fy": int(ys.max())}


def back_anchor(im):
    m = mask(im)
    ys, xs = np.where(m)
    x0 = int(xs.min())
    near = m[:, x0:x0 + 22]
    ry = int(np.where(near.any(axis=1))[0].mean())
    return {"rx": x0 + 12, "ry": ry}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--library", default=r"F:\game assets")
    args = ap.parse_args()
    lib = args.library
    os.makedirs(ART, exist_ok=True)
    anchors, report = {}, []
    for slot, group, names, fn, out in (("head", "chimera_heads", HEADS, head_anchor, "heads.webp"),
                                        ("torso", "chimera_torsos", TORSOS, torso_anchor, "torsos.webp"),
                                        ("legs", "chimera_legs", LEGS, legs_anchor, "legs.webp"),
                                        ("back", "chimera_backs", BACKS, back_anchor, "backs.webp")):
        cells = load_cells(lib, group, names)
        size = atlas(cells, 4, CELL, os.path.join(ART, out))
        got = []
        for n, c in zip(names, cells):
            a = fn(c)
            for k, v in TWEAK[slot].get(n, {}).items():
                a[k] += v
            got.append(a)
        anchors[slot] = got
        report.append("%s %d KB" % (out, size // 1024))

    faces = []
    for group, who in CUSTOMERS:
        for e in EXPR:
            faces.append(Image.open(os.path.join(lib, "packs", "card-art", group, "%s_%s.png" % (who, e))).convert("RGBA"))
    report.append("customers.webp %d KB" % (atlas(faces, 8, 176, os.path.join(ART, "customers.webp"), 84) // 1024))

    src = os.path.join(lib, "packs", "backgrounds", "_src")
    shop = next((p for p in (os.path.join(src, "bg_creature_shop.png"), os.path.join(src, "bg_tavern.png")) if os.path.exists(p)))
    bg = Image.open(shop).convert("RGB")
    bg.thumbnail((1536, 1024), Image.LANCZOS)
    bg.save(os.path.join(ART, "shop.webp"), "WEBP", quality=80, method=6)
    report.append("shop.webp from %s, %d KB" % (os.path.basename(shop), os.path.getsize(os.path.join(ART, "shop.webp")) // 1024))

    with open(os.path.join(ART, "anchors.js"), "w", encoding="utf-8") as f:
        f.write("// Written by tools/pack_art.py. Where the creature parts join, in atlas pixels within each 256 px cell.\n")
        f.write("window.CHIMERA_ANCHORS = " + json.dumps(anchors, separators=(",", ":")) + ";\n")
    print("\n".join(report))


if __name__ == "__main__":
    sys.exit(main())
