/* pages/more/ai-coach/tools/app-control/6-more/notifications/alarms/list_alarms.js — أداة المدرب «list_alarms»: نفس الكود بالحرف، اتنقلت من actions/app-actions.js لملف لوحدها */
APP_ACTIONS.list_alarms = {
        description: 'استرجاع قائمة بكل منبّهات المستخدم الحالية',
        parameters: { type: 'object', properties: {} },
        handler: () => {
            if (alarms.length === 0) return { status: 'ok', alarms: 'مفيش منبّهات حاليًا' };
            const summary = alarms.map(a => {
                const t = a.linkedTaskId ? tasks.find(x => x.id === a.linkedTaskId) : null;
                return `- ${a.label} — ${formatAlarmTime(a)} (${formatAlarmRepeatLabel(a)})${a.dateKey ? ' — بتاريخ ' + a.dateKey : ''}${a.enabled ? '' : ' [متوقف]'}${t ? ' — مربوط بمهمة: ' + t.title : ''}`;
            }).join('\n');
            return { status: 'ok', alarms: summary };
        }
    };
