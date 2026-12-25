"""Extract the 93 TEMPLATES list from the original backend/main.py into a module."""
from pathlib import Path

root = Path(__file__).resolve().parents[1]
main = root / "backend" / "main.py"
lines = main.read_text(encoding="utf-8").splitlines()
# TEMPLATES starts at line 32 ("TEMPLATES = [") and ends at line 1428 ("]")
assert lines[31].startswith("TEMPLATES = [")
assert lines[1427] == "]"
out = '"""93 print-ready templates (DTF / UV DTF / Sublimation)."""\n\n' + "\n".join(lines[31:1428]) + "\n"
(root / "backend" / "app" / "templates_data.py").write_text(out, encoding="utf-8", newline="\n")
print("templates module:", len(out), "chars")
