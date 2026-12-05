// Smoke test for the 11 new coach tools: loads every tool file in a sandbox (vm) with stubbed app globals
// and runs real flows (create / list / update / toggle / delete ...). Throws on the first failed check.
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const NEW_TOOLS = {
  'alarms': ['update_alarm', 'toggle_alarm'],
  'self-notes': ['create_self_note', 'list_self_notes', 'update_self_note', 'delete_self_note', 'toggle_self_note'],
  'task-reminders': ['set_task_reminder', 'list_task_reminders'],
  'timer-end-sound': ['set_timer_end_sound', 'get_timer_end_sound']
};

const STUBS = `
var APP_ACTIONS = {};
var alarms = [], selfNotes = [], tasks = [];
var timerAlarmSoundChoice = 'default';
var ALARM_SOUNDS = [{id:'classic',label:'🔔 كلاسيكي'},{id:'soft',label:'🌊 هادئ'},{id:'urgent',label:'⚡ حاد'},{id:'chime',label:'🎐 جرس'}];
var __calls = [], __bubbles = [], __ls = {};
function __rec(n){ return function(){ __calls.push(n); }; }
var saveAlarms = __rec('saveAlarms'), renderAlarmsList = __rec('renderAlarmsList'), ensureExactAlarmPermission = __rec('ensureExactAlarmPermission');
var syncAlarmToNative = __rec('syncAlarmToNative'), saveSelfNotes = __rec('saveSelfNotes'), renderSelfNotesList = __rec('renderSelfNotesList');
var syncSelfNoteToNative = __rec('syncSelfNoteToNative'), scheduleAllReminders = __rec('scheduleAllReminders');
var ensureReminderPermissionIfNeeded = __rec('ensureReminderPermissionIfNeeded'), renderTaskReminderSection = __rec('renderTaskReminderSection');
var saveTimerAlarmSoundSetting = __rec('saveTimerAlarmSoundSetting'), renderTimerAlarmSoundChips = __rec('renderTimerAlarmSoundChips');
var stopAllSoundPreviews = __rec('stopAllSoundPreviews'), playJoyfulSound = __rec('playJoyfulSound'), previewAlarmSound = __rec('previewAlarmSound');
function appendAIBubble(t, m){ __bubbles.push(m); }
function getDateKey(d){ return d.toISOString().slice(0,10); }
function pad2(n){ return String(n).padStart(2,'0'); }
function formatAlarmTime(a){ return pad2(a.hour)+':'+pad2(a.minute)+':'+pad2(a.second||0); }
function findTaskByTitle(t){ return tasks.find(function(x){ return (x.title||'').indexOf(t) !== -1; }); }
function toggleAlarmEnabled(id, en){ var a = alarms.find(function(x){ return x.id === id; }); a.enabled = en; if (en) a.lastFiredKey = null; __calls.push('toggleAlarmEnabled'); }
function toggleSelfNoteEnabled(id, en){ var n = selfNotes.find(function(x){ return x.id === id; }); n.enabled = en; if (en) n.firedAt = null; __calls.push('toggleSelfNoteEnabled'); }
function formatDueDateForDisplay(d){ return String(d); }
function formatReminderOffsetLabel(m){ return m > 0 ? m + ' دقيقة' : 'بدون تنبيه'; }
var localStorage = { setItem: function(k, v){ __ls[k] = v; } };
var document = { getElementById: function(){ return { classList: { contains: function(){ return true; } } }; } };
var window = this;
var AndroidNative = { cancelSelfNote: function(id){ __calls.push('cancelSelfNote:' + id); } };
`;

export function runSmoke(baseDir) {
  let checks = 0;
  const ok = (cond, msg) => { checks++; if (!cond) throw new Error('smoke check failed: ' + msg); };
  const ctx = vm.createContext({});
  vm.runInContext(STUBS, ctx);
  const ev = (code) => vm.runInContext(code, ctx);
  const call = (name, args) => ev('APP_ACTIONS.' + name).handler(args || {});
  const calls = () => ev('__calls.slice()');
  const reset = () => ev('__calls.length = 0');

  // 1) every file loads alone and has a proper definition
  const all = [];
  for (const [dir, names] of Object.entries(NEW_TOOLS)) {
    for (const n of names) {
      const file = path.join(baseDir, dir, n + '.js');
      const src = fs.readFileSync(file, 'utf8');
      vm.runInContext(src, ctx, { filename: file, timeout: 5000 });
      const def = ev('APP_ACTIONS.' + n);
      ok(def && typeof def.description === 'string' && def.description.length > 10, n + ': description');
      ok(def.parameters && def.parameters.type === 'object' && typeof def.parameters.properties === 'object', n + ': parameters');
      ok(typeof def.handler === 'function', n + ': handler');
      (def.parameters.required || []).forEach((r) => ok(r in def.parameters.properties, n + ': required "' + r + '" missing from properties'));
      all.push(n);
    }
  }
  ok(all.length === 11, 'expected 11 tools');

  // 2) alarms: update + toggle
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
  reset();
  r = call('toggle_alarm', { label: 'ظهر', enabled: false });
  ok(r.status === 'ok' && ev('alarms[1].enabled') === false && calls().includes('toggleAlarmEnabled'), 'toggle_alarm off');
  ok(call('toggle_alarm', { label: 'ظهر', enabled: true }).status === 'ok' && ev('alarms[1].enabled') === true, 'toggle_alarm on');
  ok(call('toggle_alarm', { label: 'ظهر', enabled: 'yes' }).status === 'error', 'toggle_alarm needs a boolean');
  ok(call('toggle_alarm', { label: 'مفيش', enabled: true }).status === 'error', 'toggle_alarm not found');
  ok(call('toggle_alarm', { label: 'ر', enabled: true }).status === 'error', 'toggle_alarm ambiguous');

  // 3) self notes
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

  // 4) task reminders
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

  // 5) timer end sound
  ok(call('get_timer_end_sound').sound === 'default', 'get_timer_end_sound default');
  reset();
  r = call('set_timer_end_sound', { sound: 'chime' });
  ok(r.status === 'ok' && ev('timerAlarmSoundChoice') === 'chime' && calls().includes('saveTimerAlarmSoundSetting'), 'set_timer_end_sound: ' + JSON.stringify(r));
  ok(call('get_timer_end_sound').sound === 'chime', 'get after set');
  ok(call('set_timer_end_sound', { sound: 'bogus' }).status === 'error' && ev('timerAlarmSoundChoice') === 'chime', 'bad sound keeps the old one');
  reset();
  ok(call('set_timer_end_sound', { sound: 'soft', preview: true }).status === 'ok' && calls().includes('previewAlarmSound') && calls().includes('stopAllSoundPreviews'), 'preview of a built-in sound');
  reset();
  ok(call('set_timer_end_sound', { sound: 'default', preview: true }).status === 'ok' && calls().includes('playJoyfulSound'), 'preview of the default sound');
  reset();
  call('set_timer_end_sound', { sound: 'urgent' });
  ok(!calls().includes('previewAlarmSound') && !calls().includes('playJoyfulSound'), 'no preview unless asked');
  ev(`timerAlarmSoundChoice = 'custom'`);
  r = call('get_timer_end_sound');
  ok(r.sound === 'custom' && r.label === 'ملف من الجهاز', 'get with a custom file');
  return checks;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = path.resolve(process.argv[2] || path.dirname(fileURLToPath(import.meta.url)));
  console.log('smoke ok, checks passed:', runSmoke(dir));
}
