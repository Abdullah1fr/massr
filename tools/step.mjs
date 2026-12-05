// Step 3 of the AI-coach tools split — "التنبيهات" page (folder pages/more/ai-coach/tools/alarms-page):
//  - NEW shared helper _shared/ask-user-to-pick-file.js: a small card with a "choose file" button (browsers only open the file picker on a real tap by the user)
//  - NEW tools: pick_timer_end_sound_file, pick_alarm_sound_file, stop_ringing_alarm
//  - REWRITTEN tools: update_alarm (custom sound + autoCompleteTask), set_timer_end_sound (custom), get_timer_end_sound (hasCustomFile)
//  - registers the 3 new names in the "timer" group of legacy/js/031-aiAgentCore.js and widens its keyword regex (نغمة / ذكّرني / رنين)
//  - rewrites the script tags in src/index.template.html and the APP_CODE list in sw.js (+ ?v= hashes, VERSION+1), rebuilds index.html
// Nothing is committed unless every check passes (a failing check exits with code 1, so the workflow stops before commit and deploy).
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';

const OUT = '_refactor';
const PARENT = 'pages/more/ai-coach/tools/alarms-page';
const STAGE = 'tools/new-tools-3';
const CORE = 'legacy/js/031-aiAgentCore.js';
const t = (dir, name, staged = false, helper = false) => ({ dir, name, staged, helper });
// final order of the script tags (the helper first, then section by section)
const ORDER = [
  t('_shared', 'ask-user-to-pick-file', true, true),
  t('alarms', 'create_alarm'), t('alarms', 'list_alarms'), t('alarms', 'delete_alarm'), t('alarms', 'link_alarm_to_task'),
  t('alarms', 'update_alarm', true), t('alarms', 'toggle_alarm'), t('alarms', 'stop_ringing_alarm', true), t('alarms', 'pick_alarm_sound_file', true),
  t('self-notes', 'create_self_note'), t('self-notes', 'list_self_notes'), t('self-notes', 'update_self_note'), t('self-notes', 'delete_self_note'), t('self-notes', 'toggle_self_note'),
  t('task-reminders', 'set_task_reminder'), t('task-reminders', 'list_task_reminders'),
  t('timer-end-sound', 'set_timer_end_sound', true), t('timer-end-sound', 'get_timer_end_sound', true), t('timer-end-sound', 'pick_timer_end_sound_file', true)
];
const NEW_TOOL_NAMES = ['stop_ringing_alarm', 'pick_alarm_sound_file', 'pick_timer_end_sound_file'];
const BRAND_NEW = new Set([...NEW_TOOL_NAMES, 'ask-user-to-pick-file']);
const BEFORE = ORDER.filter((x) => !BRAND_NEW.has(x.name)); // what the template / sw.js hold right now (15 tool tags)
const fileOf = (x) => `${PARENT}/${x.dir}/${x.name}.js`;

