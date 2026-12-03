// Applies the verified staging output (_refactor/stage) onto the real files of THIS branch.
// Safe to run twice: it does nothing if the split is already applied.
import fs from 'node:fs';

const report = fs.readFileSync('_refactor/report-1b.md', 'utf8');
if (!/VERIFY[^\n]*: OK/.test(report)) throw new Error('report-1b.md does not say VERIFY OK; refusing to apply');

const cur = fs.readFileSync('index.html', 'utf8');
if (cur.includes('legacy/css/002-')) {
  console.log('already applied, nothing to do');
  process.exit(0);
}

fs.copyFileSync('_refactor/stage/index.html', 'index.html');
fs.copyFileSync('_refactor/stage/sw.js', 'sw.js');
fs.cpSync('_refactor/stage/legacy', 'legacy', { recursive: true });
fs.rmSync('_refactor/stage', { recursive: true, force: true });
console.log('applied: index.html, sw.js and legacy/ updated');
