/* pages/more/ai-coach/voice-input/voice-input.js — الإدخال الصوتي ملحوظة مهمة: Web Speech API (SpeechRecognition/webkitSpeechRecognition) مش متاحة أصلاً جوه Andr */
// -------- الإدخال الصوتي --------
// ملحوظة مهمة: Web Speech API (SpeechRecognition/webkitSpeechRecognition) مش متاحة أصلاً
// جوه Android WebView (بيشتغل بس في متصفح Chrome نفسه مش في WebView مضمّن جوه تطبيق) —
// ده سبب إن زرار الميكروفون كان مش شغال خالص جوه التطبيق. فبقينا نستخدم التعرف الصوتي
// الأصلي بتاع أندرويد (AndroidNative.startVoiceRecognition) لو التطبيق شغال جوه الـ WebView،
// وبنرجع لـ Web Speech API كـ fallback بس لو الصفحة اتفتحت في متصفح عادي بره التطبيق.
// ============================================================
// الميكروفون المستمر (🎙️ جنب زر المكالمة)
// - بيفضل شغال لحد ما إنت توقفه بإيدك (✓ تفريغ في خانة الكتابة / ✕ إلغاء)
// - النص بيظهر لحظيًا وإنت بتتكلم
// - ٣ محركات: gemini (لحظي ومتعدد اللغات، شغال حتى جوه الـ WebView)، web (Web Speech للمتصفح)،
//   native (التعرف الأصلي بتاع أندرويد، بيتعاد تشغيله تلقائيًا). لو واحد فشل بنحوّل للتاني.
// - عند ✓: Gemini بيصلّح الخلط (عربي + كلمات إنجليزي) والمعادلات المنطوقة، ومعاك زر "الأصلي" ترجع بيه.
// ============================================================
const AI_MIC_LANGS = [
    { id: 'auto',  label: '🌐 تلقائي (كل اللغات)' },
    { id: 'ar-EG', label: 'عربي (مصر)' },
    { id: 'ar-SA', label: 'عربي (فصحى)' },
    { id: 'en-US', label: 'English' },
    { id: 'fr-FR', label: 'Français' },
    { id: 'es-ES', label: 'Español' },
    { id: 'de-DE', label: 'Deutsch' },
    { id: 'tr-TR', label: 'Türkçe' },
    { id: 'ru-RU', label: 'Русский' }
];
const aiMic = {
    active: false, finishing: false, engine: null, tried: [],
    finalText: '', interim: '', buf: '',
    lang: 'auto', fixOn: true,
    startedAt: 0, timerId: null, rafId: 0, level: 0, levels: [],
    rec: null, restartTimer: null, errCount: 0,
    ws: null, wsReady: false, wsSetupTimer: null, quickCloses: 0, lastReadyAt: 0,
    stream: null, ctx: null, proc: null,
    genToken: 0, fixNoteTimer: null
};

