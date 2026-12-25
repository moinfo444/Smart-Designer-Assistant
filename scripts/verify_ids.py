"""Verify that every original DOM ID and JS selector reference exists in built index.html."""
import re
from pathlib import Path

root = Path(__file__).resolve().parents[1]
orig = (root / "scripts" / "original-index.html").read_text(encoding="utf-8")
cur = (root / "frontend" / "index.html").read_text(encoding="utf-8")

orig_ids = set(re.findall(r'id="([^"]+)"', orig))
cur_ids = set(re.findall(r'id="([^"]+)"', cur))
print("orig ids", len(orig_ids), "cur ids", len(cur_ids))
print("MISSING ORIGINAL IDS:", sorted(orig_ids - cur_ids))

js = "\n".join(p.read_text(encoding="utf-8") for p in (root / "frontend" / "js").glob("*.js"))
refs = set(re.findall(r'["\']#([A-Za-z][\w-]*)["\']', js))
missing_refs = sorted(r for r in refs if r not in cur_ids)
print("JS #id refs missing in HTML:", missing_refs)

# Duplicate IDs in built HTML
dups = sorted({i for i in cur_ids if cur.count(f'id="{i}"') > 1})
print("DUPLICATE IDS:", dups)
