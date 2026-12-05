// Step 2 of the AI-coach tools split: ONE FOLDER for everything that belongs to the "التنبيهات" page, a sub-folder per section,
// one file per tool:
//   pages/more/ai-coach/tools/alarms-page/{alarms, self-notes, task-reminders, timer-end-sound}/<tool>.js
// - moves the 4 alarm tools from tools/alarms/ (same code, only the path in the first comment line changes)
// - installs 11 NEW tools from tools/new-tools/ (staging folder, removed after install) after running a smoke test on them
// - registers the new names in the "timer" group (and the read-only ones in READ) of legacy/js/031-aiAgentCore.js
// - rewrites the script tags in src/index.template.html and the APP_CODE list in sw.js (+ ?v= hashes, VERSION+1), rebuilds index.html
// Nothing is committed unless every check passes (a failing check exits with code 1, so the workflow stops before commit and deploy).
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';

const OUT = '_refactor';
const OLD_DIR = 'pages/more/ai-coach/tools/alarms';
const PARENT = 'pages/more/ai-coach/tools/alarms-page';
const STAGE = 'tools/new-tools';
const CORE = 'legacy/js/031-aiAgentCore.js';
const MOVED = ['create_alarm', 'list_alarms', 'delete_alarm', 'link_alarm_to_task'];
const NEW_BY_DIR = {
  'alarms': ['update_alarm', 'toggle_alarm'],
  'self-notes': ['create_self_note', 'list_self_notes', 'update_self_note', 'delete_self_note', 'toggle_self_note'],
  'task-reminders': ['set_task_reminder', 'list_task_reminders'],
  'timer-end-sound': ['set_timer_end_sound', 'get_timer_end_sound']
};
const READ_ONLY_NEW = ['list_self_notes', 'list_task_reminders', 'get_timer_end_sound'];

// final order = the order of the script tags (section by section)
const ORDER = [
  ...MOVED.map((n) => ({ name: n, dir: 'alarms', moved: true })),
  ...Object.entries(NEW_BY_DIR).flatMap(([dir, names]) => names.map((n) => ({ name: n, dir, moved: false })))
];
const NEW_NAMES = ORDER.filter((t) => !t.moved).map((t) => t.name);
const fileOf = (t) => `${PARENT}/${t.dir}/${t.name}.js`;

const sha8 = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 8);
const once = (src, needle, label) => {
  const n = src.split(needle).length - 1;
  if (n !== 1) throw new Error(`${label}: expected exactly 1 occurrence, found ${n}`);
};

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'node_modules' && e.name !== '.git') walk(p, out); }
    else if (/\.(js|mjs|html|css|json)$/.test(e.name)) out.push(p);
  }
  return out;
}

