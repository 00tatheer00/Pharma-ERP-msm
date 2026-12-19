"""Builds editable online links for every diagram (code is packed into the URL; nothing is uploaded).
Mermaid -> mermaid.live, Graphviz -> GraphvizOnline, PlantUML -> plantuml.com editor."""
import json, zlib, base64, urllib.parse, pathlib, re
SRC = pathlib.Path(__file__).resolve().parent.parent / 'src'
INIT = ('%%{init: {"theme":"base","themeVariables":{"primaryColor":"#eff6ff","primaryBorderColor":"#2563eb",'
        '"primaryTextColor":"#0f172a","lineColor":"#475569","clusterBkg":"#f8fafc","clusterBorder":"#94a3b8",'
        '"actorBkg":"#eff6ff","actorBorder":"#2563eb","signalColor":"#334155"}}}%%\n')

def mermaid(code):
    state = json.dumps({"code": INIT + code, "mermaid": json.dumps({"theme": "base"}), "autoSync": True, "updateDiagram": True})
    packed = base64.urlsafe_b64encode(zlib.compress(state.encode(), 9)).decode().rstrip('=')
    return 'https://mermaid.live/edit#pako:' + packed

def graphviz(code):
    return 'https://dreampuf.github.io/GraphvizOnline/#' + urllib.parse.quote(code, safe="-_.!~*'()")

def plantuml(code):
    return 'https://www.plantuml.com/plantuml/uml/~h' + code.encode().hex()

ITEMS = [
 ('Entity Relationship Diagram (ERD)', '01-erd.dot'),
 ('Database Schema', '02-database-schema.dot'),
 ('Database Schema (Mermaid ER version)', '02-database-schema.mmd'),
 ('Use Case Diagram', '03-use-case.puml'),
 ('Class Diagram', '04-class-diagram.mmd'),
 ('DFD Level 0 (Context Diagram)', '05-dfd-level-0.mmd'),
 ('DFD Level 1', '06-dfd-level-1.dot'),
 ('System Architecture', '07-architecture.mmd'),
 ('Sequence Diagram: Login', '08-sequence-login.mmd'),
 ('Sequence Diagram: Make a Sale', '09-sequence-sale.mmd'),
 ('Sequence Diagram: Shelf Scan', '10-sequence-shelf-scan.mmd'),
 ('Activity Diagram: Make a Sale', '11-activity-sale.mmd'),
 ('Activity Diagram: Purchase and Expiry', '12-activity-purchase-expiry.mmd'),
 ('State Diagram: Medicine Batch', '13-state-batch.mmd'),
]
SITE = {'.mmd': ('Mermaid Live Editor', mermaid), '.dot': ('Graphviz Online', graphviz), '.puml': ('PlantUML editor', plantuml)}

def links():
    for title, f in ITEMS:
        p = SRC / f; site, fn = SITE[p.suffix]
        yield title, f, site, fn(p.read_text())

if __name__ == '__main__':
    for t, f, s, u in links(): print(f'{t} | {s} | {len(u)} chars')