const sha8 = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 8);
const must = (cond, msg) => { if (!cond) throw new Error(msg); };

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
  if (fs.existsSync(`${PARENT}/alarms/pick_alarm_sound_file.js`) && !fs.existsSync(STAGE)) { console.log('already applied, nothing to do'); return; }
  for (const x of ORDER) {
    if (x.staged) must(fs.existsSync(`${STAGE}/${x.dir}/${x.name}.js`), `missing staged file: ${x.dir}/${x.name}.js`);
    else must(fs.existsSync(fileOf(x)), `missing existing tool file: ${fileOf(x)}`);
  }
  for (const n of NEW_TOOL_NAMES) must(!fs.existsSync(`${PARENT}/${ORDER.find((x) => x.name === n).dir}/${n}.js`), 'partial state: ' + n + ' already exists');

  // 1) smoke test on the final folder content: the current folder + the staged files laid over it (strict: all 14 tools must be there)
  const tmp = fs.mkdtempSync('/tmp/alarms-page-check-');
  fs.cpSync(PARENT, tmp, { recursive: true });
  for (const x of ORDER) if (x.staged) { fs.mkdirSync(path.join(tmp, x.dir), { recursive: true }); fs.copyFileSync(`${STAGE}/${x.dir}/${x.name}.js`, path.join(tmp, x.dir, x.name + '.js')); }
  const smoke = await import('./smoke/alarms-page.mjs');
  const checks = smoke.runSmoke(tmp, { strict: process.env.STEP_NONSTRICT !== '1' });
  fs.rmSync(tmp, { recursive: true, force: true });

  // 2) the brand-new names must not exist anywhere else in the code already
  const scanRoots = ['pages', 'legacy/js', 'coach', 'core', 'asr'];
  const rootJs = fs.readdirSync('.').filter((f) => /\.js$/.test(f) && f !== 'sw.js');
  const needles = [...NEW_TOOL_NAMES, 'aiAskUserToPickFile'];
  for (const f of [...scanRoots.flatMap((d) => walk(d)), ...rootJs]) {
    if (f.startsWith(STAGE) || f.startsWith('legacy/js/data')) continue;
    if (fs.statSync(f).size > 6 * 1024 * 1024) continue;
    const txt = fs.readFileSync(f, 'utf8');
    for (const n of needles) if (new RegExp(`(?<![A-Za-z0-9_])${n}(?![A-Za-z0-9_])`).test(txt)) throw new Error(`new name "${n}" already appears in ${f}`);
  }

  // 3) final bodies (staged files replace/add, the rest are kept byte for byte) + each file must run alone
  const bodies = {};
  for (const x of ORDER) {
    bodies[x.name] = fs.readFileSync(x.staged ? `${STAGE}/${x.dir}/${x.name}.js` : fileOf(x), 'utf8');
    must(bodies[x.name].startsWith('/* ' + fileOf(x)), 'header path mismatch in ' + fileOf(x));
    const ctx = vm.createContext({});
    vm.runInContext('var APP_ACTIONS = {}; var window = this;', ctx);
    vm.runInContext(bodies[x.name], ctx, { timeout: 5000 });
    if (x.helper) {
      must(vm.runInContext('typeof window.aiAskUserToPickFile', ctx) === 'function', 'helper does not define aiAskUserToPickFile');
    } else {
      const def = vm.runInContext('APP_ACTIONS', ctx);
      const keys = Object.keys(def);
      must(keys.length === 1 && keys[0] === x.name && typeof def[x.name].handler === 'function' && typeof def[x.name].description === 'string', 'bad tool file: ' + x.name);
    }
  }
  const urls = {};
  for (const x of ORDER) urls[x.name] = `${fileOf(x)}?v=${sha8(bodies[x.name])}`;

  // 4) agent core: register the 3 new tools in the timer group + widen the timer keyword regex (line based, every anchor must be found once)
  let core = fs.readFileSync(CORE, 'utf8');
  const lines = core.split('\n');
  const ti = lines.findIndex((l) => /^\s*timer:\[/.test(l));
  const ki = lines.findIndex((l) => /^\s*timer:\/\(/.test(l));
  must(ti !== -1, 'timer group line not found in ' + CORE);
  must(ki !== -1, 'timer keyword regex line not found in ' + CORE);
  const once = (line, needle, label) => { const n = line.split(needle).length - 1; must(n === 1, `${label}: expected exactly 1 occurrence, found ${n}`); };
  once(lines[ti], `'toggle_alarm',`, 'timer group (toggle_alarm)');
  once(lines[ti], `'get_timer_end_sound',`, 'timer group (get_timer_end_sound)');
  for (const n of NEW_TOOL_NAMES) must(!core.includes(`'${n}'`), n + ' is already registered in the agent core');
  lines[ti] = lines[ti].replace(`'toggle_alarm',`, () => `'toggle_alarm','stop_ringing_alarm','pick_alarm_sound_file',`).replace(`'get_timer_end_sound',`, () => `'get_timer_end_sound','pick_timer_end_sound_file',`);
  once(lines[ki], '|ذكرني|', 'timer keywords (ذكرني)');
  must(!lines[ki].includes('ذكّرني'), 'timer keywords already widened');
  lines[ki] = lines[ki].replace('|ذكرني|', () => '|ذكرني|ذكّرني|نغم[ةه]|رنين|');
  core = lines.join('\n');
  new vm.Script(core, { filename: CORE }); // must still parse
  const timerLine = core.split('\n').find((l) => /^\s*timer:\[/.test(l));
  for (const n of NEW_TOOL_NAMES) must(timerLine.includes(`'${n}'`), 'not registered in the timer group: ' + n);
  const coreUrl = `${CORE}?v=${sha8(core)}`;

  // 5) template: rebuild the block of alarms-page tags (15 -> 19), refresh the agent-core tag hash
  let tpl = fs.readFileSync('src/index.template.html', 'utf8');
  const tagRe = /<script\b[^>]*\bsrc="pages\/more\/ai-coach\/tools\/alarms-page\/([a-z_-]+)\/([a-z_-]+)\.js(?:\?v=[0-9a-f]+)?"[^>]*><\/script>/g;
  const hits = [...tpl.matchAll(tagRe)];
  must(hits.length === BEFORE.length && hits.every((h, k) => h[1] === BEFORE[k].dir && h[2] === BEFORE[k].name), 'expected the current ' + BEFORE.length + ' alarms-page tags in order, found: ' + hits.map((h) => h[1] + '/' + h[2]).join(','));
  for (let k = 0; k + 1 < hits.length; k++) must(tpl.slice(hits[k].index + hits[k][0].length, hits[k + 1].index).trim() === '', 'something sits between the alarms-page tags');
  const sep = tpl.slice(hits[0].index + hits[0][0].length, hits[1].index);
  const withSrc = (u) => hits[0][0].replace(/\bsrc="[^"]*"/, () => `src="${u}"`);
  const lastHit = hits[hits.length - 1];
  tpl = tpl.slice(0, hits[0].index) + ORDER.map((x) => withSrc(urls[x.name])).join(sep) + tpl.slice(lastHit.index + lastHit[0].length);
  const coreHits = tpl.match(/<script\b[^>]*\bsrc="legacy\/js\/031-aiAgentCore\.js(?:\?v=[0-9a-f]+)?"[^>]*><\/script>/g) || [];
  must(coreHits.length === 1, 'expected one agent-core script tag in the template, found ' + coreHits.length);
  tpl = tpl.replace(coreHits[0], () => coreHits[0].replace(/\bsrc="[^"]*"/, () => `src="${coreUrl}"`));

  // 6) service worker precache list
  let sw = fs.readFileSync('sw.js', 'utf8');
  const m = /const APP_CODE = (\[[\s\S]*?\]);/.exec(sw);
  must(!!m, 'APP_CODE not found in sw.js');
  const arr = JSON.parse(m[1]);
  const idx = arr.map((x, i) => (x.startsWith(PARENT + '/') ? i : -1)).filter((i) => i !== -1);
  must(idx.length === BEFORE.length && idx[idx.length - 1] - idx[0] === BEFORE.length - 1, 'expected ' + BEFORE.length + ' contiguous alarms-page entries in APP_CODE, found ' + idx.length);
  arr.splice(idx[0], BEFORE.length, ...ORDER.map((x) => urls[x.name]));
  const ci = arr.map((x, i) => (x.startsWith(CORE) ? i : -1)).filter((i) => i !== -1);
  must(ci.length === 1, 'expected one APP_CODE entry for ' + CORE + ', found ' + ci.length);
  arr[ci[0]] = coreUrl;

  // everything verified: write
  for (const x of ORDER) { fs.mkdirSync(path.dirname(fileOf(x)), { recursive: true }); fs.writeFileSync(fileOf(x), bodies[x.name]); }
  fs.writeFileSync(CORE, core);
  fs.writeFileSync('src/index.template.html', tpl);
  execSync('node tools/build.mjs', { stdio: 'inherit' });
  const built = fs.readFileSync('index.html', 'utf8');
  for (const u of [...Object.values(urls), coreUrl]) must(built.includes(u), 'missing from built index.html: ' + u);
  const iActions = built.indexOf('pages/more/ai-coach/actions/app-actions.js');
  const iFiles = built.indexOf('pages/more/ai-coach/files/files.js');
  let prev = iActions;
  for (const x of ORDER) { const at = built.indexOf(urls[x.name]); must(at > prev, 'script tag order is wrong for ' + x.name); prev = at; }
  must(prev < iFiles, 'tool tags must load before files.js');

  sw = sw.replace(m[0], () => 'const APP_CODE = ' + JSON.stringify(arr, null, 1) + ';');
  const v = /const VERSION = 'v(\d+)';/.exec(sw);
  must(!!v, 'VERSION not found in sw.js');
  sw = sw.replace(v[0], () => `const VERSION = 'v${Number(v[1]) + 1}';`);
  fs.writeFileSync('sw.js', sw);

  fs.rmSync(STAGE, { recursive: true, force: true }); // staging folder is not part of the app (tools/smoke stays: it is the regression test)

  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(`${OUT}/tools-alarms-page-step3-report.md`,
    `tools split step 3: alarms-page — "من الجهاز" picker tools + stop ringing alarm\n\n` +
    `Checks that passed before writing:\n` +
    `- smoke test of all 14 tools + the shared picker helper in a sandbox (${checks} checks: picker card flow, custom sound for alarm and timer, stop ringing alarm, update / toggle / delete / self notes / task reminders, bad input, ambiguous names)\n` +
    `- the new names did not exist anywhere else in the code\n` +
    `- every tool file runs alone and defines exactly its own tool; the helper defines window.aiAskUserToPickFile\n` +
    `- ${CORE} still parses, the 3 new names are in the "timer" group, keyword regex widened\n` +
    `- built index.html has all ${ORDER.length} tags in order, after app-actions.js and before files.js\n\n` +
    `Files:\n${ORDER.map((x) => `- ${urls[x.name]}${x.staged ? (BRAND_NEW.has(x.name) ? ' (new)' : ' (rewritten)') : ''}`).join('\n')}\n- ${coreUrl}\n\n` +
    `sw.js VERSION bumped to v${Number(v[1]) + 1}\n`);
  console.log('alarms-page step 3 applied:', ORDER.length, 'files');
}

main().catch((e) => {
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(`${OUT}/error-tools-split.txt`, String((e && e.stack) || e) + '\n');
  console.error(e);
  process.exit(1);
});
