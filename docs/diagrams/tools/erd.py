# Chen-notation ERD (entities, relationships, cardinalities) via Graphviz.
E = ["User", "Category", "Medicine", "Batch", "Supplier", "Purchase", "Purchase Item",
     "Customer", "Sale", "Sale Item", "Prescription", "Sale Return", "Return Item",
     "Shelf Scan", "Scan Result", "Activity Log"]
# (relationship, entity A, card A, entity B, card B)
R = [
 ("belongs to", "Medicine", "N", "Category", "1"),
 ("stocked as", "Medicine", "1", "Batch", "N"),
 ("supplies", "Supplier", "1", "Batch", "N"),
 ("delivers", "Supplier", "1", "Purchase", "N"),
 ("records", "User", "1", "Purchase", "N"),
 ("has line", "Purchase", "1", "Purchase Item", "N"),
 ("adds to", "Purchase Item", "N", "Batch", "1"),
 ("places", "Customer", "1", "Sale", "N"),
 ("makes", "User", "1", "Sale", "N"),
 ("has line ", "Sale", "1", "Sale Item", "N"),
 ("sold from", "Sale Item", "N", "Batch", "1"),
 ("backed by", "Sale", "1", "Prescription", "N"),
 ("holds", "Customer", "1", "Prescription", "N"),
 ("returned in", "Sale", "1", "Sale Return", "N"),
 ("processes", "User", "1", "Sale Return", "N"),
 ("has line  ", "Sale Return", "1", "Return Item", "N"),
 ("refers to", "Return Item", "N", "Sale Item", "1"),
 ("performs", "User", "1", "Shelf Scan", "N"),
 ("produces", "Shelf Scan", "1", "Scan Result", "N"),
 ("matches", "Scan Result", "N", "Medicine", "1"),
 ("generates", "User", "1", "Activity Log", "N"),
]
L = ['graph ERD {', ' graph [layout=neato, overlap=false, sep="+18", splines=true, pad=0.4, outputorder=edgesfirst, fontname="Inter"];',
     ' node [fontname="Inter", fontsize=13, color="#2563eb", penwidth=1.6];',
     ' edge [color="#475569", penwidth=1.3, fontname="Inter", fontsize=13, fontcolor="#0f172a", len=1.5];']
for e in E:
    L.append(f' "{e}" [shape=box, style="filled", fillcolor="#eff6ff", width=1.5, height=0.55, fontsize=14, label=<<b>{e}</b>>];')
for i, (r, a, ca, b, cb) in enumerate(R):
    n = f"r{i}"
    L.append(f' {n} [shape=diamond, style="filled", fillcolor="#ffffff", color="#334155", label="{r.strip()}", fontsize=12, width=1.35, height=0.6, margin=0.02];')
    L.append(f' "{a}" -- {n} [headlabel="", label="{ca}"];')
    L.append(f' {n} -- "{b}" [label="{cb}"];')
L.append('}')
open('src/01-erd.dot', 'w').write("\n".join(L))
