
/* قراءة رسالة المساعد بصوت عالي: بصوت المساعد المختار (Gemini TTS) ونص منضّف من الماركداون والرموز. صوت الجهاز احتياطي بس. */
(function () {
'use strict';
let session = 0, curBubble = null, curBtn = null, actx = null, src = null, resolveCur = null;
const LBL_ON = '⏹️ إيقاف القراءة', LBL_OFF = '🔊 قراءة بصوت عالي';

function cleanForSpeech(raw) {
    let s = String(raw || '');
    s = s.replace(/```[\s\S]*?```/g, ' (كود) ');
    s = s.replace(/\*\*|__/g, '');
    s = s.replace(/`([^`]*)`/g, '$1');
    s = s.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ');
    s = s.replace(/\[([^\]]+)\]\(https?:\/\/[^)]*\)/g, '$1');
    s = s.replace(/https?:\/\/\S+/g, ' ');
    s = s.replace(/^\s{0,3}#{1,6}\s*/gm, '');
    s = s.replace(/^\s*[-*+•]\s+/gm, '');
    s = s.replace(/^\s*\d+[.)]\s+/gm, '');
    s = s.replace(/^\s*>+\s?/gm, '');
    s = s.replace(/^\s*[-_*=]{3,}\s*$/gm, ' ');
    s = s.replace(/\|/g, ' ');
    s = s.replace(/[*_~#`^<>]/g, '');
    s = s.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, '');
    s = s.replace(/\s*\n\s*/g, '. ').replace(/([.!?؟،:؛])(\s*\.)+/g, '$1').replace(/\s+/g, ' ').replace(/^[\s.،]+/, '').trim();
    return s;
}
function chunkText(s, max) {
    const sentences = s.split(/(?<=[.!?؟…])\s+/);
    const out = []; let cur = '';
    function push(p) { if (!p) return; if (cur && (cur + ' ' + p).length > max) { out.push(cur); cur = p; } else cur = cur ? cur + ' ' + p : p; }
    sentences.forEach(function (st) {
        if (st.length <= max) { push(st); return; }
        st.split(/(?<=[،,;؛:])\s+/).forEach(function (p) {
            if (p.length <= max) { push(p); return; }
            for (let i = 0; i < p.length; i += max) push(p.slice(i, i + max));
        });
    });
    if (cur) out.push(cur);
    return out;
}
window.__aiCleanForSpeech = cleanForSpeech; window.__aiChunkText = chunkText;

function setBtn(btn, label) { if (btn) { try { btn.textContent = label; } catch (e) {} } }
function stop() {
    session++;
    if (src) { try { src.onended = null; src.stop(); } catch (e) {} try { src.disconnect(); } catch (e) {} src = null; }
    if (resolveCur) { const r = resolveCur; resolveCur = null; r(); }
    try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) {}
    if (curBtn) setBtn(curBtn, LBL_OFF);
    curBubble = null; curBtn = null;
    try { aiSpeakingBubble = null; } catch (e) {}
}
function playWav(wav, my) {
    return new Promise(function (resolve, reject) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) { reject(new Error('noaudio')); return; }
        actx = actx || new AC();
        const go = function () {
            actx.decodeAudioData(wav, function (ab) {
                if (my !== session) { resolve(); return; }
                const s = actx.createBufferSource(); s.buffer = ab; s.connect(actx.destination);
                s.onended = function () { if (src === s) src = null; resolveCur = null; resolve(); };
                src = s; resolveCur = resolve; s.start();
            }, function (e) { reject(e || new Error('decode')); });
        };
        if (actx.state === 'suspended') { actx.resume().then(go, go); } else go();
    });
}
function deviceSpeak(text, my, btn) {
    if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') { showToast('القراءة بصوت عالي مش مدعومة على الجهاز ده ⚠️'); stop(); return; }
    showToast('صوت المساعد مش متاح دلوقتي — بقرا بصوت الجهاز 🔈');
    const synth = speechSynthesis; synth.cancel();
    const voices = synth.getVoices ? synth.getVoices() : [];
    const ar = voices.find(function (v) { return /^ar/i.test(v.lang || ''); });
    const parts = chunkText(text, 200);
    parts.forEach(function (c, i) {
        const u = new SpeechSynthesisUtterance(c); u.lang = ar ? ar.lang : 'ar-EG'; if (ar) u.voice = ar;
        if (i === parts.length - 1) u.onend = function () { if (my === session) stop(); };
        u.onerror = function () { if (my === session) stop(); };
        synth.speak(u);
    });
}
async function speak(bubble, btn) {
    if (curBubble === bubble) { stop(); return; }
    stop();
    const my = ++session; curBubble = bubble; curBtn = btn;
    try { aiSpeakingBubble = bubble; } catch (e) {}
    const text = cleanForSpeech(aiMsgRawText(bubble));
    if (!text) { stop(); showToast('مفيش نص أقراه في الرسالة دي'); return; }
    // بنجهّز الصوت جوه ضغطة المستخدم عشان المتصفح ما يمنعش التشغيل
    try { const AC = window.AudioContext || window.webkitAudioContext; if (AC) { actx = actx || new AC(); if (actx.state === 'suspended') actx.resume(); } } catch (e) {}
    setBtn(btn, '⏳ بجهّز الصوت…');
    const voice = (typeof aiLiveVoice === 'string' && aiLiveVoice) ? aiLiveVoice : 'Charon';
    const chunks = chunkText(text, 320);
    const gen = function (c) { const p = window.aiTtsGenerate(c, voice); p.catch(function () {}); return p; };
    let next = gen(chunks[0]);
    for (let i = 0; i < chunks.length; i++) {
        let wav;
        try { wav = await next; } catch (e) { if (my !== session) return; deviceSpeak(chunks.slice(i).join(' '), my, btn); return; }
        if (my !== session) return;
        next = (i + 1 < chunks.length) ? gen(chunks[i + 1]) : null; // بنجهّز المقطع الجاي وإحنا بنشغّل الحالي
        setBtn(btn, LBL_ON);
        try { await playWav(wav, my); } catch (e) { if (my !== session) return; deviceSpeak(chunks.slice(i).join(' '), my, btn); return; }
        if (my !== session) return;
    }
    if (my === session) stop();
}
window.aiSpeakMessage = speak;
})();
