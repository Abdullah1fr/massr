// Phase 1 helper (staging only): reads index.html, NEVER modifies it.
// Writes a structure report and the inline <style>/<script> blocks (same order)
// into _refactor/, then proves that rebuilding them gives back index.html exactly.
import fs from 'node:fs';
import crypto from 'node:crypto';

const OUT = '_refactor';
const EXREL = '_refactor/extracted';

function main() {
  fs.mkdirSync(`${EXREL}/css`, { recursive: true });
  fs.mkdirSync(`${EXREL}/js`, { recursive: true });

  const buf = fs.readFileSync('index.html');
  const html = buf.toString('utf8');
  if (!Buffer.from(html, 'utf8').equals(buf)) throw new Error('index.html is not clean UTF-8; aborting');
  const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');

  // line lookup
  const nl = [];
  for (let i = html.indexOf('\n'); i !== -1; i = html.indexOf('\n', i + 1)) nl.push(i);
  const lineAt = (off) => {
    let lo = 0, hi = nl.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (nl[mid] < off) lo = mid + 1; else hi = mid; }
    return lo + 1;
  };

  // single pass: comments and whole script/style blocks, leftmost match wins
  const re = /<!--[\s\S]*?-->|<script\b([^>]*)>([\s\S]*?)<\/script\s*>|<style\b([^>]*)>([\s\S]*?)<\/style\s*>/gi;
  const JS_OK = /^(text\/javascript|application\/javascript|module)?$/i;
  const blocks = [];
  const kept = [];
  const tpl = [];
  let last = 0, nJs = 0, nCss = 0, m;

  while ((m = re.exec(html))) {
    const full = m[0];
    if (full.startsWith('<!--')) continue;
    const start = m.index;
    const isScript = /^<script/i.test(full);
    const attrs = (isScript ? m[1] : m[3]) || '';
    const body = isScript ? m[2] : m[4];
    const typeM = /\btype\s*=\s*["']?([^"'\s>]+)/i.exec(attrs);
    const type = typeM ? typeM[1] : '';
    const hasSrc = /\bsrc\s*=/i.test(attrs);
    const hasId = /\bid\s*=/i.test(attrs);
    const open = full.slice(0, full.indexOf('>') + 1);
    const close = full.slice(open.length + body.length);

    let why = '';
    if (body.trim() === '') why = hasSrc ? 'external src' : 'empty';
    else if (hasSrc) why = 'external src';
    else if (isScript && !JS_OK.test(type)) why = 'type=' + type;
    else if (isScript && hasId) why = 'has id attribute';
    else if (!isScript && attrs.trim() !== '') why = 'style has attributes: ' + attrs.trim().slice(0, 60);
    if (why) {
      kept.push({ kind: isScript ? 'script' : 'style', line: lineAt(start), size: full.length, attrs: attrs.trim().slice(0, 100), why });
      continue;
    }

    const n = isScript ? ++nJs : ++nCss;
    const id = String(n).padStart(3, '0');
    const rel = isScript ? `js/inline-${id}.js` : `css/inline-${id}.css`;
    fs.writeFileSync(`${EXREL}/${rel}`, body);
    // inline scripts ignore defer/async; external ones do not, so drop them to keep behaviour identical
    const cleaned = attrs.replace(/\s+(?:defer|async)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?(?=\s|$)/gi, '');
    const tag = isScript
      ? `<script${cleaned} src="${EXREL}/${rel}"></script>`
      : `<link rel="stylesheet" href="${EXREL}/${rel}">`;
    tpl.push(html.slice(last, start), tag);
    last = start + full.length;
    blocks.push({
      rel, kind: isScript ? 'script' : 'style', tag, open, close,
      startLine: lineAt(start), endLine: lineAt(start + full.length - 1),
      size: body.length, lines: body.split('\n').length,
      funcs: isScript ? (body.match(/\bfunction\s+[A-Za-z_$][\w$]*/g) || []).length : 0,
      attrs: attrs.trim(),
    });
  }
  tpl.push(html.slice(last));
  const template = tpl.join('');
  fs.writeFileSync(`${OUT}/index.template.html`, template);
  fs.writeFileSync(`${OUT}/manifest.json`, JSON.stringify(blocks.map(({ rel, kind, startLine, endLine, size, attrs }) => ({ rel, kind, startLine, endLine, size, attrs })), null, 1));

  // verification: rebuild from files on disk and compare with the original
  const problems = [];
  let rebuilt = template;
  for (const b of blocks) {
    const i = template.indexOf(b.tag);
    if (i === -1 || i !== template.lastIndexOf(b.tag)) { problems.push('placeholder not unique: ' + b.rel); continue; }
    const content = fs.readFileSync(`${EXREL}/${b.rel}`, 'utf8');
    rebuilt = rebuilt.replace(b.tag, () => b.open + content + b.close);
  }
  const same = problems.length === 0 && rebuilt === html;

  // ---- report ----
  const kb = (n) => (n / 1024).toFixed(1) + ' KB';
  const R = [];
  R.push('# Phase 1 report: index.html structure');
  R.push('');
  R.push(`VERIFY (rebuild == original, byte for byte): ${same ? 'OK' : 'FAILED'}`);
  if (problems.length) R.push('Problems: ' + problems.join('; '));
  R.push(`original sha256: ${sha(html)}`);
  R.push(`rebuilt  sha256: ${sha(rebuilt)}`);
  R.push(`size: ${kb(buf.length)}, lines: ${nl.length + 1}`);
  R.push(`inline style blocks extracted: ${nCss}, inline script blocks extracted: ${nJs}, kept inline: ${kept.length}`);
  R.push('');
  R.push('## Extracted blocks (document order)');
  R.push('| file | kind | lines | size | functions | attrs |');
  R.push('|---|---|---|---|---|---|');
  for (const b of blocks) R.push(`| ${b.rel} | ${b.kind} | ${b.startLine}-${b.endLine} | ${kb(b.size)} | ${b.funcs} | ${b.attrs} |`);
  R.push('');
  R.push('## Blocks kept inline (not extracted)');
  for (const k of kept) R.push(`- line ${k.line}: ${k.kind}, ${kb(k.size)}, reason: ${k.why}${k.attrs ? ', attrs: ' + k.attrs : ''}`);
  R.push('');

  const allLines = html.split('\n');
  const big = [];
  allLines.forEach((l, i) => { if (l.length > 100000) big.push({ line: i + 1, len: l.length, head: l.slice(0, 100).replace(/\s+/g, ' ') }); });
  big.sort((a, b) => b.len - a.len);
  R.push('## Very long lines (> 100 KB), likely embedded data');
  for (const b of big.slice(0, 15)) R.push(`- line ${b.line}: ${kb(b.len)} starts with: ${b.head}`);
  R.push('');

  const uris = [];
  const reUri = /data:([a-z]+\/[a-z0-9.+-]+);base64,[A-Za-z0-9+\/=]{2000,}/gi;
  let u;
  while ((u = reUri.exec(html))) uris.push({ mime: u[1], size: u[0].length, line: lineAt(u.index) });
  const byMime = {};
  for (const x of uris) { byMime[x.mime] = byMime[x.mime] || { n: 0, size: 0 }; byMime[x.mime].n++; byMime[x.mime].size += x.size; }
  R.push('## Embedded base64 data (> 2 KB each)');
  for (const [mime, v] of Object.entries(byMime)) R.push(`- ${mime}: ${v.n} items, ${kb(v.size)} total`);
  uris.sort((a, b) => b.size - a.size);
  for (const x of uris.slice(0, 10)) R.push(`  - line ${x.line}: ${x.mime}, ${kb(x.size)}`);
  R.push('');

  R.push('## Section/page/tab/view/screen ids (line)');
  const reId = /\bid=["']((?:section|page|tab|view|screen)-[^"']+)["']/g;
  let c = 0, s;
  while ((s = reId.exec(html)) && c < 200) { R.push(`- ${s[1]} (line ${lineAt(s.index)})`); c++; }
  R.push('');

  const count = (r) => (html.match(r) || []).length;
  R.push('## Misc counts');
  R.push(`- id attributes: ${count(/\bid=["']/g)}`);
  R.push(`- onclick/onchange/oninput handlers: ${count(/\bon(?:click|change|input)=/g)}`);
  R.push(`- inline style="" attributes: ${count(/\sstyle="/g)}`);
  R.push(`- emoji characters: ${count(/\p{Extended_Pictographic}/gu)}`);
  fs.writeFileSync(`${OUT}/report.md`, R.join('\n') + '\n');

  if (!same) throw new Error('verification failed, see ' + OUT + '/report.md');
}

try {
  main();
} catch (e) {
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(`${OUT}/error.txt`, String((e && e.stack) || e) + '\n');
  console.error(e);
  process.exit(1);
}
