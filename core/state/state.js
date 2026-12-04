/* core/state/state.js — طبقة توافق المنبهات على الويب — لو التطبيق شغال على متصفح عادي أو PWA مثبّتة (مش جوه تطبيق الأندرويد الأصلي، ي */

// ============================================================================
// طبقة توافق المنبهات على الويب — لو التطبيق شغال على متصفح عادي أو PWA مثبّتة
// (مش جوه تطبيق الأندرويد الأصلي، يعني window.AndroidNative مش موجود أصلًا)،
// بنعرّف نسخة بديلة منه بتغطي دوال المنبهات بس (مش الكاميرا/الملفات/الاختصارات
// إلخ) باستخدام Notifications API + Service Worker. بكده كل الأكواد اللي في
// الملف اللي بتنادي AndroidNative.scheduleAlarm/scheduleTaskReminder/... بتشتغل
// عادي من غير ما نلمس كل نداء لوحده.
//
// القيود الحقيقية اللي لازم نكون صرحاء بيها: المنبه ده هيرن أكيد لو التاب فاتح
// (حتى لو التطبيق مش قدامك دلوقتي على شاشة تانية)، وهيرن كمان لو التطبيق مقفول
// بس متثبّت كـ PWA والمتصفح لسه شغال بريفريه. لو المتصفح نفسه مقفول تمامًا أو
// الجهاز اتقفل، مفيش ضمان بدقة ميعاد زي منبه أندرويد الأصلي — أقصى حاجة بنعملها
// إننا نتأكد ونبلّغ فورًا بأي منبه فاته معاده أول ما المستخدم يرجع يفتح التاب.
// ============================================================================
(function initWebAlarmPolyfill() {
    if (window.AndroidNative) return; // إحنا فعليًا جوه تطبيق الأندرويد، سيبه زي ما هو

    const STORAGE_KEY = 'web_native_alarms_v1';
    const timers = {}; // key -> setTimeout handle (لحظة التاب فاتح)
    const MAX_DELAY = 24 * 60 * 60 * 1000; // أقصى مدة آمنة لـ setTimeout عشان نتفادى overflow

    function loadAll() {
        try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'); } catch (e) { return {}; }
    }
    function saveAll(map) {
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(map)); } catch (e) {}
    }

    let permissionAsked = false;
    async function ensurePermission() {
        if (!('Notification' in window)) return false;
        if (Notification.permission === 'granted') return true;
        if (Notification.permission === 'denied') return false;
        if (permissionAsked) return false;
        permissionAsked = true;
        try { const r = await Notification.requestPermission(); return r === 'granted'; } catch (e) { return false; }
    }

    async function fireNotification(title, body, tag) {
        const ok = await ensurePermission();
        if (!ok) return;
        try {
            if (navigator.serviceWorker) {
                const reg = await navigator.serviceWorker.ready;
                await reg.showNotification(title, {
                    body, tag, icon: 'icon-192.png', badge: 'icon-192.png',
                    requireInteraction: true, vibrate: [200, 100, 200]
                });
                return;
            }
        } catch (e) { /* نكمل على new Notification تحت */ }
        try { new Notification(title, { body, tag, icon: 'icon-192.png' }); } catch (e) {}
    }

    function armTimer(key, entry) {
        if (timers[key]) { clearTimeout(timers[key]); delete timers[key]; }
        const delay = entry.timestamp - Date.now();
        if (delay <= 0) return; // فات معاده، هيتبلّغ في أول sweep
        if (delay > MAX_DELAY) {
            timers[key] = setTimeout(() => armTimer(key, entry), MAX_DELAY);
            return;
        }
        timers[key] = setTimeout(() => {
            delete timers[key];
            fireNotification(entry.title, entry.body, key);
            const map = loadAll();
            delete map[key];
            saveAll(map);
        }, delay);
    }

    function scheduleEntry(kind, id, title, body, timestamp) {
        if (!timestamp) return;
        ensurePermission();
        const key = kind + ':' + id;
        const map = loadAll();
        map[key] = { kind, id, title, body, timestamp };
        saveAll(map);
        armTimer(key, map[key]);
    }

    function cancelEntry(kind, id) {
        const key = kind + ':' + id;
        const map = loadAll();
        if (map[key]) { delete map[key]; saveAll(map); }
        if (timers[key]) { clearTimeout(timers[key]); delete timers[key]; }
    }

    // بيدوّر على أي منبه فات معاده والتاب كان مقفول وقتها، ويبلّغ عنه فورًا، وبيعيد تسليح
    // الباقي — بتتنادى أول ما الصفحة تحمّل وأول ما التاب يبقى مرئي تاني
    function rearmAllFromStorage() {
        const map = loadAll();
        const now = Date.now();
        let changed = false;
        Object.keys(map).forEach((key) => {
            const entry = map[key];
            if (entry.timestamp <= now) {
                fireNotification(entry.title, entry.body, key);
                delete map[key];
                changed = true;
            } else {
                armTimer(key, entry);
            }
        });
        if (changed) saveAll(map);
    }
    document.addEventListener('visibilitychange', () => { if (!document.hidden) rearmAllFromStorage(); });

    window.AndroidNative = {
        __web: true, // علامة: ده بديل الويب للمنبهات مش تطبيق الأندرويد الحقيقي (onboarding.js بيعتمد عليها)
        scheduleAlarm: (id, label, timestamp) => scheduleEntry('alarm', id, '⏰ ' + (label || 'منبه'), 'حان وقت المنبه اللي ضبطته', timestamp),
        cancelAlarm: (id) => cancelEntry('alarm', id),
        scheduleTaskReminder: (id, title, timestamp) => scheduleEntry('taskReminder', id, '🔔 تذكير بمهمة', title || 'عندك مهمة قربت معادها', timestamp),
        cancelTaskReminder: (id) => cancelEntry('taskReminder', id),
        scheduleSelfNote: (id, text, timestamp) => scheduleEntry('selfNote', id, '🗒️ ذكّرني بحاجة', text || '', timestamp),
        cancelSelfNote: (id) => cancelEntry('selfNote', id),
        scheduleFocusTimerAlarm: (id, title, timestamp) => scheduleEntry('focusTimer', 'focus', '🎯 خلصت جلسة التركيز', title || '', timestamp),
        cancelFocusTimerAlarm: () => cancelEntry('focusTimer', 'focus'),
        hasExactAlarmPermission: () => true
        // ملحوظة: عمدًا مش بنعرّف isBiometricAvailable/authenticateWithBiometric هنا —
        // البصمة على الويب ليها مسارها الخاص (WebAuthn) في initBiometricLockSettingsUI،
        // وغياب الدالتين دول من هنا هو اللي بيخلي الكود يستخدم WebAuthn صح
    };

    if (document.readyState === 'complete' || document.readyState === 'interactive') {
        rearmAllFromStorage();
    } else {
        document.addEventListener('DOMContentLoaded', rearmAllFromStorage);
    }
})();

