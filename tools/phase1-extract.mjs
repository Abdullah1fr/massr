// Phase 1b (staging only): reads index.html + sw.js, NEVER modifies them.
// Writes a proposed split tree into _refactor/stage/ and a report into _refactor/report-1b.md.
// Rule: behaviour must stay identical, so every block is extracted only when it is provably safe,
// and the result is verified by rebuilding the original index.html byte for byte.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';

const OUT = '_refactor';
const STAGE = `${OUT}/stage`;
const MIN_SIZE = 1024; // smaller blocks stay inline (not worth an extra request)
const ESC = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
const kb = (n) => (n / 1024).toFixed(1) + ' KB';
const READ = '(?:textContent|innerHTML|innerText|outerHTML|text|sheet|firstChild|lastChild|childNodes|nodeValue|children)';

function walk(dir, acc) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (['.git', 'node_modules', '_refactor', 'tools', '.github'].includes(e.name)) continue;
      if (/^(models|ort)$/.test(e.name)) continue;
      walk(p, acc);
    } else if (/\.(js|html|css)$/.test(e.name) && !/\.min\.js$/.test(e.name) && p !== 'index.html') {
      if (fs.statSync(p).size < 3e6) acc.push(p);
    }
  }
}

function analyzeId(id, corpus) {
  const re = new RegExp('(["\'`])#?' + ESC(id) + '(?![\\w$-])', 'g');
  let m, refs = 0, reads = false;
  const samples = [];
  while ((m = re.exec(corpus))) {
    const pre = corpus.slice(Math.max(0, m.index - 12), m.index);
    if (/\bid\s*=\s*$/.test(pre)) continue; // the tag's own id attribute
    refs++;
    if (samples.length < 2) samples.push(corpus.slice(Math.max(0, m.index - 60), m.index + 100).replace(/\s+/g, ' '));
    const after = corpus.slice(m.index, m.index + 160);
    if (new RegExp('^[^;\\n]{0,80}?\\)\\s*(?:\\?\\.|\\.)\\s*' + READ + '\\b').test(after)) reads = true;
    const pre2 = corpus.slice(Math.max(0, m.index - 100), m.index);
    const vmatch = /([\w$]+)\s*=\s*[\w$.]*\.(?:getElementById|querySelector)\(\s*$/.exec(pre2);
    if (vmatch) {
      const win = corpus.slice(m.index, m.index + 600);
      if (new RegExp('\\b' + ESC(vmatch[1]) + '\\s*(?:\\?\\.|\\.)\\s*' + READ + '\\b').test(win)) reads = true;
    }
  }
  return { refs, reads, samples };
}

function main() {
  fs.rmSync(STAGE, { recursive: true, force: true });
  for (const old of ['extracted', 'index.template.html', 'manifest.json']) fs.rmSync(`${OUT}/${old}`, { recursive: true, force: true });
  fs.mkdirSync(`${STAGE}/legacy/css`, { recursive: true });
  fs.mkdirSync(`${STAGE}/legacy/js/data`, { recursive: true });

  const buf = fs.readFileSync('index.html');
  const html = buf.toString('utf8');
  if (!Buffer.from(html, 'utf8').equals(buf)) throw new Error('index.html is not clean UTF-8; aborting');

  const files = [];
  walk('.', files);
  const corpus = html + '\n' + files.map((f) => fs.readFileSync(f, 'utf8')).join('\n');

  const nl = [];
  for (let i = html.indexOf('\n'); i !== -1; i = html.indexOf('\n', i + 1)) nl.push(i);
  const lineAt = (off) => {
    let lo = 0, hi = nl.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (nl[mid] < off) lo = mid + 1; else hi = mid; }
    return lo + 1;
  };

  const re = /<!--[\s\S]*?-->|<script\b([^>]*)>([\s\S]*?)<\/script\s*>|<style\b([^>]*)>([\s\S]*?)<\/style\s*>/gi;
  const JS_OK = /^(text\/javascript|application\/javascript|module)?$/i;
  const blocks = [], kept = [], tpl = [], notes = [];
  let last = 0, seq = 0, m;
  let dataMove = null;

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
    const idM = /\bid\s*=\s*["']([^"']+)["']/i.exec(attrs);
    const id = idM ? idM[1] : '';
    const open = full.slice(0, full.indexOf('>') + 1);
    const close = full.slice(open.length + body.length);
    const line = lineAt(start);

    let why = '';
    let info = null;
    if (body.trim() === '') why = hasSrc ? 'external src' : 'empty';
    else if (hasSrc) why = 'external src';
    else if (isScript && !JS_OK.test(type)) why = 'type=' + type;
    else if (isScript) {
      const rest = attrs.replace(/\bid\s*=\s*["'][^"']*["']/i, '').replace(/\btype\s*=\s*["']?[^"'\s>]+["']?/i, '').replace(/\b(?:defer|async)\b/gi, '').trim();
      if (rest) why = 'other attributes: ' + rest.slice(0, 60);
      else if (/document\.currentScript|document\.write\s*\(/.test(body)) why = 'uses currentScript/document.write';
    } else {
      const rest = attrs.replace(/\bid\s*=\s*["'][^"']*["']/i, '').trim();
      if (rest) why = 'style other attributes: ' + rest.slice(0, 60);
    }
    if (!why && body.length < MIN_SIZE) why = 'small (< 1 KB), kept inline';
    if (id) {
      info = analyzeId(id, corpus);
      if (!why && info.reads) why = 'code reads/changes its content via its id';
    }
    if (why) {
      kept.push({ kind: isScript ? 'script' : 'style', line, size: full.length, id, why, info });
      continue;
    }

    seq++;
    const nn = String(seq).padStart(3, '0');
    const base = nn + '-' + (id ? id.replace(/[^\w.-]/g, '_') : (isScript ? 'script' : 'style') + '-inline');
    let content = body;
    let prefixTag = '';
    let split = null;
    if (isScript) {
      const mm = /^[ \t]*const QURAN_OFFLINE_DATA\s*=/m.exec(body);
      if (mm && !dataMove) {
        const ls = mm.index;
        let le = body.indexOf('\n', ls);
        if (le === -1) le = body.length;
        const text = body.slice(ls, le);
        const decls = (corpus.match(/\b(?:const|let|var|function|class)\s+QURAN_OFFLINE_DATA\b/g) || []).length;
        let okMove = true;
        if (!/;\s*$/.test(text)) { notes.push('QURAN_OFFLINE_DATA line does not end with ";": not moved'); okMove = false; }
        if (decls !== 1) { notes.push('QURAN_OFFLINE_DATA is declared ' + decls + ' times: not moved'); okMove = false; }
        if (okMove) { try { new vm.Script(text); } catch (e) { notes.push('QURAN_OFFLINE_DATA line is not a complete statement: not moved'); okMove = false; } }
        if (okMove) {
          content = body.slice(0, ls) + body.slice(le);
          split = { offset: ls, text };
          const dh = sha256(text).slice(0, 8);
          dataMove = { rel: 'legacy/js/data/quran-offline-data.js', text, hash: dh, line: lineAt(start + open.length + ls), indent: (/^[ \t]*/.exec(text) || [''])[0].length, before: body.slice(Math.max(0, ls - 120), ls).replace(/\s+/g, ' '), after: body.slice(le, le + 120).replace(/\s+/g, ' ') };
          fs.writeFileSync(`${STAGE}/${dataMove.rel}`, text);
          prefixTag = `<script src="${dataMove.rel}?v=${dh}"></script>`;
        }
      }
    }
    const rel = (isScript ? 'legacy/js/' : 'legacy/css/') + base + (isScript ? '.js' : '.css');
    fs.writeFileSync(`${STAGE}/${rel}`, content);
    const hash = sha256(content).slice(0, 8);
    const cleaned = attrs.replace(/\s+(?:defer|async)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?(?=\s|$)/gi, '');
    const a = attrs.trim() ? ' ' + attrs.trim() : '';
    const tag = prefixTag + (isScript
      ? `<script${cleaned} src="${rel}?v=${hash}"></script>`
      : `<link rel="stylesheet"${a} href="${rel}?v=${hash}">`);
    tpl.push(html.slice(last, start), tag);
    last = start + full.length;
    blocks.push({ rel, url: `${rel}?v=${hash}`, kind: isScript ? 'script' : 'style', id, tag, open, close, startLine: line, endLine: lineAt(start + full.length - 1), size: body.length, split, info, isScript });
  }
  tpl.push(html.slice(last));
  const template = tpl.join('');
  fs.writeFileSync(`${STAGE}/index.html`, template);

  // ---- sw.js (staged copy): bump version and precache the new files ----
  let sw = fs.readFileSync('sw.js', 'utf8');
  const rep1 = (s, a, b) => { const i = s.indexOf(a); if (i === -1 || i !== s.lastIndexOf(a)) throw new Error('sw.js anchor not unique/found: ' + a.slice(0, 40)); return s.replace(a, () => b); };
  const allUrls = blocks.map((b) => b.url).concat(dataMove ? [`${dataMove.rel}?v=${dataMove.hash}`] : []);
  sw = rep1(sw, "const VERSION = 'v82';", "const VERSION = 'v83';");
  sw = rep1(sw, "const COACH_CODE = [", "/* ملفات التطبيق المستخرجة من index.html: بتتخزّن مع التطبيق عشان يفتح أوفلاين */\nconst APP_CODE = " + JSON.stringify(allUrls, null, 1) + ";\nconst COACH_CODE = [");
  sw = rep1(sw, "ASR_CODE.concat(COACH_CODE)", "ASR_CODE.concat(COACH_CODE, APP_CODE)");
  fs.writeFileSync(`${STAGE}/sw.js`, sw);

  // ---- verification ----
  const problems = [];
  let rebuilt = template;
  for (const b of blocks) {
    const i = template.indexOf(b.tag);
    if (i === -1 || i !== template.lastIndexOf(b.tag)) { problems.push('placeholder not unique: ' + b.rel); continue; }
    let content = fs.readFileSync(`${STAGE}/${b.rel}`, 'utf8');
    if (b.split) {
      const data = fs.readFileSync(`${STAGE}/${dataMove.rel}`, 'utf8');
      content = content.slice(0, b.split.offset) + data + content.slice(b.split.offset);
    }
    rebuilt = rebuilt.replace(b.tag, () => b.open + content + b.close);
    if (b.isScript && !/module/i.test(b.open)) {
      try { new vm.Script(fs.readFileSync(`${STAGE}/${b.rel}`, 'utf8')); } catch (e) { problems.push('syntax error in ' + b.rel + ': ' + e.message); }
    }
  }
  const same = problems.length === 0 && rebuilt === html;

  // ---- report ----
  const R = [];
  R.push('# Phase 1b report (staging, nothing applied)');
  R.push('');
  R.push(`VERIFY (rebuild == original index.html, byte for byte, plus syntax check of extracted JS): ${same ? 'OK' : 'FAILED'}`);
  if (problems.length) R.push('Problems: ' + problems.join(' | '));
  R.push(`original: ${kb(buf.length)}, staged index.html: ${kb(Buffer.byteLength(template))}`);
  R.push(`extracted blocks: ${blocks.length}, kept inline: ${kept.length}`);
  R.push('');
  if (dataMove) {
    R.push('## Data moved out of the main script');
    R.push(`- QURAN_OFFLINE_DATA: ${kb(dataMove.text.length)} -> ${dataMove.rel} (original line ${dataMove.line}, indent ${dataMove.indent})`);
    R.push('  - context before: ' + dataMove.before);
    R.push('  - context after: ' + dataMove.after);
  }
  for (const n of notes) R.push('- NOTE: ' + n);
  R.push('');
  R.push('## Extracted (document order)');
  R.push('| file | lines in index.html | size | id | refs to id |');
  R.push('|---|---|---|---|---|');
  for (const b of blocks) R.push(`| ${b.rel} | ${b.startLine}-${b.endLine} | ${kb(b.size)} | ${b.id} | ${b.info ? b.info.refs : ''} |`);
  R.push('');
  R.push('## Kept inline');
  for (const k of kept) {
    R.push(`- line ${k.line}: ${k.kind} ${kb(k.size)} ${k.id ? 'id=' + k.id : ''} -> ${k.why}${k.info ? ' (refs: ' + k.info.refs + ')' : ''}`);
    if (k.info && k.info.reads) for (const s of k.info.samples) R.push('    - ' + s);
  }
  R.push('');
  R.push('## Sample references for extracted blocks that have an id');
  for (const b of blocks) if (b.info && b.info.refs) { R.push(`- ${b.id} (${b.info.refs}):`); for (const s of b.info.samples) R.push('    - ' + s); }
  R.push('');

  const counts = {};
  const reFn = /^[ \t]*(?:async\s+)?function\s+([\w$]+)\s*\(/gm;
  let f;
  while ((f = reFn.exec(html))) counts[f[1]] = (counts[f[1]] || 0) + 1;
  const dups = Object.entries(counts).filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]);
  R.push(`## Function names declared more than once in index.html (cleanup phase input): ${dups.length}`);
  for (const [n, c] of dups.slice(0, 80)) R.push(`- ${n}: ${c}`);
  fs.writeFileSync(`${OUT}/report-1b.md`, R.join('\n') + '\n');

  if (!same) throw new Error('verification failed, see ' + OUT + '/report-1b.md');
}

try {
  main();
} catch (e) {
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(`${OUT}/error.txt`, String((e && e.stack) || e) + '\n');
  console.error(e);
  process.exit(1);
}
