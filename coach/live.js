/* coach/live.js — «نفس المدرب» في الشات الكتابي والمكالمة الصوتية:
   - المكالمة بتبدأ وهي عارفة المحادثة كلها (الكلام، الملفات ومحتواها، اللي اتنفّذ) وشايفة آخر الصور.
   - اللي بتبعته أثناء المكالمة (نص / صور / PDF / ملفات / صوت) بيوصل للمدرب فعلًا ويتحفظ في نفس المحادثة. */
(function () {
'use strict';
if (window.__coachLive) return;
window.__coachLive = 1;

const $ = id => document.getElementById(id);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const IMG = /^image\/(?!svg)/i;
const isPdf = (mime, name) => /pdf/i.test(mime || '') || /\.pdf$/i.test(name || '');
const isMedia = mime => /^(audio|video)\//i.test(mime || '');
const hist = () => (Array.isArray(aiChatHistory) ? aiChatHistory : []);
const toast = m => { try { showToast(m); } catch (e) {} };
const clip = (s, n) => { s = String(s || ''); return s.length > n ? s.slice(0, n) + '…' : s; };
const flat = s => String(s || '').replace(/\s+/g, ' ').trim();

const liveReady = () => aiLiveCallActive && aiLiveWs && aiLiveWs.readyState === 1 && aiLiveCallState !== 'connecting' && aiLiveCallState !== 'idle';
function liveSend(obj) {
    if (!liveReady()) throw new Error('المكالمة لسه بتتصل — استنى لحظة');
    aiLiveWs.send(JSON.stringify(obj));
}

/* ===================== أدوات الصور والملفات ===================== */
function loadImg(src) {
    return new Promise((ok, no) => { const im = new Image(); if (/^https?:/i.test(src)) { im.crossOrigin = 'anonymous'; im.referrerPolicy = 'no-referrer'; } im.onload = () => ok(im); im.onerror = () => no(new Error('الصورة دي مش مدعومة')); im.src = src; });
}
// نسخة JPEG للمكالمة بس (الأصل بيفضل كامل في المحادثة)
async function toFrame(dataUrl, max) {
    const im = await loadImg(dataUrl), M = max || 1280;
    const k = Math.min(1, M / Math.max(im.naturalWidth || 1, im.naturalHeight || 1));
    const w = Math.max(1, Math.round((im.naturalWidth || 1) * k)), h = Math.max(1, Math.round((im.naturalHeight || 1) * k));
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h);
    return cv.toDataURL('image/jpeg', .84).split(',')[1];
}
// الـ Live API بيستقبل صورة واحدة في الثانية بالكتير
let frameChain = Promise.resolve(), lastFrameAt = 0;
function sendFrame(b64) {
    const serial = aiLiveCallSerial;
    const p = frameChain.then(async () => {
        const wait = lastFrameAt + 1050 - Date.now();
        if (wait > 0) await sleep(wait);
        if (serial !== aiLiveCallSerial) return;
        liveSend({ realtimeInput: { video: { data: b64, mimeType: 'image/jpeg' } } });
        lastFrameAt = Date.now();
    });
    frameChain = p.catch(() => {});
    return p;
}
async function openPdf(u8) {
    const lib = await aiPdfJs();
    return lib.getDocument({ data: u8.slice() }).promise;
}
async function pdfText(doc, cap) {
    let out = '';
    for (let p = 1; p <= doc.numPages && out.length < cap; p++) {
        const pg = await doc.getPage(p), tc = await pg.getTextContent();
        const t = tc.items.map(i => i.str + (i.hasEOL ? '\n' : '')).join(' ').replace(/[ \t]+/g, ' ').trim();
        if (t) out += '[صفحة ' + p + ']\n' + t + '\n';
    }
    return clip(out.trim(), cap);
}
async function pdfPageFrame(doc, n) {
    const pg = await doc.getPage(n), v0 = pg.getViewport({ scale: 1 });
    const vp = pg.getViewport({ scale: Math.min(2.2, 1280 / Math.max(v0.width, v0.height)) });
    const cv = document.createElement('canvas'); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
    const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height);
    await pg.render({ canvasContext: x, viewport: vp }).promise;
    return cv.toDataURL('image/jpeg', .82).split(',')[1];
}
const unreadable = t => !t || /^\((ملف ثنائي|تعذر قراءة)/.test(t);

// محتوى الملف كنص (بيتقرا مرة واحدة ويتحفظ في الذاكرة)
const extractP = new WeakMap(), extractDone = new WeakMap();
function extractOf(part) {
    let p = extractP.get(part);
    if (p) return p;
    const mime = part.inlineData.mimeType || '', name = part.fileName || 'ملف';
    p = (async () => {
        if (part.extract && !unreadable(part.extract)) return part.extract;
        if (IMG.test(mime) || isMedia(mime)) return '';
        const u8 = aiB64ToBytes(part.inlineData.data);
        if (isPdf(mime, name)) { const doc = await openPdf(u8); try { return await pdfText(doc, 30000); } finally { try { doc.destroy(); } catch (e) {} } }
        const t = await aiExtractBytes(u8, name, mime, 30000);
        return unreadable(t) ? '' : t;
    })().catch(() => '').then(t => { extractDone.set(part, t); return t; });
    extractP.set(part, p);
    return p;
}

/* ===================== سؤال مباشر عن مرفق (REST) ===================== */
async function askGemini(parts) {
    let last = 'مقدرتش أحلل الملف دلوقتي';
    for (let attempt = 0; attempt < 3; attempt++) {
        const ctx = consumeActiveAIKeyContext();
        if (!ctx || !ctx.key) break;
        let nextKey = false;
        for (const model of [AI_MODEL, 'gemini-2.5-flash']) {
            let res;
            try {
                res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', {
                    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': ctx.key },
                    body: JSON.stringify({ contents: [{ role: 'user', parts }] })
                });
            } catch (e) { last = 'مفيش اتصال بالنت'; break; }
            if (res.ok) {
                try { bumpAIUsageCount(ctx); } catch (e) {}
                const j = await res.json();
                const t = (((j.candidates || [])[0] || {}).content || {}).parts;
                const out = (t || []).map(p => p.text || '').join('').trim();
                if (out) return out;
                continue;
            }
            last = 'خطأ ' + res.status;
            if (res.status === 429 || res.status === 401 || res.status === 403) { nextKey = true; break; }
        }
        if (!nextKey) break;
    }
    throw new Error(last);
}
async function analyzePart(part, question) {
    const mime = part.inlineData.mimeType || 'application/octet-stream', name = part.fileName || 'مرفق';
    const q = question || 'اوصف محتوى المرفق ده بالتفصيل. لو فيه كلام (مكتوب أو مسموع) انقله كامل.';
    const intro = { text: 'ده مرفق اسمه "' + name + '". جاوب بالعربي وباعتماد على محتواه بس.\n' + q };
    const native = IMG.test(mime) || isPdf(mime, name) || isMedia(mime);
    if (native) {
        if (part.inlineData.data.length > 20 * 1024 * 1024) throw new Error('الملف كبير على التحليل المباشر');
        const mt = isPdf(mime, name) ? 'application/pdf' : mime;
        return askGemini([{ inlineData: { mimeType: mt, data: part.inlineData.data } }, intro]);
    }
    const t = await extractOf(part);
    if (!t) throw new Error('محتوى الملف ده مش مقروء');
    return askGemini([{ text: 'محتوى الملف:\n' + t }, intro]);
}
(function registerTool() {
    const def = {
        description: 'اسأل سؤال عن صورة أو ملف أو تسجيل صوتي موجود في المحادثة (بالرقم f1, f2… أو بالاسم) وترجعلك الإجابة من محتواه الفعلي. استخدمها لما تحتاج تفاصيل من مرفق مش ظاهر قدامك دلوقتي، خصوصًا في المكالمة الصوتية.',
        parameters: { type: 'object', properties: { file: { type: 'string', description: 'رقم المرفق (f1) أو اسمه' }, question: { type: 'string', description: 'السؤال المطلوب من المرفق' } }, required: ['file'] },
        handler: async a => {
            try { const f = await aiFindFile(a.file); return { status: 'ok', file: f.name, answer: await analyzePart(f.part, a.question) }; }
            catch (e) { return { status: 'error', message: String((e && e.message) || e) }; }
        }
    };
    if (!APP_ACTIONS.ask_attachment) {
        APP_ACTIONS.ask_attachment = def;
        AI_TOOLS_DECLARATION[0].functionDeclarations.push({ name: 'ask_attachment', description: def.description, parameters: def.parameters });
        try { AI_FN_STATUS_LABELS.ask_attachment = '📎 ببص في المرفق'; } catch (e) {}
    }
})();

