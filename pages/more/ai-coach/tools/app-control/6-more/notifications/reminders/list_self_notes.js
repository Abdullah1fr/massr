/* pages/more/ai-coach/tools/app-control/6-more/notifications/reminders/list_self_notes.js — أداة المدرب «list_self_notes»: أداة جديدة (مش منقولة) لعرض «ذكّرني بحاجة» */
APP_ACTIONS.list_self_notes = {
        description: 'عرض كل تذكيرات «ذكّرني بحاجة» (النص، اليوم، الوقت، شغالة ولا لأ، واتبعتت ولا لسه)',
        parameters: { type: 'object', properties: {} },
        handler: () => {
            const sorted = [...selfNotes].sort((a, b) => (a.dateKey + pad2(a.hour) + pad2(a.minute)).localeCompare(b.dateKey + pad2(b.hour) + pad2(b.minute)));
            return {
                status: 'ok',
                count: sorted.length,
                notes: sorted.map(n => ({ text: n.text, date: n.dateKey, time: `${pad2(n.hour)}:${pad2(n.minute)}`, enabled: !!n.enabled, sent: !!n.firedAt })),
                message: sorted.length ? `فيه ${sorted.length} تذكير` : 'مفيش تذكيرات لسه'
            };
        }
    };