function getAISpeechRecognitionCtor() {
    return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

// بيحدّث حالة "فيه نص متكتوب" على الشريط (مستخدم داخليًا بس)
function setAIBusy(v) {
    aiRequestInProgress = !!v;
    const row = document.getElementById('aiChatInputRow');
    if (row) row.classList.toggle('is-busy', aiRequestInProgress);
    try{updateAIThinkingButton()}catch(e){}
}

function stopAIResponse() {
    if (!aiRequestInProgress) return;
    aiUserStopped = true;
    if (aiCurrentAbort) { try { aiCurrentAbort.abort(); } catch (e) {} }
}

function handleAIStopped() {
    hideAITypingIndicator();
    if (aiPartialStreamText) {
        aiChatHistory.push({ role: 'model', parts: [{ text: aiPartialStreamText }] });
        aiPartialStreamText = '';
    }
    appendAIBubble('action', '⏹️ اتوقف الرد');
}

function updateAIChatInputRowState() {
    const row = document.getElementById('aiChatInputRow');
    const input = document.getElementById('aiChatInput');
    if (!row || !input) return;
    row.classList.toggle('has-text', input.value.trim().length > 0 || pendingAIImages.length > 0);
    row.classList.toggle('att-busy', aiAttachmentsBusy());
}

// -------- أدوات مساعدة --------
function aiMicJoin(a, b) {
    a = (a || '').trim(); b = (b || '').trim();
    return a && b ? a + ' ' + b : (a || b);
}
function aiMicFullText() { return aiMicJoin(aiMicJoin(aiMic.finalText, aiMic.buf), aiMic.interim); }
function aiMicCommitBuf() {
    if (aiMic.buf.trim()) aiMic.finalText = aiMicJoin(aiMic.finalText, aiMicQueuePolish(aiMic.buf));
    aiMic.buf = '';
}
function aiMicLoadPrefs() {
    try {
        const l = localStorage.getItem('app_ai_mic_lang');
        aiMic.lang = 'auto';
        aiMic.fixOn = true;
    } catch (e) {}
}

// -------- الواجهة (شريط التسجيل) --------
function aiMicBuildWave() {
    const wave = document.getElementById('aiRecWave');
    if (!wave || wave.childElementCount) return;
    for (let i = 0; i < 40; i++) { const b = document.createElement('i'); wave.appendChild(b); }
}
function aiMicPopulateLang() {
    const sel = document.getElementById('aiRecLang');
    if (!sel) return;
    if (!sel.options.length) {
        AI_MIC_LANGS.forEach(l => { const o = document.createElement('option'); o.value = l.id; o.textContent = l.label; sel.appendChild(o); });
    }
    sel.value = aiMic.lang;
    const fx = document.getElementById('aiRecFixBtn');
    if (fx) fx.classList.toggle('on', aiMic.fixOn);
}
function aiMicShowStrip(show) {
    const strip = document.getElementById('aiRecStrip');
    if (strip) strip.style.display = show ? 'flex' : 'none';
    const btn = document.getElementById('aiMicBtn');
    if (btn) btn.classList.toggle('recording', !!show);
    const bar = document.getElementById('aiChatBottomBar');
    if (bar) bar.classList.toggle('recording', !!show);
    if (!show && strip) strip.classList.remove('opts');
    aiIsRecording = !!show;
}
function aiMicRender() {
    const el = document.getElementById('aiRecText');
    if (!el) return;
    const t = aiMicFullText();
    el.textContent = aiBidiIso(t);
    el.classList.toggle('empty', !t);
    el.scrollTop = el.scrollHeight;
}
function aiMicSetStatus(text) {
    const el = document.getElementById('aiRecStatus');
    if (!el) return;
    if (text === undefined) {
        const names = { gemini: 'Gemini', web: 'المتصفح', native: 'أندرويد' };
        text = aiMic.finishing ? 'بينهي…' : (aiMic.engine === 'gemini' && !aiMic.wsReady ? 'بيتصل…' : (names[aiMic.engine] || ''));
    }
    el.textContent = text;
}
function aiMicTick() {
    const el = document.getElementById('aiRecTimer');
    if (!el || !aiMic.startedAt) return;
    const s = Math.floor((Date.now() - aiMic.startedAt) / 1000);
    el.textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}
function aiMicFrame() {
    if (!aiMic.active) return;
    const wave = document.getElementById('aiRecWave');
    aiMic.level *= 0.9;
    const lvl = Math.min(1, aiMic.level);
    aiMic.levels.push(lvl);
    if (aiMic.levels.length > 40) aiMic.levels.shift();
    if (wave) {
        const bars = wave.children;
        const off = 40 - aiMic.levels.length;
        for (let i = 0; i < bars.length; i++) {
            const v = i >= off ? aiMic.levels[i - off] : 0;
            bars[i].style.height = (3 + v * 24) + 'px';
        }
    }
    aiMic.rafId = requestAnimationFrame(aiMicFrame);
}

// -------- الدخول الرئيسي: زرار 🎙️ --------
function toggleAIVoiceInput() {
    if (aiMic.active) { aiMicConfirm(); return; }
    if (aiMic.fixing) return;
    if (aiLiveCallActive) { toggleAIVoiceCallMute(); return; }
    aiMicLoadPrefs();
    aiMic.tried = [];
    const engine = aiMicPickEngine();
    if (!engine) { showToast('التسجيل الصوتي مش مدعوم على الجهاز ده ⚠️'); return; }

    const go = () => aiMicStart(engine);
    // جوه تطبيق الأندرويد لازم إذن الميكروفون الحقيقي من النظام قبل ما نجرب، وإلا الطلب هيترفض بصمت
    if (window.AndroidNative && typeof AndroidNative.hasMicPermission === 'function') {
        if (!AndroidNative.hasMicPermission()) {
            window.onAndroidMicPermissionResult = function (granted) {
                if (granted) { go(); }
                else { showToast('محتاجين إذن الميكروفون عشان تقدر تتكلم 🎙️⚠️'); }
            };
            AndroidNative.requestMicPermission();
            return;
        }
    }
    go();
}

function aiMicEngineAvailable(e) {
    if (e === 'gemini') return !!getEffectiveAIApiKey() && navigator.onLine !== false && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    if (e === 'web') return !!getAISpeechRecognitionCtor();
    if (e === 'native') return !!(window.AndroidNative && typeof AndroidNative.startVoiceRecognition === 'function');
    return false;
}
function aiMicPickEngine() {
    // "تلقائي" = Gemini أولًا (بيفهم كل اللغات وبيخلطها). لغة محددة = Web Speech أولًا لو متاح.
    // Gemini أولًا: تفريغ لحظي متعدد اللغات + بنسجّل الصوت عشان المرحلة النهائية بالصوت نفسه (من غير تكرار). Web Speech وأندرويد احتياطي لو Gemini مش متاح.
    const order = ['gemini', 'web', 'native'];
    return order.find(e => aiMic.tried.indexOf(e) === -1 && aiMicEngineAvailable(e)) || null;
}

function aiMicStart(engine) {
    clearTimeout(aiMic.fixNoteTimer);
    const note = document.getElementById('aiRecNote'); if (note) note.style.display = 'none';
    aiMic.active = true; aiMic.finishing = false;
    aiMic.finalText = ''; aiMic.interim = ''; aiMic.buf = '';
    aiMic.levels = []; aiMic.level = 0; aiMic.errCount = 0;
    aiMic.segs = []; aiMic.lastChunkAt = 0; aiMic.sid = (aiMic.sid || 0) + 1;
    aiMic.unsure = false; aiMic.sendAfter = false; aiMic.sendCtl = null; aiMicSendUi(false);
    aiMic.startedAt = Date.now();
    aiMicBuildWave(); aiMicPopulateLang(); aiMicShowStrip(true); aiMicRender(); aiMicTick();
    clearInterval(aiMic.timerId); aiMic.timerId = setInterval(aiMicTick, 1000);
    cancelAnimationFrame(aiMic.rafId); aiMic.rafId = requestAnimationFrame(aiMicFrame);
    aiMicRunEngine(engine);
}
function aiMicRunEngine(engine) {
    aiMic.engine = engine;
    if (aiMic.tried.indexOf(engine) === -1) aiMic.tried.push(engine);
    aiMic.genToken++;
    aiMicSetStatus();
    if (engine === 'web') aiMicStartWeb();
    else if (engine === 'native') aiMicStartNative();
    else aiMicStartGemini();
}
function aiMicStopEngine() {
    aiMic.genToken++;
    clearTimeout(aiMic.restartTimer); aiMic.restartTimer = null;
    clearTimeout(aiMic.wsSetupTimer); aiMic.wsSetupTimer = null;
    if (aiMic.rec) { const r = aiMic.rec; aiMic.rec = null; try { r.onend = null; r.onresult = null; r.onerror = null; r.abort ? r.abort() : r.stop(); } catch (e) {} }
    if (aiMic.engine === 'native') { try { AndroidNative.stopVoiceRecognition(); } catch (e) {} }
    if (aiMic.ws) { const w = aiMic.ws; aiMic.ws = null; try { w.onclose = null; w.close(); } catch (e) {} }
    aiMic.wsReady = false;
    aiMicStopCapture();
}
// محرك فشل: نحوّل لمحرك تاني لو متاح، وإلا نوقف ونحفظ اللي اتكتب
function aiMicEngineFailed(reason) {
    if (!aiMic.active) return;
    aiMic.unsure = true;
    aiMicCommitBuf();
    aiMic.finalText = aiMicJoin(aiMic.finalText, aiMic.interim); aiMic.interim = '';
    aiMicStopEngine();
    const next = aiMicPickEngine();
    if (next) {
        showToast((reason || 'المحرك الحالي فشل') + ' — حوّلت لطريقة تانية 🔄');
        aiMicRender();
        aiMicRunEngine(next);
        return;
    }
    showToast((reason || 'التسجيل وقف') + ' ⚠️');
    aiMic.sendAfter = false;
    aiMicFinalize(true);
}
function aiMicSetLang(v) {
    if (!AI_MIC_LANGS.some(x => x.id === v)) return;
    aiMic.lang = v;
    try { localStorage.setItem('app_ai_mic_lang', v); } catch (e) {}
    if (!aiMic.active || aiMic.finishing) return;
    aiMicCommitBuf();
    aiMic.finalText = aiMicJoin(aiMic.finalText, aiMic.interim); aiMic.interim = '';
    aiMicStopEngine();
    aiMic.tried = []; aiMic.errCount = 0;
    const e = aiMicPickEngine();
    if (!e) { showToast('مفيش محرك متاح للغة دي ⚠️'); aiMicFinalize(true); return; }
    aiMicRender();
    aiMicRunEngine(e);
}
function aiMicToggleFix() {
    aiMic.fixOn = !aiMic.fixOn;
    try { localStorage.setItem('app_ai_mic_fix', aiMic.fixOn ? '1' : '0'); } catch (e) {}
    const fx = document.getElementById('aiRecFixBtn'); if (fx) fx.classList.toggle('on', aiMic.fixOn);
    showToast(aiMic.fixOn ? '✨ التصحيح بعد التفريغ شغال' : 'التصحيح بعد التفريغ اتقفل');
}

// -------- المحرك 1: Web Speech (متصفح) --------
function aiMicStartWeb() {
    const Ctor = getAISpeechRecognitionCtor();
    if (!Ctor) { aiMicEngineFailed('Web Speech مش متاح'); return; }
    const rec = new Ctor();
    aiMic.rec = rec;
    const base = aiMic.finalText; // الكلام اللي اتثبّت قبل جلسة التعرف دي
    rec.lang = aiMic.lang === 'auto' ? 'ar-EG' : aiMic.lang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.onresult = (ev) => {
        if (aiMic.rec !== rec) return;
        // بنبني نص الجلسة من القايمة كاملة كل مرة (مش بالتراكم): لو المتصفح رجّع نفس النتيجة تاني
        // أو نتيجة تراكمية (مشكلة معروفة في كروم أندرويد) الكلام ما يتكررش
        const items = [];
        for (let i = 0; i < ev.results.length; i++) {
            const r = ev.results[i];
            items.push({ t: (r[0] && r[0].transcript) || '', final: !!r.isFinal });
        }
        const col = aiMicCollapse(items);
        aiMic.finalText = aiMicJoin(base, col.finalText);
        aiMic.interim = col.interim;
        aiMic.errCount = 0; aiMic.level = 0.9;
        aiMicRender();
    };
    rec.onerror = (ev) => {
        if (aiMic.rec !== rec) return;
        const e = ev && ev.error;
        if (e === 'no-speech' || e === 'aborted') return;
        if (e === 'not-allowed' || e === 'service-not-allowed') { aiMicEngineFailed('محتاجين إذن الميكروفون'); return; }
        if (++aiMic.errCount > 4) aiMicEngineFailed('تعذر التعرف على الصوت');
    };
    rec.onend = () => {
        if (aiMic.rec !== rec) return;
        aiMic.rec = null;
        if (!aiMic.active || aiMic.engine !== 'web' || aiMic.finishing) return;
        aiMic.finalText = aiMicJoin(aiMic.finalText, aiMic.interim); aiMic.interim = ''; aiMicRender();
        // المتصفح بيقفل لوحده بعد فترة سكوت — بنشغّله تاني فورًا عشان يفضل شغال لحد ما إنت توقفه
        aiMic.restartTimer = setTimeout(() => { if (aiMic.active && aiMic.engine === 'web') aiMicStartWeb(); }, 200);
    };
    try { rec.start(); } catch (e) { aiMicEngineFailed('تعذر بدء التسجيل الصوتي'); }
}

// -------- المحرك 2: التعرف الأصلي بتاع أندرويد (جملة جملة، بيتعاد تشغيله تلقائيًا) --------
function aiMicStartNative() {
    const token = aiMic.genToken;
    window.onAndroidVoiceStart = function () {};
    window.onAndroidVoiceResult = function (transcript) {
        if (!aiMic.active || aiMic.engine !== 'native' || aiMic.genToken !== token) return;
        if (transcript) {
            const nowMs = Date.now();
            if (aiMic._lastNative === transcript && nowMs - (aiMic._lastNativeAt || 0) < 1000) return; // نفس النتيجة اتبعتت مرتين ورا بعض
            aiMic._lastNative = transcript; aiMic._lastNativeAt = nowMs;
            aiMic.finalText = aiMicJoin(aiMic.finalText, transcript); aiMic.errCount = 0; aiMic.level = 0.9; aiMicRender();
        }
    };
    window.onAndroidVoiceError = function (code) {
        if (!aiMic.active || aiMic.engine !== 'native' || aiMic.genToken !== token) return;
        if (code === 'no-speech' || code === 'aborted') return;
        if (++aiMic.errCount > 4) aiMicEngineFailed('تعذر التعرف على الصوت');
    };
    window.onAndroidVoiceEnd = function () {
        if (!aiMic.active || aiMic.engine !== 'native' || aiMic.genToken !== token || aiMic.finishing) return;
        aiMic.restartTimer = setTimeout(() => {
            if (!aiMic.active || aiMic.engine !== 'native' || aiMic.genToken !== token) return;
            try { AndroidNative.startVoiceRecognition(); } catch (e) { aiMicEngineFailed('تعذر إعادة التسجيل'); }
        }, 200);
    };
    try { AndroidNative.startVoiceRecognition(); } catch (e) { aiMicEngineFailed('تعذر بدء التسجيل الصوتي'); }
}

// -------- المحرك 3: Gemini Live (تفريغ لحظي متعدد اللغات من الميكروفون المباشر) --------
const AI_MIC_GEMINI_INSTRUCTION = 'إنت مفرّغ صوتي صامت. مهمتك الوحيدة إنك تسمع بس. ما تردّش على أي حاجة ولا تتكلم أبدًا مهما سمعت.';
function aiMicStartGemini() {
    aiMic.quickCloses = 0;
    aiMicGeminiConnect(0);
    aiMicStartCapture();
}
function aiMicGeminiConnect(attempt) {
    if (!aiMic.active || aiMic.engine !== 'gemini') return;
    const token = aiMic.genToken;
    const ctx = consumeActiveAIKeyContext();
    if (!ctx.key) { aiMicEngineFailed('كل مفاتيح Gemini استهلكت حصتها'); return; }
    let ws;
    try { ws = new WebSocket(AI_LIVE_WS_URL + '?key=' + encodeURIComponent(ctx.key)); }
    catch (e) { aiMicGeminiRetry(ctx, attempt, 'تعذر الاتصال'); return; }
    aiMic.ws = ws; aiMic.wsReady = false; aiMicSetStatus();
    try { ws.binaryType = 'arraybuffer'; } catch (e) {}
    clearTimeout(aiMic.wsSetupTimer);
    aiMic.wsSetupTimer = setTimeout(() => {
        if (aiMic.ws !== ws || aiMic.genToken !== token) return;
        aiMic.ws = null; try { ws.onclose = null; ws.close(); } catch (e) {}
        aiMicGeminiRetry(ctx, attempt, 'Gemini مردش في الوقت المتوقع');
    }, AI_LIVE_SETUP_TIMEOUT_MS);

    ws.onopen = () => {
        if (aiMic.ws !== ws) return;
        try {
            ws.send(JSON.stringify({ setup: {
                model: 'models/' + AI_LIVE_MODEL,
                generationConfig: { responseModalities: ['AUDIO'] },
                systemInstruction: { parts: [{ text: AI_MIC_GEMINI_INSTRUCTION }] },
                inputAudioTranscription: {}
            } }));
        } catch (e) {}
    };
    ws.onmessage = async (event) => {
        if (aiMic.ws !== ws || aiMic.genToken !== token) return;
        let msg;
        try { msg = JSON.parse(await aiLiveWsDataToText(event.data)); } catch (e) { return; }
        if (aiMic.ws !== ws || aiMic.genToken !== token) return;
        if (msg.error) {
            clearTimeout(aiMic.wsSetupTimer);
            aiMic.ws = null; try { ws.onclose = null; ws.close(); } catch (e) {}
            aiMicGeminiRetry(ctx, attempt, msg.error.message || 'السيرفر رجّع خطأ', msg.error);
            return;
        }
        if (msg.setupComplete) {
            clearTimeout(aiMic.wsSetupTimer);
            aiMic.wsReady = true; aiMic.lastReadyAt = Date.now();
            bumpAIUsageCount(ctx);
            aiMicSetStatus();
            return;
        }
        const c = msg.serverContent;
        if (!c) return;
        if (c.inputTranscription && typeof c.inputTranscription.text === 'string') {
            aiMic.lastChunkAt = Date.now(); aiMicGeminiAppend(c.inputTranscription.text); aiMic.level = 0.9; aiMicRender();
        }
        // نهاية دور = نثبّت اللي اتكتب ونبدأ مقطع جديد
        if (c.turnComplete || c.generationComplete || c.outputTranscription) { if (aiMic.finishing && !aiMic.turnDoneAt) aiMic.turnDoneAt = Date.now(); aiMicCommitBuf(); aiMicRender(); }
    };
    ws.onerror = () => {};
    ws.onclose = () => {
        if (aiMic.ws !== ws) return;
        clearTimeout(aiMic.wsSetupTimer);
        const wasReady = aiMic.wsReady;
        aiMic.ws = null; aiMic.wsReady = false;
        aiMicCommitBuf(); aiMicRender(); aiMicSetStatus();
        if (!aiMic.active || aiMic.engine !== 'gemini' || aiMic.finishing) return;
        if (!wasReady) { aiMicGeminiRetry(ctx, attempt, 'اتقفل الاتصال قبل ما يبدأ'); return; }
        // اتصال Live بيقفل كل فترة (حدّ الجلسة) — بنعيد الاتصال تلقائيًا من غير ما نوقف الميكروفون
        if (Date.now() - aiMic.lastReadyAt < 4000) aiMic.quickCloses++; else aiMic.quickCloses = 0;
        if (aiMic.quickCloses > 3) { aiMicEngineFailed('اتصال Gemini بيقفل باستمرار'); return; }
        setTimeout(() => aiMicGeminiConnect(0), 300);
    };
}
function aiMicGeminiRetry(ctx, attempt, reason, errObj) {
    if (!aiMic.active || aiMic.engine !== 'gemini') return;
    const detail = JSON.stringify(errObj || {}).toLowerCase();
    const quota = detail.includes('resource_exhausted') || detail.includes('quota') || detail.includes('429') || detail.includes('permission_denied') || detail.includes('api key not valid');
    if (ctx.isDefault && ctx.index !== -1) {
        if (quota) markDefaultKeyExhaustedToday(ctx.index);
        if (attempt < AI_DEFAULT_KEYS_B64.length - 1) { aiMicGeminiConnect(attempt + 1); return; }
    } else if (!ctx.isDefault && attempt < 2) {
        setTimeout(() => aiMicGeminiConnect(attempt + 1), 1500 * (attempt + 1));
        return;
    }
    aiMicEngineFailed(reason);
}
async function aiMicStartCapture() {
    const token = aiMic.genToken;
    let stream;
    try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
    } catch (e) {
        if (aiMic.active && aiMic.genToken === token) aiMicEngineFailed('تعذر فتح الميكروفون');
        return;
    }
    if (!aiMic.active || aiMic.genToken !== token) { stream.getTracks().forEach(t => t.stop()); return; }
    aiMic.stream = stream;
    stream.getTracks().forEach(t => t.addEventListener('ended', () => { if (aiMic.active && aiMic.stream === stream && !aiMic.finishing) aiMicEngineFailed('الميكروفون اتقفل'); }));
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    aiMic.ctx = new AudioCtor();
    const source = aiMic.ctx.createMediaStreamSource(stream);
    const proc = aiMic.ctx.createScriptProcessor(4096, 1, 1);
    aiMic.proc = proc;
    const rate = aiMic.ctx.sampleRate;
    proc.onaudioprocess = (e) => {
        if (!aiMic.active) return;
        const input = e.inputBuffer.getChannelData(0);
        let sum = 0;
        for (let i = 0; i < input.length; i += 8) sum += input[i] * input[i];
        const rms = Math.sqrt(sum / (input.length / 8));
        aiMic.level = Math.max(aiMic.level, Math.min(1, rms * 9));
        const ws = aiMic.ws;
        if (!aiMic.wsReady || !ws || ws.readyState !== WebSocket.OPEN) return;
        const pcm = downsampleFloat32To16kPCMBase64(input, rate);
        if (!pcm) return;
        try { ws.send(JSON.stringify({ realtimeInput: { audio: { data: pcm, mimeType: 'audio/pcm;rate=16000' } } })); } catch (e2) {}
    };
    source.connect(proc);
    const mute = aiMic.ctx.createGain(); mute.gain.value = 0;
    proc.connect(mute); mute.connect(aiMic.ctx.destination);
}
function aiMicStopCapture() {
    if (aiMic.proc) { try { aiMic.proc.disconnect(); } catch (e) {} aiMic.proc.onaudioprocess = null; aiMic.proc = null; }
    if (aiMic.ctx) { try { aiMic.ctx.close(); } catch (e) {} aiMic.ctx = null; }
    if (aiMic.stream) { aiMic.stream.getTracks().forEach(t => t.stop()); aiMic.stream = null; }
}

