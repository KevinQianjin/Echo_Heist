"""Build a single Worker containing the game, shared replay rules, and ranking API."""
import base64
import hashlib
import json
import re
import subprocess
from pathlib import Path

root = Path(__file__).resolve().parents[1]
dist = root / "dist"
output = dist / "server" / "index.js"
types = {
    ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8", ".txt": "text/plain; charset=utf-8", ".vtt": "text/vtt; charset=utf-8",
    ".woff2": "font/woff2", ".mp3": "audio/mpeg", ".png": "image/png", ".webp": "image/webp",
}
assets = {}
for path in sorted(dist.rglob("*")):
    if not path.is_file() or output.parent in path.parents:
        continue
    mime = types[path.suffix]
    binary = not mime.startswith("text/")
    body = base64.b64encode(path.read_bytes()).decode() if binary else path.read_text()
    assets["/" + path.relative_to(dist).as_posix()] = [mime, "base64" if binary else "text", body]

# The entry page may be revalidated independently from each script. A single
# release suffix prevents a fresh HUD from loading a cached simulation or guide.
# The source HTML stays usable for local development and the offline bundler.
entry = assets["/index.html"]
release = hashlib.sha256(json.dumps(assets, ensure_ascii=False).encode()).hexdigest()[:16]
aliases = []


def published_url(match):
    attr, stem, ext = match.groups()
    source = stem + ext
    assert "/" + source in assets
    target = stem + "." + release + ext
    aliases.append(f'siteFiles["/{target}"]=siteFiles["/{source}"];')
    return f'{attr}="{target}"'


entry[2] = re.sub(r'(src|href)="([\w./-]+)(\.js|\.css)"', published_url, entry[2])

rules = [(dist / name).read_text() for name in ["simulation.js", "operations.js", "expert.js", "guard-policy.js", "yard.js", "transfer.js", "campus.js", "records.js"]]
worker = "\n".join((root / "worker" / module).read_text() for module in ("trailer.mjs", "leaderboard.mjs"))
demo_access = (root / "worker" / "demo-access.mjs").read_text()
policy = root / "models" / "pilot.json"
if not policy.is_file() or "12" not in json.loads(policy.read_text())["policies"]:
    print("Training a local demo pilot for all twelve missions...", flush=True)
    subprocess.run(["node", "tools/train_pilot.mjs"], cwd=root, check=True)
model = json.loads(policy.read_text())
demo = json.dumps({key: model[key] for key in ("policies", "answers")}, ensure_ascii=False)
output.parent.mkdir(parents=True, exist_ok=True)
output.with_name("package.json").write_text('{"type":"module"}\n')
output.write_text("\n".join(rules + ["const siteFiles=" + json.dumps(assets, ensure_ascii=False) + ";", *aliases,
                                     "const demoModel=" + demo + ";", demo_access, worker]))
print(f"Built a {output.stat().st_size:,}-byte Worker with {len(assets)} game assets.")
