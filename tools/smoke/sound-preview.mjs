// Smoke test for preview_sounds + stop_sound_preview (folder pages/more/ai-coach/tools/app-control/6-more/notifications/sound-preview).
// Sandbox (vm) with stubbed sound functions + a tiny DOM; setTimeout is stubbed so "playback" ends after a few polls. Throws on the first failed check.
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
var __seq = [], __calls = [], __bubbles = [], __polls = 0, __texts = [], __dom = {};
function appendAIBubble(t, m){ __bubbles.push(m); }
function stopAllSoundPreviews(){ activePreviewCtx = null; activePreviewAudio = null; __calls.push('stop'); }
function playPreviewTone(id){ __seq.push(id); activePreviewCtx = {}; __polls = 0; }
function playJoyfulSound(){ __seq.push('default'); }
function playPreviewCustomAudio(u){ __seq.push('custom'); activePreviewAudio = {}; __polls = 0; }
var setTimeout = function(fn){ __polls++; if (__polls >= 3) { activePreviewCtx = null; activePreviewAudio = null; } Promise.resolve().then(fn); };
function __mk(tag){
  var e = { tagName: tag, style: {}, children: [], removed: false,
    appendChild: function(c){ this.children.push(c); return c; },
    setAttribute: function(){},
    remove: function(){ this.removed = true; if (this.id && __dom[this.id] === this) delete __dom[this.id]; } };
  var t = '';
  Object.defineProperty(e, 'textContent', { get: function(){ return t; }, set: function(v){ t = String(v); __texts.push(t); } });
  return e;
}
var document = {
  getElementById: function(id){ return __dom[id] || null; },
  createElement: __mk,
  body: { appendChild: function(c){ if (c.id) __dom[c.id] = c; return c; } }
};
`;

export async function runSmoke(baseDir) {
  let checks = 0;
  const ok = (cond, msg) => { checks++; if (!cond) throw new Error('smoke check failed (sound-preview): ' + msg); };
  const ctx = vm.createContext({});
  vm.runInContext(STUBS, ctx);
  const ev = (code) => vm.runInContext(code, ctx);
  const call = (name, args) => ev('APP_ACTIONS.' + name).handler(args);
  const seq = () => JSON.stringify(ev('__seq'));
  const reset = () => ev('__seq.length = 0; __calls.length = 0; __bubbles.length = 0; __texts.length = 0; window.aiSoundPreviewRun = undefined; activePreviewCtx = null; activePreviewAudio = null; for (var k in __dom) delete __dom[k];');

  for (const n of TOOLS) {
    const file = path.join(baseDir, 'sound-preview', n + '.js');
    ok(fs.existsSync(file), 'missing file ' + file);
    vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file, timeout: 5000 });
    const def = ev('APP_ACTIONS.' + n);
    ok(def && typeof def.description === 'string' && def.description.length > 10 && typeof def.handler === 'function', n + ': definition');
    ok(def.parameters && def.parameters.type === 'object' && typeof def.parameters.properties === 'object', n + ': parameters');
  }

  // 1) no list => every built-in sound, in order, in ONE call; the tool waits and reports that it finished
  reset();
  let r = await call('preview_sounds', {});
  ok(r.status === 'ok' && r.finished === true && r.count === 5 && r.gapMs === 600, 'default list finished: ' + JSON.stringify(r));
  ok(seq() === JSON.stringify(['default', 'classic', 'soft', 'urgent', 'chime']), 'all sounds played in order: ' + seq());
  ok(ev('window.aiSoundPreviewRun.finished') === true, 'run marked finished');
  ok(r.message.includes('عجبته'), 'result tells the model to ask which one the user liked');
  // the on-screen chip showed the position + name of every sound, and is gone at the end
  const texts = ev('__texts.slice()');
  ok(texts.some((t) => t.includes('1 / 5') && t.includes('الافتراضي')), 'chip shows 1 / 5 default: ' + JSON.stringify(texts));
  ok(texts.some((t) => t.includes('2 / 5') && t.includes('كلاسيكي')), 'chip shows 2 / 5 classic');
  ok(texts.some((t) => t.includes('5 / 5') && t.includes('جرس')), 'chip shows 5 / 5 chime');
  ok(texts.some((t) => t.includes('خلّص')), 'chip shows the finished text');
  ok(ev('__dom["aiSoundPreviewChip"]') === undefined, 'chip removed after finishing');

  // 2) custom file included when stored
  reset(); ev(`timerAlarmCustomSoundDataUrl = 'data:audio/mpeg;base64,x'`);
  r = await call('preview_sounds', {});
  ok(r.count === 6 && r.finished === true && seq() === JSON.stringify(['default', 'classic', 'soft', 'urgent', 'chime', 'custom']), 'custom plays last: ' + seq());
  ev(`timerAlarmCustomSoundDataUrl = null`);

  // 3) explicit list keeps its order
  reset();
  r = await call('preview_sounds', { sounds: ['chime', 'soft'] });
  ok(r.count === 2 && r.finished === true && seq() === JSON.stringify(['chime', 'soft']), 'explicit order: ' + seq());

  // 4) bad input starts nothing (no chip either)
  reset();
  ok(call('preview_sounds', { sounds: ['classic', 'bogus'] }).status === 'error' && seq() === '[]' && ev('window.aiSoundPreviewRun') === undefined && ev('__dom["aiSoundPreviewChip"]') === undefined, 'unknown sound rejected, nothing played, no chip');
  ok(call('preview_sounds', { sounds: ['custom'] }).status === 'error' && seq() === '[]', 'custom without a stored file rejected');

  // 5) gap clamp + list cap
  reset();
  ok((await call('preview_sounds', { sounds: ['soft'], gapMs: 5 })).gapMs === 200, 'gap min');
  ok((await call('preview_sounds', { sounds: ['soft'] })).gapMs === 600, 'gap default');
  reset();
  r = call('preview_sounds', { sounds: new Array(20).fill('chime'), gapMs: 99999 }); // 12 x (1.8 + 3) = 58s > 45s => background mode, answers at once
  ok(r.started === true && r.finished === undefined && r.gapMs === 3000 && r.count === 12 && r.message.includes('متقولش إنها خلصت'), 'very long list: background mode + cap 12 + gap max: ' + JSON.stringify(r));
  await ev('window.aiSoundPreviewRun.done');
  ok(ev('__seq.length') === 12, 'all 12 played in the background');

  // 6) stop (tool) in the middle: the waiting call reports where it stopped, the chip is removed
  reset();
  const p1 = call('preview_sounds', {});
  ok(!!ev('__dom["aiSoundPreviewChip"]'), 'chip is on screen while playing');
  const s1 = call('stop_sound_preview', {});
  ok(s1.status === 'ok' && s1.stoppedAt === 1 && s1.total === 5, 'stop reports where it stopped: ' + JSON.stringify(s1));
  ok(ev('__dom["aiSoundPreviewChip"]') === undefined, 'stop removes the chip');
  r = await p1;
  ok(r.finished === false && r.stoppedAt === 1 && r.stoppedByUser === true && r.message.includes('ما اتسمعتش'), 'waiting call reports the early stop: ' + JSON.stringify(r));
  ok(seq() === JSON.stringify(['default']) && ev('window.aiSoundPreviewRun.finished') === false, 'nothing else plays after stop: ' + seq());
  const s2 = call('stop_sound_preview', {});
  ok(s2.status === 'ok' && s2.stoppedAt === undefined, 'stop with nothing running is harmless');

  // 7) the user taps the stop button on the chip
  reset();
  const p2 = call('preview_sounds', {});
  const chip = ev('__dom["aiSoundPreviewChip"]');
  const btn = chip.children.find((c) => c.tagName === 'button');
  ok(!!btn && typeof btn.onclick === 'function', 'chip has a stop button');
  btn.onclick();
  ok(ev('__dom["aiSoundPreviewChip"]') === undefined && ev('__calls').includes('stop'), 'tapping stop removes the chip and stops the sound');
  r = await p2;
  ok(r.finished === false && r.stoppedByUser === true && r.stoppedAt === 1, 'the waiting call knows the user stopped it: ' + JSON.stringify(r));

  // 8) a new run replaces the old one: the old call says it was replaced, the old run never touches the new sound or chip
  reset();
  const pa = call('preview_sounds', {});
  const pb = call('preview_sounds', { sounds: ['chime'] });
  const ra = await pa, rb = await pb;
  ok(ra.replaced === true && ra.finished === false, 'old call says it was replaced: ' + JSON.stringify(ra));
  ok(rb.finished === true && seq() === JSON.stringify(['default', 'chime']), 'new run replaces the old run: ' + seq());

  // 9) works even if there is no DOM at all (no chip, same result)
  reset();
  ev('var __doc = document; document = undefined;');
  r = await call('preview_sounds', { sounds: ['soft'] });
  ok(r.finished === true && seq() === JSON.stringify(['soft']), 'no DOM: still plays and finishes');
  ev('document = __doc;');

  // 10) missing sound helpers => clean error
  reset();
  ev('playPreviewTone = undefined');
  ok(call('preview_sounds', {}).status === 'error', 'clean error when the preview helpers are missing');
  return checks;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runSmoke(path.resolve(process.argv[2] || '.')).then((n) => console.log('smoke ok, checks passed:', n));
}