// -------- الإنهاء: ✕ إلغاء / ✓ تفريغ في خانة الكتابة --------
function aiMicTeardown() {
    aiMicStopEngine();
    aiMic.active = false; aiMic.finishing = false; aiMic.engine = null;
    clearInterval(aiMic.timerId); aiMic.timerId = null;
    cancelAnimationFrame(aiMic.rafId);
    aiMicShowStrip(false);
}
window.addEventListener('offline', () => {
    if (!aiMic || !aiMic.active) return;
    aiMic.unsure = true;
    try { showToast('النت قطع 📡 — اللي اتفرّغ لحد دلوقتي محفوظ'); } catch (e) {}
});
function aiMicSendUi(on) {
    const strip = document.getElementById('aiRecStrip'); if (!strip) return;
    strip.classList.toggle('sending', !!on);
    const b = strip.querySelector('.ai-rec-send');
    if (b) { b.setAttribute('aria-busy', on ? 'true' : 'false'); b.title = on ? 'بيتفرّغ ويتبعت… اضغط لإيقاف الإرسال التلقائي' : 'تفريغ الكلام وإرساله للمساعد فورًا'; }
}
function aiMicSendNow() {
    // ↑ = يفرّغ ويبعت للمساعد أول ما التفريغ يخلص (الزرار بيلف لحد ما يتبعت). ضغطة تانية وهو بيلف = يوقف الإرسال التلقائي ويسيب النص في الخانة
    if (aiMic.sendCtl) { aiMic.sendCtl.cancel(); return; }
    if (!aiMic.active) return;
    if (aiMic.finishing) { aiMic.sendAfter = !aiMic.sendAfter; aiMicSendUi(aiMic.sendAfter); return; }
    aiMic.sendAfter = true;
    aiMicSendUi(true);
    aiMicConfirm();
}
function aiMicCancel() {
    if (!aiMic.active) return;
    aiMic.sendAfter = false;
    aiMicTeardown();
    aiMic.finalText = ''; aiMic.interim = ''; aiMic.buf = '';
}
function aiMicConfirm() {
    if (!aiMic.active || aiMic.finishing) return;
    if (aiMic.engine === 'gemini' && aiMic.wsReady && aiMic.ws) {
        // نقفل الميكروفون ونبعت نهاية الصوت، ونستنى لحظة عشان آخر كلمات التفريغ توصل قبل ما نقفل
        aiMic.finishing = true; aiMicSetStatus();
        aiMicStopCapture();
        try { aiMic.ws.send(JSON.stringify({ realtimeInput: { audioStreamEnd: true } })); } catch (e) {}
        // ■ بيفرّغ لما التفريغ يخلص فعلًا، مش بوقت ثابت:
        // - لو آخر كلام وصل من زمان قبل ما تدوس (أكتر من 1.2 ثانية) يبقى مفيش حاجة في الطريق → فورًا
        // - لو لسه بيوصل كلام أو لسه ما وصلش حاجة → نستنى سكوت قصير بعد آخر جزء أو إشارة نهاية الدور من Gemini
        // - السقف 8 ثواني للانهيار/التعليق بس، مش بيقطع كلام وهو بيوصل (كل جزء جديد بيعيد العد)
        const t0 = Date.now(); aiMic.turnDoneAt = 0;
        const tick = () => {
            if (!aiMic.active) return;
            const now = Date.now(), lc = aiMic.lastChunkAt || 0;
            if (!aiMic.ws && navigator.onLine === false) aiMic.unsure = true;
            const need = lc ? ((t0 - lc) > 1200 ? 0 : 500) : 900;
            const sinceLast = now - Math.max(lc, t0);
            const turnDone = aiMic.turnDoneAt && now - aiMic.turnDoneAt >= 100 && now - lc >= 100;
            if (now - t0 >= 120 && (!aiMic.ws || turnDone || sinceLast >= need) || now - t0 > 8000) { if (now - t0 > 8000) aiMic.unsure = true; aiMicFinalize(false); } else setTimeout(tick, 60);
        };
        setTimeout(tick, 60);
        return;
    }
    aiMicFinalize(false);
}
function aiMicFinalize(noFix) {
    if (!aiMic.active) return;
    aiMicCommitBuf();
    const text = aiMicJoin(aiMic.finalText, aiMic.interim);
    const sendNow = !!aiMic.sendAfter; aiMic.sendAfter = false;
    const segs = aiMic.segs; aiMic.segs = [];
    aiMicTeardown();
    aiMic.finalText = ''; aiMic.interim = ''; aiMic.buf = '';
    if (!text) { aiMicSendUi(false); showToast('مسمعتش حاجة 🎙️'); return; }
    const input = document.getElementById('aiChatInput');
    if (!input) return;
    const pend = segs.filter(x => x.state === 'pending');
    const waitPending = (cap) => pend.length ? Promise.race([Promise.all(pend.map(x => x.p)), new Promise(r => setTimeout(r, cap))]) : Promise.resolve();
    if (sendNow) {
        // الزرار يفضل بيلف لحد ما آخر جملة تتنسّق، وبعدها يتبعت. أي حاجة غير طبيعية = النص يفضل في الخانة من غير إرسال
        const unsure = !!aiMic.unsure;
        const myTok = aiChatSessionToken, myConv = aiActiveConvId;
        const sbar = document.getElementById('aiChatBottomBar'), sstrip = document.getElementById('aiRecStrip'), sbox = document.getElementById('aiRecText');
        if (pend.length && sstrip && sbox) {
            sbox.textContent = aiBidiIso(text); sbox.classList.remove('empty');
            sstrip.style.display = 'flex'; aiMicSendUi(true);
            if (sbar) sbar.classList.add('recording');
        }
        aiMic.fixing = true;
        const ctl = { done: false, cancelled: false };
        const finish = () => {
            if (ctl.done) return; ctl.done = true; aiMic.sendCtl = null; aiMic.fixing = false;
            if (sstrip) { aiMicSendUi(false); sstrip.style.display = 'none'; }
            if (sbar) sbar.classList.remove('recording');
            let sendText = aiMicApplySegs(text, segs);
            if (!segs.length) { try { sendText = AI_DICT_RULES.apply(sendText).text; } catch (e) {} }
            input.value = (input.value ? input.value + ' ' : '') + aiBidiIso(sendText);
            updateAIChatInputRowState();
            const keep = (msg) => { showToast(msg); try { input.focus(); } catch (e) {} };
            if (ctl.cancelled) return keep('اتوقف الإرسال التلقائي ✋ — النص في الخانة');
            if (unsure) return keep('التفريغ ما اتأكدش (النت أو الميكروفون) ⚠️ — راجع النص وابعته');
            if (navigator.onLine === false) return keep('مفيش نت 📡 — النص في الخانة، ابعته لما النت يرجع');
            if (aiChatSessionToken !== myTok || aiActiveConvId !== myConv) return keep('المحادثة اتغيّرت — النص في الخانة');
            if (aiRequestInProgress) return keep('المساعد لسه بيرد — النص في الخانة، ابعته بعد ما يخلّص');
            try { sendAIChatMessage(); } catch (e) { return keep('تعذر الإرسال ⚠️ — النص في الخانة'); }
            // sendAIChatMessage بيفضّي الخانة فورًا لو ابتدى الإرسال فعلًا؛ لو لسه فيها نص يبقى اتمنع (مفتاح/مرفقات بترفع)
            if (input.value.trim()) keep('الإرسال ما تمّش — النص في الخانة');
        };
        ctl.cancel = () => { ctl.cancelled = true; finish(); };
        aiMic.sendCtl = ctl;
        waitPending(6500).catch(() => {}).then(finish);
        return;
    }
    const strip = document.getElementById('aiRecStrip'), bar = document.getElementById('aiChatBottomBar'), box = document.getElementById('aiRecText');
    if ((pend.length || (!segs.length && !noFix)) && strip && box) {
        box.textContent = text; box.classList.remove('empty');
        strip.style.display = 'flex'; strip.classList.add('fixing');
        if (bar) bar.classList.add('recording');
    }
    aiMic.fixing = true;
    const done = (finalText, original, failed) => {
        aiMic.fixing = false;
        if (strip) { strip.classList.remove('fixing'); strip.style.display = 'none'; }
        if (bar) bar.classList.remove('recording');
        if (!finalText) { showToast('مسمعتش حاجة 🎙️'); return; }
        input.value = (input.value ? input.value + ' ' : '') + aiBidiIso(finalText);
        updateAIChatInputRowState();
        if (failed && getEffectiveAIApiKey() && navigator.onLine !== false) aiMicSetNote('التصحيح الذكي مجاش' + (finalText !== original ? ' — اتطبّقت القواعد بس' : ' — النص زي ما اتفرّغ') + '، راجعه قبل ما تبعت', finalText !== original, original, finalText);
        else if (original && finalText !== original) aiMicSetNote('✨ اتصلّحت الصياغة', true, original, finalText);
    };
    if (noFix) { done(text, ''); return; }
    if (segs.length) {
        waitPending(6500).catch(() => {}).then(() => { done(aiMicApplySegs(text, segs), text, false); });
        return;
    }
    const ruledNow = AI_DICT_RULES.apply(text).text;
    Promise.race([AI_DICT.run(text), new Promise(r => setTimeout(() => r(null), 10000))])
        .catch(() => null)
        .then(res => { done(res && res.final ? res.final : ruledNow, text, !(res && res.llmOk)); });
}