let categories = JSON.parse(localStorage.getItem('app_categories')) || ['📚 دراسة', '💼 عمل', '🏋️ صحة', '🏠 شخصي', '🕌 الصلاة'];
    let currentCategoryFilter = 'all';
    let tasks = JSON.parse(localStorage.getItem('app_tasks')) || [];
    // خطط الأيام المستقبلية (التقويم الأسبوعي): { 'YYYY-MM-DD': [ {id,title,category,priority,durationMinutes}, ... ] }
    // مهام مخططة مقدمًا ليوم معيّن — بتتحول تلقائيًا لمهام حقيقية في app_tasks لما يجي نفس اليوم فعليًا
    let plannedDays = JSON.parse(localStorage.getItem('app_planned_days')) || {};
    // هجرة الشكل القديم: كانت كل خطة يوم مجرد مصفوفة مهام، دلوقتي بقت { tasks: [], notes: [] }
    (function migratePlannedDaysShape() {
        let migrated = false;
        Object.keys(plannedDays).forEach(key => {
            const val = plannedDays[key];
            if (Array.isArray(val)) { plannedDays[key] = { tasks: val, notes: [] }; migrated = true; }
            else if (val && typeof val === 'object') {
                if (!Array.isArray(val.tasks)) { val.tasks = []; migrated = true; }
                if (!Array.isArray(val.notes)) { val.notes = []; migrated = true; }
            }
        });
        if (migrated) localStorage.setItem('app_planned_days', JSON.stringify(plannedDays));
    })();
    let weekPlannerOffset = 0; // إزاحة الأسبوع المعروض في التقويم الأسبوعي (0 = الحالي، 1 = الجاي، إلخ)
    let currentPlannerDateKey = null; // اليوم المفتوح حاليًا في نافذة تخطيط اليوم
    // منبّهات صفحة "التنبيهات" — كل واحد: { id, label, hour, minute, second, dateKey, repeatMode, repeatIntervalDays,
    // repeatWeekdays, repeatAnchorDateKey, enabled, linkedTaskId, sound, customSoundDataUrl,
    // customSoundUri (Uri حقيقي دائم للصوت المخصص بعد أول مزامنة مع المنبه الأصلي — يتحفظ
    // مرة واحدة عن طريق AndroidNative.saveAlarmSoundBase64), lastFiredKey }
    let alarms = JSON.parse(localStorage.getItem('app_alarms')) || [];
    // هجرة بيانات قديمة: repeatDaily البوليان القديم → repeatMode الجديد (مع الحفاظ على التوافق الخلفي)
    (function migrateAlarmsRepeatMode() {
        let migrated = false;
        alarms.forEach(a => {
            if (!a.repeatMode) {
                a.repeatMode = a.repeatDaily ? 'daily' : 'once';
                migrated = true;
            }
            if (!a.repeatAnchorDateKey) { a.repeatAnchorDateKey = getDateKey(new Date()); migrated = true; }
        });
        if (migrated) localStorage.setItem('app_alarms', JSON.stringify(alarms));
    })();
    // ملاحظات "ذكّرني بحاجة" — كل واحدة: { id, text, dateKey, hour, minute, enabled, firedAt }
    // ملحوظة تفتكرها لنفسك بيوم ووقت محددين، مرة واحدة بس (مش متكررة)
    let selfNotes = JSON.parse(localStorage.getItem('app_self_notes')) || [];
    let historyLogs = JSON.parse(localStorage.getItem('app_history_logs')) || [];
    // إجمالي دقائق التركيز الفعلية لكل يوم (بالثواني) بالتاريخ كمفتاح، لعرض تاريخ حقيقي في الرسم البياني
    let dailyFocusHistory = JSON.parse(localStorage.getItem('app_daily_history')) || {};
    // سجل داخلي بالمهام المكتملة (تحتفظ بالاسم والتصنيف وتاريخ الإنجاز حتى لو اتمسحت المهمة بعدين) لدقة التقارير
    let completedHistory = JSON.parse(localStorage.getItem('app_completed_history')) || [];
    // مؤقتات التنبيهات المجدولة لكل مهمة (id المهمة => معرّف setTimeout)
    let reminderTimeoutIds = {};

    