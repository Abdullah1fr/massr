/* pages/alarms/audio-unlock/audio-unlock.js — فك قفل تشغيل الصوت التلقائي (autoplay unlock) المتصفحات (خصوصًا على الموبايل) بترفض تشغيل عنصر <audio> جديد تل */
// -------- فك قفل تشغيل الصوت التلقائي (autoplay unlock) --------
    // المتصفحات (خصوصًا على الموبايل) بترفض تشغيل عنصر <audio> جديد تلقائيًا لو مافيش تفاعل
    // مباشر من المستخدم لحظة النداء — وده اللي كان بيسبب "تعذر تشغيل صوتك المخصص" لأن المنبه
    // بيحاول يشغّل الصوت لوحده من غير ما تكون لسه ضاغط على حاجة. الحل: بنجهّز (نـ"فك قفل")
    // عنصر <audio> واحد بمجرد أول لمسة/ضغطة للمستخدم في التطبيق، وبنعيد استخدام نفس العنصر ده
    // (مش عنصر جديد كل مرة) وقت رنين المنبه — ده بيزوّد فرصة النجاح جدًا في أغلب المتصفحات.
    let alarmAudioUnlocked = false;
    const sharedAlarmAudioEl = new Audio();
    sharedAlarmAudioEl.loop = true;
    function unlockAlarmAudioOnce() {
        if (alarmAudioUnlocked) return;
        alarmAudioUnlocked = true;
        try {
            // تشغيل صامت جدًا وإيقاف فوري بمجرد ما يبدأ — كافي عشان المتصفح "يسجّل" إن
            // عنصر الصوت ده اتشغل بتفاعل حقيقي من المستخدم، فيسمحله يشتغل تلقائيًا بعد كده
            const prevSrc = sharedAlarmAudioEl.src;
            const prevVol = sharedAlarmAudioEl.volume;
            sharedAlarmAudioEl.volume = 0;
            sharedAlarmAudioEl.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
            const p = sharedAlarmAudioEl.play();
            if (p && p.catch) p.catch(() => {});
            sharedAlarmAudioEl.pause();
            sharedAlarmAudioEl.currentTime = 0;
            sharedAlarmAudioEl.src = prevSrc || '';
            sharedAlarmAudioEl.volume = prevVol;
        } catch (e) {}
        // نفس الفكرة بالظبط لـ Web Audio API (النغمات الجاهزة) عشان تفضل شغالة حتى لو
        // الـ AudioContext وقف نفسه (suspended) قبل أي تفاعل
        try {
            const AudioCtor = window.AudioContext || window.webkitAudioContext;
            const unlockCtx = new AudioCtor();
            if (unlockCtx.state === 'suspended') unlockCtx.resume().catch(() => {});
            setTimeout(() => { try { unlockCtx.close(); } catch (e2) {} }, 500);
        } catch (e) {}
    }
    ['pointerdown', 'touchstart', 'keydown'].forEach(evt => {
        document.addEventListener(evt, unlockAlarmAudioOnce, { once: true, passive: true });
        document.addEventListener(evt, () => requestAppWakeLock(), { once: true, passive: true });
    });

    // بيحاول يشغل الصوت المخصص أكتر من مرة (بفاصل بسيط) قبل ما يستسلم — بعض المتصفحات/الأجهزة
    // بتاخد لحظة زيادة عشان "تفك قفل" تشغيل الصوت التلقائي، فمحاولة واحدة بس ممكن تفشل ظلمًا.
    // بنستخدم نفس عنصر <audio> اللي اتفك قفله بدل ما نعمل new Audio() جديد كل مرة، لأن بعض
    // المتصفحات بتفتكر "الإذن بالتشغيل التلقائي" مربوط بالعنصر نفسه مش بالصفحة كلها.
    function tryPlayAlarmCustomAudio(customSoundDataUrl, attemptsLeft) {
        if (!ringingAlarm) return; // المستخدم وقف المنبه قبل ما نخلص المحاولات
        try {
            alarmRingCustomAudio = sharedAlarmAudioEl;
            alarmRingCustomAudio.loop = true;
            alarmRingCustomAudio.src = customSoundDataUrl;
            alarmRingCustomAudio.currentTime = 0;
            alarmRingCustomAudio.volume = 1;
            alarmRingCustomAudio.play().catch(() => {
                if (attemptsLeft > 0) {
                    setTimeout(() => tryPlayAlarmCustomAudio(customSoundDataUrl, attemptsLeft - 1), 400);
                } else if (ringingAlarm) {
                    // استنفدنا المحاولات فعلاً — نرجع لنغمة كلاسيكية بدل الصمت التام، ونوضح للمستخدم
                    // إن صوته المخصص هو اللي فشل (مش إننا تجاهلناه)
                    showToast('تعذر تشغيل صوتك المخصص، هيرن بالنغمة الافتراضية بدل منه ⚠️');
                    startAlarmSoundLoop('classic', null);
                }
            });
        } catch (e) {
            if (attemptsLeft > 0) setTimeout(() => tryPlayAlarmCustomAudio(customSoundDataUrl, attemptsLeft - 1), 400);
        }
    }

    function startAlarmSoundLoop(soundId, customSoundDataUrl) {
        stopAlarmSoundLoop();
        stopAllSoundPreviews(); // نوقف أي معاينة نغمة كانت شغالة قبل كده عشان ما تتكدّسش فوق رنين المنبه الحقيقي
        if (soundId === 'custom' && customSoundDataUrl) {
            tryPlayAlarmCustomAudio(customSoundDataUrl, 3);
            return;
        }
        try {
            alarmRingCtx = new (window.AudioContext || window.webkitAudioContext)();
            const cycle = () => {
                if (!alarmRingCtx) return;
                const durMs = playAlarmToneOnce(soundId, alarmRingCtx);
                alarmRingLoopId = setTimeout(cycle, Math.max(500, durMs + 350));
            };
            cycle();
        } catch (e) {}
    }

    function stopAlarmSoundLoop() {
        if (alarmRingLoopId) { clearTimeout(alarmRingLoopId); alarmRingLoopId = null; }
        if (alarmRingCtx) { try { alarmRingCtx.close(); } catch (e) {} alarmRingCtx = null; }
        if (alarmRingCustomAudio) { try { alarmRingCustomAudio.pause(); } catch (e) {} alarmRingCustomAudio = null; }
    }

    function previewAlarmSound(soundId) {
        playPreviewTone(soundId);
    }

    