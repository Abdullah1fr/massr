/* pages/more/ai-coach/tools/app-control/6-more/notifications/timer-end-sound/get_timer_end_sound.js — أداة المدرب «get_timer_end_sound»: أداة جديدة (مش منقولة) لمعرفة صوت انتهاء المؤقت الحالي */
APP_ACTIONS.get_timer_end_sound = {
        description: 'معرفة صوت انتهاء مؤقت التركيز الحالي، والنغمات المتاحة، وهل فيه ملف صوت من الجهاز محفوظ (hasCustomFile)',
        parameters: { type: 'object', properties: {} },
        handler: () => {
            const id = timerAlarmSoundChoice || 'default';
            const hasFile = !!timerAlarmCustomSoundDataUrl;
            const label = id === 'default' ? 'الافتراضي' : (id === 'custom' ? 'ملف من الجهاز' : ((ALARM_SOUNDS.find(s => s.id === id) || {}).label || id));
            return {
                status: 'ok',
                sound: id,
                label,
                hasCustomFile: hasFile,
                available: ['default'].concat(ALARM_SOUNDS.map(s => s.id), hasFile ? ['custom'] : []),
                message: `صوت انتهاء المؤقت الحالي: ${label}` + (hasFile ? ' (فيه ملف من الجهاز محفوظ)' : ' (مفيش ملف من الجهاز محفوظ — pick_timer_end_sound_file بيخلي المستخدم يختار واحد)')
            };
        }
    };
