# DFD level 1 in Gane-Sarson style with Graphviz: entities left/right, processes middle, stores right
F='fontname="Inter, Segoe UI, Arial"'
def proc(i,t): return f'"P{i}" [shape=plain label=<<table border="1" cellborder="0" cellspacing="0" cellpadding="6" style="rounded" color="#2563eb" bgcolor="#eff6ff"><tr><td bgcolor="#dbeafe"><b>{i}.0</b></td></tr><tr><td>{t}</td></tr></table>>];'
def store(i,t): return f'"D{i}" [shape=plain label=<<table border="1" sides="tbl" cellborder="0" cellspacing="0" cellpadding="7" color="#475569" bgcolor="#f8fafc"><tr><td border="1" sides="r" color="#475569"><b>D{i}</b></td><td align="left">{t}</td></tr></table>>];'
def ent(n,t): return f'"{n}" [shape=box style="filled" fillcolor="#e2e8f0" color="#334155" penwidth=1.4 margin="0.2,0.12" label="{t}"];'
L=['digraph G {',f'graph [rankdir=LR nodesep=0.35 ranksep=1.1 splines=true bgcolor=white pad=0.3 {F} fontsize=13];',
 f'node [{F} fontsize=13 fontcolor="#0f172a"]; edge [{F} fontsize=11 color="#475569" fontcolor="#1e293b" arrowsize=0.7];']
L+=[ent('Staff','Pharmacy Staff'),ent('Customer','Customer'),ent('Supplier','Supplier'),ent('AI','AI Service')]
for i,t in [(1,'Authenticate user'),(8,'Manage staff'),(2,'Manage inventory'),(3,'Record purchases'),(4,'Process sales<br/>and returns'),(5,'Monitor expiry<br/>and stock'),(6,'Shelf scan<br/>and OCR'),(7,'Generate reports')]: L.append(proc(i,t))
for i,t in [(1,'Users and roles'),(2,'Medicines and batches'),(3,'Suppliers and purchases'),(4,'Sales, returns, customers'),(5,'Scans and photos')]: L.append(store(i,t))

L.append('{rank=same; Staff; Supplier; Customer; Staff -> Supplier -> Customer [style=invis]}')
L.append('{rank=same; P1; P8; P6; P2; P5; P3; P4; P7; P1->P8->P6->P2->P5->P3->P4->P7 [style=invis]}')
L.append('{rank=same; D1; D5; AI; D2; D3; D4; D1->D5->AI->D2->D3->D4 [style=invis]}')
E=[('Staff','P1','email, password',0),('Staff','P1','session',1),('P1','D1','read role',0),
('Staff','P8','new account, role',0),('P8','D1','profile',0),
('Staff','P6','shelf photo',0),('P6','D5','scan result',0),('P6','AI','photo',0),('P6','AI','counts, dates',1),
('Staff','P2','medicine, batch details',0),('P2','D2','records',0),
('Staff','P5','alerts',1),('P5','D2','expiry, quantity',1),('P5','D2','write off',0),
('Supplier','P3','invoice, stock',0),('P3','D3','purchase',0),('P3','D2','new batches',0),
('Customer','P4','bill items, prescription',0),('Customer','P4','invoice, refund',1),('P4','D4','sale, return',0),('P4','D2','stock out / in',0),
('Staff','P7','PDF reports',1),('P7','D4','sales data',1)]
for a,b,l,back in E:
  d=' dir=back' if back else ''
  L.append(f'"{a}" -> "{b}" [label="{l}"{d}];')
L.append('labelloc=b; label="D6 Activity log: processes 2.0, 3.0, 4.0, 5.0 and 8.0 also write one row to D6 for every change (not drawn, to keep the diagram readable).";')
L.append('}')
open('src/06-dfd-level-1.dot','w').write('\n'.join(L))
