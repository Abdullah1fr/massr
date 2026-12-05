/* pages/more/ai-coach/tools/app-control/6-more/notifications/alarms/toggle_alarm.js — أداة المدرب «toggle_alarm»: أداة جديدة (مش منقولة) لتشغيل/إيقاف منبه من غير حذفه */
APP_ACTIONS.toggle_alarm = {
        description: 'تشغيل أو إيقاف منبه موجود (بيتحدد بالاسم) من غير ما يتحذف',
        parameters: {
            type: 'object',
            properties: {
                label: { type: 'string', description: 'اسم المنبه (أو جزء مميز منه)' },
                enabled: { type: 'boolean', description: 'true لتشغيل المنبه، false لإيقافه' }
            },
            required: ['label', 'enabled']
        },
        handler: (args) => {
            const needle = (args.label || '').trim().toLowerCase();
            if (!needle) return { status: 'error', message: 'لازم تحدد اسم المنبه' };
            if (typeof args.enabled !== 'boolean') return { status: 'error', message: 'حدد تشغيل (true) ولا إيقاف (false)' };
            const matches = alarms.filter(a => (a.label || '').toLowerCase().includes(needle));
            if (matches.length === 0) return { status: 'error', message: 'مفيش منبه بالاسم ده' };
            if (matches.length > 1) return { status: 'error', message: 'فيه أكتر من منبه بالاسم ده: ' + matches.map(a => `"${a.label}" (${formatAlarmTime(a)})`).join('، ') + ' — حدد اسم أدق' };
            const alarm = matches[0];
            toggleAlarmEnabled(alarm.id, args.enabled); // نفس دالة سويتش الشاشة (بتحفظ وبتزامن المنبه الأصلي)
            appendAIBubble('action', `${args.enabled ? '⏰ اشتغل' : '🔕 اتقفل'} منبه "${alarm.label}"`);
            return { status: 'ok', message: `المنبه "${alarm.label}" ${args.enabled ? 'اشتغل' : 'اتقفل'}` };
        }
    };
