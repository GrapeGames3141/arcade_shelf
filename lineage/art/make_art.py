"""Makes the four image sheets the game embeds (art/*.webp). Only needed when changing the art itself.
Sources (see CREDITS.txt) go in one folder, passed as the first argument:
  ez/   leaves + bark from ez-tree (MIT)      pick/  ground textures from ambientCG (CC0)
leaf_rgb.webp / leaf_a.webp   2048 x 2048 plant sheet (colour, coverage), cells listed in LEAF below
surf_rgb.webp                 2048 x 1536, twelve 512 px surfaces, 4 across
surf_h.webp                   2048 x 2048, sixteen 512 px height fields, 4 across (normals are made from these at load)
"""
import sys, os, math, random
import numpy as np, cairocffi as cairo
from PIL import Image, ImageFilter
from scipy import ndimage as ndi
SRC = sys.argv[1]; OUT = os.path.dirname(os.path.abspath(__file__))
EZ = SRC + '/_dgreenheck_ez-tree/package/src/'; PK = SRC + '/pick/'
rnd = random.Random(5); nr = np.random.default_rng(5)
A = 2048
sheet = np.zeros((A, A, 4), np.float32)          # premultiplied 0..1
def put(im, x, y, w, h):
    a = np.asarray(im.convert('RGBA'), np.float32) / 255; a[..., :3] *= a[..., 3:]
    b = np.stack([np.asarray(Image.fromarray(a[..., c]).resize((w - 8, h - 8), Image.LANCZOS)) for c in range(4)], -1).clip(0, 1)
    sheet[y + 4:y + h - 4, x + 4:x + w - 4] = b
def leaf(n, bottom=1023):
    a = Image.open(EZ + 'lib/assets/leaves/%s_color.png' % n).convert('RGBA'); A_ = np.array(a); ys, xs = np.where(A_[..., 3] > 40)
    return a.crop((xs.min(), ys.min(), xs.max() + 1, min(bottom, ys.max() + 1)))
def recolor(im, f):
    a = np.asarray(im, np.float32); rgb = f(a[..., :3] / 255); return Image.fromarray(np.dstack([rgb.clip(0, 1) * 255, a[..., 3]]).astype(np.uint8), 'RGBA')
def defringe(im, k):  # pull the pale outline of a cut-out toward the leaf colour inside it
    a = np.array(im).astype(np.float32); core = ndi.binary_erosion(a[..., 3] > 128, iterations=k); idx = ndi.distance_transform_edt(~core, return_distances=False, return_indices=True)
    a[..., :3] = np.where(core[..., None], a[..., :3], a[idx[0], idx[1], :3]); return Image.fromarray(a.astype(np.uint8), 'RGBA')
def green(c, k=1.0):  # yellow aspen leaves back to summer green, keeping their light and veins
    l = c @ np.array([.35, .55, .1]); br = (c[..., 0] < .38)[..., None]; g = np.stack([l * .62, l * .86, l * .3], -1); return np.where(br, c * .8, g * k)
oak, ash, asp, pine = defringe(leaf('oak'), 2), defringe(leaf('ash', 900), 2), defringe(leaf('aspen', 880), 2), leaf('pine')
put(oak, 0, 0, 512, 768); put(ash, 512, 0, 512, 768); put(recolor(asp, green), 1024, 0, 512, 768); put(pine, 1536, 0, 512, 768)
# ---- drawn sheets, at twice their final size ----
def surf(w, h): s = cairo.ImageSurface(cairo.FORMAT_ARGB32, w * 2, h * 2); c = cairo.Context(s); c.scale(2, 2); c.set_line_cap(cairo.LINE_CAP_ROUND); return s, c
def toim(s):
    a = np.frombuffer(s.get_data(), np.uint8).reshape(s.get_height(), s.get_width(), 4).astype(np.float32); al = np.maximum(a[..., 3:], 1)
    return Image.fromarray(np.dstack([(a[..., 2::-1] * 255 / al).clip(0, 255), a[..., 3]]).astype(np.uint8), 'RGBA')
