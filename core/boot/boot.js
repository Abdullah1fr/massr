/* core/boot/boot.js — 2. التهيئة عند التحميل */
// =============================
    // 2. التهيئة عند التحميل
    // =============================
 window.onload = () => {
        // لو الصفحة اتفتحت من مستقبل (Receiver) مؤقت التركيز في الخلفية — عشان يحدد مهمة
        // كـ"منجزة" تلقائي لما المؤقت يخلص، أو يتراجع عن كده لو المستخدم دوس "لأ ما عملتهاش"
        // في الإشعار — من غير ما نرسم أي واجهة، بالظبط زي ملخص الإشعارات تحت.
        const nativeAction = new URLSearchParams(location.search).get('nativeAction');
        if (nativeAction === 'completeFocusTask' || nativeAction === 'undoFocusTask') {
            try {
                const taskId = parseInt(new URLSearchParams(location.search).get('taskId'));
                const ok = nativeSetTaskCompletion(taskId, nativeAction === 'completeFocusTask');
                if (window.AndroidBridge && typeof AndroidBridge.onTaskActionDone === 'function') {
                    AndroidBridge.onTaskActionDone(ok);
                }
            } catch (e) {
                if (window.AndroidBridge && typeof AndroidBridge.onTaskActionError === 'function') {
                    AndroidBridge.onTaskActionError(String(e));
                }
            }
            return;
        }

        // لو منبه صفحة "التنبيهات" رن في الخلفية (AlarmReceiver) — بنحسب الميعاد الجاي حسب
        // نوع تكرار المنبه ده ونعيد جدولته أصليًا (AndroidNative.scheduleAlarm)، أو نلغيه لو
        // كان "مرة واحدة" (مفيش ميعاد جاي). نفس أسلوب completeFocusTask فوق: من غير ما نرسم
        // أي واجهة، وننادي AndroidBridge.onTaskActionDone(true) في الآخر عشان الـ Receiver يقفل.
        if (nativeAction === 'rescheduleAlarm') {
            try {
                const alarmId = parseInt(new URLSearchParams(location.search).get('alarmId'));
                const a = alarms.find(x => x.id === alarmId);
                if (a) {
                    const next = a.enabled ? computeNextAlarmTriggerMillis(a, new Date()) : null;
                    if (next && window.AndroidNative && typeof AndroidNative.scheduleAlarm === 'function') {
                        // هنا الصفحة بتتفتح مخفية في الخلفية (المنبه رن والتطبيق مقفول)، فمنعتمدش
                        // على حفظ صوت جديد دلوقتي — بنستخدم customSoundUri لو كان محفوظ بالفعل
                        // من قبل (وقت ما المستخدم كان فاتح التطبيق واختار الصوت)، وإلا الافتراضي.
                        AndroidNative.scheduleAlarm(a.id, a.label || 'منبه', next, a.customSoundUri || '');
                    } else if (window.AndroidNative && typeof AndroidNative.cancelAlarm === 'function') {
                        AndroidNative.cancelAlarm(alarmId);
                    }
                }
                if (window.AndroidBridge && typeof AndroidBridge.onTaskActionDone === 'function') {
                    AndroidBridge.onTaskActionDone(true);
                }
            } catch (e) {
                if (window.AndroidBridge && typeof AndroidBridge.onTaskActionError === 'function') {
                    AndroidBridge.onTaskActionError(String(e));
                }
            }
            return;
        }

        // بيتنفّذ لما المستخدم يدوس "إلغاء" في الإشعار التحذيري اللي بيظهر قبل ميعاد
        // المنبه بشوية (AlarmCancelTodayReceiver) — يعني إلغاء رنين اليوم بس، مش المنبه
        // كله. فبنحسب الميعاد الجاي بعد ميعاد اليوم ده (triggerTs) مش بعد اللحظة الحالية،
        // عشان اليوم يتخطّى فعلاً حتى لو المنبه متكرر يوميًا؛ ولو "مرة واحدة" (مفيش ميعاد
        // جاي) بيتلغي عاديً بالكامل زي ما كان هيحصل لو رن وانتظرنا.
        if (nativeAction === 'skipAlarmToday') {
            try {
                const alarmId = parseInt(new URLSearchParams(location.search).get('alarmId'));
                const triggerTs = parseInt(new URLSearchParams(location.search).get('triggerTs'));
                const a = alarms.find(x => x.id === alarmId);
                if (a) {
                    const afterDate = new Date(triggerTs || Date.now());
                    const next = a.enabled ? computeNextAlarmTriggerMillis(a, afterDate) : null;
                    if (next && window.AndroidNative && typeof AndroidNative.scheduleAlarm === 'function') {
                        AndroidNative.scheduleAlarm(a.id, a.label || 'منبه', next, a.customSoundUri || '');
                    } else if (window.AndroidNative && typeof AndroidNative.cancelAlarm === 'function') {
                        AndroidNative.cancelAlarm(alarmId);
                    }
                }
                if (window.AndroidBridge && typeof AndroidBridge.onTaskActionDone === 'function') {
                    AndroidBridge.onTaskActionDone(true);
                }
            } catch (e) {
                if (window.AndroidBridge && typeof AndroidBridge.onTaskActionError === 'function') {
                    AndroidBridge.onTaskActionError(String(e));
                }
            }
            return;
        }

        // نفس فكرة rescheduleAlarm فوق، لكن لملاحظات "ذكّرني بحاجة" — وهي دايمًا مرة واحدة
        // بس (مش متكررة)، فمفيش ميعاد جاي نجدوله؛ بس بننادي onTaskActionDone(true) عشان
        // الـ Receiver الأصلي يقفل الـ WebView المخفي بتاعه من غير ما يستنى لحد التايم آوت
        if (nativeAction === 'rescheduleSelfNote') {
            try {
                if (window.AndroidBridge && typeof AndroidBridge.onTaskActionDone === 'function') {
                    AndroidBridge.onTaskActionDone(true);
                }
            } catch (e) {
                if (window.AndroidBridge && typeof AndroidBridge.onTaskActionError === 'function') {
                    AndroidBridge.onTaskActionError(String(e));
                }
            }
            return;
        }

        // نفس فكرة rescheduleSelfNote فوق، لكن لتنبيهات المهام المؤجلة اللي رنّت في الخلفية
        // (TaskReminderReceiver) — مفيش ميعاد جاي نجدوله (تنبيه مرة واحدة بس لكل موعد
        // استحقاق)، بس لازم نعلّم reminderFired = true عشان ما يتكررش لو التطبيق اتفتح تاني.
        if (nativeAction === 'taskReminderFired') {
            try {
                const taskId = parseInt(new URLSearchParams(location.search).get('taskId'));
                const task = tasks.find(t => t.id === taskId);
                if (task && !task.reminderFired) {
                    task.reminderFired = true;
                    localStorage.setItem('app_tasks', JSON.stringify(tasks));
                }
                if (window.AndroidBridge && typeof AndroidBridge.onTaskActionDone === 'function') {
                    AndroidBridge.onTaskActionDone(true);
                }
            } catch (e) {
                if (window.AndroidBridge && typeof AndroidBridge.onTaskActionError === 'function') {
                    AndroidBridge.onTaskActionError(String(e));
                }
            }
            return;
        }

        // لو الصفحة اتفتحت من كود الإشعارات في الخلفية (worker=true)، إحنا محتاجين بس بيانات
        // المهام عشان نبني الإشعار، مش محتاجين نرسم الواجهة كاملة. رسم الواجهة كامل (المهام،
        // الشارات، تسجيل دخول جوجل...) ممكن يرمي استثناء لو فيه بيانات معينة، وأي استثناء بيوقف
        // باقي window.onload، فيمنع إرسال الملخص لـ Android نهائيًا ويبقى مفيش إشعار خالص.
        // عشان كده بنبعت الملخص فورًا وبمعزل عن أي حاجة تانية ممكن تفشل.
        const isHeadlessWorker = window.AndroidBridge && typeof AndroidBridge.onSummaryReady === 'function';
        if (isHeadlessWorker) {
            sendNotificationSummaryToNative();
            return;
        }

        checkNewDayReset();
        renderCategoriesUI();
        updateRepeatPickerButtonLabel();
        updatePriorityPickerButtonLabel();
        renderTasks();
        restoreTimerState();
        updateStatsUI();
        updateNowClockDisplay();
        initNotes();
        initPwaSupport();
        restoreThemeModeAttribute();
        applySavedThemeColor();
        updateThemeBtnLabel();
        initNotifSettings();
        checkAndAwardBadges();
        scheduleAllReminders();
        loadTimerAlarmSoundSetting();
        initGoogleBackup();
        quranEnablePlayerBarDragResize();
        quranInitVolumeBoost();
        const goalInput = document.getElementById('dailyGoalInput');
        if (goalInput) goalInput.value = dailyGoalMinutes;

        // لو التطبيق اتفتح من اختصار (ضغط مطوّل على الأيقونة)، كود الأندرويد بيحط اسم
        // التاب المطلوب كـ hash في آخر الرابط (index.html#tasks مثلاً) — بنقرأه هنا ونفتح
        // التاب المناسب تلقائيًا بنفس نظام switchTab() العادي
        openTabFromShortcutHash();

        // بنبعت لكود الأندرويد اختيار المستخدم الحالي لاختصارات الشاشة الرئيسية (أو
        // الافتراضي لو أول مرة) عشان يبنيها فعليًا — كل مرة يفتح التطبيق، مش مرة واحدة بس
        syncHomeShortcutsToNative();

        // مرة واحدة بس (بعدها بنسجل إن المستخدم اتسأل عشان منزعجوش كل مرة يفتح التطبيق)،
        // بنتأكد إن التطبيق مستثنى من توفير البطارية — لو مش مستثنى، المنبّهات والتذكيرات
        // ممكن ما تشتغلش أبدًا لما التطبيق يتقفل خالص من الـ Recent Apps (خصوصًا شاومي/هواوي/أوبو/فيفو)
        maybePromptBatteryOptimizationExemption();
    };

    