/* pages/more/ai-coach/tools/app-control/6-more/notifications/alarms/create_alarm.js — أداة المدرب «create_alarm»: نفس الكود بالحرف، اتنقلت من actions/app-actions.js لملف لوحدها */
// ---------------- التنبيهات (منبّهات) ----------------
APP_ACTIONS.create_alarm = {
        description: 'إنشاء منبه جديد بوقت محدد (ساعة/دقيقة/ثانية اختيارية)، ممكن يتكرر بطرق مختلفة (يومي/كل عدد أيام/أيام أسبوع محددة/مرة واحدة)، وممكن يترتبط بمهمة موجودة بالاسم فتتحدد "منجزة" تلقائيًا لما المستخدم يوقف رنين المنبه',
        parameters: {
            type: 'object',
            properties: {
                label: { type: 'string', description: 'اسم/عنوان المنبه اللي هيتكتب لما يرن' },
                hour: { type: 'number', description: 'الساعة بنظام 24 ساعة (0-23)' },
                minute: { type: 'number', description: 'الدقيقة (0-59)' },
                second: { type: 'number', description: 'الثانية (0-59)، اختياري وافتراضيًا 0' },
                dateKey: { type: 'string', description: 'تاريخ محدد بصيغة YYYY-MM-DD يرن فيه المنبه بس (اختياري) — سيبه فاضي عشان يرن أول ما يوصل الوقت أي يوم' },
                repeatMode: { type: 'string', enum: ['once', 'daily', 'interval', 'weekdays'], description: 'نوع التكرار: once (مرة واحدة)، daily (يومي)، interval (كل عدد أيام)، weekdays (أيام أسبوع محددة). الافتراضي daily' },
                repeatIntervalDays: { type: 'number', description: 'مطلوب لو repeatMode=interval — يتكرر كل كام يوم' },
                repeatWeekdays: { type: 'array', items: { type: 'number' }, description: 'مطلوب لو repeatMode=weekdays — أرقام أيام الأسبوع (0=الأحد ... 6=السبت)' },
                sound: { type: 'string', enum: ['classic', 'soft', 'urgent', 'chime'], description: 'نغمة المنبه (اختياري)' },
                taskTitle: { type: 'string', description: 'اسم مهمة موجودة عشان تترتبط بالمنبه (اختياري) — لما المستخدم يوقف رنين المنبه هتتحدد المهمة دي منجزة تلقائيًا' }
            },
            required: ['hour', 'minute']
        },
        handler: (args) => {
            const hour = Math.max(0, Math.min(23, parseInt(args.hour) || 0));
            const minute = Math.max(0, Math.min(59, parseInt(args.minute) || 0));
            const second = Math.max(0, Math.min(59, parseInt(args.second) || 0));
            let linkedTaskId = null;
            if (args.taskTitle) {
                const task = findTaskByTitle(args.taskTitle);
                if (task) linkedTaskId = task.id;
            }
            const validModes = ['once', 'daily', 'interval', 'weekdays'];
            let repeatMode = validModes.includes(args.repeatMode) ? args.repeatMode
                : (typeof args.repeatDaily === 'boolean' ? (args.repeatDaily ? 'daily' : 'once') : 'daily'); // توافق خلفي
            const repeatIntervalDays = Math.max(1, parseInt(args.repeatIntervalDays) || 2);
            let repeatWeekdays = Array.isArray(args.repeatWeekdays) ? args.repeatWeekdays.filter(d => d >= 0 && d <= 6) : [];
            if (repeatMode === 'weekdays' && repeatWeekdays.length === 0) repeatMode = 'daily'; // fallback آمن لو مفيش أيام محددة
            const newAlarm = {
                id: Date.now(),
                label: (args.label || 'منبه').trim(),
                hour, minute, second,
                dateKey: /^\d{4}-\d{2}-\d{2}$/.test(args.dateKey || '') ? args.dateKey : null,
                repeatMode, repeatIntervalDays, repeatWeekdays,
                repeatAnchorDateKey: getDateKey(new Date()),
                repeatDaily: repeatMode === 'daily', // توافق خلفي
                linkedTaskId,
                sound: ALARM_SOUNDS.some(s => s.id === args.sound) ? args.sound : 'classic',
                customSoundDataUrl: null,
                enabled: true,
                lastFiredKey: null
            };
            alarms.push(newAlarm);
            saveAlarms();
            if (document.getElementById('section-alarms')?.classList.contains('active')) renderAlarmsList();
            ensureExactAlarmPermission('المنبه');
            syncAlarmToNative(newAlarm);
            appendAIBubble('action', `⏰ اتضاف منبه "${newAlarm.label}" الساعة ${formatAlarmTime(newAlarm)}${linkedTaskId ? ' ومربوط بمهمة' : ''}`);
            return { status: 'ok', message: `تم إنشاء المنبه "${newAlarm.label}" الساعة ${formatAlarmTime(newAlarm)}` + (args.taskTitle && !linkedTaskId ? ' (تنبيه: مفيش مهمة بالاسم ده اترابطت)' : '') };
        }
    };
