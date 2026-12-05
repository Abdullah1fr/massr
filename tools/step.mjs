// Step 5 of the AI-coach tools split — "التنبيهات" page (folder pages/more/ai-coach/tools/alarms-page): UX polish, no new tools.
//  - preview_sounds: the call now WAITS until the sounds finish (when the whole thing is <= 45s) and reports finished / stoppedAt,
//    so the coach can truthfully say "done" and ask which sound the user liked (before, it answered at once and the coach spoke over the sounds);
//    plus a small on-screen strip with "2 / 5 — name" and a stop button (visible on any page and over the voice-call screen)
//  - stop_sound_preview: also removes that strip
//  - _shared/ask-user-to-pick-file.js: the "choose file" card is now a centered dialog (tap outside / cancel / auto-close after 2 min)
//    instead of a card at the bottom that could sit on top of the chat input bar
//  - rewrites the ?v= hashes of the changed files in src/index.template.html and the APP_CODE list in sw.js (+ VERSION+1), rebuilds index.html
// Nothing is committed unless every check passes (a failing check exits with code 1, so the workflow stops before commit and deploy).
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';

const OUT = '_refactor';
const PARENT = 'pages/more/ai-coach/tools/alarms-page';
const STAGE = 'tools/new-tools-5';
const t = (dir, name, staged = false, helper = false) => ({ dir, name, staged, helper });
// the 21 files, in the order of their script tags (same as before this step; only the 3 staged ones change)
const ORDER = [
  t('_shared', 'ask-user-to-pick-file', true, true),
  t('alarms', 'create_alarm'), t('alarms', 'list_alarms'), t('alarms', 'delete_alarm'), t('alarms', 'link_alarm_to_task'),
  t('alarms', 'update_alarm'), t('alarms', 'toggle_alarm'), t('alarms', 'stop_ringing_alarm'), t('alarms', 'pick_alarm_sound_file'),
  t('self-notes', 'create_self_note'), t('self-notes', 'list_self_notes'), t('self-notes', 'update_self_note'), t('self-notes', 'delete_self_note'), t('self-notes', 'toggle_self_note'),
  t('task-reminders', 'set_task_reminder'), t('task-reminders', 'list_task_reminders'),
  t('timer-end-sound', 'set_timer_end_sound'), t('timer-end-sound', 'get_timer_end_sound'), t('timer-end-sound', 'pick_timer_end_sound_file'),
  t('sound-preview', 'preview_sounds', true), t('sound-preview', 'stop_sound_preview', true)
];
const fileOf = (x) => `${PARENT}/${x.dir}/${x.name}.js`;

const sha8 = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 8);
const must = (cond, msg) => { if (!cond) throw new Error(msg); };

