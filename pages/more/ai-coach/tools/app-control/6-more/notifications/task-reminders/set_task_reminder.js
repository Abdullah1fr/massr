/* pages/more/ai-coach/tools/app-control/6-more/notifications/task-reminders/set_task_reminder.js — أداة المدرب «set_task_reminder»: أداة جديدة (مش منقولة) لضبط تنبيه مهمة قبل موعدها */
APP_ACTIONS.set_task_reminder = {
        description: 'ضبط «تنبيه المهمة» (قسم تنبيهات المهام في صفحة التنبيهات): بيتنبه المستخدم قبل موعد المهمة بعدد دقايق يحدده. المهمة لازم يكون ليها موعد محدد. minutes=0 معناها إلغاء التنبيه.',
        parameters: {
            type: 'object',
            properties: {
                taskTitle: { type: 'string', description: 'اسم المهمة (أو جزء مميز منه)' },
                minutes: { type: 'number', description: 'التنبيه قبل موعد المهمة بكام دقيقة (مثلًا 10 أو 60)، أو 0 لإلغاء التنبيه' }
            },
            required: ['taskTitle', 'minutes']
        },
        handler: (args) => {
            const task = findTaskByTitle(args.taskTitle);
            if (!task) return { status: 'error', message: 'مفيش مهمة بالاسم ده' };
            if (task.completed) return { status: 'error', message: `مهمة "${task.title}" منجزة خلاص` };
            if (args.minutes === undefined || args.minutes === null || args.minutes === '' || isNaN(Number(args.minutes)) || Number(args.minutes) < 0) return { status: 'error', message: 'حدد عدد الدقايق (رقم من 0 لفوق)' };
            const mins = Math.min(525600, Math.round(Number(args.minutes)));
            if (mins > 0 && !task.dueDate) return { status: 'error', message: `مهمة "${task.title}" ملهاش موعد محدد — حدد لها موعد الأول وبعدين اضبط التنبيه` };
            task.reminderOffset = mins;
            if (mins > 0) task.reminderFired = false;
            localStorage.setItem('app_tasks', JSON.stringify(tasks));
            scheduleAllReminders();
            try { ensureReminderPermissionIfNeeded(mins); } catch (e) {}
            try { renderTaskReminderSection(); } catch (e) {}
            const label = mins > 0 ? `قبل الموعد بـ ${mins} دقيقة` : 'اتلغى';
            appendAIBubble('action', `🔔 تنبيه مهمة "${task.title}": ${label}`);
            return { status: 'ok', message: `تنبيه مهمة "${task.title}": ${label}` };
        }
    };
