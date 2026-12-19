import sys, html, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent)); import editable_links as E
rows = ''.join(f'<tr><td>{i}</td><td><a href="{html.escape(u)}">{html.escape(t)}</a></td><td>{s}</td><td><code>{f}</code></td></tr>'
               for i, (t, f, s, u) in enumerate(E.links(), 1))
page = f'''<!DOCTYPE html><html><head><meta charset="utf-8"><title>Editable Diagrams - Smart Pharmacy Management System</title><style>
@page {{ size:A4; margin:16mm; }} body{{font-family:Inter,"Segoe UI",Arial,sans-serif;color:#0f172a;max-width:900px;margin:24px auto;padding:0 16px}}
h1{{font-size:20pt;border-bottom:2px solid #2563eb;padding-bottom:6px;margin-bottom:4px}} .s{{color:#475569;margin:0 0 16px}}
table{{width:100%;border-collapse:collapse;font-size:10.5pt}} th{{background:#1e293b;color:#fff;text-align:left;padding:7px 9px}}
td{{padding:8px 9px;border-bottom:1px solid #e2e8f0}} tbody tr:nth-child(even) td{{background:#f8fafc}}
a{{color:#1d4ed8;font-weight:600}} code{{font-size:9pt;color:#475569}} td:first-child{{color:#64748b;width:1%}}
.n{{margin-top:18px;font-size:10pt;color:#334155;line-height:1.55;background:#f1f5f9;border-left:3px solid #2563eb;padding:10px 14px}}
</style></head><body>
<h1>Editable Diagrams</h1><p class="s">Smart Pharmacy Management System &middot; BSSE Final Year Project, Institute of Computing, KUST</p>
<table><thead><tr><th>#</th><th>Diagram (click to open and edit)</th><th>Opens in</th><th>Source file</th></tr></thead><tbody>{rows}</tbody></table>
<div class="n">Each link opens the diagram in a free online editor with its full source. The code is on the left and the diagram updates
as you type on the right. No account is needed. Every editor can download the result as PNG or SVG.
The source files are also in the project repository under <code>docs/diagrams/src/</code>.</div>
</body></html>'''
out = pathlib.Path(__file__).resolve().parents[2]
(out / 'Editable-Diagrams.html').write_text(page)
