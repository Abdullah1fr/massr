/* pages/more/ai-coach/tools/alarms-page/sound-preview/preview_sounds.js — أداة المدرب «preview_sounds»: أداة جديدة (مش منقولة) لتسميع كذا نغمة ورا بعض في طلب واحد */
APP_ACTIONS.preview_sounds = {
        description: 'تسميع نغمات للمستخدم واحدة ورا التانية في طلب واحد من غير ما يحتاج يقول «كمّل» (مثلًا «سمّعني النغمات كلها واحدة واحدة»). من غير sounds بتسمّع كل المتاح: الافتراضي والكلاسيكي والهادئ والحاد والجرس (+ «من الجهاز» لو فيه ملف محفوظ لصوت المؤقت). ممكن تبعت sounds بترتيب وعدد محدد. التسميع بيشتغل في الخلفية: الأداة بترد فورًا وهي لسه بتشغّل، فاذكر للمستخدم الأسماء بالترتيب ومتقولش إنها خلصت. لو عايز توقفها استخدم stop_sound_preview. استخدم دي بدل preview في set_timer_end_sound لما المطلوب أكتر من نغمة (preview هناك بيسمّع نغمة واحدة بس). مبتغيّرش أي إعداد، بتسمّع بس.',
        parameters: {
            type: 'object',
            properties: {
                sounds: { type: 'array', items: { type: 'string', enum: ['default', 'classic', 'soft', 'urgent', 'chime', 'custom'] }, description: 'النغمات بالترتيب اللي تتسمّع بيه (اختياري، الافتراضي كلها). custom = ملف صوت المؤقت من الجهاز لو محفوظ. أقصى عدد 12' },
                gapMs: { type: 'number', description: 'الفاصل بين كل نغمة والتانية بالمللي ثانية (اختياري، الافتراضي 600، من 200 لـ 3000)' }
            }
        },
        handler: (args) => {
            args = args || {};
            if (typeof playPreviewTone !== 'function' || typeof stopAllSoundPreviews !== 'function' || typeof playJoyfulSound !== 'function') return { status: 'error', message: 'معاينة الأصوات مش متاحة في النسخة دي' };
            const hasCustom = typeof timerAlarmCustomSoundDataUrl !== 'undefined' && !!timerAlarmCustomSoundDataUrl && typeof playPreviewCustomAudio === 'function';
            const available = ['default'].concat(ALARM_SOUNDS.map(s => s.id), hasCustom ? ['custom'] : []);
            let list = Array.isArray(args.sounds) && args.sounds.length ? args.sounds.map(String) : available.slice();
            const bad = list.filter(s => !available.includes(s));
            if (bad.length) return { status: 'error', message: 'نغمات مش متاحة: ' + bad.join('، ') + '. المتاح: ' + available.join('، ') + (bad.includes('custom') ? ' (custom محتاجة ملف محفوظ لصوت المؤقت — pick_timer_end_sound_file)' : '') };
            list = list.slice(0, 12);
            const gapIn = Number(args.gapMs);
            const gap = Math.max(200, Math.min(3000, isNaN(gapIn) || args.gapMs === undefined || args.gapMs === null || args.gapMs === '' ? 600 : Math.round(gapIn)));
            const labelOf = (id) => id === 'default' ? 'الافتراضي' : (id === 'custom' ? 'ملف من الجهاز' : ((ALARM_SOUNDS.find(s => s.id === id) || {}).label || id));
            const previous = window.aiSoundPreviewRun;
            if (previous) previous.cancelled = true;
            try { stopAllSoundPreviews(); } catch (e) {}
            const run = { cancelled: false, finished: false, list, index: -1, playing: null, done: null };
            window.aiSoundPreviewRun = run;
            const sleep = (ms) => new Promise(r => setTimeout(r, ms));
            const busy = () => { try { return !!((typeof activePreviewCtx !== 'undefined' && activePreviewCtx) || (typeof activePreviewAudio !== 'undefined' && activePreviewAudio)); } catch (e) { return false; } };
            const waitIdle = async (capMs) => {
                await sleep(150);
                let waited = 0;
                while (!run.cancelled && busy() && waited < capMs) { await sleep(100); waited += 100; }
                if (!run.cancelled && busy()) { try { stopAllSoundPreviews(); } catch (e) {} }
            };
            run.done = (async () => {
                for (let i = 0; i < list.length && !run.cancelled; i++) {
                    const id = list[i];
                    run.index = i; run.playing = id;
                    try {
                        if (id === 'default') { playJoyfulSound(); await sleep(2500); }
                        else if (id === 'custom') { playPreviewCustomAudio(timerAlarmCustomSoundDataUrl); await waitIdle(10000); }
                        else { playPreviewTone(id); await waitIdle(6000); }
                    } catch (e) {}
                    if (!run.cancelled && i < list.length - 1) await sleep(gap);
                }
                if (!run.cancelled) { run.finished = true; run.playing = null; }
            })();
            const names = list.map(labelOf);
            const est = Math.round(list.reduce((sum, id) => sum + (id === 'default' ? 2.5 : (id === 'custom' ? 10 : 1.8)) + gap / 1000, 0));
            appendAIBubble('action', `🔊 بسمّعك ${list.length} نغمة ورا بعض: ${names.join(' ← ')}`);
            return {
                status: 'ok',
                started: true,
                count: list.length,
                sounds: list,
                labels: names,
                gapMs: gap,
                estimatedSeconds: est,
                message: `بدأ تسميع ${list.length} نغمة ورا بعض بالترتيب: ${names.join('، ')} (حوالي ${est} ثانية، بتشتغل في الخلفية دلوقتي). متقولش إنها خلصت — اذكر الترتيب بس، ولو المستخدم عايز يوقفها استخدم stop_sound_preview.`
            };
        }
    };
