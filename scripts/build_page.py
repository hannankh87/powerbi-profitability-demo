"""Inline calcs.js, charts.js and the demo data into one self-contained page.
Run: python3 -I scripts/build_page.py <demo_dir>"""
import sys
from pathlib import Path
d = Path(sys.argv[1])
html = (d / "web/template.html").read_text()
html = html.replace("/*CALCS*/", (d / "web/calcs.js").read_text())
html = html.replace("/*CHARTS*/", (d / "web/charts.js").read_text())
html = html.replace("/*DATA*/", (d / "data/demo_data.json").read_text())
out = d / "site"; out.mkdir(exist_ok=True)
(out / "index.html").write_text(html)
print(out / "index.html", len(html))
