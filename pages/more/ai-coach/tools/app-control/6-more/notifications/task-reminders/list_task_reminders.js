/* pages/more/ai-coach/tools/app-control/6-more/notifications/task-reminders/list_task_reminders.js — أداة المدرب «list_task_reminders»: أداة جديدة (مش منقولة) لعرض تنبيهات المهام */
APP_ACTIONS.list_task_reminders = {
        description: 'عرض المهام غير المنجزة اللي ليها موعد محدد، وتنبيه كل مهمة (قبل الموعد بكام دقيقة، أو من غير تنبيه)',
        parameters: { type: 'object', properties: {} },
        handler: () => {
            const withDue = tasks.filter(t => !t.completed && t.dueDate).sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate)).slice(0, 100);
            return {
                status: 'ok',
                count: withDue.length,
                tasks: withDue.map(t => ({
                    title: t.title,
                    due: formatDueDateForDisplay(t.dueDate),
                    reminderMinutesBefore: t.reminderOffset || 0,
                    reminder: formatReminderOffsetLabel(t.reminderOffset || 0)
                })),
                message: withDue.length ? `فيه ${withDue.length} مهمة ليها موعد` : 'مفيش مهام ليها موعد محدد دلوقتي'
            };
        }
    };
