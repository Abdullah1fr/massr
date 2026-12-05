// Smoke test for the coach tools of the "التنبيهات" page (folder pages/more/ai-coach/tools/app-control/6-more/notifications):
// loads every tool file in a sandbox (vm) with stubbed app globals and runs real flows
// (update / toggle / stop / pick-file / self notes / task reminders / timer end sound). Throws on the first failed check.
// strict=true  => all 14 tools + the shared helper must exist (used by tools/step.mjs); strict=false => sections whose files are missing are skipped.
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const TOOLS = {
  'alarms': ['update_alarm', 'toggle_alarm', 'stop_ringing_alarm', 'pick_alarm_sound_file'],
  'reminders': ['create_self_note', 'list_self_notes', 'update_self_note', 'delete_self_note', 'toggle_self_note'],
  'task-reminders': ['set_task_reminder', 'list_task_reminders'],
  'timer-end-sound': ['set_timer_end_sound', 'get_timer_end_sound', 'pick_timer_end_sound_file']
};
const HELPER = '_shared/ask-user-to-pick-file.js';

const STUBS = `
var APP_ACTIONS = {};
var alarms = [], selfNotes = [], tasks = [];
var ringingAlarm = null;
var timerAlarmSoundChoice = 'default', timerAlarmCustomSoundDataUrl = null;
var ALARM_SOUNDS = [{id:'classic',label:'🔔 كلاسيكي'},{id:'soft',label:'🌊 هادئ'},{id:'urgent',label:'⚡ حاد'},{id:'chime',label:'🎐 جرس'}];
var __calls = [], __bubbles = [], __toasts = [], __ls = {}, __els = [], __dom = {}, __timerFile = null;
function __rec(n){ return function(){ __calls.push(n); }; }
var saveAlarms = __rec('saveAlarms'), renderAlarmsList = __rec('renderAlarmsList'), ensureExactAlarmPermission = __rec('ensureExactAlarmPermission');
var syncAlarmToNative = __rec('syncAlarmToNative'), saveSelfNotes = __rec('saveSelfNotes'), renderSelfNotesList = __rec('renderSelfNotesList');
var syncSelfNoteToNative = __rec('syncSelfNoteToNative'), scheduleAllReminders = __rec('scheduleAllReminders');
var ensureReminderPermissionIfNeeded = __rec('ensureReminderPermissionIfNeeded'), renderTaskReminderSection = __rec('renderTaskReminderSection');
var saveTimerAlarmSoundSetting = __rec('saveTimerAlarmSoundSetting'), renderTimerAlarmSoundChips = __rec('renderTimerAlarmSoundChips');
var stopAllSoundPreviews = __rec('stopAllSoundPreviews'), playJoyfulSound = __rec('playJoyfulSound'), previewAlarmSound = __rec('previewAlarmSound');
var playPreviewCustomAudio = function(u){ __calls.push('playPreviewCustomAudio'); };
function stopRingingAlarm(){ __calls.push('stopRingingAlarm'); ringingAlarm = null; }
function handleTimerCustomSoundFile(ev){ __calls.push('handleTimerCustomSoundFile'); __timerFile = ev.target.files[0]; }
function showToast(m){ __toasts.push(m); }
function appendAIBubble(t, m){ __bubbles.push(m); }
function getDateKey(d){ return d.toISOString().slice(0,10); }
function pad2(n){ return String(n).padStart(2,'0'); }
function formatAlarmTime(a){ return pad2(a.hour)+':'+pad2(a.minute)+':'+pad2(a.second||0); }
function findTaskByTitle(t){ return tasks.find(function(x){ return (x.title||'').indexOf(t) !== -1; }); }
function toggleAlarmEnabled(id, en){ var a = alarms.find(function(x){ return x.id === id; }); a.enabled = en; if (en) a.lastFiredKey = null; __calls.push('toggleAlarmEnabled'); }
function toggleSelfNoteEnabled(id, en){ var n = selfNotes.find(function(x){ return x.id === id; }); n.enabled = en; if (en) n.firedAt = null; __calls.push('toggleSelfNoteEnabled'); }
function formatDueDateForDisplay(d){ return String(d); }
function formatReminderOffsetLabel(m){ return m > 0 ? m + ' دقيقة' : 'بدون تنبيه'; }
function FileReader(){}
FileReader.prototype.readAsDataURL = function(f){ this.result = 'data:audio/mpeg;base64,' + (f.name || 'x'); if (this.onload) this.onload(); };
var localStorage = { setItem: function(k, v){ __ls[k] = v; } };
function __mk(tag){
  var e = { tagName: tag, style: {}, children: [], clicked: false, removed: false,
    append: function(){ for (var i = 0; i < arguments.length; i++) this.children.push(arguments[i]); },
    appendChild: function(c){ this.children.push(c); return c; },
    remove: function(){ this.removed = true; if (this.id && __dom[this.id] === this) delete __dom[this.id]; },
    click: function(){ this.clicked = true; } };
  __els.push(e); return e;
}
var document = {
  getElementById: function(id){ if (__dom[id]) return __dom[id]; return { classList: { contains: function(){ return true; } } }; },
  createElement: __mk,
  body: { appendChild: function(c){ if (c.id) __dom[c.id] = c; return c; } }
};
var window = this;
var AndroidNative = { cancelSelfNote: function(id){ __calls.push('cancelSelfNote:' + id); } };
`;

