/* pages/more/ai-coach/tools/app-control/6-more/notifications/sound-preview/stop_sound_preview.js — أداة المدرب «stop_sound_preview»: أداة جديدة (مش منقولة) لإيقاف تسميع النغمات */
APP_ACTIONS.stop_sound_preview = {
        description: 'إيقاف تسميع النغمات الشغال دلوقتي (اللي بدأ بـ preview_sounds أو أي معاينة صوت) فورًا، وبتشيل الشريط اللي على الشاشة. بترجّع النغمة اللي كان واقف عندها.',
        parameters: { type: 'object', properties: {} },
        handler: () => {
            const run = window.aiSoundPreviewRun;
            const wasRunning = !!(run && !run.cancelled && !run.finished);
            const at = wasRunning ? Math.max(1, run.index + 1) : 0;
            const total = wasRunning ? run.list.length : 0;
            if (run) {
                run.cancelled = true;
                if (wasRunning) run.stoppedByUser = true;
                try { if (run.hideChip) run.hideChip(); } catch (e) {}
            }
            try { if (typeof stopAllSoundPreviews === 'function') stopAllSoundPreviews(); } catch (e) {}
            if (!wasRunning) return { status: 'ok', message: 'مفيش تسميع نغمات شغال دلوقتي (وأي معاينة صوت كانت شغالة اتوقفت)' };
            appendAIBubble('action', '⏹️ اتوقف تسميع النغمات');
            return { status: 'ok', stoppedAt: at, total, message: `اتوقف التسميع عند النغمة رقم ${at} من ${total}` };
        }
    };