async function main() {
  if (fs.existsSync(`${PARENT}/alarms/update_alarm.js`) && !fs.existsSync(OLD_DIR)) { console.log('already applied, nothing to do'); return; }
  if (fs.existsSync(PARENT)) throw new Error('partial state: ' + PARENT + ' already exists');
  for (const n of MOVED) if (!fs.existsSync(`${OLD_DIR}/${n}.js`)) throw new Error('missing old alarm tool file: ' + n);
  for (const [dir, names] of Object.entries(NEW_BY_DIR)) for (const n of names) if (!fs.existsSync(`${STAGE}/${dir}/${n}.js`)) throw new Error(`missing staged tool: ${dir}/${n}.js`);

  // 1) smoke test of the new tools (sandboxed, with stubbed app globals)
  const smoke = await import('./new-tools/_smoke.mjs');
  const checks = smoke.runSmoke(path.resolve(STAGE));

  // 2) none of the new tool names may exist anywhere else already
  const scanRoots = ['pages', 'legacy/js', 'coach', 'core', 'asr'];
  const rootJs = fs.readdirSync('.').filter((f) => /\.js$/.test(f) && f !== 'sw.js');
  const scanFiles = [...scanRoots.flatMap((d) => walk(d)), ...rootJs];
  for (const f of scanFiles) {
    if (f.startsWith(STAGE) || f.startsWith('legacy/js/data')) continue;
    if (fs.statSync(f).size > 6 * 1024 * 1024) continue;
    const txt = fs.readFileSync(f, 'utf8');
    for (const n of NEW_NAMES) {
      if (new RegExp(`(?<![A-Za-z0-9_])${n}(?![A-Za-z0-9_])`).test(txt)) throw new Error(`new tool name "${n}" already appears in ${f}`);
    }
  }

  // 3) build the final bodies: moved tools (only the path in the header line changes) + staged new tools
  const bodies = {};
  for (const t of ORDER) {
    if (t.moved) {
      const old = fs.readFileSync(`${OLD_DIR}/${t.name}.js`, 'utf8');
      const nl = old.indexOf('\n');
      const first = old.slice(0, nl);
      const oldPath = `${OLD_DIR}/${t.name}.js`;
      if (!first.startsWith('/* ' + oldPath)) throw new Error(`unexpected header line in ${oldPath}`);
      bodies[t.name] = first.replace(oldPath, fileOf(t)) + old.slice(nl);
      if (bodies[t.name].slice(bodies[t.name].indexOf('\n')) !== old.slice(nl)) throw new Error('moved tool body changed: ' + t.name);
    } else {
      const body = fs.readFileSync(`${STAGE}/${t.dir}/${t.name}.js`, 'utf8');
      if (!body.startsWith('/* ' + fileOf(t))) throw new Error('header path mismatch in staged tool ' + t.name);
      bodies[t.name] = body;
    }
    // every final file must run alone and define exactly its own tool
    const ctx = vm.createContext({});
    vm.runInContext('var APP_ACTIONS = {};', ctx);
    vm.runInContext(bodies[t.name], ctx, { timeout: 5000 });
    const def = vm.runInContext('APP_ACTIONS', ctx);
    const keys = Object.keys(def);
    if (keys.length !== 1 || keys[0] !== t.name || typeof def[t.name].handler !== 'function' || typeof def[t.name].description !== 'string') throw new Error('bad tool file: ' + t.name);
  }
  const urls = {};
  for (const t of ORDER) urls[t.name] = `${fileOf(t)}?v=${sha8(bodies[t.name])}`;

  // 4) register the new names in the agent core (timer group + READ set + group description)
  let core = fs.readFileSync(CORE, 'utf8');
  const A = `'link_alarm_to_task','refresh_smart_compass'`;
  const B = `'list_alarms','list_task_tables'`;
  const C = `timer:'المؤقت والبومودورو والمنبهات والتركيز'`;
  once(core, A, CORE + ' timer group anchor'); once(core, B, CORE + ' READ anchor'); once(core, C, CORE + ' group description');
  core = core.replace(A, () => `'link_alarm_to_task',${NEW_NAMES.map((n) => `'${n}'`).join(',')},'refresh_smart_compass'`);
  core = core.replace(B, () => `'list_alarms',${READ_ONLY_NEW.map((n) => `'${n}'`).join(',')},'list_task_tables'`);
  core = core.replace(C, () => `timer:'المؤقت والبومودورو والمنبهات وذكّرني بحاجة وتنبيهات المهام وصوت انتهاء المؤقت والتركيز'`);
  new vm.Script(core, { filename: CORE }); // must still parse
  const timerLine = core.split('\n').find((l) => /^\s*timer:\[/.test(l));
  if (!timerLine) throw new Error('timer group line not found after patch');
  for (const n of NEW_NAMES) if (!timerLine.includes(`'${n}'`)) throw new Error('not registered in the timer group: ' + n);
  const readLine = core.split('\n').find((l) => l.startsWith('const READ=new Set('));
  for (const n of READ_ONLY_NEW) if (!readLine || !readLine.includes(`'${n}'`)) throw new Error('not registered in READ: ' + n);
  const coreUrl = `${CORE}?v=${sha8(core)}`;

  // 5) template: replace the 4 old alarm tags with the 15 new ones, refresh the agent-core tag hash
  let tpl = fs.readFileSync('src/index.template.html', 'utf8');
  if (tpl.includes(PARENT + '/')) throw new Error('template already references ' + PARENT);
  const tagRe = /<script\b[^>]*\bsrc="pages\/more\/ai-coach\/tools\/alarms\/([a-z_]+)\.js(?:\?v=[0-9a-f]+)?"[^>]*><\/script>/g;
  const hits = [...tpl.matchAll(tagRe)];
  if (hits.length !== MOVED.length || hits.some((h, k) => h[1] !== MOVED[k])) throw new Error('expected the 4 old alarm tags in order, found: ' + hits.map((h) => h[1]).join(','));
  for (let k = 0; k + 1 < hits.length; k++) {
    const gap = tpl.slice(hits[k].index + hits[k][0].length, hits[k + 1].index);
    if (gap.trim() !== '') throw new Error('something sits between the old alarm tags');
  }
  const sep = tpl.slice(hits[0].index + hits[0][0].length, hits[1].index);
  const withSrc = (u) => hits[0][0].replace(/\bsrc="[^"]*"/, () => `src="${u}"`);
  const lastHit = hits[hits.length - 1];
  tpl = tpl.slice(0, hits[0].index) + ORDER.map((t) => withSrc(urls[t.name])).join(sep) + tpl.slice(lastHit.index + lastHit[0].length);
  const coreTagRe = /<script\b[^>]*\bsrc="legacy\/js\/031-aiAgentCore\.js(?:\?v=[0-9a-f]+)?"[^>]*><\/script>/g;
  const coreHits = tpl.match(coreTagRe) || [];
  if (coreHits.length !== 1) throw new Error('expected one agent-core script tag in the template, found ' + coreHits.length);
  tpl = tpl.replace(coreHits[0], () => coreHits[0].replace(/\bsrc="[^"]*"/, () => `src="${coreUrl}"`));

  // 6) service worker precache list
  let sw = fs.readFileSync('sw.js', 'utf8');
  const m = /const APP_CODE = (\[[\s\S]*?\]);/.exec(sw);
  if (!m) throw new Error('APP_CODE not found in sw.js');
  const arr = JSON.parse(m[1]);
  const idx = arr.map((x, i) => (x.startsWith(OLD_DIR + '/') ? i : -1)).filter((i) => i !== -1);
  if (idx.length !== MOVED.length || idx[idx.length - 1] - idx[0] !== MOVED.length - 1) throw new Error('expected 4 contiguous old alarm entries in APP_CODE, found ' + idx.length);
  arr.splice(idx[0], MOVED.length, ...ORDER.map((t) => urls[t.name]));
  const ci = arr.map((x, i) => (x.startsWith(CORE) ? i : -1)).filter((i) => i !== -1);
  if (ci.length !== 1) throw new Error('expected one APP_CODE entry for ' + CORE + ', found ' + ci.length);
  arr[ci[0]] = coreUrl;

  // everything verified: write
  for (const t of ORDER) { fs.mkdirSync(path.dirname(fileOf(t)), { recursive: true }); fs.writeFileSync(fileOf(t), bodies[t.name]); }
  fs.rmSync(OLD_DIR, { recursive: true, force: true });
  fs.writeFileSync(CORE, core);
  fs.writeFileSync('src/index.template.html', tpl);
  execSync('node tools/build.mjs', { stdio: 'inherit' });
  const built = fs.readFileSync('index.html', 'utf8');
  for (const u of [...Object.values(urls), coreUrl]) if (!built.includes(u)) throw new Error('missing from built index.html: ' + u);
  if (built.includes(OLD_DIR + '/')) throw new Error('built index.html still references the old alarms folder');
  const iActions = built.indexOf('pages/more/ai-coach/actions/app-actions.js');
  const iFiles = built.indexOf('pages/more/ai-coach/files/files.js');
  let prev = iActions;
  for (const t of ORDER) { const at = built.indexOf(urls[t.name]); if (!(at > prev)) throw new Error('script tag order is wrong for ' + t.name); prev = at; }
  if (!(prev < iFiles)) throw new Error('tool tags must load before files.js');

  sw = sw.replace(m[0], () => 'const APP_CODE = ' + JSON.stringify(arr, null, 1) + ';');
  const v = /const VERSION = 'v(\d+)';/.exec(sw);
  if (!v) throw new Error('VERSION not found in sw.js');
  sw = sw.replace(v[0], () => `const VERSION = 'v${Number(v[1]) + 1}';`);
  fs.writeFileSync('sw.js', sw);

  fs.rmSync(STAGE, { recursive: true, force: true }); // staging folder is not part of the app

  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(`${OUT}/tools-alarms-page-report.md`,
    `tools split step 2: alarms-page (one folder for the alerts page, a sub-folder per section)\n\n` +
    `Checks that passed before writing:\n` +
    `- smoke test of the ${NEW_NAMES.length} new tools in a sandbox (${checks} checks: create / list / update / toggle / delete flows, bad input, ambiguous names)\n` +
    `- no new tool name existed anywhere else in the code\n` +
    `- the 4 moved alarm tools: body identical to before, only the path in the first comment line changed\n` +
    `- every tool file runs alone and defines exactly its own tool (description, parameters, handler)\n` +
    `- ${CORE} still parses, all new names are in the "timer" group (read-only ones also in READ)\n` +
    `- built index.html has all ${ORDER.length} tool tags in order, after app-actions.js and before files.js, and no reference to the old tools/alarms folder\n\n` +
    `Files:\n${ORDER.map((t) => `- ${urls[t.name]}${t.moved ? ' (moved)' : ' (new)'}`).join('\n')}\n- ${coreUrl}\n\n` +
    `sw.js VERSION bumped to v${Number(v[1]) + 1}\n`);
  console.log('alarms-page applied:', ORDER.length, 'tool files');
}

main().catch((e) => {
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(`${OUT}/error-tools-split.txt`, String((e && e.stack) || e) + '\n');
  console.error(e);
  process.exit(1);
});