export function runSmoke(baseDir, opts = {}) {
  const strict = !!opts.strict;
  let checks = 0;
  const ok = (cond, msg) => { checks++; if (!cond) throw new Error('smoke check failed: ' + msg); };
  const ctx = vm.createContext({});
  vm.runInContext(STUBS, ctx);
  const ev = (code) => vm.runInContext(code, ctx);
  const call = (name, args) => ev('APP_ACTIONS.' + name).handler(args || {});
  const calls = () => ev('__calls.slice()');
  const reset = () => ev('__calls.length = 0');
  const present = (dir, n) => fs.existsSync(path.join(baseDir, dir, n + '.js'));
  const loaded = new Set();

  // 0) shared helper
  const hf = path.join(baseDir, HELPER);
  ok(fs.existsSync(hf), 'shared helper file missing: ' + HELPER);
  vm.runInContext(fs.readFileSync(hf, 'utf8'), ctx, { filename: hf, timeout: 5000 });
  ok(ev("typeof window.aiAskUserToPickFile") === 'function', 'helper defines window.aiAskUserToPickFile');

  // 1) every tool file loads alone and has a proper definition
  for (const [dir, names] of Object.entries(TOOLS)) {
    for (const n of names) {
      if (!present(dir, n)) { ok(!strict, 'missing tool file in strict mode: ' + dir + '/' + n); continue; }
      const file = path.join(baseDir, dir, n + '.js');
      vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file, timeout: 5000 });
      const def = ev('APP_ACTIONS.' + n);
      ok(def && typeof def.description === 'string' && def.description.length > 10, n + ': description');
      ok(def.parameters && def.parameters.type === 'object' && typeof def.parameters.properties === 'object', n + ': parameters');
      ok(typeof def.handler === 'function', n + ': handler');
      (def.parameters.required || []).forEach((r) => ok(r in def.parameters.properties, n + ': required "' + r + '" missing from properties'));
      loaded.add(n);
    }
  }
  if (strict) ok(loaded.size === 14, 'expected 14 tools, loaded ' + loaded.size);
  const has = (n) => loaded.has(n);
  const lastInput = () => { const els = ev('__els'); for (let i = els.length - 1; i >= 0; i--) if (els[i].tagName === 'input') return els[i]; return null; };
  const lastButton = (text) => { const els = ev('__els'); for (let i = els.length - 1; i >= 0; i--) if (els[i].tagName === 'button' && String(els[i].textContent).includes(text)) return els[i]; return null; };
  const pickFile = (file) => { const inp = lastInput(); ok(!!inp, 'picker input exists'); inp.files = [file]; inp.onchange(); };

  // 2) the picker helper itself
  ev('__els.length = 0');
  let picked = null;
  ok(ev('window.aiAskUserToPickFile')({ message: 'اختار', onFile: (f) => { picked = f.name; } }) === true, 'helper returns true');
  const box1 = ev('__dom["aiPickFilePrompt"]');
  ok(!!box1 && !box1.removed, 'helper puts a prompt box in the page');
  const pickBtn = lastButton('اختار الملف');
  ok(!!pickBtn && typeof pickBtn.onclick === 'function', 'helper has a pick button');
  pickBtn.onclick();
  ok(lastInput().clicked === true && lastInput().type === 'file' && lastInput().accept === 'audio/*', 'tapping the button opens the file picker (input.click) for audio');
  pickFile({ name: 'a.mp3', size: 10 });
  ok(picked === 'a.mp3' && box1.removed === true, 'chosen file reaches onFile and the box is removed');
  picked = null;
  ev('window.aiAskUserToPickFile')({ onFile: (f) => { picked = f.name; } });
  const boxA = ev('__dom["aiPickFilePrompt"]');
  ev('window.aiAskUserToPickFile')({ onFile: () => {} });
  ok(boxA.removed === true && ev('__dom["aiPickFilePrompt"]') !== boxA, 'a new prompt replaces the old one');
  lastButton('إلغاء').onclick();
  ok(!ev('__dom["aiPickFilePrompt"]'), 'cancel removes the box');
  ok(picked === null, 'cancel never calls onFile');

  // 3) alarms: update + toggle + custom sound + stop + pick file
  ev(`alarms = [
    {id:1,label:'صلاة الفجر',hour:4,minute:30,second:0,repeatMode:'daily',repeatWeekdays:[],enabled:false,sound:'classic',lastFiredKey:'x'},
    {id:2,label:'صلاة الظهر',hour:12,minute:0,second:0,repeatMode:'daily',repeatWeekdays:[],enabled:true,sound:'classic',lastFiredKey:null}];
    tasks = [{id:10,title:'مذاكرة الفيزياء',completed:false}];`);
  reset();
  let r = call('update_alarm', { label: 'فجر', hour: 5, minute: 15 });
  ok(r.status === 'ok', 'update_alarm basic: ' + JSON.stringify(r));
  ok(ev('alarms[0].hour') === 5 && ev('alarms[0].minute') === 15 && ev('alarms[0].second') === 0, 'update_alarm time values');
  ok(ev('alarms[0].enabled') === true && ev('alarms[0].lastFiredKey') === null, 'update_alarm re-arms the alarm');
  ok(calls().includes('saveAlarms') && calls().includes('syncAlarmToNative') && calls().includes('ensureExactAlarmPermission'), 'update_alarm saves + syncs');
  ok(call('update_alarm', { label: 'صلاة', hour: 1 }).status === 'error', 'update_alarm ambiguous name must fail');
  ok(ev('alarms[1].hour') === 12, 'ambiguous update must not touch anything');
  ok(call('update_alarm', { label: 'مفيش' }).status === 'error', 'update_alarm not found');
  ok(call('update_alarm', { label: 'فجر' }).status === 'error', 'update_alarm without changes');
  ok(call('update_alarm', { label: 'فجر', repeatMode: 'weekdays' }).status === 'error', 'weekdays without days must fail');
  ok(ev('alarms[0].repeatMode') === 'daily', 'failed update must not change repeatMode');
  r = call('update_alarm', { label: 'فجر', repeatMode: 'weekdays', repeatWeekdays: [1, 3, 9] });
  ok(r.status === 'ok' && JSON.stringify(ev('alarms[0].repeatWeekdays')) === '[1,3]' && ev('alarms[0].repeatDaily') === false, 'weekdays update: ' + JSON.stringify(r));
  ok(call('update_alarm', { label: 'فجر', sound: 'xx' }).status === 'error', 'bad sound');
  ok(call('update_alarm', { label: 'فجر', sound: 'chime' }).status === 'ok' && ev('alarms[0].sound') === 'chime', 'sound update');
  ok(call('update_alarm', { label: 'فجر', dateKey: '20-12-2026' }).status === 'error', 'bad dateKey');
  ok(call('update_alarm', { label: 'فجر', dateKey: '2026-12-20' }).status === 'ok' && ev('alarms[0].dateKey') === '2026-12-20', 'dateKey set');
  ok(call('update_alarm', { label: 'فجر', dateKey: '' }).status === 'ok' && ev('alarms[0].dateKey') === null, 'dateKey cleared');
  ok(call('update_alarm', { label: 'فجر', taskTitle: 'الفيزياء' }).status === 'ok' && ev('alarms[0].linkedTaskId') === 10, 'task link');
  ok(call('update_alarm', { label: 'فجر', unlinkTask: true }).status === 'ok' && ev('alarms[0].linkedTaskId') === null, 'task unlink');
  ok(call('update_alarm', { label: 'فجر', taskTitle: 'مش موجودة' }).status === 'error', 'unknown task alone changes nothing');
  r = call('update_alarm', { label: 'فجر', newLabel: 'فجر جديد', second: 30 });
  ok(r.status === 'ok' && ev('alarms[0].label') === 'فجر جديد' && ev('alarms[0].second') === 30, 'rename + second');
  ok(call('update_alarm', { label: 'جديد', hour: 99 }).status === 'ok' && ev('alarms[0].hour') === 23, 'hour is clamped');
  ok(call('update_alarm', { label: 'جديد', sound: 'custom' }).status === 'error' && ev('alarms[0].sound') === 'chime', 'custom sound without a stored file must fail and keep the old sound');
  ev(`alarms[0].customSoundDataUrl = 'data:audio/mpeg;base64,x'`);
  ok(call('update_alarm', { label: 'جديد', sound: 'custom' }).status === 'ok' && ev('alarms[0].sound') === 'custom', 'custom sound works once a file is stored');
  ok(call('update_alarm', { label: 'جديد', autoCompleteTask: false }).status === 'ok' && ev('alarms[0].autoCompleteLinkedTask') === false, 'autoCompleteTask false');
  ok(call('update_alarm', { label: 'جديد', autoCompleteTask: true }).status === 'ok' && ev('alarms[0].autoCompleteLinkedTask') === true, 'autoCompleteTask true');
  if (has('toggle_alarm')) {
    reset();
    r = call('toggle_alarm', { label: 'ظهر', enabled: false });
    ok(r.status === 'ok' && ev('alarms[1].enabled') === false && calls().includes('toggleAlarmEnabled'), 'toggle_alarm off');
    ok(call('toggle_alarm', { label: 'ظهر', enabled: true }).status === 'ok' && ev('alarms[1].enabled') === true, 'toggle_alarm on');
    ok(call('toggle_alarm', { label: 'ظهر', enabled: 'yes' }).status === 'error', 'toggle_alarm needs a boolean');
    ok(call('toggle_alarm', { label: 'مفيش', enabled: true }).status === 'error', 'toggle_alarm not found');
    ok(call('toggle_alarm', { label: 'ر', enabled: true }).status === 'error', 'toggle_alarm ambiguous');
  }
  // stop ringing alarm
  reset();
  ok(call('stop_ringing_alarm').status === 'error' && !calls().includes('stopRingingAlarm'), 'stop_ringing_alarm with nothing ringing');
  ev(`ringingAlarm = {id:2,label:'صلاة الظهر',linkedTaskId:10,autoCompleteLinkedTask:true}`);
  r = call('stop_ringing_alarm');
  ok(r.status === 'ok' && calls().includes('stopRingingAlarm') && ev('ringingAlarm') === null && r.message.includes('صلاة الظهر'), 'stop_ringing_alarm stops the ringing one: ' + JSON.stringify(r));
  // pick_alarm_sound_file
  ev('__els.length = 0; __toasts.length = 0');
  ok(call('pick_alarm_sound_file', { label: 'مفيش' }).status === 'error', 'pick_alarm_sound_file unknown alarm');
  ok(call('pick_alarm_sound_file', { label: 'صلاة' }).status === 'error' || ev('alarms.filter(a => a.label.includes("صلاة")).length') < 2, 'pick_alarm_sound_file ambiguous');
  ev(`alarms[1].customSoundUri = 'old-uri'`);
  reset();
  r = call('pick_alarm_sound_file', { label: 'ظهر' });
  ok(r.status === 'ok' && r.pending_user_action === true && !!ev('__dom["aiPickFilePrompt"]'), 'pick_alarm_sound_file shows the picker card: ' + JSON.stringify(r));
  ok(ev('alarms[1].sound') === 'classic', 'nothing changes before the user picks a file');
  pickFile({ name: 'quran.mp3', size: 500000 });
  ok(ev('alarms[1].sound') === 'custom' && String(ev('alarms[1].customSoundDataUrl')).startsWith('data:audio/mpeg') && ev('alarms[1].customSoundUri') === null, 'chosen file becomes the alarm sound (old Uri dropped)');
  ok(ev('alarms[1].enabled') === true && calls().includes('saveAlarms') && calls().includes('syncAlarmToNative') && calls().includes('playPreviewCustomAudio'), 'file saved, synced and previewed');
  ev(`alarms[1].sound = 'classic'; alarms[1].customSoundDataUrl = null;`);
  call('pick_alarm_sound_file', { label: 'ظهر' });
  pickFile({ name: 'big.mp3', size: 2 * 1024 * 1024 });
  ok(ev('alarms[1].sound') === 'classic' && ev('__toasts.length') > 0, 'file bigger than 1.5MB is refused with a toast');
  call('pick_alarm_sound_file', { label: 'ظهر' });
  ev('alarms = alarms.filter(a => a.id !== 2)');
  ev('__toasts.length = 0');
  pickFile({ name: 'late.mp3', size: 100 });
  ok(ev('__toasts.length') === 1 && ev('alarms.length') === 1, 'alarm deleted before picking is handled with a toast');

  // 4) self notes
  if (has('create_self_note')) {
    const pad = (n) => String(n).padStart(2, '0');
    const fut = new Date(Date.now() + 2 * 86400000);
    const dk = `${fut.getFullYear()}-${pad(fut.getMonth() + 1)}-${pad(fut.getDate())}`;
    reset();
    r = call('create_self_note', { text: 'اشتري عيش', dateKey: dk, hour: 10, minute: 30 });
    ok(r.status === 'ok' && ev('selfNotes.length') === 1, 'create_self_note: ' + JSON.stringify(r));
    ok(ev('selfNotes[0].text') === 'اشتري عيش' && ev('selfNotes[0].hour') === 10 && ev('selfNotes[0].minute') === 30 && ev('selfNotes[0].enabled') === true && ev('selfNotes[0].firedAt') === null, 'self note fields');
    ok(calls().includes('saveSelfNotes') && calls().includes('syncSelfNoteToNative'), 'create_self_note saves + syncs');
    ok(call('create_self_note', { text: 'قديم', dateKey: '2024-01-01', hour: 10, minute: 0 }).status === 'error', 'past date must fail');
    ok(call('create_self_note', { text: 'غلط', dateKey: '2027-02-31', hour: 10, minute: 0 }).status === 'error', 'impossible date must fail');
    ok(call('create_self_note', { text: 'غلط', dateKey: '5/1/2027', hour: 10, minute: 0 }).status === 'error', 'bad date format must fail');
    ok(call('create_self_note', { text: 'من غير ساعة', dateKey: dk, minute: 0 }).status === 'error', 'missing hour must fail');
    ok(call('create_self_note', { text: '  ', dateKey: dk, hour: 1, minute: 0 }).status === 'error', 'empty text must fail');
    ok(ev('selfNotes.length') === 1, 'failed creates must not add notes');
    r = call('list_self_notes');
    ok(r.status === 'ok' && r.count === 1 && r.notes[0].time === '10:30' && r.notes[0].date === dk, 'list_self_notes');
    r = call('update_self_note', { search: 'عيش', newText: 'اشتري عيش وجبنة', hour: 11 });
    ok(r.status === 'ok' && ev('selfNotes[0].text') === 'اشتري عيش وجبنة' && ev('selfNotes[0].hour') === 11 && ev('selfNotes[0].minute') === 30, 'update_self_note: ' + JSON.stringify(r));
    ok(call('update_self_note', { search: 'جبنة', dateKey: '2024-01-01' }).status === 'error' && ev('selfNotes[0].dateKey') === dk, 'update to the past must fail and keep the note');
    ok(call('update_self_note', { search: 'جبنة' }).status === 'error', 'update_self_note without changes');
    ok(call('update_self_note', { search: 'مفيش', hour: 1 }).status === 'error', 'update_self_note not found');
    reset();
    ok(call('toggle_self_note', { search: 'جبنة', enabled: false }).status === 'ok' && ev('selfNotes[0].enabled') === false && calls().includes('toggleSelfNoteEnabled'), 'toggle_self_note off');
    ok(call('toggle_self_note', { search: 'جبنة', enabled: true }).status === 'ok' && ev('selfNotes[0].enabled') === true, 'toggle_self_note on');
    ev(`selfNotes[0].dateKey = '2024-01-01'; selfNotes[0].enabled = false;`);
    ok(call('toggle_self_note', { search: 'جبنة', enabled: true }).status === 'error' && ev('selfNotes[0].enabled') === false, 'enabling a past note must fail');
    ev(`selfNotes.push({id:99,text:'اشتري لبن',dateKey:'${dk}',hour:9,minute:0,enabled:true,firedAt:null});`);
    ok(call('delete_self_note', { search: 'اشتري' }).status === 'error' && ev('selfNotes.length') === 2, 'delete_self_note ambiguous must fail');
    reset();
    r = call('delete_self_note', { search: 'جبنة' });
    ok(r.status === 'ok' && ev('selfNotes.length') === 1 && ev('selfNotes[0].text') === 'اشتري لبن', 'delete_self_note');
    ok(calls().some((c) => String(c).startsWith('cancelSelfNote:')), 'delete_self_note cancels the native schedule');
    ok(call('delete_self_note', { search: 'جبنة' }).status === 'error', 'delete_self_note not found');
  }

  // 5) task reminders
  if (has('set_task_reminder')) {
    ev(`tasks = [
      {id:1,title:'تسليم التقرير',dueDate:'2026-12-20T10:00',completed:false},
      {id:2,title:'مهمة بدون موعد',completed:false},
      {id:3,title:'مهمة منجزة',dueDate:'2026-12-01T10:00',completed:true}];`);
    reset();
    r = call('set_task_reminder', { taskTitle: 'التقرير', minutes: 30 });
    ok(r.status === 'ok' && ev('tasks[0].reminderOffset') === 30 && ev('tasks[0].reminderFired') === false, 'set_task_reminder: ' + JSON.stringify(r));
    ok(calls().includes('scheduleAllReminders') && ev('Object.keys(__ls)').includes('app_tasks'), 'set_task_reminder saves + reschedules');
    ok(call('set_task_reminder', { taskTitle: 'بدون موعد', minutes: 10 }).status === 'error' && ev('tasks[1].reminderOffset') === undefined, 'reminder needs a due date');
    ok(call('set_task_reminder', { taskTitle: 'بدون موعد', minutes: 0 }).status === 'ok', 'minutes=0 is allowed without a due date');
    ok(call('set_task_reminder', { taskTitle: 'منجزة', minutes: 10 }).status === 'error', 'completed task');
    ok(call('set_task_reminder', { taskTitle: 'مفيش', minutes: 10 }).status === 'error', 'unknown task');
    ok(call('set_task_reminder', { taskTitle: 'التقرير', minutes: -5 }).status === 'error', 'negative minutes');
    ok(call('set_task_reminder', { taskTitle: 'التقرير', minutes: 'abc' }).status === 'error', 'non numeric minutes');
    ok(call('set_task_reminder', { taskTitle: 'التقرير' }).status === 'error', 'missing minutes');
    ok(ev('tasks[0].reminderOffset') === 30, 'failed calls must not change the reminder');
    ok(call('set_task_reminder', { taskTitle: 'التقرير', minutes: 0 }).status === 'ok' && ev('tasks[0].reminderOffset') === 0, 'minutes=0 cancels');
    r = call('list_task_reminders');
    ok(r.status === 'ok' && r.count === 1 && r.tasks[0].title === 'تسليم التقرير' && r.tasks[0].reminderMinutesBefore === 0, 'list_task_reminders: ' + JSON.stringify(r));
  }

  // 6) timer end sound (+ custom file)
  r = call('get_timer_end_sound');
  ok(r.sound === 'default' && r.hasCustomFile === false && !r.available.includes('custom'), 'get_timer_end_sound default, no file');
  reset();
  r = call('set_timer_end_sound', { sound: 'chime' });
  ok(r.status === 'ok' && ev('timerAlarmSoundChoice') === 'chime' && calls().includes('saveTimerAlarmSoundSetting'), 'set_timer_end_sound: ' + JSON.stringify(r));
  ok(call('get_timer_end_sound').sound === 'chime', 'get after set');
  ok(call('set_timer_end_sound', { sound: 'bogus' }).status === 'error' && ev('timerAlarmSoundChoice') === 'chime', 'bad sound keeps the old one');
  ok(call('set_timer_end_sound', { sound: 'custom' }).status === 'error' && ev('timerAlarmSoundChoice') === 'chime', 'custom without a stored file must fail and keep the old sound');
  reset();
  ok(call('set_timer_end_sound', { sound: 'soft', preview: true }).status === 'ok' && calls().includes('previewAlarmSound') && calls().includes('stopAllSoundPreviews'), 'preview of a built-in sound');
  reset();
  ok(call('set_timer_end_sound', { sound: 'default', preview: true }).status === 'ok' && calls().includes('playJoyfulSound'), 'preview of the default sound');
  reset();
  call('set_timer_end_sound', { sound: 'urgent' });
  ok(!calls().includes('previewAlarmSound') && !calls().includes('playJoyfulSound'), 'no preview unless asked');
  // pick a file from the device through the card
  ev('__els.length = 0; __timerFile = null');
  reset();
  r = call('pick_timer_end_sound_file');
  ok(r.status === 'ok' && r.pending_user_action === true && !!ev('__dom["aiPickFilePrompt"]'), 'pick_timer_end_sound_file shows the picker card: ' + JSON.stringify(r));
  ok(!calls().includes('handleTimerCustomSoundFile'), 'nothing is saved before the user picks a file');
  pickFile({ name: 'tilawa.mp3', size: 1000 });
  ok(calls().includes('handleTimerCustomSoundFile') && ev('__timerFile').name === 'tilawa.mp3', 'chosen file goes through the screen\'s own handler');
  // after the screen handler saved a file:
  ev(`timerAlarmCustomSoundDataUrl = 'data:audio/mpeg;base64,y'`);
  reset();
  r = call('set_timer_end_sound', { sound: 'custom', preview: true });
  ok(r.status === 'ok' && ev('timerAlarmSoundChoice') === 'custom' && calls().includes('playPreviewCustomAudio') && !calls().includes('previewAlarmSound'), 'custom sound with a stored file + preview: ' + JSON.stringify(r));
  r = call('get_timer_end_sound');
  ok(r.sound === 'custom' && r.label === 'ملف من الجهاز' && r.hasCustomFile === true && r.available.includes('custom'), 'get with a stored custom file');
  ev(`timerAlarmCustomSoundDataUrl = null; timerAlarmSoundChoice = 'custom'`);
  r = call('get_timer_end_sound');
  ok(r.sound === 'custom' && r.label === 'ملف من الجهاز' && r.hasCustomFile === false, 'get with custom chosen but no file');
  // helper missing => clear error, no crash
  ev(`window.aiAskUserToPickFile = undefined`);
  ok(call('pick_timer_end_sound_file').status === 'error' && call('pick_alarm_sound_file', { label: 'فجر' }).status === 'error', 'picker tools fail cleanly when the helper is missing');
  return checks;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = path.resolve(process.argv[2] || '.');
  console.log('smoke ok, checks passed:', runSmoke(dir, { strict: process.argv.includes('--strict') }));
}
