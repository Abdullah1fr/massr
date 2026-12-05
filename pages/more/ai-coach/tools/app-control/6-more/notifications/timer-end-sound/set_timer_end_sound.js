/* pages/more/ai-coach/tools/app-control/6-more/notifications/timer-end-sound/set_timer_end_sound.js — أداة المدرب «set_timer_end_sound»: أداة جديدة (مش منقولة) لتغيير صوت انتهاء المؤقت */
APP_ACTIONS.set_timer_end_sound = {
        description: 'تغيير صوت انتهاء مؤقت التركيز (النغمة اللي بتتشغل جوه التطبيق لما الجلسة تخلص). المتاح: الافتراضي (default) أو كلاسيكي (classic) أو هادئ (soft) أو حاد (urgent) أو جرس (chime). «custom» = ملف من الجهاز المستخدم اختاره قبل كده؛ لو لسه مختارش ملف، استخدم pick_timer_end_sound_file عشان تظهر له بطاقة يختار منها.',
        parameters: {
            type: 'object',
            properties: {
                sound: { type: 'string', enum: ['default', 'classic', 'soft', 'urgent', 'chime', 'custom'], description: 'النغمة الجديدة' },
                preview: { type: 'boolean', description: 'true لو عايز تسمّعه النغمة دلوقتي (اختياري) — بتسمّع نغمة واحدة بس؛ لو عايز تسمّع أكتر من نغمة ورا بعض استخدم preview_sounds' }
            },
            required: ['sound']
        },
        handler: (args) => {
            const valid = ['default'].concat(ALARM_SOUNDS.map(s => s.id), ['custom']);
            if (!valid.includes(args.sound)) return { status: 'error', message: 'النغمة دي مش موجودة. المتاح: ' + valid.join('، ') };
            if (args.sound === 'custom' && !timerAlarmCustomSoundDataUrl) return { status: 'error', message: 'مفيش ملف صوت محفوظ من الجهاز لصوت المؤقت — استخدم pick_timer_end_sound_file عشان المستخدم يختار ملف' };
            timerAlarmSoundChoice = args.sound;
            saveTimerAlarmSoundSetting();
            try { renderTimerAlarmSoundChips(); } catch (e) {}
            if (args.preview === true) {
                try {
                    stopAllSoundPreviews();
                    if (args.sound === 'default') playJoyfulSound();
                    else if (args.sound === 'custom') playPreviewCustomAudio(timerAlarmCustomSoundDataUrl);
                    else previewAlarmSound(args.sound);
                } catch (e) {}
            }
            const label = args.sound === 'default' ? 'الافتراضي' : (args.sound === 'custom' ? 'ملف من الجهاز' : ((ALARM_SOUNDS.find(s => s.id === args.sound) || {}).label || args.sound));
            appendAIBubble('action', `🎵 صوت انتهاء المؤقت بقى: ${label}`);
            return { status: 'ok', message: `صوت انتهاء المؤقت بقى: ${label}` };
        }
    };
