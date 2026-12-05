// Step 4 of the AI-coach tools split — "التنبيهات" page (folder pages/more/ai-coach/tools/alarms-page):
//  - NEW sub-folder sound-preview/ with 2 tools: preview_sounds (plays several sounds one after the other in ONE call, runs in the background)
//    and stop_sound_preview. Fixes: asking the coach to play all the sounds played only the last one (every preview stops the previous one)
//    and the coach then claimed it played all of them.
//  - set_timer_end_sound: its preview param description now says it plays ONE sound and points to preview_sounds (patched in place, one exact anchor)
//  - registers the 2 new names in the "timer" group of legacy/js/031-aiAgentCore.js and widens the keyword regex (نغم[ةه] -> نغم)
//  - rewrites the script tags in src/index.template.html and the APP_CODE list in sw.js (+ ?v= hashes, VERSION+1), rebuilds index.html
// Nothing is committed unless every check passes (a failing check exits with code 1, so the workflow stops before commit and deploy).
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';

const OUT = '_refactor';
const PARENT = 'pages/more/ai-coach/tools/alarms-page';
const STAGE = 'tools/new-tools-4';
const CORE = 'legacy/js/031-aiAgentCore.js';
const t = (dir, name, staged = false, patched = false) => ({ dir, name, staged, patched });
const CURRENT = [
  t('_shared', 'ask-user-to-pick-file'),
  t('alarms', 'create_alarm'), t('alarms', 'list_alarms'), t('alarms', 'delete_alarm'), t('alarms', 'link_alarm_to_task'),
  t('alarms', 'update_alarm'), t('alarms', 'toggle_alarm'), t('alarms', 'stop_ringing_alarm'), t('alarms', 'pick_alarm_sound_file'),
  t('self-notes', 'create_self_note'), t('self-notes', 'list_self_notes'), t('self-notes', 'update_self_note'), t('self-notes', 'delete_self_note'), t('self-notes', 'toggle_self_note'),
  t('task-reminders', 'set_task_reminder'), t('task-reminders', 'list_task_reminders'),
  t('timer-end-sound', 'set_timer_end_sound', false, true), t('timer-end-sound', 'get_timer_end_sound'), t('timer-end-sound', 'pick_timer_end_sound_file')
];
const ADDED = [t('sound-preview', 'preview_sounds', true), t('sound-preview', 'stop_sound_preview', true)];
const ORDER = [...CURRENT, ...ADDED];
const NEW_TOOL_NAMES = ADDED.map((x) => x.name);
const fileOf = (x) => `${PARENT}/${x.dir}/${x.name}.js`;
const PATCH_FROM = `'true لو عايز تسمّعه النغمة دلوقتي (اختياري)'`;
const PATCH_TO = `'true لو عايز تسمّعه النغمة دلوقتي (اختياري) — بتسمّع نغمة واحدة بس؛ لو عايز تسمّع أكتر من نغمة ورا بعض استخدم preview_sounds'`;

