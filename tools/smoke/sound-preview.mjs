// Smoke test for preview_sounds + stop_sound_preview (folder pages/more/ai-coach/tools/alarms-page/sound-preview).
// Sandbox (vm) with stubbed sound functions; setTimeout is stubbed so "playback" ends after a few polls. Throws on the first failed check.
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const TOOLS = ['preview_sounds', 'stop_sound_preview'];

const STUBS = `
var APP_ACTIONS = {}; var window = this;
var ALARM_SOUNDS = [{id:'classic',label:'🔔 كلاسيكي'},{id:'soft',label:'🌊 هادئ'},{id:'urgent',label:'⚡ حاد'},{id:'chime',label:'🎐 جرس'}];
var timerAlarmCustomSoundDataUrl = null;
var activePreviewCtx = null, activePreviewAudio = null;
var __seq = [], __calls = [], __bubbles = [], __polls = 0;
function appendAIBubble(t, m){ __bubbles.push(m); }
function stopAllSoundPreviews(){ activePreviewCtx = null; activePreviewAudio = null; __calls.push('stop'); }
function playPreviewTone(id){ __seq.push(id); activePreviewCtx = {}; __polls = 0; }
function playJoyfulSound(){ __seq.push('default'); }
function playPreviewCustomAudio(u){ __seq.push('custom'); activePreviewAudio = {}; __polls = 0; }
var setTimeout = function(fn){ __polls++; if (__polls >= 3) { activePreviewCtx = null; activePreviewAudio = null; } Promise.resolve().then(fn); };
`;

export async function runSmoke(baseDir) {
  let checks = 0;
  const ok = (cond, msg) => { checks++; if (!cond) throw new Error('smoke check failed (sound-preview): ' + msg); };
  const ctx = vm.createContext({});
  vm.runInContext(STUBS, ctx);
  const ev = (code) => vm.runInContext(code, ctx);
  const call = (name, args) => ev('APP_ACTIONS.' + name).handler(args);
  const seq = () => JSON.stringify(ev('__seq'));
  const reset = () => ev('__seq.length = 0; __calls.length = 0; __bubbles.length = 0; window.aiSoundPreviewRun = undefined; activePreviewCtx = null; activePreviewAudio = null;');

  for (const n of TOOLS) {
    const file = path.join(baseDir, 'sound-preview', n + '.js');
    ok(fs.existsSync(file), 'missing file ' + file);
    vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file, timeout: 5000 });
    const def = ev('APP_ACTIONS.' + n);
    ok(def && typeof def.description === 'string' && def.description.length > 10 && typeof def.handler === 'function', n + ': definition');
    ok(def.parameters && def.parameters.type === 'object' && typeof def.parameters.properties === 'object', n + ': parameters');
  }

  // 1) no list => every built-in sound, in order, in ONE call (no custom without a stored file)
  reset();
  let r = call('preview_sounds', {});
  ok(r.status === 'ok' && r.started === true && r.count === 5, 'default list: ' + JSON.stringify(r));
  ok(r.message.includes('متقولش إنها خلصت'), 'result tells the model the playback is still running');
  await ev('window.aiSoundPreviewRun.done');
  ok(seq() === JSON.stringify(['default', 'classic', 'soft', 'urgent', 'chime']), 'all sounds played in order: ' + seq());
  ok(ev('window.aiSoundPreviewRun.finished') === true, 'run marked finished');

  // 2) custom file included when stored
  reset(); ev(`timerAlarmCustomSoundDataUrl = 'data:audio/mpeg;base64,x'`);
  r = call('preview_sounds', {});
  ok(r.count === 6, 'custom included when a file is stored');
  await ev('window.aiSoundPreviewRun.done');
  ok(seq() === JSON.stringify(['default', 'classic', 'soft', 'urgent', 'chime', 'custom']), 'custom plays last: ' + seq());
  ev(`timerAlarmCustomSoundDataUrl = null`);

  // 3) explicit list keeps its order
  reset();
  r = call('preview_sounds', { sounds: ['chime', 'soft'] });
  await ev('window.aiSoundPreviewRun.done');
  ok(r.count === 2 && seq() === JSON.stringify(['chime', 'soft']), 'explicit order: ' + seq());

  // 4) bad input starts nothing
  reset();
  ok(call('preview_sounds', { sounds: ['classic', 'bogus'] }).status === 'error' && seq() === '[]' && ev('window.aiSoundPreviewRun') === undefined, 'unknown sound rejected, nothing played');
  ok(call('preview_sounds', { sounds: ['custom'] }).status === 'error' && seq() === '[]', 'custom without a stored file rejected');

  // 5) gap clamp + list cap
  reset();
  ok(call('preview_sounds', { sounds: ['soft'], gapMs: 99999 }).gapMs === 3000, 'gap max');
  ok(call('preview_sounds', { sounds: ['soft'], gapMs: 5 }).gapMs === 200, 'gap min');
  ok(call('preview_sounds', { sounds: ['soft'] }).gapMs === 600, 'gap default');
  await ev('window.aiSoundPreviewRun.done');
  reset();
  r = call('preview_sounds', { sounds: new Array(20).fill('chime') });
  await ev('window.aiSoundPreviewRun.done');
  ok(r.count === 12 && ev('__seq.length') === 12, 'list capped at 12');

  // 6) stop in the middle
  reset();
  call('preview_sounds', {});
  r = call('stop_sound_preview', {});
  ok(r.status === 'ok' && r.stoppedAt === 1 && r.total === 5, 'stop reports where it stopped: ' + JSON.stringify(r));
  await ev('window.aiSoundPreviewRun.done');
  ok(seq() === JSON.stringify(['default']) && ev('window.aiSoundPreviewRun.finished') === false, 'nothing else plays after stop: ' + seq());
  r = call('stop_sound_preview', {});
  ok(r.status === 'ok' && r.stoppedAt === undefined, 'stop with nothing running is harmless');

  // 7) a new run cancels the old one and the old one never touches the new sound
  reset();
  call('preview_sounds', {});
  const oldRun = ev('window.aiSoundPreviewRun');
  call('preview_sounds', { sounds: ['chime'] });
  await oldRun.done;
  await ev('window.aiSoundPreviewRun.done');
  ok(seq() === JSON.stringify(['default', 'chime']) && oldRun.cancelled === true, 'new run replaces the old run: ' + seq());

  // 8) missing sound helpers => clean error
  reset();
  ev('playPreviewTone = undefined');
  ok(call('preview_sounds', {}).status === 'error', 'clean error when the preview helpers are missing');
  return checks;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runSmoke(path.resolve(process.argv[2] || '.')).then((n) => console.log('smoke ok, checks passed:', n));
}
