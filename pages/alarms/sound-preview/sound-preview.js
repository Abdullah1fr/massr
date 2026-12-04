/* pages/alarms/sound-preview/sound-preview.js — 🔊 معاينة الأصوات (نغمات جاهزة + ملف من الجهاز) — إدارة موحّدة عشان: 1) أي معاينة جديدة توقف اللي قبلها فورًا  */
// =============================
    // 🔊 معاينة الأصوات (نغمات جاهزة + ملف من الجهاز) — إدارة موحّدة عشان:
    // 1) أي معاينة جديدة توقف اللي قبلها فورًا (بدل ما تتراكم فوق بعض)
    // 2) يبقى فيه زرار "إيقاف الصوت" ظاهر طول ما فيه معاينة شغالة (مفيد جدًا للملفات
    //    الطويلة زي تلاوة قرآن، عشان المستخدم يقدر يوقفها في أي وقت)
    // =============================
    let activePreviewAudio = null;
    let activePreviewCtx = null;
    let activePreviewTimeoutId = null;

    function stopAllSoundPreviews() {
        if (activePreviewTimeoutId) { clearTimeout(activePreviewTimeoutId); activePreviewTimeoutId = null; }
        if (activePreviewAudio) {
            try { activePreviewAudio.pause(); activePreviewAudio.currentTime = 0; } catch (e) {}
            activePreviewAudio.onended = null;
            activePreviewAudio = null;
        }
        if (activePreviewCtx) {
            try { activePreviewCtx.close(); } catch (e) {}
            activePreviewCtx = null;
        }
        updateSoundPreviewStopUI();
    }

    function updateSoundPreviewStopUI() {
        const playing = !!(activePreviewAudio || activePreviewCtx);
        document.querySelectorAll('.sound-preview-stop-btn').forEach(btn => {
            btn.style.display = playing ? 'flex' : 'none';
        });
    }

    // بتشغل نغمة جاهزة (مولّدة بالكود) كمعاينة — بتوقف أي معاينة شغالة قبلها وبتوقف نفسها تلقائي لما تخلص
    function playPreviewTone(soundId) {
        stopAllSoundPreviews();
        try {
            const ctx = new (window.AudioContext || window.webkitAudioContext)();
            activePreviewCtx = ctx;
            const durMs = playAlarmToneOnce(soundId, ctx);
            activePreviewTimeoutId = setTimeout(() => { if (activePreviewCtx === ctx) stopAllSoundPreviews(); }, durMs + 300);
        } catch (e) {}
        updateSoundPreviewStopUI();
    }

    // بتشغل ملف صوت مخصص من الجهاز كمعاينة — بتوقف أي معاينة شغالة قبلها، وبتوقف نفسها
    // تلقائي لو الملف خلص، وبتوريلك زرار "إيقاف الصوت" طول ما هو شغال (مهم للملفات الطويلة)
    function playPreviewCustomAudio(url) {
        stopAllSoundPreviews();
        try {
            const audio = new Audio(url);
            activePreviewAudio = audio;
            audio.onended = () => { if (activePreviewAudio === audio) stopAllSoundPreviews(); };
            audio.play().catch(() => {
                if (activePreviewAudio === audio) { stopAllSoundPreviews(); showToast('تعذر تشغيل الملف الصوتي ⚠️'); }
            });
        } catch (e) {}
        updateSoundPreviewStopUI();
    }

    // إشعار الجهاز/المتصفح بيمنع تشغيل صوت تلقائي غير مربوط بتفاعل مباشر من المستخدم — فبنفتح/نجهّز
    // AudioContext من أول لمسة/دوسة للمستخدم في التطبيق عشان يبقى "مسموح" لما المنبه أو نهاية المؤقت
    // تحتاج تشغّل صوت لوحدها من غير ما المستخدم يكون واخد أكشن مباشر في نفس اللحظة
    let audioUnlockedOnce = false;
    function unlockAudioPlaybackOnce() {
        if (audioUnlockedOnce) return;
        audioUnlockedOnce = true;
        try {
            const AudioCtor = window.AudioContext || window.webkitAudioContext;
            if (AudioCtor) {
                const warmCtx = new AudioCtor();
                if (warmCtx.state === 'suspended') warmCtx.resume().catch(() => {});
                setTimeout(() => { try { warmCtx.close(); } catch (e) {} }, 400);
            }
        } catch (e) {}
        try {
            const silent = new Audio();
            silent.muted = true;
            silent.play().then(() => silent.pause()).catch(() => {});
        } catch (e) {}
        document.removeEventListener('touchstart', unlockAudioPlaybackOnce);
        document.removeEventListener('click', unlockAudioPlaybackOnce);
    }
    document.addEventListener('touchstart', unlockAudioPlaybackOnce, { once: true, passive: true });
    document.addEventListener('click', unlockAudioPlaybackOnce, { once: true });

    const ALARM_WEEKDAY_LABELS = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];

    // لو مساحة localStorage خلصت (بيحصل غالبًا بسبب أصوات مخصصة كبيرة محفوظة كـ data URL)
    // كانت الدالة بترمي استثناء صامت، فالمنبه يفضل شكله محفوظ في الواجهة بس فعليًا مش متسجل —
    // وأول ما تقفل وتفتح التطبيق تاني بيرجع لآخر نسخة اتسجلت فعلاً (يعني ممكن يرجع تلقائيًا
    // للنغمة الافتراضية أو يفقد آخر تعديل). دلوقتي بنمسك الخطأ ونوضح للمستخدم إن الحفظ فشل.
    function saveAlarms() {
        try {
            localStorage.setItem('app_alarms', JSON.stringify(alarms));
        } catch (e) {
            showToast('⚠️ فشل حفظ المنبهات — المساحة المتاحة في الجهاز خلصت (غالبًا بسبب أصوات مخصصة كبيرة). جرّب تشيل صوت مخصص قديم أو صغّر حجم الملف.');
        }
    }

    