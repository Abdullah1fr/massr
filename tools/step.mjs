// Fixes the floating tasmee bar (.qtbar) in desktop mode: it sat at the right edge, under the side rail.
// Appends ONE rule block to legacy/css/013-desktop-quran2.css, refreshes its ?v= hash in the template + sw.js,
// bumps the service worker version and rebuilds index.html (node tools/build.mjs). Nothing is written unless the CSS parses.
import fs from 'node:fs';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';

const OUT = '_refactor';
const FILE = 'legacy/css/013-desktop-quran2.css';
const MARK = '/* qtbar-desktop-fix */';
const ADD = `
${MARK}
/* شريط التسميع العايم: في وضع الكمبيوتر كان لازق يمين الشاشة (direction:rtl بيتجاهل left) فيدخل تحت شريط الصفحات الجانبي. هنا بيتحط جنب الزرار السداسي زي qfab-pill */
html.dev-desktop .qtbar{
  --qtb-left:calc(max(18px, calc((100vw - var(--rail-w) - 1200px) / 2 - 10px)) + 64px);
  left:var(--qtb-left); right:auto;
  width:max(260px, min(440px, calc(100vw - var(--rail-w) - var(--qtb-left) - 18px)));
  max-width:none;
}
@media (max-width:760px){
  html.dev-desktop .qtbar{ --qtb-left:78px; }
}
`;

const sha8 = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 8);

function main() {
  const css = fs.readFileSync(FILE, 'utf8');
  if (css.includes(MARK)) { console.log('already applied, nothing to do'); return; }
  execSync('npm install --prefix /tmp/tools --no-audit --no-fund postcss@8.4.49', { stdio: 'inherit' });
  const postcss = createRequire('/tmp/tools/')('postcss');

  const next = css + (css.endsWith('\n') ? '' : '\n') + ADD;
  postcss.parse(next); // throws if the CSS is not valid
  const url = `${FILE}?v=${sha8(next)}`;

  let tpl = fs.readFileSync('src/index.template.html', 'utf8');
  const re = /legacy\/css\/013-desktop-quran2\.css(\?v=[0-9a-f]+)?(?=")/g;
  const hits = tpl.match(re) || [];
  if (hits.length !== 1) throw new Error(`expected one reference to ${FILE} in the template, found ${hits.length}`);
  tpl = tpl.replace(re, () => url);

  let sw = fs.readFileSync('sw.js', 'utf8');
  const m = /const APP_CODE = (\[[\s\S]*?\]);/.exec(sw);
  if (!m) throw new Error('APP_CODE not found in sw.js');
  const arr = JSON.parse(m[1]);
  const idx = arr.map((x, i) => (x.startsWith(FILE) ? i : -1)).filter((i) => i !== -1);
  if (idx.length !== 1) throw new Error(`expected one APP_CODE entry for ${FILE}, found ${idx.length}`);
  arr[idx[0]] = url;

  // everything verified: write
  fs.writeFileSync(FILE, next);
  fs.writeFileSync('src/index.template.html', tpl);
  execSync('node tools/build.mjs', { stdio: 'inherit' });
  const built = fs.readFileSync('index.html', 'utf8');
  if (!built.includes(url)) throw new Error('new css url missing from the built index.html');

  sw = sw.replace(m[0], () => 'const APP_CODE = ' + JSON.stringify(arr, null, 1) + ';');
  const v = /const VERSION = 'v(\d+)';/.exec(sw);
  sw = sw.replace(v[0], () => `const VERSION = 'v${Number(v[1]) + 1}';`);
  fs.writeFileSync('sw.js', sw);

  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(`${OUT}/qtbar-fix-report.md`, `qtbar desktop fix applied\n- ${url}\n- sw.js VERSION bumped to v${Number(v[1]) + 1}\n`);
  console.log('qtbar fix applied:', url);
}

try {
  main();
} catch (e) {
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(`${OUT}/error-qtbar-fix.txt`, String((e && e.stack) || e) + '\n');
  console.error(e);
  process.exit(1);
}
