// Read-only investigation: where is the splash screen and the "onb-new" class used?
// Writes _refactor/grep.txt (no app file is modified).
import fs from 'node:fs';
import path from 'node:path';

const PATTERNS = ['onb-new', 'webSplashScreen', 'ws_seen', 'web-splash-hidden'];
const files = ['index.html', 'onboarding.js', 'appctl.js', 'social.js', 'universalsearch.js', 'sw.js'];
(function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p); else files.push(p);
  }
})('legacy');

const out = [];
for (const f of files) {
  if (!fs.existsSync(f)) continue;
  const lines = fs.readFileSync(f, 'utf8').split('\n');
  for (const pat of PATTERNS) {
    let n = 0;
    lines.forEach((l, i) => {
      let from = 0, idx;
      while ((idx = l.indexOf(pat, from)) !== -1 && n < 25) {
        out.push(`${f}:${i + 1} [${pat}] ${l.slice(Math.max(0, idx - 90), idx + 160).replace(/\s+/g, ' ')}`);
        from = idx + pat.length; n++;
      }
    });
  }
}
fs.mkdirSync('_refactor', { recursive: true });
fs.writeFileSync('_refactor/grep.txt', out.join('\n') + '\n');
console.log('matches:', out.length);
