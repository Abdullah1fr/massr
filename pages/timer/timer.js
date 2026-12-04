/* pages/timer/timer.js — 5. نظام إدارة المؤقت */
// =============================
    // 5. نظام إدارة المؤقت 
    // =============================
    function syncTimerInputs() {
        if (isTimerRunning) return; 
        const h = parseInt(document.getElementById('inputH').value) || 0;
        const m = parseInt(document.getElementById('inputM').value) || 0;
        const s = parseInt(document.getElementById('inputS').value) || 0;
        totalSecondsRemaining = (h * 3600) + (m * 60) + s;
        initialTotalSeconds = totalSecondsRemaining; 
        sessionTickAccumSec = 0;
        sessionLiveLoggedSec = 0;
        updateTimerDisplay();
        updateTimerProgress();
        saveTimerState();
    }

    function setPomoMode(mins, btnEl) {
        document.querySelectorAll('.pomo-btn').forEach(btn => btn.classList.remove('active'));
        if (btnEl) btnEl.classList.add('active');
        if (isTimerRunning || isTimerPaused) resetTimer();
        document.getElementById('inputH').value = 0;
        document.getElementById('inputM').value = mins;
        document.getElementById('inputS').value = 0;
        syncTimerInputs();
    }

    function attachToTimer(id) {
        const task = tasks.find(item => item.id === id);
        if (!task) return;
        activeTaskId = id;
        const titleEl = document.getElementById('activeTaskTitle');
        const bannerEl = document.getElementById('activeTaskBanner');
        if (titleEl) titleEl.innerText = task.title;
        if (bannerEl) bannerEl.style.display = 'block';

        if (!isTimerRunning) {
            const m = task.durationMinutes || 25;
            document.getElementById('inputH').value = Math.floor(m / 60);
            document.getElementById('inputM').value = m % 60;
            document.getElementById('inputS').value = 0;
            syncTimerInputs();
        } else {
            // المؤقت شغال فعلاً ومهمة جديدة اتربطت بيه دلوقتي — نجدول المنبه الأصلي بميعاد
            // انتهاء الوقت المتبقي فعليًا، عشان لو التطبيق اتقفل يفضل شغال في الخلفية
            scheduleFocusTimerAlarm();
        }
        switchTab('timer');
        saveTimerState();
    }

    function detachActiveTask() {
        activeTaskId = null;
        document.getElementById('activeTaskBanner').style.display = 'none';
        document.getElementById('activeTaskTitle').innerText = '-';
        // فكّينا ربط المهمة، فمفيش داعي بقى نحدد أي حاجة تلقائي لما المؤقت يخلص
        if (window.AndroidNative && typeof AndroidNative.cancelFocusTimerAlarm === 'function') {
            try { AndroidNative.cancelFocusTimerAlarm(); } catch (e) {}
        }
        saveTimerState();
    }

    // بيجدول منبه Android حقيقي (AlarmManager) يشتغل بالظبط لما مؤقت التركيز يخلص، حتى لو
    // التطبيق اتقفل قبل كده — وده اللي بيخلي تحديد المهمة كمنجزة + إشعار التأكيد يشتغلوا
    // في الخلفية بالظبط زي ما بيحصل والتطبيق مفتوح
    function scheduleFocusTimerAlarm() {
        if (!(window.AndroidNative && typeof AndroidNative.scheduleFocusTimerAlarm === 'function')) return;
        if (!activeTaskId) return;
        const task = tasks.find(t => t.id === activeTaskId);
        if (!task) return;
        ensureExactAlarmPermission('مؤقت التركيز');
        const endTimestamp = Date.now() + (totalSecondsRemaining * 1000);
        try {
            AndroidNative.scheduleFocusTimerAlarm(activeTaskId, task.title, endTimestamp);
        } catch (e) {}
    }

    // بتخلي إشعار مؤقت التركيز الحي (Chronometer + إيقاف مؤقت/استكمال/إلغاء) يبدأ أو
    // يستكمل — بتتنادى مع أي بداية/استكمال للجلسة حتى لو مفيش مهمة مربوطة (المؤقت العام
    // كمان بيستاهل إشعار حي زي بتاع الجهاز بالظبط)
    function startFocusTimerForegroundNotification() {
        if (!(window.AndroidNative && typeof AndroidNative.startFocusTimerForegroundNotification === 'function')) return;
        const label = activeTaskId ? (tasks.find(t => t.id === activeTaskId)?.title || 'جلسة تركيز') : 'جلسة تركيز';
        const endTimestamp = Date.now() + (totalSecondsRemaining * 1000);
        try { AndroidNative.startFocusTimerForegroundNotification(label, endTimestamp); } catch (e) {}
    }

    function pauseFocusTimerForegroundNotification() {
        if (!(window.AndroidNative && typeof AndroidNative.pauseFocusTimerForegroundNotification === 'function')) return;
        try { AndroidNative.pauseFocusTimerForegroundNotification(); } catch (e) {}
    }

    function cancelFocusTimerForegroundNotification() {
        if (!(window.AndroidNative && typeof AndroidNative.cancelFocusTimerForegroundNotification === 'function')) return;
        try { AndroidNative.cancelFocusTimerForegroundNotification(); } catch (e) {}
    }

    // بتتنادى لما التطبيق يتفتح/يرجع للواجهة، عشان لو المستخدم دوس إيقاف مؤقت/استكمال/
    // إلغاء من الإشعار نفسه والتطبيق كان مقفول، الواجهة هنا تتزامن مع الحالة الحقيقية
    function syncFocusTimerFromNative() {
        if (!(window.AndroidNative && typeof AndroidNative.getFocusTimerState === 'function')) return;
        let state;
        try { state = JSON.parse(AndroidNative.getFocusTimerState()); } catch (e) { return; }
        if (!state || !state.active) return;

        if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
        const btn = document.getElementById('startBtn');

        if (state.paused) {
            totalSecondsRemaining = Math.max(0, Math.round(state.remainingMillisWhenPaused / 1000));
            isTimerRunning = false;
            isTimerPaused = true;
            if (btn) { btn.innerText = '▶️ استكمال الجلسة'; btn.style.background = 'var(--accent)'; }
        } else {
            totalSecondsRemaining = Math.max(0, Math.round((state.endTimestampMillis - Date.now()) / 1000));
            isTimerRunning = true;
            isTimerPaused = false;
            if (btn) { btn.innerText = '⏸️ إيقاف الجلسة'; btn.style.background = 'var(--warning)'; }
            timerInterval = setInterval(() => {
                if (totalSecondsRemaining > 0) {
                    totalSecondsRemaining--;
                    tickFocusSecond();
                    updateTimerDisplay();
                    updateTimerProgress();
                    saveTimerState();
                } else {
                    handleTimerEnd();
                }
            }, 1000);
        }
        updateTimerDisplay();
        updateTimerProgress();
        saveTimerState();
    }

    function toggleTimer() {
        const btn = document.getElementById('startBtn');
        if (!isTimerRunning) {
            if (totalSecondsRemaining <= 0) { showToast('حدد مدة المؤقت أولًا ⏱️'); return; }
            isTimerRunning = true;
            isTimerPaused = false;
            if (btn) { btn.innerText = '⏸️ إيقاف الجلسة'; btn.style.background = 'var(--warning)'; }
            playCustomBgAudio();
            // لو فيه مهمة مربوطة، نجدول منبه أصلي في نفس ميعاد انتهاء المؤقت عشان يشتغل حتى
            // لو التطبيق اتقفل قبل ما الوقت يخلص
            scheduleFocusTimerAlarm();
            // إشعار حي بالعداد التنازلي + أزرار إيقاف مؤقت/إلغاء، بالظبط زي مؤقت الجهاز
            startFocusTimerForegroundNotification();
            if (timerInterval) clearInterval(timerInterval);
            timerInterval = setInterval(() => {
                if (totalSecondsRemaining > 0) {
                    totalSecondsRemaining--;
                    tickFocusSecond();
                    updateTimerDisplay();
                    updateTimerProgress();
                    saveTimerState();
                } else {
                    handleTimerEnd();
                }
            }, 1000);
            saveTimerState();
        } else {
            isTimerRunning = false;
            isTimerPaused = true;
            if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
            pauseCustomBgAudio();
            if (btn) { btn.innerText = '▶️ استكمال الجلسة'; btn.style.background = 'var(--accent)'; }
            // وقفنا الجلسة يدوي، فلازم نلغي المنبه الأصلي المجدول عشان مايطلقش في وقت غلط
            // لو التطبيق اتقفل بعد كده — هيتجدول تاني بميعاد صح لما المستخدم يكمل الجلسة
            if (window.AndroidNative && typeof AndroidNative.cancelFocusTimerAlarm === 'function') {
                try { AndroidNative.cancelFocusTimerAlarm(); } catch (e) {}
            }
            pauseFocusTimerForegroundNotification();
            saveTimerState();
        }
    }

    function resetTimer() {
        if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
        isTimerRunning = false;
        isTimerPaused = false;
        pauseCustomBgAudio();
        const btn = document.getElementById('startBtn');
        if (btn) { btn.innerText = '▶️ بدء الجلسة'; btn.style.background = 'var(--accent)'; }
        if (window.AndroidNative && typeof AndroidNative.cancelFocusTimerAlarm === 'function') {
            try { AndroidNative.cancelFocusTimerAlarm(); } catch (e) {}
        }
        cancelFocusTimerForegroundNotification();
        syncTimerInputs(); 
        showToast('تمت إعادة ضبط المؤقت 🔄');
    }

    