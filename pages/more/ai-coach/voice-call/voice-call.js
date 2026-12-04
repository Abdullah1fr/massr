/* pages/more/ai-coach/voice-call/voice-call.js — بدء المكالمة (زرار 📞 جنب الميكروفون) */
// -------- بدء المكالمة (زرار 📞 جنب الميكروفون) --------
function startAIVoiceCall() {
    if (aiLiveCallActive) return; // فيه مكالمة شغالة بالفعل
    if (!window.CoachCall) { showToast('شاشة المكالمة لسه ما حمّلتش — اقفل التطبيق وافتحه تاني ⚠️'); return; }

    // مهم: شاشة المكالمة نفسها المفروض تفتح على طول زي جيميني لايف (حتى من غير نت) —
    // أي مشكلة (مفتاح API ناقص، الجهاز مش بيدعم، أو إذن الميكروفون) بنوريها جوه الشاشة
    // نفسها كحالة/رسالة، مش إننا نمنعها من الفتح خالص زي ما كان بيحصل قبل كده.
    openAIVoiceCallModal({ startConnection: false });

    aiUsageCount = loadAIUsageCount();
    if (!getEffectiveAIApiKey()) {
        setAIVoiceCallState('idle', 'محتاج مفتاح Gemini API 🔑⚠️', 'سجّل مفتاحك من الإعدادات وجرّب تاني');
        return;
    }
    if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) {
        setAIVoiceCallState('idle', 'المكالمة الصوتية مش مدعومة هنا ⚠️', 'جرّب تحدّث التطبيق أو استخدم جهاز تاني');
        return;
    }

    // قبل الاتصال بنجهّز ذاكرة المحادثة (المرفقات ومحتواها) — coach/live.js
    const serial = aiLiveCallSerial;
    const proceed = () => {
        let ready = null;
        try { ready = window.aiLivePrepare ? window.aiLivePrepare() : null; } catch (e) {}
        Promise.resolve(ready).catch(() => {}).then(() => { if (aiLiveCallActive && serial === aiLiveCallSerial) connectAILiveSession(0); });
    };

    // جوه تطبيق الأندرويد لازم إذن الميكروفون الحقيقي من النظام الأول (نفس الإذن المستخدم
    // فعلًا مع التعرف الصوتي القديم) — getUserMedia هيترفض بصمت من غيره
    if (window.AndroidNative && typeof AndroidNative.hasMicPermission === 'function') {
        if (!AndroidNative.hasMicPermission()) {
            setAIVoiceCallState('connecting', 'محتاجين إذن الميكروفون...', 'اسمح للتطبيق يستخدم الميكروفون عشان يبدأ يسمعك');
            window.onAndroidMicPermissionResult = function (granted) {
                if (granted) proceed();
                else setAIVoiceCallState('idle', 'محتاجين إذن الميكروفون 🎙️⚠️', 'من غير إذن الميكروفون مش هينفع نبدأ — اسمح بيه وجرّب تاني');
            };
            AndroidNative.requestMicPermission();
            return;
        }
    }
    proceed();
}

function aiVoiceCallBtnTap() { if (aiLiveCallActive) endAIVoiceCall(); else startAIVoiceCall(); }

// شاشة المكالمة والكرة العايمة واختيار الصوت في coach/call.js — هنا بنجهّز حالة المحرك وبس
function openAIVoiceCallModal(opts) {
    aiLiveCallActive = true;
    aiLiveCallSerial++;
    aiLiveCallMinimized = false;
    aiLiveInputTranscriptBuf = '';
    aiLiveOutputTranscriptBuf = '';
    aiLiveInputFlushed = false;
    aiLiveLiveUserBubble = null; aiLiveLiveBotBubble = null;
    aiLiveNextPlayTime = 0;
    aiLiveActiveSources = [];
    aiLiveGateState = { until: 0, ema: 0, frames: 0, onset: 0, wasPlaying: false };
    aiLiveDropCount = 0; aiLiveReconnectWhenIdle = ''; aiLiveSetupLean = false; aiLiveStallRetryCount = 0;
    try { ensureAILivePlaybackContext(); } catch (e) {}
    aiLiveMicMuted = false; aiLiveMicLevel = 0; aiLiveAnalyser = null;
    aiLiveUiUserText = ''; aiLiveUiBotText = ''; aiLiveUiTurnDone = false;
    window.CoachCall.open();
    setAIVoiceCallState('connecting', 'بيتصل...', 'لحظة واحدة وهيبدأ يسمعك');

    if (!opts || opts.startConnection !== false) {
        connectAILiveSession(0);
    }
}


