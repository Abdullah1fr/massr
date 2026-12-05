/* pages/more/ai-coach/tools/app-control/6-more/notifications/alarms/delete_alarm.js — أداة المدرب «delete_alarm»: نفس الكود بالحرف، اتنقلت من actions/app-actions.js لملف لوحدها */
APP_ACTIONS.delete_alarm = {
        description: 'حذف منبه موجود بالاسم',
        parameters: { type: 'object', properties: { label: { type: 'string', description: 'اسم المنبه (أو جزء مميز منه)' } }, required: ['label'] },
        handler: (args) => {
            const needle = (args.label || '').trim().toLowerCase();
            const alarm = alarms.find(a => (a.label || '').toLowerCase().includes(needle));
            if (!alarm) return { status: 'error', message: 'مفيش منبه بالاسم ده' };
            alarms = alarms.filter(a => a.id !== alarm.id);
            saveAlarms();
            if (document.getElementById('section-alarms')?.classList.contains('active')) renderAlarmsList();
            if (window.AndroidNative && typeof AndroidNative.cancelAlarm === 'function') {
                try { AndroidNative.cancelAlarm(alarm.id); } catch (e) {}
            }
            appendAIBubble('action', `🗑️ اتحذف منبه "${alarm.label}"`);
            return { status: 'ok', message: `تم حذف المنبه "${alarm.label}"` };
        }
    };
