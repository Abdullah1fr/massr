// Read-only: cuts the main script into sections at its own banner comments (order preserved)
// and writes _refactor/chunks.md (human table) + _refactor/chunks.json (offsets for the later split).
import fs from 'node:fs';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';

const OUT = '_refactor';
fs.mkdirSync(OUT, { recursive: true });

function main() {
  execSync('npm install --prefix /tmp/acorn --no-audit --no-fund acorn@8.14.0', { stdio: 'inherit' });
  const acorn = createRequire('/tmp/acorn/')('acorn');

  const FILE = 'legacy/js/017-script-inline.js';
  const src = fs.readFileSync(FILE, 'utf8');
  const comments = [];
  const ast = acorn.parse(src, {
    ecmaVersion: 'latest', sourceType: 'script', locations: true, allowReturnOutsideFunction: true,
    onComment: (block, text, start, end, sl) => comments.push({ start, end, line: sl.line, text }),
  });
  const BANNER = /[=\-\u2500\u2501#*~]{4,}/;
  const kb = (n) => (n / 1024).toFixed(1);
  const names = (n) => {
    if (n.type === 'FunctionDeclaration' || n.type === 'ClassDeclaration') return [n.id.name];
    if (n.type === 'VariableDeclaration') return n.declarations.flatMap((d) => (d.id.type === 'Identifier' ? [d.id.name] : []));
    return [];
  };
  const stmts = ast.body.map((n) => ({ start: n.start, end: n.end, sl: n.loc.start.line, el: n.loc.end.line, size: n.end - n.start, names: names(n), kind: n.type }));

  // top-level comments only, assigned to the gap before the next statement
  const gaps = new Map();
  let j = 0;
  for (const c of comments) {
    while (j < stmts.length && stmts[j].end <= c.start) j++;
    if (j < stmts.length && stmts[j].start <= c.start) continue; // inside a statement
    if (!gaps.has(j)) gaps.set(j, []);
    gaps.get(j).push(c);
  }

  // chunk boundaries
  let chunks = [];
  const mk = (i, start, title) => ({ i0: i, i1: i, start, end: 0, title });
  chunks.push(mk(0, 0, ''));
  const clean = (c) => c.text.replace(/[=\-\u2500\u2501#*~]{3,}/g, ' ').replace(/\s+/g, ' ').trim();
  for (const [i, cs] of [...gaps.entries()].sort((a, b) => a[0] - b[0])) {
    if (!cs.some((c) => BANNER.test(c.text))) continue;
    const title = cs.map(clean).filter(Boolean).join(' | ').slice(0, 140);
    if (i === 0) { chunks[0].title = title; continue; }
    chunks.push(mk(i, cs[0].start, title));
  }
  for (let k = 0; k < chunks.length; k++) {
    chunks[k].i1 = (k + 1 < chunks.length ? chunks[k + 1].i0 : stmts.length) - 1;
    chunks[k].end = k + 1 < chunks.length ? chunks[k + 1].start : src.length;
  }
  // merge tiny chunks (< 3 KB) into the previous one
  const merged = [];
  for (const c of chunks) {
    const prev = merged[merged.length - 1];
    if (prev && c.end - c.start < 3072) { prev.i1 = c.i1; prev.end = c.end; prev.merged = (prev.merged || 0) + 1; continue; }
    merged.push(c);
  }
  chunks = merged;

  const pref = (name) => { const m = /^[a-z]+|^[A-Z][a-z]+|^[A-Z]+(?![a-z])/.exec(name.replace(/^[_$]+/, '')); return (m ? m[0] : name).toLowerCase(); };
  const lineOf = (off) => src.slice(0, off).split('\n').length;
  const rows = [], json = [];
  chunks.forEach((c, n) => {
    const text = src.slice(c.start, c.end);
    const ss = stmts.slice(c.i0, c.i1 + 1);
    const pf = new Map();
    let fns = 0, load = 0;
    for (const s of ss) {
      if (s.kind === 'FunctionDeclaration') fns++;
      if (!s.names.length) load++;
      for (const nm of s.names) pf.set(pref(nm), (pf.get(pref(nm)) || 0) + s.size / s.names.length);
    }
    const topPf = [...pf.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k}`).join(',');
    const ids = new Map();
    for (const m of text.matchAll(/getElementById\(\s*['"]([\w-]+)['"]\s*\)/g)) ids.set(m[1], (ids.get(m[1]) || 0) + 1);
    const topIds = [...ids.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k).join(',');
    const first = ss.flatMap((s) => s.names).slice(0, 4).join(',');
    const sl = lineOf(c.start), el = lineOf(c.end - 1);
    const title = (c.title || '').slice(0, 70) + (c.merged ? ` (+${c.merged})` : '');
    rows.push(`| ${n} | ${sl}-${el} | ${kb(c.end - c.start)} | ${fns}/${load} | ${title} | ${topPf} | ${topIds} | ${first} |`);
    json.push({ n, start: c.start, end: c.end, sl, el, size: c.end - c.start, title: c.title || '' });
  });

  const R = [];
  R.push('# Main script sections (cut at its own banners, original order)');
  R.push(`chunks: ${chunks.length}; file ${kb(src.length)} KB`);
  R.push('columns: #, lines, KB, functions/load-time statements, banner title, top name prefixes, most used element ids, first declared names');
  R.push('');
  R.push('| # | lines | KB | fn/load | title | prefixes | ids | first names |');
  R.push('|---|---|---|---|---|---|---|---|');
  R.push(...rows);
  fs.writeFileSync(`${OUT}/chunks.md`, R.join('\n') + '\n');
  fs.writeFileSync(`${OUT}/chunks.json`, JSON.stringify(json));
  console.log('chunks', chunks.length);
}

try {
  main();
} catch (e) {
  fs.writeFileSync(`${OUT}/error-chunks.txt`, String((e && e.stack) || e) + '\n');
  console.error(e);
  process.exit(1);
}