// ============================================================
// أصوات المدرب، كتم الميكروفون، والنص الحي (الشكل نفسه في coach/call.js)
// ============================================================
const AI_LIVE_VOICES = [
    { id: '',            name: 'الافتراضي',    hint: 'صوت جوجل الافتراضي' },
    { id: 'Zephyr',      name: 'Zephyr',       hint: 'مشرق' },
    { id: 'Puck',        name: 'Puck',         hint: 'مرح ونشيط' },
    { id: 'Charon',      name: 'Charon',       hint: 'هادئ ومعلوماتي' },
    { id: 'Kore',        name: 'Kore',         hint: 'حازم' },
    { id: 'Fenrir',      name: 'Fenrir',       hint: 'متحمس' },
    { id: 'Leda',        name: 'Leda',         hint: 'شبابي' },
    { id: 'Orus',        name: 'Orus',         hint: 'حازم' },
    { id: 'Aoede',       name: 'Aoede',        hint: 'خفيف وهادي' },
    { id: 'Callirrhoe',  name: 'Callirrhoe',   hint: 'مريح' },
    { id: 'Autonoe',     name: 'Autonoe',      hint: 'مشرق' },
    { id: 'Enceladus',   name: 'Enceladus',    hint: 'ناعم بنفس' },
    { id: 'Iapetus',     name: 'Iapetus',      hint: 'واضح' },
    { id: 'Umbriel',     name: 'Umbriel',      hint: 'مريح' },
    { id: 'Algieba',     name: 'Algieba',      hint: 'سلس' },
    { id: 'Despina',     name: 'Despina',      hint: 'سلس' },
    { id: 'Erinome',     name: 'Erinome',      hint: 'واضح' },
    { id: 'Algenib',     name: 'Algenib',      hint: 'خشن' },
    { id: 'Rasalgethi',  name: 'Rasalgethi',   hint: 'معلوماتي' },
    { id: 'Laomedeia',   name: 'Laomedeia',    hint: 'نشيط' },
    { id: 'Achernar',    name: 'Achernar',     hint: 'ناعم' },
    { id: 'Alnilam',     name: 'Alnilam',      hint: 'حازم' },
    { id: 'Schedar',     name: 'Schedar',      hint: 'متزن' },
    { id: 'Gacrux',      name: 'Gacrux',       hint: 'ناضج' },
    { id: 'Pulcherrima', name: 'Pulcherrima',  hint: 'مباشر' },
    { id: 'Achird',      name: 'Achird',       hint: 'ودود' },
    { id: 'Zubenelgenubi', name: 'Zubenelgenubi', hint: 'عفوي' },
    { id: 'Vindemiatrix', name: 'Vindemiatrix', hint: 'لطيف' },
    { id: 'Sadachbia',   name: 'Sadachbia',    hint: 'حيوي' },
    { id: 'Sadaltager',  name: 'Sadaltager',   hint: 'عليم' },
    { id: 'Sulafat',     name: 'Sulafat',      hint: 'دافئ' }
];
let aiLiveVoice = (function () { try { const v = localStorage.getItem('app_ai_live_voice') || ''; return AI_LIVE_VOICES.some(x => x.id === v) ? v : ''; } catch (e) { return ''; } })();
let aiLiveMicMuted = false;
let aiLiveMicLevel = 0;
let aiLiveAnalyser = null;
let aiLiveUiUserText = '';
let aiLiveUiBotText = '';
let aiLiveUiTurnDone = false;

// إعدادات التوليد للمكالمة (الصوت المختار لو فيه)
function aiLiveGenerationConfig() {
    const cfg = { responseModalities: ['AUDIO'] };
    if (aiLiveVoice) cfg.speechConfig = { voiceConfig: { prebuiltVoiceConfig: { voiceName: aiLiveVoice } } };
    return cfg;
}

// -------- النص على شاشة المكالمة: آخر كلامك + رد المساعد --------
function aiLiveUiOnInput(chunk) {
    if (aiLiveUiTurnDone) { aiLiveUiUserText = ''; aiLiveUiBotText = ''; aiLiveUiTurnDone = false; }
    aiLiveUiUserText += chunk;
    renderAIVcUI();
}
function aiLiveUiOnOutput(chunk) {
    if (aiLiveUiTurnDone) { aiLiveUiBotText = ''; aiLiveUiTurnDone = false; }
    aiLiveUiBotText += chunk;
    renderAIVcUI();
}
function renderAIVcUI() {
    if (window.CoachCall) window.CoachCall.caps(aiLiveUiUserText, aiLiveUiBotText);
}

// -------- كتم الميكروفون --------
function toggleAIVoiceCallMute() {
    if (!aiLiveCallActive) return;
    aiLiveMicMuted = !aiLiveMicMuted;
    if (window.CoachCall) window.CoachCall.muted(aiLiveMicMuted);
}

// -------- اختيار صوت المساعد (الشاشة في coach/call.js) --------
function selectAIVcVoice(id) {
    if (id === aiLiveVoice) return;
    aiLiveVoice = id;
    try { localStorage.setItem('app_ai_live_voice', id); } catch (e) {}
    if (!aiLiveCallActive || aiLiveCallState === 'idle') { showToast('الصوت اتحفظ ✅'); return; }
    if (aiLiveCallState === 'thinking') { aiLiveReconnectWhenIdle = 'بيغيّر الصوت…'; return; }
    reconnectAILiveSession('بيغيّر الصوت…');
}

// -------- إدارة حالة واجهة المكالمة --------
function setAIVoiceCallState(state, statusText, hintText) {
    aiLiveCallState = state;
    if (window.CoachCall) window.CoachCall.state(state, statusText, hintText);
}

// المكالمة وقعت ومش هنقدر نرجّعها لوحدنا: الشاشة بتفضل مفتوحة بزرار «جرّب تاني» بدل ما تقفل فجأة
function aiLiveCallFail(title, hint) {
    if (!aiLiveCallActive) return;
    clearTimeout(aiLiveSetupTimeoutId);
    stopAILiveCallTimer();
    stopAILiveStallWatchdog();
    flushAILiveInputTranscript();
    flushAILiveOutputTranscript();
    stopAILivePlayback();
    stopAILiveMicCapture();
    const ws = aiLiveWs; aiLiveWs = null;
    if (ws) { try { ws.close(); } catch (e) {} }
    setAIVoiceCallState('idle', title, hint);
    try { persistAIChatState(); } catch (e) {}
}

