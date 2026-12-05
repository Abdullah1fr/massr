/* Service Worker — منصة الإنتاجية
   - الصفحة الرئيسية والأيقونات بتتخزّن وبتفتح أوفلاين.
   - النسخة الجديدة بتتحمّل في الخلفية وتظهر في ثاني فتحة.
   - طلبات الذكاء الاصطناعي ويوتيوب وفايربيز والسيرفرات التانية مابنلمسهاش، ما عدا مكتبات Firebase نفسها (ملفات JS ثابتة النسخة في الرابط) فبتتخزّن عشان الحساب يفتح أوفلاين.
   - إشعارات وهو مقفول: Web Push (سيرفر صغير بيصحّي الـ worker) + الجدول متخزّن في IndexedDB.
   لو رفعت نسخة جديدة وعايزها فورًا: غيّر رقم VERSION. */
const VERSION = 'v95';
const CACHE = 'prod-platform-' + VERSION;
/* حزمة التسميع الأوفلاين: بتحمّلها الصفحة لما المستخدم يطلبها. اسمها ثابت عشان ماتتحمّلش تاني مع تحديثات التطبيق */
const ASR_PACK = 'tasmee-pack-v1';
const ASR_PACK_PATH = /\/asr\/(models\/tajweed\/|ort\/|transformers\.min\.js$)/;
const CORE = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];
const LIBS = ['./jsQR.min.js', './qrcode.min.js'];
const CDN_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com', 'cdnjs.cloudflare.com'];
/* كود التسميع (صغير): بيتخزّن مع التطبيق عشان يشتغل من غير نت */
const ASR_CODE = ['asr/tasmee-core.js', 'asr/weakspots.js', 'asr/tasmee.js', 'asr/tasmee-worker.js', 'asr/tajweed-mel.js', 'asr/tajweed-ctc.js'];
/* شاشة المكالمة وكارت التنفيذ والاختبار التفاعلي: بتتخزّن مع التطبيق (بنفس الروابط اللي في index.html) */
/* ملفات التطبيق المستخرجة من index.html: بتتخزّن مع التطبيق عشان يفتح أوفلاين */
const APP_CODE = [
 "legacy/js/001-aiGatewayShim.js?v=f32ba293",
 "core/styles/base.css?v=5a793499",
 "pages/more/ai-coach/chat/chat.css?v=1cc32247",
 "pages/tasks/smart-priority/smart-priority.css?v=d50485f3",
 "pages/tasks/pickers/pickers.css?v=ace769b1",
 "pages/notes/audio/audio.css?v=365bb26d",
 "pages/notes/image-editor/image-editor.css?v=e7792bf0",
 "core/splash/splash.css?v=c5926d90",
 "pages/reports/reports.css?v=9eaf801e",
 "pages/reports/tabs/tabs.css?v=cd6cb516",
 "pages/more/settings/settings.css?v=6237c421",
 "pages/more/quran/assets/quran-vars.css?v=a4240c18",
 "pages/more/quran/quran.css?v=bf6f882a",
 "pages/more/quran/tasmee/tasmee.css?v=8e6af0c4",
 "pages/more/quran/panels.css?v=d7535c7a",
 "legacy/css/007-tw-mark-fonts.css?v=88197ea4",
 "legacy/css/008-desktop-shell.css?v=35c9b3a7",
 "legacy/css/009-aiCoachIconStyle.css?v=2d39ac32",
 "legacy/css/010-desktop-fluid.css?v=cb654dfa",
 "legacy/css/011-desktop-quran.css?v=ef55ccb7",
 "legacy/css/012-desktop-app.css?v=49c9a976",
 "legacy/css/013-desktop-quran2.css?v=65877e10",
 "legacy/css/014-aixCss.css?v=5f6864d6",
 "legacy/css/015-style-inline.css?v=06f4e41e",
 "legacy/js/016-script-inline.js?v=3e3b1a28",
 "core/state/state.js?v=23e54de5",
 "pages/more/ai-coach/core/ai-core.js?v=80707990",
 "core/daily/daily-reset.js?v=f47c01b1",
 "core/boot/boot.js?v=e1e587cf",
 "core/reliability/exact-alarms.js?v=47250d86",
 "core/shortcuts/home-shortcuts.js?v=d08bf9b3",
 "core/navigation/navigation.js?v=4d5ea0fc",
 "pages/tasks/tasks.js?v=846c38f7",
 "pages/tasks/smart-priority/smart-priority.js?v=93aa3915",
 "pages/tasks/week-calendar/week-calendar.js?v=0a5b6577",
 "pages/tasks/day-planner/day-planner.js?v=e7db724b",
 "pages/tasks/templates/templates.js?v=e93c0e36",
 "pages/tasks/subtasks/subtasks.js?v=58c18a01",
 "pages/tasks/reminders/reminders.js?v=37898400",
 "pages/tasks/export-pdf/export-pdf.js?v=77f6f509",
 "pages/alarms/sound-preview/sound-preview.js?v=1b958932",
 "pages/alarms/alarms.js?v=7c9eac5e",
 "pages/alarms/self-notes/self-notes.js?v=0f307a32",
 "pages/alarms/audio-unlock/audio-unlock.js?v=1e453fd1",
 "pages/tasks/most-important/most-important.js?v=ee8ea3f4",
 "pages/timer/timer.js?v=e8acd344",
 "pages/timer/end-sound/end-sound.js?v=273f4e08",
 "pages/timer/ambient-sound/ambient-sound.js?v=8aa4fcea",
 "pages/reports/badges/badges.js?v=d7835698",
 "core/pdf/pdf-viewer.js?v=331f3e33",
 "pages/reports/stats/stats.js?v=84c6fbfe",
 "pages/reports/quran-reports/quran-reports.js?v=0ded6097",
 "pages/reports/tour/tour.js?v=57abde86",
 "pages/reports/chart-toggle/chart-toggle.js?v=0275c3de",
 "pages/reports/levels/levels.js?v=54cb5516",
 "core/pdf/pdf-size.js?v=71399d48",
 "pages/notes/formatting/formatting.js?v=10fa4f88",
 "pages/notes/pdf-export/pdf-export.js?v=0b8a7bd7",
 "core/search/global-search.js?v=5bc24848",
 "pages/tasks/pickers/pickers.js?v=d78be2e0",
 "pages/reports/heatmap/heatmap.js?v=de9f0a35",
 "pages/reports/productivity-report/productivity-report.js?v=c138832e",
 "pages/more/backup/local-backup/local-backup.js?v=9d163e4f",
 "pages/more/device-sync/device-sync.js?v=b62880c4",
 "pages/more/app-lock/app-lock.js?v=91f4d6f4",
 "pages/more/backup/google-drive/google-drive.js?v=160c20a9",
 "pages/more/notifications/notifications.js?v=3753e615",
 "pages/more/appearance/appearance.js?v=39cee5f7",
 "pages/more/account/account.js?v=fa629130",
 "pages/more/ai-coach/keys/keys.js?v=cefb9698",
 "pages/more/ai-coach/chat/chat.js?v=f8557982",
 "pages/more/ai-coach/history/history.js?v=14d6e240",
 "pages/more/ai-coach/actions/nav-and-flags.js?v=7a87cf72",
 "pages/more/ai-coach/web-search/web-search.js?v=c4551b4f",
 "pages/more/ai-coach/media-player/media-player.js?v=53f705f8",
 "pages/more/ai-coach/actions/app-actions.js?v=a9ef39dc",
 "pages/more/ai-coach/tools/app-control/6-more/notifications/_shared/ask-user-to-pick-file.js?v=6db9887d",
 "pages/more/ai-coach/tools/app-control/6-more/notifications/alarms/create_alarm.js?v=5466fab6",
 "pages/more/ai-coach/tools/app-control/6-more/notifications/alarms/list_alarms.js?v=7f5dbbdb",
 "pages/more/ai-coach/tools/app-control/6-more/notifications/alarms/delete_alarm.js?v=6e8ba27f",
 "pages/more/ai-coach/tools/app-control/6-more/notifications/alarms/link_alarm_to_task.js?v=8333421a",
 "pages/more/ai-coach/tools/app-control/6-more/notifications/alarms/update_alarm.js?v=7a547d10",
 "pages/more/ai-coach/tools/app-control/6-more/notifications/alarms/toggle_alarm.js?v=c4d0b172",
 "pages/more/ai-coach/tools/app-control/6-more/notifications/alarms/stop_ringing_alarm.js?v=46934dfd",
 "pages/more/ai-coach/tools/app-control/6-more/notifications/alarms/pick_alarm_sound_file.js?v=8cb3f905",
 "pages/more/ai-coach/tools/app-control/6-more/notifications/reminders/create_self_note.js?v=0848f04f",
 "pages/more/ai-coach/tools/app-control/6-more/notifications/reminders/list_self_notes.js?v=90900258",
 "pages/more/ai-coach/tools/app-control/6-more/notifications/reminders/update_self_note.js?v=201e1033",
 "pages/more/ai-coach/tools/app-control/6-more/notifications/reminders/delete_self_note.js?v=c84410e5",
 "pages/more/ai-coach/tools/app-control/6-more/notifications/reminders/toggle_self_note.js?v=a9890e30",
 "pages/more/ai-coach/tools/app-control/6-more/notifications/task-reminders/set_task_reminder.js?v=6b82248e",
 "pages/more/ai-coach/tools/app-control/6-more/notifications/task-reminders/list_task_reminders.js?v=0a46958e",
 "pages/more/ai-coach/tools/app-control/6-more/notifications/timer-end-sound/set_timer_end_sound.js?v=0a933762",
 "pages/more/ai-coach/tools/app-control/6-more/notifications/timer-end-sound/get_timer_end_sound.js?v=6b4cd8a4",
 "pages/more/ai-coach/tools/app-control/6-more/notifications/timer-end-sound/pick_timer_end_sound_file.js?v=6fc2549e",
 "pages/more/ai-coach/tools/app-control/6-more/notifications/sound-preview/preview_sounds.js?v=113e5318",
 "pages/more/ai-coach/tools/app-control/6-more/notifications/sound-preview/stop_sound_preview.js?v=0678d3ac",
 "pages/more/ai-coach/actions/tool-declarations.js?v=bfd4c1dd",
 "pages/more/ai-coach/files/files.js?v=d97b0522",
 "pages/more/ai-coach/image-viewer/image-viewer.js?v=639b9e0f",
 "pages/more/ai-coach/uploads/uploads.js?v=68a144bd",
 "pages/more/ai-coach/voice-input/voice-input.js?v=f8868db3",
 "pages/more/ai-coach/engine/engine.js?v=396f416c",
 "pages/more/ai-coach/voice-call/voice-call.js?v=a0d3f1cb",
 "pages/more/task-table/task-table.js?v=24c02d77",
 "pages/more/quran/listen-download/reciters.js?v=134ba52e",
 "pages/more/quran/listen-download/downloads.js?v=1768b307",
 "pages/more/quran/bookmarks/bookmarks.js?v=3e41f1d6",
 "pages/more/quran/search/search.js?v=8038cc2c",
 "pages/more/quran/home-and-list/home-and-list.js?v=4eea316f",
 "pages/more/quran/tajweed/render.js?v=9542612c",
 "pages/more/quran/reader/tools.js?v=2ab919e3",
 "pages/more/quran/audio/playback.js?v=92f4f897",
 "pages/more/quran/fonts/fonts.js?v=3624477e",
 "pages/more/quran/tafsir/tafsir.js?v=3d340ff1",
 "pages/more/quran/tafsir-audio/tafsir-audio.js?v=7fcacee1",
 "pages/more/quran/tajweed/settings-and-explain.js?v=a319a639",
 "pages/more/quran/audio/player-bar.js?v=a8672c9a",
 "legacy/js/018-webPushSchedule.js?v=2072e2f8",
 "legacy/css/019-aiShellStyle.css?v=6aff424f",
 "legacy/css/020-aiShellStyle2.css?v=a6945978",
 "legacy/js/021-aiShellScript.js?v=edc5c4f5",
 "legacy/js/022-aiPowerTools.js?v=13611f33",
 "legacy/js/023-aiPower2.js?v=06921055",
 "legacy/css/024-aiPolish.css?v=dc51f066",
 "legacy/css/025-desktop-ai-narrow.css?v=133bb80e",
 "legacy/css/026-desktop-ai-narrow2.css?v=cba54737",
 "legacy/js/027-desktop-ai-narrow2-js.js?v=9af93062",
 "legacy/css/028-desktop-ai-titlebar.css?v=971a4b9b",
 "legacy/js/029-desktop-theme-sync.js?v=5f979316",
 "legacy/js/030-aiTools30.js?v=3edcc584",
 "legacy/js/031-aiAgentCore.js?v=637d6631",
 "legacy/js/032-appModulesRegistry.js?v=cfe6e610",
 "legacy/css/033-aiInchatCss.css?v=9c2779b0",
 "legacy/js/034-socialGuardScript.js?v=a6ed21f4",
 "legacy/js/035-deviceLinkScript.js?v=b680757b",
 "legacy/css/036-proStyle.css?v=8f47d666",
 "legacy/css/037-amStyle.css?v=20855939",
 "legacy/js/038-amScript.js?v=7566af6c",
 "legacy/css/039-v7Style.css?v=d2fe7a8b",
 "legacy/js/040-v7Script.js?v=261f502f",
 "legacy/js/041-aiDictScript.js?v=fd0ab415",
 "legacy/js/042-aiReadAloudScript.js?v=19c4835f",
 "legacy/js/043-acctRestoreScript.js?v=fb2e7f06",
 "legacy/js/044-aixJs.js?v=7f3762ae",
 "legacy/js/data/quran-offline-data.js?v=25316b6c"
];
const COACH_CODE = ['coach/call.css?v=1', 'coach/call.js?v=1', 'coach/live.js?v=2', 'coach/activity.js?v=1', 'coach/figure.js?v=1', 'coach/bookfig.js?v=1', 'coach/quiz.js?v=2', 'universalsearch.js?v=11'];
/* الكاشات القديمة للتسميع: بننقل منها ملفات الأوفلاين اللي لسه مستخدمة (لو متحمّلة) ونمسحها بالباقي */
async function migrateAsr() {
  for (const name of ['asr-models-v1', 'tajweed-model-v1']) {
    if (!(await caches.has(name))) continue;
    try {
      const old = await caches.open(name), pack = await caches.open(ASR_PACK);
      for (const req of await old.keys()) {
        const path = new URL(req.url).pathname;
        if (!ASR_PACK_PATH.test(path)) continue;
        const key = req.url.split('?')[0];
        if (await pack.match(key)) continue;
        const res = await old.match(req);
        if (res && res.status === 200) await pack.put(key, res);
      }
    } catch (err) { }
    await caches.delete(name);
  }
}

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))
      /* مكتبات القراءة/الرسم المحلية: محاولة تخزين من غير ما تفشّل التثبيت لو الملف مش مرفوع */
      .then(() => Promise.all(LIBS.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => { })))))
    .then(() => caches.open(CACHE).then(c => Promise.all(ASR_CODE.concat(COACH_CODE, APP_CODE).map(u => c.add(new Request('./' + u, { cache: 'reload' })).catch(() => { })))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('prod-platform-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => migrateAsr().catch(() => { }))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  const fbLib = url.hostname === 'www.gstatic.com' && url.pathname.indexOf('/firebasejs/') === 0;
  if (!sameOrigin && !fbLib && !CDN_HOSTS.includes(url.hostname)) return;
  /* ملفات الأوفلاين الكبيرة: من الحزمة المتحمّلة، ولو مش متحمّلة من النت من غير تخزين هنا (التحميل مسؤولية الصفحة) */
  if (sameOrigin && ASR_PACK_PATH.test(url.pathname)) {
    e.respondWith((async () => {
      const hit = await (await caches.open(ASR_PACK)).match(req, { ignoreSearch: true });
      return hit || fetch(req);
    })());
    return;
  }
  /* صفحة اختبار جودة التسميع (asr/eval/): أداة منفصلة، من النت دايمًا (مش بنرجّع لها index.html ولا نخزّنها) */
  if (sameOrigin && /\/asr\/eval\//.test(url.pathname)) return;
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match('./index.html');
      const update = fetch('./index.html', { cache: 'no-cache' }).then(r => { if (r && r.ok) cache.put('./index.html', r.clone()); return r; }).catch(() => null);
      if (cached) { e.waitUntil(update); return cached; }
      const net = await update;
      return net || new Response('مفيش نت ولسه التطبيق ماتخزّنش على الجهاز', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    })());
    return;
  }
  if (sameOrigin && /\/(icon-[^/]*\.png|apple-touch-icon\.png|manifest\.json)$/.test(url.pathname)) {
    /* الأيقونات والـ manifest: النت الأول (من غير كاش)، والكاش بس لو مفيش نت */
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const r = await fetch(req, { cache: 'no-cache' });
        if (r && r.ok) cache.put(req, r.clone());
        return r;
      } catch (err) {
        return (await cache.match(req)) || (await cache.match(url.pathname.split('/').pop())) || Response.error();
      }
    })());
    return;
  }
  if (fbLib) {
    /* مكتبات Firebase (رقم النسخة في الرابط ثابت): من الكاش الأول، والنت بس لو مش متخزّنة. من غيرها الحساب مش بيفتح أوفلاين */
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(req);
      if (hit) return hit;
      try { const r = await fetch(req); if (r && (r.ok || r.type === 'opaque')) cache.put(req, r.clone()); return r; }
      catch (err) { return Response.error(); }
    })());
    return;
  }
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(req);
    const net = fetch(req).then(r => { if (r && (r.ok || r.type === 'opaque')) cache.put(req, r.clone()); return r; }).catch(() => cached);
    return cached || net;
  })());
});

