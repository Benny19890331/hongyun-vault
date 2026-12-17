"""讓寵物走路時大小一致（不會忽大忽小）。

走路的幾張圖是從不同的動作表切出來的，切的時候各自用身高對齊，
但姿勢不同、身高不一定準，所以有的會大一點、有的小一點。
這個工具用「寵物實際佔的面積」來量，算出每張走路圖要放大縮小多少（k），寫進 manifest.json，
App 畫的時候會乘上 k。基準是朝前站姿（stand-open）。

用法：python tools/normalize_walk.py   （切完新的圖、做完 atlas 之後再跑一次）
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
S = ROOT / "assets" / "sprites"
NOT_PETS = {"furniture", "items", "kitchen", "balcony", "event"}
BACK = .97   # 背影比正面稍微小一點點，看起來比較自然


def size(e):
    a = np.array(Image.open(S / e["a"]).convert("RGBA"))[..., 3] > 40
    return float(a.sum()) ** .5


def main():
    mf = S / "manifest.json"
    m = json.loads(mf.read_text(encoding="utf-8"))
    for sp in sorted({k.split("/")[0] for k in m if "/" in k} - NOT_PETS):
        ab = sp == "abyssinian"
        front = ["walk1-open", "walk2-open", "wf3c" if ab else "wf3"]
        back = ["wb1" if ab else "walk1-back", "wb2b" if ab else "walk2-back", "wb3b" if ab else "wb3"]
        base = m.get(f"{sp}/stand-open")
        if not base:
            continue
        T = size(base)
        out = []
        sit = m.get(f"{sp}/sit-open")
        TS = size(sit) if sit else T
        # 同樣是「坐著」的動作，從不同動作表切出來的也對齊坐姿（張眼坐姿為準）
        sits = ["sit-front", "pet-back", "eat-back", "yawn", "groom", "tilt", "wake", "meow"]
        for names, target in ((front, T), (back, T * BACK), (sits, TS)):
            for n in names:
                e = m.get(f"{sp}/{n}")
                if not e:
                    continue
                k = round(target / size(e), 4)
                e["k"] = k
                out.append(f"{n}={k:.2f}")
        # 跳躍、吃飯各兩張（tools/cut_jump.py、cut_eat.py 已用走路圖的面積對齊）跟走路用同一個校正
        w1 = m.get(f"{sp}/walk1-open")
        for n in ("jump-crouch", "jump-air", "eat-down", "eat-chew"):
            e = m.get(f"{sp}/{n}")
            if e and w1:
                e["k"] = w1.get("k", 1)
        print(sp, " ".join(out))
    mf.write_text(json.dumps(m, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
