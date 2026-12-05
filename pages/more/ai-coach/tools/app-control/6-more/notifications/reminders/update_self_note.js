/* pages/more/ai-coach/tools/app-control/6-more/notifications/reminders/update_self_note.js — أداة المدرب «update_self_note»: أداة جديدة (مش منقولة) لتعديل «ذكّرني بحاجة» */
APP_ACTIONS.update_self_note = {
        description: 'تعديل تذكير «ذكّرني بحاجة» موجود (بيتحدد بجزء من نصه): تغيير النص أو اليوم أو الوقت. المعاد الجديد لازم يكون جاي. بعد التعديل التذكير بيتفعّل تلقائيًا.',
        parameters: {
            type: 'object',
            properties: {
                search: { type: 'string', description: 'جزء مميز من نص التذكير الحالي عشان نلاقيه' },
                newText: { type: 'string', description: 'النص الجديد (اختياري)' },
                dateKey: { type: 'string', description: 'اليوم الجديد بصيغة YYYY-MM-DD (اختياري)' },
                hour: { type: 'number', description: 'الساعة الجديدة بنظام 24 ساعة (اختياري)' },
                minute: { type: 'number', description: 'الدقيقة الجديدة (اختياري)' }
            },
            required: ['search']
        },
        handler: (args) => {
            const needle = (args.search || '').trim().toLowerCase();
            if (!needle) return { status: 'error', message: 'حدد جزء من نص التذكير' };
            const matches = selfNotes.filter(n => (n.text || '').toLowerCase().includes(needle));
            if (matches.length === 0) return { status: 'error', message: 'مفيش تذكير بالنص ده' };
            if (matches.length > 1) return { status: 'error', message: 'فيه أكتر من تذكير بالنص ده: ' + matches.map(n => `"${n.text}" (${n.dateKey} ${pad2(n.hour)}:${pad2(n.minute)})`).join('، ') + ' — حدد نص أدق' };
            const n = matches[0];
            const isNum = (v) => !(v === undefined || v === null || v === '' || isNaN(Number(v)));
            const changes = [];
            let text = n.text, dk = n.dateKey, hh = n.hour, mm = n.minute;
            if (typeof args.newText === 'string' && args.newText.trim()) { text = args.newText.trim(); changes.push('النص'); }
            if (typeof args.dateKey === 'string' && args.dateKey.trim()) {
                const v = args.dateKey.trim();
                if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return { status: 'error', message: 'صيغة التاريخ لازم تكون YYYY-MM-DD' };
                const [y, mo, d] = v.split('-').map(Number);
                const real = new Date(y, mo - 1, d);
                if (y < 2024 || real.getFullYear() !== y || real.getMonth() !== mo - 1 || real.getDate() !== d) return { status: 'error', message: 'التاريخ ده مش صح' };
                dk = v; changes.push('اليوم');
            }
            if (isNum(args.hour)) { hh = Math.max(0, Math.min(23, Math.round(Number(args.hour)))); changes.push('الساعة'); }
            if (isNum(args.minute)) { mm = Math.max(0, Math.min(59, Math.round(Number(args.minute)))); changes.push('الدقيقة'); }
            if (changes.length === 0) return { status: 'error', message: 'محددتش أي حاجة تتعدّل' };
            const trigger = new Date(dk + 'T00:00:00');
            trigger.setHours(hh, mm, 0, 0);
            if (trigger.getTime() <= Date.now()) return { status: 'error', message: 'المعاد ده فات بالفعل — اختار معاد جاي' };
            n.text = text; n.dateKey = dk; n.hour = hh; n.minute = mm;
            n.enabled = true; n.firedAt = null; // نفس سلوك حفظ التذكير من الشاشة
            saveSelfNotes();
            if (document.getElementById('section-alarms')?.classList.contains('active')) renderSelfNotesList();
            ensureExactAlarmPermission('ذكّرني بحاجة');
            syncSelfNoteToNative(n);
            appendAIBubble('action', `✏️ اتعدّل تذكير "${n.text}" (${changes.join('، ')}) — ${n.dateKey} الساعة ${pad2(n.hour)}:${pad2(n.minute)}`);
            return { status: 'ok', message: `تم تعديل التذكير "${n.text}" (${changes.join('، ')}) وبقى ${n.dateKey} الساعة ${pad2(n.hour)}:${pad2(n.minute)}` };
        }
    };