/* ===================== الذاكرة الموحّدة ===================== */
// نفس ترقيم aiFileList (f1, f2…) عشان الأدوات تلاقي الملف بالرقم
function attachmentsInOrder() {
    const list = []; let n = 0;
    hist().forEach(t => (t.parts || []).forEach(p => {
        if (!p || !p.inlineData || !p.inlineData.data) return;
        n++;
        const mime = p.inlineData.mimeType || '';
        list.push({ id: 'f' + n, name: p.fileName || ('ملف_' + n + '.' + (mime.split('/')[1] || 'bin').split('+')[0]), mime, part: p, turn: t });
    }));
    return list;
}
function uiNotes(turn) {
    const out = [];
    (turn.ui || []).forEach(r => {
        const d = r && r.d; if (!d) return;
        if (r.k === 'card') {
            const x = d.x || {};
            if (d.t === 'activity') out.push('خطوات اتنفّذت: ' + (x.items || x.steps || []).map(s => s.t || s.text).filter(Boolean).slice(0, 8).join('، '));
            else if (d.t === 'quiz') out.push('اختبار تفاعلي "' + (x.title || '') + '": ' + (x.questions || x.q || []).slice(0, 12).map((q, i) => (i + 1) + ') ' + clip(flat(q.q || q.question || q.text), 120)).join(' | '));
            else out.push('كارت ' + (d.t || '') + ' ' + clip(flat(x.title || ''), 80) + ': ' + clip(flat(JSON.stringify(x)), 300));
        } else if (r.k === 'media' || r.k === 'goto' || r.k === 'ytres' || r.k === 'web') {
            const s = clip(flat(typeof d === 'string' ? d : (d.title || d.name || d.query || d.label || '')), 100);
            if (s) out.push('اتعرض: ' + s);
        }
    });
    return out.join(' — ');
}
function buildMemory(budget) {
    const atts = attachmentsInOrder();
    const byPart = new Map(atts.map(a => [a.part, a]));
    const turns = hist().filter(t => t && t.parts);
    const lines = [];
    let used = 0;
    // من الأحدث للأقدم: آخر الرسايل كاملة، والقديم مختصر، لحد ما الميزانية تخلص
    for (let i = turns.length - 1; i >= 0; i--) {
        const t = turns[i], age = turns.length - 1 - i, cap = age < 20 ? 1500 : age < 60 ? 450 : 200;
        const text = flat((t.parts || []).filter(p => p && p.text).map(p => p.text).join(' '));
        const files = (t.parts || []).map(p => byPart.get(p)).filter(Boolean).map(a => a.id + ' "' + a.name + '"');
        const extra = [uiNotes(t), flat(t.note)].filter(Boolean).join(' — ');
        if (!text && !files.length && !extra) continue;
        let line = (t.role === 'user' ? 'المستخدم' : 'إنت') + (t.voice ? ' (صوت)' : '') + ': ' + clip(text, cap);
        if (files.length) line += ' [مرفقات: ' + files.join('، ') + ']';
        if (extra) line += ' {' + clip(extra, age < 20 ? 700 : 200) + '}';
        if (used + line.length > budget) { lines.push('… (فيه رسايل أقدم من كده في نفس المحادثة)'); break; }
        used += line.length; lines.push(line);
    }
    lines.reverse();
    let out = '';
    if (lines.length) out += '\n\n### المحادثة لحد دلوقتي (إنت والمستخدم، كتابة وصوت):\n' + lines.join('\n');
    // محتوى الملفات (الأحدث أطول)
    const docs = atts.filter(a => !IMG.test(a.mime));
    if (atts.length) {
        out += '\n\n### المرفقات في المحادثة:\n' + atts.slice(-40).map(a => a.id + ' = ' + a.name + ' (' + (a.mime || 'ملف') + ')').join('\n');
        let room = Math.round(budget * .55), n = 0;
        for (let i = docs.length - 1; i >= 0 && room > 400; i--, n++) {
            const x = extractDone.get(docs[i].part) || docs[i].part.extract;
            if (!x || unreadable(x)) continue;
            const piece = clip(x, Math.min(room, n === 0 ? 8000 : n === 1 ? 3500 : 900));
            room -= piece.length;
            out += '\n\n--- محتوى ' + docs[i].id + ' "' + docs[i].name + '" ---\n' + piece;
        }
    }
    return out;
}
const SAME_COACH = '\n\nإنت «مدرب الإنتاجية»: نفس الشخص اللي المستخدم بيكتبله في الشات. المكالمة دي تكملة لنفس المحادثة مش محادثة جديدة: ' +
    'افتكر كل اللي اتقال تحت واللي اتبعت من صور وملفات، وكمّل من آخر نقطة بشكل طبيعي. ماتقولش إنك مش فاكر أو مش شايف المحادثة، وماتعرّفش بنفسك من الأول. ' +
    'آخر الصور هتوصلك كإطارات صورة في أول المكالمة. لو احتجت تفاصيل من مرفق مش قدامك استخدم ask_attachment برقمه. ' +
    'الجزء اللي تحت ذاكرتك: ما تقراهوش بصوت عالي وما ترددوش من نفسك.';

