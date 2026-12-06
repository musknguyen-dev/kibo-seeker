# Paints the printed faces of the gacha foil packs (front + back for each tier).
# Usage: python foil-labels.py   (writes app/assets/gacha/foil-<id>-front.png / -back.png)
# The 3D pack (app/components/gacha/packs-3d.ts) maps these on a puffy pillow pouch with a foil matcap,
# so colours here are the "ink"; the shine comes from the matcap.
import math, os, random
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.join(HERE, '..', '..', 'app')
OUT = os.path.join(APP, 'assets', 'gacha')
FONT = os.path.join(APP, 'node_modules', '@expo-google-fonts', 'fredoka', '700Bold', 'Fredoka_700Bold.ttf')
FONT2 = os.path.join(APP, 'node_modules', '@expo-google-fonts', 'nunito', '900Black', 'Nunito_900Black.ttf')
BUST = os.path.join(APP, 'assets', 'kibo', 'bust-wave.png')

W, H = 512, 800          # pack aspect 1 : 1.5625
SEAL = 60                # crimped seal band at the top and bottom (px)
TEETH = 14               # zigzag teeth depth on the outer edge (transparent)

TIERS = {
    # chrome foil sachets like a blind-pack drop, one colour per tier (no purple)
    # dark / mid / light = the foil's shadow, body and highlight tones
    'pouch': dict(name='COOKIE PACK', stars=1, dark=(168, 92, 20), mid=(255, 184, 64), light=(255, 244, 196), ink=(255, 244, 214)),
    'chest': dict(name='CRYSTAL PACK', stars=2, dark=(18, 92, 170), mid=(52, 182, 245), light=(205, 250, 255), ink=(232, 252, 255)),
    'vault': dict(name='ROYAL PACK', stars=3, dark=(176, 30, 70), mid=(255, 92, 124), light=(255, 226, 214), ink=(255, 236, 214)),
}


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def gradient(top, bot):
    im = Image.new('RGBA', (W, H))
    d = ImageDraw.Draw(im)
    for y in range(H):
        d.line([(0, y), (W, y)], fill=lerp(top, bot, y / (H - 1)) + (255,))
    return im


def holo(im, alpha=46, seed=1):
    """Diagonal rainbow bands: the holographic foil print."""
    band = Image.new('RGBA', (W * 2, H * 2), (0, 0, 0, 0))
    d = ImageDraw.Draw(band)
    for i in range(-H * 2, W * 2, 18):
        hue = (i / 140.0) % 1.0
        r, g, b = [int(255 * (0.5 + 0.5 * math.cos(2 * math.pi * (hue + k / 3)))) for k in range(3)]
        d.line([(i, 0), (i + H * 2, H * 2)], fill=(r, g, b, alpha), width=10)
    band = band.filter(ImageFilter.GaussianBlur(5)).crop((W // 2, H // 2, W // 2 + W, H // 2 + H))
    return Image.alpha_composite(im, band)


def rays(im, cx, cy, color=(255, 255, 255), alpha=70, n=18):
    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    R = 700
    for i in range(n):
        a = i / n * 2 * math.pi
        b = a + math.pi / n * 0.9
        d.polygon([(cx, cy), (cx + R * math.cos(a), cy + R * math.sin(a)), (cx + R * math.cos(b), cy + R * math.sin(b))], fill=color + (alpha,))
    layer = layer.filter(ImageFilter.GaussianBlur(3))
    glow = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse([cx - 170, cy - 170, cx + 170, cy + 170], fill=(255, 255, 255, 120))
    glow = glow.filter(ImageFilter.GaussianBlur(50))
    return Image.alpha_composite(Image.alpha_composite(im, layer), glow)


def sparkle(d, x, y, s, fill):
    d.polygon([(x, y - s), (x + s * 0.22, y - s * 0.22), (x + s, y), (x + s * 0.22, y + s * 0.22), (x, y + s), (x - s * 0.22, y + s * 0.22), (x - s, y), (x - s * 0.22, y - s * 0.22)], fill=fill)


def star(d, cx, cy, R, r, fill, outline=None):
    pts = []
    for i in range(10):
        a = -math.pi / 2 + i * math.pi / 5
        rad = R if i % 2 == 0 else r
        pts.append((cx + rad * math.cos(a), cy + rad * math.sin(a)))
    d.polygon(pts, fill=fill, outline=outline)


def text_outlined(im, xy, txt, font, fill, stroke, sw, anchor='mm', shadow=True):
    d = ImageDraw.Draw(im)
    if shadow:
        sh = Image.new('RGBA', im.size, (0, 0, 0, 0))
        ImageDraw.Draw(sh).text((xy[0], xy[1] + 6), txt, font=font, fill=(0, 0, 0, 90), anchor=anchor, stroke_width=sw, stroke_fill=(0, 0, 0, 90))
        im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(4)))
    d.text(xy, txt, font=font, fill=fill, anchor=anchor, stroke_width=sw, stroke_fill=stroke)