def blade(c, x, y, ang, ln, w, col, bend=0., tip=1.25, rib=.0):
    """one tapered, curved leaf from (x, y): ang from straight up, bend turns it toward the tip"""
    n = 7; L, R = [], []; px, py = x, y
    for i in range(n + 1):
        t = i / n; a = ang + bend * t * t; hw = w * math.sin(min(1, t * 1.6 + .25) * math.pi * .5) * (1 - t ** 2.2); nx, ny = math.cos(a), math.sin(a)
        L.append((px - nx * hw, py - ny * hw)); R.append((px + nx * hw, py + ny * hw)); px += math.sin(a) * ln / n; py -= math.cos(a) * ln / n
    g = cairo.LinearGradient(x, y, px, py); g.add_color_stop_rgb(0, *[v * .62 for v in col]); g.add_color_stop_rgb(.35, *col); g.add_color_stop_rgb(1, *[min(1, v * tip) for v in col])
    c.move_to(*L[0]); [c.line_to(*p) for p in L[1:] + R[::-1]]; c.close_path(); c.set_source(g); c.fill()
    if rib:
        c.move_to(x, y); [c.line_to((l[0] + r[0]) / 2, (l[1] + r[1]) / 2) for l, r in zip(L[1:], R[1:])]; c.set_source_rgba(*[min(1, v * 1.5) for v in col], .5); c.set_line_width(rib); c.stroke()
def vary(col, k=.18): m = 1 + rnd.uniform(-k, k); h = rnd.uniform(-.04, .04); return (max(0, col[0] * m + h), col[1] * m, max(0, col[2] * m - h * .5))
def fern(seed, col, npin=42):
    rnd.seed(seed); s, c = surf(256, 1024); cx = 128
    rach = lambda t: (cx + 10 * math.sin(t * 2.4 + seed), 1012 - t * 1000)
    for pas in (0, 1):
        for i in range(npin):
            t = .06 + .93 * (i / (npin - 1)) ** .95; prof = math.sin(min(1, t * 1.75 + .12) * math.pi * .5) * (1 - t ** 2.6) * 1.02
            for sd in (-1, 1):
                x, y = rach(t); ln = 118 * prof + 5; a = sd * (1.42 - .62 * t + rnd.uniform(-.06, .06)); n = max(4, int(17 * prof) + 3)
                dx, dy = math.sin(a), -math.cos(a); base = vary(col, .16)
                if pas == 0: blade(c, x + 1.5, y + 4, a, ln, 3 + 6 * prof, tuple(v * .32 for v in col), sd * -.2); continue
                for k in range(n):
                    u = (k + .4) / n; pl = (15 * prof + 3) * (1 - u ** 1.7) ** .8 + 2; bx, by = x + dx * ln * u, y + dy * ln * u - 6 * prof * u * u
                    for e in (-1, 1): blade(c, bx, by, a + e * 1.0, pl, 1.5 + 2.9 * prof * (1 - u * .6), vary(tuple(v * (.82 if e * sd < 0 else 1.06) for v in base), .1), -e * .5, 1.15)
                c.move_to(x, y); c.line_to(x + dx * ln * .96, y + dy * ln * .96 - 5 * prof); c.set_source_rgb(*[v * .8 for v in col]); c.set_line_width(.9); c.stroke()
    c.move_to(*rach(0)); [c.line_to(*rach(q / 20)) for q in range(1, 20)]; c.set_source_rgb(.34, .27, .13); c.set_line_width(3.4); c.stroke(); return toim(s)
def cycad():
    rnd.seed(3); s, c = surf(256, 1024); col = (.2, .32, .13)
    for i in range(62):
        t = .05 + .94 * i / 61; prof = math.sin(min(1, t * 2.6 + .1) * math.pi * .5) * (1 - t ** 4) ** .8
        for sd in (-1, 1): blade(c, 128, 1014 - t * 1000, sd * (1.16 - .72 * t + rnd.uniform(-.05, .05)), 128 * prof + 14, 3.4 + 1.4 * prof, vary(col, .2), sd * -.22, 1.35, .7)
    c.move_to(128, 1020); c.line_to(128, 30); c.set_source_rgb(.36, .33, .15); c.set_line_width(4); c.stroke(); return toim(s)