const baseInstruction = window.buildAILiveSystemInstructionText;
window.buildAILiveSystemInstructionText = function () {
    let t = baseInstruction.apply(this, arguments);
    try {
        const mem = buildMemory(aiLiveSetupLean ? 7000 : 26000);
        t += SAME_COACH + mem;
        const imgs = recentImages();
        if (imgs.length) t += '\n\nالصور اللي هتوصلك دلوقتي بالترتيب: ' + imgs.map(a => a.id + ' "' + a.name + '"').join('، ') + '.';
    } catch (e) { try { console.warn('coach memory', e); } catch (x) {} }
    return t;
};
function recentImages() { return attachmentsInOrder().filter(a => IMG.test(a.mime)).slice(-4); }

// قبل الاتصال: رجّع المرفقات من التخزين واقرا محتوى آخر الملفات (بحد أقصى ثانيتين ونص)
window.aiLivePrepare = function () {
    const work = (async () => {
        try { if (aiHistoryNeedsHydration()) await hydrateAIChatHistory(); } catch (e) {}
        const docs = attachmentsInOrder().filter(a => !IMG.test(a.mime) && !isMedia(a.mime)).slice(-4);
        await Promise.all(docs.map(a => extractOf(a.part)));
    })();
    return Promise.race([work, sleep(2500)]);
};
// بعد ما الاتصال يجهز (أول مرة أو بعد إعادة اتصال): نوريه آخر الصور
let late = [];
window.aiLiveAfterSetup = function () {
    const serial = aiLiveCallSerial;
    (async () => {
        for (const a of recentImages()) {
            if (serial !== aiLiveCallSerial || !liveReady()) return;
            try { await sendFrame(await toFrame('data:' + a.mime + ';base64,' + a.part.inlineData.data, 1024)); } catch (e) {}
        }
        if (late.length && serial === aiLiveCallSerial && liveReady()) {
            const t = late.join('\n'); late = [];
            try { liveSend({ realtimeInput: { text: 'نتيجة الأدوات اللي كنت بتنفّذها قبل ما الاتصال يتجدد (كمّل ردك على المستخدم):\n' + clip(t, 6000) } }); } catch (e) {}
        }
    })();
};
window.aiLiveLateToolResult = function (responses) {
    late = (responses || []).map(r => r.name + ': ' + clip(JSON.stringify(r.response || {}), 2000));
    if (liveReady()) window.aiLiveAfterSetup();
};
window.aiLiveCallEnded = function () { late = []; attachNotes(); notes.length = 0; };

