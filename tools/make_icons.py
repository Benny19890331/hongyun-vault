# 用阿比的坐姿圖做 App 圖示（奶油色底、圓角由 iOS 自己裁）
from PIL import Image, ImageDraw
import sys
src = Image.open('assets/sprites/abyssinian/sit-open.png').convert('RGBA')
for size in (180, 192, 512):
    bg = Image.new('RGBA', (size, size), (251, 243, 228, 255))
    d = ImageDraw.Draw(bg)
    r = int(size * .40)
    cx, cy = size // 2, int(size * .58)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(246, 214, 150, 255))
    h = int(size * .78); w = int(src.width * h / src.height)
    pet = src.resize((w, h), Image.LANCZOS)
    bg.alpha_composite(pet, ((size - w) // 2, int(size * .88) - h))
    bg.convert('RGB').save(f'assets/icon-{size}.png', optimize=True)
print('ok')
