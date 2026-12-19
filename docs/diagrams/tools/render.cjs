// Renders every src/*.mmd to out/<name>.png (2x) and out/<name>.svg
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const SRC = path.join(__dirname, 'src'), OUT = path.join(__dirname, 'out');
fs.mkdirSync(OUT, { recursive: true });
const only = process.argv[2];
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 2400, height: 1600 }, deviceScaleFactor: 2 });
  await p.setContent(`<html><body style="margin:0;background:#fff"><div id="c" style="display:inline-block;padding:28px;background:#fff"></div></body></html>`);
  await p.addScriptTag({ path: path.join(__dirname, 'node_modules/mermaid/dist/mermaid.min.js') });
  await p.evaluate(() => mermaid.initialize({
    startOnLoad: false, theme: 'base', securityLevel: 'loose',
    fontFamily: 'Inter, "Segoe UI", Arial, sans-serif',
    themeVariables: {
      fontSize: '15px', primaryColor: '#eff6ff', primaryBorderColor: '#2563eb', primaryTextColor: '#0f172a',
      lineColor: '#475569', secondaryColor: '#f8fafc', tertiaryColor: '#f1f5f9',
      clusterBkg: '#f8fafc', clusterBorder: '#94a3b8', noteBkgColor: '#fffbeb', noteBorderColor: '#f59e0b',
      actorBkg: '#eff6ff', actorBorder: '#2563eb', actorTextColor: '#0f172a', signalColor: '#334155', signalTextColor: '#0f172a',
      labelBoxBkgColor: '#eff6ff', labelBoxBorderColor: '#2563eb', activationBkgColor: '#dbeafe', activationBorderColor: '#2563eb',
      attributeBackgroundColorOdd: '#ffffff', attributeBackgroundColorEven: '#f8fafc',
    },
    er: { useMaxWidth: false, layoutDirection: 'TB' }, flowchart: { useMaxWidth: false, htmlLabels: true, curve: 'basis' },
    sequence: { useMaxWidth: false, mirrorActors: false }, class: { useMaxWidth: false }, state: { useMaxWidth: false },
  }));
  for (const f of fs.readdirSync(SRC).filter(f => f.endsWith('.mmd')).sort()) {
    if (only && !f.startsWith(only)) continue;
    const code = fs.readFileSync(path.join(SRC, f), 'utf8');
    const name = f.replace(/\.mmd$/, '');
    try {
      const svg = await p.evaluate(async ([id, code]) => {
        const { svg } = await mermaid.render(id, code);
        document.getElementById('c').innerHTML = svg; return svg;
      }, ['m' + name.replace(/\W/g, ''), code]);
      fs.writeFileSync(path.join(OUT, name + '.svg'), svg);
      const el = await p.$('#c');
      await el.screenshot({ path: path.join(OUT, name + '.png') });
      const box = await el.boundingBox();
      console.log('ok', name, Math.round(box.width) + 'x' + Math.round(box.height));
    } catch (e) { console.log('FAIL', name, e.message.split('\n')[0]); }
  }
  await b.close();
})();
