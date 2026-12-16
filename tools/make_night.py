"""產生房間的夜晚圖層：窗戶玻璃換成夜空、地上的陽光光斑拿掉；另外產生熄燈時的月光光斑。
用法：python tools/make_night.py      （輸出 assets/room/<房間>-night.png、<房間>-moon.png）
"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
import colorsys, random, os

R = os.path.join(os.path.dirname(__file__), '..', 'assets', 'room') + '/'
# 每個房間：窗戶玻璃的大概四邊形（圖的像素，順時針）、地板四個角（後、右、前、左）
ROOMS = {
    'room': {'wins': [[(200, 258), (299, 228), (324, 468), (140, 496)]],
             'floor': [(620, 612), (1209, 917), None, (31, 917)], 'patches': [(200, 700, 540, 900)]},
    'kitchen': {'wins': [[(200, 263), (301, 245), (326, 459), (138, 491)]],
                'floor': [(620, 612), (1209, 917), None, (31, 917)], 'patches': [(200, 690, 560, 900)], 'hue': 43},
    'balcony': {'wins': [[(86, 318), (523, 122), (528, 483), (86, 663)], [(678, 162), (1158, 338), (1153, 468), (678, 273)]],
                'floor': [(620, 600), (1209, 917), None, (31, 917)], 'patches': [(60, 560, 700, 900)]},
    'big': {'wins': [[(168, 342), (342, 287), (350, 462), (162, 510)], [(555, 172), (650, 150), (668, 318), (520, 362)]],
            'floor': [(834, 402), (1446, 694), None, (27, 748)], 'patches': [(220, 620, 520, 770), (520, 470, 860, 620)]},
}


def poly_mask(size, pts):
    m = Image.new('L', size, 0)
    ImageDraw.Draw(m).polygon(pts, fill=255)
    return np.asarray(m) > 0


def blur(a, r):
    from scipy.ndimage import gaussian_filter
    return gaussian_filter(a.astype(np.float32), r)


def components(mask, min_px):
    """去掉太小的一塊一塊（例如窗簾上的白格子）"""
    from scipy.ndimage import label
    lb, n = label(mask)
    if not n:
        return mask & False
    cnt = np.bincount(lb.ravel())
    ok = cnt >= min_px; ok[0] = False
    return ok[lb]


def _components_slow(mask, min_px):
    from collections import deque
    h, w = mask.shape
    seen = np.zeros_like(mask)
    out = np.zeros_like(mask)
    ys, xs = np.nonzero(mask)
    for y0, x0 in zip(ys, xs):
        if seen[y0, x0]:
            continue
        q = deque([(y0, x0)]); seen[y0, x0] = True; pts = []
        while q:
            y, x = q.popleft(); pts.append((y, x))
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                ny, nx = y + dy, x + dx
                if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not seen[ny, nx]:
                    seen[ny, nx] = True; q.append((ny, nx))
        if len(pts) >= min_px:
            for y, x in pts:
                out[y, x] = True
    return out


def make(name, cfg):
    src = Image.open(R + name + '.png').convert('RGBA')
    W, H = src.size
    rgb = np.asarray(src.convert('RGB')).astype(np.float32) / 255
    alpha_src = np.asarray(src)[..., 3] > 0
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    mx, mn = rgb.max(-1), rgb.min(-1)
    sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    # 色相（度）
    d = np.maximum(mx - mn, 1e-6)
    hue = np.where(mx == r, (g - b) / d % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    lum = .299 * r + .587 * g + .114 * b

    out = np.zeros((H, W, 4), np.float32)
    random.seed(7)
    # ── 窗戶：玻璃換成夜空
    for wi, quad in enumerate(cfg['wins']):
        inq = poly_mask((W, H), quad)
        glass = inq & (((hue >= cfg.get('hue', 40)) & (hue <= 245)) | ((sat < .13) & (mx > .86)))
        # 補小洞、去掉小碎塊
        gl = Image.fromarray((glass * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(5))
        glass = (np.asarray(gl) > 0) & inq
        glass = components(glass, 400)
        from scipy.ndimage import binary_fill_holes
        glass = binary_fill_holes(glass) & inq
        if not glass.any():
            continue
        ys, xs = np.nonzero(glass)
        y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
        t = np.clip((np.arange(H)[:, None] - y0) / max(1, y1 - y0), 0, 1)
        top, bot = np.array([.07, .09, .24]), np.array([.17, .21, .43])
        sky = top * (1 - t[..., None]) + bot * t[..., None]
        sky = np.broadcast_to(sky, (H, W, 3))
        k = (.55 + .75 * lum)[..., None]          # 外面的樹變成暗暗的剪影
        night = np.clip(sky * k, 0, 1)
        a = np.asarray(Image.fromarray((glass * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1))).astype(np.float32) / 255
        sel = a > 0
        out[sel, :3] = night[sel]
        out[sel, 3] = np.maximum(out[sel, 3], a[sel])
        # 星星
        n = int((x1 - x0) * (y1 - y0) / 2600)
        for _ in range(n):
            x, y = random.randint(x0, x1), random.randint(y0, int(y0 + (y1 - y0) * .75))
            if glass[y, x] and lum[y, x] > .55:
                s = random.choice([1, 1, 2])
                for dy in range(-s, s + 1):
                    for dx in range(-s, s + 1):
                        if abs(dx) + abs(dy) <= s and 0 <= y + dy < H and 0 <= x + dx < W and glass[y + dy, x + dx]:
                            c = 1 if dx == 0 and dy == 0 else .7
                            out[y + dy, x + dx, :3] = np.maximum(out[y + dy, x + dx, :3], [c, c * .97, c * .85])
        # 第一扇窗放月亮
        if wi == 0:
            cx, cy, rr = int(x0 + (x1 - x0) * .7), int(y0 + (y1 - y0) * .22), max(7, int((x1 - x0) * .07))
            for y in range(cy - rr - 6, cy + rr + 7):
                for x in range(cx - rr - 6, cx + rr + 7):
                    if not (0 <= y < H and 0 <= x < W) or not glass[y, x]:
                        continue
                    dd = ((x - cx) ** 2 + (y - cy) ** 2) ** .5
                    d2 = ((x - cx - rr * .45) ** 2 + (y - cy + rr * .3) ** 2) ** .5
                    if dd <= rr and d2 > rr * .85:            # 月牙
                        out[y, x, :3] = [1, .95, .76]
                    elif dd <= rr + 6:                          # 月暈
                        gk = max(0, 1 - (dd - rr) / 6) * .35
                        out[y, x, :3] = out[y, x, :3] * (1 - gk) + np.array([1, .95, .76]) * gk

    # ── 地上的陽光光斑：拿掉（晚上），另外做一張月光
    b_, r_, _, l_ = cfg['floor']
    f_ = (r_[0] + l_[0] - b_[0], r_[1] + l_[1] - b_[1])
    fl = poly_mask((W, H), [b_, r_, f_, l_]) & alpha_src
    box = np.zeros((H, W), bool)
    for (x0, y0, x1, y1) in cfg['patches']:
        box[y0:y1, x0:x1] = True
    box &= fl
    base = blur(lum * (fl & ~box) + lum * box * 0, 1)  # 只是佔位
    floor_med = np.median(lum[box]) if box.any() else 1
    patch = box & (hue > 31) & (mx > .93) & (lum > floor_med + .03)
    pm = Image.fromarray((patch * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(7))
    patch = components(np.asarray(pm) > 0, 300) & fl
    pa = np.asarray(Image.fromarray((patch * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(5))).astype(np.float32) / 255 * fl
    keep = ((~patch) & fl).astype(np.float32)
    num = np.stack([blur(rgb[..., i] * keep, 30) for i in range(3)], -1)
    den = blur(keep, 30)[..., None]
    fill = num / np.maximum(den, 1e-4)
    detail = rgb - np.stack([blur(rgb[..., i], 4) for i in range(3)], -1)
    fixed = np.clip(fill + detail, 0, 1)
    sel = (pa > .01) & (out[..., 3] < .01)
    out[sel, :3] = fixed[sel]
    out[sel, 3] = pa[sel]
    Image.fromarray((out * 255).astype(np.uint8), 'RGBA').save(R + name + '-night.png', optimize=True)

    moon = np.zeros((H, W, 4), np.float32)
    moon[..., :3] = [.72, .8, 1]
    moon[..., 3] = pa * .5
    Image.fromarray((moon * 255).astype(np.uint8), 'RGBA').save(R + name + '-moon.png', optimize=True)
    print(name, 'glass px', int((out[..., 3] > .5).sum()), 'patch px', int(patch.sum()))


if __name__ == '__main__':
    import sys
    for n in (sys.argv[1:] or ROOMS):
        make(n, ROOMS[n])