const sha8 = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 8);
const must = (cond, msg) => { if (!cond) throw new Error(msg); };
const count = (s, needle) => s.split(needle).length - 1;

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
  if (fs.existsSync(`${PARENT}/sound-preview/preview_sounds.js`) && !fs.existsSync(STAGE)) { console.log('already applied, nothing to do'); return; }
  for (const x of ORDER) {
    if (x.staged) must(fs.existsSync(`${STAGE}/${x.dir}/${x.name}.js`), `missing staged file: ${x.dir}/${x.name}.js`);
    else must(fs.existsSync(fileOf(x)), `missing existing tool file: ${fileOf(x)}`);
  }
  for (const x of ADDED) must(!fs.existsSync(fileOf(x)), 'partial state: ' + x.name + ' already exists');

  // 1) bodies: staged files, the patched set_timer_end_sound, the rest byte for byte
  const bodies = {};
  for (const x of ORDER) {
    let body = fs.readFileSync(x.staged ? `${STAGE}/${x.dir}/${x.name}.js` : fileOf(x), 'utf8');
    if (x.patched) {
      must(count(body, PATCH_FROM) === 1, 'patch anchor must appear exactly once in ' + x.name + ', found ' + count(body, PATCH_FROM));
      must(!body.includes('preview_sounds'), x.name + ' already mentions preview_sounds');
      body = body.replace(PATCH_FROM, () => PATCH_TO);
    }
    must(body.startsWith('/* ' + fileOf(x)), 'header path mismatch in ' + fileOf(x));
    bodies[x.name] = body;
    const ctx = vm.createContext({});
    vm.runInContext('var APP_ACTIONS = {}; var window = this;', ctx);
    vm.runInContext(body, ctx, { timeout: 5000 });
    if (x.dir !== '_shared') {
      const def = vm.runInContext('APP_ACTIONS', ctx);
      const keys = Object.keys(def);
      must(keys.length === 1 && keys[0] === x.name && typeof def[x.name].handler === 'function' && typeof def[x.name].description === 'string', 'bad tool file: ' + x.name);
    }
  }

  // 2) smoke tests on the final content (the whole folder laid out in a temp dir): the old suite (strict, 14 tools) + the new one
  const tmp = fs.mkdtempSync('/tmp/alarms-page-check-');
  for (const x of ORDER) { fs.mkdirSync(path.join(tmp, x.dir), { recursive: true }); fs.writeFileSync(path.join(tmp, x.dir, x.name + '.js'), bodies[x.name]); }
  const smokeOld = await import('./smoke/alarms-page.mjs');
  const smokeNew = await import('./smoke/sound-preview.mjs');
  const checks = smokeOld.runSmoke(tmp, { strict: true }) + (await smokeNew.runSmoke(tmp));
  fs.rmSync(tmp, { recursive: true, force: true });

  // 3) the new names must not exist anywhere else in the code already
  const scanRoots = ['pages', 'legacy/js', 'coach', 'core', 'asr'];
  const rootJs = fs.readdirSync('.').filter((f) => /\.js$/.test(f) && f !== 'sw.js');
  for (const f of [...scanRoots.flatMap((d) => walk(d)), ...rootJs]) {
    if (f.startsWith(STAGE) || f.startsWith('legacy/js/data')) continue;
    if (fs.statSync(f).size > 6 * 1024 * 1024) continue;
    const txt = fs.readFileSync(f, 'utf8');
    for (const n of NEW_TOOL_NAMES) if (new RegExp(`(?<![A-Za-z0-9_])${n}(?![A-Za-z0-9_])`).test(txt) && !f.startsWith(PARENT + '/timer-end-sound/set_timer_end_sound')) throw new Error(`new name "${n}" already appears in ${f}`);
  }

  const urls = {};
  for (const x of ORDER) urls[x.name] = `${fileOf(x)}?v=${sha8(bodies[x.name])}`;

  // 4) agent core: register the 2 new tools in the timer group + widen the keyword regex
  let core = fs.readFileSync(CORE, 'utf8');
  const lines = core.split('\n');
  const ti = lines.findIndex((l) => /^\s*timer:\[/.test(l));
  const ki = lines.findIndex((l) => /^\s*timer:\/\(/.test(l));
  must(ti !== -1 && ki !== -1, 'timer group / keyword lines not found in ' + CORE);
  must(count(lines[ti], `'pick_timer_end_sound_file',`) === 1, 'timer group anchor (pick_timer_end_sound_file) not found exactly once');
  must(count(lines[ki], '|نغم[ةه]|') === 1, 'keyword anchor (نغم[ةه]) not found exactly once');
  for (const n of NEW_TOOL_NAMES) must(!core.includes(`'${n}'`), n + ' is already registered in the agent core');
  lines[ti] = lines[ti].replace(`'pick_timer_end_sound_file',`, () => `'pick_timer_end_sound_file',${NEW_TOOL_NAMES.map((n) => `'${n}'`).join(',')},`);
  lines[ki] = lines[ki].replace('|نغم[ةه]|', () => '|نغم|');
  core = lines.join('\n');
  new vm.Script(core, { filename: CORE });
  const timerLine = core.split('\n').find((l) => /^\s*timer:\[/.test(l));
  for (const n of NEW_TOOL_NAMES) must(timerLine.includes(`'${n}'`), 'not registered in the timer group: ' + n);
  const coreUrl = `${CORE}?v=${sha8(core)}`;

  // 5) template: rebuild the block of alarms-page tags (19 -> 21), refresh the agent-core tag hash
  let tpl = fs.readFileSync('src/index.template.html', 'utf8');
  const tagRe = /<script\b[^>]*\bsrc="pages\/more\/ai-coach\/tools\/alarms-page\/([a-z_-]+)\/([a-z_-]+)\.js(?:\?v=[0-9a-f]+)?"[^>]*><\/script>/g;
  const hits = [...tpl.matchAll(tagRe)];
  must(hits.length === CURRENT.length && hits.every((h, k) => h[1] === CURRENT[k].dir && h[2] === CURRENT[k].name), 'expected the current ' + CURRENT.length + ' alarms-page tags in order, found: ' + hits.map((h) => h[1] + '/' + h[2]).join(','));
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
  must(idx.length === CURRENT.length && idx[idx.length - 1] - idx[0] === CURRENT.length - 1, 'expected ' + CURRENT.length + ' contiguous alarms-page entries in APP_CODE, found ' + idx.length);
  arr.splice(idx[0], CURRENT.length, ...ORDER.map((x) => urls[x.name]));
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

  fs.rmSync(STAGE, { recursive: true, force: true });

  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(`${OUT}/tools-alarms-page-step4-report.md`,
    `tools split step 4: alarms-page — preview_sounds / stop_sound_preview\n\n` +
    `Checks that passed before writing:\n` +
    `- smoke tests in a sandbox (${checks} checks): the 14 existing tools + shared helper, and the new sound-preview tools (all sounds in order in one call, explicit order, custom file, stop in the middle, new run replaces the old one, bad input, gap clamp, list cap)\n` +
    `- the new names did not exist anywhere else in the code\n` +
    `- set_timer_end_sound patched at one exact anchor (preview description only)\n` +
    `- ${CORE} still parses, the 2 new names are in the "timer" group\n` +
    `- built index.html has all ${ORDER.length} tags in order, after app-actions.js and before files.js\n\n` +
    `Files:\n${ORDER.filter((x) => x.staged || x.patched).map((x) => `- ${urls[x.name]}${x.staged ? ' (new)' : ' (patched)'}`).join('\n')}\n- ${coreUrl}\n\n` +
    `sw.js VERSION bumped to v${Number(v[1]) + 1}\n`);
  console.log('alarms-page step 4 applied:', ORDER.length, 'files');
}

main().catch((e) => {
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(`${OUT}/error-tools-split.txt`, String((e && e.stack) || e) + '\n');
  console.error(e);
  process.exit(1);
});
