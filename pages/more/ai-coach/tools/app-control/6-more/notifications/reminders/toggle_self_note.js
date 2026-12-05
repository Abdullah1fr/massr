/* pages/more/ai-coach/tools/app-control/6-more/notifications/reminders/toggle_self_note.js — أداة المدرب «toggle_self_note»: أداة جديدة (مش منقولة) لتشغيل/إيقاف «ذكّرني بحاجة» */
APP_ACTIONS.toggle_self_note = {
        description: 'تشغيل أو إيقاف تذكير «ذكّرني بحاجة» موجود (بيتحدد بجزء من نصه) من غير ما يتحذف. مينفعش يتشغّل لو معاده فات — عدّل معاده الأول بـ update_self_note.',
        parameters: {
            type: 'object',
            properties: {
                search: { type: 'string', description: 'جزء مميز من نص التذكير' },
                enabled: { type: 'boolean', description: 'true للتشغيل، false للإيقاف' }
            },
            required: ['search', 'enabled']
        },
        handler: (args) => {
            const needle = (args.search || '').trim().toLowerCase();
            if (!needle) return { status: 'error', message: 'حدد جزء من نص التذكير' };
            if (typeof args.enabled !== 'boolean') return { status: 'error', message: 'حدد تشغيل (true) ولا إيقاف (false)' };
            const matches = selfNotes.filter(n => (n.text || '').toLowerCase().includes(needle));
            if (matches.length === 0) return { status: 'error', message: 'مفيش تذكير بالنص ده' };
            if (matches.length > 1) return { status: 'error', message: 'فيه أكتر من تذكير بالنص ده: ' + matches.map(n => `"${n.text}" (${n.dateKey} ${pad2(n.hour)}:${pad2(n.minute)})`).join('، ') + ' — حدد نص أدق' };
            const note = matches[0];
            if (args.enabled) {
                const trigger = new Date(note.dateKey + 'T00:00:00');
                trigger.setHours(note.hour, note.minute, 0, 0);
                if (trigger.getTime() <= Date.now()) return { status: 'error', message: 'معاد التذكير ده فات — عدّل معاده الأول بـ update_self_note' };
            }
            toggleSelfNoteEnabled(note.id, args.enabled); // نفس دالة سويتش الشاشة (بتحفظ وبتزامن الجدولة الأصلية)
            appendAIBubble('action', `${args.enabled ? '🗒️ اشتغل' : '🔕 اتقفل'} تذكير "${note.text}"`);
            return { status: 'ok', message: `التذكير "${note.text}" ${args.enabled ? 'اشتغل' : 'اتقفل'}` };
        }
    };
