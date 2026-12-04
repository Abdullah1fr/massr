/* core/shortcuts/home-shortcuts.js — اختصارات الشاشة الرئيسية (الضغط المطوّل على أيقونة التطبيق) زي بالظبط اختصارات يوتيوب (Shorts / بحث / الاشتراك */
// ================= اختصارات الشاشة الرئيسية (الضغط المطوّل على أيقونة التطبيق) =================
    // زي بالظبط اختصارات يوتيوب (Shorts / بحث / الاشتراكات) لما تضغط ضغطة مطوّلة على
    // الأيقونة. المستخدم بيختار لحد 4 أقسام من الإعدادات، واحنا بنبعتها لكود الأندرويد
    // (AndroidNative.updateShortcuts) اللي بيبنيها كاختصارات حقيقية ديناميكيًا.
    const HOME_SHORTCUT_SECTIONS = {
        'tasks':        'المهام',
        'notes':        'الملاحظات',
        'analytics':    'التقارير',
        'timer':        'المؤقت',
        'ai-assistant': 'الذكاء الاصطناعي',
        'alarms':       'التنبيهات',
        'matrix':       'البوصلة الذكية',
        'exports':      'التصديرات',
        'weekgrid':     'خطط أسبوعك على مدار السنة',
        'quran':        'القرآن الكريم'
    };
    const MAX_HOME_SHORTCUTS = 4;
    const DEFAULT_HOME_SHORTCUTS = ['tasks', 'timer', 'ai-assistant', 'alarms'];

    // بيرجع اختيار المستخدم الحالي (من localStorage)، أو الافتراضي لو أول مرة أو لو
    // البيانات المحفوظة بايظة/فيها أقسام مش موجودة (مثلاً بعد تحديث للتطبيق)
    function getHomeShortcutsSelection() {
        try {
            const saved = JSON.parse(localStorage.getItem('homeShortcutsSelection') || 'null');
            if (Array.isArray(saved) && saved.length) {
                const cleaned = saved.filter(id => HOME_SHORTCUT_SECTIONS.hasOwnProperty(id)).slice(0, MAX_HOME_SHORTCUTS);
                if (cleaned.length) return cleaned;
            }
        } catch (e) {}
        return DEFAULT_HOME_SHORTCUTS.slice();
    }

    function saveHomeShortcutsSelection(list) {
        localStorage.setItem('homeShortcutsSelection', JSON.stringify(list));
    }

    // بترسل الاختيار الحالي لكود الأندرويد عشان يبني اختصارات الضغط المطوّل فعليًا.
    // لو التطبيق شغال في متصفح عادي (مش جوه الأندرويد)، الجسر مش موجود وبنتجاهل بهدوء.
    function syncHomeShortcutsToNative() {
        if (!(window.AndroidNative && typeof AndroidNative.updateShortcuts === 'function')) return;
        try {
            AndroidNative.updateShortcuts(JSON.stringify(getHomeShortcutsSelection()));
        } catch (e) {}
    }

    // بترسم قايمة تشيك بوكس بكل الأقسام المتاحة جوه صفحة الإعدادات
    function renderHomeShortcutsSettings() {
        const box = document.getElementById('homeShortcutsList');
        if (!box) return;
        const selected = getHomeShortcutsSelection();
        box.innerHTML = Object.entries(HOME_SHORTCUT_SECTIONS).map(([id, label]) => {
            const checked = selected.includes(id) ? 'checked' : '';
            return `<label class="notif-toggle-row" style="cursor:pointer;">
                <span style="font-size:0.8rem;">${label}</span>
                <label class="switch">
                    <input type="checkbox" data-shortcut-id="${id}" ${checked} onchange="onHomeShortcutToggle(this)">
                    <span class="switch-slider"></span>
                </label>
            </label>`;
        }).join('');
        updateHomeShortcutsCountLabel();
    }

    // بيتنادى كل مرة المستخدم يضيف/يشيل قسم من القايمة — بيمنعه لو وصل لـ 4 ومحاول يزود
    function onHomeShortcutToggle(checkbox) {
        let selected = getHomeShortcutsSelection();
        const id = checkbox.dataset.shortcutId;
        if (checkbox.checked) {
            if (selected.length >= MAX_HOME_SHORTCUTS) {
                checkbox.checked = false;
                showToast(`أقصى حاجة ${MAX_HOME_SHORTCUTS} اختصارات — شيل واحد الأول عشان تضيف بدله`);
                return;
            }
            selected.push(id);
        } else {
            selected = selected.filter(s => s !== id);
        }
        saveHomeShortcutsSelection(selected);
        syncHomeShortcutsToNative();
        updateHomeShortcutsCountLabel();
    }

    function updateHomeShortcutsCountLabel() {
        const label = document.getElementById('homeShortcutsCountLabel');
        if (label) label.textContent = `${getHomeShortcutsSelection().length}/${MAX_HOME_SHORTCUTS}`;
    }

    // بيفتح/يقفل تفاصيل عنصر إعداد واحد (زي شاشة إعدادات الأندرويد بالظبط: دوس على
    // الصف يفتحلك المحتوى تحته). بيقفل أي عنصر تاني مفتوح قبل كده عشان القايمة تفضل مرتبة.
    function toggleSettingsItem(headerEl) {
        const body = headerEl.nextElementSibling;
        if (!body) return;
        const wasOpen = body.classList.contains('open');
        document.querySelectorAll('#settingsModal .settings-list-item.expanded').forEach(item => {
            item.classList.remove('expanded');
            if (item.nextElementSibling) item.nextElementSibling.classList.remove('open');
        });
        if (!wasOpen) {
            headerEl.classList.add('expanded');
            body.classList.add('open');
            setTimeout(() => body.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 60);
        }
    }
    // نفس فكرة toggleSettingsItem بالظبط، بس لبنود صفحة "⏰ التنبيهات" (قسم section-alarms)
    // بدل صفحة الإعدادات — كل بند (التنبيهات / ذكّرني بحاجة / تنبيهات المهام المؤجلة / صوت
    // انتهاء المؤقت) بيتفتح/يتقفل لوحده لما تدوس عليه، زي شاشة إعدادات الجهاز بالظبط
    function toggleAlarmsSectionItem(headerEl) {
        const body = headerEl.nextElementSibling;
        if (!body) return;
        const wasOpen = body.classList.contains('open');
        document.querySelectorAll('#section-alarms .settings-list-item.expanded').forEach(item => {
            item.classList.remove('expanded');
            if (item.nextElementSibling) item.nextElementSibling.classList.remove('open');
        });
        if (!wasOpen) {
            headerEl.classList.add('expanded');
            body.classList.add('open');
            setTimeout(() => body.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 60);
        }
    }
    // بيجمع ملخص (عدد المهام الفاضلة + المهام المؤجلة اللي استحقت) ويبعته لتطبيق الأندرويد عشان يبني الإشعارات منه
    function sendNotificationSummaryToNative() {
        try {
            releaseDuePostponedTasks();
            const now = Date.now();
            const duePostponed = tasks.filter(t => t.postponed && !t.completed && t.dueDate && new Date(t.dueDate).getTime() <= now);
            const pending = tasks.filter(t => !t.completed && !t.postponed).length;
            const summary = {
                pending: pending,
                duePostponedCount: duePostponed.length,
                duePostponedTitles: duePostponed.slice(0, 3).map(t => t.title),
                todayFocusSeconds: todayFocusSeconds,
                dailyGoalMinutes: dailyGoalMinutes
            };
            AndroidBridge.onSummaryReady(JSON.stringify(summary));
        } catch (e) {
            if (window.AndroidBridge && typeof AndroidBridge.onSummaryError === 'function') {
                AndroidBridge.onSummaryError(String(e));
            }
        }
    }

    // فحص دوري (كل ثانية) لعرض المهام المؤجلة اللي وصل معادها وإطلاق التنبيهات المستحقة أول بأول
    // (بيحدّث القائمة بس لو حصل تغيير فعلي، عشان مايعملش رندر كامل كل ثانية من غير داعي)
    setInterval(() => {
        const before = localStorage.getItem('app_last_active_date');
        checkNewDayReset();
        const after = localStorage.getItem('app_last_active_date');
        checkAndFireReminders();
        checkAndFireAlarms();
        checkAndFireSelfNotes();
        const postponedReleased = releaseDuePostponedTasks();
        if (before !== after) { renderTasks(); updateStatsUI(); scheduleAllReminders(); }
        else if (postponedReleased) { renderTasks(); }
        updateNowClockDisplay();
    }, 1000);

    // المتصفحات بتوقف الـ setInterval لما الصفحة تبقى في الخلفية (الشاشة مقفولة / بتستخدم تطبيق تاني)
    // فلما المستخدم يرجع للتطبيق، لازم نتأكد فورًا لو في مهام مؤجلة وصلت معادها أو تنبيهات (أو منبّهات) فاتت وهي مقفولة
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) {
            checkNewDayReset();
            checkAndFireReminders();
            checkAndFireAlarms();
        checkAndFireSelfNotes();
            renderTasks();
            requestAppWakeLock();
            // لو المستخدم دوس إيقاف مؤقت/استكمال/إلغاء من إشعار مؤقت التركيز الحي والتطبيق
            // كان في الخلفية (مش مقفول تمامًا)، لازم نتزامن هنا كمان مش بس أول فتح للتطبيق
            syncFocusTimerFromNative();
        } else {
            releaseAppWakeLock();
        }
    });
    window.addEventListener('focus', () => {
        checkNewDayReset();
        checkAndFireReminders();
        checkAndFireAlarms();
        checkAndFireSelfNotes();
        renderTasks();
    });

    // -------- Wake Lock: تمنع قفل شاشة الجهاز تلقائيًا طول ما التطبيق مفتوح قدامك --------
    // مش حل لمشكلة "المؤقت/المنبه بيقف في الخلفية" بشكل كامل — لو قفلت التطبيق أو فتحت تطبيق
    // تاني هتفضل نفس المشكلة قايمة (قيد أساسي في مواقع الويب، محتاج تطبيق أندرويد حقيقي أو
    // إشعارات Push من سيرفر عشان يتحل نهائي). لكنها بتقلل الحالة الأكتر شيوعًا: إن الشاشة
    // تقفل لوحدها من إعدادات توفير الطاقة وانت فعلاً ماسك التطبيق فاتح، وهي اللي بتوقف مؤقت
    // البومودورو ومنبهات اليوم في نص الطريق من غير ما تلمس حاجة.
    let appWakeLockSentinel = null;
    async function requestAppWakeLock() {
        if (!('wakeLock' in navigator) || document.hidden) return;
        try {
            appWakeLockSentinel = await navigator.wakeLock.request('screen');
            appWakeLockSentinel.addEventListener('release', () => { appWakeLockSentinel = null; });
        } catch (e) {
            appWakeLockSentinel = null; // مرفوض (مثلاً البطارية ضعيفة) — مفيش حل، بس مش خطأ يوقف التطبيق
        }
    }
    function releaseAppWakeLock() {
        if (appWakeLockSentinel) { try { appWakeLockSentinel.release(); } catch (e) {} appWakeLockSentinel = null; }
    }
    requestAppWakeLock();

    function escapeHtml(unsafe) {
        return unsafe.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
    }

    // عرض حي لليوم والتاريخ والساعة الحاليين في فورم إضافة المهمة (بس للعرض، مش حقل بيانات)
    function updateNowClockDisplay() {
        const el = document.getElementById('nowClockDisplay');
        if (!el) return;
        const days = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
        const months = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
        const now = new Date();
        let hours = now.getHours();
        const minutes = String(now.getMinutes()).padStart(2, '0');
        const ampm = hours >= 12 ? 'م' : 'ص';
        hours = hours % 12;
        if (hours === 0) hours = 12;
        el.textContent = `${days[now.getDay()]}، ${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()} — ${hours}:${minutes} ${ampm}`;
    }

    