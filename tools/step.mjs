// Step 8 — foundation of the coach tools folder (no new tools, no behaviour change).
// What it does:
//  1) creates pages/more/ai-coach/tools/app-control/{1-settings,2-tasks,3-timer,4-notes,5-reports} and tools/other-tools,
//     each empty one holds only an empty .gitkeep (git does not keep empty folders)
//  2) moves tools/alarms-page (21 files) to tools/app-control/6-more/notifications; the folder self-notes is renamed reminders.
//     File bodies stay byte for byte the same: only the path in the first-line comment is rewritten.
//  3) updates the 21 <script> tags in src/index.template.html (same order) and the 21 APP_CODE entries in sw.js (+ VERSION+1), rebuilds index.html
//  4) updates the paths used by tools/smoke/*.mjs and PROJECT_MAP.md
// Nothing is written unless every check passes (a failing check exits with code 1, so the workflow stops before commit and deploy).
import fs from 'node:fs';
import os from 'node:os';
import vm from 'node:vm';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const OUT = '_refactor';
const TOOLS = 'pages/more/ai-coach/tools';
const OLD_ROOT = `${TOOLS}/alarms-page`;
const NEW_ROOT = `${TOOLS}/app-control/6-more/notifications`;
const EMPTY_DIRS = ['app-control/1-settings', 'app-control/2-tasks', 'app-control/3-timer', 'app-control/4-notes', 'app-control/5-reports', 'other-tools'].map((d) => `${TOOLS}/${d}`);
// [old folder, new folder, files without .js]
const GROUPS = [
  ['_shared', '_shared', ['ask-user-to-pick-file']],
  ['alarms', 'alarms', ['create_alarm', 'delete_alarm', 'link_alarm_to_task', 'list_alarms', 'pick_alarm_sound_file', 'stop_ringing_alarm', 'toggle_alarm', 'update_alarm']],
  ['self-notes', 'reminders', ['create_self_note', 'delete_self_note', 'list_self_notes', 'toggle_self_note', 'update_self_note']],
  ['sound-preview', 'sound-preview', ['preview_sounds', 'stop_sound_preview']],
  ['task-reminders', 'task-reminders', ['list_task_reminders', 'set_task_reminder']],
  ['timer-end-sound', 'timer-end-sound', ['get_timer_end_sound', 'pick_timer_end_sound_file', 'set_timer_end_sound']]
];
const FILES = GROUPS.flatMap(([o, n, names]) => names.map((f) => ({ oldP: `${OLD_ROOT}/${o}/${f}.js`, newP: `${NEW_ROOT}/${n}/${f}.js` })));
const SMOKE = ['alarms-page', 'sound-preview', 'pick-card'].map((n) => `tools/smoke/${n}.mjs`);

const sha8 = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 8);
const must = (cond, msg) => { if (!cond) throw new Error(msg); };
const count = (s, sub) => s.split(sub).length - 1;
const tagRe = (file) => new RegExp('((?:src|href)=")' + file.split('.').join('[.]') + '(?:[?]v=[0-9a-f]+)?(")', 'g');
const srcList = (t) => [...t.matchAll(/<script[^>]*\ssrc="([^"?]+)/g)].map((m) => m[1]);
function listFiles(dir, base = dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) listFiles(p, base, out); else out.push(path.relative(base, p).split(path.sep).join('/'));
  }
  return out;
}
function scan(dir, hits) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['.git', 'node_modules', '_refactor', 'models'].includes(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { scan(p, hits); continue; }
    const q = p.split(path.sep).join('/');
    if (!/[.](js|mjs|css|html|md|yml|json)$/.test(q) || q === 'index.html' || q === 'tools/step.mjs' || fs.statSync(p).size > 3000000) continue;
    if (fs.readFileSync(p, 'utf8').includes('alarms-page')) hits.push(q);
  }
}
const imp = (p) => import(pathToFileURL(path.resolve(p)).href);

