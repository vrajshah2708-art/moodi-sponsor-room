import markdown, re, sys
src = open(sys.argv[1]).read()
html = markdown.markdown(src, extensions=["tables", "fenced_code"])
# Section numbers "## 3. Research" -> pill + title
html = re.sub(r"<h2>(\d+)\. (.*?)</h2>", r'<h2><span class="pill">\1</span>\2</h2>', html)
html = re.sub(r"<h1>(.*?)</h1>", r'<div class="cover"><div class="kick">README · RISA LABS GROWTH APM 2026-27</div><h1>\1</h1></div>', html, count=1)
css = open("readme.css").read()
out = f"""<!DOCTYPE html><html><head><meta charset="utf-8"><title>README · Purvi Rathore (23B2163) · RISA Labs Growth APM</title><style>{css}</style></head><body>{html}</body></html>"""
open(sys.argv[2], "w").write(out)