// -------- عداد مدة المكالمة (بيبدأ فور نجاح setupComplete) --------
function startAILiveCallTimer() {
    if (aiLiveCallStartedAt) return; // إعادة اتصال وسط المكالمة: العداد يكمّل مش يبدأ من الصفر
    aiLiveCallStartedAt = Date.now();
    updateAILiveCallDuration();
    clearInterval(aiLiveDurationIntervalId);
    aiLiveDurationIntervalId = setInterval(updateAILiveCallDuration, 1000);
}

function updateAILiveCallDuration() {
    if (!aiLiveCallStartedAt) return;
    const totalSecs = Math.floor((Date.now() - aiLiveCallStartedAt) / 1000);
    const m = String(Math.floor(totalSecs / 60)).padStart(2, '0');
    const s = String(totalSecs % 60).padStart(2, '0');
    if (window.CoachCall) window.CoachCall.time(m + ':' + s);
}

function stopAILiveCallTimer() {
    clearInterval(aiLiveDurationIntervalId);
    aiLiveDurationIntervalId = null;
    aiLiveCallStartedAt = null;
}


// -------- فتح اتصال الـ WebSocket وإرسال رسالة الإعداد الأولى --------
// attempt: رقم المحاولة الحالية (0 = أول محاولة) — بتزيد تلقائيًا كل ما مفتاح يفشل، بنفس
// فكرة callGeminiAPI بالظبط: مفتاح افتراضي فاشل ينتقل للمفتاح اللي بعده في الدور، ومفتاح
// شخصي فاشل بيتعاد بنفس القيمة بعد مهلة بسيطة (منقدرش نبدّل مفتاح المستخدم الشخصي)
function connectAILiveSession(attempt) {
    attempt = attempt || 0;
    if (!aiLiveCallActive) return;

    // بناخد مفتاح من نفس دور المفاتيح المستخدم في الشات النصي (بيدور على 10 مفاتيح افتراضية
    // أو مفتاح المستخدم الشخصي لو مسجّله) — مفتاح مختلف مع كل محاولة إعادة للمفاتيح الافتراضية
    const ctx = consumeActiveAIKeyContext();
    if (!ctx.key) {
        aiLiveCallFail('تعذر الاتصال', 'كل المفاتيح المتاحة استهلكت حصتها اليومية دلوقتي');
        return;
    }

    if (attempt > 0) {
        setAIVoiceCallState('connecting', 'بيحاول الاتصال تاني...', 'محاولة رقم ' + (attempt + 1) + ' — لحظات 🔄');
    }

    let ws;
    try {
        ws = new WebSocket(AI_LIVE_WS_URL + '?key=' + encodeURIComponent(ctx.key));
    } catch (e) {
        retryOrFailAILiveConnection(ctx, attempt, (e && e.message) || 'تعذر إنشاء الاتصال');
        return;
    }
    aiLiveWs = ws;
    try { ws.binaryType = 'arraybuffer'; } catch (e) {}

    // مهلة أمان: لو السيرفر ما ردش بـ setupComplete خلال المدة دي، نعتبر المحاولة فاشلة
    // وننتقل للمفتاح اللي بعده بدل ما نسيب المستخدم واقف على "بيتصل..." للأبد
    clearTimeout(aiLiveSetupTimeoutId);
    aiLiveSetupTimeoutId = setTimeout(() => {
        if (aiLiveWs !== ws || !aiLiveCallActive) return;
        aiLiveWs = null;
        try { ws.close(); } catch (e) {}
        retryOrFailAILiveConnection(ctx, attempt, 'محدش رد خلال الوقت المتوقع');
    }, AI_LIVE_SETUP_TIMEOUT_MS);

    ws.onopen = () => {
        if (!aiLiveCallActive || aiLiveWs !== ws) return;
        const setupMsg = {
            setup: {
                model: 'models/' + AI_LIVE_MODEL,
                generationConfig: aiLiveGenerationConfig(),
                systemInstruction: { parts: [{ text: buildAILiveSystemInstructionText() }] },
                tools: [{ functionDeclarations: ((AI_TOOLS_DECLARATION[0] && AI_TOOLS_DECLARATION[0].functionDeclarations) || []).filter(function (f) { return !/^(mcp_|canva_|show_copy_card)/.test(f.name); }) }],
                inputAudioTranscription: {},
                outputAudioTranscription: {}
            }
        };
        // ضغط السياق التلقائي: المكالمة الطويلة مابتقفش لما الذاكرة تكبر
        if (!aiLiveSetupLean) setupMsg.setup.contextWindowCompression = { slidingWindow: {} };
        try { ws.send(JSON.stringify(setupMsg)); } catch (e) {}
    };

    // الرسايل بتتعالج بالترتيب بالظبط اللي وصلت بيه (صوت + ترانسكريبت)
    ws.onmessage = (event) => { aiLiveMsgChain = aiLiveMsgChain.then(() => onLiveMsg(event)).catch(() => {}); };
    const onLiveMsg = async (event) => {
        if (!aiLiveCallActive || aiLiveWs !== ws) return;
        let msg;
        try {
            msg = JSON.parse(await aiLiveWsDataToText(event.data));
        } catch (e) { return; /* رسالة غير متوقعة الشكل — بنتجاهلها من غير ما نكسر المكالمة */ }

        // معالجة صريحة لرسائل الخطأ الراجعة من السيرفر (مفتاح مرفوض، حصة خلصت، إلخ)
        if (msg.error) {
            clearTimeout(aiLiveSetupTimeoutId);
            aiLiveWs = null;
            try { ws.close(); } catch (e) {}
            retryOrFailAILiveConnection(ctx, attempt, msg.error.message || 'السيرفر رجّع خطأ', msg.error);
            return;
        }

        if (msg.setupComplete) {
            clearTimeout(aiLiveSetupTimeoutId);
            bumpAIUsageCount(ctx);
        }

        try { handleAILiveServerMessage(msg); } catch (e) {}
    };

    // onclose هو اللي بيقرر: نعيد المحاولة ولا نوضّح إن المكالمة وقعت
    ws.onerror = () => {};

    ws.onclose = (event) => {
        if (aiLiveWs !== ws || !aiLiveCallActive) return;
        clearTimeout(aiLiveSetupTimeoutId);
        aiLiveWs = null;
        const reason = (event && event.reason) || '';
        // لو الاتصال اتقفل قبل ما يخلص الإعداد (يعني قبل ما نوصل لحالة "بيسمعك دلوقتي")،
        // دي محاولة فاشلة بوضوح — نجرب المفتاح اللي بعده تلقائيًا
        if (aiLiveCallState === 'connecting') {
            // السيرفر رفض رسالة الإعداد نفسها: نجرّب إعداد أخف (من غير ضغط السياق وبذاكرة أقصر)
            if (!aiLiveSetupLean && event && event.code === 1007 && !/api key/i.test(reason)) {
                aiLiveSetupLean = true;
                connectAILiveSession(attempt);
                return;
            }
            retryOrFailAILiveConnection(ctx, attempt, reason || 'اتقفل الاتصال قبل ما يبدأ يسمعك', { message: reason });
            return;
        }
        if (aiLiveCallState === 'idle') return;
        if (ctx.isDefault && ctx.index !== -1 && /quota|resource_exhausted/i.test(reason)) markDefaultKeyExhaustedToday(ctx.index);
        // الاتصال وقع وسط المكالمة (جوجل بتقفله كل فترة): بنرجّعه لوحدنا والذاكرة بترجع معاه
        if (aiLiveDropCount < 4) {
            aiLiveDropCount++;
            reconnectAILiveSession('بنرجّع الاتصال…');
            return;
        }
        aiLiveCallFail('الاتصال وقع', 'اتأكد من النت وجرّب تاني');
    };
}

