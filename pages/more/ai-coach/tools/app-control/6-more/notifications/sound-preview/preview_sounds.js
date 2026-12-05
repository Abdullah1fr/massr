/* pages/more/ai-coach/tools/app-control/6-more/notifications/sound-preview/preview_sounds.js — أداة المدرب «preview_sounds»: أداة جديدة (مش منقولة) لتسميع كذا نغمة ورا بعض في طلب واحد */
APP_ACTIONS.preview_sounds = {
        description: 'تسميع نغمات للمستخدم واحدة ورا التانية في طلب واحد من غير ما يحتاج يقول «كمّل» (مثلًا «سمّعني النغمات كلها واحدة واحدة»). من غير sounds بتسمّع كل المتاح: الافتراضي والكلاسيكي والهادئ والحاد والجرس (+ «من الجهاز» لو فيه ملف محفوظ لصوت المؤقت). ممكن تبعت sounds بترتيب وعدد محدد. الأداة بتستنى لحد ما التسميع يخلص (حوالي 15 ثانية للكل) وبعدين بترد، والمستخدم شايف على الشاشة اسم النغمة الشغالة وزرار إيقاف — فقبل ما تندهها قول له الترتيب في جملة قصيرة، ومتتكلمش وقت التسميع. بعد ما ترد اسأله أنهي نغمة عجبته. لو رجّعت finished:false و stoppedAt يبقى التسميع اتوقف قبل الآخر، فمتقولش إنك سمّعت الباقي. لو المطلوب أطول من 45 ثانية بيبدأ في الخلفية وبترد فورًا (started:true) — وقتها متقولش إنه خلص. لو عايز توقفه استخدم stop_sound_preview. مبتغيّرش أي إعداد، بتسمّع بس. استخدم دي بدل preview في set_timer_end_sound لما المطلوب أكتر من نغمة.',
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
            const names = list.map(labelOf);
            const previous = window.aiSoundPreviewRun;
            if (previous) { previous.cancelled = true; try { if (previous.hideChip) previous.hideChip(); } catch (e) {} }
            try { stopAllSoundPreviews(); } catch (e) {}
            const run = { cancelled: false, finished: false, stoppedByUser: false, list, index: -1, playing: null, done: null, hideChip: null };
            window.aiSoundPreviewRun = run;

            // شريط صغير فوق الشاشة (يظهر في أي صفحة وفوق شاشة المكالمة): اسم النغمة الشغالة + زرار إيقاف
            let chipEl = null, chipTxt = null, chipStop = null;
            const hideChip = () => { try { if (chipEl && typeof chipEl.remove === 'function') chipEl.remove(); } catch (e) {} chipEl = null; };
            const setChip = (text) => { try { if (chipTxt) chipTxt.textContent = text; } catch (e) {} };
            try {
                if (typeof document !== 'undefined' && document.body) {
                    const prevChip = document.getElementById('aiSoundPreviewChip');
                    if (prevChip && typeof prevChip.remove === 'function') prevChip.remove();
                    chipEl = document.createElement('div');
                    chipEl.id = 'aiSoundPreviewChip';
                    chipEl.dir = 'rtl';
                    if (chipEl.setAttribute) chipEl.setAttribute('role', 'status');
                    chipEl.style.cssText = 'position:fixed;top:calc(env(safe-area-inset-top,0px) + 72px);left:50%;transform:translateX(-50%);z-index:99998;display:flex;align-items:center;gap:10px;max-width:calc(100% - 24px);box-sizing:border-box;padding:7px 8px 7px 14px;border-radius:999px;background:#111827;color:#fff;font-size:.82rem;font-weight:700;box-shadow:0 8px 24px rgba(0,0,0,.4);';
                    chipTxt = document.createElement('span');
                    chipTxt.style.cssText = 'min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
                    chipTxt.textContent = '🔊 ' + names.length + ' نغمة جاية...';
                    chipStop = document.createElement('button');
                    chipStop.type = 'button';
                    chipStop.textContent = '⏹ إيقاف';
                    if (chipStop.setAttribute) chipStop.setAttribute('aria-label', 'إيقاف تسميع النغمات');
                    chipStop.style.cssText = 'flex-shrink:0;border:0;border-radius:999px;padding:7px 14px;background:#ef4444;color:#fff;font-size:.78rem;font-weight:800;font-family:inherit;';
                    chipStop.onclick = () => { run.cancelled = true; run.stoppedByUser = true; try { stopAllSoundPreviews(); } catch (e) {} hideChip(); };
                    chipEl.appendChild(chipTxt);
                    chipEl.appendChild(chipStop);
                    document.body.appendChild(chipEl);
                }
            } catch (e) { chipEl = null; chipTxt = null; chipStop = null; }
            run.hideChip = hideChip;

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
                    setChip('🔊 ' + (i + 1) + ' / ' + list.length + ' — ' + names[i]);
                    try {
                        if (id === 'default') { playJoyfulSound(); await sleep(2500); }
                        else if (id === 'custom') { playPreviewCustomAudio(timerAlarmCustomSoundDataUrl); await waitIdle(10000); }
                        else { playPreviewTone(id); await waitIdle(6000); }
                    } catch (e) {}
                    if (!run.cancelled && i < list.length - 1) await sleep(gap);
                }
                if (!run.cancelled) {
                    run.finished = true; run.playing = null;
                    setChip('✅ خلّص التسميع');
                    try { if (chipStop && chipStop.style) chipStop.style.display = 'none'; } catch (e) {}
                    setTimeout(hideChip, 1200);
                }
            })();

            const est = Math.round(list.reduce((sum, id) => sum + (id === 'default' ? 2.5 : (id === 'custom' ? 10 : 1.8)) + gap / 1000, 0));
            appendAIBubble('action', `🔊 بسمّعك ${list.length} نغمة ورا بعض: ${names.join(' ← ')}`);
            const base = { status: 'ok', count: list.length, sounds: list, labels: names, gapMs: gap, estimatedSeconds: est };
            if (est > 45) {
                return Object.assign(base, { started: true, message: `بدأ تسميع ${list.length} نغمة ورا بعض بالترتيب: ${names.join('، ')} (حوالي ${est} ثانية، بتشتغل في الخلفية دلوقتي). متقولش إنها خلصت — اذكر الترتيب بس، ولو المستخدم عايز يوقفها استخدم stop_sound_preview.` });
            }
            return run.done.then(() => {
                if (run.finished) return Object.assign(base, { finished: true, message: `خلص تسميع ${list.length} نغمة بالترتيب: ${names.join('، ')}. اسأل المستخدم أنهي نغمة عجبته.` });
                if (window.aiSoundPreviewRun !== run) return Object.assign(base, { finished: false, replaced: true, message: 'اتبدأ تسميع جديد بدل ده قبل ما يخلص.' });
                const at = Math.max(1, run.index + 1);
                return Object.assign(base, { finished: false, stoppedAt: at, stoppedByUser: !!run.stoppedByUser, message: `التسميع اتوقف عند النغمة رقم ${at} من ${list.length} (${names[Math.max(0, run.index)]}) — باقي النغمات ما اتسمعتش.` });
            });
        }
    };