// -------- التصحيح بـ Gemini بعد ✓ (خلط لغات + معادلات) --------
function aiMicSetNote(html, withUndo, original, fixed) {
    const note = document.getElementById('aiRecNote');
    if (!note) return;
    clearTimeout(aiMic.fixNoteTimer);
    note.textContent = '';
    const span = document.createElement('span'); span.textContent = html; note.appendChild(span);
    if (withUndo) {
        const b = document.createElement('button'); b.type = 'button'; b.textContent = '↩︎ الأصلي';
        b.onclick = () => {
            const inp = document.getElementById('aiChatInput');
            if (inp && inp.value.indexOf(fixed) !== -1) { inp.value = inp.value.replace(fixed, original); updateAIChatInputRowState(); }
            note.style.display = 'none';
        };
        note.appendChild(b);
    }
    note.style.display = 'flex';
    aiMic.fixNoteTimer = setTimeout(() => { note.style.display = 'none'; }, withUndo ? 14000 : 3500);
}
async function aiMicFixCompute(original, raw) {
    if (!getEffectiveAIApiKey() || navigator.onLine === false) return '';
    const rawLine = (raw && raw !== original) ? ('\n\nالتفريغ الخام قبل القواعد (للمرجعية بس):\n' + raw) : '';
    const prompt = 'أنت مصحّح لتفريغ كلام منطوق. النص اللي تحت طالع من محرك تحويل صوت لكتابة (عربي مصري غالبًا، وممكن فيه كلمات إنجليزي أو لغات تانية). ' +
        'صحّحه بالقواعد دي:\n' +
        '1) استنتج الكلمة المقصودة من سياق الجملة كاملة لو المحرك سمعها غلط، واكتب أسماء المنتجات والشركات والمصطلحات التقنية بصيغتها الرسمية بحروف لاتينية (Claude, ChatGPT, Gemini, JavaScript...) بس لو متأكد من السياق.\n' +
        '2) ماتبدّلش كلمة صح لمجرد إن نطقها شبه مصطلح معروف (مثلًا "كود" معناها code مش Claude، و"كلود" ممكن تبقى اسم شخص).\n' +
        '3) الكلام الرياضي حوّله لرموز (1 + 1، 5 − 2، x²، √9، =) بس لما السياق رياضي بوضوح. الكلمة العادية مش بتتحول لرمز، و"يساوي" في كلام عادي تفضل كلمة.\n' +
        '4) في الكلام البرمجي اكتب الرموز والمصطلحات بشكلها الصحيح بس لو لغة البرمجة والمقصود واضحين.\n' +
        '5) حافظ على اللغة الأصلية وماتترجمش، والعامية المصرية تفضل عامية، وماتحذفش تفاصيل. بس لو فيه تكرار واضح ناتج عن خطأ في التفريغ (نفس الجملة بتتكرر كنسخ متراكمة، زي \"السلام السلام عليكم السلام عليكم ورحمة الله\") اشيله واكتب الجملة مرة واحدة، وسيب التكرار اللي المتكلم قاله بقصد.\n' +
        '6) لو فيه أكتر من تفسير ومش متأكد، سيب الكلمة زي ما هي (الأقرب للنطق) ماتخمّنش.\n' +
        '7) ماتضيفش معلومات أو أوامر ماتقالتش، وماتردّش على الكلام، وماتشرحش. صحّح الأخطاء الإملائية والترقيم بس.\n' +
        'رجّع النص النهائي المصحّح بس، من غير أي شرح أو علامات اقتباس.\n\nالنص:\n' + original + rawLine;
    let fixed = '';
    for (let attempt = 0; attempt < 3 && !fixed; attempt++) {
        const ctx = consumeActiveAIKeyContext();
        if (!ctx.key) break;
        const ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
        const to = setTimeout(() => { try { ctrl && ctrl.abort(); } catch (e) {} }, 8000);
        try {
            const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + (window.__aiModelOverride || AI_MODEL) + ':generateContent', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'x-goog-api-key': ctx.key },
                body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: 0.1 } }),
                signal: ctrl ? ctrl.signal : undefined
            });
            clearTimeout(to);
            if (res.ok) {
                const j = await res.json();
                const parts = (((j.candidates || [])[0] || {}).content || {}).parts || [];
                fixed = parts.map(p => p.text || '').join('').trim();
                bumpAIUsageCount(ctx);
            } else if ((res.status === 401 || res.status === 403 || res.status === 429) && ctx.isDefault && ctx.index !== -1 && !(window.aiGwStop && window.aiGwStop(res))) {
                if (res.status !== 429) markDefaultKeyExhaustedToday(ctx.index);
                continue;
            } else break;
        } catch (e) { clearTimeout(to); break; }
    }
    if (!fixed || fixed.length > original.length * 3 + 60 || fixed.length < original.length * 0.4) return '';
    return fixed;
}

