"""把 assets/art 的素材表切成一件一件的透明 PNG。

做的事：
1. 去掉 AI 圖透明背景裡的彩色雜點（低透明度像素、太小的碎塊）
2. 依照素材表的排列（幾排幾列）把每件東西切出來、裁掉多餘的邊
3. 同一組的圖統一比例（家具正面/背面一樣大、小橘朝前/背對一樣大）
4. 有方向的東西做左右鏡像，湊成四個方向
5. 空房間去掉白色背景
輸出到 assets/sprites/，並寫一份 manifest.json 記錄每件的大小和落地點。

用法：python tools/cut_sprites.py
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / "assets" / "art"
OUT = ROOT / "assets" / "sprites"

ALPHA_CUT = 24        # 低於這個透明度的像素當成雜點
MIN_PART = 0.0006     # 小於整張圖面積這個比例的碎塊丟掉
PAD = 6

# 每張素材表：檔名、幾排、幾列、每格的名字、這組要放大縮小多少
# 方向：dir=True 代表要做鏡像（四方向）
SHEETS = [
    ("02-furniture-front.png", 3, 3, [
        ("sofa", True), ("bookshelf", True), ("cattree", True),
        ("floorlamp", False), ("sidetable", False), ("monstera", False),
        ("rug", False), ("catbed", False), ("armchair", True),
    ], "front"),
    ("03-furniture-back.png", 2, 2, [
        ("sofa", True), ("bookshelf", True), ("cattree", True), ("armchair", True),
    ], "back"),
    ("04-small-items.png", 4, 3, [
        ("bowl", False), ("yarn", True), ("clock", False),
        ("bunting", False), ("wallshelf", False), ("frame", False),
        ("flowers", False), ("succulent", False), ("pillow", False),
        ("blanket", False), ("piggy", True), ("candle", False),
    ], None),
    ("05-cat-front.png", 2, 3, [
        ("stand", True), ("walk1", True), ("walk2", True),
        ("sit", True), ("lie", True), ("sleep", True),
    ], "front"),
    ("06-cat-back.png", 2, 3, [
        ("stand", True), ("walk1", True), ("walk2", True),
        ("pet", True), ("eat", True), ("hug", True),
    ], "back"),
    ("07-abyssinian-front.png", 2, 3, [
        ("stand", True), ("walk1", True), ("walk2", True),
        ("sit", True), ("lie", True), ("sleep", True),
    ], "front"),
    ("08-abyssinian-back.png", 2, 3, [
        ("stand", True), ("walk1", True), ("walk2", True),
        ("pet", True), ("eat", True), ("hug", True),
    ], "back"),
]

FRONT_POSES = [("stand", True), ("walk1", True), ("walk2", True), ("sit", True), ("lie", True), ("sleep", True)]
BACK_POSES = [("stand", True), ("walk1", True), ("walk2", True), ("pet", True), ("eat", True), ("hug", True)]
# 其他寵物：(物種資料夾, 朝前檔, 背對檔, 坐姿高度要是小橘的幾倍)
PETS = [
    ("shiba", "09-shiba-front.png", "10-shiba-back.png", 1.0),
    ("hamster", "11-hamster-front.png", "12-hamster-back.png", 0.6),
    ("cockatiel", "13-cockatiel-front.png", "14-cockatiel-back.png", 0.75),
    ("munchkin-cream", "17-munchkin-cream-front.png", "18-munchkin-cream-back.png", 0.85),
    ("munchkin-graywhite", "19-munchkin-graywhite-front.png", "20-munchkin-graywhite-back.png", 0.85),
    ("munchkin-calico", "21-munchkin-calico-front.png", "22-munchkin-calico-back.png", 0.85),
    ("bordercollie", "23-bordercollie-front.png", "24-bordercollie-back.png", 1.15),
    ("djungarian", "25-djungarian-front.png", "26-djungarian-back.png", 0.5),
    ("budgie", "27-budgie-front.png", "28-budgie-back.png", 0.62),
]
for sp, ff, bf, _ in PETS:
    SHEETS.append((ff, 2, 3, FRONT_POSES, "front"))
    SHEETS.append((bf, 2, 3, BACK_POSES, "back"))

# 額外的動作表：(檔名, 物種資料夾, 6 個動作名稱)；大小對齊同物種的朝前坐姿
EXTRA = [
    ("29-abyssinian-open.png", "abyssinian", ["stand-open", "walk1-open", "walk2-open", "sit-open", "lie-open", "meow"]),
    ("30-abyssinian-daily.png", "abyssinian", ["stretch", "yawn", "groom", "play", "tilt", "wake"]),
    ("51-abyssinian-walk.png", "abyssinian", ["wf1", "wf2", "wf3", "wb1", "wb2", "wb3"]),
    ("31-cat-open.png", "cat", ["stand-open", "walk1-open", "walk2-open", "sit-open", "lie-open", "meow"]),
    ("32-cat-daily.png", "cat", ["stretch", "yawn", "groom", "play", "tilt", "wake"]),
    ("33-munchkin-cream-open.png", "munchkin-cream", ["stand-open", "walk1-open", "walk2-open", "sit-open", "lie-open", "meow"]),
    ("34-munchkin-cream-daily.png", "munchkin-cream", ["stretch", "yawn", "groom", "play", "tilt", "wake"]),
    ("35-munchkin-graywhite-open.png", "munchkin-graywhite", ["stand-open", "walk1-open", "walk2-open", "sit-open", "lie-open", "meow"]),
    ("36-munchkin-graywhite-daily.png", "munchkin-graywhite", ["stretch", "yawn", "groom", "play", "tilt", "wake"]),
    ("37-munchkin-calico-open.png", "munchkin-calico", ["stand-open", "walk1-open", "walk2-open", "sit-open", "lie-open", "meow"]),
    ("38-munchkin-calico-daily.png", "munchkin-calico", ["stretch", "yawn", "groom", "play", "tilt", "wake"]),
    ("39-shiba-open.png", "shiba", ["stand-open", "walk1-open", "walk2-open", "sit-open", "lie-open", "meow"]),
    ("40-shiba-daily.png", "shiba", ["stretch", "yawn", "groom", "play", "tilt", "wake"]),
    ("41-bordercollie-open.png", "bordercollie", ["stand-open", "walk1-open", "walk2-open", "sit-open", "lie-open", "meow"]),
    ("42-bordercollie-daily.png", "bordercollie", ["stretch", "yawn", "groom", "play", "tilt", "wake"]),
    ("43-hamster-open.png", "hamster", ["stand-open", "walk1-open", "walk2-open", "sit-open", "lie-open", "meow"]),
    ("44-hamster-daily.png", "hamster", ["stretch", "yawn", "groom", "play", "tilt", "wake"]),
    ("45-djungarian-open.png", "djungarian", ["stand-open", "walk1-open", "walk2-open", "sit-open", "lie-open", "meow"]),
    ("46-djungarian-daily.png", "djungarian", ["stretch", "yawn", "groom", "play", "tilt", "wake"]),
    ("47-cockatiel-open.png", "cockatiel", ["stand-open", "walk1-open", "walk2-open", "sit-open", "lie-open", "meow"]),
    ("48-cockatiel-daily.png", "cockatiel", ["stretch", "yawn", "groom", "play", "tilt", "wake"]),
    ("49-budgie-open.png", "budgie", ["stand-open", "walk1-open", "walk2-open", "sit-open", "lie-open", "meow"]),
    ("50-budgie-daily.png", "budgie", ["stretch", "yawn", "groom", "play", "tilt", "wake"]),
]

GROUP = {  # 哪張圖屬於哪個資料夾
    "02-furniture-front.png": "furniture", "03-furniture-back.png": "furniture",
    "04-small-items.png": "items",
    "05-cat-front.png": "cat", "06-cat-back.png": "cat",
    "07-abyssinian-front.png": "abyssinian", "08-abyssinian-back.png": "abyssinian",
}
for sp, ff, bf, _ in PETS:
    GROUP[ff] = sp
    GROUP[bf] = sp
for ef, sp, names in EXTRA:
    SHEETS.append((ef, 2, 3, [(n, True) for n in names], None))
    GROUP[ef] = sp


def clean_alpha(rgba):
    a = rgba[..., 3].astype(np.int32)
    a[a < ALPHA_CUT] = 0
    rgba = rgba.copy()
    rgba[..., 3] = a
    return rgba


def cut_sheet(path, rows, cols):
    rgba = clean_alpha(np.array(Image.open(path).convert("RGBA")))
    h, w = rgba.shape[:2]
    solid = rgba[..., 3] > 0
    # 稍微膨脹，讓同一件東西分開的小零件（燈泡、葉子、毛球）連在一起
    joined = ndimage.binary_dilation(solid, iterations=6)
    lab, n = ndimage.label(joined)
    sizes = ndimage.sum(solid, lab, range(1, n + 1))
    cells = [[] for _ in range(rows * cols)]
    for i, sz in enumerate(sizes, start=1):
        if sz < MIN_PART * h * w:
            continue
        ys, xs = np.nonzero(lab == i)
        cy, cx = ys.mean(), xs.mean()
        r = min(rows - 1, int(cy / h * rows))
        c = min(cols - 1, int(cx / w * cols))
        cells[r * cols + c].append(i)
    pieces = []
    for ids in cells:
        keep = np.isin(lab, ids) & solid
        if not keep.any():
            pieces.append(None)
            continue
        img = rgba.copy()
        img[..., 3] = np.where(keep, img[..., 3], 0)
        ys, xs = np.nonzero(keep)
        y0, y1 = max(0, ys.min() - PAD), min(h, ys.max() + PAD + 1)
        x0, x1 = max(0, xs.min() - PAD), min(w, xs.max() + PAD + 1)
        pieces.append(Image.fromarray(img[y0:y1, x0:x1].astype(np.uint8)))
    return pieces


def remove_white_bg(path):
    """空房間：從四周往內把接近白色的背景挖掉，邊緣做柔化。"""
    rgb = np.array(Image.open(path).convert("RGB")).astype(np.int32)
    whiteness = rgb.min(axis=2)
    near_white = whiteness > 236
    lab, _ = ndimage.label(near_white)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bg = np.isin(lab, list(border))
    # 邊緣柔化：背景往外 2px 的區域依白的程度給半透明
    edge = ndimage.binary_dilation(bg, iterations=2) & ~bg
    alpha = np.full(whiteness.shape, 255, np.int32)
    alpha[bg] = 0
    soft = np.clip((255 - whiteness) * 255 // 40, 0, 255)
    alpha[edge] = np.minimum(alpha[edge], soft[edge])
    out = np.dstack([rgb, alpha]).astype(np.uint8)
    ys, xs = np.nonzero(alpha > 0)
    out = out[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    return Image.fromarray(out)


def main():
    OUT.mkdir(exist_ok=True)
    cut = {}
    for fname, rows, cols, names, view in SHEETS:
        if not (ART / fname).exists():
            print("  略過（還沒有這張）", fname)
            continue
        pieces = cut_sheet(ART / fname, rows, cols)
        for (name, directional), im in zip(names, pieces):
            if im is None:
                print("  !! 沒切到", fname, name)
                continue
            cut[(fname, name)] = (im, directional, view)

    # 統一比例：背面那張的沙發寬度對齊正面；小橘背對的坐姿高度對齊朝前坐姿
    def size(f, n, axis):
        return cut[(f, n)][0].size[axis]
    scale = {
        "02-furniture-front.png": 1.0,
        "03-furniture-back.png": size("02-furniture-front.png", "sofa", 0) / size("03-furniture-back.png", "sofa", 0),
        "04-small-items.png": 1.0,
        "05-cat-front.png": 1.0,
        "06-cat-back.png": size("05-cat-front.png", "sit", 1) / size("06-cat-back.png", "pet", 1),
        "07-abyssinian-front.png": size("05-cat-front.png", "sit", 1) / size("07-abyssinian-front.png", "sit", 1),
        "08-abyssinian-back.png": size("05-cat-front.png", "sit", 1) / size("08-abyssinian-back.png", "pet", 1),
    }
    # 最後輸出解析度：家具以沙發寬 480px、小橘坐姿高 300px 為準（約 2 倍螢幕大小，夠清楚）
    out_scale = {
        "furniture": 480 / size("02-furniture-front.png", "sofa", 0),
        "items": 480 / size("02-furniture-front.png", "sofa", 0) * 1.0,
        "cat": 300 / size("05-cat-front.png", "sit", 1),
        "abyssinian": 300 / size("05-cat-front.png", "sit", 1),
    }
    for sp, ff, bf, rel in PETS:
        if (ff, "sit") not in cut or (bf, "pet") not in cut:
            continue
        scale[ff] = 1.0
        scale[bf] = size(ff, "sit", 1) / size(bf, "pet", 1)
        out_scale[sp] = 300 * rel / size(ff, "sit", 1)
    SPECIES_FRONT = {"abyssinian": "07-abyssinian-front.png", "cat": "05-cat-front.png"}
    SPECIES_FRONT.update({sp: ff for sp, ff, bf, rel in PETS})
    for ef, sp, names in EXTRA:
        ref_sit = next((n for n in names if n.startswith("sit")), "tilt" if "tilt" in names else None)  # 歪頭也是坐姿
        if not (ART / ef).exists() or (ef, names[0]) not in cut or SPECIES_FRONT.get(sp) is None:
            continue
        ff = SPECIES_FRONT[sp]
        # 有坐姿就用坐姿對齊，沒有就用第一個動作對齊朝前站姿
        if ref_sit:
            scale[ef] = size(ff, "sit", 1) / size(ef, ref_sit, 1)
        else:
            scale[ef] = size(ff, "stand", 1) / size(ef, names[0], 1)

    manifest = {}
    for (fname, name), (im, directional, view) in cut.items():
        if fname not in scale:
            continue
        group = GROUP[fname]
        s = scale[fname] * out_scale[group]
        im = im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)
        d = OUT / group
        d.mkdir(exist_ok=True)
        base = f"{name}-{view}" if view else name
        files = {"a": f"{group}/{base}.png"}
        im.save(OUT / files["a"], optimize=True)
        if directional:
            files["m"] = f"{group}/{base}-m.png"
            im.transpose(Image.FLIP_LEFT_RIGHT).save(OUT / files["m"], optimize=True)
        manifest[f"{group}/{base}"] = {
            "w": im.width, "h": im.height,
            "anchor": [round(im.width / 2), im.height],  # 落地點：底部中間
            **files,
        }

    room = remove_white_bg(ART / "01-empty-room.png")
    room.save(OUT / "room-empty.png", optimize=True)
    manifest["room-empty"] = {"w": room.width, "h": room.height, "a": "room-empty.png"}

    (OUT / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"完成：{len(manifest)} 件，輸出在 {OUT}")


if __name__ == "__main__":
    main()
