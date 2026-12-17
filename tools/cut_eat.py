"""把 ChatGPT 畫的「低頭吃＋抬頭嚼」一張圖切成兩格吃飯動作（切法、大小跟 cut_jump.py 一樣）。

用法：python tools/cut_eat.py <物種> [<物種> ...]
原圖放在 assets/art/eat/<物種>.png（白底，左邊低頭吃、右邊抬頭嚼）
輸出 assets/sprites/<物種>/eat-down.png、eat-chew.png（＋-m 鏡像），寫進 manifest.json
"""
import json
import sys

from cut_jump import ROOT, S, cut

if __name__ == "__main__":
    m = json.loads((S / "manifest.json").read_text(encoding="utf-8"))
    for sp in sys.argv[1:]:
        cut(sp, m, ROOT / "assets" / "art" / "eat", ("eat-down", "eat-chew"))
    (S / "manifest.json").write_text(json.dumps(m, ensure_ascii=False, indent=1), encoding="utf-8")
