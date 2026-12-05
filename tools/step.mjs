// Step 7 — AI coach chat footer UI on mobile: the "requests left" counter and the scroll-to-latest arrow.
// Problem (seen on the preview, 5 Dec): #aiRequestCounter was an absolutely positioned pill floating 26px above the input card
// (legacy/css/024-aiPolish.css), so it sat on top of the last message and next to the arrow (#aiJumpLatest, 12px above the card), overlapping it.
// Its text "الطلبات المتبقية: 1498 / 1500" also renders right-to-left as "1500 / 1498" (looks like 1500 left out of 1498).
// Fix:
//  - legacy/css/033-aiInchatCss.css (block appended at the end, marker ui-chat-footer-fix):
//      mobile: the counter is a quiet centred caption UNDER the input card (in the flow, no pill, hidden while recording)
//      arrow: 38px glass circle with a real chevron icon instead of the "↓" glyph, a bit more air above the card
//  - pages/more/ai-coach/chat/chat.js: counter text is now "الطلبات المتبقية: 1498 من 1500" (reads correctly in RTL)
// Then: new ?v= hashes in src/index.template.html and APP_CODE in sw.js (+ VERSION+1), index.html rebuilt.
// Desktop (html.dev-desktop) keeps its own counter rules untouched.
// Nothing is written unless every check passes (a failing check exits with code 1, so the workflow stops before commit and deploy).
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';

const OUT = '_refactor';
const CSS = 'legacy/css/033-aiInchatCss.css';
const JS = 'pages/more/ai-coach/chat/chat.js';
const MARK = 'ui-chat-footer-fix';
const OLD_TXT = '${AI_REQUEST_LIMIT - aiUsageCount} / ${AI_REQUEST_LIMIT}';
const NEW_TXT = '${AI_REQUEST_LIMIT - aiUsageCount} من ${AI_REQUEST_LIMIT}';
const sha8 = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 8);
const must = (cond, msg) => { if (!cond) throw new Error(msg); };
const count = (s, sub) => s.split(sub).length - 1;

const MASK = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 5v14M6 13l6 6 6-6'/%3E%3C/svg%3E")`;
const BLOCK = [
  `/* ${MARK}: عدّاد الطلبات المتبقية تحت خانة الكتابة (مش فوق الرسايل) + سهم النزول لآخر الرسايل بشكل أنظف */`,
  `html:not(.dev-desktop) #aiRequestCounter{position:static;margin:-2px 0 0;padding:0 8px;background:none;border:0;border-radius:0;box-shadow:none;opacity:.72;font-size:.68rem;line-height:1.5;text-align:center;color:var(--text-secondary);pointer-events:none}`,
  `html:not(.dev-desktop) .ai-chat-bottom-bar.recording #aiRequestCounter{display:none}`,
  `html #aiJumpLatest{width:38px;height:38px;margin-bottom:4px;font-size:0;color:var(--text-primary);background:color-mix(in srgb,var(--card-bg) 90%,transparent);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);box-shadow:0 6px 18px rgba(0,0,0,.2)}`,
  `html #aiJumpLatest::before{content:"";display:block;width:18px;height:18px;background:currentColor;-webkit-mask:${MASK} center/contain no-repeat;mask:${MASK} center/contain no-repeat}`,
  `html #aiJumpLatest.on:active{transform:translateX(-50%) scale(.92)}`
].join('\n');

function scan(dir, hits) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['.git', 'node_modules', '_refactor', 'models'].includes(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { scan(p, hits); continue; }
    if (!(p.endsWith('.js') || p.endsWith('.css') || p.endsWith('.html')) || p === 'index.html' || fs.statSync(p).size > 3000000) continue;
    const t = fs.readFileSync(p, 'utf8');
    for (const k of ['aiRequestCounter', 'الطلبات المتبقية', 'aiJumpLatest']) if (t.includes(k)) hits.push(p + ' : ' + k);
  }
}
function tagRe(file) { return new RegExp('((?:src|href)=")' + file.split('.').join('[.]') + '(?:[?]v=[0-9a-f]+)?(")', 'g'); }

