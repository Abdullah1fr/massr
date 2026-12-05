/* pages/more/ai-coach/tools/app-control/6-more/notifications/alarms/update_alarm.js — أداة المدرب «update_alarm»: أداة جديدة (مش منقولة) لتعديل منبه موجود */
APP_ACTIONS.update_alarm = {
        description: 'تعديل منبه موجود (بيتحدد بالاسم): تغيير الاسم أو الوقت أو التاريخ أو التكرار أو النغمة أو المهمة المربوطة أو إنجاز المهمة تلقائيًا. غيّر بس اللي المستخدم طلبه وسيب الباقي زي ما هو. بعد التعديل المنبه بيتفعّل تلقائيًا. النغمة «custom» (ملف من الجهاز) متاحة بس لو المنبه ده فيه ملف محفوظ قبل كده؛ لو مفيش، استخدم pick_alarm_sound_file عشان المستخدم يختار ملف.',
        parameters: {
            type: 'object',
            properties: {
                label: { type: 'string', description: 'اسم المنبه الحالي (أو جزء مميز منه) عشان نلاقيه' },
                newLabel: { type: 'string', description: 'الاسم الجديد للمنبه (اختياري)' },
                hour: { type: 'number', description: 'الساعة الجديدة بنظام 24 ساعة (0-23) (اختياري)' },
                minute: { type: 'number', description: 'الدقيقة الجديدة (0-59) (اختياري)' },
                second: { type: 'number', description: 'الثانية الجديدة (0-59) (اختياري)' },
                dateKey: { type: 'string', description: 'تاريخ محدد بصيغة YYYY-MM-DD (اختياري) — ابعت نص فاضي "" لو عايز تشيل التاريخ المحدد' },
                repeatMode: { type: 'string', enum: ['once', 'daily', 'interval', 'weekdays'], description: 'نوع التكرار الجديد (اختياري): once (مرة واحدة)، daily (يومي)، interval (كل عدد أيام)، weekdays (أيام أسبوع محددة)' },
                repeatIntervalDays: { type: 'number', description: 'لو repeatMode=interval — يتكرر كل كام يوم' },
                repeatWeekdays: { type: 'array', items: { type: 'number' }, description: 'لو repeatMode=weekdays — أرقام أيام الأسبوع (0=الأحد ... 6=السبت)' },
                sound: { type: 'string', enum: ['classic', 'soft', 'urgent', 'chime', 'custom'], description: 'النغمة الجديدة (اختياري). custom = الملف اللي المستخدم اختاره من جهازه قبل كده للمنبه ده' },
                taskTitle: { type: 'string', description: 'اسم مهمة موجودة تترتبط بالمنبه (اختياري)' },
                unlinkTask: { type: 'boolean', description: 'true لو عايز تشيل ربط المنبه بالمهمة' },
                autoCompleteTask: { type: 'boolean', description: 'true = المهمة المربوطة تتحدد منجزة تلقائيًا لما المستخدم يوقف المنبه، false = لأ (اختياري)' }
            },
            required: ['label']
        },
        handler: (args) => {
            const needle = (args.label || '').trim().toLowerCase();
            if (!needle) return { status: 'error', message: 'لازم تحدد اسم المنبه' };
            const matches = alarms.filter(a => (a.label || '').toLowerCase().includes(needle));
            if (matches.length === 0) return { status: 'error', message: 'مفيش منبه بالاسم ده' };
            if (matches.length > 1) return { status: 'error', message: 'فيه أكتر من منبه بالاسم ده: ' + matches.map(a => `"${a.label}" (${formatAlarmTime(a)})`).join('، ') + ' — حدد اسم أدق' };
            const a = matches[0];
            const num = (v) => (v === undefined || v === null || v === '' || isNaN(Number(v))) ? null : Number(v);
            const validModes = ['once', 'daily', 'interval', 'weekdays'];
            // بنجهّز القيم الجديدة الأول ونتحقق منها، ومبنغيّرش المنبه إلا لو كل حاجة سليمة
            const next = {};
            const changes = [];
            if (typeof args.newLabel === 'string' && args.newLabel.trim()) { next.label = args.newLabel.trim(); changes.push('الاسم'); }
            const h = num(args.hour), m = num(args.minute), s = num(args.second);
            if (h !== null) { next.hour = Math.max(0, Math.min(23, Math.round(h))); changes.push('الساعة'); }
            if (m !== null) { next.minute = Math.max(0, Math.min(59, Math.round(m))); changes.push('الدقيقة'); }
            if (s !== null) { next.second = Math.max(0, Math.min(59, Math.round(s))); changes.push('الثانية'); }
            if (typeof args.dateKey === 'string') {
                const dk = args.dateKey.trim();
                if (dk === '') { next.dateKey = null; changes.push('التاريخ'); }
                else if (/^\d{4}-\d{2}-\d{2}$/.test(dk)) { next.dateKey = dk; changes.push('التاريخ'); }
                else return { status: 'error', message: 'صيغة التاريخ لازم تكون YYYY-MM-DD' };
            }
            const intervalArg = num(args.repeatIntervalDays);
            if (validModes.includes(args.repeatMode) || Array.isArray(args.repeatWeekdays) || intervalArg !== null) {
                const mode = validModes.includes(args.repeatMode) ? args.repeatMode : (a.repeatMode || 'once');
                const days = Array.isArray(args.repeatWeekdays) ? args.repeatWeekdays.filter(d => d >= 0 && d <= 6) : (a.repeatWeekdays || []);
                if (mode === 'weekdays' && days.length === 0) return { status: 'error', message: 'حدد يوم واحد على الأقل في أيام الأسبوع' };
                next.repeatMode = mode;
                next.repeatWeekdays = days;
                if (intervalArg !== null) next.repeatIntervalDays = Math.max(1, Math.round(intervalArg));
                changes.push('التكرار');
            }
            if (args.sound !== undefined && args.sound !== null && args.sound !== '') {
                if (args.sound === 'custom') {
                    if (!a.customSoundDataUrl) return { status: 'error', message: 'المنبه ده مفيهوش ملف صوت محفوظ من الجهاز — استخدم pick_alarm_sound_file عشان المستخدم يختار ملف' };
                    next.sound = 'custom';
                    changes.push('النغمة');
                } else {
                    if (!ALARM_SOUNDS.some(x => x.id === args.sound)) return { status: 'error', message: 'النغمة دي مش موجودة. المتاح: ' + ALARM_SOUNDS.map(x => x.id).concat(['custom']).join('، ') };
                    next.sound = args.sound;
                    changes.push('النغمة');
                }
            }
            let linkWarn = '';
            if (args.unlinkTask === true) { next.linkedTaskId = null; changes.push('إلغاء ربط المهمة'); }
            else if (typeof args.taskTitle === 'string' && args.taskTitle.trim()) {
                const task = findTaskByTitle(args.taskTitle);
                if (task) { next.linkedTaskId = task.id; changes.push('المهمة المربوطة'); }
                else linkWarn = ' (تنبيه: مفيش مهمة بالاسم ده اترابطت)';
            }
            if (typeof args.autoCompleteTask === 'boolean') { next.autoCompleteLinkedTask = args.autoCompleteTask; changes.push('إنجاز المهمة تلقائيًا'); }
            if (changes.length === 0) return { status: 'error', message: linkWarn ? 'مفيش مهمة بالاسم ده، ومفيش حاجة اتعدّلت' : 'محددتش أي حاجة تتعدّل' };
            Object.assign(a, next);
            if (next.repeatMode !== undefined) {
                a.repeatDaily = next.repeatMode === 'daily'; // توافق خلفي
                if (!a.repeatAnchorDateKey) a.repeatAnchorDateKey = getDateKey(new Date());
            }
            a.enabled = true; a.lastFiredKey = null; // نفس سلوك حفظ المنبه من الشاشة
            saveAlarms();
            if (document.getElementById('section-alarms')?.classList.contains('active')) renderAlarmsList();
            ensureExactAlarmPermission('المنبه');
            syncAlarmToNative(a);
            appendAIBubble('action', `✏️ اتعدّل منبه "${a.label}" (${changes.join('، ')}) — الساعة ${formatAlarmTime(a)}`);
            return { status: 'ok', message: `تم تعديل المنبه "${a.label}" (${changes.join('، ')}) وبقى الساعة ${formatAlarmTime(a)}` + linkWarn };
        }
    };