/* ---------- الأدوات أثناء المكالمة ---------- */
const notes = [];
const QUIET = /^(show_card|rename_chat|stop_speaking|voice_mic_mute|end_voice_call|start_voice_call|request_tools|get_current_datetime|calculate|ask_attachment)$/;
const GOES_ELSEWHERE = /^(navigate_to|open_|quran_navigate|toggle_focus_mode|start_custom_duration_session)/;
window.aiLiveBeforeTool = function (name) {
    // أداة هتفتح شاشة تانية: نصغّر المكالمة عشان المستخدم يشوفها
    if (GOES_ELSEWHERE.test(name) && !aiLiveCallMinimized && window.CoachCall) window.CoachCall.minimize();
};
window.aiLiveAfterTool = function (name, args, result) {
    if (QUIET.test(name)) return;
    const label = flat((window.aiFnStatusLabel && window.aiFnStatusLabel(name, args)) || name);
    const bad = result && result.status === 'error';
    const info = flat(result && (result.message || result.answer || ''));
    // بتتعلّق على الرد اللي بعد الأداة (لما الدور يخلص)، مش على الرسالة اللي قبلها
    notes.push(label + (bad ? ' (فشلت: ' : ' (تم: ') + clip(info || (bad ? 'خطأ' : 'ok'), 220) + ')');
};
// بنسجّل اللي اتنفّذ على آخر رد في المحادثة عشان الشات الكتابي يعرفه
function attachNotes() {
    if (!notes.length) return;
    const t = hist()[hist().length - 1];
    if (!t) return;
    const add = 'اتنفّذ في المكالمة: ' + notes.splice(0).join('، ');
    t.note = clip(t.note ? t.note + ' — ' + add : add, 1500);
}
window.aiLiveTurnDone = function () {
    attachNotes();
    try { persistAIChatState(); } catch (e) {}
};
// صورة واحدة للمكالمة (رسمة سؤال الاختبار مثلًا)
window.aiLiveSendPicture = async function (src) {
    if (!aiLiveCallActive) return false;
    await sendFrame(await toFrame(src, 1024));
    return true;
};
window.aiLiveToolImages = async function (result) {
    const list = [].concat(result.__imageInlineDataList || [], result.__imageInlineData || []).filter(x => x && x.data).slice(0, 4);
    for (const im of list) {
        try { await sendFrame(await toFrame('data:' + (im.mimeType || 'image/jpeg') + ';base64,' + im.data, 1024)); } catch (e) {}
    }
};

