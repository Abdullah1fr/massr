/* pages/more/ai-coach/core/ai-core.js — مدرب الذكاء الاصطناعي — إعدادات ومتغيرات عامة */
// ============================================================
    // مدرب الذكاء الاصطناعي — إعدادات ومتغيرات عامة
    // ============================================================
    const AI_REQUEST_LIMIT = 1500; // سقف يومي تقديري لكل مفتاح افتراضي (RPD) — بيتصفّر تلقائي كل يوم UTC جديد
    const AI_MODEL = 'gemini-3.6-flash';
    // مجموعة مفاتيح افتراضية متضمّنة جوه الملف (base64 بسيط — ده تعمية مش تشفير حقيقي،
    // أي حد يفتح الملف بمتصفح ويعمل View Source أو يفكك الـ APK هيقدر يشوفها بسهولة).
    // كلهم مفاتيح Gemini API. بيتم الدوران عليهم واحد واحد (round-robin حقيقي): كل طلب لوحده
    // بياخد المفتاح اللي بعد اللي فات مباشرة (مش بيفضل على نفس المفتاح لحد ما يخلص حصته) —
    // عشان نبعّد قد الإمكان عن حد الطلبات في الدقيقة (RPM) اللي بيتصطدم بيه المستخدم قبل
    // ما يقرب أصلاً من الحد اليومي (RPD). المفتاح اللي خلص حصته اليومية بس بيتخطى تلقائيًا.
    /* المفاتيح الافتراضية بقت على السيرفر (بوابة Gemini على Cloudflare) — هنا بس عدد المفاتيح (10) عشان دوران الطلبات وعدّاد الاستهلاك يفضلوا شغالين.
       القيم مش مفاتيح: التطبيق بيحط مكانها proxy.N والبوابة بتحط المفتاح الحقيقي. (gw-3) اختيار المفتاح وتبديله بقوا على السيرفر (لحد 4 محاولات تلقائي)، فالعدد ده مش لازم يطابق عدد مفاتيح السيرفر، وبس بيحدد عدد خانات العدّاد المحلي. */
    const AI_GW_DEFAULT_COUNT = 10;
    const AI_DEFAULT_KEYS_B64 = ['gw', 'gw', 'gw', 'gw', 'gw', 'gw', 'gw', 'gw', 'gw', 'gw'];
    /* لو المستخدم ضاف مفاتيح شخصية (متخزنة على السيرفر)، الدوران بيشتغل عليها هي بدل الافتراضية، بنفس القواعد بالظبط
       (دوران طلب طلب + تخطي المفتاح اللي يخلص حصته). المفتاح نفسه بيتجاب من السيرفر مرة في الجلسة ويفضل في الذاكرة بس (shim الـ head)، وبس معلومات (آخر 4 حروف) بتتخزن في sp_ai_uk_meta */
    let aiUserPoolOn = false;
    function aiUserKeyMeta() { try { const a = JSON.parse(localStorage.getItem('sp_ai_uk_meta') || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
    function aiApplyKeyPool() {
        const n = aiUserKeyMeta().length;
        aiUserPoolOn = n > 0;
        const want = n > 0 ? n : AI_GW_DEFAULT_COUNT;
        AI_DEFAULT_KEYS_B64.length = 0;
        for (let i = 0; i < want; i++) AI_DEFAULT_KEYS_B64.push('gw');
    }
    function aiUkSfx() { return aiUserPoolOn ? 'uk_' : ''; }
    function aiUsageKeyName(i) { return aiUserPoolOn ? 'app_ai_usage_uk_' + i : 'app_ai_usage_count_' + i; }
    aiApplyKeyPool();

    function decodeDefaultAIKey(i) {
        return (i >= 0 && i < AI_DEFAULT_KEYS_B64.length) ? (aiUserPoolOn ? 'mine.' : 'proxy.') + i : ''; /* مفتاح وهمي: shim البوابة (aiGatewayShim في الـ head) بيحوّله للسيرفر */
    }

    function getDefaultAIKeyUsage(i) {
        return parseInt(localStorage.getItem(aiUsageKeyName(i))) || 0;
    }

    // لو يوم UTC جديد، بنصفّر عداد المفتاح ده وأي علامة "خلص حصته" اتحطتله بالأمس تلقائيًا
    function ensureDailyResetForKey(i) {
        const today = new Date().toISOString().slice(0, 10);
        const resetDateKey = 'app_ai_usage_reset_date_' + aiUkSfx() + i;
        if (localStorage.getItem(resetDateKey) !== today) {
            localStorage.setItem(aiUsageKeyName(i), '0');
            localStorage.removeItem('app_ai_key_exhausted_' + aiUkSfx() + i);
            localStorage.setItem(resetDateKey, today);
        }
    }

    function isDefaultKeyExhaustedToday(i) {
        ensureDailyResetForKey(i);
        if (getDefaultAIKeyUsage(i) >= AI_REQUEST_LIMIT) return true;
        // بتتحط لما جوجل نفسها ترجع 429 من نوع "خلصت حصتك اليومية" فعليًا (مش حد الدقيقة)
        return localStorage.getItem('app_ai_key_exhausted_' + aiUkSfx() + i) === '1';
    }

    // بتتنادى لما نتأكد إن سبب الـ 429 هو الحد اليومي فعليًا (مش حد الدقيقة) — عشان نستبعد
    // المفتاح ده من الدوران لحد آخر اليوم من غير ما نستنى نوصل لعداد الـ 1500 المحلي بالظبط
    function markDefaultKeyExhaustedToday(i) {
        /* gw-3: المفاتيح الافتراضية على السيرفر والبوابة هي اللي بتبدّل المفتاح وبتتابع حالته، فالتعليم المحلي كان هيستبعد خانة (proxy.N) مش بتمثّل مفتاحًا بعينه. بيشتغل بس مع المفاتيح الشخصية. */
        if (!aiUserPoolOn && window.__aiGW) return;
        ensureDailyResetForKey(i);
        localStorage.setItem('app_ai_key_exhausted_' + aiUkSfx() + i, '1');
    }

    // بيرجع فهرس أول مفتاح افتراضي متاح بداية من مؤشر الدوران الحالي، من غير ما يحرك المؤشر —
    // للعرض بس (صفحة الإعدادات) أو لفحص "فيه مفتاح متاح ولا لأ" قبل ما نبعت طلب فعلي
    function peekNextDefaultAIKeyIndex() {
        let ptr = parseInt(localStorage.getItem('app_ai_default_key_pointer' + (aiUserPoolOn ? '_uk' : '')));
        if (isNaN(ptr) || ptr < 0 || ptr >= AI_DEFAULT_KEYS_B64.length) ptr = 0;
        for (let step = 0; step < AI_DEFAULT_KEYS_B64.length; step++) {
            const idx = (ptr + step) % AI_DEFAULT_KEYS_B64.length;
            if (!isDefaultKeyExhaustedToday(idx)) return idx;
        }
        return null;
    }

    // زي اللي فوق بالظبط، بس بتحرك مؤشر الدوران خطوة واحدة عشان الطلب اللي بعده ياخد مفتاح تاني —
    // ده اللي بيدّي الـ round-robin الحقيقي: كل طلب حقيقي لوحده بياخد مفتاح مختلف عن اللي قبله
    function consumeNextDefaultAIKeyIndex() {
        const idx = peekNextDefaultAIKeyIndex();
        if (idx === null) return null;
        localStorage.setItem('app_ai_default_key_pointer' + (aiUserPoolOn ? '_uk' : ''), String((idx + 1) % AI_DEFAULT_KEYS_B64.length));
        return idx;
    }

    // نسخة "بص بس من غير ما تحرك الدور" — لصفحة الإعدادات وفحوصات ما قبل الإرسال
    function peekActiveAIKeyContext() {
        const userKey = aiUserPoolOn ? '' : localStorage.getItem('app_gemini_api_key');
        if (userKey) return { key: userKey, storageKey: 'app_ai_usage_count', isDefault: false, index: -1 };
        const idx = peekNextDefaultAIKeyIndex();
        if (idx === null) return { key: '', storageKey: null, isDefault: true, index: -1 };
        return { key: decodeDefaultAIKey(idx), storageKey: aiUsageKeyName(idx), isDefault: true, index: idx };
    }

    // نسخة "استهلك وحرّك الدور" — تتنادى مرة واحدة بس لكل طلب فعلي هيتبعت لـ Gemini
    function consumeActiveAIKeyContext() {
        const userKey = aiUserPoolOn ? '' : localStorage.getItem('app_gemini_api_key');
        if (userKey) return { key: userKey, storageKey: 'app_ai_usage_count', isDefault: false, index: -1 };
        const idx = consumeNextDefaultAIKeyIndex();
        if (idx === null) return { key: '', storageKey: null, isDefault: true, index: -1 };
        return { key: decodeDefaultAIKey(idx), storageKey: aiUsageKeyName(idx), isDefault: true, index: idx };
    }

    function getEffectiveAIApiKey() {
        return peekActiveAIKeyContext().key;
    }

    function loadAIUsageCount() {
        const ctx = peekActiveAIKeyContext();
        if (!ctx.storageKey) return AI_REQUEST_LIMIT;
        return parseInt(localStorage.getItem(ctx.storageKey)) || 0;
    }

    // بيزوّد عداد مفتاح معيّن (اللي فعليًا اتبعت بيه الطلب) بواحد، وبيحدّث المتغيّر العام aiUsageCount
    // لازم ناخد الـ ctx كـ باراميتر (مش نجيبه تاني من عندنا) عشان مع الدوران كل نداء بيرجع مفتاح مختلف
    function bumpAIUsageCount(ctx) {
        if (!ctx || !ctx.storageKey) return;
        const newVal = (parseInt(localStorage.getItem(ctx.storageKey)) || 0) + 1;
        localStorage.setItem(ctx.storageKey, String(newVal));
        if (ctx.index === -1 || ctx.isDefault === false || peekActiveAIKeyContext().storageKey === ctx.storageKey) {
            aiUsageCount = newVal;
        }
    }

    let aiChatHistory = JSON.parse(localStorage.getItem('app_ai_chat_history')) || []; // بصيغة contents الخاصة بـ Gemini
    let aiUsageCount = loadAIUsageCount();
    let aiRequestInProgress = false;
    // رقم جلسة الشات الحالية؛ بيتغير فور بدء محادثة جديدة عشان أي طلب قديم
    // مايرجعش يضيف ردود للمحادثة الجديدة بعد ما المستخدم بدأها.
    let aiChatSessionToken = 0;
    // موديل توليد الصور (منفصل عن موديل الشات) — بيرجع صورة base64 فعلية
    const AI_IMAGE_MODEL = 'gemini-2.5-flash-image';
    // صورة مرفقة جاهزة للإرسال مع الرسالة الجاية (اترفعت لكن لسه ما اتبعتتش)
    let pendingAIImage = null; // توافق قديم: أول مرفق فقط
    let pendingAIImages = []; // حتى 10 صور/مرفقات في الرسالة الحالية
    let aiThinkingPreference = localStorage.getItem('app_ai_thinking_preference') || 'auto';
    // إيقاف الرد: متحكّم إلغاء للطلب الحالي + نص الرد الجزئي اللي اتعرض لحد لحظة الإيقاف
    let aiCurrentAbort = null;
    let aiUserStopped = false;
    let aiPartialStreamText = '';
    // حالة التسجيل الصوتي (Web Speech API)
    let aiSpeechRecognition = null;
    let aiIsRecording = false;

    // ============================================================
    // مكالمة صوتية حقيقية مع المساعد (Gemini Live API عن طريق WebSocket)
    // — منفصلة تمامًا عن الشات النصي والتعرف الصوتي (Web Speech / Android) فوق.
    // اسم الموديل preview هنا في متغيّر واحد سهل التغيير لو جوجل غيّرت اسمه.
    // ============================================================
    const AI_LIVE_MODEL = 'gemini-3.1-flash-live-preview';
    const AI_LIVE_WS_URL = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent';
    const AI_LIVE_SETUP_TIMEOUT_MS = 12000; // مهلة انتظار setupComplete قبل ما نعتبر المحاولة فاشلة وننتقل لمفتاح تاني
    let aiLiveWs = null;
    let aiLiveSetupTimeoutId = null;
    let aiLiveCallStartedAt = null;
    let aiLiveDurationIntervalId = null;
    let aiLiveCallState = 'idle'; // idle | connecting | listening | speaking
    let aiLiveMicStream = null;
    let aiLiveMicContext = null;      // AudioContext بمعدل الجهاز الطبيعي، لالتقاط الميكروفون
    let aiLiveMicProcessor = null;    // ScriptProcessorNode بيحول العينات لـ PCM 16kHz ويبعتها
    let aiLivePlaybackContext = null; // AudioContext لتشغيل صوت رد المساعد (24kHz)
    let aiLiveNextPlayTime = 0;       // توقيت جدولة القطعة الصوتية الجاية بالتشغيل المتصل
    let aiLiveActiveSources = [];     // مصادر التشغيل الحالية (عشان نقدر نوقفها فورًا لو المستخدم قاطع)
    let aiLiveInputTranscriptBuf = '';  // بافر كلام المستخدم (transcript) للدور الحالي
    let aiLiveOutputTranscriptBuf = ''; // بافر رد المساعد (transcript) للدور الحالي
    let aiLiveInputFlushed = false;     // هل اتضاف كلام المستخدم للشات في الدور ده لسه؟
    let aiLiveLiveUserBubble = null;    // فقاعة كلام المستخدم الحية (بتتكتب أثناء الكلام)
    let aiLiveLiveBotBubble = null;     // فقاعة رد المدرب الحية (بتتكتب أثناء الكلام)
    let aiLiveCallActive = false;       // فيه مكالمة شغالة دلوقتي (بيتفرق عن idle عشان الإغلاق المتزامن)

    // -------- حارس التجمّد (stall watchdog): بيكتشف لو المستخدم اتكلم ومحدش ردّ عليه --------
    // ده باگ معروف من جوجل نفسها في نماذج الـ Live API (بترجع من غير أي رسالة خطأ)، فمنقدرش
    // نمنعه، بس نقدر نكتشفه ونصلّح الاتصال تلقائيًا بدل ما نسيب المستخدم واقف يتكلم للفاضي
    const AI_LIVE_STALL_TIMEOUT_MS = 9000;   // قد إيه ننتظر من غير أي تغيير قبل ما نعتبرها عالقة
    const AI_LIVE_MAX_STALL_RETRIES = 3;     // بعد كام محاولة إعادة اتصال فاشلة نوقف ونوضح للمستخدم
    let aiLiveStallWatchdogId = null;
    let aiLiveLastInputSnapshot = '';
    let aiLiveLastInputChangeAt = 0;
    let aiLiveStallRetryCount = 0;
    // -------- تصغير المكالمة (سحب لتحت) --------
    let aiLiveCallMinimized = false;
    let aiLiveCallSerial = 0;           // بيتغيّر مع كل مكالمة، عشان مؤقت من مكالمة قديمة مايأثرش على الجديدة
    let aiLiveDropCount = 0;            // كام مرة الاتصال وقع ورا بعض (بيتصفّر مع كل دور ناجح)
    let aiLiveReconnectWhenIdle = '';   // إعادة اتصال مؤجلة لحد ما الدور الحالي يخلص
    let aiLiveSetupLean = false;        // السيرفر رفض الإعداد الكامل: نبعت إعداد أخف
// <<AI_LIVE_HELPERS_BEGIN>>
// ===== تحسينات المكالمة الصوتية ضد تكرار الكلام =====
// بوابة الصدى: وقت ما صوت المساعد شغّال (+ ذيل قصير) مابنبعتش صوت الميكروفون لجيميني (بنبعت صمت رقمي)،
// إلا لو صوتك أعلى بوضوح من مستوى الصدى اللي الجهاز بيلتقطه — وده بيحافظ على المقاطعة بالصوت.
// تقدر تقفلها من الكونسول لو لزم: localStorage.setItem('app_ai_live_gate','0')
const AI_LIVE_GATE_ON = (function () { try { return localStorage.getItem('app_ai_live_gate') !== '0'; } catch (e) { return true; } })();
const AI_LIVE_GATE_TAIL_MS = 350;     // ذيل بعد آخر صوت للمساعد (صدى الأوضة)
const AI_LIVE_ONSET_FRAMES = 6;       // أول ~نص ثانية من كل رد: بنتعلّم فيها مستوى الصدى ومابنبعتش
const AI_LIVE_BARGE_FLOOR = 0.03;     // أقل مستوى صوت يعتبر مقاطعة
const AI_LIVE_BARGE_RATIO = 3;        // لازم صوتك يبقى كام ضعف مستوى الصدى المتعلَّم
const AI_LIVE_BARGE_FRAMES = 3;       // وبيستمر كام إطار ورا بعض (~0.25 ثانية)
let aiLiveGateState = { until: 0, ema: 0, frames: 0, onset: 0, wasPlaying: false };
let aiLiveMicStarting = false;
let aiLiveMsgChain = Promise.resolve();
let aiLiveSilenceBuf = null;

// true = ابعت صوت الميكروفون الحقيقي، false = ابعت صمت
function aiLiveGateDecide(st, rms, playing, nowMs) {
    if (!AI_LIVE_GATE_ON) return true;
    if (playing) {
        if (!st.wasPlaying) { st.onset = 0; st.frames = 0; }
        st.until = nowMs + AI_LIVE_GATE_TAIL_MS;
    }
    st.wasPlaying = playing;
    if (!playing && nowMs >= st.until) { st.frames = 0; return true; }
    if (playing && st.onset < AI_LIVE_ONSET_FRAMES) { st.onset++; st.ema += (rms - st.ema) * 0.35; return false; }
    const thr = AI_LIVE_BARGE_FLOOR + AI_LIVE_BARGE_RATIO * st.ema;
    if (rms > thr) { st.frames++; st.ema += (rms - st.ema) * 0.02; }
    else { st.frames = 0; st.ema += (rms - st.ema) * 0.1; }
    return st.frames >= AI_LIVE_BARGE_FRAMES;
}

// رسائل جيميني Live بتيجي كـ binary: بنقراها بالترتيب (مش Blob.text() لأنه ممكن يخلّص بترتيب مختلف ويلخبط الصوت والنص)
function aiLiveWsDataToText(d) {
    if (typeof d === 'string') return d;
    if (d instanceof ArrayBuffer) return new TextDecoder('utf-8').decode(d);
    if (typeof Blob !== 'undefined' && d instanceof Blob) return d.text();
    return '';
}

function ensureAILivePlaybackContext() {
    if (!aiLivePlaybackContext) {
        const AudioCtor = window.AudioContext || window.webkitAudioContext;
        aiLivePlaybackContext = new AudioCtor();
        aiLiveNextPlayTime = 0;
    }
    if (aiLivePlaybackContext.state === 'suspended') { try { aiLivePlaybackContext.resume(); } catch (e) {} }
    return aiLivePlaybackContext;
}

// تفريغ الميكروفون (Web Speech): كروم أندرويد بيرجّع نتايج تراكمية ("السلام" ثم "السلام عليكم" ثم "السلام عليكم ورحمة الله"...)
// وأحيانًا بيعدّل كلمة وسط الجملة (رحمة -> رحمه). الحل: النتيجة الأحدث اللي بتمدّ القديمة بتحل محلها، والمقارنة بتتجاهل الفروق الإملائية.
function aiMicNormWords(t) {
    return (t || '').toLowerCase()
        .replace(/[\u064B-\u0652\u0640\u0670]/g, '')
        .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
        .replace(/[.,!?؟،؛:"'()\-]/g, ' ')
        .split(/\s+/).filter(Boolean);
}
// هل b امتداد (أو نسخة معدّلة) من a؟
function aiMicExtends(a, b) {
    const wa = aiMicNormWords(a), wb = aiMicNormWords(b);
    if (!wa.length || wb.length < wa.length) return false;
    let m = 0;
    for (let i = 0; i < wa.length; i++) if (wa[i] === wb[i]) m++;
    const need = wa.length <= 2 ? wa.length : Math.ceil(wa.length * 0.7);
    if (m < need) return false;
    if (wb.length === wa.length) return a.length >= 8; // نفس الطول: تكرار/تعديل — بس للجمل مش الكلمة القصيرة
    return true;
}
// items: [{t, final}] بترتيب المتصفح. بترجّع { finalText, interim }
function aiMicCollapse(items) {
    const out = [];
    for (const it of items) {
        const t = (it.t || '').trim();
        if (!t) continue;
        while (out.length && aiMicExtends(out[out.length - 1].t, t)) out.pop();
        const last = out[out.length - 1];
        if (last && last.t.length >= 8 && t.length >= 8 && aiMicNormWords(last.t).join(' ').endsWith(aiMicNormWords(t).join(' '))) continue; // ذيل لجملة قبلها
        out.push({ t, final: !!it.final });
    }
    return {
        finalText: out.filter(x => x.final).map(x => x.t).join(' '),
        interim: out.filter(x => !x.final).map(x => x.t).join(' ')
    };
}
// ===== تنسيق الكلام الأجنبي جوه الجملة العربية: اتجاه بس، من غير تغيير أي حرف =====
// كل كلمة/عبارة لاتينية (OK, meeting, x² + 2x = 0, user@mail.com) بتتعزل باتجاهها LTR فمكانها وعلامات الترقيم حواليها ما تتلخبطش.
function aiBidiStrip(t) { return String(t == null ? '' : t).replace(/[\u2066\u2069]/g, ''); }
function aiBidiFindRuns(t) {
    const L = /[A-Za-z0-9²³]/, C = /[ .,'’\-+×÷=−^\/:_%()@]/, LAT = /[A-Za-z]/;
    const runs = []; const n = t.length; let i = 0;
    while (i < n) {
        if (!L.test(t[i])) { i++; continue; }
        let j = i + 1, end = j, hasLat = LAT.test(t[i]);
        while (j < n) {
            if (L.test(t[j])) { if (LAT.test(t[j])) hasLat = true; j++; end = j; continue; }
            if (C.test(t[j])) {
                let k = j; while (k < n && k - j < 3 && C.test(t[k])) k++;
                if (k < n && L.test(t[k])) { j = k; continue; }
            }
            break;
        }
        if (hasLat) runs.push([i, end]);
        i = Math.max(end, i + 1);
    }
    return runs;
}
// للنص العادي (الخانة والمعاينة): أحرف عزل غير مرئية، وبتتشال قبل الإرسال
function aiBidiIso(text) {
    const t = aiBidiStrip(text);
    if (!/[\u0600-\u06FF]/.test(t)) return t;
    const runs = aiBidiFindRuns(t); if (!runs.length) return t;
    let out = '', last = 0;
    runs.forEach(([a, b]) => { out += t.slice(last, a) + '\u2066' + t.slice(a, b) + '\u2069'; last = b; });
    return out + t.slice(last);
}
// لفقاعات الشات: عنصر bdi dir=ltr حوالين كل مقطع لاتيني (النص الأصلي زي ما هو)
function aiBidiDom(root) {
    if (!root || !root.nodeType) return;
    const blockSel = 'p,li,td,th,h1,h2,h3,h4,h5,h6,blockquote,.ai-msg';
    const nodes = [];
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode(n) {
        const p = n.parentNode; if (!p || !p.closest) return NodeFilter.FILTER_REJECT;
        if (p.closest('code,pre,script,style,textarea,a,svg,bdi.ai-ltr,.katex')) return NodeFilter.FILTER_REJECT;
        if (!/[A-Za-z]/.test(n.nodeValue)) return NodeFilter.FILTER_REJECT;
        const b = p.closest(blockSel) || p;
        return /[\u0600-\u06FF]/.test(b.textContent || '') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    } });
    while (w.nextNode()) nodes.push(w.currentNode);
    nodes.forEach(n => {
        const t = n.nodeValue, runs = aiBidiFindRuns(t); if (!runs.length) return;
        const f = document.createDocumentFragment(); let last = 0;
        runs.forEach(([a, b]) => {
            if (a > last) f.appendChild(document.createTextNode(t.slice(last, a)));
            const e = document.createElement('bdi'); e.className = 'ai-ltr'; e.dir = 'ltr'; e.textContent = t.slice(a, b); f.appendChild(e); last = b;
        });
        if (last < t.length) f.appendChild(document.createTextNode(t.slice(last)));
        n.parentNode.replaceChild(f, n);
    });
}
(function aiBidiWatch() {
    let box = null, mo = null, raf = 0; const pend = new Set();
    const cfg = { childList: true, subtree: true, characterData: true };
    function flush() {
        raf = 0; if (mo) mo.disconnect();
        try { pend.forEach(n => { if (n.isConnected) aiBidiDom(n.nodeType === 1 ? n : n.parentNode); }); } catch (e) {}
        pend.clear(); if (mo && box) { mo.takeRecords(); mo.observe(box, cfg); }
    }
    function init() {
        const cur = document.getElementById('aiChatMessages');
        if (cur === box) return;
        if (mo) mo.disconnect(); box = cur; if (!box) return;
        mo = new MutationObserver(ms => {
            ms.forEach(m => {
                if (m.type === 'childList') m.addedNodes.forEach(x => { if (x.nodeType === 1 || x.nodeType === 3) pend.add(x); });
                else if (m.type === 'characterData') pend.add(m.target);
            });
            if (!raf) raf = requestAnimationFrame(flush);
        });
        mo.observe(box, cfg);
        try { aiBidiDom(box); } catch (e) {}
    }
    setInterval(init, 800);
})();
// ===== تنسيق لحظي: كل جملة بتتثبّت بتتنسّق بالقواعد فورًا، وبالنموذج في الخلفية (كلمات أجنبية بحروفها، معادلات، تصحيح) =====
// وقت ■ أو ↑ بنفرّغ فورًا، ولو فيه جملة لسه بتتعالج بنستناها (بحد أقصى) وبعدين نفرّغ على طول.
function aiMicReplaceLast(str, from, to) {
    const i = str.lastIndexOf(from);
    return i < 0 ? str : str.slice(0, i) + to + str.slice(i + from.length);
}
function aiMicQueuePolish(rawSeg) {
    const raw = String(rawSeg || '').trim();
    if (!raw) return '';
    let ruled = raw; try { ruled = AI_DICT_RULES.apply(raw).text; } catch (e) {}
    if (raw.length < 3 || typeof aiMicFixCompute !== 'function') return ruled;
    const seg = { text0: ruled, out: '', state: 'pending', applied: false, sid: aiMic.sid };
    aiMic.segs.push(seg);
    seg.p = (async () => {
        let res = '';
        try { res = await Promise.race([aiMicFixCompute(ruled, raw), new Promise(r => setTimeout(() => r(''), 6000))]); } catch (e) { res = ''; }
        seg.out = String(res || '').trim(); seg.state = 'done';
        try {
            if (seg.out && seg.out !== seg.text0 && aiMic.active && seg.sid === aiMic.sid) {
                const t = aiMicReplaceLast(aiMic.finalText, seg.text0, seg.out);
                if (t !== aiMic.finalText) { aiMic.finalText = t; seg.applied = true; aiMicRender(); }
            }
        } catch (e) {}
    })();
    return ruled;
}
function aiMicApplySegs(text, segs) {
    let out = text;
    (segs || []).forEach(x => {
        if (x.state === 'done' && !x.applied && x.out && x.out !== x.text0) { out = aiMicReplaceLast(out, x.text0, x.out); x.applied = true; }
    });
    return out;
}
// تفريغ جيميني اللحظي: لو الجزء الجديد امتداد تراكمي للي قبله بيحل محله بدل ما يتضاف (منع التكرار)
function aiMicGeminiAppend(chunk) {
    const cur = aiMic.buf;
    if (cur.trim() && chunk.trim().length > cur.trim().length && aiMicExtends(cur, chunk)) aiMic.buf = chunk;
    else aiMic.buf += chunk;
}
// <<AI_LIVE_HELPERS_END>>

    // متغيرات المؤقت المركزية
    let activeTaskId = null;
    let timerInterval = null;
    let totalSecondsRemaining = 25 * 60;
    let initialTotalSeconds = 25 * 60;
    let isTimerRunning = false;
    let isTimerPaused = false; 
    let sessionCount = parseInt(localStorage.getItem('app_today_sessions') || 0);
    let todayFocusMinutes = parseInt(localStorage.getItem('app_today_focus') || 0);
    // تتبع دقيق بالثواني (لضمان أن كل ثانية فعلية تُحتسب دون تقريب قسري لدقيقة كاملة)
    let todayFocusSeconds = parseInt(localStorage.getItem('app_today_focus_seconds') || (todayFocusMinutes * 60));
    let currentStreak = parseInt(localStorage.getItem('app_streak') || 0);
    // بتتبع ثواني الجلسة الحالية عشان نزود "دقائق التركيز" أول بأول كل ما تعدي دقيقة كاملة
    // فعليًا، مش لما الجلسة كلها تخلص (bumpFocusMinuteLive بتتنادى كل 60 ثانية تكة فعلية)
    let sessionTickAccumSec = 0;
    let sessionLiveLoggedSec = 0;
    // إزاحة الأسبوع المعروض في قسم "مسار الأسبوع" (0 = الأسبوع الحالي، -1 = اللي قبله... إلخ)
    let weekOffset = 0;

    // معرف المهمة الجاري تعديلها حاليًا (null = وضع إضافة مهمة جديدة)
    let editingTaskId = null;
    // مجموعة معرّفات المهام اللي لوحة "المهام الفرعية" بتاعتها مفتوحة حاليًا
    let openSubtaskIds = new Set();
    // هدف التركيز اليومي بالدقائق
    let dailyGoalMinutes = parseInt(localStorage.getItem('app_daily_goal_minutes') || 60);
    // مؤشر PWA: حدث تثبيت التطبيق المؤجل
    let deferredInstallPrompt = null;

    