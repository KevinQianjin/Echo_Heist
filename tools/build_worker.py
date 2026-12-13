"""Build a single Worker containing the game, shared replay rules, and ranking API."""
import base64
import json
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

rules = [(dist / name).read_text() for name in ["simulation.js", "operations.js", "expert.js", "guard-policy.js", "yard.js", "transfer.js", "records.js"]]
worker = "\n".join((root / "worker" / module).read_text() for module in ("trailer.mjs", "leaderboard.mjs"))
demo_access = (root / "worker" / "demo-access.mjs").read_text()
policy = root / "models" / "pilot.json"
if not policy.is_file():
    print("Training a local demo pilot for all seven missions...", flush=True)
    subprocess.run(["node", "tools/train_pilot.mjs"], cwd=root, check=True)
model = json.loads(policy.read_text())
demo = json.dumps({key: model[key] for key in ("policies", "answers")}, ensure_ascii=False)
output.parent.mkdir(parents=True, exist_ok=True)
output.with_name("package.json").write_text('{"type":"module"}\n')
output.write_text("\n".join(rules + ["const siteFiles=" + json.dumps(assets, ensure_ascii=False) + ";",
                                     "const demoModel=" + demo + ";", demo_access, worker]))
print(f"Built a {output.stat().st_size:,}-byte Worker with {len(assets)} game assets.")