// -------- بيقرر: نجرب مفتاح تاني من الدور تلقائيًا، ولا نستنى شوية ونجرب نفس المفتاح
// الشخصي، ولا نستسلم ونوضح للمستخدم السبب بدل ما يفضل واقف من غير تفسير --------
function retryOrFailAILiveConnection(ctx, attempt, reasonText, errObj) {
    if (!aiLiveCallActive) return;

    // بنحاول نفرّق هل السبب حصة/صلاحية (يستاهل نستبعد المفتاح ده لباقي اليوم) ولا حاجة تانية
    const detailText = JSON.stringify(errObj || {}).toLowerCase();
    const looksLikeQuotaOrAuth = detailText.includes('resource_exhausted') || detailText.includes('quota')
        || detailText.includes('429') || detailText.includes('permission_denied') || detailText.includes('api key not valid');

    if (ctx.isDefault && ctx.index !== -1) {
        if (looksLikeQuotaOrAuth) markDefaultKeyExhaustedToday(ctx.index);
        // منقدرش نحاول أكتر من عدد المفاتيح الافتراضية المتاحة
        if (attempt < AI_DEFAULT_KEYS_B64.length - 1) {
            connectAILiveSession(attempt + 1);
            return;
        }
    } else if (!ctx.isDefault && attempt < 2) {
        // مفتاح شخصي — منقدرش نبدّله، ننتظر شوية بسيطة ونجرب تاني بنفس المفتاح
        setAIVoiceCallState('connecting', 'بيحاول الاتصال تاني...', 'ثواني وهيعيد المحاولة 🔄');
        const serial = aiLiveCallSerial;
        setTimeout(() => { if (serial === aiLiveCallSerial && aiLiveCallActive && !aiLiveWs) connectAILiveSession(attempt + 1); }, 1800 * (attempt + 1));
        return;
    }

    aiLiveCallFail('تعذر الاتصال', reasonText || 'جرب تاني بعد شوية');
}

