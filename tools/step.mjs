// Read-only analysis of the main app script (legacy/js/017-script-inline.js).
// Writes _refactor/report-main-script.md and _refactor/main-statements.tsv. No app file is modified.
import fs from 'node:fs';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';

const OUT = '_refactor';
fs.mkdirSync(OUT, { recursive: true });

function main() {
  // acorn goes to /tmp so nothing is added to the repo
  execSync('npm install --prefix /tmp/acorn --no-audit --no-fund acorn@8.14.0', { stdio: 'inherit' });
  const acorn = createRequire('/tmp/acorn/')('acorn');

  const FILE = 'legacy/js/017-script-inline.js';
  const src = fs.readFileSync(FILE, 'utf8');
  const comments = [];
  const ast = acorn.parse(src, {
    ecmaVersion: 'latest', sourceType: 'script', locations: true, allowReturnOutsideFunction: true,
    onComment: (block, text, start, end, sl) => { if (/[=\-\u2500\u2501#*~]{4,}/.test(text)) comments.push({ line: sl.line, text: text.trim().replace(/\s+/g, ' ').slice(0, 110) }); },
  });

  const kb = (n) => (n / 1024).toFixed(1) + ' KB';
  const rows = [];
  const types = {};
  const declNames = (n) => {
    if (n.type === 'FunctionDeclaration' || n.type === 'ClassDeclaration') return [n.id.name];
    if (n.type === 'VariableDeclaration') return n.declarations.flatMap((d) => (d.id.type === 'Identifier' ? [d.id.name] : [d.id.type]));
    return [];
  };
  const snippet = (n) => src.slice(n.start, Math.min(n.end, n.start + 90)).replace(/\s+/g, ' ');
  let directive = '';
  for (const n of ast.body) {
    const names = declNames(n);
    const kind = n.type === 'ExpressionStatement' && n.directive ? 'Directive' : n.type;
    if (kind === 'Directive') directive = n.directive;
    types[kind] = (types[kind] || 0) + 1;
    rows.push({ kind, names, size: n.end - n.start, l1: n.loc.start.line, l2: n.loc.end.line, snip: names.length ? names.join(',').slice(0, 80) : snippet(n) });
  }
  fs.writeFileSync(`${OUT}/main-statements.tsv`, ['lines\tsize\tkind\tname_or_start'].concat(rows.map((r) => `${r.l1}-${r.l2}\t${r.size}\t${r.kind}\t${r.snip}`)).join('\n') + '\n');

  // group by name prefix (first camelCase word)
  const pref = (name) => { const m = /^[a-z]+|^[A-Z][a-z]+|^[A-Z]+(?![a-z])/.exec(name.replace(/^[_$]+/, '')); return (m ? m[0] : name).toLowerCase(); };
  const groups = new Map();
  for (const r of rows) for (const nm of r.names) {
    if (!/^[A-Za-z_$]/.test(nm)) continue;
    const p = pref(nm);
    const g = groups.get(p) || { n: 0, bytes: 0, l1: 1e9, l2: 0, runs: 0, last: -9, sample: [] };
    g.n++; g.bytes += r.size / r.names.length; g.l1 = Math.min(g.l1, r.l1); g.l2 = Math.max(g.l2, r.l2);
    if (r.l1 - g.last > 120) g.runs++;
    g.last = r.l2;
    if (g.sample.length < 4) g.sample.push(nm);
    groups.set(p, g);
  }
  const top = [...groups.entries()].sort((a, b) => b[1].bytes - a[1].bytes).slice(0, 60);

  const R = [];
  R.push('# Main script analysis');
  R.push('');
  R.push(`file: ${FILE}, ${kb(src.length)}, ${src.split('\n').length} lines`);
  R.push(`directive: ${directive || '(none)'}`);
  R.push(`top-level statements: ${rows.length} -> ` + Object.entries(types).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}:${v}`).join(', '));
  R.push('');
  R.push('## Top-level name groups (first camelCase word), by size');
  R.push('| prefix | decls | size | first line | last line | scattered runs | samples |');
  R.push('|---|---|---|---|---|---|---|');
  for (const [p, g] of top) R.push(`| ${p} | ${g.n} | ${kb(g.bytes)} | ${g.l1} | ${g.l2} | ${g.runs} | ${g.sample.join(', ')} |`);
  R.push('');
  R.push('## Load-time statements bigger than 1.5 KB (run immediately, not just declarations)');
  for (const r of rows) if (!r.names.length && r.kind !== 'Directive' && r.size > 1536) R.push(`- lines ${r.l1}-${r.l2} ${kb(r.size)} ${r.kind}: ${r.snip}`);
  R.push('');
  const small = rows.filter((r) => !r.names.length && r.kind !== 'Directive' && r.size <= 1536).length;
  R.push(`(plus ${small} smaller load-time statements)`);
  R.push('');
  R.push('## Biggest single declarations');
  for (const r of rows.filter((x) => x.names.length).sort((a, b) => b.size - a.size).slice(0, 40)) R.push(`- lines ${r.l1}-${r.l2} ${kb(r.size)} ${r.kind}: ${r.snip}`);
  R.push('');
  R.push(`## Comment banners (${comments.length})`);
  for (const c of comments.slice(0, 400)) R.push(`- line ${c.line}: ${c.text}`);
  fs.writeFileSync(`${OUT}/report-main-script.md`, R.join('\n') + '\n');
  console.log('ok');
}

try {
  main();
} catch (e) {
  fs.writeFileSync(`${OUT}/error-main-script.txt`, String((e && e.stack) || e) + '\n');
  console.error(e);
  process.exit(1);
}
