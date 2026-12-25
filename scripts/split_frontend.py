from pathlib import Path

base = Path(__file__).resolve().parents[1] / "frontend"
lines = (base / "index.html").read_text(encoding="utf-8").splitlines()

# 1-based line numbers from original monolithic file
css = "\n".join(lines[7:751])  # lines 8..751
data = "\n".join(lines[1441:1444])  # lines 1442..1444: TEMPLATES + OSS_RESOURCES
legacy = "\n".join(lines[1444:3285])  # lines 1445..3285: state + app logic

(base / "css" / "legacy.css").write_text(css + "\n", encoding="utf-8")
(base / "js" / "data.js").write_text(data + "\n", encoding="utf-8")
(base / "js" / "legacy-app.js").write_text(legacy + "\n", encoding="utf-8")

print("css:", len(css), "data:", len(data), "legacy:", len(legacy))
