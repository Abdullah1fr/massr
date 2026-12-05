/* pages/more/ai-coach/tools/app-control/6-more/notifications/reminders/delete_self_note.js — أداة المدرب «delete_self_note»: أداة جديدة (مش منقولة) لحذف «ذكّرني بحاجة» */
APP_ACTIONS.delete_self_note = {
        description: 'حذف تذكير «ذكّرني بحاجة» موجود (بيتحدد بجزء من نصه)',
        parameters: { type: 'object', properties: { search: { type: 'string', description: 'جزء مميز من نص التذكير' } }, required: ['search'] },
        handler: (args) => {
            const needle = (args.search || '').trim().toLowerCase();
            if (!needle) return { status: 'error', message: 'حدد جزء من نص التذكير' };
            const matches = selfNotes.filter(n => (n.text || '').toLowerCase().includes(needle));
            if (matches.length === 0) return { status: 'error', message: 'مفيش تذكير بالنص ده' };
            if (matches.length > 1) return { status: 'error', message: 'فيه أكتر من تذكير بالنص ده: ' + matches.map(n => `"${n.text}" (${n.dateKey} ${pad2(n.hour)}:${pad2(n.minute)})`).join('، ') + ' — حدد نص أدق' };
            const note = matches[0];
            selfNotes = selfNotes.filter(x => x.id !== note.id);
            saveSelfNotes();
            if (document.getElementById('section-alarms')?.classList.contains('active')) renderSelfNotesList();
            if (window.AndroidNative && typeof AndroidNative.cancelSelfNote === 'function') {
                try { AndroidNative.cancelSelfNote(note.id); } catch (e) {}
            }
            appendAIBubble('action', `🗑️ اتحذف تذكير "${note.text}"`);
            return { status: 'ok', message: `تم حذف التذكير "${note.text}"` };
        }
    };