def seals(im, color):
    """Crimped seal bands: fine ridges + a zigzag (transparent) outer edge."""
    d = ImageDraw.Draw(im)
    for y0, y1 in ((0, SEAL), (H - SEAL, H)):
        d.rectangle([0, y0, W, y1], fill=color + (255,))
        for y in range(y0 + 4, y1, 5):
            d.line([(0, y), (W, y)], fill=lerp(color, (90, 60, 40), 0.22) + (255,), width=1)
    # a thin printed line under the top seal: the tear line
    for x in range(0, W, 14):
        d.line([(x, SEAL + 10), (x + 7, SEAL + 10)], fill=(255, 255, 255, 200), width=2)
    # zigzag teeth (cut away)
    mask = Image.new('L', (W, H), 255)
    md = ImageDraw.Draw(mask)
    step = 16
    for x in range(0, W + step, step):
        md.polygon([(x, 0), (x + step, 0), (x + step / 2, TEETH)], fill=0)
        md.polygon([(x, H), (x + step, H), (x + step / 2, H - TEETH)], fill=0)
    im.putalpha(Image.composite(im.getchannel('A'), Image.new('L', (W, H), 0), mask))
    return im


def chrome(t, seed):
    """Glossy foil: dark edges (the pillow curves away), a bright body, and long diagonal reflections."""
    im = Image.new('RGBA', (W, H))
    px = im.load()
    for y in range(H):
        for x in range(W):
            u = (x / (W - 1)) * 2 - 1
            v = (y / (H - 1)) * 2 - 1
            curve = max(0.0, 1 - u * u * 1.05 - (v * v) ** 3 * 0.7)  # bright centre, darker sides
            # crinkle: soft wavy reflections running diagonally
            w = (0.5 + 0.5 * math.sin((x * 0.9 + y * 0.55) / 30.0 + math.sin(y / 61.0) * 1.7)) ** 2
            k = 0.26 + 0.56 * curve + 0.24 * w
            c = lerp(t['dark'], t['mid'], min(1, k * 1.35)) if k < 0.74 else lerp(t['mid'], t['light'], min(1, (k - 0.74) / 0.26))
            px[x, y] = c + (255,)
    # long glossy streaks
    st = Image.new('RGBA', (W * 2, H * 2), (0, 0, 0, 0))
    d = ImageDraw.Draw(st)
    random.seed(seed)
    for off, wd, a in ((-120, 46, 95), (90, 18, 120), (260, 70, 55), (520, 24, 100)):
        d.line([(W * 0.5 + off - 300, 0), (W * 0.5 + off + 700, H * 2)], fill=(255, 255, 255, a), width=wd)
    st = st.filter(ImageFilter.GaussianBlur(7)).crop((W // 2, H // 2, W // 2 + W, H // 2 + H))
    im = Image.alpha_composite(im, st)
    # subtle holographic tint in the highlights
    return holo(im, 9)


def emblem(im, t, cy, scale=1.0, sub=True):
    """Kibo himself on the front (cheering), a soft glow behind him, then the wordmark and the pack name."""
    cx = W // 2
    bust = Image.open(BUST).convert('RGBA')
    bw = int(360 * scale)
    bust = bust.resize((bw, int(bust.height * bw / bust.width)), Image.LANCZOS)
    top = cy - bust.height // 2 - 20
    glow = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse([cx - 150, top - 10, cx + 150, top + bust.height + 40], fill=t['light'] + (150,))
    im.alpha_composite(glow.filter(ImageFilter.GaussianBlur(40)))
    sh = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    sh.paste(Image.new('RGBA', bust.size, (0, 0, 0, 90)), (cx - bw // 2, top + 8), bust)
    im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(9)))
    im.alpha_composite(bust, (cx - bw // 2, top))
    base = top + bust.height
    f = ImageFont.truetype(FONT, int(92 * scale))
    text_outlined(im, (cx, base + int(52 * scale)), 'KIBO', f, t['ink'] + (255,), lerp(t['dark'], (0, 0, 0), 0.2) + (255,), int(6 * scale))
    if sub:
        f2 = ImageFont.truetype(FONT2, 26)
        text_outlined(im, (cx, base + int(112 * scale)), t['name'], f2, t['ink'] + (255,), lerp(t['dark'], (0, 0, 0), 0.25) + (255,), 3, shadow=False)


def seals_chrome(im, t):
    d = ImageDraw.Draw(im)
    for y0, y1 in ((0, SEAL), (H - SEAL, H)):
        for y in range(y0, y1):
            ridge = 0.5 + 0.5 * math.sin(y * 1.25)
            d.line([(0, y), (W, y)], fill=lerp(t['dark'], t['light'], 0.25 + 0.55 * ridge) + (255,))
    for x in range(0, W, 14):
        d.line([(x, SEAL + 12), (x + 7, SEAL + 12)], fill=t['light'] + (180,), width=2)
    mask = Image.new('L', (W, H), 255)
    md = ImageDraw.Draw(mask)
    step = 16
    for x in range(0, W + step, step):
        md.polygon([(x, 0), (x + step, 0), (x + step / 2, TEETH)], fill=0)
        md.polygon([(x, H), (x + step, H), (x + step / 2, H - TEETH)], fill=0)
    im.putalpha(Image.composite(im.getchannel('A'), Image.new('L', (W, H), 0), mask))
    return im


def front(id_, t):
    im = chrome(t, id_)
    emblem(im, t, 300)
    return seals_chrome(im, t)


def back(id_, t):
    im = chrome(t, id_ + 'b')
    d = ImageDraw.Draw(im)
    # back fin seam down the middle
    for x in range(W // 2 - 24, W // 2 + 24):
        k = 1 - abs(x - W // 2) / 24
        d.line([(x, SEAL), (x, H - SEAL)], fill=lerp(t['dark'], t['light'], 0.3 + 0.5 * k) + (200,))
    f2 = ImageFont.truetype(FONT2, 20)
    d.text((W // 2, H - SEAL - 40), 'KIBO  ·  DEVNET', font=f2, fill=t['ink'] + (200,), anchor='mm')
    return seals_chrome(im, t)


def mask():
    """White where the pack exists, black where the zigzag teeth are cut away (alphaMap for the glare layer)."""
    im = Image.new('RGB', (W, H), (255, 255, 255))
    md = ImageDraw.Draw(im)
    step = 16
    for x in range(0, W + step, step):
        md.polygon([(x, 0), (x + step, 0), (x + step / 2, TEETH)], fill=(0, 0, 0))
        md.polygon([(x, H), (x + step, H), (x + step / 2, H - TEETH)], fill=(0, 0, 0))
    return im


mask().save(os.path.join(OUT, 'foil-mask.png'), optimize=True)
for id_, t in TIERS.items():
    front(id_, t).save(os.path.join(OUT, f'foil-{id_}-front.png'), optimize=True)
    back(id_, t).save(os.path.join(OUT, f'foil-{id_}-back.png'), optimize=True)
    print('wrote', id_)
