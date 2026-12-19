import re
src = open('src/02-database-schema.mmd').read()
tables = {}
for m in re.finditer(r'\n    (\w+) \{\n(.*?)\n    \}', src, re.S):
    cols = []
    for line in m.group(2).splitlines():
        p = line.split()
        typ, name = p[0], p[1]
        key = p[2] if len(p) > 2 and p[2] in ("PK", "FK", "UK") else ""
        cols.append((name, typ, key))
    tables[m.group(1)] = cols
rels = re.findall(r'    (\w+) (\S+)--(\S+) (\w+) : "(\w+)"', src)
L = ['digraph S {', ' graph [rankdir=LR, splines=true, nodesep=0.35, ranksep=1.1, pad=0.3, fontname="Inter", concentrate=false];',
     ' node [shape=plain, fontname="Inter", fontsize=12];', ' edge [color="#475569", penwidth=1.2, arrowsize=0.8];']
for t, cols in tables.items():
    rows = [f'<tr><td colspan="3" bgcolor="#1e3a8a" align="left"><font color="white"><b>  {t}  </b></font></td></tr>']
    for name, typ, key in cols:
        kc = {"PK": "#b45309", "FK": "#1d4ed8", "UK": "#047857"}.get(key, "#64748b")
        nm = f"<b>{name}</b>" if key == "PK" else name
        rows.append(f'<tr><td port="{name}" align="left">{nm}</td><td align="left"><font color="#64748b">{typ}</font></td><td port="{name}_r" align="left">{"<font color=\""+kc+"\"><b>"+key+"</b></font>" if key else " "}</td></tr>')
    L.append(f' {t} [label=<<table border="1" cellborder="0" cellspacing="0" cellpadding="5" color="#94a3b8" bgcolor="white">{"".join(rows)}</table>>];')
for a, ca, cb, b, col in rels:
    # parent a (one side) -> child b (column col)
    L.append(f' {a}:id_r -> {b}:{col} [arrowhead=crow, arrowtail=tee, dir=both];')
L.append('}')
open('src/02-database-schema.dot', 'w').write("\n".join(L))