async function main() {
  if (!fs.existsSync(OLD_ROOT) && fs.existsSync(NEW_ROOT)) { console.log('already applied, nothing to do'); return; }
  must(fs.existsSync(OLD_ROOT), 'missing ' + OLD_ROOT);
  must(!fs.existsSync(`${TOOLS}/app-control`) && !fs.existsSync(`${TOOLS}/other-tools`), 'app-control or other-tools already exist: check by hand');
  must(fs.readdirSync(TOOLS).join(',') === 'alarms-page', 'tools/ holds something besides alarms-page: ' + fs.readdirSync(TOOLS).join(','));
  must(FILES.length === 21, 'file map must have 21 entries');
  const have = listFiles(OLD_ROOT).sort().join('|');
  const want = FILES.map((f) => f.oldP.slice(OLD_ROOT.length + 1)).sort().join('|');
  must(have === want, 'alarms-page does not hold exactly the expected 21 files.\nhave: ' + have + '\nwant: ' + want);

  // 1) new content of every file: only the path in the first-line comment changes
  const stale = [];
  const data = FILES.map((f) => {
    const txt = fs.readFileSync(f.oldP, 'utf8');
    const nl = txt.indexOf('\n');
    must(nl > 0, 'no newline in ' + f.oldP);
    const first = txt.slice(0, nl);
    must(first.startsWith('/*') || first.startsWith('//'), 'first line is not a comment: ' + f.oldP);
    must(count(first, f.oldP) === 1, 'first line does not hold its own path exactly once: ' + f.oldP);
    const newFirst = first.split(f.oldP).join(f.newP);
    const next = newFirst + txt.slice(nl);
    must(next.slice(newFirst.length) === txt.slice(nl), 'body changed: ' + f.oldP);
    new vm.Script(next, { filename: f.newP });
    if (txt.slice(nl).includes('alarms-page')) stale.push(f.oldP);
    return { ...f, txt, next, rel: f.newP.slice(NEW_ROOT.length + 1) };
  });

  // 2) template tags + sw.js entries
  const urls = Object.fromEntries(data.map((d) => [d.newP, `${d.newP}?v=${sha8(d.next)}`]));
  let tpl = fs.readFileSync('src/index.template.html', 'utf8');
  const before = srcList(tpl);
  for (const d of data) {
    const re = tagRe(d.oldP);
    must([...tpl.matchAll(re)].length === 1, 'expected exactly one tag for ' + d.oldP + ' in the template');
    tpl = tpl.replace(re, (m0, a, b) => a + urls[d.newP] + b);
  }
  const toOld = new Map(data.map((d) => [d.newP, d.oldP]));
  const after = srcList(tpl).map((x) => toOld.get(x) || x);
  must(after.length === before.length && after.every((x, i) => x === before[i]), 'script tag order changed');
  let sw = fs.readFileSync('sw.js', 'utf8');
  const m = /const APP_CODE = (\[[\s\S]*?\]);/.exec(sw);
  must(!!m, 'APP_CODE not found in sw.js');
  const arr = JSON.parse(m[1]);
  for (const d of data) {
    const idx = arr.map((x, i) => (String(x).split('?')[0] === d.oldP ? i : -1)).filter((i) => i !== -1);
    must(idx.length === 1, 'expected exactly one APP_CODE entry for ' + d.oldP + ', found ' + idx.length);
    arr[idx[0]] = urls[d.newP];
  }
  const v = /const VERSION = 'v(\d+)';/.exec(sw);
  must(!!v, 'VERSION not found in sw.js');

  // 3) smoke tests: same checks before and after the move (old files + old tests vs new files + patched tests)
  const smokeNew = {};
  for (const f of SMOKE) {
    must(fs.existsSync(f), 'missing ' + f);
    const txt = fs.readFileSync(f, 'utf8');
    let t = txt.split(OLD_ROOT).join(NEW_ROOT);
    if (f.endsWith('alarms-page.mjs')) {
      must(count(t, "'self-notes': [") === 1, "expected the key 'self-notes' once in " + f);
      t = t.split("'self-notes': [").join("'reminders': [");
    }
    must(!t.includes('alarms-page/') && !t.includes('self-notes'), 'old path still in ' + f);
    smokeNew[f] = t;
  }
  const oldRes = {
    a: (await imp(SMOKE[0])).runSmoke(OLD_ROOT, { strict: true }),
    s: await (await imp(SMOKE[1])).runSmoke(OLD_ROOT),
    p: (await imp(SMOKE[2])).runSmoke(OLD_ROOT)
  };
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'notif-'));
  for (const d of data) { const p = path.join(tmp, 'tree', d.rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, d.next); }
  SMOKE.forEach((f) => fs.writeFileSync(path.join(tmp, path.basename(f)), smokeNew[f]));
  const tree = path.join(tmp, 'tree');
  const newRes = {
    a: (await imp(path.join(tmp, 'alarms-page.mjs'))).runSmoke(tree, { strict: true }),
    s: await (await imp(path.join(tmp, 'sound-preview.mjs'))).runSmoke(tree),
    p: (await imp(path.join(tmp, 'pick-card.mjs'))).runSmoke(tree)
  };
  must(oldRes.a === newRes.a && oldRes.s === newRes.s && oldRes.p === newRes.p, 'smoke check counts differ: old ' + JSON.stringify(oldRes) + ' new ' + JSON.stringify(newRes));
  console.log('smoke checks (same before and after):', JSON.stringify(newRes));

  // everything verified: write
  for (const d of data) { fs.mkdirSync(path.dirname(d.newP), { recursive: true }); fs.writeFileSync(d.newP, d.next); }
  fs.rmSync(OLD_ROOT, { recursive: true, force: true });
  for (const dir of EMPTY_DIRS) { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(`${dir}/.gitkeep`, ''); }
  for (const f of SMOKE) fs.writeFileSync(f, smokeNew[f]);
  fs.writeFileSync('src/index.template.html', tpl);
  let pmNote = 'PROJECT_MAP.md: file not found';
  if (fs.existsSync('PROJECT_MAP.md')) {
    const pm = fs.readFileSync('PROJECT_MAP.md', 'utf8');
    const npm = pm.split(OLD_ROOT + '/self-notes').join(NEW_ROOT + '/reminders').split(OLD_ROOT).join(NEW_ROOT);
    fs.writeFileSync('PROJECT_MAP.md', npm);
    pmNote = npm === pm ? 'PROJECT_MAP.md: no mention of the old path' : 'PROJECT_MAP.md: old path replaced';
  }
  execSync('node tools/build.mjs', { stdio: 'inherit' });
  const built = fs.readFileSync('index.html', 'utf8');
  for (const d of data) must(built.includes(urls[d.newP]), 'missing from built index.html: ' + urls[d.newP]);
  must(!built.includes(OLD_ROOT + '/'), 'built index.html still holds the old path');
  must(count(built, NEW_ROOT + '/') === 21, 'built index.html should hold the new root exactly 21 times');
  sw = sw.replace(m[0], () => 'const APP_CODE = ' + JSON.stringify(arr, null, 1) + ';');
  sw = sw.replace(v[0], () => `const VERSION = 'v${Number(v[1]) + 1}';`);
  fs.writeFileSync('sw.js', sw);

  // final state checks
  must(!fs.existsSync(OLD_ROOT), 'old folder is still there');
  must(fs.readdirSync(TOOLS).sort().join(',') === 'app-control,other-tools', 'tools/ should hold app-control and other-tools only');
  must(listFiles(NEW_ROOT).sort().join('|') === data.map((d) => d.rel).sort().join('|'), 'notifications does not hold exactly the 21 files');
  for (const d of data) must(sha8(fs.readFileSync(d.newP, 'utf8')) === sha8(d.next), 'written file differs: ' + d.newP);
  for (const dir of EMPTY_DIRS) must(listFiles(dir).join(',') === '.gitkeep' && fs.statSync(`${dir}/.gitkeep`).size === 0, 'bad .gitkeep folder: ' + dir);
  const hits = []; scan('.', hits);

  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(`${OUT}/tools-foundation-report.md`, [
    'tools foundation (step 8): app-control / other-tools skeleton + alarms-page moved to app-control/6-more/notifications',
    '',
    'Folders (each holds only an empty .gitkeep):',
    ...EMPTY_DIRS.map((d) => '- ' + d),
    '',
    `Moved ${data.length} files: ${OLD_ROOT} -> ${NEW_ROOT} (self-notes folder renamed reminders). Bodies are identical; only the path in the first-line comment changed.`,
    ...data.map((d) => `- ${d.oldP.slice(OLD_ROOT.length + 1)} -> ${d.rel}`),
    '',
    'Checks that passed before writing: exact 21-file list, first line holds the path once, every new file parses, exactly one template tag and one APP_CODE entry per file, script tag order unchanged, smoke tests give the same number of checks before and after (' + JSON.stringify(newRes) + ').',
    'Checks after writing: built index.html holds the 21 new urls and no old path, tools/ holds app-control and other-tools only, every empty folder holds just an empty .gitkeep.',
    '',
    pmNote,
    `sw.js VERSION bumped to v${Number(v[1]) + 1}`,
    '',
    'Moved files that still mention "alarms-page" in their body (left as is):',
    ...(stale.length ? stale.map((s) => '- ' + s) : ['- none']),
    '',
    'Other files that still mention "alarms-page" (for reference):',
    ...(hits.length ? hits.map((h) => '- ' + h) : ['- none']),
    ''
  ].join('\n'));
  console.log('tools foundation applied; sw.js VERSION', 'v' + (Number(v[1]) + 1));
}

main().catch((e) => {
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(`${OUT}/error-tools-split.txt`, String((e && e.stack) || e) + '\n');
  console.error(e);
  process.exit(1);
});
