/* pages/more/ai-coach/tools/app-control/6-more/notifications/reminders/create_self_note.js — أداة المدرب «create_self_note»: أداة جديدة (مش منقولة) لإضافة «ذكّرني بحاجة» */
APP_ACTIONS.create_self_note = {
        description: 'إضافة «ذكّرني بحاجة»: ملاحظة لنفسك بنص ويوم ووقت محددين (مرة واحدة بس)، بتوصل كإشعار في المعاد ده حتى لو التطبيق مقفول. المعاد لازم يكون جاي مش فات. مختلفة عن المنبه: دي تذكير بنص مش رنين.',
        parameters: {
            type: 'object',
            properties: {
                text: { type: 'string', description: 'نص التذكير (الحاجة اللي عايز تفتكرها)' },
                dateKey: { type: 'string', description: 'اليوم بصيغة YYYY-MM-DD' },
                hour: { type: 'number', description: 'الساعة بنظام 24 ساعة (0-23)' },
                minute: { type: 'number', description: 'الدقيقة (0-59)' }
            },
            required: ['text', 'dateKey', 'hour', 'minute']
        },
        handler: (args) => {
            const text = (args.text || '').trim();
            if (!text) return { status: 'error', message: 'اكتب نص التذكير' };
            const dk = String(args.dateKey || '').trim();
            if (!/^\d{4}-\d{2}-\d{2}$/.test(dk)) return { status: 'error', message: 'صيغة التاريخ لازم تكون YYYY-MM-DD' };
            const [y, mo, d] = dk.split('-').map(Number);
            const real = new Date(y, mo - 1, d);
            if (y < 2024 || real.getFullYear() !== y || real.getMonth() !== mo - 1 || real.getDate() !== d) return { status: 'error', message: 'التاريخ ده مش صح' };
            const isNum = (v) => !(v === undefined || v === null || v === '' || isNaN(Number(v)));
            if (!isNum(args.hour) || !isNum(args.minute)) return { status: 'error', message: 'حدد الساعة والدقيقة' };
            const hh = Math.max(0, Math.min(23, Math.round(Number(args.hour))));
            const mm = Math.max(0, Math.min(59, Math.round(Number(args.minute))));
            const trigger = new Date(dk + 'T00:00:00');
            trigger.setHours(hh, mm, 0, 0);
            if (trigger.getTime() <= Date.now()) return { status: 'error', message: 'المعاد ده فات بالفعل — اختار معاد جاي' };
            const note = { id: Date.now(), text, dateKey: dk, hour: hh, minute: mm, enabled: true, firedAt: null };
            selfNotes.push(note);
            saveSelfNotes();
            if (document.getElementById('section-alarms')?.classList.contains('active')) renderSelfNotesList();
            ensureExactAlarmPermission('ذكّرني بحاجة');
            syncSelfNoteToNative(note);
            appendAIBubble('action', `🗒️ هفكّرك "${text}" يوم ${dk} الساعة ${pad2(hh)}:${pad2(mm)}`);
            return { status: 'ok', message: `تمام، هفكّرك "${text}" يوم ${dk} الساعة ${pad2(hh)}:${pad2(mm)}` };
        }
    };
