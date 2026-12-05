/* pages/more/ai-coach/tools/alarms-page/timer-end-sound/get_timer_end_sound.js — أداة المدرب «get_timer_end_sound»: أداة جديدة (مش منقولة) لمعرفة صوت انتهاء المؤقت الحالي */
APP_ACTIONS.get_timer_end_sound = {
        description: 'معرفة صوت انتهاء مؤقت التركيز الحالي، والنغمات المتاحة',
        parameters: { type: 'object', properties: {} },
        handler: () => {
            const id = timerAlarmSoundChoice || 'default';
            const label = id === 'default' ? 'الافتراضي' : (id === 'custom' ? 'ملف من الجهاز' : ((ALARM_SOUNDS.find(s => s.id === id) || {}).label || id));
            return {
                status: 'ok',
                sound: id,
                label,
                available: ['default'].concat(ALARM_SOUNDS.map(s => s.id)),
                message: `صوت انتهاء المؤقت الحالي: ${label}`
            };
        }
    };
