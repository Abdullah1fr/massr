/* pages/timer/end-sound/end-sound.js — 🎵 صوت انتهاء المؤقت (بند 6) — إعداد قابل للاختيار يتحفظ في localStorage تحت مفتاح 'app_timer_alarm_sound' كـ  */
// =============================
    // 🎵 صوت انتهاء المؤقت (بند 6) — إعداد قابل للاختيار يتحفظ في localStorage تحت مفتاح
    // 'app_timer_alarm_sound' كـ { sound, customSoundDataUrl }. الجزء ده (أ) شغال بالكامل
    // بكود الويب ولما التطبيق فاتح قدام المستخدم.
    // ⚠️ جزء (ب): الإشعار الحقيقي اللي بيوصل حتى لو التطبيق في الخلفية/مقفول (نفس اللي بيحصل
    // مع FocusTimerReceiver) شغال بكود Kotlin/Java أصلي بره ملف الـ HTML ده، ومينفعش نغيّر صوته
    // من هنا. أقصى حاجة عملناها: خزّنا اختيار المستخدم في نفس مفتاح localStorage ده عشان لو حد
    // عنده access للكود الأصلي بعدين يقرا نفس المفتاح ويستخدمه — ده محتاج مبرمج أندرويد يضيف
    // الجزء الأصلي، مش تعديل تاني في ملف الـ HTML.
    // =============================
    let timerAlarmSoundChoice = 'default';
    let timerAlarmCustomSoundDataUrl = null;

    function loadTimerAlarmSoundSetting() {
        try {
            const raw = JSON.parse(localStorage.getItem('app_timer_alarm_sound'));
            if (raw) {
                timerAlarmSoundChoice = raw.sound || 'default';
                timerAlarmCustomSoundDataUrl = raw.customSoundDataUrl || null;
            }
        } catch (e) {}
    }

    function saveTimerAlarmSoundSetting() {
        localStorage.setItem('app_timer_alarm_sound', JSON.stringify({
            sound: timerAlarmSoundChoice,
            customSoundDataUrl: timerAlarmCustomSoundDataUrl
        }));
    }

    function renderTimerAlarmSoundChips() {
        const box = document.getElementById('timerAlarmSoundChipsRow');
        if (!box) return;
        const builtIn = [{ id: 'default', label: '🎉 الافتراضي' }, ...ALARM_SOUNDS].map(s => `
            <div class="alarm-sound-chip ${s.id === timerAlarmSoundChoice ? 'active' : ''}" onclick="chooseTimerAlarmSound('${s.id}')">${s.label}</div>
        `).join('');
        const customLabel = timerAlarmCustomSoundDataUrl ? '📁 من الجهاز ✓' : '📁 من الجهاز';
        const customChip = `<div class="alarm-sound-chip ${timerAlarmSoundChoice === 'custom' ? 'active' : ''}" onclick="chooseTimerCustomSoundChip()">${customLabel}</div>`;
        box.innerHTML = builtIn + customChip;
    }

    function chooseTimerAlarmSound(soundId) {
        timerAlarmSoundChoice = soundId;
        saveTimerAlarmSoundSetting();
        renderTimerAlarmSoundChips();
        stopAllSoundPreviews();
        if (soundId === 'default') playJoyfulSound(); else previewAlarmSound(soundId);
    }

    // لو الملف المخزّن مش مختار حاليًا: اختاره وسمّعه. لو هو أصلاً المختار: دوسة تانية عليه
    // معناها "عايز أغيّره" فبتفتح منتقي الملفات لاختيار ملف بديل. لو مفيش ملف أصلًا: افتح المنتقي
    function chooseTimerCustomSoundChip() {
        if (timerAlarmSoundChoice === 'custom' && timerAlarmCustomSoundDataUrl) {
            document.getElementById('timerCustomSoundFileInput').click();
            return;
        }
        if (timerAlarmCustomSoundDataUrl) {
            timerAlarmSoundChoice = 'custom';
            saveTimerAlarmSoundSetting();
            renderTimerAlarmSoundChips();
            playPreviewCustomAudio(timerAlarmCustomSoundDataUrl);
        } else {
            document.getElementById('timerCustomSoundFileInput').click();
        }
    }

    function handleTimerCustomSoundFile(event) {
        const file = event.target.files && event.target.files[0];
        if (!file) return;
        const MAX_BYTES = 1.5 * 1024 * 1024;
        if (file.size > MAX_BYTES) {
            showToast('الملف كبير أوي (الحد الأقصى 1.5MB) — اختار ملف أصغر 🔊');
            event.target.value = '';
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            timerAlarmCustomSoundDataUrl = reader.result;
            timerAlarmSoundChoice = 'custom';
            saveTimerAlarmSoundSetting();
            renderTimerAlarmSoundChips();
            playPreviewCustomAudio(timerAlarmCustomSoundDataUrl);
            showToast('✅ اتحفظ صوت انتهاء المؤقت');
        };
        reader.onerror = () => showToast('حصلت مشكلة في قراءة الملف 😕');
        reader.readAsDataURL(file);
        event.target.value = '';
    }

    // بتستخدم بدل النداء المباشر لـ playJoyfulSound() تحديدًا عند انتهاء مؤقت التركيز —
    // صوت إنجاز المهام (toggleTask) فضل زي ما هو بالظبط من غير تغيير
    let timerEndSoundAudio = null;

    function playTimerEndSound() {
        stopAllSoundPreviews(); // نوقف أي معاينة كانت شغالة قبل ما نشغل صوت النهاية الحقيقي
        if (timerAlarmSoundChoice === 'custom' && timerAlarmCustomSoundDataUrl) {
            try {
                const audio = new Audio(timerAlarmCustomSoundDataUrl);
                timerEndSoundAudio = audio;
                audio.onended = () => { if (timerEndSoundAudio === audio) timerEndSoundAudio = null; };
                audio.play().catch(() => {
                    // لو تعذر تشغيل الملف المخصص (مثلاً حظر تشغيل تلقائي)، نرجع لصوت افتراضي
                    // عشان المستخدم يحس إن المؤقت خلص بدل ما يفضل بدون أي صوت خالص
                    if (timerEndSoundAudio === audio) timerEndSoundAudio = null;
                    playJoyfulSound();
                });
            } catch (e) { playJoyfulSound(); }
            return;
        }
        if (timerAlarmSoundChoice && timerAlarmSoundChoice !== 'default') {
            previewAlarmSound(timerAlarmSoundChoice);
            return;
        }
        playJoyfulSound();
    }

    // بتوقف صوت "انتهاء المؤقت" لو لسه شغال (نغمة جاهزة أو ملف مخصص) — لازم تتنادى أول ما
    // المستخدم يقفل نافذة "انتهت الجلسة" بأي طريقة (إغلاق وتسجيل / تمديد الجلسة)
    function stopTimerEndSound() {
        if (timerEndSoundAudio) {
            try { timerEndSoundAudio.pause(); timerEndSoundAudio.currentTime = 0; } catch (e) {}
            timerEndSoundAudio.onended = null;
            timerEndSoundAudio = null;
        }
        stopAllSoundPreviews();
    }

    function handleTimerEnd() {
        if (timerInterval) clearInterval(timerInterval);
        timerInterval = null;
        isTimerRunning = false;
        isTimerPaused = false;
        pauseCustomBgAudio();
        const btn = document.getElementById('startBtn');
        if (btn) { btn.innerText = '▶️ بدء الجلسة'; btn.style.background = 'var(--accent)'; }
        playTimerEndSound();
        showNotification();

        // المؤقت خلص فعليًا والتطبيق مفتوح قدامنا دلوقتي، فمش محتاجين المنبه الأصلي المجدول
        // في الخلفية تاني (لو كان فيه أصلاً)
        if (window.AndroidNative && typeof AndroidNative.cancelFocusTimerAlarm === 'function') {
            try { AndroidNative.cancelFocusTimerAlarm(); } catch (e) {}
        }
        cancelFocusTimerForegroundNotification();

        const h = parseInt(document.getElementById('inputH').value) || 0;
        const m = parseInt(document.getElementById('inputM').value) || 0;
        const s = parseInt(document.getElementById('inputS').value) || 0;
        const totalStartSec = (h * 3600) + (m * 60) + s;
        
        logSession(totalStartSec);
        checkAndAwardBadges();

        // لو فيه مهمة مربوطة بالمؤقت، بنحددها "منجزة" تلقائي أول ما الوقت يخلص (والحماية
        // !linkedTask.completed بتمنع تكرار العد/السجل لو المستخدم مدد الجلسة بعد ما خلصت أصلاً)
        let completedTaskTitle = null;
        if (activeTaskId) {
            const linkedTask = tasks.find(t => t.id === activeTaskId);
            if (linkedTask && !linkedTask.completed) {
                nativeSetTaskCompletion(activeTaskId, true);
                renderTasks();
                completedTaskTitle = linkedTask.title;
            }
        }

        const msgEl = document.getElementById('timerModalMsg');
        if (msgEl) msgEl.innerText = getSessionMotivationMessage();

        const taskConfirmEl = document.getElementById('timerModalTaskConfirm');
        if (taskConfirmEl) {
            if (completedTaskTitle) {
                taskConfirmEl.style.display = 'block';
                taskConfirmEl.innerHTML = `
                    <div style="margin-top:10px; padding:10px; border-radius:10px; background:var(--input-bg); font-size:0.82rem; text-align:right;">
                        ✅ اتحددت مهمة "<b>${escapeHtml(completedTaskTitle)}</b>" كمنجزة تلقائي.
                        <button class="btn btn-secondary" style="margin-top:8px; width:100%; padding:8px;" onclick="undoAutoCompleteFromModal(${activeTaskId})">لأ، لسه ما عملتهاش</button>
                    </div>`;
            } else {
                taskConfirmEl.style.display = 'none';
                taskConfirmEl.innerHTML = '';
            }
        }

        const modal = document.getElementById('timerModal');
        if (modal) modal.style.display = 'flex';
        
        updateStatsUI();
        saveTimerState();
        try { if (typeof window.spProgressCheck === 'function') window.spProgressCheck('focus'); } catch (e) {}
    }

    // بيتنادى لما المستخدم يدوس "لأ، لسه ما عملتهاش" في نافذة انتهاء المؤقت — بيرجع المهمة
    // اللي اتحددت تلقائي لحالة "غير منجزة" تاني
    function undoAutoCompleteFromModal(id) {
        nativeSetTaskCompletion(id, false);
        renderTasks();
        updateStatsUI();
        const taskConfirmEl = document.getElementById('timerModalTaskConfirm');
        if (taskConfirmEl) { taskConfirmEl.style.display = 'none'; taskConfirmEl.innerHTML = ''; }
        showToast('تراجعنا عن تحديد المهمة، لسه فاضلة ⏳');
    }

    // رسالة تحفيزية تتغيّر حسب مستوى الأداء بدل التوست الثابت
    function getSessionMotivationMessage() {
        const goal = dailyGoalMinutes > 0 ? dailyGoalMinutes : 60;
        const percent = Math.min(100, Math.round((todayFocusMinutes / goal) * 100));
        let pool;
        if (percent >= 100) {
            pool = ['🏆 إنجاز خرافي! خلصت هدفك اليومي بالكامل، افتخر بنفسك.', '🎉 وصلت لهدفك 100%! يوم مثالي فعلاً.'];
        } else if (percent >= 80) {
            pool = ['🔥 قربت جدًا من هدفك، شوية كمان وتوصله!', '💪 أداء قوي جدًا النهارده، واصل كده.'];
        } else if (percent >= 50) {
            pool = ['⚡ في نص الطريق لهدفك، استمر بنفس الزخم.', '🚀 تقدم كويس، خطوة بخطوة بتوصل.'];
        } else {
            pool = ['🌱 كل جلسة بتقربك من هدفك، كمّل بهدوء.', '✨ بداية حلوة، خد نفسك وكمل جلسة تانية.'];
        }
        if (sessionCount >= 4) pool = pool.concat([`🔥 دي جلستك رقم ${sessionCount} النهارده! تركيز مش طبيعي.`]);
        if (currentStreak >= 7) pool = pool.concat([`🔥 لسه محافظ على ${currentStreak} يوم متتالي، استمرارية رائعة!`]);
        return pool[Math.floor(Math.random() * pool.length)];
    }

    // بيتنادى من زرار "تمديد بالمدة دي" في نافذة انتهاء المؤقت — بياخد القيم من مربعات
    // ساعات/دقائق/ثواني اللي المستخدم كتبها بنفسه (بدل مدة ثابتة 5 دقائق)
    function finishSessionCustomExtend() {
        stopTimerEndSound();
        const h = parseInt(document.getElementById('extendH').value) || 0;
        const m = parseInt(document.getElementById('extendM').value) || 0;
        const s = parseInt(document.getElementById('extendS').value) || 0;
        if (h <= 0 && m <= 0 && s <= 0) {
            showToast('حدد مدة أكبر من صفر الأول ⏱️');
            return;
        }
        document.getElementById('timerModal').style.display = 'none';
        document.getElementById('inputH').value = h;
        document.getElementById('inputM').value = m;
        document.getElementById('inputS').value = s;
        syncTimerInputs();
        toggleTimer();
    }

    function finishSession(extraMins) {
        stopTimerEndSound();
        document.getElementById('timerModal').style.display = 'none';
        if (extraMins > 0) {
            document.getElementById('inputH').value = 0;
            document.getElementById('inputM').value = extraMins;
            document.getElementById('inputS').value = 0;
            syncTimerInputs();
            toggleTimer();
        } else {
            resetTimer();
        }
    }

    function updateTimerDisplay() {
        const h = Math.floor(totalSecondsRemaining / 3600);
        const m = Math.floor((totalSecondsRemaining % 3600) / 60);
        const s = totalSecondsRemaining % 60;
        const display = document.getElementById('timerDisplay');
        if (display) display.innerText = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
        document.title = isTimerRunning ? `⏱️ ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : 'سأنجزها';
    }

    function updateTimerProgress() {
        const progress = document.getElementById('timerProgressFill');
        if (!progress) return;
        if (initialTotalSeconds <= 0) { progress.style.width = '0%'; return; }
        const percentage = Math.max(0, Math.min(100, ((initialTotalSeconds - totalSecondsRemaining) / initialTotalSeconds) * 100));
        progress.style.width = `${percentage}%`;
    }

    // وضع التركيز: شاشة مبسطة (المهمة الحالية + المؤقت فقط) وباقي التطبيق مختفي مؤقتًا
    let focusModeActive = false;
    function toggleFocusMode() {
        focusModeActive = !focusModeActive;
        document.body.classList.toggle('focus-mode-active', focusModeActive);
        const btn = document.getElementById('focusModeBtn');
        if (btn) btn.innerText = focusModeActive ? '🎯 وضع التركيز مفعّل' : '🎯 تفعيل وضع التركيز';
        if (focusModeActive) {
            switchTab('timer');
            showToast('وضع التركيز مفعّل، ركّز على مهمتك 🎯');
        } else {
            showToast('تم الخروج من وضع التركيز');
        }
    }

    function saveTimerState() {
        const state = {
            remains: totalSecondsRemaining,
            initial: initialTotalSeconds,
            running: isTimerRunning,
            paused: isTimerPaused,
            activeTask: activeTaskId,
            inputH: document.getElementById('inputH').value,
            inputM: document.getElementById('inputM').value,
            inputS: document.getElementById('inputS').value
        };
        localStorage.setItem('app_timer_state', JSON.stringify(state));
    } // <--- أضف هذا القوس هنا

function restoreTimerState() {
        const saved = JSON.parse(localStorage.getItem('app_timer_state'));
        if (saved) {
            if(saved.inputH !== undefined) document.getElementById('inputH').value = saved.inputH;
            if(saved.inputM !== undefined) document.getElementById('inputM').value = saved.inputM;
            if(saved.inputS !== undefined) document.getElementById('inputS').value = saved.inputS;
            
            totalSecondsRemaining = saved.remains;
            initialTotalSeconds = saved.initial || saved.remains;
            activeTaskId = saved.activeTask;
            
            if (saved.running || saved.paused) {
                isTimerRunning = false;
                isTimerPaused = true;
                const btn = document.getElementById('startBtn');
                if (btn) { btn.innerText = '▶️ استكمال الجلسة'; btn.style.background = 'var(--accent)'; }
            }
            updateTimerDisplay();
            updateTimerProgress();
            
            if (activeTaskId) {
                const task = tasks.find(item => item.id === activeTaskId);
                if (task) {
                    document.getElementById('activeTaskTitle').innerText = task.title;
                    document.getElementById('activeTaskBanner').style.display = 'block';
                }
            }
        }
        // بعد ما نرجّع آخر حالة محفوظة محليًا، نتأكد من الحالة الحقيقية عند النظام نفسه —
        // لو المستخدم دوس إيقاف مؤقت/استكمال/إلغاء من إشعار مؤقت التركيز الحي والتطبيق كان
        // مقفول تمامًا، الحالة المحفوظة محليًا هنا هتبقى قديمة/غلط، فلازم نصححها
        syncFocusTimerFromNative();
    }

    