#!/usr/bin/env python3
"""Собирает сайт в один HTML, который открывается с телефона без интернета.

python3 tools/pack_offline.py ВЫХОД.html ПАПКА_THREE [ШРИФТЫ.css]
ПАПКА_THREE - распакованный пакет three@0.147.0; ШРИФТЫ.css - @font-face со шрифтами внутри (необязательно).
"""
import base64, json, pathlib, re, sys

WEB, out, three = pathlib.Path(__file__).resolve().parent.parent / "web", pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
fonts = pathlib.Path(sys.argv[3]).read_text("utf-8") if len(sys.argv) > 3 else ""
uri = lambda p: "data:image/webp;base64," + base64.b64encode(p.read_bytes()).decode()
safe = lambda s: s.replace("</script", "<\\/script")
html = (WEB / "index.html").read_text("utf-8")


def swap(pattern, new, count=1):
    global html
    html, k = re.subn(pattern, lambda m: new(m) if callable(new) else new, html)
    assert k == count, (pattern, k)


def script(m):
    src = m[1]
    if src.startswith("https://"):
        return "<script>" + safe((three / src.split("three@0.147.0/")[1]).read_text("utf-8")) + "</script>"
    js, k = re.subn(r"goods/\$\{([^}]+)\}\.webp", r"${GOODS_IMG[\1]}", (WEB / src).read_text("utf-8"))
    return "<script>" + safe(js) + "</script>"


swap(r'<link rel="preconnect"[^>]*>\n', "")
swap(r'<link rel="stylesheet" href="https://fonts[^>]*>\n', "")
swap(r'<link rel="stylesheet" href="site\.css">', lambda m: "<style>" + fonts + (WEB / "site.css").read_text("utf-8") + "</style>")
swap(r'\n    <video [^>]*></video>', "")
swap(r'<a class="go" id="getfilm" href="film\.mp4"[^>]*>Скачать видео</a>', "Видео лежит в этом же архиве: файл video.mp4.")
swap(r"Его можно скачать и отправить\.", "")
swap(r'src="goods/(\w+)\.webp"', lambda m: 'src="' + uri(WEB / "goods" / (m[1] + ".webp")) + '"')
swap(r'(srcset|src)="(poster-\w+\.webp)"', lambda m: f'{m[1]}="{uri(WEB / m[2])}"', 2)
swap(r'<script src="([^"]+)"></script>', script, 10)
pics = {p.stem: uri(p) for p in sorted((WEB / "goods").glob("*.webp"))}
html = html.replace("<script>", "<script>const GOODS_IMG = " + json.dumps(pics) + ";</script>\n<script>", 1)
left = re.findall(r'(?:src|srcset|href)="(?!data:|#|https://|\$\{)([^"]+)"', re.sub(r"<script>.*?</script>", "", html, flags=re.S))
assert not left, left
out.write_text(html, "utf-8")
print(out.name, round(out.stat().st_size / 1e6, 1), "МБ")