/* ============ إشعارات التنبيهات/المنبهات (Web Push) ============ */
const DB_NAME = 'pwa-sched', STORE = 'kv';
function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function idbGet(k) {
  const db = await idb();
  return new Promise((res, rej) => { const q = db.transaction(STORE).objectStore(STORE).get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
}
async function idbSet(k, v) {
  const db = await idb();
  return new Promise((res, rej) => { const t = db.transaction(STORE, 'readwrite'); t.objectStore(STORE).put(v, k); t.oncomplete = () => res(); t.onerror = () => rej(t.error); });
}

async function showDueNotifications(opts) {
  const fallback = !!(opts && opts.fallback);
  const now = Date.now();
  const items = (await idbGet('items')) || [];
  const shown = (await idbGet('shown')) || {};
  const due = items.filter(i => i.at <= now + 30000 && i.at > now - 30 * 60000 && !shown[i.key]).sort((a, b) => a.at - b.at);
  const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const visible = clients.some(c => c.visibilityState === 'visible');
  due.forEach(i => { shown[i.key] = i.at; });
  const keep = Object.entries(shown).sort((a, b) => b[1] - a[1]).slice(0, 300);
  await idbSet('shown', Object.fromEntries(keep));
  if (visible) return 0; // التطبيق مفتوح قدامه: الصفحة نفسها هي اللي بتنبّه
  const base = { icon: './icon-192.png', badge: './icon-192.png', lang: 'ar', dir: 'rtl', requireInteraction: true, vibrate: [300, 150, 300, 150, 300] };
  if (due.length === 0) {
    if (fallback) await self.registration.showNotification('منصة الإنتاجية 🔔', { ...base, body: 'عندك تنبيه — افتح التطبيق', tag: 'generic', requireInteraction: false });
    return 0;
  }
  for (const i of due.slice(0, 6)) {
    await self.registration.showNotification(i.title || 'تنبيه', { ...base, body: i.body || '', tag: i.tag || i.key, data: { key: i.key, kind: i.kind || '' } });
  }
  if (due.length > 6) await self.registration.showNotification('تنبيهات أخرى', { ...base, body: 'فيه ' + (due.length - 6) + ' تنبيه كمان — افتح التطبيق', tag: 'more' });
  return due.length;
}

/* ============ إشعارات الرسايل وطلبات الصداقة (Worker الرسايل) ============
   الـ push بييجي فاضي. بنسأل الـ Worker «إيه الجديد؟» (/inbox) ونعرض الإشعار.
   الصفحة بتحفظ رابط الـ Worker والـ endpoint في IndexedDB (المفتاح msgInbox). */
const DUEL_KINDS = ['nudge', 'duel', 'claim', 'verdict', 'duelacc'];
const SAFE_ID = /^[A-Za-z0-9_-]{1,128}$/;
const WORKER_URL = /^https:\/\/[a-z0-9][a-z0-9-]*(\.[a-z0-9][a-z0-9-]*)*\.workers\.dev$/i;
/* الصورة في الإشعار: data:image أو Firebase Storage بس (رابط خارجي = تتبّع لعنوان الجهاز) */
const safePhoto = p => (typeof p === 'string' && (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(p) || /^https:\/\/(firebasestorage\.googleapis\.com\/v0\/b\/my-productivity-app-da499\.(firebasestorage\.app|appspot\.com)\/|my-productivity-app-da499\.firebasestorage\.app\/)/i.test(p))) ? p : '';
async function showInbox(visible) {
  const info = await idbGet('msgInbox');
  if (!info || !info.url || !info.endpoint || !WORKER_URL.test(String(info.url).replace(/\/+$/, ''))) return 0;
  let items = [];
  try {
    const r = await fetch(info.url + '/inbox', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: info.endpoint }) });
    if (r.ok) items = ((await r.json()).items) || [];
  } catch (err) { return 0; }
  if (!items.length || visible) return 0; // التطبيق مفتوح قدامه: الصفحة نفسها هي اللي بتنبّه
  let lockedIds = []; try { lockedIds = (await idbGet('lockedIds')) || []; } catch (err) { }
  const byKey = {};
  items.forEach(it => { const kd = it.kind || 'msg'; const lk = (kd === 'msg' || kd === 'gmsg') && it.chatId && lockedIds.indexOf(it.chatId) >= 0; const k = lk ? 'locked' : kd === 'admin' ? 'admin:' + (it.at || Date.now()) : kd === 'gmsg' ? 'g:' + (it.chatId || '') : (kd === 'gcall' || kd === 'gmissed') ? kd + ':' + (it.chatId || '') : kd + ':' + (it.from || '') + (DUEL_KINDS.indexOf(kd) >= 0 ? ':' + (it.chatId || '') : ''); (byKey[k] = byKey[k] || []).push(it); });
  const base = { badge: './icon-192.png', lang: 'ar', dir: 'rtl', vibrate: [200, 100, 200], renotify: true };
  let shown = 0;
  for (const k of Object.keys(byKey).slice(0, 8)) {
    const list = byKey[k], last = list[list.length - 1], kind = last.kind || 'msg';
    if (k === 'locked') { // محادثة مقفولة: من غير اسم ولا نص ولا صورة ولا أزرار (زي واتساب)
      await self.registration.showNotification(list.length > 1 ? 'رسائل جديدة (' + list.length + ')' : 'رسالة جديدة', { ...base, body: '', icon: './icon-192.png', tag: 'locked', actions: [], data: { kind: 'lockedmsg' } });
      shown++; continue;
    }
    let title = (last.name || 'صديق') + (list.length > 1 && kind === 'msg' ? ' (' + list.length + ')' : ''), extraOpts = {};
    let body, actions = [], data = { kind, from: SAFE_ID.test(String(last.from || '')) ? last.from : '', name: last.name || '', ref: last.chatId || '' };
    if (kind === 'req') { body = 'بعتلك طلب صداقة 📨'; actions = [{ action: 'accept', title: '✅ قبول' }, { action: 'decline', title: '✖ رفض' }]; }
    else if (kind === 'nudge') { body = '👊 بيحفّزك في تحدي «' + (last.preview || '') + '»'; }
    else if (kind === 'duel') { body = '⚔️ دعاك لتحدي «' + (last.preview || '') + '»'; }
    else if (kind === 'acc') { body = '🎉 قبل طلب صداقتك — بقيتوا أصدقاء'; }
    else if (kind === 'claim') { body = '🤝 بيطلب تأكيد إنجاز في «' + (last.preview || '') + '»'; }
    else if (kind === 'verdict') { body = (last.extra === 'ok' ? '✔ أكّد إنجازك في «' : '✖ اعترض على إنجازك في «') + (last.preview || '') + '»'; }
    else if (kind === 'duelacc') { body = '⚔️ قبل التحدي «' + (last.preview || '') + '»'; }
    else if (kind === 'gmsg') { title = (last.gname || 'مجموعة') + (list.length > 1 ? ' (' + list.length + ')' : ''); body = (last.name || 'صديق') + ': ' + (last.preview || 'رسالة جديدة'); data = { kind: 'gmsg', from: SAFE_ID.test(String(last.from || '')) ? last.from : '', name: last.name || '', ref: SAFE_ID.test(String(last.chatId || '')) ? last.chatId : '' }; }
    else if (kind === 'call') { body = last.extra === 'video' ? '📹 مكالمة فيديو واردة' : '📞 مكالمة صوتية واردة'; actions = [{ action: 'answer', title: '📞 فتح للرد' }]; extraOpts = { requireInteraction: true, vibrate: [500, 250, 500, 250, 500, 250, 500] }; data.kind = 'call'; }
    else if (kind === 'gcall') { title = last.gname || 'مجموعة'; body = (last.name || 'صديق') + (last.extra === 'video' ? ' بدأ مكالمة فيديو جماعية 📹' : ' بدأ مكالمة صوتية جماعية 📞'); actions = [{ action: 'answer', title: '📞 فتح للانضمام' }]; extraOpts = { requireInteraction: true, vibrate: [500, 250, 500, 250, 500, 250, 500] }; data = { kind: 'gcall', from: '', name: last.name || '', ref: SAFE_ID.test(String(last.chatId || '')) ? last.chatId : '' }; }
    else if (kind === 'gmissed') { title = last.gname || 'مجموعة'; body = '📵 مكالمة جماعية فائتة من ' + (last.name || 'صديق'); data = { kind: 'gmissed', from: '', name: last.name || '', ref: SAFE_ID.test(String(last.chatId || '')) ? last.chatId : '' }; }
    else if (kind === 'missed') { body = '📵 مكالمة فائتة'; data.kind = 'missed'; }
    else if (kind === 'admin') { title = last.name || 'سأنجزها'; body = last.preview || ''; data = { kind: 'admin' }; }
    else { body = last.preview || 'رسالة جديدة'; actions = [{ action: 'reply', type: 'text', title: '↩️ رد', placeholder: 'اكتب ردك…' }, { action: 'read', title: '✔ قُرئت' }]; }
    await self.registration.showNotification(title, { ...base, ...extraOpts, body, icon: safePhoto(last.photo) || './icon-192.png', tag: k, actions, data });
    shown++;
  }
  return shown;
}
async function onPush() {
  const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const visible = clients.some(c => c.visibilityState === 'visible');
  let n = 0;
  try { n += await showInbox(visible); } catch (err) { }
  try { n += await showDueNotifications({ fallback: false }); } catch (err) { }
  if (!n && !visible) {
    await self.registration.showNotification('منصة الإنتاجية 🔔', { icon: './icon-192.png', badge: './icon-192.png', lang: 'ar', dir: 'rtl', body: 'عندك تنبيه — افتح التطبيق', tag: 'generic' });
  }
}
self.addEventListener('push', e => { e.waitUntil(onPush()); });