def tuft(w, h, n, col, dry, spread, hmin, hmax, wd, bend, seed, fan=.35):
    rnd.seed(seed); s, c = surf(w, h); bl = []
    for i in range(n): u = rnd.gauss(0, .42); u = max(-1, min(1, u)); bl.append((u, rnd.uniform(hmin, hmax) * (1 - .25 * abs(u)), rnd.random()))
    bl.sort(key=lambda b: -b[1])
    for q, (u, ln, r) in enumerate(bl):
        k = .55 + .6 * q / n; cc = vary(dry if r < .16 else col, .2); a = u * fan + rnd.uniform(-.12, .12)
        blade(c, w / 2 + u * spread, h - 3, a, ln, wd * rnd.uniform(.7, 1.25), tuple(v * k for v in cc), (1 if a > 0 else -1) * rnd.uniform(.1, bend), 1.3, .5)
    return toim(s)
def whorl():
    rnd.seed(9); s, c = surf(512, 512)
    for q in range(3):
        for i in range(30): a = (i + rnd.uniform(-.3, .3)) / 30 * math.tau; blade(c, 256, 256, a, rnd.uniform(190, 246) * (1 - q * .1), 3.6, tuple(v * (.6 + .22 * q) for v in vary((.34, .5, .18), .15)), rnd.uniform(-.25, .25), 1.2, .6)
    return toim(s)
def crown():  # long narrow scale-tree leaves bursting from a branch tip
    rnd.seed(21); s, c = surf(512, 512)
    for i in range(170):
        q = i / 170; a = rnd.gauss(0, .95); a = max(-2.5, min(2.5, a)); blade(c, 256 + rnd.uniform(-14, 14), 400 + rnd.uniform(-40, 60), a, rnd.uniform(190, 330) * (1 - .22 * abs(a) / 2.5), 3.6, tuple(v * (.45 + .75 * q) for v in vary((.27, .42, .14), .2)), (1 if a > 0 else -1) * rnd.uniform(.2, .9), 1.3, .5)
    return toim(s)
def twig():
    rnd.seed(4); s, c = surf(512, 512)
    def br(x, y, a, l, w, d):
        for i in range(4):
            nx, ny = x + math.sin(a) * l / 4, y - math.cos(a) * l / 4; g = rnd.uniform(.8, 1.1); c.move_to(x, y); c.line_to(nx, ny); c.set_source_rgb(.36 * g, .31 * g, .25 * g); c.set_line_width(w * (1 - i * .1)); c.stroke(); x, y = nx, ny; a += rnd.uniform(-.2, .2)
            if d and i: br(x, y, a + rnd.choice((-1, 1)) * rnd.uniform(.4, .9), l * .62, w * .6, d - 1)
    for a in (-.5, 0, .45): br(256, 506, a, 330, 8, 4)
    return toim(s)
