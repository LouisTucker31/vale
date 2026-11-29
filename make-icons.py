# Generates PWA / Apple touch icons into public/. Run: python3 make-icons.py
from PIL import Image, ImageDraw, ImageFilter
import sys, os
out = sys.argv[1] if len(sys.argv) > 1 else '.'

def icon(size, pad=0.0):
    S = 1024
    img = Image.new('RGB', (S, S))
    d = ImageDraw.Draw(img)
    top, bot = (58, 66, 92), (124, 104, 120)
    for y in range(S):
        t = y / S
        d.line([(0, y), (S, y)], fill=tuple(int(top[i] + (bot[i]-top[i])*t) for i in range(3)))
    k = 1 - pad
    cx, cy = S/2, S/2
    def P(x, y): return (cx + (x-cx)*k, cy + (y-cy)*k)
    def R(r): return r*k
    # sun glow
    glow = Image.new('RGBA', (S, S), (0,0,0,0))
    gd = ImageDraw.Draw(glow)
    sx, sy = P(640, 380)
    gd.ellipse([sx-R(260), sy-R(260), sx+R(260), sy+R(260)], fill=(255, 190, 90, 150))
    glow = glow.filter(ImageFilter.GaussianBlur(R(90)))
    img.paste(glow, (0,0), glow)
    d = ImageDraw.Draw(img)
    d.ellipse([sx-R(150), sy-R(150), sx+R(150), sy+R(150)], fill=(255, 226, 140))
    # cloud
    cloud = Image.new('RGBA', (S, S), (0,0,0,0))
    cd = ImageDraw.Draw(cloud)
    for (x, y, r) in [(330, 600, 150), (480, 520, 200), (640, 590, 160), (760, 650, 120), (250, 680, 110)]:
        X, Y = P(x, y); rr = R(r)
        cd.ellipse([X-rr, Y-rr, X+rr, Y+rr], fill=(236, 240, 248, 255))
    x0, y0 = P(250, 620); x1, y1 = P(840, 770)
    cd.rounded_rectangle([x0, y0, x1, y1], radius=R(75), fill=(236, 240, 248, 255))
    shade = Image.new('RGBA', (S, S), (0,0,0,0))
    sd = ImageDraw.Draw(shade)
    for y in range(S):
        a = max(0, min(110, int((y - P(0, 560)[1]) * 0.6)))
        sd.line([(0, y), (S, y)], fill=(120, 130, 160, a))
    cloud_sh = Image.composite(shade, Image.new('RGBA', (S,S), (0,0,0,0)), cloud.split()[3])
    cloud = Image.alpha_composite(cloud, cloud_sh)
    img.paste(cloud, (0,0), cloud.split()[3])
    return img.resize((size, size), Image.LANCZOS)

os.makedirs(out, exist_ok=True)
icon(180).save(f'{out}/apple-touch-icon.png')
icon(192).save(f'{out}/icon-192.png')
icon(512).save(f'{out}/icon-512.png')
icon(512, pad=0.22).save(f'{out}/icon-maskable-512.png')
print('icons written')
