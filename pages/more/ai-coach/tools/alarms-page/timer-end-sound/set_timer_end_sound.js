/* pages/more/ai-coach/tools/alarms-page/timer-end-sound/set_timer_end_sound.js — أداة المدرب «set_timer_end_sound»: أداة جديدة (مش منقولة) لتغيير صوت انتهاء المؤقت */
APP_ACTIONS.set_timer_end_sound = {
        description: 'تغيير صوت انتهاء مؤقت التركيز (النغمة اللي بتتشغل جوه التطبيق لما الجلسة تخلص). المتاح: الافتراضي (default) أو كلاسيكي (classic) أو هادئ (soft) أو حاد (urgent) أو جرس (chime). «من الجهاز» (ملف صوت) المستخدم بيختاره بنفسه من الشاشة.',
        parameters: {
            type: 'object',
            properties: {
                sound: { type: 'string', enum: ['default', 'classic', 'soft', 'urgent', 'chime'], description: 'النغمة الجديدة' },
                preview: { type: 'boolean', description: 'true لو عايز تسمّعه النغمة دلوقتي (اختياري)' }
            },
            required: ['sound']
        },
        handler: (args) => {
            const valid = ['default'].concat(ALARM_SOUNDS.map(s => s.id));
            if (!valid.includes(args.sound)) return { status: 'error', message: 'النغمة دي مش موجودة. المتاح: ' + valid.join('، ') };
            timerAlarmSoundChoice = args.sound;
            saveTimerAlarmSoundSetting();
            try { renderTimerAlarmSoundChips(); } catch (e) {}
            if (args.preview === true) {
                try {
                    stopAllSoundPreviews();
                    if (args.sound === 'default') playJoyfulSound(); else previewAlarmSound(args.sound);
                } catch (e) {}
            }
            const label = args.sound === 'default' ? 'الافتراضي' : (ALARM_SOUNDS.find(s => s.id === args.sound) || {}).label || args.sound;
            appendAIBubble('action', `🎵 صوت انتهاء المؤقت بقى: ${label}`);
            return { status: 'ok', message: `صوت انتهاء المؤقت بقى: ${label}` };
        }
    };
