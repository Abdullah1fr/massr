/* pages/more/ai-coach/tools/app-control/6-more/notifications/alarms/stop_ringing_alarm.js — أداة المدرب «stop_ringing_alarm»: أداة جديدة (مش منقولة) لإيقاف المنبه اللي بيرن دلوقتي */
APP_ACTIONS.stop_ringing_alarm = {
        description: 'إيقاف المنبه اللي بيرن دلوقتي (نفس زرار الإيقاف في نافذة الرنين). لو المنبه مربوط بمهمة وإنجاز المهمة تلقائيًا شغال، المهمة بتتحدد منجزة لو لسه مش منجزة.',
        parameters: { type: 'object', properties: {} },
        handler: () => {
            if (typeof ringingAlarm === 'undefined' || !ringingAlarm) return { status: 'error', message: 'مفيش منبه بيرن دلوقتي' };
            const label = ringingAlarm.label || 'منبه';
            const hasAutoTask = !!(ringingAlarm.linkedTaskId && ringingAlarm.autoCompleteLinkedTask !== false);
            stopRingingAlarm();
            appendAIBubble('action', `⏹️ اتوقف منبه "${label}"`);
            return { status: 'ok', message: `تم إيقاف المنبه "${label}"` + (hasAutoTask ? ' (والمهمة المربوطة اتحددت منجزة لو كانت لسه مش منجزة)' : '') };
        }
    };
