/* pages/more/ai-coach/tools/app-control/6-more/notifications/alarms/link_alarm_to_task.js — أداة المدرب «link_alarm_to_task»: نفس الكود بالحرف، اتنقلت من actions/app-actions.js لملف لوحدها */
APP_ACTIONS.link_alarm_to_task = {
        description: 'ربط منبه موجود بمهمة موجودة بالاسم — لما المنبه يرن ويوقفه المستخدم، هتتحدد المهمة منجزة تلقائيًا',
        parameters: {
            type: 'object',
            properties: {
                alarmLabel: { type: 'string', description: 'اسم المنبه (أو جزء مميز منه)' },
                taskTitle: { type: 'string', description: 'اسم المهمة المراد ربطها' }
            },
            required: ['alarmLabel', 'taskTitle']
        },
        handler: (args) => {
            const needle = (args.alarmLabel || '').trim().toLowerCase();
            const alarm = alarms.find(a => (a.label || '').toLowerCase().includes(needle));
            if (!alarm) return { status: 'error', message: 'مفيش منبه بالاسم ده' };
            const task = findTaskByTitle(args.taskTitle);
            if (!task) return { status: 'error', message: 'مفيش مهمة بالاسم ده' };
            alarm.linkedTaskId = task.id;
            saveAlarms();
            if (document.getElementById('section-alarms')?.classList.contains('active')) renderAlarmsList();
            appendAIBubble('action', `🔗 اترابط منبه "${alarm.label}" بمهمة "${task.title}"`);
            return { status: 'ok', message: `تم ربط المنبه "${alarm.label}" بمهمة "${task.title}"` };
        }
    };
