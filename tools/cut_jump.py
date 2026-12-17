"""把 ChatGPT 畫的「蹲低準備跳＋跳在空中」一張圖切成兩個動作，大小對齊同一隻寵物原本的走路圖。

用法：python tools/cut_jump.py <物種> [<物種> ...]
原圖放在 assets/art/jump/<物種>.png（白底，左邊蹲低、右邊在空中）
輸出 assets/sprites/<物種>/jump-crouch.png、jump-air.png（＋-m 鏡像），寫進 manifest.json
大小：兩個動作用同一個縮放比例；比例讓「蹲低」的身體面積跟原本走路圖差不多。
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
S = ROOT / "assets" / "sprites"
A = ROOT / "assets" / "art" / "jump"


def mask_of(rgb):
    white = rgb.min(axis=2) > 236
    lab, _ = ndimage.label(white)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    a = ~np.isin(lab, list(border))
    a = ndimage.binary_opening(a, iterations=1)
    return a


def cut(sp, m, src=A, names=("jump-crouch", "jump-air")):
    rgb = np.array(Image.open(src / f"{sp}.png").convert("RGB")).astype(int)
    a = mask_of(rgb)
    lab, n = ndimage.label(a)
    sizes = ndimage.sum(a, lab, range(1, n + 1))
    big = [i + 1 for i, s in enumerate(sizes) if s > sizes.max() * 0.02]
    # 依 x 分成左右兩群：找中間最大的空白欄
    cols = np.isin(lab, big).any(axis=0)
    xs = np.nonzero(cols)[0]
    gaps = [(xs[i + 1] - xs[i], xs[i]) for i in range(len(xs) - 1)]
    g, gx = max(gaps)
    split = gx + g // 2
    out = {}
    for name, sl in ((names[0], slice(0, split)), (names[1], slice(split, rgb.shape[1]))):
        sub = np.isin(lab, big) & False
        sub[:, sl] = np.isin(lab[:, sl], big)
        # 把小碎片（鬍鬚、金幣）也收進來：離主體近的都算
        near = ndimage.binary_dilation(sub, iterations=12)
        keep = (a & near)
        keep[:, :sl.start or 0] = False
        if sl.stop and sl.stop < rgb.shape[1]:
            keep[:, sl.stop:] = False
        keep = ndimage.binary_erosion(keep, iterations=1) | sub
        ys, xs2 = np.nonzero(keep)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs2.min(), xs2.max() + 1
        o = np.dstack([rgb, keep.astype(np.uint8) * 255]).astype(np.uint8)[y0:y1, x0:x1]
        out[name] = (Image.fromarray(o), int(sub.sum()))
    ref = Image.open(S / sp / "walk1-open.png").convert("RGBA")
    ref_area = int((np.array(ref)[:, :, 3] > 128).sum())
    k = (ref_area / out[names[0]][1]) ** .5
    for name, (im, _) in out.items():
        im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
        im.save(S / sp / f"{name}.png")
        im.transpose(Image.FLIP_LEFT_RIGHT).save(S / sp / f"{name}-m.png")
        m[f"{sp}/{name}"] = {"w": im.width, "h": im.height, "anchor": [round(im.width / 2), im.height], "a": f"{sp}/{name}.png", "m": f"{sp}/{name}-m.png"}
        print(sp, name, im.size)


if __name__ == "__main__":
    m = json.loads((S / "manifest.json").read_text(encoding="utf-8"))
    for sp in sys.argv[1:]:
        cut(sp, m)
    (S / "manifest.json").write_text(json.dumps(m, ensure_ascii=False, indent=1), encoding="utf-8")
