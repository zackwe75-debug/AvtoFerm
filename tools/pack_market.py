"""Собрать страницу «Огород на продажу» в один HTML, который открывается без интернета.

python3 tools/pack_market.py OUT.html <папка npm three@0.147> <css со шрифтами внутри>
"""
import base64
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
out, three, fonts = map(Path, sys.argv[1:4])
html = (ROOT / "web/market.html").read_text()
data = (ROOT / "web/market-data.js").read_text()
js = lambda *p: "<script>\n" + "\n".join(x.read_text() if isinstance(x, Path) else x for x in p).replace("</script", "<\\/script") + "\n</script>"  # noqa: E731

m = json.loads(data.split("window.MARKET = ", 1)[1].rstrip().rstrip(";"))
ids = {b["id"] for b in m["buy"]} | {s for c in m["crops"] for s in c["seed"]}
pics = {i: "data:image/webp;base64," + base64.b64encode((ROOT / f"web/goods/{i}.webp").read_bytes()).decode() for i in sorted(ids)}

html = html.replace("<!--FONTS-->", f"<style>\n{fonts.read_text()}\n</style>")
html = html.replace("<!--LIBS-->", js("window.PICS = " + json.dumps(pics) + ";") + js(three / "build/three.min.js") + js(ROOT / "tools/goods.js", ROOT / "tools/goods_items.js", ROOT / "web/market3d.js"))
html = html.replace('<script src="market-data.js"></script>', js(data))
assert not re.search(r'<script src=|<!--(FONTS|LIBS)', html)
out.write_text(html)
print(out.name, round(out.stat().st_size / 1e6, 2), "МБ")
