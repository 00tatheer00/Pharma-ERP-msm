from PIL import Image
D='/home/user/Pharma-ERP-msm/docs/diagrams/'
F=[('01-erd','Entity Relationship Diagram (ERD)','Chen notation. Rectangles are entities, diamonds are relationships, and 1 / N shows the cardinality on each side.'),
('02-database-schema','Database Schema','All 16 PostgreSQL tables with column names and types. PK = primary key, FK = foreign key, UK = unique. Lines join each foreign key to the table it points to.'),
('03-use-case','Use Case Diagram','What each staff role can do in the system. Roles inherit the use cases of the role they extend; the AI Service is an external system.'),
('04-class-diagram','Class Diagram','Main entity classes with their attributes, operations and associations.'),
('05-dfd-level-0','Data Flow Diagram, Level 0 (Context Diagram)','The whole system as one process, with the external entities and the data that flows between them.'),
('06-dfd-level-1','Data Flow Diagram, Level 1','The eight main processes, the external entities and the data stores (D1 to D5) they read and write.'),
('07-architecture','System Architecture','Client, Next.js web app on Vercel, Supabase (Auth, PostgreSQL, Storage), the FastAPI AI service and offline model training in Google Colab.'),
('08-sequence-login','Sequence Diagram: Login','How a staff member signs in, including the wrong-password case, and how the role decides the pages shown.'),
('09-sequence-sale','Sequence Diagram: Make a Sale','From opening the POS to the printed invoice. Stock and expiry checks run inside the database in one transaction.'),
('10-sequence-shelf-scan','Sequence Diagram: Shelf Scan','A shelf photo is stored, sent to the YOLOv8 service, and the detected counts are compared with recorded stock.'),
('11-activity-sale','Activity Diagram: Make a Sale','Steps and decisions of the point-of-sale process.'),
('12-activity-purchase-expiry','Activity Diagram: Purchase and Expiry Monitoring','Recording a supplier purchase, then the daily expiry check and write-off of expired stock.'),
('13-state-batch','State Diagram: Medicine Batch','States a batch passes through from purchase to sold out, expired or written off.')]
pages=[]; toc=[]
for i,(f,t,d) in enumerate(F,1):
    w,h=Image.open(D+f+'.png').size; land=w/h>1.3
    toc.append(f'<tr><td>Figure {i}</td><td>{t}</td><td>{i+2}</td></tr>')
    pages.append(f'''<section class="pg {'land' if land else 'port'}"><div class="hd"><span class="n">Figure {i}</span><h2>{t}</h2></div>
<p class="d">{d}</p><div class="im"><img src="file://{D}{f}.svg"></div></section>''')
html=f'''<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@page port {{ size:A4 portrait; margin:14mm 14mm 16mm; }}
@page land {{ size:A4 landscape; margin:12mm 14mm 14mm; }}
@page {{ size:A4 portrait; margin:14mm 14mm 16mm; }}
*{{box-sizing:border-box}} body{{margin:0;font-family:Inter,"Segoe UI",Arial,sans-serif;color:#0f172a}}
.port{{page:port;height:265mm}} .land{{page:land;height:182mm}}
.pg{{display:flex;flex-direction:column;break-after:page}}
.hd{{display:flex;align-items:baseline;gap:12px;border-bottom:2px solid #2563eb;padding-bottom:6px}}
.hd .n{{background:#1e293b;color:#fff;font-size:10pt;font-weight:600;padding:3px 9px;border-radius:4px;white-space:nowrap}}
h2{{margin:0;font-size:17pt}} .d{{margin:8px 0 10px;color:#334155;font-size:10.5pt;line-height:1.45}}
.im{{flex:1;min-height:0;display:flex;align-items:center;justify-content:center}} .im img{{max-width:100%;max-height:100%;object-fit:contain}}
.cover{{page:port;height:265mm;display:flex;flex-direction:column;justify-content:center;break-after:page}}
.band{{background:#0f172a;color:#fff;padding:34px 32px;border-radius:6px}}
.band .k{{color:#93c5fd;letter-spacing:1px;text-transform:uppercase;font-size:11pt}} .band .t{{font-size:30pt;font-weight:700;margin:10px 0 6px}} .band .s{{color:#cbd5e1;font-size:14pt}}
.inst{{margin-top:26px;font-size:11.5pt;color:#334155;line-height:1.6}}
.toc{{page:port;break-after:page}} .toc h2{{border-bottom:2px solid #2563eb;padding-bottom:6px;margin-bottom:14px}}
table{{width:100%;border-collapse:collapse;font-size:11pt}} th{{background:#1e293b;color:#fff;text-align:left;padding:7px 9px}}
td{{padding:7px 9px;border-bottom:1px solid #e2e8f0}} td:first-child{{white-space:nowrap;width:1%;color:#475569}} td:last-child,th:last-child{{text-align:right;width:1%}}
tbody tr:nth-child(even) td{{background:#f8fafc}}
</style></head><body>
<section class="cover"><div class="band"><div class="k">System Diagrams</div><div class="t">Smart Pharmacy Management System</div>
<div class="s">ERD, database schema, use case, class, data flow, architecture, sequence, activity and state diagrams</div></div>
<p class="inst">BSSE Final Year Project<br>Institute of Computing<br>Kohat University of Science and Technology (KUST), Kohat<br><br>December 2026</p></section>
<section class="toc"><h2>List of Figures</h2><table><thead><tr><th>Figure</th><th>Title</th><th>Page</th></tr></thead><tbody>{''.join(toc)}</tbody></table></section>
{''.join(pages)}</body></html>'''
open('diagrams.html','w').write(html)