def rosette():
    big = ash.crop((345, 0, 392, 82)).resize((94, 164), Image.LANCZOS); im = Image.new('RGBA', (512, 512))
    for ring, (n, sc) in enumerate(((9, 1.35), (7, 1.0), (5, .62))):
        for i in range(n):
            l = big.resize((int(94 * sc), int(164 * sc)), Image.LANCZOS); cv = Image.new('RGBA', (512, 512)); cv.paste(l, (256 - l.size[0] // 2, 256 - l.size[1]), l); k = .62 + .2 * ring
            cv = recolor(cv, lambda c: c * k).rotate((i + ring * .4) / n * 360 + rnd.uniform(-8, 8), Image.BICUBIC); im = Image.alpha_composite(im, cv)
    return im
def flowers(col, mid, seed):
    rnd.seed(seed); s, c = surf(256, 256)
    for i in range(26): x = 128 + rnd.uniform(-95, 95); blade(c, x, 253, rnd.uniform(-.35, .35), rnd.uniform(60, 150), 2.6, vary((.25, .4, .13)), rnd.uniform(-.4, .4), 1.2)
    for i in range(11):
        x, y, r = 128 + rnd.uniform(-95, 95), rnd.uniform(28, 150), rnd.uniform(9, 14); c.move_to(x, y); c.line_to(128 + (x - 128) * .8, 253); c.set_source_rgb(.26, .4, .14); c.set_line_width(1.6); c.stroke()
        for k in range(11): blade(c, x, y, k / 11 * math.tau, r, r * .26, tuple(v * rnd.uniform(.82, 1) for v in col), 0, 1.05)
        c.arc(x, y, r * .3, 0, 7); c.set_source_rgb(*mid); c.fill()
    return toim(s)
G1, G2, DRY = (.33, .44, .14), (.29, .41, .15), (.62, .54, .3)
put(fern(1, (.27, .42, .13)), 0, 768, 256, 1024); put(fern(2, (.3, .45, .15), 36), 256, 768, 256, 1024); put(cycad(), 512, 768, 256, 1024); put(tuft(256, 1024, 46, G2, DRY, 42, 560, 960, 5.5, .16, 14, .07), 768, 768, 256, 1024)
put(crown(), 1024, 768, 512, 512); put(whorl(), 1536, 768, 512, 512); put(tuft(512, 512, 130, G1, DRY, 170, 190, 480, 4.2, 1.1, 12), 1024, 1280, 512, 512); put(twig(), 1536, 1280, 512, 512)
put(rosette(), 0, 1792, 256, 256); put(flowers((.95, .94, .9), (.9, .72, .2), 6), 256, 1792, 256, 256); put(flowers((.93, .78, .2), (.6, .4, .1), 7), 512, 1792, 256, 256); put(flowers((.66, .5, .82), (.9, .8, .4), 8), 768, 1792, 256, 256)
put(tuft(512, 256, 150, G1, DRY, 235, 70, 240, 3., .9, 31, .3), 1024, 1792, 512, 256); put(tuft(512, 256, 120, (.55, .49, .26), (.68, .6, .38), 235, 70, 240, 3., .9, 32, .3), 1536, 1792, 512, 256)
al = sheet[..., 3]; rgb = np.where(al[..., None] > .02, sheet[..., :3] / np.maximum(al[..., None], .02), 0); solid = al > .5
idx = ndi.distance_transform_edt(~solid, return_distances=False, return_indices=True); rgb = rgb[idx[0], idx[1]]          # bleed leaf colour outward so mipmaps have no pale edges
rgb = np.where((ndi.distance_transform_edt(~solid) < 24)[..., None], rgb, ndi.uniform_filter(rgb, (65, 65, 1)))
Image.fromarray((rgb.clip(0, 1) * 255).astype(np.uint8)).save(OUT + '/leaf_rgb.webp', quality=72, method=6); Image.fromarray((al.clip(0, 1) * 255).astype(np.uint8)).convert('RGB').save(OUT + '/leaf_a.webp', quality=60, method=6)
# ---------------- surfaces ----------------
S = 512
def load(p, box=None): im = Image.open(p).convert('RGBA'); im = Image.merge('RGB', im.split()[:3]); return np.asarray(im.resize((S, S), Image.LANCZOS), np.float32) / 255
def lum(c): return c @ np.array([.3, .59, .11], np.float32)
def flatten(c, k=.75, s=60):  # remove broad light and dark patches so tiling does not show
    m = np.stack([ndi.gaussian_filter(c[..., i], s, mode='wrap') for i in range(3)], -1); return c * (1 - k + k * m.mean((0, 1)) / np.maximum(m, .02))
def tint(c, mean, k=1.):
    m = c.mean((0, 1)); return c * (np.array(mean) / m * k + (1 - k))
fx = np.fft.fftfreq(S)[None, :]; fy = np.fft.fftfreq(S)[:, None]
def height(p, sgn=None):  # integrate a normal map into a tileable height field
    n = load(p) * 2 - 1; z = np.maximum(n[..., 2], .2); best = None
    for sg in (1, -1):
        gx, gy = -n[..., 0] / z, sg * n[..., 1] / z; gx = gx - gx.mean(); gy = gy - gy.mean(); X, Y = np.fft.fft2(gx), np.fft.fft2(gy); wx, wy = 2j * np.pi * fx, 2j * np.pi * fy; d = (abs(wx) ** 2 + abs(wy) ** 2); d[0, 0] = 1
        H = (np.conj(wx) * X + np.conj(wy) * Y) / d; H[0, 0] = 0; err = (abs(X - wx * H) ** 2 + abs(Y - wy * H) ** 2).mean()
        if best is None or err < best[0]: best = (err, np.real(np.fft.ifft2(H)), sg)
    return best[1]
def hp(h, s): return h - ndi.gaussian_filter(h, s, mode='wrap')
def norm8(h): h = h - np.median(h); return (h / (np.percentile(abs(h), 97) + 1e-6) * .48 + .5).clip(0, 1)
def noise(cells, seed):  # tileable smooth noise
    r = np.random.default_rng(seed).random((cells, cells)); return ndi.zoom(np.pad(r, 2, 'wrap'), S / cells, order=3, mode='wrap')[int(2 * S / cells):int(2 * S / cells) + S, int(2 * S / cells):int(2 * S / cells) + S]
def fbm(c, seed, o=4, g=.5): return sum(noise(c * 2 ** i, seed + i) * g ** i for i in range(o)) / sum(g ** i for i in range(o))
def worley(n, seed, jit=.85, hexa=True, asp=1.):  # tileable cells: distance to the nearest and second nearest centre, and the cell id
    r = np.random.default_rng(seed); ny = int(round(n * asp / 2)) * 2; P = []
    for j in range(ny):
        for i in range(n): P.append(((i + (.5 if hexa and j % 2 else 0) + .5 + (r.random() - .5) * jit) / n, (j + .5 + (r.random() - .5) * jit) / ny))
    P = np.array(P) % 1; T = np.concatenate([P + [a, b] for a in (-1, 0, 1) for b in (-1, 0, 1)]); from scipy.spatial import cKDTree
    yy, xx = np.mgrid[0:S, 0:S] / S; sc = np.array([n, ny]); d, k = cKDTree(T * sc).query(np.dstack([xx, yy]) * sc, k=2); return d[..., 0], d[..., 1], k[..., 0] % len(P)
C, Hh = [], []
g37 = tint(flatten(load(PK + 'ground037_alb_ht.png')), (.40, .41, .20)); C.append(g37); Hh.append(hp(height(PK + 'ground037_nrm_rgh.png'), 30) + .15 * hp(lum(g37), 6) * 8)
gr = Image.open(PK + 'ht_grass_albedo.png').convert('RGB').resize((S, S), Image.LANCZOS); gr = tint(flatten(np.asarray(gr, np.float32) / 255), (.40, .37, .22)); C.append(gr); Hh.append(hp(lum(gr), 10))
lf = tint(flatten(load(PK + 'ht_leaves_albedo.png')), (.36, .28, .21), .85); C.append(lf); Hh.append(hp(height(PK + 'ht_leaves_normal.png'), 24) + 2.5 * hp(lum(lf), 5))
sd_ = tint(load(PK + 'ht_sand_albedo.png'), (.72, .63, .48)); sd_ = .5 * sd_ + .5 * sd_.mean((0, 1)); C.append(sd_); Hh.append(hp(height(PK + 'ht_sand_normal.png'), 20))
rk = tint(flatten(load(PK + 'rock023_alb_ht.png')), (.46, .43, .39)); C.append(rk); Hh.append(hp(height(PK + 'rock023_nrm_rgh.png'), 60))
r7 = tint(flatten(load(PK + 'ht_Rocks07_col.png')), (.42, .40, .36)); C.append(r7); Hh.append(hp(height(PK + 'ht_rocks_nrm.jpg'), 60))
dt = tint(flatten(load(EZ + 'app/public/dirt_color.jpg')), (.27, .21, .15)); C.append(dt); Hh.append(hp(height(EZ + 'app/public/dirt_normal.jpg'), 16) + hp(lum(dt), 5) * 4)
sn = fbm(6, 40, 6, .62); C.append(np.stack([.90 + .06 * sn, .92 + .05 * sn, .95 + .04 * sn], -1)); Hh.append(sn + .12 * nr.random((S, S)))
for n, m in (('oak', (.34, .29, .23)), ('pine', (.36, .26, .19))): b = tint(flatten(load(EZ + 'lib/assets/bark/%s_color_1k.jpg' % n), .8, 80), m, .9); C.append(b); Hh.append(hp(height(EZ + 'lib/assets/bark/%s_normal_1k.jpg' % n), 60))
# scale-tree bark: spiralling diamond leaf scars, each with a raised rim and a small central scar
yy, xx = np.mgrid[0:S, 0:S] / S; u, v = xx * 10 + yy * 8, xx * 10 - yy * 8; du, dv = u % 1 - .5, v % 1 - .5; ed = np.minimum(.5 - abs(du), .5 - abs(dv)); dome = np.minimum(1, ed * 6); scar = np.exp(-((du + dv) ** 2 * 60 + (du - dv) ** 2 * 22)); lyh = dome * .8 - .5 * scar + .25 * fbm(20, 60) + .12 * fbm(90, 66, 2)
C.append(np.stack([.34 * (.5 + .75 * lyh), .30 * (.5 + .75 * lyh), .24 * (.52 + .72 * lyh)], -1)); Hh.append(lyh)
fb = fbm(8, 70) ; st = ndi.gaussian_filter1d(nr.random((S, S)), 26, axis=0, mode='wrap'); st = (st - st.mean()) / st.std(); ringy = np.sin(yy * math.tau * 9 + fb * 3); tfh = .4 * st + .5 * ringy + fb; C.append(np.stack([.30 * (.8 + .16 * st + .15 * ringy), .23 * (.8 + .16 * st + .15 * ringy), .16 * (.8 + .16 * st + .12 * ringy)], -1)); Hh.append(tfh)   # tree-fern and cycad trunk
# hides (height only)
d1, d2, k = worley(26, 81, .55); rs = np.random.default_rng(3).random(26 * 26)[k % 676]; Hh.append((np.minimum(1, (d2 - d1) * 2.2) ** .6) * (.75 + .5 * rs) + .1 * fbm(60, 5, 2))          # scales
w1, w2, _ = worley(13, 82, 1.); x1, x2, _ = worley(34, 83, 1.); wx = fbm(5, 84); Hh.append(.75 * np.minimum(1, (w2 - w1) * 3.2) + .45 * np.minimum(1, (x2 - x1) * 2.6) + .5 * wx)                       # wrinkled hide
f = nr.random((S, S)); f = ndi.gaussian_filter1d(f, 13, axis=0, mode='wrap'); wob = (noise(5, 90) - .5) * 26; f = ndi.map_coordinates(f, [np.mgrid[0:S, 0:S][0], (np.mgrid[0:S, 0:S][1] + wob) % S], order=1, mode='grid-wrap'); f2 = ndi.gaussian_filter1d(nr.random((S, S)), 22, axis=0, mode='wrap'); Hh.append((f - f.mean()) / f.std() + .5 * (f2 - f2.mean()) / f2.std())   # fur
ny = 18; nx = 14; jy = yy * ny; best = np.full((S, S), -9.); 
for r in range(-1, 3):   # overlapping contour feathers
    row = np.floor(jy) - r; ox = (xx * nx + .5 * (row % 2)) ; fxu = ox % 1 - .5; ty = jy - row; shape = 1 - (fxu * 2.05) ** 2 - np.maximum(0, ty - 1.1) ** 2 * 1.5; on = (shape > 0) & (ty > 0) & (ty < 2.1); hgt = ty * .35 + .16 * np.sqrt(np.maximum(shape, 0)) - .1 * np.exp(-(fxu * 26) ** 2) + .05 * np.sin((abs(fxu) * 1.1 + ty * .5) * 90); best = np.where(on & (hgt > best), hgt, best)
Hh.append(np.where(best < -5, 0, best))
def grid(L, cols): rows = math.ceil(len(L) / cols); g = np.zeros((rows * S, cols * S) + L[0].shape[2:], np.float32); [g.__setitem__((slice(i // cols * S, i // cols * S + S), slice(i % cols * S, i % cols * S + S)), a) for i, a in enumerate(L)]; return g
assert len(C) == 12 and len(Hh) == 16, (len(C), len(Hh))
Image.fromarray((grid(C, 4).clip(0, 1) * 255).astype(np.uint8)).save(OUT + '/surf_rgb.webp', quality=66, method=6)
Image.fromarray((grid([norm8(h) for h in Hh], 4) * 255).astype(np.uint8)).convert('RGB').save(OUT + '/surf_h.webp', quality=62, method=6)
for f_ in sorted(os.listdir(OUT)): print(f_, os.path.getsize(OUT + '/' + f_) // 1024, 'KB')
