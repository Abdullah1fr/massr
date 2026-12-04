/* pages/more/quran/tafsir-audio/tafsir-audio.js — القراءة الصوتية للتفسير والترجمة — صوت Gemini (أصوات رجالي بس) + حفظ كل مقطع في IndexedDB - القرآن نفسه بيتقرأ */
// ============================================================
    // القراءة الصوتية للتفسير والترجمة — صوت Gemini (أصوات رجالي بس) + حفظ كل مقطع في IndexedDB
    // - القرآن نفسه بيتقرأ دايمًا بصوت القارئ (everyayah)، وGemini بيقرأ التفسير/الترجمة بس.
    // - أي آية مقتبسة جوه نص التفسير (بين ﴿ ﴾ أو « » أو أقواس) بنطابقها بنص القرآن المحلي،
    //   ولو طلعت آية كاملة (أو كذا آية ورا بعض) بيقراها القارئ نفسه بدل Gemini.
    // - استهلاك Gemini TTS منفصل تمامًا عن حصة الشات: لو مفتاح خلص حصة الصوت مش بنعلّمه "خلصان" للشات.
    // ============================================================
    const QURAN_TTS_VOICES = [
        { id: 'Charon',     hint: 'هادئ ومعلوماتي' },
        { id: 'Orus',       hint: 'حازم' },
        { id: 'Iapetus',    hint: 'واضح' },
        { id: 'Alnilam',    hint: 'حازم' },
        { id: 'Schedar',    hint: 'متزن' },
        { id: 'Rasalgethi', hint: 'معلوماتي' },
        { id: 'Sadaltager', hint: 'عليم' },
        { id: 'Umbriel',    hint: 'هادئ' },
    ];
    const QURAN_TTS_DEFAULT_VOICE = 'Charon';
    // أسماء احتياطية بس — الاسم الحقيقي بيتجاب من قايمة موديلات مفتاحك (لو فيه موديل tts أحدث بياخده تلقائيًا)
    const QURAN_TTS_FALLBACK_MODELS = ['gemini-2.5-flash-preview-tts', 'gemini-2.5-pro-preview-tts'];
    const QURAN_TTS_CACHE_VERSION = 'v3';
    const QURAN_TTS_CHUNK_FIRST = 300;   // أول مقطع صغير عشان القراءة تبدأ بسرعة
    const QURAN_TTS_CHUNK_MAX = 800;
    const QURAN_TTS_STYLE = '';
    const QURAN_TTS_REPEAT_MODES = [['1', 'مرة'], ['2', 'مرتين'], ['3', '٣ مرات'], ['5', '٥ مرات']];
    let quranTtsRepeat = String(quranTtsLsGet('quranTtsRepeat') || '1');
    let quranTtsAutoNext = (quranTtsLsGet('quranTtsAutoNext') === '1');
    const QURAN_TTS_AFTER_MODES = [['off', 'بدون'], ['tafsir', 'التفسير'], ['translation', 'الترجمة'], ['both', 'الاتنين']];
    const QURAN_TTS_SAMPLE_TEXT = 'بسم الله الرحمن الرحيم. هذا مثال على صوت قراءة التفسير والترجمة.';
    const QURAN_TTS_SILENT_WAV = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';

    function quranTtsLsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function quranTtsLsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

    let quranTtsVoice = QURAN_TTS_VOICES.some(v => v.id === quranTtsLsGet('quranTtsVoice')) ? quranTtsLsGet('quranTtsVoice') : QURAN_TTS_DEFAULT_VOICE;
    let quranTtsRate = Math.min(1.5, Math.max(0.7, parseFloat(quranTtsLsGet('quranTtsRate')) || 1));
    let quranTtsAfter = QURAN_TTS_AFTER_MODES.some(m => m[0] === quranTtsLsGet('quranTtsAfter')) ? quranTtsLsGet('quranTtsAfter') : 'off';
    let quranTtsSheikhQuotes = quranTtsLsGet('quranTtsSheikhQuotes') !== '0';   // مفعّل افتراضيًا
    let quranTtsDeviceFallback = quranTtsLsGet('quranTtsDeviceFallback') === '1'; // مقفول افتراضيًا (صوت الجهاز آلي)

    // ---------- أدوات صغيرة ----------
    function quranTtsHash(str) {
        let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
        for (let i = 0; i < str.length; i++) {
            const ch = str.charCodeAt(i);
            h1 = Math.imul(h1 ^ ch, 2654435761);
            h2 = Math.imul(h2 ^ ch, 1597334677);
        }
        h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
        h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
        return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36) + '_' + str.length;
    }
    function quranTtsSleep(ms) { return new Promise(r => setTimeout(r, ms)); }
    let quranTtsLastToastAt = 0, quranTtsLastToastMsg = '';
    function quranTtsToast(msg) {
        const now = Date.now();
        if (msg === quranTtsLastToastMsg && now - quranTtsLastToastAt < 15000) return;
        quranTtsLastToastMsg = msg; quranTtsLastToastAt = now;
        showToast(msg);
    }
    function quranTtsErrText(e) {
        const c = e && e.code;
        return ({
            offline: 'مفيش نت — الصوت ده لسه ما اتحفظش على الجهاز',
            quota: 'حد صوت Gemini اليومي خلص على المفاتيح المتاحة — جرّب بعدين أو سجّل مفتاحك الشخصي',
            rate: 'طلبات كتير في وقت قصير — جرّب بعد شوية',
            auth: 'المفتاح مش مقبول لقراءة الصوت',
            nomodel: 'موديل الصوت مش متاح على المفتاح ده',
            voice: 'الصوت المختار مش متاح — اختار صوت تاني من الإعدادات',
            empty: 'جوجل رجّعت رد من غير صوت — حاول تاني',
            network: 'تعذّر الاتصال بجوجل',
            server: 'سيرفر جوجل مشغول — حاول تاني',
            notafsir: 'اختار تفسير الأول',
            notrans: 'اختار ترجمة الأول',
            notext: 'مفيش نص للقراءة',
        })[c] || 'تعذّرت القراءة الصوتية';
    }

    // ---------- التخزين: IndexedDB (مقطع صوتي WAV لكل مقطع نص) ----------
    let quranTtsDbPromise = null;
    function quranTtsDb() {
        if (!quranTtsDbPromise) {
            quranTtsDbPromise = new Promise((resolve, reject) => {
                const req = indexedDB.open('quranTtsDB', 1);
                req.onupgradeneeded = () => { req.result.createObjectStore('audio'); };
                req.onsuccess = () => resolve(req.result);
                req.onerror = () => { quranTtsDbPromise = null; reject(req.error); };
            });
        }
        return quranTtsDbPromise;
    }
    async function quranTtsDbGet(key) {
        const db = await quranTtsDb();
        return new Promise((resolve, reject) => {
            const r = db.transaction('audio', 'readonly').objectStore('audio').get(key);
            r.onsuccess = () => resolve(r.result || null);
            r.onerror = () => reject(r.error);
        });
    }
    async function quranTtsDbPut(key, value) {
        const db = await quranTtsDb();
        return new Promise((resolve, reject) => {
            const tx = db.transaction('audio', 'readwrite');
            tx.objectStore('audio').put(value, key);
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
    }
    async function quranTtsDbStats() {
        const db = await quranTtsDb();
        return new Promise((resolve, reject) => {
            let count = 0, bytes = 0;
            const req = db.transaction('audio', 'readonly').objectStore('audio').openCursor();
            req.onsuccess = () => {
                const cur = req.result;
                if (!cur) { resolve({ count, bytes }); return; }
                if (cur.value && cur.value.wav) { count++; bytes += cur.value.wav.byteLength || 0; }
                cur.continue();
            };
            req.onerror = () => reject(req.error);
        });
    }
    async function quranTtsDbClear() {
        const db = await quranTtsDb();
        return new Promise((resolve, reject) => {
            const tx = db.transaction('audio', 'readwrite');
            tx.objectStore('audio').clear();
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
    }

    // ---------- PCM → WAV ----------
    function quranTtsB64ToBytes(b64) {
        const bin = atob(b64), n = bin.length, u = new Uint8Array(n);
        for (let i = 0; i < n; i++) u[i] = bin.charCodeAt(i);
        return u;
    }
    function quranTtsPcmToWav(pcm, rate) {
        const buf = new ArrayBuffer(44 + pcm.length), v = new DataView(buf);
        const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
        w(0, 'RIFF'); v.setUint32(4, 36 + pcm.length, true); w(8, 'WAVE'); w(12, 'fmt ');
        v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
        v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
        w(36, 'data'); v.setUint32(40, pcm.length, true);
        new Uint8Array(buf, 44).set(pcm);
        return buf;
    }

    // ---------- اختيار الموديل والمفتاح ----------
    async function quranTtsGetModels() {
        let list = null;
        try {
            const c = JSON.parse(quranTtsLsGet('quranTtsModelList') || 'null');
            if (c && Date.now() - c.t < 86400000 && Array.isArray(c.list) && c.list.length) list = c.list;
        } catch (e) {}
        if (!list) {
            const key = peekActiveAIKeyContext().key;
            if (key) {
                try {
                    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000&key=${encodeURIComponent(key)}`);
                    if (res.ok) {
                        const j = await res.json();
                        const found = (j.models || [])
                            .filter(m => /tts/i.test(m.name) && (!m.supportedGenerationMethods || m.supportedGenerationMethods.includes('generateContent')))
                            .map(m => m.name.replace(/^models\//, ''));
                        found.sort((a, b) => ((/flash/.test(b) ? 1 : 0) - (/flash/.test(a) ? 1 : 0)) || b.localeCompare(a));
                        if (found.length) { list = found; quranTtsLsSet('quranTtsModelList', JSON.stringify({ t: Date.now(), list })); }
                    }
                } catch (e) { /* هنستخدم الأسماء الاحتياطية */ }
            }
        }
        list = list || QURAN_TTS_FALLBACK_MODELS.slice();
        const good = quranTtsLsGet('quranTtsGoodModel');
        if (good && list.includes(good)) list = [good, ...list.filter(m => m !== good)];
        return list;
    }
    // دوران مفاتيح خاص بالصوت (منفصل عن دوران الشات) — حد الصوت أقل بكتير من حد الشات
    function quranTtsPickKey(tried) {
        const userKey = quranTtsLsGet('app_gemini_api_key');
        if (userKey) return { key: userKey, id: 'user' };
        const n = AI_DEFAULT_KEYS_B64.length;
        const ptr = parseInt(quranTtsLsGet('quranTtsKeyPtr')) || 0;
        for (let s = 0; s < n; s++) {
            const i = (ptr + s) % n;
            if (tried.has(i)) continue;
            if ((parseInt(quranTtsLsGet('quranTtsBlocked_' + i)) || 0) > Date.now()) continue;
            quranTtsLsSet('quranTtsKeyPtr', String((i + 1) % n));
            return { key: decodeDefaultAIKey(i), id: i };
        }
        return null;
    }
    function quranTtsBlockKey(id, ms) { if (id !== 'user') quranTtsLsSet('quranTtsBlocked_' + id, String(Date.now() + ms)); }

    // ---------- التوليد من Gemini ----------
    async function quranTtsGenerate(text, voice) {
        if (navigator.onLine === false) throw { code: 'offline' };
        const models = await quranTtsGetModels();
        const hasUserKey = !!quranTtsLsGet('app_gemini_api_key');
        const maxAttempts = hasUserKey ? 3 : AI_DEFAULT_KEYS_B64.length;
        let lastErr = { code: 'network' };
        for (let round = 0; round < 2; round++) {
            const tried = new Set();
            let sawRate = false;
            for (let attempt = 0; attempt < maxAttempts; attempt++) {
                const k = quranTtsPickKey(tried);
                if (!k) break;
                tried.add(k.id);
                let allNoModel = true;
                for (let mi = 0; mi < models.length; mi++) {
                    const model = models[mi];
                    const body = {
                        contents: [{ parts: [{ text: QURAN_TTS_STYLE + text }] }],
                        generationConfig: {
                            responseModalities: ['AUDIO'],
                            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } },
                        },
                    };
                    const ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
                    const to = setTimeout(() => { try { ctrl && ctrl.abort(); } catch (e) {} }, 90000);
                    let res;
                    try {
                        res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(k.key)}`, {
                            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctrl ? ctrl.signal : undefined,
                        });
                    } catch (e) {
                        clearTimeout(to);
                        if (navigator.onLine === false) throw { code: 'offline' };
                        lastErr = { code: 'network' }; allNoModel = false; break;
                    }
                    clearTimeout(to);
                    if (res.ok) {
                        let j = null;
                        try { j = await res.json(); } catch (e) {}
                        const parts = j && j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts;
                        const inline = Array.isArray(parts) ? parts.map(p => p.inlineData || p.inline_data).find(d => d && d.data) : null;
                        if (inline) {
                            const mime = inline.mimeType || inline.mime_type || '';
                            const m = /rate=(\d+)/.exec(mime);
                            const rate = m ? parseInt(m[1]) : 24000;
                            quranTtsLsSet('quranTtsGoodModel', model);
                            return quranTtsPcmToWav(quranTtsB64ToBytes(inline.data), rate);
                        }
                        lastErr = { code: 'empty' }; allNoModel = false; break;
                    }
                    const errTxt = await res.text().catch(() => '');
                    if (window.aiGwStop && window.aiGwStop(res)) { const g = res.__gw || {}; throw { code: g.error === 'rate_limit' ? 'rate' : 'quota', gw: g.error || 'pool', message: window.aiGwMessage(res) }; }
                    if (res.status === 429) {
                        const daily = /PerDay|per day|daily/i.test(errTxt);
                        lastErr = { code: daily ? 'quota' : 'rate' };
                        if (!daily) sawRate = true;
                        quranTtsBlockKey(k.id, daily ? 6 * 3600 * 1000 : 8 * 1000);
                        allNoModel = false; break;
                    }
                    if (res.status === 401 || res.status === 403 || (res.status === 400 && /api key/i.test(errTxt))) {
                        lastErr = { code: 'auth' }; quranTtsBlockKey(k.id, 6 * 3600 * 1000); allNoModel = false; break;
                    }
                    if (res.status === 400 && /voice/i.test(errTxt)) throw { code: 'voice' };
                    if (res.status === 404 || (res.status === 400 && /model|not supported|not found/i.test(errTxt))) {
                        lastErr = { code: 'nomodel' }; continue; // نجرب الموديل اللي بعده
                    }
                    if (res.status >= 500) { lastErr = { code: 'server' }; allNoModel = false; await quranTtsSleep(600); break; }
                    lastErr = { code: 'network', status: res.status }; allNoModel = false; break;
                }
                if (allNoModel && lastErr.code === 'nomodel') { quranTtsLsSet('quranTtsModelList', ''); throw lastErr; }
            }
            if (!(sawRate && round === 0)) break;
            await quranTtsSleep(10000); // كل المفاتيح وصلت لحد الدقيقة — نستنى شوية ونعيد مرة واحدة
        }
        throw lastErr;
    }

    // ---------- مقطع صوتي لقطعة نص: من IndexedDB أو من Gemini (وبعدين بيتحفظ) ----------
    const quranTtsInflight = {};
    const quranTtsQueue = [];
    let quranTtsQueueBusy = false;
    // طابور طلبات واحد-واحد (عشان نخفف الضغط على حد الدقيقة)، والمقطع المطلوب سماعه دلوقتي بيتقدّم على التحضير المسبق
    function quranTtsEnqueue(fn, urgent, key) {
        return new Promise((resolve, reject) => {
            const job = { fn, resolve, reject, key };
            if (urgent) quranTtsQueue.unshift(job); else quranTtsQueue.push(job);
            quranTtsPump();
        });
    }
    function quranTtsBump(key) {
        const i = quranTtsQueue.findIndex(j => j.key === key);
        if (i > 0) quranTtsQueue.unshift(quranTtsQueue.splice(i, 1)[0]);
    }
    async function quranTtsPump() {
        if (quranTtsQueueBusy) return;
        quranTtsQueueBusy = true;
        try {
            while (quranTtsQueue.length) {
                const j = quranTtsQueue.shift();
                try { j.resolve(await j.fn()); } catch (e) { j.reject(e); }
            }
        } finally { quranTtsQueueBusy = false; }
    }
    function quranTtsAtomAudio(atom, urgent) {
        if (atom._p) { if (urgent && atom._key) quranTtsBump(atom._key); return atom._p; }
        const voice = atom.voice || quranTtsVoice;
        const key = `${QURAN_TTS_CACHE_VERSION}|${voice}|${quranTtsHash(atom.text)}`;
        atom._key = key;
        atom._p = (async () => {
            try { const hit = await quranTtsDbGet(key); if (hit && hit.wav) return hit.wav; } catch (e) {}
            if (quranTtsInflight[key]) { if (urgent) quranTtsBump(key); return quranTtsInflight[key]; }
            const p = quranTtsEnqueue(async () => {
                try { const again = await quranTtsDbGet(key); if (again && again.wav) return again.wav; } catch (e) {}
                const wav = await quranTtsGenerate(atom.text, voice);
                try { await quranTtsDbPut(key, { wav, t: Date.now(), n: atom.text.length }); } catch (e) { console.error('quranTts: فشل حفظ الصوت', e); }
                return wav;
            }, !!urgent, key);
            quranTtsInflight[key] = p;
            p.then(() => { delete quranTtsInflight[key]; }, () => { delete quranTtsInflight[key]; });
            return p;
        })();
        atom._p.catch(() => { atom._p = null; });
        return atom._p;
    }

    // ---------- تنضيف النص وتقسيمه ----------
    function quranTtsCleanText(t) {
        return String(t || '')
            .replace(/<[^>]*>/g, ' ')
            .replace(/https?:\/\/\S+/g, ' ')
            .replace(/[ۖ-۞۩]/g, '')
            .replace(/[﴾﴿«»{}\[\]"“”]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }
    function quranTtsSplitChunks(text, firstMax) {
        const sents = text.split(/(?<=[.!?؟۔。！？\n])\s+/);
        const out = [];
        let cur = '';
        const limit = () => (out.length === 0 && firstMax) ? firstMax : QURAN_TTS_CHUNK_MAX;
        const push = () => { if (cur.trim()) out.push(cur.trim()); cur = ''; };
        sents.forEach(s => {
            if (!s) return;
            if (s.length > limit()) {
                push();
                let rest = s;
                while (rest.length > limit()) {
                    const max = limit();
                    let cut = rest.lastIndexOf('،', max);
                    if (cut < max * 0.4) cut = rest.lastIndexOf(',', max);
                    if (cut < max * 0.4) cut = rest.lastIndexOf(' ', max);
                    if (cut <= 0) cut = max;
                    out.push(rest.slice(0, cut + 1).trim());
                    rest = rest.slice(cut + 1);
                }
                cur = rest;
                return;
            }
            if (cur && (cur + ' ' + s).length > limit()) push();
            cur = cur ? cur + ' ' + s : s;
        });
        push();
        return out.filter(Boolean);
    }
    function quranTtsTextToAtoms(text, lang, isFirst) {
        return quranTtsSplitChunks(text, isFirst ? QURAN_TTS_CHUNK_FIRST : 0)
            .filter(c => /[\p{L}\p{N}]/u.test(c)) // مقطع من علامات ترقيم بس مفيش داعي نبعته لـ Gemini
            .map(c => ({ kind: 'tts', text: c, lang: lang || 'ar', voice: quranTtsVoice }));
    }

    // ---------- رصد الآيات المقتبسة جوه التفسير ومطابقتها بنص القرآن المحلي ----------
    let quranTtsQIndex = null;
    // "هيكل الحروف": بنشيل حروف المد (ا و ي ى ء) والتشكيل وبنوحّد ة/ه، عشان إملاء التفسير (ذلك، السماوات، الصلاة...)
    // يطابق الرسم العثماني (ذٰلك، ٱلسَّمَٰوَٰت، ٱلصَّلَوٰة...) من غير ما نخمّن شكل الإملاء
    function quranTtsFold(s) {
        return String(s).replace(/ـ/g, '').replace(/[ةھ]/g, 'ه').replace(/[اوىيءؤئأإآٱی]/g, '').replace(/[^ء-ي]/g, '');
    }
    function quranTtsBuildIndex() {
        if (quranTtsQIndex) return quranTtsQIndex;
        const idx = [];
        for (let sn = 1; sn <= 114; sn++) {
            const sd = QURAN_OFFLINE_DATA[String(sn)];
            if (!sd || !Array.isArray(sd.verses)) continue;
            sd.verses.forEach((v, i) => {
                idx.push({ s: sn, a: i + 1, v: [quranTtsFold(quranNormalizeForSearch(v, 2).normalized)] });
            });
        }
        quranTtsQIndex = idx;
        return idx;
    }
    // بيرجّع [[سورة، آية], ...] لو النص المقتبس آية كاملة (أو أغلبها ≥ 60%) أو كذا آية كاملة ورا بعض، وإلا null
    const quranTtsMatchMemo = new Map();
    function quranTtsMatchQuote(inner, ctxS, ctxA) {
        const mk = ctxS + ':' + ctxA + '|' + inner;
        if (quranTtsMatchMemo.has(mk)) return quranTtsMatchMemo.get(mk);
        const r = quranTtsMatchQuoteRaw(inner, ctxS, ctxA);
        if (quranTtsMatchMemo.size > 3000) quranTtsMatchMemo.clear();
        quranTtsMatchMemo.set(mk, r);
        return r;
    }
    function quranTtsMatchQuoteRaw(inner, ctxS, ctxA) {
        const wc = inner.trim().split(/\s+/).filter(w => /[ء-ي]/.test(w)).length;
        if (wc < 3) return null;
        const q = quranTtsFold(quranNormalizeForSearch(inner, 2).normalized);
        if (q.length < 8) return null;
        const idx = quranTtsBuildIndex();
        const rank = (it, cov) => (it.s === ctxS && it.a === ctxA ? 3 : (it.s === ctxS ? 2 : 0)) + cov;

        let best = null;
        for (const it of idx) {
            for (const v of it.v) {
                if (v.indexOf(q) !== -1) {
                    const cov = q.length / v.length;
                    const sc = rank(it, cov);
                    if (!best || sc > best.sc) best = { it, cov, sc };
                    break;
                }
            }
        }
        if (best && best.cov >= 0.6) return [[best.it.s, best.it.a]];

        // كذا آية ورا بعض (بتبدأ من أول آية كاملة)
        let bestChain = null;
        for (let i = 0; i < idx.length; i++) {
            if (!idx[i].v.some(x => q.startsWith(x))) continue;
            let pos = 0, j = i, seq = [], ok = true;
            while (pos < q.length && j < idx.length && idx[j].s === idx[i].s) {
                const rest = q.slice(pos);
                const full = idx[j].v.find(x => rest.startsWith(x));
                if (full) { seq.push(j); pos += full.length; j++; continue; }
                const part = idx[j].v.find(x => x.startsWith(rest) && rest.length / x.length >= 0.6);
                if (part) { seq.push(j); pos = q.length; }
                break;
            }
            if (pos === q.length && seq.length >= 2) {
                const sc = rank(idx[i], 1);
                if (!bestChain || sc > bestChain.sc) bestChain = { seq, sc };
            }
        }
        if (bestChain) return bestChain.seq.map(j => [idx[j].s, idx[j].a]);
        return null;
    }
    const QURAN_TTS_QUOTE_SRC = '﴿([^﴾]+)﴾|«([^»]+)»|\\{([^{}]+)\\}|\\(([^()]+)\\)|\\[([^\\[\\]]+)\\]|"([^"]+)"|“([^”]+)”';
    function quranTtsSplitQuotes(raw) {
        const re = new RegExp(QURAN_TTS_QUOTE_SRC, 'g');
        const out = [];
        let last = 0, m;
        while ((m = re.exec(raw)) !== null) {
            const inner = m.slice(1).find(x => x !== undefined) || '';
            const words = inner.trim().split(/\s+/).filter(w => /[ء-ي]/.test(w)).length;
            if (words < 3) continue; // أقواس عادية قصيرة — بتفضل جزء من النص
            if (m.index > last) out.push({ type: 'text', text: raw.slice(last, m.index) });
            out.push({ type: 'quote', inner, raw: m[0] });
            last = m.index + m[0].length;
        }
        if (last < raw.length) out.push({ type: 'text', text: raw.slice(last) });
        return out;
    }
    // نص تفسير → قايمة مقاطع: كلام (Gemini) + آيات (صوت القارئ)
    async function quranTtsAtomsFromRich(raw, s, a, lang) {
        if (!quranTtsSheikhQuotes) return quranTtsTextToAtoms(quranTtsCleanText(raw), lang, true);
        const atoms = [];
        let buf = '';
        const flush = () => {
            const t = quranTtsCleanText(buf);
            if (t) atoms.push(...quranTtsTextToAtoms(t, lang, atoms.length === 0));
            buf = '';
        };
        const segs = quranTtsSplitQuotes(raw);
        let lastYield = performance.now();
        for (const sg of segs) {
            if (sg.type === 'text') { buf += sg.text; continue; }
            // نسيب المتصفح يتنفس: لو عدّى ~12ms من غير توقف نكمل بعد دورة رسم
            if (performance.now() - lastYield > 12) { await new Promise(r => setTimeout(r, 0)); lastYield = performance.now(); }
            let m = null;
            try { m = quranTtsMatchQuote(sg.inner, s, a); } catch (e) { console.error('quranTts: مطابقة الآية فشلت', e); }
            if (m) {
                flush();
                m.forEach(([ss, aa]) => atoms.push({ kind: 'url', url: quranBuildAudioUrl(quranReciter, ss, aa), s: ss, a: aa }));
            } else {
                buf += ' ' + sg.inner + ' ';
            }
        }
        flush();
        return atoms;
    }

    // ---------- جلب النصوص ----------
    async function quranTtsFetchTafsirRaw(s, a) {
        const def = quranEffectiveTafsirDef();
        if (!def) throw { code: 'notafsir' };
        const rawKey = `raw|${def.id}|${s}|${a}`;
        try { const hit = await quranTtsDbGet(rawKey); if (hit && hit.raw) return hit.raw; } catch (e) {}
        try {
            const txt = await quranFetchTafsirText(def, s, a);
            if (txt) { quranTtsDbPut(rawKey, { raw: txt, t: Date.now() }).catch(() => {}); }
            return txt;
        }
        catch (e) {
            const fb = quranDownloadedTafsirFallback(def);
            if (fb) return await quranFetchTafsirText(fb, s, a);
            throw { code: (e && e.name === 'TypeError') ? 'offline' : 'network' };
        }
    }
    async function quranTtsBuildTafsirAtoms(s, a) {
        const raw = await quranTtsFetchTafsirRaw(s, a);
        const atoms = await quranTtsAtomsFromRich(raw, s, a, 'ar');
        if (!atoms.length) throw { code: 'notext' };
        return atoms;
    }
    async function quranTtsBuildTranslationAtoms(s, a) {
        const id = quranSelectedTranslationId;
        if (id === 'none') throw { code: 'notrans' };
        let t = quranTranslationTextFor(s, a);
        if (!t) { try { await quranTranslationEnsureLoaded(id); } catch (e) {} t = quranTranslationTextFor(s, a); }
        const clean = quranTtsCleanText(t);
        if (!clean) throw { code: 'notext' };
        return quranTtsTextToAtoms(clean, id, true);
    }
    function quranTtsAyahAtom(s, a) {
        return { kind: 'url', url: quranBuildAudioUrl(quranReciter, s, a), s, a };
    }

    // ---------- المشغّل (جلسة واحدة في كل مرة) ----------
    const QTTS = { audio: null, unlocked: false, session: 0, state: 'idle', keys: new Set(), curUrl: null, resolveCur: null, onFinish: null, chain: false, deviceSpeaking: false };

    function quranTtsAudioEl() {
        if (!QTTS.audio) { QTTS.audio = new Audio(); QTTS.audio.preload = 'auto'; }
        return QTTS.audio;
    }
    function quranTtsUnlock() {
        try {
            if (QTTS.unlocked || QTTS.state !== 'idle') return;
            const a = quranTtsAudioEl();
            a.src = QURAN_TTS_SILENT_WAV;
            const p = a.play();
            if (p && p.then) p.then(() => { QTTS.unlocked = true; if (QTTS.state === 'idle') a.pause(); }).catch(() => {});
        } catch (e) {}
    }
    function quranTtsIsActive() { return QTTS.state !== 'idle'; }

    function quranTtsBtnLabel(btn, act) {
        const idle = btn.dataset.idle;
        if (!act) return idle || '🔊';
        const st = QTTS.state;
        if (idle) return st === 'loading' ? '⏳ جاري التحضير…' : (st === 'paused' ? '▶️ كمّل' : '⏸️ إيقاف مؤقت');
        return st === 'loading' ? '⏳' : (st === 'paused' ? '▶️' : '⏸️');
    }
    function quranTtsBtnHtml(key, extraClass) {
        const act = QTTS.state !== 'idle' && QTTS.keys.has(key);
        const icon = !act ? '🔊' : (QTTS.state === 'loading' ? '⏳' : (QTTS.state === 'paused' ? '▶️' : '⏸️'));
        return `<button type="button" class="qtts-btn${act ? ' active' : ''}${act && QTTS.state === 'loading' ? ' loading' : ''}${extraClass ? ' ' + extraClass : ''}" data-ttskey="${key}" onclick="event.stopPropagation(); quranTtsInlineTap(this)" title="قراءة بالصوت">${icon}</button>`;
    }
    function quranTtsRefreshUI() {
        document.querySelectorAll('.qtts-btn[data-ttskey]').forEach(b => {
            const act = QTTS.state !== 'idle' && QTTS.keys.has(b.dataset.ttskey);
            b.classList.toggle('active', act);
            b.classList.toggle('loading', act && QTTS.state === 'loading');
            b.textContent = quranTtsBtnLabel(b, act);
        });
        if (QTTS.chain && QTTS.state !== 'idle') {
            try { setPlayPauseIcons(QTTS.state === 'paused' ? '▶️' : '⏸️'); } catch (e) {}
        }
    }

    function quranTtsStop() {
        QTTS.session++;
        QTTS.state = 'idle';
        QTTS.keys = new Set();
        QTTS.chain = false;
        QTTS.onFinish = null;
        try { const a = QTTS.audio; if (a) { a.onended = null; a.onerror = null; if (!a.src || a.src.indexOf('data:audio/wav;base64,UklGRiQ') !== 0) a.pause(); } } catch (e) {}
        try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch (e) {}
        QTTS.deviceSpeaking = false;
        if (QTTS.resolveCur) { const r = QTTS.resolveCur; QTTS.resolveCur = null; r(); }
        if (QTTS.curUrl) { try { URL.revokeObjectURL(QTTS.curUrl); } catch (e) {} QTTS.curUrl = null; }
        quranTtsRefreshUI();
    }
    function quranTtsToggle() {
        const a = quranTtsAudioEl();
        if (QTTS.state === 'playing') {
            if (QTTS.deviceSpeaking) { try { window.speechSynthesis.pause(); } catch (e) {} } else { a.pause(); }
            QTTS.state = 'paused';
        } else if (QTTS.state === 'paused') {
            if (QTTS.deviceSpeaking) { try { window.speechSynthesis.resume(); } catch (e) {} } else { a.play().catch(() => {}); }
            QTTS.state = 'playing';
        } else if (QTTS.state === 'loading') {
            quranTtsStop(); return;
        }
        quranTtsRefreshUI();
    }

    function quranTtsPlayUrl(src, rate) {
        return new Promise(resolve => {
            const a = quranTtsAudioEl();
            let finished = false;
            const done = () => { if (finished) return; finished = true; a.onended = null; a.onerror = null; if (QTTS.resolveCur === done) QTTS.resolveCur = null; resolve(); };
            QTTS.resolveCur = done;
            a.onended = done;
            a.onerror = done;
            try { a.defaultPlaybackRate = rate; } catch (e) {}
            a.src = src;
            try { a.playbackRate = rate; } catch (e) {}
            try { a.volume = (typeof quranMuted !== 'undefined' && quranMuted) ? 0 : clamp0to1(quranBoostLevel); } catch (e) {}
            const p = a.play();
            if (p && p.catch) p.catch(() => { done(); });
        });
    }
    function quranTtsDeviceSpeak(text, lang) {
        return new Promise(resolve => {
            if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') { resolve(); return; }
            const u = new SpeechSynthesisUtterance(text);
            const l = String(lang || 'ar');
            u.lang = l === 'ar' ? 'ar-SA' : l;
            u.rate = quranTtsRate;
            const v = (window.speechSynthesis.getVoices() || []).find(x => (x.lang || '').toLowerCase().indexOf(l.slice(0, 2).toLowerCase()) === 0);
            if (v) u.voice = v;
            let finished = false;
            const done = () => { if (finished) return; finished = true; QTTS.deviceSpeaking = false; if (QTTS.resolveCur === done) QTTS.resolveCur = null; resolve(); };
            QTTS.resolveCur = done;
            QTTS.deviceSpeaking = true;
            u.onend = done; u.onerror = done;
            window.speechSynthesis.speak(u);
        });
    }

    // builder: async () => atoms[]  |  opts: { chain, onFinish }
    async function quranTtsStart(keys, builder, opts) {
        quranTtsUnlock();
        quranTtsStop();
        const sid = ++QTTS.session;
        QTTS.keys = new Set(keys);
        QTTS.state = 'loading';
        QTTS.chain = !!(opts && opts.chain);
        QTTS.onFinish = (opts && opts.onFinish) || null;
        quranTtsRefreshUI();

        let atoms = [];
        let firstErr = null;
        try { atoms = await builder(); }
        catch (e) { firstErr = e || { code: 'network' }; }
        if (sid !== QTTS.session) return;

        let abortTts = false;
        for (let i = 0; i < atoms.length; i++) {
            if (sid !== QTTS.session) return;
            const atom = atoms[i];
            // المقطع المطلوب دلوقتي الأول (أولوية)، وبعدين تحضير مسبق لمقطعين جايين من غير ما نوقف التشغيل
            let curP = null;
            if (atom.kind === 'tts' && !abortTts) { curP = quranTtsAtomAudio(atom, true); curP.catch(() => {}); }
            let ahead = 0;
            for (let j = i + 1; j < atoms.length && ahead < 2 && !abortTts; j++) {
                if (atoms[j].kind === 'tts') { quranTtsAtomAudio(atoms[j], false).catch(() => {}); ahead++; }
            }
            let src = null;
            QTTS.state = 'loading'; quranTtsRefreshUI();
            try {
                if (atom.kind === 'url') {
                    src = await quranResolveAudioSrc(atom.url);
                } else {
                    if (abortTts) continue;
                    const wav = await (curP || quranTtsAtomAudio(atom, true));
                    if (sid !== QTTS.session) return;
                    src = URL.createObjectURL(new Blob([wav], { type: 'audio/wav' }));
                    QTTS.curUrl = src;
                }
            } catch (e) {
                if (sid !== QTTS.session) return;
                if (atom.kind === 'tts') {
                    if (quranTtsDeviceFallback) {
                        QTTS.state = 'playing'; quranTtsRefreshUI();
                        await quranTtsDeviceSpeak(atom.text, atom.lang);
                        continue;
                    }
                    firstErr = firstErr || e;
                    if (e && ['offline', 'quota', 'auth', 'nomodel', 'voice', 'rate'].includes(e.code)) abortTts = true;
                }
                continue;
            }
            if (sid !== QTTS.session) return;
            QTTS.state = 'playing'; quranTtsRefreshUI();
            await quranTtsPlayUrl(src, atom.kind === 'tts' ? quranTtsRate : 1);
            if (QTTS.curUrl) { try { URL.revokeObjectURL(QTTS.curUrl); } catch (e) {} QTTS.curUrl = null; }
        }
        if (sid !== QTTS.session) return;
        QTTS.state = 'idle'; QTTS.keys = new Set(); QTTS.chain = false;
        quranTtsRefreshUI();
        if (firstErr) quranTtsToast('⚠️ ' + quranTtsErrText(firstErr));
        const cb = QTTS.onFinish; QTTS.onFinish = null;
        if (cb) { try { cb(); } catch (e) { console.error(e); } }
    }

    // ---------- نقط الدخول (أزرار / قايمة ⋮ / نافذة التفسير) ----------
    function quranTtsToggleOrStart(key, keys, builder, opts) {
        if (QTTS.state !== 'idle' && QTTS.keys.has(key)) { quranTtsToggle(); return; }
        quranTtsStart(keys, builder, opts);
    }
    function quranTtsEnsureTafsirSelected() {
        if (quranSelectedTafsirId === 'none') {
            quranSelectedTafsirId = 'ibnkathir';
            quranTtsLsSet('quranTafsirId', 'ibnkathir');
            try { quranUpdateTafsirValueLabel(); quranRenderTafsirPicker(); } catch (e) {}
        }
    }
    // قراءة مستقلة (تفسير / ترجمة / آية+شرح) مع التكرار والانتقال التلقائي للآية اللي بعدها حسب الإعدادات
    function quranTtsAyahCountOf(s) {
        if (quranCurrentSurah && quranCurrentSurah.number === s && quranCurrentSurah.ayahs) return quranCurrentSurah.ayahs.length;
        const m = (typeof QURAN_OFFLINE_DATA !== 'undefined' && QURAN_OFFLINE_DATA[String(s)]) || null;
        return m ? (m.numberOfAyahs || m.count || 0) : 0;
    }
    function quranTtsBuilderFor(kind, s, a) {
        if (kind === 't') return () => quranTtsBuildTafsirAtoms(s, a);
        if (kind === 'r') return () => quranTtsBuildTranslationAtoms(s, a);
        const kinds = quranTtsExplainKinds();
        return async () => {
            let atoms = [quranTtsAyahAtom(s, a)];
            if (kinds.includes('tafsir')) atoms = atoms.concat(await quranTtsBuildTafsirAtoms(s, a));
            if (kinds.includes('translation')) atoms = atoms.concat(await quranTtsBuildTranslationAtoms(s, a));
            return atoms;
        };
    }
    function quranTtsRunStandalone(kind, s, a, round) {
        const key = `${kind}:${s}:${a}`;
        const total = Math.max(1, parseInt(quranTtsRepeat) || 1);
        quranTtsStart([key], quranTtsBuilderFor(kind, s, a), { onFinish: () => {
            if (round + 1 < total) { quranTtsRunStandalone(kind, s, a, round + 1); return; }
            if (quranTtsAutoNext) {
                const n = quranTtsAyahCountOf(s);
                if (a + 1 <= n) {
                    quranTtsRunStandalone(kind, s, a + 1, 0);
                }
            }
        } });
    }
    function quranTtsStandaloneTap(kind, s, a) {
        const key = `${kind}:${s}:${a}`;
        if (QTTS.state !== 'idle' && QTTS.keys.has(key)) { quranTtsToggle(); return; }
        quranTtsRunStandalone(kind, s, a, 0);
    }
    function quranTtsReadTafsir(s, a) {
        quranTtsEnsureTafsirSelected();
        quranTtsStandaloneTap('t', s, a);
    }
    function quranTtsReadTranslation(s, a) {
        if (quranSelectedTranslationId === 'none') { showToast('اختار لغة الترجمة الأول من إعدادات العرض'); return; }
        quranTtsStandaloneTap('r', s, a);
    }
    // الآية بصوت القارئ ثم الشرح (حسب اختيار "بعد تلاوة كل آية"، وإلا التفسير لو متاح وإلا الترجمة)
    function quranTtsExplainKinds() {
        if (quranTtsAfter === 'both') return ['tafsir', 'translation'];
        if (quranTtsAfter === 'tafsir' || quranTtsAfter === 'translation') return [quranTtsAfter];
        return quranSelectedTafsirId !== 'none' ? ['tafsir'] : (quranSelectedTranslationId !== 'none' ? ['translation'] : ['tafsir']);
    }
    function quranTtsReadChain(s, a) {
        const kinds = quranTtsExplainKinds();
        if (kinds.includes('tafsir')) quranTtsEnsureTafsirSelected();
        quranTtsStandaloneTap('c', s, a);
    }
    function quranTtsInlineTap(btn) {
        const [k, s, a] = String(btn.dataset.ttskey).split(':');
        if (k === 't') quranTtsReadTafsir(Number(s), Number(a));
        else if (k === 'r') quranTtsReadTranslation(Number(s), Number(a));
        else if (k === 'c') quranTtsReadChain(Number(s), Number(a));
        else if (k === 'p') quranTtsPreviewVoice(s);
    }
    function quranTtsModalTap(which) {
        if (!quranTafsirViewTarget) return;
        const { surah, ayah } = quranTafsirViewTarget;
        if (which === 'chain') quranTtsReadChain(surah, ayah); else quranTtsReadTafsir(surah, ayah);
    }
    function quranTtsSyncModalKeys() {
        if (!quranTafsirViewTarget) return;
        const { surah, ayah } = quranTafsirViewTarget;
        const t = document.getElementById('qtvTtsTafsirBtn'), c = document.getElementById('qtvTtsChainBtn');
        if (t) t.dataset.ttskey = `t:${surah}:${ayah}`;
        if (c) c.dataset.ttskey = `c:${surah}:${ayah}`;
        quranTtsRefreshUI();
    }

    // ---------- بعد تلاوة الآية بصوت القارئ → يقرأ التفسير/الترجمة (من الإعدادات) ----------
    function quranTtsAfterAyah(ayahNum, done) {
        const s = quranCurrentSurah ? quranCurrentSurah.number : null;
        if (!s) { done(); return; }
        const wantTafsir = (quranTtsAfter === 'tafsir' || quranTtsAfter === 'both') && quranSelectedTafsirId !== 'none';
        const wantTr = (quranTtsAfter === 'translation' || quranTtsAfter === 'both') && quranSelectedTranslationId !== 'none';
        if (!wantTafsir && !wantTr) {
            quranTtsToast('اختار تفسير أو ترجمة من إعدادات العرض الأول عشان يتقرأ بعد الآية');
            done(); return;
        }
        const keys = [];
        if (wantTafsir) keys.push(`t:${s}:${ayahNum}`);
        if (wantTr) keys.push(`r:${s}:${ayahNum}`);
        quranTtsStart(keys, async () => {
            let atoms = [];
            if (wantTafsir) atoms = atoms.concat(await quranTtsBuildTafsirAtoms(s, ayahNum));
            if (wantTr) atoms = atoms.concat(await quranTtsBuildTranslationAtoms(s, ayahNum));
            return atoms;
        }, { chain: true, onFinish: done });
    }
    // تجهيز أول مقطع من شرح الآية الحالية وانت لسه سامع القارئ، عشان مفيش فاصل
    async function quranTtsPrefetchAyah(s, a) {
        try {
            const wantTafsir = (quranTtsAfter === 'tafsir' || quranTtsAfter === 'both') && quranSelectedTafsirId !== 'none';
            const wantTr = (quranTtsAfter === 'translation' || quranTtsAfter === 'both') && quranSelectedTranslationId !== 'none';
            if (navigator.onLine === false) return;
            let first = null;
            if (wantTafsir) { const at = await quranTtsBuildTafsirAtoms(s, a); first = at.find(x => x.kind === 'tts'); }
            else if (wantTr) { const at = await quranTtsBuildTranslationAtoms(s, a); first = at.find(x => x.kind === 'tts'); }
            if (first) quranTtsAtomAudio(first).catch(() => {});
        } catch (e) { /* التحضير المسبق اختياري — أي فشل هنا مش مهم */ }
    }

    // ---------- الإعدادات ----------
    function quranTtsSetAfter(m) {
        quranTtsAfter = m; quranTtsLsSet('quranTtsAfter', m);
        quranRenderTtsSettings();
    }
    // ===== تنزيل التفسير مقروء (صوت) للأوفلاين: سورة أو القرآن كامل — بيكمّل من آخر آية لو النت وقع =====
    const QURAN_TAFAUD_KEY = 'app_quran_tafaud_prog';
    let quranTafAud = {};   // { "tafsirId|voice": { last: { surahNumber: lastAyahDone } } }
    try { quranTafAud = JSON.parse(localStorage.getItem(QURAN_TAFAUD_KEY) || '{}') || {}; } catch (e) { quranTafAud = {}; }
    let quranTafAudJob = null;
    function quranTafAudSave() { try { localStorage.setItem(QURAN_TAFAUD_KEY, JSON.stringify(quranTafAud)); } catch (e) {} }
    function quranTafAudKey() { return `${quranSelectedTafsirId}|${quranTtsVoice}`; }
    function quranTafAudSurahTarget() {
        if (typeof quranTafsirViewTarget !== 'undefined' && quranTafsirViewTarget && quranTafsirViewTarget.surah) return quranTafsirViewTarget.surah;
        return quranCurrentSurah ? quranCurrentSurah.number : null;
    }
    function quranTafAudRenderBar() {
        const el = document.getElementById('qdsTafAudBar');
        if (!el) return;
        const job = quranTafAudJob;
        if (job) {
            const pct = job.total ? Math.min(100, Math.floor((job.done / job.total) * 100)) : 0;
            const what = job.mode === 'full' ? 'القرآن كامل' : 'السورة';
            const label = job.status === 'paused' ? `⏸️ ${job.pauseMsg || 'بحاول تاني...'}` : `⬇️ جاري تجهيز التفسير مقروء (${what})`;
            el.innerHTML = `<div class="quran-dl-progress-label"><span>${label}</span><span>${pct}% <button type="button" class="qdl-x" onclick="quranTafAudCancel()">✖</button></span></div>
                <div class="quran-dl-progress-track"><div class="quran-dl-progress-fill" style="width:${pct}%;"></div></div>`;
            return;
        }
        const rec = quranTafAud[quranTafAudKey()];
        let done = 0;
        if (rec && rec.last) Object.keys(rec.last).forEach(k => { done += rec.last[k] || 0; });
        const total = (typeof quranTotalAyahsCount === 'function' && quranTotalAyahsCount()) || 6236;
        if (!done) { el.innerHTML = ''; return; }
        const pct = Math.min(100, Math.floor((done / total) * 100));
        el.innerHTML = `<div class="quran-dl-progress-label"><span>📥 متنزّل مقروء من التفسير ده: ${quranToArabicNum(done)} آية</span><span>${pct}% من القرآن</span></div>
            <div class="quran-dl-progress-track"><div class="quran-dl-progress-fill" style="width:${pct}%;"></div></div>`;
    }
    function quranTafAudCancel() {
        if (!quranTafAudJob) return;
        quranTafAudJob.cancelled = true;
        showToast('⏹️ بيتوقف... اللي اتنزّل فضل محفوظ');
    }
    function quranTafAudChoice(anchor) {
        if (quranTafAudJob) { quranOpenPopover(anchor, [{ label: '⏹️ إيقاف التنزيل', fn: () => quranTafAudCancel() }]); return; }
        const items = [{ label: '⬇️ القرآن كامل', fn: () => quranTafAudStart('full') }];
        if (quranTafAudSurahTarget()) items.unshift({ label: '⬇️ السورة دي بس', fn: () => quranTafAudStart('surah') });
        quranOpenPopover(anchor, items);
    }
    async function quranTafAudStart(mode) {
        if (quranTafAudJob) { showToast('⏳ في تنزيل تفسير شغّال بالفعل'); return; }
        quranTtsEnsureTafsirSelected();
        if (!quranSurahList || quranSurahList.length !== 114) { try { await loadQuranSurahList(); } catch (e) {} }
        const counts = n => { const m = (quranSurahList || []).find(x => x.number === n); return m ? (m.numberOfAyahs || 0) : 0; };
        let surahs;
        if (mode === 'surah') {
            const n = quranTafAudSurahTarget();
            if (!n) { showToast('افتح سورة الأول'); return; }
            surahs = [n];
        } else surahs = (quranSurahList || []).map(x => x.number);
        const sk = quranTafAudKey();
        const rec = quranTafAud[sk] || (quranTafAud[sk] = { last: {} });
        let total = 0, done = 0;
        surahs.forEach(n => { total += counts(n); done += Math.min(rec.last[n] || 0, counts(n)); });
        if (!total) { showToast('⚠️ مقدرتش أحدد السورة'); return; }
        if (done >= total) { showToast('✅ التفسير ده متنزّل مقروء بالفعل'); return; }
        if (navigator.onLine === false) { showToast('⚠️ محتاج نت عشان تجهّز الصوت أول مرة'); return; }
        const job = { mode, cancelled: false, status: 'running', done, total, reason: null };
        quranTafAudJob = job;
        quranTafAudRenderBar();
        showToast(mode === 'full' ? '⬇️ بدأ تنزيل التفسير مقروء للقرآن كامل — ممكن ياخد وقت طويل' : '⬇️ بدأ تنزيل التفسير مقروء للسورة');
        let lastSave = 0;
        try {
            outer:
            for (const n of surahs) {
                const cnt = counts(n);
                for (let a = (rec.last[n] || 0) + 1; a <= cnt; a++) {
                    if (job.cancelled) break outer;
                    let ok = false, tries = 0;
                    while (!ok && !job.cancelled) {
                        try {
                            const atoms = await quranTtsBuildTafsirAtoms(n, a);
                            for (const at of atoms) {
                                if (job.cancelled) break;
                                if (at.kind === 'tts') await quranTtsAtomAudio(at, false);
                            }
                            if (!job.cancelled) ok = true;
                        } catch (e) {
                            const code = e && e.code;
                            if (code === 'notext' || code === 'notafsir') { ok = true; break; }
                            if (code === 'quota' || code === 'auth' || code === 'nomodel' || code === 'voice') { job.reason = code; job.cancelled = true; break; }
                            tries++;
                            if (code !== 'offline' && navigator.onLine !== false && tries > 5) { ok = true; break; } // آية مش راضية تتجهّز: نعدّيها
                            job.status = 'paused';
                            job.pauseMsg = (code === 'offline' || navigator.onLine === false) ? 'مفيش نت — مستني يرجع'
                                : (code === 'rate' ? 'جوجل بتحدّ عدد الطلبات في الدقيقة — بستنى ثواني وأكمّل'
                                : (code === 'empty' ? 'الرد جه فاضي — بعيد المحاولة' : 'السيرفر مشغول — بعيد المحاولة'));
                            quranTafAudRenderBar();
                            if (code === 'offline' || navigator.onLine === false) await quranDlWaitOnline();
                            else await quranTtsSleep(code === 'rate' ? 12000 : 4000);
                            job.status = 'running';
                        }
                    }
                    if (ok) {
                        rec.last[n] = a; job.done++;
                        const now = Date.now();
                        if (now - lastSave > 1500) { lastSave = now; quranTafAudSave(); }
                        quranTafAudRenderBar();
                    }
                }
            }
        } finally {
            quranTafAudSave();
            const finished = !job.cancelled && job.done >= job.total;
            quranTafAudJob = null;
            quranTafAudRenderBar();
            if (finished) showToast('✅ اتنزّل التفسير مقروء — هيشتغل من غير نت');
            else if (job.reason) showToast('⚠️ ' + quranTtsErrText({ code: job.reason }) + ' — اللي اتنزّل محفوظ، كمّل بعدين');
            else showToast('⏹️ اتوقف التنزيل — دوس تاني لو عايز تكمّل');
        }
    }

    function quranTtsSetRepeat(m) {
        quranTtsRepeat = String(m); quranTtsLsSet('quranTtsRepeat', quranTtsRepeat);
        quranRenderTtsSettings();
    }
    function quranTtsToggleAutoNext() {
        quranTtsAutoNext = !quranTtsAutoNext;
        quranTtsLsSet('quranTtsAutoNext', quranTtsAutoNext ? '1' : '0');
        quranRenderTtsSettings();
    }
    function quranTtsSetVoice(id) {
        if (!QURAN_TTS_VOICES.some(v => v.id === id)) return;
        quranTtsVoice = id; quranTtsLsSet('quranTtsVoice', id);
        quranRenderTtsSettings();
    }
    function quranTtsSetRate(v) {
        quranTtsRate = Math.min(1.5, Math.max(0.7, parseFloat(v) || 1));
        quranTtsLsSet('quranTtsRate', String(quranTtsRate));
        const lbl = document.getElementById('qdsTtsRateValue');
        if (lbl) lbl.textContent = quranTtsRate.toFixed(2).replace(/0$/, '') + '×';
        try { if (QTTS.audio && QTTS.state !== 'idle' && !QTTS.deviceSpeaking) QTTS.audio.playbackRate = quranTtsRate; } catch (e) {}
    }
    function quranTtsToggleSheikh() {
        quranTtsSheikhQuotes = !quranTtsSheikhQuotes;
        quranTtsLsSet('quranTtsSheikhQuotes', quranTtsSheikhQuotes ? '1' : '0');
        quranRenderTtsSettings();
    }
    function quranTtsToggleDevice() {
        quranTtsDeviceFallback = !quranTtsDeviceFallback;
        quranTtsLsSet('quranTtsDeviceFallback', quranTtsDeviceFallback ? '1' : '0');
        quranRenderTtsSettings();
    }
    function quranTtsPreviewVoice(id) {
        const key = 'p:' + id;
        quranTtsToggleOrStart(key, [key], async () => [{ kind: 'tts', text: QURAN_TTS_SAMPLE_TEXT, lang: 'ar', voice: id }]);
    }
    async function quranTtsClearCache() {
        if (!confirm('تمسح كل الصوت المحفوظ؟ هيتولّد تاني من النت لما تقرأ.')) return;
        try { await quranTtsDbClear(); quranTafAud = {}; quranTafAudSave(); showToast('🗑️ اتمسح الصوت المحفوظ'); } catch (e) { showToast('⚠️ تعذّر المسح'); }
        quranRenderTtsSettings();
    }
    function quranRenderTtsSettings() {
        const bar = document.getElementById('qdsTtsAfterBar');
        if (bar) bar.innerHTML = quranModeBarHtml(QURAN_TTS_AFTER_MODES, quranTtsAfter, 'quranTtsSetAfter');
        try { quranTafAudRenderBar(); } catch (e) {}
        const vcur = document.getElementById('qdsTtsVoiceCur'); if (vcur) vcur.textContent = quranTtsVoice;
        const rbar = document.getElementById('qdsTtsRepeatBar');
        if (rbar) rbar.innerHTML = quranModeBarHtml(QURAN_TTS_REPEAT_MODES, quranTtsRepeat, 'quranTtsSetRepeat');
        const tn = document.getElementById('qdsTtsAutoNextToggle'); if (tn) tn.classList.toggle('on', quranTtsAutoNext);
        const list = document.getElementById('qdsTtsVoiceList');
        if (list) {
            list.innerHTML = QURAN_TTS_VOICES.map(v => `
                <div class="qtts-voice${quranTtsVoice === v.id ? ' active' : ''}" onclick="quranTtsSetVoice('${v.id}')">
                    <div><div class="qv-name">${v.id}${quranTtsVoice === v.id ? ' ✓' : ''}</div><div class="qv-hint">${v.hint}</div></div>
                    ${quranTtsBtnHtml('p:' + v.id).replace('title="قراءة بالصوت"', 'title="جرّب الصوت"')}
                </div>`).join('');
        }
        const slider = document.getElementById('qdsTtsRateSlider');
        if (slider) slider.value = quranTtsRate;
        const lbl = document.getElementById('qdsTtsRateValue');
        if (lbl) lbl.textContent = quranTtsRate.toFixed(2).replace(/0$/, '') + '×';
        const t1 = document.getElementById('qdsTtsSheikhToggle'); if (t1) t1.classList.toggle('on', quranTtsSheikhQuotes);
        const t2 = document.getElementById('qdsTtsDeviceToggle'); if (t2) t2.classList.toggle('on', quranTtsDeviceFallback);
        const info = document.getElementById('qdsTtsCacheInfo');
        if (info) {
            quranTtsDbStats().then(st => {
                info.textContent = st.count ? `الصوت المحفوظ: ${quranToArabicNum(st.count)} مقطع — ${quranToArabicNum((st.bytes / 1048576).toFixed(1))} ميجا` : 'لسه مفيش صوت محفوظ';
            }).catch(() => { info.textContent = ''; });
        }
    }

    