async function aiMicFixText(original) {
    if (!getEffectiveAIApiKey() || navigator.onLine === false) return;
    aiMicSetNote('✨ بيصلّح الصياغة…', false);
    const prompt = 'ده نص مفرّغ من كلام منطوق، ممكن يكون عربي مصري فيه كلمات إنجليزي أو لغات تانية جواه. صلّحه كده: ' +
        'اكتب الكلمات والمصطلحات الإنجليزية/الأجنبية بحروفها اللاتينية الصحيحة، وصلّح أخطاء الإملاء والتفريغ الواضحة، وحط علامات الترقيم. ' +
        'والمعادلات والقوانين اللي اتنطقت حوّلها لرموز رياضية (مثلًا "إكس تربيع زائد اتنين" تبقى x² + 2) بس لو واضحة، ولو مش واضحة سيبها زي ما هي. ' +
        'حافظ على اللهجة المصرية وأسلوب المتكلم زي ما هو، وماتحوّلش العامية لفصحى. ماتحذفش التكرار أو التفاصيل حتى لو شكلها زيادة. ' +
        'ماتضيفش أوامر أو معلومات ماتقالتش. ولو في عبارة مش واضحة وفيها شك حقيقي سيبها زي ما اتفرّغت. ' +
        'ممنوع تغيّر المعنى أو تترجم أو تردّ على الكلام. رجّع النص المصلّح بس من غير أي شرح أو علامات اقتباس.\n\nالنص:\n' + original;
    let fixed = '';
    for (let attempt = 0; attempt < 3 && !fixed; attempt++) {
        const ctx = consumeActiveAIKeyContext();
        if (!ctx.key) break;
        const ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
        const to = setTimeout(() => { try { ctrl && ctrl.abort(); } catch (e) {} }, 20000);
        try {
            const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + (window.__aiModelOverride || AI_MODEL) + ':generateContent', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'x-goog-api-key': ctx.key },
                body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: 0.1 } }),
                signal: ctrl ? ctrl.signal : undefined
            });
            clearTimeout(to);
            if (res.ok) {
                const j = await res.json();
                const parts = (((j.candidates || [])[0] || {}).content || {}).parts || [];
                fixed = parts.map(p => p.text || '').join('').trim();
                bumpAIUsageCount(ctx);
            } else if ((res.status === 401 || res.status === 403 || res.status === 429) && ctx.isDefault && ctx.index !== -1 && !(window.aiGwStop && window.aiGwStop(res))) {
                if (res.status !== 429) markDefaultKeyExhaustedToday(ctx.index);
                continue;
            } else break;
        } catch (e) { clearTimeout(to); break; }
    }
    // حماية: لو الرد فاضي أو شكله اتغيّر جامد (هلوسة) نسيب النص الأصلي
    if (!fixed || fixed.length > original.length * 3 + 60 || fixed.length < original.length * 0.4) {
        aiMicSetNote('سيبت النص زي ما هو (التصحيح مجاش) ', false);
        return;
    }
    if (fixed === original) { const n = document.getElementById('aiRecNote'); if (n) n.style.display = 'none'; return; }
    const inp = document.getElementById('aiChatInput');
    if (!inp || inp.value.indexOf(original) === -1) { const n = document.getElementById('aiRecNote'); if (n) n.style.display = 'none'; return; }
    inp.value = inp.value.replace(original, fixed);
    updateAIChatInputRowState();
    aiMicSetNote('✨ اتصلّحت الصياغة', true, original, fixed);
}