// -------- التعامل مع رسائل السيرفر (صوت، ترانسكريبت، استدعاء دوال، مقاطعة) --------
function handleAILiveServerMessage(msg) {
    if (!aiLiveCallActive) return;

    if (msg.setupComplete) {
        startAILiveCallTimer();
        startAILiveMicCapture();
        startAILiveStallWatchdog();
        aiLiveReconnectWhenIdle = '';
        setAIVoiceCallState('listening', 'أنا بسمعك دلوقتي', 'اتكلم عادي، أو ابعت صورة أو ملف من تحت');
        try { if (window.aiLiveAfterSetup) window.aiLiveAfterSetup(); } catch (e) {}
        return;
    }

    // جوجل بتبلّغ قبل ما تقفل الاتصال: نجدده في الوقت المناسب من غير ما نقطع كلام
    if (msg.goAway) {
        if (aiLiveCallState === 'listening' && !aiLiveOutputTranscriptBuf && !aiLiveInputTranscriptBuf.trim()) reconnectAILiveSession('بنجدّد الاتصال…');
        else aiLiveReconnectWhenIdle = aiLiveReconnectWhenIdle || 'بنجدّد الاتصال…';
        return;
    }

    if (msg.toolCall && Array.isArray(msg.toolCall.functionCalls)) {
        handleAILiveToolCalls(msg.toolCall.functionCalls);
        return;
    }

    const content = msg.serverContent;
    if (!content) return;

    // barge-in: المستخدم قاطع المساعد وهو بيتكلم — نوقف تشغيل صوته فورًا ونرجع نسمعه هو
    if (content.interrupted) {
        aiLiveGateState.until = 0;
        stopAILivePlayback();
        flushAILiveOutputTranscript();
        aiLiveUiTurnDone = true;
        setAIVoiceCallState('listening', 'أنا بسمعك دلوقتي', 'اتكلم عادي، أو ابعت صورة أو ملف من تحت');
    }

    if (content.inputTranscription && typeof content.inputTranscription.text === 'string') {
        aiLiveInputTranscriptBuf += content.inputTranscription.text;
        aiLiveLiveWrite('user', aiLiveInputTranscriptBuf);
        aiLiveUiOnInput(content.inputTranscription.text);
    }

    if (content.outputTranscription && typeof content.outputTranscription.text === 'string') {
        // أول جزء من رد المساعد بيبقى إشارة ضمنية إن دور المستخدم خلص فعلًا (مفيش علامة
        // صريحة لنهاية دور المستخدم في البروتوكول) — فبنضيف كلامه للشات دلوقتي
        if (!aiLiveInputFlushed && aiLiveInputTranscriptBuf.trim()) {
            flushAILiveInputTranscript();
        }
        aiLiveOutputTranscriptBuf += content.outputTranscription.text;
        aiLiveLiveWrite('bot', aiLiveOutputTranscriptBuf);
        setAIVoiceCallState('speaking', 'بيرد عليك 🗣️', '');
        aiLiveUiOnOutput(content.outputTranscription.text);
    }

    const parts = content.modelTurn && content.modelTurn.parts;
    if (Array.isArray(parts)) {
        parts.forEach(p => {
            if (p.inlineData && p.inlineData.data && (p.inlineData.mimeType || '').indexOf('audio') === 0) {
                playAILiveAudioChunk(p.inlineData.data);
            }
        });
    }

    if (content.turnComplete) {
        flushAILiveInputTranscript();
        flushAILiveOutputTranscript();
        aiLiveUiTurnDone = true;
        aiLiveStallRetryCount = 0; // دور اتقفل بنجاح، يبقى الاتصال سليم — نصفّر عداد المحاولات
        aiLiveDropCount = 0;
        setAIVoiceCallState('listening', 'أنا بسمعك دلوقتي', 'اتكلم عادي، أو ابعت صورة أو ملف من تحت');
        try { if (window.aiLiveTurnDone) window.aiLiveTurnDone(); } catch (e) {}
        if (aiLiveReconnectWhenIdle) {
            const why = aiLiveReconnectWhenIdle, serial = aiLiveCallSerial;
            aiLiveReconnectWhenIdle = '';
            // نستنى الصوت اللي لسه بيتقال يخلص الأول
            const left = aiLivePlaybackContext ? Math.max(0, aiLiveNextPlayTime - aiLivePlaybackContext.currentTime) : 0;
            setTimeout(() => { if (serial === aiLiveCallSerial && aiLiveCallActive) reconnectAILiveSession(why); }, Math.min(30000, left * 1000 + 150));
        }
    }
}

// -------- حارس التجمّد: بيتابع كل كام ثانية هل كلام المستخدم بيتحدّث ولا واقف عالق --------
function startAILiveStallWatchdog() {
    clearInterval(aiLiveStallWatchdogId);
    aiLiveLastInputSnapshot = '';
    aiLiveLastInputChangeAt = Date.now();
    aiLiveStallWatchdogId = setInterval(() => {
        if (!aiLiveCallActive || aiLiveCallState !== 'listening') { aiLiveLastInputChangeAt = Date.now(); return; }
        const current = aiLiveInputTranscriptBuf;
        if (current !== aiLiveLastInputSnapshot) {
            aiLiveLastInputSnapshot = current;
            aiLiveLastInputChangeAt = Date.now();
            return;
        }
        // مفيش تغيير من فترة وفيه كلام لسه مستني رد — يبقى المكالمة عالقة (باگ معروف من جوجل)
        if (current.trim() && (Date.now() - aiLiveLastInputChangeAt) > AI_LIVE_STALL_TIMEOUT_MS) {
            aiLiveLastInputChangeAt = Date.now();
            aiLiveStallRetryCount++;
            if (aiLiveStallRetryCount > AI_LIVE_MAX_STALL_RETRIES) {
                aiLiveCallFail('المكالمة فيها عطل مؤقت', 'جرّب تاني، أو اقفلها واكتب سؤالك في الشات');
                return;
            }
            reconnectAILiveSession('محدش ردّ عليك... بنصلّح الاتصال 🔄');
        }
    }, 3000);
}

function stopAILiveStallWatchdog() {
    clearInterval(aiLiveStallWatchdogId);
    aiLiveStallWatchdogId = null;
}

// -------- إعادة اتصال "ناعمة" وسط المكالمة: بتقفل الـ WebSocket القديم وتفتح واحد جديد
// من غير ما توقف الميكروفون أو تقفل شاشة المكالمة، عشان المستخدم يحس إنها استمرت عادي --------
function reconnectAILiveSession(reasonText) {
    if (!aiLiveCallActive) return;
    flushAILiveInputTranscript();
    flushAILiveOutputTranscript();
    clearTimeout(aiLiveSetupTimeoutId);
    const old = aiLiveWs; aiLiveWs = null;
    if (old) { try { old.close(); } catch (e) {} }
    setAIVoiceCallState('connecting', reasonText || 'بيحاول الاتصال تاني...', 'لحظات وهيرجع يسمعك');
    connectAILiveSession(0);
}

