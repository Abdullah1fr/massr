/* core/daily/daily-reset.js — 1.5 فحص وتصفير عداد "اليوم" عند بداية يوم جديد بيطبّق قاعدة التكرار على المهام لما يوم جديد يبدأ: - "بدون تكرا */
// =============================
    // 1.5 فحص وتصفير عداد "اليوم" عند بداية يوم جديد
    // =============================

    // بيطبّق قاعدة التكرار على المهام لما يوم جديد يبدأ:
    // - "بدون تكرار": بتتمسح خالص (كانت مخصوصة لليوم اللي فات بس)
    // - "يومي": ترجع غير مكتملة كل يوم (تفضل موجودة دايمًا)
    // - "أسبوعي": ترجع غير مكتملة بس لما ييجي نفس يوم الأسبوع اللي اتعملت فيه تاني (تفضل مخفية باقي الأيام)
    function applyRecurrenceRules() {
        const todayWeekday = new Date().getDay();
        const todayMidnight = new Date();
        todayMidnight.setHours(0, 0, 0, 0);

        tasks = tasks.filter(t => t.repeat !== 'none');

        tasks.forEach(t => {
            if (t.repeat === 'daily' && t.completed) {
                t.completed = false;
                t.completedDate = null;
            } else if (t.repeat === 'weekly' && t.completed) {
                const rDay = (t.repeatDay !== null && t.repeatDay !== undefined) ? t.repeatDay : new Date(t.createdDate).getDay();
                if (rDay === todayWeekday) {
                    t.completed = false;
                    t.completedDate = null;
                }
            } else if (t.repeat === 'custom' && t.completed && isCustomRepeatDueToday(t, todayMidnight)) {
                t.repeatDone = (t.repeatDone || 0) + 1;
                if (t.repeatCount && t.repeatDone >= t.repeatCount) {
                    // خلصت عدد مرات التكرار المطلوبة: تفضل المهمة مكتملة وتوقف تكرارها نهائيًا
                    t.repeat = 'none';
                } else {
                    t.completed = false;
                    t.completedDate = null;
                }
            }
        });

        localStorage.setItem('app_tasks', JSON.stringify(tasks));
    }

    // بيحسب هل مهمة "التكرار المخصص" مفروض تظهر النهارده ولا لأ، بناءً على تاريخ الإنشاء وعدد الأيام بين كل تكرار
    function isCustomRepeatDueToday(task, todayMidnight) {
        const interval = Math.max(1, parseInt(task.repeatInterval) || 1);
        const anchor = new Date(task.repeatAnchorDate || task.createdDate);
        anchor.setHours(0, 0, 0, 0);
        const diffDays = Math.round((todayMidnight - anchor) / 86400000);
        return diffDays >= 0 && diffDays % interval === 0;
    }

    function checkNewDayReset() {
        const todayKey = getDateKey();
        const lastActive = localStorage.getItem('app_last_active_date');

        if (lastActive === todayKey) return; // لسه نفس اليوم، مفيش داعي لأي تصفير

        // لو فيه يوم سابق مسجل، نحدّث سلسلة الالتزام (streak) ونطبّق قاعدة التكرار على المهام قبل ما نصفّر بيانات اليوم
        if (lastActive) {
            const diffDays = Math.round((new Date(todayKey) - new Date(lastActive)) / 86400000);
            if (diffDays === 1 && todayFocusSeconds > 0) {
                currentStreak = currentStreak + 1; // يوم متتالي فيه تركيز فعلي
            } else if (diffDays !== 0) {
                currentStreak = 0; // فيه يوم أو أكتر اتفوّت من غير تركيز
            }

            applyRecurrenceRules();
        }

        // خطط الأيام اللي وصل معادها (من التقويم الأسبوعي) بتتحول لمهام حقيقية دلوقتي
        releaseDuePlannedDays();

        // تصفير عداد "اليوم" (الجلسات + دقائق/ثواني التركيز) لأنه يوم جديد دلوقتي
        sessionCount = 0;
        todayFocusMinutes = 0;
        todayFocusSeconds = 0;

        localStorage.setItem('app_today_sessions', sessionCount);
        localStorage.setItem('app_today_focus', todayFocusMinutes);
        localStorage.setItem('app_today_focus_seconds', todayFocusSeconds);
        localStorage.setItem('app_streak', currentStreak);
        localStorage.setItem('app_last_active_date', todayKey);
    }


    // قفل التطبيق بكلمة مرور: نتحقق فورًا (قبل انتظار حدث onload) عشان تظهر شاشة القفل بسرعة قبل أي فلاش للمحتوى
    checkAppLock();

    