// مسارات سريعة للطلبات التي لا تحتاج استدلال Gemini أصلًا.
// الهدف: التحية والبحث عن الصور يبدؤوا فورًا بدل انتظار نداء Gemini الأول ثم نداء أداة البحث.
function aiFastGreeting(text) {
    const q = String(text || '').trim().toLowerCase().replace(/[ًٌٍَُِّْـ]/g, '').replace(/[!?؟.,،]+/g, ' ').replace(/\s+/g, ' ');
    return /^(السلام عليكم|السلام عليكم ورحمة الله وبركاته|السلام عليكم ورحمه الله وبركاته|وعليكم السلام|اهلا|أهلا|اهلا وسهلا|أهلاً وسهلاً|مرحبا|مرحباً|هاي|هلا)( يا اسطى| يا اسطا| يا صاحبي)?$/.test(q);
}
function aiFastImageSearchQuery(text) {
    const raw = String(text || '').trim();
    // لا نخطف طلبات توليد الصور؛ البحث السريع فقط عندما تكون الصياغة صريحة أنها "صورة موجودة".
    if (/(ارسم|ارسملي|ارسم لي|صمم|صمملي|صمم لي|انشئ|أنشئ|اعمل تصميم|ولد|ولّد|توليد|generate|draw|create image)/i.test(raw)) return null;
    const m = raw.match(/^(?:هات(?:\s+لي)?|هاتلي|وريني|اعرض(?:\s+لي)?|ابحث(?:\s+لي)?|دور(?:\s+لي)?|جيب(?:\s+لي)?|عاوز(?:\s+لي)?|عاوزة(?:\s+لي)?|اريد|أريد)?\s*(?:لي\s*)?(?:عن\s+)?(?:صورة|صوره|صور|الصور)(?:\s+(?:لـ|ل|عن|of|for)\s+)?(.+)$/i);
    if (!m || !m[1]) return null;
    let q = m[1].trim();
    q = q.replace(/^(?:لـ|ل|عن|عن\s+)/i, '').trim();
    return q || null;
}