async function main() {
  must(fs.existsSync(CSS) && fs.existsSync(JS), 'missing ' + CSS + ' or ' + JS);
  const css = fs.readFileSync(CSS, 'utf8');
  const js = fs.readFileSync(JS, 'utf8');
  if (css.includes(MARK) && js.includes(NEW_TXT)) { console.log('already applied, nothing to do'); return; }
  must(!css.includes(MARK), 'css block is already there but chat.js is not updated: check by hand');
  must(count(css, '#aiJumpLatest{') >= 1, 'arrow rule not found in ' + CSS);
  must(count(js, OLD_TXT) === 1, 'counter text not found exactly once in chat.js');

  const nextJs = js.split(OLD_TXT).join(NEW_TXT);
  new vm.Script(nextJs, { filename: JS }); // chat.js still parses
  must(nextJs.length === js.length - OLD_TXT.length + NEW_TXT.length, 'chat.js length mismatch');
  const nextCss = css.trimEnd() + '\n' + BLOCK + '\n';
  must(nextCss.startsWith(css.trimEnd()), 'old css content changed');
  must(count(BLOCK, '{') === 5 && count(BLOCK, '}') === 5, 'css block braces do not balance (expected 5 rules)');
  must(count(BLOCK, ';mask:url(') === 1 && count(BLOCK, '-webkit-mask:url(') === 1, 'mask rule malformed');

  const hits = [];
  scan('.', hits);
  console.log(hits.join('\n'));

  const urls = { [CSS]: `${CSS}?v=${sha8(nextCss)}`, [JS]: `${JS}?v=${sha8(nextJs)}` };
  let tpl = fs.readFileSync('src/index.template.html', 'utf8');
  for (const file of [CSS, JS]) {
    const re = tagRe(file);
    must([...tpl.matchAll(re)].length === 1, 'expected exactly one tag for ' + file + ' in the template');
    tpl = tpl.replace(re, (m0, a, b) => a + urls[file] + b);
  }
  let sw = fs.readFileSync('sw.js', 'utf8');
  const m = /const APP_CODE = (\[[\s\S]*?\]);/.exec(sw);
  must(!!m, 'APP_CODE not found in sw.js');
  const arr = JSON.parse(m[1]);
  for (const file of [CSS, JS]) {
    const idx = arr.map((x, i) => (String(x).split('?')[0] === file ? i : -1)).filter((i) => i !== -1);
    must(idx.length === 1, 'expected exactly one APP_CODE entry for ' + file + ', found ' + idx.length);
    arr[idx[0]] = urls[file];
  }

  // everything verified: write
  fs.writeFileSync(CSS, nextCss);
  fs.writeFileSync(JS, nextJs);
  fs.writeFileSync('src/index.template.html', tpl);
  execSync('node tools/build.mjs', { stdio: 'inherit' });
  const built = fs.readFileSync('index.html', 'utf8');
  for (const u of Object.values(urls)) must(built.includes(u), 'missing from built index.html: ' + u);
  sw = sw.replace(m[0], () => 'const APP_CODE = ' + JSON.stringify(arr, null, 1) + ';');
  const v = /const VERSION = 'v(\d+)';/.exec(sw);
  must(!!v, 'VERSION not found in sw.js');
  sw = sw.replace(v[0], () => `const VERSION = 'v${Number(v[1]) + 1}';`);
  fs.writeFileSync('sw.js', sw);

  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(`${OUT}/chat-footer-ui-report.md`, [
    'chat footer UI (mobile): requests counter under the input card + cleaner jump arrow',
    '',
    'Before: #aiRequestCounter was a pill floating 26px above the input card (024-aiPolish.css) over the last message, next to the arrow (12px above the card), overlapping it; its text rendered as "1500 / 1498" in RTL.',
    '',
    'Changes:',
    `- ${CSS}: block "${MARK}" appended (mobile counter is a centred caption in the flow under the card and hidden while recording; arrow is a 38px glass circle with an SVG chevron). Desktop counter rules untouched.`,
    `- ${JS}: counter text "الطلبات المتبقية: N من LIMIT"`,
    '',
    'Checks that passed before writing: chat.js still parses and only that one string changed; old CSS kept as is, new block has 5 balanced rules; both files have exactly one tag in the template and one APP_CODE entry; built index.html contains both new urls.',
    '',
    'Other files that mention the counter or the arrow (for reference):',
    ...hits.map((h) => '- ' + h),
    '',
    `sw.js VERSION bumped to v${Number(v[1]) + 1}`,
    ''
  ].join('\n'));
  console.log('chat footer UI applied:', Object.values(urls).join(' '));
}

main().catch((e) => {
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(`${OUT}/error-tools-split.txt`, String((e && e.stack) || e) + '\n');
  console.error(e);
  process.exit(1);
});