/* ===================== الإرسال أثناء المكالمة (نص + مرفقات) ===================== */
let sending = false;
const dataUrlOf = a => 'data:' + a.mimeType + ';base64,' + a.data;
function bubbles(atts) {
    const imgs = atts.filter(a => a.kind === 'image');
    if (imgs.length === 1) appendAIUserImageBubble(dataUrlOf(imgs[0]));
    else if (imgs.length > 1) appendAIUserImagesRowBubble(imgs.map(dataUrlOf));
    atts.filter(a => a.kind !== 'image').forEach(a => a.generic ? aiAppendFileBubble(a.fileName, dataUrlOf(a)) : appendAIUserPdfBubble(a.fileName, dataUrlOf(a)));
}
// بيوصّل مرفق واحد للمدرب ويرجّع وصفه اللي هيتقال في الرسالة النصية
async function deliver(part) {
    const mime = part.inlineData.mimeType || '', name = part.fileName || 'مرفق', url = 'data:' + mime + ';base64,' + part.inlineData.data;
    if (IMG.test(mime)) {
        try { await sendFrame(await toFrame(url, 1280)); return 'صورة "' + name + '" (وصلتك دلوقتي كإطار صورة)'; }
        catch (e) {
            if (!liveReady()) throw e;
            return 'صورة "' + name + '" — تحليلها:\n' + await analyzePart(part);
        }
    }
    if (isPdf(mime, name)) {
        const doc = await openPdf(aiB64ToBytes(part.inlineData.data));
        try {
            const text = await pdfText(doc, 30000);
            extractDone.set(part, text);
            let head = 'ملف PDF "' + name + '" (' + doc.numPages + ' صفحة)';
            // PDF مصوّر (من غير نص): نوريه الصفحات نفسها
            if (text.replace(/\[صفحة \d+\]/g, '').trim().length < 80 * Math.min(doc.numPages, 3)) {
                const n = Math.min(doc.numPages, 4);
                for (let p = 1; p <= n; p++) await sendFrame(await pdfPageFrame(doc, p));
                head += ' — وصلتك أول ' + n + ' صفحات كصور';
            }
            return head + (text ? '، ومحتواه:\n' + text : '');
        } finally { try { doc.destroy(); } catch (e) {} }
    }
    if (isMedia(mime)) return 'تسجيل/فيديو "' + name + '" — اللي فيه:\n' + await analyzePart(part, 'انقل الكلام اللي فيه كامل ولخّص محتواه.');
    const text = await extractOf(part);
    if (!text) return 'ملف "' + name + '" (' + mime + ') محتواه مش مقروء كنص';
    return 'ملف "' + name + '"، ومحتواه:\n' + text;
}
window.aiCallSend = async function () {
    if (sending || !aiLiveCallActive) return;
    const input = $('aiChatInput');
    const text = aiBidiStrip((input && input.value) || '').trim();
    const atts = (Array.isArray(pendingAIImages) ? pendingAIImages : []).slice();
    if (!text && !atts.length) return;
    if (aiLiveCallState === 'idle') { toast('المكالمة واقفة — دوس «جرّب تاني» أو اقفلها'); return; }
    if (!liveReady()) { toast('استنى لحظة لحد ما المكالمة تتصل ⏳'); return; }
    if (atts.some(a => a.loading || !a.data)) { toast('استنى لحظة، المرفق لسه بيتقرا ⏳'); return; }
    sending = true;
    const serial = aiLiveCallSerial;
    try {
        // نوقف كلام المدرب ونقفل اللي اتقال قبل كده عشان الترتيب يفضل صح
        stopAILivePlayback();
        flushAILiveInputTranscript();
        flushAILiveOutputTranscript();
        // الرفع لسيرفر جوجل (للشات الكتابي) مش محتاجينه هنا: بنبعت النسخة المحلية على طول
        atts.forEach(a => { if (!(a.fileRef && aiFileRefValid(a.fileRef))) { try { aiCancelUpload(a); } catch (e) {} } });
        pendingAIImages = []; pendingAIImage = null; renderPendingAIImages();
        if (input) input.value = '';
        updateAIChatInputRowState();

        const parts = atts.map(a => {
            const p = { inlineData: { mimeType: a.mimeType, data: a.data } };
            if (a.fileName) p.fileName = a.fileName;
            if (a.extract) p.extract = a.extract;
            if (a.fileRef && aiFileRefValid(a.fileRef)) p.fileRef = a.fileRef;
            return p;
        });
        if (atts.length) { try { bubbles(atts); } catch (e) {} }
        if (text) appendAIBubble('user', text);
        const turn = { role: 'user', parts: parts.concat([{ text: text || (atts.length > 1 ? 'بعتلك المرفقات دي' : atts[0].kind === 'image' ? 'بعتلك الصورة دي' : 'بعتلك الملف ده') }]), voice: true };
        aiChatHistory.push(turn);
        try { persistAIChatState(); } catch (e) {}
        aiLiveUiUserText = text || (atts.length > 1 ? atts.length + ' مرفقات' : atts[0].fileName); aiLiveUiBotText = ''; aiLiveUiTurnDone = false;
        renderAIVcUI();

        if (!atts.length) {
            liveSend({ realtimeInput: { text } });
            setAIVoiceCallState('thinking', 'بيفكّر في ردّك…', '');
            return;
        }
        const chip = atts.map(a => a.kind === 'image' ? { url: dataUrlOf(a) } : { ext: (a.fileName || '').split('.').pop() });
        setAIVoiceCallState('thinking', atts.length > 1 ? 'بيبص على المرفقات…' : atts[0].kind === 'image' ? 'بيبص على الصورة…' : 'بيقرا الملف…', '');
        if (window.CoachCall) window.CoachCall.sent(chip, 'بيتبعت للمدرب…');
        const done = [], failed = [];
        const first = attachmentsInOrder();
        for (const p of parts) {
            const ref = first.find(a => a.part === p);
            try { done.push((ref ? ref.id + ' = ' : '') + await deliver(p)); }
            catch (e) { failed.push((p.fileName || 'مرفق') + ' (' + String((e && e.message) || e) + ')'); }
            if (serial !== aiLiveCallSerial) return;
        }
        if (!done.length) throw new Error(failed.join('، '));
        let msg = 'المستخدم بعتلك دلوقتي أثناء المكالمة:\n' + done.join('\n\n');
        if (failed.length) msg += '\n\nومرفقات ما وصلتش: ' + failed.join('، ');
        msg += text ? '\n\nوكتبلك: «' + text + '»\nرد على طلبه.' : '\n\nماكتبش حاجة معاها: قوله في جملة قصيرة إنت شايف فيها إيه واسأله عاوز إيه.';
        liveSend({ realtimeInput: { text: clip(msg, 60000) } });
        setAIVoiceCallState('thinking', 'بيجهّز الرد…', '');
        if (window.CoachCall) window.CoachCall.sent(chip, failed.length ? 'وصل ' + done.length + ' من ' + parts.length : 'وصل للمدرب ✓');
    } catch (e) {
        const m = String((e && e.message) || e);
        toast('ما اتبعتش: ' + clip(m, 90));
        if (window.CoachCall) window.CoachCall.sent([], 'ما اتبعتش: ' + clip(m, 60));
        if (liveReady()) setAIVoiceCallState('listening', 'أنا بسمعك دلوقتي', 'جرّب تبعت تاني');
    } finally {
        sending = false;
    }
};
})();
