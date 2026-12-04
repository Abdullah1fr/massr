// Read-only analysis for the HTML + CSS split. Writes _refactor/html-structure.md and _refactor/css-chunks.md.
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';

const OUT = '_refactor';
fs.mkdirSync(OUT, { recursive: true });
const kb = (n) => (n / 1024).toFixed(1);

function htmlStructure(parse5) {
  const html = fs.readFileSync('index.html', 'utf8');
  const doc = parse5.parse(html, { sourceCodeLocationInfo: true });
  const root = doc.childNodes.find((n) => n.tagName === 'html');
  const head = root.childNodes.find((n) => n.tagName === 'head');
  const body = root.childNodes.find((n) => n.tagName === 'body');
  const attr = (n, k) => ((n.attrs || []).find((a) => a.name === k) || {}).value || '';
  const desc = (n) => {
    const loc = n.sourceCodeLocation;
    const size = loc ? loc.endOffset - loc.startOffset : 0;
    const kids = (n.childNodes || []).filter((c) => c.tagName).length;
    return { size, l1: loc ? loc.startLine : 0, l2: loc ? loc.endLine : 0, kids, text: `<${n.tagName}${attr(n, 'id') ? ' #' + attr(n, 'id') : ''}${attr(n, 'class') ? ' .' + attr(n, 'class').slice(0, 40) : ''}${attr(n, 'src') ? ' src=' + attr(n, 'src').slice(0, 60) : ''}${attr(n, 'href') ? ' href=' + attr(n, 'href').slice(0, 60) : ''}${attr(n, 'style').includes('display:none') || attr(n, 'style').includes('display: none') ? ' [hidden]' : ''}>` };
  };
  const R = ['# index.html structure', `file ${kb(html.length)} KB`, ''];
  R.push('## head children');
  for (const c of head.childNodes.filter((x) => x.tagName)) { const d = desc(c); R.push(`- L${d.l1}-${d.l2} ${kb(d.size)} KB ${d.text}`); }
  R.push('');
  R.push('## body children (top level)');
  const kids = body.childNodes.filter((x) => x.tagName);
  for (const c of kids) { const d = desc(c); R.push(`- L${d.l1}-${d.l2} ${kb(d.size)} KB, ${d.kids} child elements: ${d.text}`); }
  R.push('');
  R.push('## second level of big body children (> 25 KB)');
  for (const c of kids) {
    const d = desc(c);
    if (d.size < 25 * 1024 || c.tagName === 'script') continue;
    R.push(`### ${d.text} (${kb(d.size)} KB)`);
    for (const g of (c.childNodes || []).filter((x) => x.tagName)) { const e = desc(g); R.push(`- L${e.l1}-${e.l2} ${kb(e.size)} KB, ${e.kids} kids: ${e.text}`); }
  }
  fs.writeFileSync(`${OUT}/html-structure.md`, R.join('\n') + '\n');
}

function cssChunks(postcss) {
  const dir = 'legacy/css';
  const R = ['# CSS files and sections', ''];
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.css')).sort();
  const pref = (name) => { const m = /^[a-z]+|^[A-Z][a-z]+|^[A-Z]+(?![a-z])/.exec(name); return (m ? m[0] : name).toLowerCase(); };
  for (const f of files) {
    const src = fs.readFileSync(path.join(dir, f), 'utf8');
    if (src.length < 20000) { R.push(`- ${f}: ${kb(src.length)} KB (small)`); continue; }
    R.push('', `## ${f}: ${kb(src.length)} KB`);
    const root = postcss.parse(src);
    const nodes = root.nodes;
    const bounds = [{ i: 0, start: 0, title: '' }];
    nodes.forEach((n, i) => {
      if (n.type !== 'comment') return;
      if (i > 0 && nodes[i - 1].type === 'comment') return;
      const t = n.text.replace(/[=\-\u2500\u2501#*~]{3,}/g, ' ').replace(/\s+/g, ' ').trim();
      if (t.length < 3) return;
      if (i === 0) { bounds[0].title = t; return; }
      bounds.push({ i, start: n.source.start.offset, title: t });
    });
    bounds.forEach((b, k) => { b.end = k + 1 < bounds.length ? bounds[k + 1].start : src.length; b.i1 = (k + 1 < bounds.length ? bounds[k + 1].i : nodes.length) - 1; });
    const merged = [];
    for (const b of bounds) {
      const p = merged[merged.length - 1];
      if (p && b.end - b.start < 4096) { p.end = b.end; p.i1 = b.i1; p.merged = (p.merged || 0) + 1; continue; }
      merged.push(b);
    }
    R.push('| # | lines | KB | rules/at | title | first selectors | name prefixes |', '|---|---|---|---|---|---|---|');
    merged.forEach((b, k) => {
      const ns = nodes.slice(b.i, b.i1 + 1);
      let rules = 0, ats = 0; const sels = []; const pf = new Map();
      for (const n of ns) {
        if (n.type === 'rule') { rules++; if (sels.length < 3) sels.push(n.selector.replace(/\s+/g, ' ').slice(0, 38)); for (const m of n.selector.matchAll(/[#.]([A-Za-z][\w]*)/g)) pf.set(pref(m[1]), (pf.get(pref(m[1])) || 0) + 1); }
        else if (n.type === 'atrule') { ats++; if (/media|supports/.test(n.name)) for (const m of (n.toString().matchAll(/[#.]([A-Za-z][\w]*)/g))) pf.set(pref(m[1]), (pf.get(pref(m[1])) || 0) + 1); }
      }
      const top = [...pf.entries()].sort((a, c) => c[1] - a[1]).slice(0, 3).map(([x]) => x).join(',');
      const l1 = src.slice(0, b.start).split('\n').length, l2 = src.slice(0, b.end - 1).split('\n').length;
      R.push(`| ${k} | ${l1}-${l2} | ${kb(b.end - b.start)} | ${rules}/${ats} | ${(b.title || '').slice(0, 60)}${b.merged ? ' (+' + b.merged + ')' : ''} | ${sels.join(' ; ')} | ${top} |`);
    });
  }
  fs.writeFileSync(`${OUT}/css-chunks.md`, R.join('\n') + '\n');
}

try {
  execSync('npm install --prefix /tmp/tools --no-audit --no-fund parse5@7.2.1 postcss@8.4.49', { stdio: 'inherit' });
  const req = createRequire('/tmp/tools/');
  htmlStructure(req('parse5'));
  cssChunks(req('postcss'));
  console.log('ok');
} catch (e) {
  fs.writeFileSync(`${OUT}/error-html-css.txt`, String((e && e.stack) || e) + '\n');
  console.error(e);
  process.exit(1);
}
