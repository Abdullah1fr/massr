/* pages/more/ai-coach/tools/app-control/6-more/notifications/alarms/pick_alarm_sound_file.js — أداة المدرب «pick_alarm_sound_file»: أداة جديدة (مش منقولة) بتخلي المستخدم يختار ملف صوت من جهازه كنغمة لمنبه */
APP_ACTIONS.pick_alarm_sound_file = {
        description: 'لما المستخدم عايز نغمة منبه معين تكون «ملف من الجهاز» (تلاوة أو نغمة عنده): بتظهر له في الشات بطاقة فيها زرار «اختار الملف» بيفتح ملفات جهازه، وأول ما يختار الملف بيتحفظ كنغمة للمنبه ده وبيتسمّع. أنت مبتقدرش تختار الملف بنفسك ولا تعرف اختار إيه — اطلب منه يدوس الزرار. المنبه لازم يكون موجود (اعمله بـ create_alarm الأول لو جديد). الحد الأقصى للملف 1.5MB.',
        parameters: { type: 'object', properties: { label: { type: 'string', description: 'اسم المنبه (أو جزء مميز منه)' } }, required: ['label'] },
        handler: (args) => {
            const needle = (args.label || '').trim().toLowerCase();
            if (!needle) return { status: 'error', message: 'لازم تحدد اسم المنبه' };
            const matches = alarms.filter(a => (a.label || '').toLowerCase().includes(needle));
            if (matches.length === 0) return { status: 'error', message: 'مفيش منبه بالاسم ده' };
            if (matches.length > 1) return { status: 'error', message: 'فيه أكتر من منبه بالاسم ده: ' + matches.map(a => `"${a.label}" (${formatAlarmTime(a)})`).join('، ') + ' — حدد اسم أدق' };
            if (typeof window.aiAskUserToPickFile !== 'function') return { status: 'error', message: 'بطاقة اختيار الملف مش متاحة في النسخة دي' };
            const alarmId = matches[0].id;
            const alarmLabel = matches[0].label;
            window.aiAskUserToPickFile({
                message: `🔔 اختار ملف صوت لمنبه "${alarmLabel}" (لحد 1.5MB)`,
                accept: 'audio/*',
                onFile: (file) => {
                    const MAX_BYTES = 1.5 * 1024 * 1024; // نفس حد شاشة المنبه
                    if (file.size > MAX_BYTES) { showToast('الملف كبير أوي (الحد الأقصى 1.5MB) — اختار ملف أصغر 🔊'); return; }
                    const reader = new FileReader();
                    reader.onload = () => {
                        const a = alarms.find(x => x.id === alarmId);
                        if (!a) { showToast('المنبه اتحذف قبل ما الملف يتحفظ 😕'); return; }
                        // نفس سلوك حفظ المنبه من الشاشة: لو الملف جديد نلغي الـ Uri القديم عشان يتحفظ فعليًا للمنبه الأصلي
                        if (reader.result !== a.customSoundDataUrl) a.customSoundUri = null;
                        a.customSoundDataUrl = reader.result;
                        a.sound = 'custom';
                        a.enabled = true; a.lastFiredKey = null;
                        saveAlarms();
                        if (document.getElementById('section-alarms')?.classList.contains('active')) renderAlarmsList();
                        ensureExactAlarmPermission('المنبه');
                        syncAlarmToNative(a);
                        showToast('✅ اتحفظ الملف الصوتي للمنبه');
                        appendAIBubble('action', `🎵 منبه "${a.label}" بقى بنغمة من جهازك (${file.name || 'ملف صوت'})`);
                        try { playPreviewCustomAudio(reader.result); } catch (e) {}
                    };
                    reader.onerror = () => showToast('حصلت مشكلة في قراءة الملف 😕');
                    reader.readAsDataURL(file);
                }
            });
            appendAIBubble('action', `📁 دوس «اختار الملف» عشان تختار نغمة منبه "${alarmLabel}" من جهازك`);
            return { status: 'ok', pending_user_action: true, message: `ظهرت للمستخدم بطاقة فيها زرار «اختار الملف» لمنبه "${alarmLabel}". لسه مفيش ملف اتختار — قوله يدوس الزرار. وأنت مبتشوفش اختار إيه، فمتقولش إن النغمة اتغيّرت قبل ما هو يأكد.` };
        }
    };
