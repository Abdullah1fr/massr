
/* إشعارات التنبيهات/المنبهات والتطبيق مقفول (Web Push).
   - بيجمّع كل المواعيد الجاية (مهام، منبهات، ذكّرني بـ، التذكير اليومي) ويحفظها في IndexedDB للـ service worker.
   - لو فيه رابط Worker: بيشترك في Web Push ويبعت له المواعيد، والـ Worker بيصحّي الجهاز في ميعادها.
   - بيتفعّل بس على https (مش file://) وبعد ما تسمح بالإشعارات. على أندرويد APK بيشتغل المنبه الأصلي زي ما هو. */
(function () {
    'use strict';
    var PUSH_URL_DEFAULT = 'https://alarms-push.abdo-k888888.workers.dev';
    var VAPID_PUBLIC = 'BLWJGYAc9D0f7X9YD4aXd3uj1Te63LOz0S9Dn6gmruBTRJXf4nf5XPqde4YVv1lqio94HLeeMxDu2jyAIuRw-8w';
    var HORIZON_DAYS = 45, MAX_ITEMS = 300;
    var isNative = !!(window.AndroidNative && typeof AndroidNative.isBiometricAvailable === 'function'); // أندرويد حقيقي (المحاكي بتاع الويب مفيهوش الدالة دي)
    var okCtx = /^https?:$/.test(location.protocol) && 'serviceWorker' in navigator;
    var timer = null, running = false, askedPerm = false;

    /* أمان: رابط سيرفر الإشعارات لازم يبقى https://...workers.dev بس (من غير مسار). سيرفر الإشعارات بيستلم عناوين مهامك ومواعيدها،
       فرابط خبيث بـ ?push= كان يقدر يخلّي التطبيق يبعت بياناتك لسيرفر المهاجم. دلوقتي: فلتر + تأكيد منك + شيل الباراميتر من العنوان. */
    function okPushUrl(u) { return typeof u === 'string' && u.length < 120 && /^https:\/\/[a-z0-9][a-z0-9-]*(\.[a-z0-9][a-z0-9-]*)?\.workers\.dev\/?$/i.test(u); }
    try {
        var q = new URLSearchParams(location.search).get('push');
        if (q) {
            if (okPushUrl(q) && confirm('تغيير سيرفر الإشعارات إلى:\n' + q + '\n\nاسمح بده بس لو إنت اللي عملته. تكمل؟')) { localStorage.setItem('app_push_url', q.replace(/\/+$/, '')); }
            try { var u2 = new URL(location.href); u2.searchParams.delete('push'); history.replaceState(null, '', u2.pathname + u2.search + u2.hash); } catch (e2) {}
        }
    } catch (e) {}
    function pushUrl() { try { var v = localStorage.getItem('app_push_url'); return (okPushUrl(v) ? v : (PUSH_URL_DEFAULT || '')).replace(/\/+$/, ''); } catch (e) { return PUSH_URL_DEFAULT; } }
    var failToasted = false;
    function setStatus(s) {
        try { localStorage.setItem('app_push_status', s + ' @ ' + new Date().toISOString()); } catch (e) {}
        if (failToasted || typeof showToast !== 'function') return;
        var msg = '';
        if (/^server-403/.test(s)) msg = 'السيرفر رفض الطلب — راجع ALLOWED_ORIGIN في إعدادات الـ Worker';
        else if (/^server-/.test(s)) msg = 'سيرفر الإشعارات رجّع خطأ (' + s.replace('server-', '') + ')';
        else if (/^error/.test(s)) msg = 'تعذّر تفعيل الإشعارات في الخلفية: ' + s.slice(7, 70);
        if (msg) { failToasted = true; showToast('⚠️ ' + msg); }
    }

    function buildItems() {
        var now = Date.now(), horizon = now + HORIZON_DAYS * 864e5, out = [], i;
        try {
            (typeof tasks !== 'undefined' ? tasks : []).forEach(function (t) {
                if (t.completed || t.reminderFired || !t.dueDate || !(t.reminderOffset > 0)) return;
                var due = new Date(t.dueDate).getTime(); if (isNaN(due)) return;
                var at = due - t.reminderOffset * 6e4;
                if (at > now - 6e4 && at < horizon) out.push({ key: 'task:' + t.id + ':' + at, tag: 'taskReminder:' + t.id, at: at, kind: 'task', title: '⏰ اقترب موعد مهمة', body: '"' + (t.title || '') + '"' });
            });
        } catch (e) {}
        try {
            (typeof alarms !== 'undefined' ? alarms : []).forEach(function (a) {
                if (!a.enabled) return;
                var after = new Date();
                for (i = 0; i < 10; i++) {
                    var n = computeNextAlarmTriggerMillis(a, after);
                    if (!n || n > horizon) break;
                    out.push({ key: 'alarm:' + a.id + ':' + n, tag: 'alarm:' + a.id, at: n, kind: 'alarm', title: '⏰ ' + (a.label || 'منبه'), body: formatAlarmTime(a) });
                    after = new Date(n + 1000);
                }
            });
        } catch (e) {}
        try {
            (typeof selfNotes !== 'undefined' ? selfNotes : []).forEach(function (n) {
                if (!n.enabled || n.firedAt) return;
                var d = new Date(n.dateKey + 'T00:00:00'); d.setHours(n.hour, n.minute, 0, 0);
                var at = d.getTime(); if (isNaN(at) || at < now - 6e4 || at > horizon) return;
                out.push({ key: 'note:' + n.id + ':' + at, tag: 'selfNote:' + n.id, at: at, kind: 'note', title: '🗒️ ذكّرني بـ', body: n.text || '' });
            });
        } catch (e) {}
        try {
            if (localStorage.getItem('app_notif_enabled') === '1') {
                var tp = (localStorage.getItem('app_notif_time') || '20:00').split(':').map(Number);
                for (i = 0; i < 14; i++) {
                    var d2 = new Date(); d2.setDate(d2.getDate() + i); d2.setHours(tp[0] || 0, tp[1] || 0, 0, 0);
                    if (d2.getTime() > now) out.push({ key: 'daily:' + d2.getTime(), at: d2.getTime(), kind: 'daily', title: 'سأنجزها 🔔', body: 'افتح التطبيق وشوف مهامك وتقدمك في هدف التركيز اليومي' });
                }
            }
        } catch (e) {}
        try {
            var map = JSON.parse(localStorage.getItem('web_native_alarms_v1') || '{}');
            Object.keys(map).forEach(function (k) {
                var e = map[k];
                if (e && e.kind === 'focusTimer' && e.timestamp > now && e.timestamp < horizon) out.push({ key: 'focus:' + e.timestamp, tag: 'focusTimer:focus', at: e.timestamp, kind: 'focus', title: e.title || '🎯 خلصت جلسة التركيز', body: e.body || '' });
            });
        } catch (e) {}
        /* مواعيد من الملفات المنفصلة (مثلًا نهاية التحديات من social.js) - لو الملف مش موجود بيتخطى */
        try { if (typeof window.spPushItems === 'function') out = out.concat(window.spPushItems()); } catch (e) {}
        out.sort(function (a, b) { return a.at - b.at; });
        return out.slice(0, MAX_ITEMS);
    }

    function idbOpen() {
        return new Promise(function (res, rej) {
            var r = indexedDB.open('pwa-sched', 1);
            r.onupgradeneeded = function () { r.result.createObjectStore('kv'); };
            r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); };
        });
    }
    function idbPut(k, v) {
        return idbOpen().then(function (db) {
            return new Promise(function (res, rej) { var t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = res; t.onerror = function () { rej(t.error); }; });
        });
    }
    function b64uToU8(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; var r = atob(s), u = new Uint8Array(r.length); for (var i = 0; i < r.length; i++) u[i] = r.charCodeAt(i); return u; }

    async function run(force) {
        if (running || isNative || !okCtx) return;
        running = true;
        try {
            var items = buildItems();
            await idbPut('items', items);
            var url = pushUrl();
            if (!url) { setStatus('no-server-url'); return; }
            if (!('Notification' in window) || Notification.permission !== 'granted') { setStatus('no-permission'); return; }
            if (!('PushManager' in window)) { setStatus('push-unsupported'); return; }
            var reg = await navigator.serviceWorker.ready;
            var sub = await reg.pushManager.getSubscription();
            if (window.spUserState && window.spUserState.noAlarms === true) { try { if (sub) await fetch(url + '/unsubscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) }); } catch (e) { } localStorage.removeItem('app_push_sig'); setStatus('restricted'); return; }
            try { if (sub && sub.options && sub.options.applicationServerKey) { var cu = b64uToU8(VAPID_PUBLIC), ou = new Uint8Array(sub.options.applicationServerKey); if (!(ou.length === cu.length && ou.every(function (b, i) { return b === cu[i]; }))) { await sub.unsubscribe(); sub = null; } } } catch (e) { }
            if (!sub) {
                sub = await Promise.race([
                    reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uToU8(VAPID_PUBLIC) }),
                    new Promise(function (_, rej) { setTimeout(function () { rej(new Error('subscribe-timeout')); }, 20000); })
                ]);
            }
            var sig = sub.endpoint + '|' + items.map(function (x) { return x.key; }).join(',');
            if (!force && localStorage.getItem('app_push_sig') === sig && Date.now() - (+localStorage.getItem('app_push_sigt') || 0) < 6 * 3600e3) { setStatus('ok-cached'); return; }
            var res = await fetch(url + '/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subscription: sub.toJSON(), items: items.map(function (x) { return { key: x.key, at: x.at }; }) }) });
            if (!res.ok) { setStatus('server-' + res.status); return; }
            localStorage.setItem('app_push_sig', sig); localStorage.setItem('app_push_sigt', String(Date.now()));
            setStatus('ok');
            if (!localStorage.getItem('app_push_toasted') && typeof showToast === 'function') { localStorage.setItem('app_push_toasted', '1'); showToast('🔔 التنبيهات هتوصلك حتى لو التطبيق مقفول'); }
            try { if ('periodicSync' in reg) await reg.periodicSync.register('check-schedule', { minInterval: 15 * 60 * 1000 }); } catch (e) {}
        } catch (e) { setStatus('error: ' + (e && e.message || e)); }
        finally { running = false; }
    }
    function schedule(force) { clearTimeout(timer); timer = setTimeout(function () { run(force); }, 1500); }

    function askPermissionOnce() {
        if (askedPerm || isNative || !('Notification' in window) || Notification.permission !== 'default') return;
        askedPerm = true;
        try { Notification.requestPermission().then(function () { schedule(false); }); } catch (e) {}
    }
    ['saveAlarms', 'saveSelfNotes', 'scheduleAllReminders', 'scheduleDailyReminder', 'clearScheduledReminder'].forEach(function (name) {
        var f = window[name];
        if (typeof f !== 'function') return;
        window[name] = function () {
            var r = f.apply(this, arguments);
            if (name === 'saveAlarms' || name === 'saveSelfNotes') askPermissionOnce();
            schedule(false);
            return r;
        };
    });

    if (!isNative && window.AndroidNative) {
        ['scheduleFocusTimerAlarm', 'cancelFocusTimerAlarm'].forEach(function (n) {
            var f = AndroidNative[n];
            if (typeof f === 'function') AndroidNative[n] = function () { var r = f.apply(this, arguments); schedule(false); return r; };
        });
    }
    if (okCtx) {
        navigator.serviceWorker.addEventListener('message', function (e) {
            if (e.data && e.data.type === 'resubscribe') { try { localStorage.removeItem('app_push_sig'); } catch (x) {} schedule(true); }
        });
        document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') run(false); else schedule(false); });
        window.addEventListener('pagehide', function () { run(false); });
        setInterval(function () { schedule(false); }, 5 * 60 * 1000);
        schedule(false);
    }
    window.__pushDebug = function () { return { status: localStorage.getItem('app_push_status'), url: pushUrl(), perm: ('Notification' in window) ? Notification.permission : 'n/a', items: buildItems().length }; };
})();
