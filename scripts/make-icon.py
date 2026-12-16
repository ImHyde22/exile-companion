# Draws the app icon (Exile Companion): a faceted teal gem inside a gold ring on dark stone.
# Rendered at 1024 px and scaled down so edges stay smooth. Run: python scripts/make-icon.py
# Writes build/icon.png (256, used by electron-builder), build/icon.ico (all Windows sizes)
# and electron/icon.png (window + tray icon).
import math, os
from PIL import Image, ImageDraw, ImageFilter

S = 1024
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
img = Image.new('RGBA', (S, S), (0, 0, 0, 0))

def radial(size, inner, outer, center=(0.5, 0.42)):
    g = Image.new('RGBA', (size, size))
    px = g.load()
    cx, cy = center[0] * size, center[1] * size
    maxd = size * 0.75
    for y in range(size):
        for x in range(size):
            t = min(1, math.hypot(x - cx, y - cy) / maxd)
            px[x, y] = tuple(int(inner[i] + (outer[i] - inner[i]) * t) for i in range(3)) + (255,)
    return g

# Dark stone rounded square
mask = Image.new('L', (S, S), 0)
ImageDraw.Draw(mask).rounded_rectangle([24, 24, S - 24, S - 24], radius=200, fill=255)
bg = radial(S // 4, (52, 40, 28), (12, 9, 7)).resize((S, S), Image.BICUBIC)
img.paste(bg, (0, 0), mask)
d = ImageDraw.Draw(img)
d.rounded_rectangle([24, 24, S - 24, S - 24], radius=200, outline=(120, 92, 48, 255), width=10)

# Gold ring with a soft glow
cx, cy, R = S / 2, S / 2, 360
glow = Image.new('RGBA', (S, S), (0, 0, 0, 0))
ImageDraw.Draw(glow).ellipse([cx - R, cy - R, cx + R, cy + R], outline=(230, 180, 80, 150), width=60)
img.alpha_composite(glow.filter(ImageFilter.GaussianBlur(28)))
for w, col in [(46, (110, 78, 30)), (34, (214, 168, 84)), (12, (250, 220, 150))]:
    d.ellipse([cx - R, cy - R, cx + R, cy + R], outline=col + (255,), width=w)
# Four small notches on the ring, like a compass
for a in range(0, 360, 90):
    r = math.radians(a)
    x, y = cx + math.cos(r) * R, cy + math.sin(r) * R
    pts = [(x + math.cos(r) * 46, y + math.sin(r) * 46), (x + math.cos(r + 1.57) * 26, y + math.sin(r + 1.57) * 26),
           (x - math.cos(r) * 46, y - math.sin(r) * 46), (x + math.cos(r - 1.57) * 26, y + math.sin(r - 1.57) * 26)]
    d.polygon(pts, fill=(250, 220, 150, 255), outline=(110, 78, 30, 255))

# Faceted gem: a tall octagon split into light and dark facets
top, bot, wide, shoulder = cy - 250, cy + 250, 190, cy - 90
outline = [(cx, top), (cx + wide, shoulder), (cx + wide, cy + 60), (cx, bot), (cx - wide, cy + 60), (cx - wide, shoulder)]
gem_glow = Image.new('RGBA', (S, S), (0, 0, 0, 0))
ImageDraw.Draw(gem_glow).polygon(outline, fill=(63, 194, 184, 170))
img.alpha_composite(gem_glow.filter(ImageFilter.GaussianBlur(40)))
c = (cx, cy - 20)
facets = [
    ([(cx, top), (cx + wide, shoulder), c], (150, 240, 228)),
    ([(cx, top), (cx - wide, shoulder), c], (96, 214, 204)),
    ([(cx + wide, shoulder), (cx + wide, cy + 60), c], (52, 160, 156)),
    ([(cx - wide, shoulder), (cx - wide, cy + 60), c], (40, 132, 130)),
    ([(cx + wide, cy + 60), (cx, bot), c], (24, 96, 98)),
    ([(cx - wide, cy + 60), (cx, bot), c], (30, 112, 112)),
]
for pts, col in facets:
    d.polygon(pts, fill=col + (255,))
for pts, _ in facets:
    d.line(pts + [pts[0]], fill=(225, 255, 250, 120), width=4)
d.line(outline + [outline[0]], fill=(250, 220, 150, 255), width=14)
# Highlight glint
gl = Image.new('RGBA', (S, S), (0, 0, 0, 0))
gd = ImageDraw.Draw(gl)
gx, gy = cx - 70, top + 120
gd.polygon([(gx, gy - 70), (gx + 14, gy - 14), (gx + 70, gy), (gx + 14, gy + 14), (gx, gy + 70), (gx - 14, gy + 14), (gx - 70, gy), (gx - 14, gy - 14)], fill=(255, 255, 255, 235))
img.alpha_composite(gl.filter(ImageFilter.GaussianBlur(2)))

os.makedirs(os.path.join(ROOT, 'build'), exist_ok=True)
big = img.resize((256, 256), Image.LANCZOS)
big.save(os.path.join(ROOT, 'build', 'icon.png'))
big.save(os.path.join(ROOT, 'electron', 'icon.png'))
img.resize((512, 512), Image.LANCZOS).save(os.path.join(ROOT, 'build', 'icon-512.png'))
img.save(os.path.join(ROOT, 'build', 'icon.ico'), sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
print('icon written')