/* ============ أزرار الإشعار: رد / مقروءة / قبول / رفض — من غير ما التطبيق يتفتح ============
   الصفحة بتحفظ في IndexedDB (المفتاح msgAuth) بيانات الدخول (uid، اسم، refresh token، apiKey، project، روابط الـ Workers).
   الـ sw بيبدّل الـ refresh token بـ ID token ويكتب في Firestore بنفس صلاحيات المستخدم (نفس قواعد التطبيق). */
function hashUrl(a, uid) {
  const l = (a.urls || []).map(function (x) { return String(x || '').trim().replace(/\/+$/, ''); }).filter(function (x) { return /^https:\/\/[a-z0-9][a-z0-9-]*(\.[a-z0-9][a-z0-9-]*)*\.workers\.dev$/i.test(x); }); if (!l.length) return '';
  let h = 0; const s = String(uid);
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return String(l[h % l.length]).replace(/\/+$/, '');
}
async function swToken(a) {
  const r = await fetch('https://securetoken.googleapis.com/v1/token?key=' + encodeURIComponent(a.apiKey), { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(a.refresh) });
  const j = await r.json();
  if (!r.ok || !j.id_token) throw new Error('token');
  return j.id_token;
}
function fsBase(a) { return 'projects/' + a.project + '/databases/(default)/documents/'; }
async function fsCommit(a, tok, writes) {
  const r = await fetch('https://firestore.googleapis.com/v1/projects/' + a.project + '/databases/(default)/documents:commit', { method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: JSON.stringify({ writes }) });
  if (!r.ok) throw new Error('fs-' + r.status);
}
const sv = s => ({ stringValue: String(s) });
const REQT = 'REQUEST_TIME';
async function swAck(text) {
  await self.registration.showNotification(text, { tag: 'sp-ack', silent: true, icon: './icon-192.png', badge: './icon-192.png', lang: 'ar', dir: 'rtl' });
  await new Promise(r => setTimeout(r, 3000));
  const ns = await self.registration.getNotifications({ tag: 'sp-ack' });
  ns.forEach(n => n.close());
}
async function swFail(text, data) {
  await self.registration.showNotification('تعذّر التنفيذ — افتح التطبيق', { tag: 'sp-fail', icon: './icon-192.png', badge: './icon-192.png', lang: 'ar', dir: 'rtl', body: text || '', data: { kind: data.kind, from: data.from || '' } });
}
function newId() { const c = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'; let o = ''; const b = new Uint8Array(20); crypto.getRandomValues(b); for (let i = 0; i < 20; i++) o += c[b[i] % c.length]; return o; }
async function doMsgAction(act, replyText, data) {
  const text = String(replyText || '').trim().slice(0, 2000);
  try {
    const a = await idbGet('msgAuth');
    if (!a || !a.refresh || !SAFE_ID.test(String(a.uid || '')) || !SAFE_ID.test(String(data.from || ''))) throw new Error('noauth');
    const tok = await swToken(a), base = fsBase(a), cid = [a.uid, data.from].sort().join('__');
    if (act === 'read') {
      await fsCommit(a, tok, [{ update: { name: base + 'socialChats/' + cid + '/reads/' + a.uid, fields: {} }, updateMask: { fieldPaths: [] }, updateTransforms: [{ fieldPath: 'at', setToServerValue: REQT }, { fieldPath: 'dAt', setToServerValue: REQT }] }]);
      await swAck('تم التحديد كمقروءة ✓'); return;
    }
    if (!text) return;
    await fsCommit(a, tok, [
      { update: { name: base + 'socialChats/' + cid, fields: { participants: { arrayValue: { values: [sv(a.uid), sv(data.from)] } }, lastMessage: sv(text.slice(0, 100)), lastFrom: sv(a.uid) } }, updateMask: { fieldPaths: ['participants', 'lastMessage', 'lastFrom'] }, updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: REQT }] },
      { update: { name: base + 'socialChats/' + cid + '/messages/' + newId(), fields: { from: sv(a.uid), to: sv(data.from), type: sv('text'), text: sv(text) } }, updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: REQT }], currentDocument: { exists: false } }
    ]);
    try { // إشعار للطرف التاني (بيحاول بس)
      const u = hashUrl(a, data.from);
      if (u) await fetch(u + '/notify', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify({ to: data.from, kind: 'msg', name: a.name || '', photo: a.photo || '', preview: text.slice(0, 120), chatId: cid }) });
    } catch (err) { }
    await swAck('اتبعت ردك ✓');
  } catch (err) {
    await swFail(act === 'reply' ? 'ردك: ' + text.slice(0, 80) : 'اضغط لفتح المحادثة', data);
  }
}
async function doReqAction(act, data) {
  try {
    const a = await idbGet('msgAuth');
    if (!a || !a.refresh || !SAFE_ID.test(String(a.uid || '')) || !SAFE_ID.test(String(data.from || ''))) throw new Error('noauth');
    const tok = await swToken(a), base = fsBase(a), me = a.uid, other = data.from;
    const reqDoc = base + 'profiles/' + me + '/requests/' + other;
    if (act === 'decline') {
      await fsCommit(a, tok, [{ delete: reqDoc, currentDocument: { exists: true } }]);
      await swAck('اترفض الطلب'); return;
    }
    const at = String(Date.now());
    await fsCommit(a, tok, [
      { update: { name: base + 'profiles/' + me + '/friends/' + other, fields: { name: sv(data.name || 'صديق'), at: { integerValue: at } } } },
      { update: { name: base + 'profiles/' + other + '/friends/' + me, fields: { name: sv(a.name || 'صديق'), at: { integerValue: at } } } },
      { delete: reqDoc, currentDocument: { exists: true } }
    ]);
    try { const u = hashUrl(a, me); if (u) await fetch(u + '/addfriend', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify({ friend: other }) }); } catch (err) { }
    await swAck('🎉 بقيتوا أصدقاء');
  } catch (err) {
    await swFail(act === 'accept' ? 'اضغط لفتح الطلبات وتقبل من التطبيق' : 'اضغط لفتح الطلبات', data);
  }
}

