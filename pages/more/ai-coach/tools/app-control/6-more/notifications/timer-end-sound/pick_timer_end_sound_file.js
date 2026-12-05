/* pages/more/ai-coach/tools/app-control/6-more/notifications/timer-end-sound/pick_timer_end_sound_file.js — أداة المدرب «pick_timer_end_sound_file»: أداة جديدة (مش منقولة) بتخلي المستخدم يختار ملف صوت من جهازه لصوت انتهاء المؤقت */
APP_ACTIONS.pick_timer_end_sound_file = {
        description: 'لما المستخدم عايز صوت انتهاء المؤقت يكون «ملف من الجهاز» (تلاوة أو نغمة عنده): بتظهر له في الشات بطاقة فيها زرار «اختار الملف» بيفتح ملفات جهازه، وأول ما يختار الملف بيتحفظ ويتسمّع ويبقى هو صوت الانتهاء. أنت مبتقدرش تختار الملف بنفسك ولا تعرف اختار إيه — اطلب منه يدوس الزرار، وبعدها اتأكد بـ get_timer_end_sound. الحد الأقصى للملف 1.5MB.',
        parameters: { type: 'object', properties: {} },
        handler: () => {
            if (typeof window.aiAskUserToPickFile !== 'function') return { status: 'error', message: 'بطاقة اختيار الملف مش متاحة في النسخة دي' };
            if (typeof handleTimerCustomSoundFile !== 'function') return { status: 'error', message: 'إعداد صوت المؤقت مش متاح في النسخة دي' };
            window.aiAskUserToPickFile({
                message: '🎵 اختار ملف الصوت اللي عايزه يشتغل لما المؤقت يخلص (لحد 1.5MB)',
                accept: 'audio/*',
                // بنستخدم نفس دالة الشاشة بالظبط (حد الحجم، الحفظ، التحديث، المعاينة، التوست)
                onFile: (file) => { handleTimerCustomSoundFile({ target: { files: [file], value: '' } }); }
            });
            appendAIBubble('action', '📁 دوس «اختار الملف» عشان تختار صوت انتهاء المؤقت من جهازك');
            return { status: 'ok', pending_user_action: true, message: 'ظهرت للمستخدم بطاقة فيها زرار «اختار الملف». لسه مفيش ملف اتختار — قوله يدوس الزرار. وأنت مبتشوفش اختار إيه، فمتقولش إن الصوت اتغيّر قبل ما تتأكد بـ get_timer_end_sound.' };
        }
    };