// بيضيف كلام المستخدم المتراكم (transcript) كفقاعة عادية في الشات ولتاريخ المحادثة،
// بنفس دوال العرض المستخدمة في الشات الكتابي — عشان تاريخ المكالمة يبان زي أي رسالة عادية
// فقاعة حية: أول chunk من الدور بيفتح فقاعة في الشات، وكل chunk بعده بيحدّثها وهو لسه بيتكلم.
// حارس: لو الشات اتصفّر أثناء المكالمة (الفقاعة القديمة اتشالت من الصفحة) ما نكتبش عليها ونفتح فقاعة جديدة.
function aiLiveLiveWrite(kind, buf) {
    const text = String(buf || '').replace(/^\s+/, '');
    if (!text || window.__coachQuiet) return;
    let b = kind === 'user' ? aiLiveLiveUserBubble : aiLiveLiveBotBubble;
    if (b && !b.isConnected) b = null;
    if (!b) {
        b = appendAIBubble(kind === 'user' ? 'user' : 'bot', text);
        if (kind === 'user') aiLiveLiveUserBubble = b; else aiLiveLiveBotBubble = b;
        return;
    }
    b._rawText = text;
    if (kind === 'user') {
        b.innerHTML = linkifyAI(escapeHtmlAI(text));
        const m = document.getElementById('aiChatMessages'); if (m) m.scrollTop = m.scrollHeight;
    } else if (typeof aixStream === 'function') {
        aixStream(b, text);
    } else {
        b.innerHTML = linkifyAI(escapeHtmlAI(text));
    }
}

// بيقفل الفقاعة الحية (لو فيه) ويكتب النص النهائي فيها بدل ما يعمل فقاعة جديدة (عشان ما تتكررش).
// بيرجّع true لو فيه فقاعة حية اتقفلت أو اتشالت (يعني مفيش داعي نضيف فقاعة تاني).
function aiLiveLiveClose(kind, text) {
    let b = kind === 'user' ? aiLiveLiveUserBubble : aiLiveLiveBotBubble;
    if (kind === 'user') aiLiveLiveUserBubble = null; else aiLiveLiveBotBubble = null;
    if (!b) return { handled: false, keep: false };
    if (!b.isConnected) return { handled: true, keep: false }; // الشات اتصفّر: ما نضيفش للتاريخ الجديد
    if (text) {
        if (kind === 'user') { b._rawText = text; b.innerHTML = linkifyAI(escapeHtmlAI(text)); }
        else if (typeof aixFinal === 'function') aixFinal(b, text);
        else { b._rawText = text; b.innerHTML = linkifyAI(escapeHtmlAI(text)); }
    }
    return { handled: true, keep: !!text };
}

// بيقفل كلام المستخدم المتراكم (transcript) في الشات ولتاريخ المحادثة — الفقاعة الحية هي نفسها
// الفقاعة النهائية، فبنحدّثها بس بدل ما نعمل واحدة جديدة
function flushAILiveInputTranscript() {
    const text = aiLiveInputTranscriptBuf.trim();
    aiLiveInputTranscriptBuf = '';
    aiLiveInputFlushed = true;
    const r = aiLiveLiveClose('user', text);
    if (r.handled) {
        if (r.keep) aiChatHistory.push({ role: 'user', parts: [{ text }], voice: true });
        return;
    }
    if (!text) return;
    if (window.__coachQuiet) { aiChatHistory.push({ role: 'user', parts: [{ text }], voice: true, quiet: true }); return; }
    appendAIBubble('user', text);
    aiChatHistory.push({ role: 'user', parts: [{ text }], voice: true });
}

function flushAILiveOutputTranscript() {
    const text = aiLiveOutputTranscriptBuf.trim();
    aiLiveOutputTranscriptBuf = '';
    aiLiveInputFlushed = false; // استعداد لدور جديد
    const r = aiLiveLiveClose('bot', text);
    if (r.handled) {
        if (r.keep) aiChatHistory.push({ role: 'model', parts: [{ text }], voice: true });
        return;
    }
    if (!text) return;
    if (window.__coachQuiet) { aiChatHistory.push({ role: 'model', parts: [{ text }], voice: true, quiet: true }); return; }
    appendAIBubble('bot', text);
    aiChatHistory.push({ role: 'model', parts: [{ text }], voice: true });
}

// -------- تنفيذ استدعاءات الدوال أثناء المكالمة (نفس APP_ACTIONS المستخدمة في الشات الكتابي) --------
async function handleAILiveToolCalls(functionCalls) {
    const ws = aiLiveWs, serial = aiLiveCallSerial;
    const responses = [];
    let vcFails = 0;
    for (const fc of functionCalls) {
        let result;
        setAIVoiceCallState('thinking', 'بينفّذ طلبك…', (window.aiFnStatusLabel && window.aiFnStatusLabel(fc.name, fc.args || {})) || 'لحظة واحدة');
        try { if (window.aiLiveBeforeTool) window.aiLiveBeforeTool(fc.name, fc.args || {}); } catch (e) {}
        try {
            result = await executeAIFunctionCall(fc.name, fc.args || {});
        } catch (e) {
            result = { status: 'error', message: 'حصل خطأ أثناء التنفيذ' };
        }
        if (serial !== aiLiveCallSerial || !aiLiveCallActive) return;
        if (!result || result.status === 'error') vcFails++;
        // الصور الخام (__imageInlineData) مابتتبعتش جوه toolResponse في الـ Live API:
        // بنبعتها للمدرب كإطارات صورة عشان يشوفها، ونسيب في النتيجة النص بس
        if (result && (result.__imageInlineData || result.__imageInlineDataList)) {
            const full = result;
            result = Object.assign({}, full);
            delete result.__imageInlineData;
            delete result.__imageInlineDataList;
            if (!result.message) result.message = 'الصورة اتعرضت للمستخدم';
            try { if (window.aiLiveToolImages) await window.aiLiveToolImages(full); } catch (e) {}
        }
        try { if (window.aiLiveAfterTool) window.aiLiveAfterTool(fc.name, fc.args || {}, result); } catch (e) {}
        responses.push({ id: fc.id, name: fc.name, response: result || { status: 'ok' } });
    }
    if (serial !== aiLiveCallSerial || !aiLiveCallActive) return;
    if (ws && aiLiveWs === ws && ws.readyState === WebSocket.OPEN) {
        try { ws.send(JSON.stringify({ toolResponse: { functionResponses: responses } })); } catch (e) {}
    } else {
        // الاتصال اتجدد أثناء التنفيذ: النتيجة بتوصل للجلسة الجديدة كنص
        try { if (window.aiLiveLateToolResult) window.aiLiveLateToolResult(responses); } catch (e) {}
        return;
    }
    const bad = responses.find(r => r.response && r.response.status === 'error');
    if (vcFails && bad) setAIVoiceCallState('thinking', 'فيه مشكلة في التنفيذ', String(bad.response.message || 'تعذر تنفيذ الأمر').slice(0, 120));
    else setAIVoiceCallState('thinking', 'تم التنفيذ', 'بيجهّز الرد…');
}