async function main() {
  const prevFile = fileOf(ORDER.find((x) => x.name === 'preview_sounds'));
  if (fs.existsSync(prevFile) && fs.readFileSync(prevFile, 'utf8').includes('aiSoundPreviewChip') && !fs.existsSync(STAGE)) { console.log('already applied, nothing to do'); return; }
  for (const x of ORDER) {
    if (x.staged) must(fs.existsSync(`${STAGE}/${x.dir}/${x.name}.js`), `missing staged file: ${x.dir}/${x.name}.js`);
    else must(fs.existsSync(fileOf(x)), `missing existing tool file: ${fileOf(x)}`);
  }

  // 1) bodies: staged files replace the 3 changed ones, the other 18 are kept byte for byte; each file must run alone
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

  // 2) smoke tests on the final content (whole folder laid out in a temp dir): the 14 older tools + helper, the sound preview, the pick dialog
  const tmp = fs.mkdtempSync('/tmp/alarms-page-check-');
  for (const x of ORDER) { fs.mkdirSync(path.join(tmp, x.dir), { recursive: true }); fs.writeFileSync(path.join(tmp, x.dir, x.name + '.js'), bodies[x.name]); }
  const smokeOld = await import('./smoke/alarms-page.mjs');
  const smokeSound = await import('./smoke/sound-preview.mjs');
  const smokeCard = await import('./smoke/pick-card.mjs');
  const checks = smokeOld.runSmoke(tmp, { strict: true }) + (await smokeSound.runSmoke(tmp)) + smokeCard.runSmoke(tmp);
  fs.rmSync(tmp, { recursive: true, force: true });

  const urls = {};
  for (const x of ORDER) urls[x.name] = `${fileOf(x)}?v=${sha8(bodies[x.name])}`;

  // 3) template: the 21 tags keep their order, only the ?v= hashes change
  let tpl = fs.readFileSync('src/index.template.html', 'utf8');
  const tagRe = /<script\b[^>]*\bsrc="pages\/more\/ai-coach\/tools\/alarms-page\/([a-z_-]+)\/([a-z_-]+)\.js(?:\?v=[0-9a-f]+)?"[^>]*><\/script>/g;
  const hits = [...tpl.matchAll(tagRe)];
  must(hits.length === ORDER.length && hits.every((h, k) => h[1] === ORDER[k].dir && h[2] === ORDER[k].name), 'expected the current ' + ORDER.length + ' alarms-page tags in order, found: ' + hits.map((h) => h[1] + '/' + h[2]).join(','));
  for (let k = 0; k + 1 < hits.length; k++) must(tpl.slice(hits[k].index + hits[k][0].length, hits[k + 1].index).trim() === '', 'something sits between the alarms-page tags');
  const sep = tpl.slice(hits[0].index + hits[0][0].length, hits[1].index);
  const withSrc = (u) => hits[0][0].replace(/\bsrc="[^"]*"/, () => `src="${u}"`);
  const lastHit = hits[hits.length - 1];
  tpl = tpl.slice(0, hits[0].index) + ORDER.map((x) => withSrc(urls[x.name])).join(sep) + tpl.slice(lastHit.index + lastHit[0].length);

  // 4) service worker precache list
  let sw = fs.readFileSync('sw.js', 'utf8');
  const m = /const APP_CODE = (\[[\s\S]*?\]);/.exec(sw);
  must(!!m, 'APP_CODE not found in sw.js');
  const arr = JSON.parse(m[1]);
  const idx = arr.map((x, i) => (x.startsWith(PARENT + '/') ? i : -1)).filter((i) => i !== -1);
  must(idx.length === ORDER.length && idx[idx.length - 1] - idx[0] === ORDER.length - 1, 'expected ' + ORDER.length + ' contiguous alarms-page entries in APP_CODE, found ' + idx.length);
  arr.splice(idx[0], ORDER.length, ...ORDER.map((x) => urls[x.name]));

  // everything verified: write
  for (const x of ORDER) if (x.staged) { fs.mkdirSync(path.dirname(fileOf(x)), { recursive: true }); fs.writeFileSync(fileOf(x), bodies[x.name]); }
  fs.writeFileSync('src/index.template.html', tpl);
  execSync('node tools/build.mjs', { stdio: 'inherit' });
  const built = fs.readFileSync('index.html', 'utf8');
  for (const u of Object.values(urls)) must(built.includes(u), 'missing from built index.html: ' + u);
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
  fs.writeFileSync(`${OUT}/tools-alarms-page-step5-report.md`,
    `tools split step 5: alarms-page — UX polish (sound preview strip + wait-for-finish, centered file dialog)\n\n` +
    `Checks that passed before writing:\n` +
    `- smoke tests in a sandbox (${checks} checks): the 14 older tools + helper, preview_sounds / stop_sound_preview (waits and reports finished, on-screen strip text, stop button, stop tool, replaced run, background mode for long lists, no DOM), the pick dialog (centered, tap outside, cancel, auto-close, failing callback)\n` +
    `- the 18 untouched tool files are byte for byte the same; every file runs alone and defines exactly its own tool\n` +
    `- built index.html has all ${ORDER.length} tags in order, after app-actions.js and before files.js\n\n` +
    `Files:\n${ORDER.filter((x) => x.staged).map((x) => `- ${urls[x.name]} (changed)`).join('\n')}\n\n` +
    `sw.js VERSION bumped to v${Number(v[1]) + 1}\n`);
  console.log('alarms-page step 5 applied:', ORDER.filter((x) => x.staged).length, 'files changed');
}

main().catch((e) => {
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(`${OUT}/error-tools-split.txt`, String((e && e.stack) || e) + '\n');
  console.error(e);
  process.exit(1);
});
