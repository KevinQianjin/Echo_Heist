"""Package the exact static game, fonts, music and tutorial voices into a standalone HTML file."""
from base64 import b64encode
from pathlib import Path
import re
import sys

dist = Path(__file__).resolve().parents[1] / "dist"
output = Path(sys.argv[1])
site = "https://echo-heist-loop-vault.kevinqjchen.chatgpt.site"
html = (dist / "index.html").read_text().replace('<html lang="zh-Hant">', f'<html lang="zh-Hant" data-standalone data-demo-site="{site}">')


def data_uri(path, mime):
    return "data:" + mime + ";base64," + b64encode((dist / path).read_bytes()).decode("ascii")


css = (dist / "interface.css").read_text()
css = re.sub(r"url\('(assets/[^']+\.woff2)'\)", lambda m: "url('" + data_uri(m[1], "font/woff2") + "')", css)
css = re.sub(r"url\('(assets/[^']+\.webp)'\)", lambda m: "url('" + data_uri(m[1], "image/webp") + "')", css)
html = html.replace('<link rel="stylesheet" href="interface.css">', "<style>" + css + "</style>")
html = html.replace('<link rel="stylesheet" href="dispatch.css">', "<style>" + (dist / "dispatch.css").read_text() + "</style>")
html = html.replace('href="assets/mark.png"', 'href="' + data_uri("assets/mark.png", "image/png") + '"')
scripts = re.findall(r'<script defer src="([^"]+)"></script>', html)
html = re.sub(r' *<script defer src="[^"]+"></script>\n', "", html)
licenses = "\n".join(path.read_text() for path in (
    dist.parent / "LICENSE", dist.parent / "THIRD_PARTY_NOTICES.md",
    dist / "vendor/dispatch.LICENSE.txt", dist / "vendor/three.LICENSE.txt", dist / "assets/barlow-license.txt",
))
blocks = ['<script type="text/plain" id="licenses">' + licenses + "</script>"]
for path in scripts:
    code = (dist / path).read_text()
    if path in ("wardrobe.js","hillside.js","vista.js","campus-detail.js"):
        code = re.sub(r'"(assets/(?:patches|districts|clouds|relief|botany|masonry|branches)\.webp)"', lambda m: '"' + data_uri(m[1], "image/webp") + '"', code)
    if path in ("dispatch.js", "game.js"):
        code = re.sub(r'"(assets/(?:station-\d+|campus-\d+-\d+|landmark-\d+|trailer-hero|trailer-poster)\.webp)"', lambda m: '"' + data_uri(m[1], "image/webp") + '"', code)
    if path in ("audio.js", "academy.js"):
        code = re.sub(r'"(assets/music/[^"]+\.mp3)"', lambda m: '"' + data_uri(m[1], "audio/mpeg") + '"', code)
    code = re.sub(r"</script", lambda _: "<\\/script", code, flags=re.I)
    blocks.append("<script>\n" + code + "\n</script>")
html = html.replace("</body>", "\n".join(blocks) + "\n</body>")
output.parent.mkdir(parents=True, exist_ok=True)
output.write_text(html)
print(f"{output} ({output.stat().st_size} bytes)")