// -------- التقاط صوت الميكروفون وتحويله لـ PCM 16kHz وبعته على الـ WebSocket --------
async function startAILiveMicCapture() {
    if (aiLiveMicStream || aiLiveMicProcessor || aiLiveMicStarting) return; // إعادة الاتصال (تغيير الصوت مثلًا) ماتفتحش ميكروفون تاني
    aiLiveMicStarting = true;
    try {
        aiLiveMicStream = await navigator.mediaDevices.getUserMedia({
            audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true }
        });
    } catch (e) {
        aiLiveMicStarting = false;
        if (window.__coachQuiet && aiLiveCallActive) { aiLiveMicMuted = true; if (window.aiLiveNoMic) window.aiLiveNoMic(); return; }
        aiLiveCallFail('تعذر فتح الميكروفون', 'اسمح للتطبيق يستخدم الميكروفون وجرّب تاني');
        return;
    }
    aiLiveMicStarting = false;
    // المستخدم ممكن يكون قفل المكالمة وهو لسه مستنيين موافقة الميكروفون من النظام
    if (!aiLiveCallActive) {
        aiLiveMicStream.getTracks().forEach(t => t.stop());
        aiLiveMicStream = null;
        return;
    }

    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    aiLiveMicContext = new AudioCtor();
    const source = aiLiveMicContext.createMediaStreamSource(aiLiveMicStream);

    // ScriptProcessorNode بدل AudioWorklet عشان التوافق الأوسع مع نسخ Android WebView المختلفة —
    // 4096 عينة بتدي توازن معقول بين زمن استجابة المكالمة واستهلاك المعالج
    aiLiveMicProcessor = aiLiveMicContext.createScriptProcessor(4096, 1, 1);
    const inputSampleRate = aiLiveMicContext.sampleRate;

    aiLiveMicProcessor.onaudioprocess = (e) => {
        if (!aiLiveCallActive || !aiLiveWs || aiLiveWs.readyState !== WebSocket.OPEN) return;
        const input = e.inputBuffer.getChannelData(0);
        if (aiLiveMicMuted) { aiLiveMicLevel = 0; return; } // الميكروفون مكتوم: مفيش صوت بيتبعت
        { let sm = 0; for (let k = 0; k < input.length; k += 8) sm += input[k] * input[k]; aiLiveMicLevel = Math.max(aiLiveMicLevel, Math.min(1, Math.sqrt(sm / (input.length / 8)) * 9)); }
        if (aiLiveCallState === 'connecting' || aiLiveCallState === 'idle') return; // مفيش إرسال قبل setupComplete
        let frame = input;
        if (AI_LIVE_GATE_ON) {
            let s2 = 0; for (let k = 0; k < input.length; k += 4) s2 += input[k] * input[k];
            const rmsNow = Math.sqrt(s2 / Math.ceil(input.length / 4));
            const playing = !!(aiLivePlaybackContext && aiLiveNextPlayTime > aiLivePlaybackContext.currentTime + 0.02);
            if (!aiLiveGateDecide(aiLiveGateState, rmsNow, playing, Date.now())) {
                if (!aiLiveSilenceBuf || aiLiveSilenceBuf.length !== input.length) aiLiveSilenceBuf = new Float32Array(input.length);
                frame = aiLiveSilenceBuf; // صمت رقمي بدل صدى صوت المساعد
            }
        }
        const pcmBase64 = downsampleFloat32To16kPCMBase64(frame, inputSampleRate);
        if (!pcmBase64) return;
        try {
            aiLiveWs.send(JSON.stringify({
                realtimeInput: { audio: { data: pcmBase64, mimeType: 'audio/pcm;rate=16000' } }
            }));
        } catch (e2) {}
    };

    source.connect(aiLiveMicProcessor);
    // لازم نوصّل الـ processor بمخرج فعلي عشان onaudioprocess يتنادى أصلًا في المتصفحات المبنية
    // على Chromium — بنوصّله بـ gain صفر عشان المستخدم مايسمعش صدى صوته وهو بيتكلم
    const silentGain = aiLiveMicContext.createGain();
    silentGain.gain.value = 0;
    aiLiveMicProcessor.connect(silentGain);
    silentGain.connect(aiLiveMicContext.destination);
}

