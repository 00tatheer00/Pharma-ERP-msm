# Draws the UML use case diagram as SVG (stick-figure actors, ovals, system boundary).
import math
W, H = 1500, 1340
BOX = (330, 150, 1170, 1130)
F = 'font-family="Inter, Segoe UI, Arial, sans-serif"'
out = []
def text(x, y, lines, size=15, weight=400, anchor="middle", color="#0f172a"):
    n = len(lines); y0 = y - (n - 1) * size * 0.62
    for i, l in enumerate(lines):
        out.append(f'<text x="{x}" y="{y0 + i*size*1.24 + size*0.35:.1f}" {F} font-size="{size}" font-weight="{weight}" text-anchor="{anchor}" fill="{color}">{l}</text>')

UC = {}  # name -> (cx, cy, rx, ry)
def oval(key, cx, cy, lines, rx=118, ry=30):
    UC[key] = (cx, cy, rx, ry)
    out.append(f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="#eff6ff" stroke="#2563eb" stroke-width="1.6"/>')
    text(cx, cy, lines, 14)

ACT = {}
def actor(key, x, y, label):
    # y = head centre
    ACT[key] = (x, y)
    s = 'stroke="#0f172a" stroke-width="2" fill="none"'
    out.append(f'<circle cx="{x}" cy="{y}" r="13" fill="#fff" stroke="#0f172a" stroke-width="2"/>')
    out.append(f'<line x1="{x}" y1="{y+13}" x2="{x}" y2="{y+50}" {s}/>')
    out.append(f'<line x1="{x-24}" y1="{y+27}" x2="{x+24}" y2="{y+27}" {s}/>')
    out.append(f'<line x1="{x}" y1="{y+50}" x2="{x-20}" y2="{y+80}" {s}/>')
    out.append(f'<line x1="{x}" y1="{y+50}" x2="{x+20}" y2="{y+80}" {s}/>')
    text(x, y + 100, label, 15, 700)

def edge_pt(key, fx, fy):
    cx, cy, rx, ry = UC[key]; dx, dy = fx - cx, fy - cy
    t = 1 / math.sqrt((dx/rx)**2 + (dy/ry)**2); return cx + dx*t, cy + dy*t

def assoc(a, u, side=None):
    x, y = ACT[a]; ay = y + 30
    ax = x + (26 if side == "r" else -26 if side == "l" else 0)
    ex, ey = edge_pt(u, ax, ay)
    out.append(f'<line x1="{ax}" y1="{ay}" x2="{ex:.1f}" y2="{ey:.1f}" stroke="#475569" stroke-width="1.4"/>')

def poly(pts, marker, dash=False):
    d = " ".join(f"{x},{y}" for x, y in pts)
    out.append(f'<polyline points="{d}" fill="none" stroke="#334155" stroke-width="1.6" {"stroke-dasharray=\'6 5\'" if dash else ""} marker-end="url(#{marker})"/>')

out.append(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">')
out.append('''<defs>
 <marker id="gen" viewBox="0 0 20 20" refX="19" refY="10" markerWidth="18" markerHeight="18" orient="auto-start-reverse" markerUnits="userSpaceOnUse"><path d="M1,1 L19,10 L1,19 Z" fill="#fff" stroke="#334155" stroke-width="1.6"/></marker>
 <marker id="open" viewBox="0 0 20 20" refX="18" refY="10" markerWidth="14" markerHeight="14" orient="auto" markerUnits="userSpaceOnUse"><path d="M2,2 L18,10 L2,18" fill="none" stroke="#334155" stroke-width="1.8"/></marker>
</defs>''')
out.append(f'<rect width="{W}" height="{H}" fill="#fff"/>')
x1, y1, x2, y2 = BOX
out.append(f'<rect x="{x1}" y="{y1}" width="{x2-x1}" height="{y2-y1}" rx="10" fill="#f8fafc" stroke="#64748b" stroke-width="1.6"/>')
text(x1 + 20, y2 - 22, ["Smart Pharmacy Management System"], 17, 700, "start")

# use cases
oval("login", 455, 235, ["Log in /", "log out"], rx=92, ry=34)
oval("dash", 655, 235, ["View", "dashboard"], rx=92, ry=34)
oval("alerts", 855, 235, ["View expiry", "alerts"], rx=92, ry=34)
oval("history", 1055, 235, ["View sales history", "and invoices"], rx=100, ry=34)
oval("sale", 520, 430, ["Make a sale (POS)"])
oval("rx", 520, 545, ["Record prescription"])
oval("ret", 520, 660, ["Process return", "and refund"], ry=34)
oval("meds", 1000, 385, ["Manage medicines", "and batches"], ry=34)
oval("buy", 1000, 455, ["Record purchase", "from supplier"], ry=34)
oval("sup", 1000, 525, ["Manage suppliers", "and categories"], ry=34)
oval("wo", 1000, 595, ["Write off", "expired stock"], ry=32)
oval("rep", 750, 790, ["Generate reports", "and PDF"], ry=34)
oval("scan", 700, 885, ["Scan shelf to", "count packs"], ry=34)
oval("ocr", 770, 985, ["Read expiry date", "from pack photo"], ry=34)
oval("staff", 1045, 1020, ["Manage staff", "accounts and roles"], ry=34)
oval("log", 1045, 1090, ["View activity log"])

# actors
actor("staffm", 755, 22, [])
text(825, 40, ["Staff (any role)"], 15, 700, "start")
actor("cashier", 130, 400, ["Cashier"])
actor("pharm", 130, 740, ["Pharmacist"])
actor("inv", 1370, 505, ["Inventory", "Manager"])
actor("admin", 1370, 1000, ["Admin / Owner"])
# AI service as a system actor box (outside the system, bottom left)
ax0, ay0 = 70, 1010
out.append(f'<rect x="{ax0}" y="{ay0}" width="200" height="62" rx="6" fill="#fff" stroke="#0f172a" stroke-width="1.8"/>')
text(ax0 + 100, ay0 + 31, ["«system»", "AI Service (YOLOv8, OCR)"], 13, 600)

# associations
x, y = ACT["staffm"]
for u in ["login", "dash", "alerts", "history"]:
    cx, cy, rx, ry = UC[u]
    out.append(f'<line x1="{x}" y1="{y+62}" x2="{cx}" y2="{cy-ry}" stroke="#475569" stroke-width="1.4"/>')
assoc("cashier", "sale", "r")
for u in ["ret", "rep", "scan", "ocr"]: assoc("pharm", u, "r")
for u in ["meds", "buy", "sup", "wo", "rep", "scan", "ocr"]: assoc("inv", u, "l")
for u in ["staff", "log"]: assoc("admin", u, "l")
for u in ["scan", "ocr"]:
    ex, ey = edge_pt(u, ax0 + 200, ay0 + 31)
    out.append(f'<line x1="{ax0+200}" y1="{ay0+31}" x2="{ex:.1f}" y2="{ey:.1f}" stroke="#475569" stroke-width="1.4"/>')

# extend: prescription -> sale
sx, sy, _, sry = UC["rx"]; tx, ty, _, tr = UC["sale"]
poly([(sx, sy - sry), (tx, ty + tr)], "open", dash=True)
text(sx + 12, (sy + ty) / 2, ["«extend»"], 13, 500, "start", "#334155")

# generalizations (hollow triangle points to the parent)
poly([(130, 380), (130, 70), (705, 70)], "gen")             # Cashier -> Staff
poly([(1370, 485), (1370, 70), (805, 70)], "gen")           # Inventory -> Staff
poly([(130, 720), (130, 528)], "gen")                       # Pharmacist -> Cashier
poly([(1370, 980), (1370, 640)], "gen")                     # Admin -> Inventory
poly([(1395, 1085), (1460, 1085), (1460, 1300), (40, 1300), (40, 780), (102, 780)], "gen")  # Admin -> Pharmacist

# legend
text(40, 1325, ["Hollow arrow = inherits all use cases of the role it points to (Admin can do everything). Dashed arrow = «extend»."], 12.5, 400, "start", "#475569")
out.append('</svg>')
open('out/03-use-case.svg', 'w').write("\n".join(o for o in out if o))
