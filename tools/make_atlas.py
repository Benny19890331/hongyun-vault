"""把每種寵物的所有動作拼成一張大圖（atlas）。

寵物換動作時，App 只移動大圖上要顯示的範圍，不用換圖片；
iPhone 換圖片時要重新解碼，會空白一下（走路時看起來就是一直閃）。

用法：python tools/make_atlas.py            （全部寵物）
      python tools/make_atlas.py corgi lop   （只做這幾種）
會在 assets/sprites/<寵物>/atlas.png 產生大圖，並在 manifest.json 寫進每個動作在大圖上的位置（r: x, y, w, h）。
"""
import json
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
S = ROOT / "assets" / "sprites"
MAXW = 2048
PAD = 2
NOT_PETS = {"furniture", "items", "kitchen", "balcony", "event"}


def build(sp, man):
    keys = sorted(k for k in man if k.startswith(sp + "/") and not k.endswith("/_atlas"))
    frames = []
    for k in keys:
        e = man[k]
        p = S / e["a"]
        if p.exists():
            frames.append((k, Image.open(p).convert("RGBA")))
    if not frames:
        return
    # 依高度排，一排一排放（shelf packing）
    frames.sort(key=lambda f: -f[1].height)
    x = y = rowh = 0
    pos = {}
    for k, im in frames:
        if x + im.width + PAD > MAXW:
            x = 0
            y += rowh + PAD
            rowh = 0
        pos[k] = (x, y)
        x += im.width + PAD
        rowh = max(rowh, im.height)
    W = MAXW
    H = y + rowh
    atlas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    for k, im in frames:
        atlas.paste(im, pos[k])
    out = S / sp / "atlas.png"
    atlas.save(out, optimize=True)
    for k, im in frames:
        man[k]["r"] = [pos[k][0], pos[k][1], im.width, im.height]
    man[sp + "/_atlas"] = {"a": f"{sp}/atlas.png", "w": W, "h": H}
    print(f"{sp}: {len(frames)} 個動作，{W}x{H}，{out.stat().st_size // 1024} KB")


def main():
    mf = S / "manifest.json"
    man = json.loads(mf.read_text(encoding="utf-8"))
    species = sys.argv[1:] or sorted({k.split("/")[0] for k in man if "/" in k} - NOT_PETS)
    for sp in species:
        build(sp, man)
    mf.write_text(json.dumps(man, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