function stopAILiveMicCapture() {
    if (aiLiveMicProcessor) {
        try { aiLiveMicProcessor.disconnect(); } catch (e) {}
        aiLiveMicProcessor.onaudioprocess = null;
        aiLiveMicProcessor = null;
    }
    if (aiLiveMicContext) {
        try { aiLiveMicContext.close(); } catch (e) {}
        aiLiveMicContext = null;
    }
    if (aiLiveMicStream) {
        aiLiveMicStream.getTracks().forEach(t => t.stop());
        aiLiveMicStream = null;
    }
}

// بيحوّل عينات الميكروفون الخام (بمعدل الجهاز الطبيعي، غالبًا 44.1 أو 48kHz) لـ PCM16 بمعدل
// 16kHz المطلوب لـ Gemini Live، عن طريق تجميع بسيط (averaging) بدل ما نلقط عينة واحدة بس —
// ده بيقلل الضوضاء الناتجة عن التصغير (aliasing) مقارنة بالـ decimation المباشر
function downsampleFloat32To16kPCMBase64(input, inputSampleRate) {
    const targetRate = 16000;
    let samples;
    if (Math.round(inputSampleRate) === targetRate) {
        samples = input;
    } else {
        const ratio = inputSampleRate / targetRate;
        const newLength = Math.max(1, Math.round(input.length / ratio));
        samples = new Float32Array(newLength);
        let offsetInput = 0;
        for (let i = 0; i < newLength; i++) {
            const nextOffsetInput = Math.round((i + 1) * ratio);
            let accum = 0, count = 0;
            for (let j = offsetInput; j < nextOffsetInput && j < input.length; j++) { accum += input[j]; count++; }
            samples[i] = count ? accum / count : 0;
            offsetInput = nextOffsetInput;
        }
    }
    const pcm16 = new Int16Array(samples.length);
    for (let i = 0; i < samples.length; i++) {
        const s = Math.max(-1, Math.min(1, samples[i]));
        pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return arrayBufferToBase64AILive(pcm16.buffer);
}

function arrayBufferToBase64AILive(buffer) {
    let binary = '';
    const bytes = new Uint8Array(buffer);
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
        binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
}

function base64ToInt16ArrayAILive(base64) {
    const binary = atob(base64);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
    return new Int16Array(bytes.buffer);
}

// -------- تشغيل صوت رد المساعد (PCM 24kHz راجع من جوجل) بشكل متصل من غير فجوات --------
function playAILiveAudioChunk(base64) {
    if (window.__aiLiveHush) return; // المستخدم قال اسكت: نرمي صوت الرد الحالي
    const ctx = ensureAILivePlaybackContext();
    let pcm16;
    try { pcm16 = base64ToInt16ArrayAILive(base64); } catch (e) { return; }
    if (!pcm16.length) return;

    const buffer = ctx.createBuffer(1, pcm16.length, 24000);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < pcm16.length; i++) channel[i] = pcm16[i] / 0x8000;

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    if (!aiLiveAnalyser) { aiLiveAnalyser = ctx.createAnalyser(); aiLiveAnalyser.fftSize = 256; aiLiveAnalyser.connect(ctx.destination); }
    source.connect(aiLiveAnalyser);

    const now = ctx.currentTime;
    if (aiLiveNextPlayTime < now) aiLiveNextPlayTime = now + 0.06; // فاصل أمان صغير أول كل رد عشان الصوت ما يتقطعش
    source.start(aiLiveNextPlayTime);
    aiLiveNextPlayTime += buffer.duration;

    aiLiveActiveSources.push(source);
    source.onended = () => { aiLiveActiveSources = aiLiveActiveSources.filter(s => s !== source); };
}

// بتتنادى وقت المقاطعة (barge-in): بتوقف أي صوت متجدول للمساعد فورًا
function stopAILivePlayback() {
    aiLiveActiveSources.forEach(s => { try { s.stop(); } catch (e) {} });
    aiLiveActiveSources = [];
    if (aiLivePlaybackContext) aiLiveNextPlayTime = aiLivePlaybackContext.currentTime;
}

// -------- إنهاء المكالمة وتنظيف كل حاجة (ميكروفون، WebSocket، AudioContext) --------
function endAIVoiceCall() {
    if (!aiLiveCallActive) return;
    aiLiveCallActive = false;
    aiLiveCallSerial++;
    const quietCall = !!window.__coachQuiet; // مكالمة من جوه كارت سؤال: الشاشة تفضل مكانها

    clearTimeout(aiLiveSetupTimeoutId);
    stopAILiveCallTimer();
    stopAILiveStallWatchdog();
    aiLiveStallRetryCount = 0;

    // بنضيف أي كلام لسه في البافر (دور لسه ما خلصش) للشات قبل ما نقفل، عشان محدش يضيع
    flushAILiveInputTranscript();
    flushAILiveOutputTranscript();

    stopAILivePlayback();
    stopAILiveMicCapture();

    if (aiLiveWs) {
        try { aiLiveWs.close(); } catch (e) {}
        aiLiveWs = null;
    }
    if (aiLivePlaybackContext) {
        try { aiLivePlaybackContext.close(); } catch (e) {}
        aiLivePlaybackContext = null;
    }

    aiLiveCallMinimized = false;
    aiLiveMicMuted = false; aiLiveAnalyser = null; aiLiveReconnectWhenIdle = '';
    if (window.CoachCall) window.CoachCall.close();
    try { if (window.aiLiveCallEnded) window.aiLiveCallEnded(); } catch (e) {}

    persistAIChatState();
    if (!quietCall) renderAIAssistantView();
}