self.addEventListener('periodicsync', e => { if (e.tag === 'check-schedule') e.waitUntil(showDueNotifications({ fallback: false })); });
self.addEventListener('pushsubscriptionchange', e => {
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => cs.forEach(c => c.postMessage({ type: 'resubscribe' }))));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const data = e.notification.data || {};
  if (data.kind === 'msg' && ((e.action === 'reply' && e.reply) || e.action === 'read')) { e.waitUntil(doMsgAction(e.action, e.reply, data)); return; }
  if (data.kind === 'req' && (e.action === 'accept' || e.action === 'decline')) { e.waitUntil(doReqAction(e.action, data)); return; }
  e.waitUntil((async () => {
    const cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const c = cs.find(x => 'focus' in x);
    if (data.kind === 'lockedmsg') {
      if (c) { await c.focus(); c.postMessage({ type: 'sp-open', kind: 'chats', from: '', ref: '', reply: false }); return; }
      await self.clients.openWindow('./?spgo=chats'); return;
    }
    if (data.kind === 'gmsg' || data.kind === 'gcall' || data.kind === 'gmissed') {
      if (c) { await c.focus(); c.postMessage({ type: 'sp-open', kind: 'gmsg', from: '', ref: data.ref || '', reply: false }); return; }
      await self.clients.openWindow('./?spgo=g:' + encodeURIComponent(data.ref || '')); return;
    }
    if (data.kind === 'call' || data.kind === 'missed') {
      if (c) { await c.focus(); return; }
      await self.clients.openWindow('./'); return;
    }
    if (data.kind === 'msg' || data.kind === 'req' || data.kind === 'acc' || DUEL_KINDS.indexOf(data.kind) >= 0) {
      const isDuel = DUEL_KINDS.indexOf(data.kind) >= 0, openKind = data.kind === 'acc' ? 'msg' : isDuel ? 'duel' : data.kind;
      if (c) { await c.focus(); c.postMessage({ type: 'sp-open', kind: openKind, from: data.from || '', ref: data.ref || '', reply: e.action === 'reply' }); return; }
      const q = data.kind === 'req' ? 'req' : isDuel ? 'duel:' + encodeURIComponent(data.ref || '') : (e.action === 'reply' ? 'reply:' : 'chat:') + encodeURIComponent(data.from || '');
      await self.clients.openWindow('./?spgo=' + q);
      return;
    }
    if (c) { await c.focus(); c.postMessage({ type: 'notification-click', key: data.key || '', kind: data.kind || '' }); return; }
    await self.clients.openWindow('./');
  })());
});
