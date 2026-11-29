"""把 ChatGPT 單張白底的走路圖去背，大小對齊同一隻寵物原本的走路圖。

用法：python tools/cut_single.py <原圖> <物種> <參考動作> <輸出名稱>
例：python tools/cut_single.py assets/art/walk/cat-wf3.png cat walk1-open wf3
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
S = ROOT / "assets" / "sprites"


def main(src, sp, ref, out):
    m = json.loads((S / "manifest.json").read_text(encoding="utf-8"))
    rgb = np.array(Image.open(src).convert("RGB")).astype(int)
    white = rgb.min(axis=2) > 238
    lab, _ = ndimage.label(white)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    a = ndimage.binary_erosion(~np.isin(lab, list(border)), iterations=1)
    ys, xs = np.nonzero(a)
    o = np.dstack([rgb, a.astype(np.uint8) * 255]).astype(np.uint8)
    o = o[max(0, ys.min() - 4):ys.max() + 5, max(0, xs.min() - 4):xs.max() + 5]
    im = Image.fromarray(o)
    k = m[f"{sp}/{ref}"]["h"] / im.height
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    im.save(S / sp / f"{out}.png")
    im.transpose(Image.FLIP_LEFT_RIGHT).save(S / sp / f"{out}-m.png")
    m[f"{sp}/{out}"] = {"w": im.width, "h": im.height, "anchor": [round(im.width / 2), im.height], "a": f"{sp}/{out}.png", "m": f"{sp}/{out}-m.png"}
    (S / "manifest.json").write_text(json.dumps(m, ensure_ascii=False, indent=1), encoding="utf-8")
    print(sp, out, im.size)


if __name__ == "__main__":
    main(*sys.argv[1:5])
