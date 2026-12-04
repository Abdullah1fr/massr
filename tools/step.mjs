// Splits the two big CSS files per feature and moves the small ones next to their page.
// Order is preserved (same cascade). Nothing is written unless the pieces glue back to the originals
// and every piece is valid CSS on its own. index.html is rebuilt from src/index.template.html.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';

const OUT = '_refactor';
const DIR = 'legacy/css/';

// source file -> [[first line of the piece, target file], ...]  (a piece runs until the next cut)
const PLAN = {
  '002-style-inline.css': [
    [1, 'core/styles/base.css'],
    [863, 'pages/more/ai-coach/chat/chat.css'],
    [1591, 'pages/tasks/smart-priority/smart-priority.css'],
    [2069, 'pages/tasks/pickers/pickers.css'],
    [2414, 'pages/notes/audio/audio.css'],
    [2510, 'pages/notes/image-editor/image-editor.css'],
  ],
  '003-style-inline.css': [[1, 'core/splash/splash.css']],
  '004-style-inline.css': [[1, 'pages/reports/reports.css']],
  '005-style-inline.css': [[1, 'pages/reports/tabs/tabs.css']],
  '006-style-inline.css': [
    [1, 'pages/more/settings/settings.css'],
    [208, 'pages/more/quran/assets/quran-vars.css'],
    [245, 'pages/more/quran/quran.css'],
    [616, 'pages/more/quran/tasmee/tasmee.css'],
    [664, 'pages/more/quran/panels.css'],
  ],
};

const sha8 = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 8);
const kb = (n) => (n / 1024).toFixed(1);
const clean = (t) => t.replace(/[=\-\u2500\u2501#*~]{3,}/g, ' ').replace(/\s+/g, ' ').trim();

function main() {
  if (fs.existsSync('core/splash/splash.css')) { console.log('already applied, nothing to do'); return; }
  execSync('npm install --prefix /tmp/tools --no-audit --no-fund postcss@8.4.49', { stdio: 'inherit' });
  const postcss = createRequire('/tmp/tools/')('postcss');

  let tpl = fs.readFileSync('src/index.template.html', 'utf8');
  let sw = fs.readFileSync('sw.js', 'utf8');
  const m = /const APP_CODE = (\[[\s\S]*?\]);/.exec(sw);
  if (!m) throw new Error('APP_CODE not found in sw.js');
  const arr = JSON.parse(m[1]);

  const written = [];
  const toWrite = [];
  for (const [name, cuts] of Object.entries(PLAN)) {
    const src = fs.readFileSync(DIR + name, 'utf8');
    const nodes = postcss.parse(src).nodes;
    const pieces = [];
    cuts.forEach(([line, file], k) => {
      if (k === 0) { pieces.push({ file, offset: 0 }); return; }
      let i = nodes.findIndex((n) => n.source.start.line === line);
      if (i === -1) throw new Error(`${name}: no top-level node starts at line ${line} (${file})`);
      while (i > 0 && nodes[i - 1].type === 'comment') i--;
      pieces.push({ file, offset: nodes[i].source.start.offset });
    });
    for (let k = 1; k < pieces.length; k++) if (pieces[k].offset <= pieces[k - 1].offset) throw new Error(`${name}: cuts out of order at ${pieces[k].file}`);
    pieces.forEach((p, k) => { p.end = k + 1 < pieces.length ? pieces[k + 1].offset : src.length; p.body = src.slice(p.offset, p.end); });
    if (pieces.map((p) => p.body).join('') !== src) throw new Error(`${name}: pieces do not rebuild the original`);
    for (const p of pieces) {
      try { postcss.parse(p.body); } catch (e) { throw new Error(`${name}: piece ${p.file} is not valid CSS: ${e.message}`); }
      const first = postcss.parse(p.body).nodes[0];
      p.title = first && first.type === 'comment' ? clean(first.text).slice(0, 90) : '';
    }
    // template link tag for this source file
    const re = new RegExp(`<link rel="stylesheet" href="legacy/css/${name.replace(/\./g, '\\.')}\\?v=[0-9a-f]{8}">`, 'g');
    const hits = tpl.match(re) || [];
    if (hits.length !== 1) throw new Error(`${name}: expected one <link> in the template, found ${hits.length}`);
    const urls = [];
    for (const p of pieces) {
      const content = `/* ${p.file}${p.title ? ' — ' + p.title.replace(/\*\//g, '* /') : ''} */\n` + p.body;
      p.url = `${p.file}?v=${sha8(content)}`;
      toWrite.push({ file: p.file, content });
      written.push({ file: p.file, size: content.length, title: p.title });
      urls.push(p.url);
    }
    tpl = tpl.replace(re, () => urls.map((u) => `<link rel="stylesheet" href="${u}">`).join('\n'));
    const at = arr.findIndex((x) => x.startsWith(DIR + name));
    if (at === -1) throw new Error(`${name}: entry not found in APP_CODE`);
    arr.splice(at, 1, ...urls);
  }
  const files = toWrite.map((w) => w.file);
  if (new Set(files).size !== files.length) throw new Error('duplicate target file');

  // everything verified: write
  for (const w of toWrite) { fs.mkdirSync(path.dirname(w.file), { recursive: true }); fs.writeFileSync(w.file, w.content); }
  for (const name of Object.keys(PLAN)) fs.rmSync(DIR + name);
  fs.writeFileSync('src/index.template.html', tpl);
  execSync('node tools/build.mjs', { stdio: 'inherit' });
  const built = fs.readFileSync('index.html', 'utf8');
  if (/legacy\/css\/00[2-6]-/.test(built)) throw new Error('old css links still present in index.html');

  sw = sw.replace(m[0], () => 'const APP_CODE = ' + JSON.stringify(arr, null, 1) + ';');
  const v = /const VERSION = 'v(\d+)';/.exec(sw);
  sw = sw.replace(v[0], () => `const VERSION = 'v${Number(v[1]) + 1}';`);
  fs.writeFileSync('sw.js', sw);

  let map = fs.readFileSync('PROJECT_MAP.md', 'utf8');
  map += '\n## ملفات CSS\n\nبتتحمّل بنفس الترتيب الأصلي (ترتيب الـ CSS مهم، فسيبه زي ما هو في index.html).\n\n| الملف | الحجم (KB) | بيعمل إيه |\n|---|---|---|\n';
  for (const w of written) map += `| ${w.file} | ${kb(w.size)} | ${w.title} |\n`;
  map += '\nملفات legacy/css/ الباقية دي ترقيعات وبيانات مضمّنة (خطوط وصور) هتتدمج أو تتنقل في مرحلة التنظيف.\n';
  fs.writeFileSync('PROJECT_MAP.md', map);
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(`${OUT}/css-split-report.md`, 'verified: pieces rebuild the original CSS files, each piece parses on its own\n' + written.map((w) => `- ${w.file} ${kb(w.size)} KB ${w.title}`).join('\n') + '\n');
  console.log('css split into', written.length, 'files');
}

try {
  main();
} catch (e) {
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(`${OUT}/error-css-split.txt`, String((e && e.stack) || e) + '\n');
  console.error(e);
  process.exit(1);
}
