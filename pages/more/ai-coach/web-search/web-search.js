/* pages/more/ai-coach/web-search/web-search.js — البحث في الإنترنت — المهمة 2 ملاحظة: التطبيق لا يحتاج مفتاح API للبحث. نستخدم APIs عامة تدعم CORS: Wikimedia C */
// =============================
// البحث في الإنترنت — المهمة 2
// =============================
// ملاحظة: التطبيق لا يحتاج مفتاح API للبحث. نستخدم APIs عامة تدعم CORS:
// Wikimedia Commons للصور، وInternet Archive للصوت، وJina/AllOrigins كبحث عام احتياطي للصفحات.
function aiWebEscapeText(value) {
    return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

async function aiFetchJson(url, options = {}) {
    const res = await fetch(url, { ...options, headers: { 'Accept': 'application/json', ...(options.headers || {}) } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
}

async function aiBlobToDataUrl(blob) {
    return await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('تعذر تحويل الصورة'));
        reader.readAsDataURL(blob);
    });
}

async function aiFetchImageAsDataUrl(imageUrl) {
    // نحاول الصورة الأصلية أولًا، ثم نستخدم proxy عام حتى نقدر نحفظها ونعلم عليها بالقلم.
    const candidates = [
        imageUrl,
        'https://images.weserv.nl/?url=' + encodeURIComponent(imageUrl) + '&output=jpg&q=90'
    ];
    let lastError = null;
    for (const url of candidates) {
        try {
            const res = await fetch(url);
            if (!res.ok) throw new Error('HTTP ' + res.status);
            const blob = await res.blob();
            if (!blob || blob.size < 500) throw new Error('الصورة فاضية');
            return await aiBlobToDataUrl(blob);
        } catch (e) { lastError = e; }
    }
    throw lastError || new Error('تعذر جلب الصورة');
}

function aiImageSearchTokens(text) {
    return String(text || '')
        .toLowerCase()
        .replace(/[ًٌٍَُِّْـ]/g, '')
        .replace(/[^\p{L}\p{N}]+/gu, ' ')
        .split(/\s+/)
        .filter(t => t.length >= 2 && !['صورة','صور','هات','هاتلي','عاوز','عاوزة','عن','للشيخ','الشيخ','صوره'].includes(t));
}

function aiScoreImageResult(item, query) {
    const title = String(item.title || '').toLowerCase();
    const desc = String(item.description || '').toLowerCase();
    const hay = (title + ' ' + desc).replace(/[^\p{L}\p{N}]+/gu, ' ');
    const normalizedQuery = String(query || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    const tokens = aiImageSearchTokens(query);
    if (!tokens.length) return 0;

    let score = 0;
    // أهم عامل: مطابقة العبارة المطلوبة نفسها، ثم تغطية كلمات البحث.
    if (title.includes(normalizedQuery)) score += 24;
    if (hay.includes(normalizedQuery)) score += 10;

    let matched = 0;
    for (const token of tokens) {
        if (title.includes(token)) { score += 8; matched++; }
        else if (hay.includes(token)) { score += 3; matched++; }
    }
    if (matched === tokens.length) score += 10;
    else if (matched >= Math.max(1, Math.ceil(tokens.length * 0.7))) score += 4;
    else if (matched <= 1 && tokens.length >= 2) score -= 8;

    // جودة الصورة عامل مساعد فقط، ولا يمكنها رفع نتيجة غير مرتبطة.
    const area = Math.max(0, Number(item.width || 0)) * Math.max(0, Number(item.height || 0));
    if (area >= 1600000) score += 5;
    else if (area >= 800000) score += 3;
    else if (area >= 300000) score += 1;
    if (Number(item.width || 0) >= 1000 && Number(item.height || 0) >= 700) score += 2;

    // تخصيص نوع البحث فقط عندما يظهر النوع في طلب المستخدم، وليس كقاعدة ثابتة للشيوخ.
    const isPerson = /\b(sheikh|imam|reciter|qari|person|portrait)\b|شيخ|إمام|قارئ|شخص|صورة شخصية/.test(normalizedQuery);
    const isPlace = /\b(university|school|mosque|building|campus|city|street|museum)\b|جامعة|مدرسة|مسجد|مبنى|حرم|مدينة|شارع|متحف/.test(normalizedQuery);
    if (isPerson && /portrait|person|sheikh|imam|reciter|qari|شيخ|إمام|قارئ|شخص/.test(hay)) score += 4;
    if (isPlace && /building|campus|university|school|mosque|museum|جامعة|مدرسة|مسجد|مبنى|حرم|متحف/.test(hay)) score += 4;

    // استبعاد واضح للوسائط غير الصورية.
    if (/audio|video|\.mp3|\.ogg|\.wav|\.mp4|ملف صوت|فيديو/.test(hay)) score -= 20;
    return score;
}

function tokensForFilterThreshold(query) {
    const n = aiImageSearchTokens(query).length;
    return n >= 3 ? 9 : n === 2 ? 7 : 6;
}

async function aiSearchWikimediaImages(query, limit = 8, relaxed = false) {
    const q = String(query || '').trim();
    if (!q) return [];
    const cleanName = q
        .replace(/^(هات(لي)?|عاوز(ة)?|اريد|أريد|صورة|صور|ابحث(\s+لي)?|دور(\s+لي)?|هاتلي|وريني)\s+/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    // بحث صور عام: لا نفترض أن المطلوب شيخًا أو شخصًا. ينطبق على أشخاص وأماكن ومبانٍ وجامعات وأشياء وغيرها.
    const variants = [
        `\"${cleanName}\"`,
        cleanName,
        `${cleanName} image`,
        `${cleanName} photo`
    ].filter((v, i, a) => v && a.indexOf(v) === i);

    // نفّذ صيغ البحث بالتوازي بدل ما نستنى كل طلب وراء اللي قبله.
    const batches = await Promise.all(variants.map(async (searchQuery) => {
        const params = new URLSearchParams({
            action: 'query', format: 'json', origin: '*', generator: 'search',
            gsrsearch: searchQuery, gsrnamespace: '6', gsrlimit: String(Math.min(Math.max(limit * 2, 10), 20)),
            prop: 'imageinfo', iiprop: 'url|mime|extmetadata|size', iiurlwidth: '1200'
        });
        try {
            const data = await aiFetchJson('https://commons.wikimedia.org/w/api.php?' + params.toString());
            return Object.values(data?.query?.pages || {}).map(p => {
                const info = p.imageinfo?.[0] || {};
                const meta = info.extmetadata || {};
                const clean = v => String(v?.value || '').replace(/<[^>]+>/g, '').trim();
                return {
                    title: p.title?.replace(/^File:/i, '') || 'صورة من ويكيميديا',
                    url: info.url || info.thumburl,
                    thumbUrl: info.thumburl || info.url,
                    mime: info.mime || 'image/jpeg',
                    width: Number(info.width || 0), height: Number(info.height || 0),
                    description: clean(meta.ImageDescription), source: 'Wikimedia Commons'
                };
            }).filter(item => /^https?:\/\//i.test(item.url || ''));
        } catch (e) { return []; }
    }));
    const all = batches.flat();

    const seen = new Set();
    return all
        .map(item => ({ ...item, _score: aiScoreImageResult(item, q) }))
        .filter(item => {
            const key = String(item.url || '').split('?')[0];
            if (seen.has(key)) return false;
            seen.add(key);
            return relaxed ? true : item._score >= tokensForFilterThreshold(q);
        })
        .sort((a, b) => b._score - a._score)
        .slice(0, Math.min(limit, 10))
        .map(({ _score, ...item }) => item);
}

async function aiSearchInternetText(query, limit = 6) {
    const q = encodeURIComponent(String(query || '').trim());
    if (!q) return [];
    const sources = [
        'https://r.jina.ai/http://www.google.com/search?q=' + q,
        'https://r.jina.ai/https://www.google.com/search?q=' + q,
        'https://api.allorigins.win/raw?url=' + encodeURIComponent('https://www.google.com/search?q=' + q)
    ];
    let raw = '';
    for (const url of sources) {
        try {
            const res = await fetch(url);
            if (!res.ok) continue;
            raw = await res.text();
            if (raw) break;
        } catch (e) {}
    }
    if (!raw) return [];
    const results = [];
    const mdRe = /\[([^\]]{2,220})\]\((https?:\/\/[^)\s]+)\)/g;
    let m;
    while ((m = mdRe.exec(raw)) && results.length < limit * 2) {
        const title = m[1].replace(/\s+/g, ' ').trim();
        const url = m[2].replace(/[&quot;"']+$/g, '');
        if (!/^https?:\/\//i.test(url)) continue;
        if (/google\.(com|ae|co|sa)\/search/i.test(url)) continue;
        if (!results.some(r => r.url === url)) results.push({ title, url });
    }
    const htmlRe = /<a[^>]+href=["'](https?:\/\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    while ((m = htmlRe.exec(raw)) && results.length < limit * 2) {
        const url = m[1];
        const title = m[2].replace(/<[^>]+>/g, ' ').replace(/&[^;]+;/g, ' ').replace(/\s+/g, ' ').trim();
        if (!title || title.length < 2 || /google\.(com|ae|co|sa)\/search/i.test(url)) continue;
        if (!results.some(r => r.url === url)) results.push({ title, url });
    }
    return results.slice(0, limit);
}

// ============================================================================
// طبقة البحث الموثوقة (المرحلة 2): فلتر صلة + فلتر مدة + بحث Gemini المدعوم بجوجل (grounding) + مصادر بديلة + أسباب فشل واضحة
// ============================================================================
function aiNormAr(t) {
    return String(t || '').toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
        .replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/\s+/g, ' ').trim();
}
const AI_SEARCH_STOP = new Set(['هات', 'هاتلي', 'عايز', 'عاوز', 'عاوزه', 'اريد', 'ابحث', 'دور', 'شغل', 'شغللي', 'لي', 'ليا', 'انشوده', 'اناشيد', 'نشيد', 'اغنيه', 'اغاني', 'فيديو', 'فيديوهات', 'مقطع', 'يوتيوب', 'على', 'عن', 'من', 'في', 'ال', 'يا', 'لو', 'سمحت', 'ممكن', 'صوت', 'ملف', 'mp3', 'video', 'song', 'nasheed', 'play', 'the', 'of'].map(aiNormAr));
function aiSearchTokens(q) {
    return aiNormAr(q).split(' ').filter(t => t.length >= 2 && !AI_SEARCH_STOP.has(t));
}
// نسبة كلمات الطلب الموجودة في العنوان (0..1)
function aiRelevance(title, channel, query) {
    const tokens = aiSearchTokens(query);
    if (!tokens.length) return 1;
    const hay = aiNormAr((title || '') + ' ' + (channel || ''));
    const hit = tokens.filter(t => hay.includes(t) || (t.startsWith('ال') && hay.includes(t.slice(2)))).length;
    return hit / tokens.length;
}
function aiWithTimeout(promise, ms) {
    return new Promise((resolve, reject) => {
        const t = setTimeout(() => reject(new Error('timeout')), ms);
        Promise.resolve(promise).then(v => { clearTimeout(t); resolve(v); }, e => { clearTimeout(t); reject(e); });
    });
}
// طلب Gemini منفصل. grounded=true بيفعّل أداة google_search عشان يلاقي مصادر حقيقية. بيعيد المحاولة على مفاتيح تانية.
async function aiGeminiGrounded(prompt, opts) {
    const o = Object.assign({ grounded: true, timeoutMs: 25000 }, opts || {});
    let last = 'unknown';
    for (let attempt = 0; attempt < 3; attempt++) {
        let ctx = null;
        try { ctx = consumeActiveAIKeyContext(); } catch (e) {}
        if (!ctx || !ctx.key) { last = 'no_key'; break; }
        const ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
        const to = setTimeout(() => { try { ctrl && ctrl.abort(); } catch (e) {} }, o.timeoutMs);
        try {
            const body = { contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: 0.1 } };
            if (o.grounded) body.tools = [{ google_search: {} }];
            const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + (window.__aiModelOverride || AI_MODEL) + ':generateContent', {
                method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': ctx.key }, body: JSON.stringify(body), signal: ctrl ? ctrl.signal : undefined
            });
            clearTimeout(to);
            if (res.ok) {
                const j = await res.json();
                const c = (j.candidates || [])[0] || {};
                const text = ((c.content || {}).parts || []).map(x => x.text || '').join('').trim();
                const chunks = ((c.groundingMetadata || {}).groundingChunks || []);
                const sources = chunks.map(x => x.web).filter(w => w && w.uri).map(w => ({ title: w.title || '', url: w.uri }));
                try { bumpAIUsageCount(ctx); } catch (e) {}
                return { ok: true, text, sources };
            }
            last = 'http_' + res.status;
            if ((res.status === 401 || res.status === 403 || res.status === 429) && ctx.isDefault && ctx.index !== -1 && !(window.aiGwStop && window.aiGwStop(res))) {
                if (res.status !== 429) { try { markDefaultKeyExhaustedToday(ctx.index); } catch (e) {} }
                continue;
            }
            if (res.status >= 500) continue;
            break;
        } catch (e) { clearTimeout(to); last = (e && e.name === 'AbortError') ? 'timeout' : 'network'; }
    }
    return { ok: false, error: last };
}
function aiGeminiErrorAr(code) {
    return ({ no_key: 'مفيش مفتاح Gemini شغال', timeout: 'Gemini اتأخر', network: 'مفيش اتصال بالنت', http_429: 'مفاتيح Gemini خلصت حصتها النهارده', http_403: 'مفتاح Gemini مرفوض', http_401: 'مفتاح Gemini غلط' })[code] || ('Gemini رجّع خطأ (' + code + ')');
}
async function aiYtOembed(id) {
    try {
        const r = await aiWithTimeout(fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + id)), 8000);
        if (!r.ok) return null;
        const j = await r.json();
        return { title: j.title || '', channel: j.author_name || '' };
    } catch (e) { return null; }
}
// مرشحين فيديوهات عن طريق بحث Gemini المدعوم بجوجل، وكل معرّف بيتأكد منه عن طريق oEmbed (عشان ماحدش يخترع معرّفات)
async function aiGroundedYouTubeCandidates(query, limit) {
    const g = await aiGeminiGrounded('دوّر في جوجل ويوتيوب عن: "' + query + '". رجّع JSON array بس (من غير شرح ومن غير markdown) لأفضل ' + Math.max(4, limit * 2) + ' فيديو يوتيوب حقيقي ومطابق تمامًا للمطلوب، شكل كل عنصر {"videoId":"","title":"","channel":""}. ممنوع تخترع معرّفات؛ لو مش متأكد من المعرّف سيب العنصر.');
    if (!g.ok) return { items: [], error: aiGeminiErrorAr(g.error) };
    const ids = [];
    const addId = id => { if (id && /^[A-Za-z0-9_-]{11}$/.test(id) && !ids.includes(id)) ids.push(id); };
    try { const m = g.text.match(/\[[\s\S]*\]/); if (m) JSON.parse(m[0]).forEach(x => addId(String((x && x.videoId) || '').trim())); } catch (e) {}
    const re = /(?:youtube\.com\/(?:watch\?[^\s"']*?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/g; let m;
    while ((m = re.exec(g.text + ' ' + g.sources.map(x => x.url).join(' ')))) addId(m[1]);
    const verified = await Promise.all(ids.slice(0, 10).map(async id => {
        const o = await aiYtOembed(id);
        return o ? { videoId: id, title: o.title || 'فيديو YouTube', channel: o.channel || 'YouTube', url: 'https://www.youtube.com/watch?v=' + id, thumbnail: 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg', duration: 0, _verified: true } : null;
    }));
    return { items: verified.filter(Boolean), error: verified.some(Boolean) || !ids.length ? '' : 'المعرّفات اللي Gemini رجّعها مش حقيقية' };
}
// بحث يوتيوب ذكي: مصادر متعددة + تأكيد العناوين + فلتر صلة + فلتر مدة. بيرجّع { items, lowConfidence, diag }
async function aiSmartYouTube(query, limit, opts) {
    const o = opts || {};
    const n = Math.max(1, Math.min(6, Number(limit) || 5));
    const diag = [];
    const qn = aiNormAr(query);
    const wantsLong = /كامل|كامله|ساعه|ساعات|ختمه|بالكامل|full|album|hour/.test(qn);
    // تفضيل الموسيقى: "بدون موسيقى" / "بالموسيقى" بتتشال من عبارة البحث الأساسية وبتتحوّل لتفضيل في الترتيب
    const wantNoMusic = /(بدون|من غير|بلا)\s*(ال)?(موسيق|ايقاع|الات|معازف)|vocals?\s*only|no\s*music|a\s*cappella|acapella|اكابيلا/.test(qn);
    const wantMusic = !wantNoMusic && /(بال|مع\s*(ال)?)(موسيق|ايقاع|الات)|with\s*music/.test(qn);
    const relQ = (String(query).replace(/(بدون|من غير|بلا|مع|ب)\s*(ال)?\s*(موسيقى|موسيقي|موسيقا|إيقاع|ايقاع|آلات|الات|معازف)/g, ' ').replace(/\s+/g, ' ').trim()) || String(query);
    const searchQ = wantNoMusic ? relQ + ' بدون موسيقى' : relQ;
    const noMusicTitle = t => /(بدون|من غير|بلا)\s*(ال)?(موسيق|ايقاع|الات|معازف)|vocals?\s*only|no\s*music|cappella|اكابيلا|صوت\s*فقط/.test(t);
    const musicTitle = t => /(بال|مع\s*(ال)?)(موسيق|ايقاع)|ريمكس|remix|instrumental|music\s*version/.test(t);
    const junkTitle = t => /slowed|reverb|sped\s*up|مسرع|ريمكس|remix|nightcore/.test(t);
    const prefScore = c => {
        const t = aiNormAr(c.title);
        let sc = 0;
        if (wantNoMusic) sc += (noMusicTitle(t) ? 0.6 : 0) - (musicTitle(t) ? 0.5 : 0);
        else if (wantMusic) sc += (noMusicTitle(t) ? -0.5 : 0) + (musicTitle(t) ? 0.2 : 0);
        else if (junkTitle(t)) sc -= 0.3;
        sc += Math.min(0.15, Math.log10((c.views || 0) + 1) / 50);
        if (c.verified || /official|رسمي|الرسمي/i.test(String(c.title) + ' ' + String(c.channel))) sc += 0.05;
        return sc;
    };
    const isShortKind = !!o.forAudio || /انشود|اغني|اغاني|نشيد|song|nasheed|clip|كليب/.test(qn);
    let cands = [];
    try { cands = (await aiWithTimeout(aiSearchYouTube(searchQ, Math.max(n, 8)), 18000)) || []; } catch (e) { diag.push('خوادم يوتيوب والوسطاء مش بترد'); }
    if (!cands.length && !diag.length) diag.push('خوادم يوتيوب والوسطاء مرجّعوش نتايج');
    if (!cands.length && window.aiYtSearchDiag && window.aiYtSearchDiag.length) diag.push('تفاصيل المصادر: ' + window.aiYtSearchDiag.slice(0, 8).join(' | '));
    // عناوين عامة -> نجيب العنوان الحقيقي من oEmbed (وده كمان بيأكد إن الفيديو موجود)
    await Promise.all(cands.filter(c => c.title === 'فيديو YouTube' || !c.channel || c.channel === 'YouTube').slice(0, 8).map(async c => {
        const m = await aiYtOembed(c.videoId);
        if (m) { c.title = m.title || c.title; c.channel = m.channel || c.channel; c._verified = true; }
    }));
    const score = list => list.forEach(c => { c._rel = aiRelevance(c.title, c.channel, relQ); c._pref = prefScore(c); });
    score(cands);
    let good = cands.filter(c => c._rel >= 0.6);
    if (good.length < Math.min(2, n)) {
        const g = await aiGroundedYouTubeCandidates(query, n);
        if (g.error) diag.push('بحث Gemini: ' + g.error);
        score(g.items);
        const seen = new Set(cands.map(c => c.videoId));
        g.items.forEach(x => { if (!seen.has(x.videoId)) { cands.push(x); seen.add(x.videoId); } });
    }
    const tooLongTitle = c => /ساعات|\d+\s*hours?|full album|الالبوم كامل|مجموعه كامله|كامل القران|ختمه/.test(aiNormAr(c.title));
    const durOk = c => {
        if (!isShortKind || wantsLong) return true;
        if (c.duration) return c.duration <= 25 * 60;
        return !tooLongTitle(c);
    };
    let ranked = cands.filter(durOk).sort((a, b) => ((b._rel || 0) + (b._pref || 0)) - ((a._rel || 0) + (a._pref || 0)) || (b._verified ? 1 : 0) - (a._verified ? 1 : 0));
    let items = ranked.filter(c => (c._rel || 0) >= 0.6);
    let lowConfidence = false;
    if (!items.length) { items = ranked.filter(c => (c._rel || 0) >= 0.34).slice(0, 3); lowConfidence = items.length > 0; }
    else if (items.length && (items[0]._rel || 0) < 0.8) lowConfidence = true;
    const topT = items[0] ? aiNormAr(items[0].title) : '';
    const pref = { wantNoMusic, wantMusic, topMatchesPref: wantNoMusic ? noMusicTitle(topT) : (wantMusic ? musicTitle(topT) : true) };
    items = items.slice(0, n).map(({ _rel, _verified, _pref, ...rest }) => rest);
    return { items, lowConfidence, diag, pref };
}
function aiSearchFailText(diag) { return diag && diag.length ? ' الأسباب: ' + diag.join('، ') + '.' : ''; }

// صور: Wikimedia + Openverse + Wikipedia بالتوازي، ولو الطلب عربي ومفيش نتايج كفاية بنجرّب ترجمته للإنجليزي. فلتر خفيف بدل ما نرجّع "ملقتش"
async function aiSearchOpenverse(query, limit) {
    const d = await aiFetchJson('https://api.openverse.org/v1/images/?page_size=' + Math.min(Math.max(limit, 6), 20) + '&q=' + encodeURIComponent(query));
    return (d.results || []).map(r => ({
        title: r.title || 'صورة', url: r.url || r.thumbnail, thumbUrl: r.thumbnail || r.url, mime: 'image/jpeg',
        width: Number(r.width || 0), height: Number(r.height || 0), description: (r.tags || []).map(t => t.name).join(' '),
        source: 'Openverse' + (r.source ? ' / ' + r.source : '')
    })).filter(i => /^https?:\/\//i.test(i.url || ''));
}
async function aiSearchWikipediaImages(query) {
    const langs = /[\u0600-\u06FF]/.test(query) ? ['ar', 'en'] : ['en', 'ar'];
    const out = [];
    await Promise.all(langs.map(async lang => {
        try {
            const params = new URLSearchParams({ action: 'query', format: 'json', origin: '*', generator: 'search', gsrsearch: query, gsrlimit: '6', prop: 'pageimages|extracts', piprop: 'original|thumbnail', pithumbsize: '1200', exintro: '1', explaintext: '1', exsentences: '1', exlimit: 'max' });
            const d = await aiFetchJson('https://' + lang + '.wikipedia.org/w/api.php?' + params.toString());
            Object.values((d.query || {}).pages || {}).forEach(pg => {
                const src = (pg.original && pg.original.source) || (pg.thumbnail && pg.thumbnail.source);
                if (!src || /\.svg$/i.test(src)) return;
                out.push({ title: pg.title || '', url: src, thumbUrl: (pg.thumbnail && pg.thumbnail.source) || src, mime: 'image/jpeg', width: Number((pg.original || pg.thumbnail || {}).width || 0), height: Number((pg.original || pg.thumbnail || {}).height || 0), description: pg.extract || '', source: 'Wikipedia (' + lang + ')' });
            });
        } catch (e) {}
    }));
    return out;
}
async function aiTranslateToEnglishKeywords(q) {
    const g = await aiGeminiGrounded('ترجم عبارة البحث دي لكلمات مفتاحية إنجليزية قصيرة تنفع للبحث عن صورة. رجّع العبارة الإنجليزية بس من غير أي شرح أو علامات:\n' + q, { grounded: false, timeoutMs: 12000 });
    if (!g.ok) return '';
    return String(g.text || '').split('\n')[0].replace(/["'`*]/g, '').trim().slice(0, 80);
}
async function aiSearchImagesMulti(query, limit) {
    const diag = [];
    const q = String(query || '').trim();
    if (!q) return { items: [], diag: ['مفيش عبارة بحث'] };
    const L = Math.max(1, Math.min(6, Number(limit) || 4));
    const safe = (promise, tag) => aiWithTimeout(promise, 15000).catch(e => { diag.push(tag + (e && e.message === 'timeout' ? ' بطيء' : ' مش بيرد')); return []; });
    const run = async qq => {
        const [w, o, wp] = await Promise.all([safe(aiSearchWikimediaImages(qq, L * 2, true), 'ويكيميديا'), safe(aiSearchOpenverse(qq, L * 2), 'Openverse'), safe(aiSearchWikipediaImages(qq), 'ويكيبيديا')]);
        return [].concat(w, o, wp).map(i => ({ ...i, _q: qq }));
    };
    let all = await run(q);
    const strictCount = () => all.filter(i => aiScoreImageResult(i, i._q) >= tokensForFilterThreshold(i._q)).length;
    if (/[\u0600-\u06FF]/.test(q) && strictCount() < L) {
        const en = await aiTranslateToEnglishKeywords(q);
        if (en && en.toLowerCase() !== q.toLowerCase()) all = all.concat(await run(en));
    }
    const seen = new Set();
    // نرتّب بالدرجة الأول وبعدين نشيل المكرر، عشان نحتفظ بأعلى درجة لنفس الصورة (مثلًا لو جت من بحث إنجليزي وبحث عربي)
    const scored = all.map(i => ({ ...i, _s: aiScoreImageResult(i, i._q) })).sort((a, b) => b._s - a._s).filter(i => {
        const key = String(i.url || '').split('?')[0];
        if (!key || seen.has(key)) return false;
        seen.add(key); return true;
    });
    let picked = scored.filter(i => i._s >= tokensForFilterThreshold(i._q)).slice(0, L);
    if (picked.length < L) {
        const ids = new Set(picked.map(i => i.url));
        picked = picked.concat(scored.filter(i => !ids.has(i.url) && i._s >= 2).slice(0, L - picked.length));
    }
    return { items: picked.map(({ _s, _q, ...rest }) => rest), diag };
}

// صفحات/معلومات: النتايج الخام (جوجل عبر وسطاء) + ملخص Gemini المدعوم بجوجل كمصدر أساسي لو الوسطاء فشلوا أو النتايج ضعيفة
async function aiSearchPages(query, limit) {
    const diag = [];
    let results = [];
    try { results = (await aiWithTimeout(aiSearchInternetText(query, limit), 15000)) || []; } catch (e) { diag.push('وسطاء جوجل مش بيردوا'); }
    results = results.filter(r => r && r.url && !/(^|\.)(google|gstatic|googleusercontent)\.[a-z.]+\//i.test(r.url) && !/webcache|accounts\./i.test(r.url));
    let summary = '';
    if (results.length < 2 || !results.some(r => aiRelevance(r.title, '', query) >= 0.5)) {
        const g = await aiGeminiGrounded('دوّر في جوجل عن: "' + query + '". لخّص أهم الحقائق الدقيقة في 3 إلى 6 أسطر بالعربي المبسط، واذكر لو المعلومة مش مؤكدة أو مفيش مصدر واضح. من غير مقدمات.');
        if (g.ok && (g.text || g.sources.length)) {
            summary = g.text;
            const have = new Set(results.map(r => r.url));
            g.sources.slice(0, limit).forEach(sx => { if (!have.has(sx.url)) results.push({ title: sx.title || sx.url, url: sx.url }); });
        } else if (!g.ok) diag.push('بحث Gemini: ' + aiGeminiErrorAr(g.error));
    }
    return { results: results.slice(0, limit), summary, diag };
}

// صوت: Internet Archive كاحتياطي بس، بفلتر صلة العنوان + فلتر مدة (بيرفض الملفات الطويلة لو المطلوب أنشودة/أغنية)
async function aiSearchInternetAudio(query, limit = 8) {
    const qn = aiNormAr(query);
    const wantsLong = /كامل|كامله|ساعه|ساعات|ختمه|بالكامل|full|album|hour/.test(qn);
    const params = new URLSearchParams({
        q: String(query || '').trim() + ' AND mediatype:audio',
        fl: 'identifier,title,creator,mediatype', rows: String(Math.min(Math.max(limit, 6), 12)), output: 'json'
    });
    const data = await aiFetchJson('https://archive.org/advancedsearch.php?' + params.toString());
    const docs = data?.response?.docs || [];
    const out = [];
    for (const doc of docs) {
        if (aiRelevance(doc.title, doc.creator, query) < 0.6) continue;
        try {
            const md = await aiFetchJson('https://archive.org/metadata/' + encodeURIComponent(doc.identifier));
            const files = Array.isArray(md?.files) ? md.files : [];
            const audioFile = files.find(f => /\.(mp3|m4a|ogg|oga|wav|flac)$/i.test(String(f.name || '')) || /mp3|mpeg|ogg|audio|wav|flac/.test(String(f.format || '').toLowerCase()));
            if (!audioFile) continue;
            let secs = 0;
            const len = String(audioFile.length || '');
            if (/^\d+(\.\d+)?$/.test(len)) secs = parseFloat(len); else if (/^\d+:\d+(:\d+)?$/.test(len)) secs = len.split(':').reduce((a, b) => a * 60 + Number(b), 0);
            if (!wantsLong && secs > 25 * 60) continue;
            const path = String(audioFile.name || '').split('/').map(encodeURIComponent).join('/');
            out.push({ title: doc.title || doc.identifier, creator: doc.creator || '', durationSec: secs, url: 'https://archive.org/download/' + encodeURIComponent(doc.identifier) + '/' + path, source: 'Internet Archive' });
        } catch (e) {}
    }
    return out;
}

function appendAIWebAudioBubble(item) {
    const messagesEl = document.getElementById('aiChatMessages');
    if (!messagesEl || !item?.url) return;
    const emptyState = document.getElementById('aiChatEmptyState');
    if (emptyState) emptyState.style.display = 'none';
    const wrap = document.createElement('div');
    wrap.className = 'ai-web-audio';
    const title = document.createElement('div'); title.className = 'ai-web-audio-title'; title.textContent = '🔊 ' + (item.title || 'ملف صوتي');
    const meta = document.createElement('div'); meta.className = 'ai-web-audio-meta'; meta.textContent = [item.creator, item.source].filter(Boolean).join(' • ');
    const audio = document.createElement('audio'); audio.controls = true; audio.preload = 'metadata'; audio.src = item.url;
    audio.onerror = () => { meta.textContent = '⚠️ تعذر تشغيل هذا المصدر، جرّب نتيجة صوتية أخرى.'; };
    wrap.append(title, meta, audio);
    appendToAIMessages(wrap);
    messagesEl.scrollTop = messagesEl.scrollHeight;
}

function appendAIWebResultCard(item) {
    const messagesEl = document.getElementById('aiChatMessages');
    if (!messagesEl || !item?.url) return;
    const emptyState = document.getElementById('aiChatEmptyState');
    if (emptyState) emptyState.style.display = 'none';
    let host = '', path = '';
    try { const u = new URL(item.url); host = u.hostname.replace(/^www\./, ''); path = decodeURIComponent(u.pathname + u.search).replace(/^\//, ''); } catch (e) { host = String(item.url).slice(0, 40); }
    if (path.length > 46) path = path.slice(0, 46) + '…';
    const a = document.createElement('a');
    a.className = 'ai-web-result-card wr2'; a.href = item.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
    const top = document.createElement('div'); top.className = 'wr2-top';
    const ic = document.createElement('img'); ic.className = 'wr2-ic'; ic.alt = ''; ic.referrerPolicy = 'no-referrer';
    ic.src = 'https://www.google.com/s2/favicons?domain=' + encodeURIComponent(host) + '&sz=64'; ic.onerror = function () { ic.style.visibility = 'hidden'; };
    const hs = document.createElement('span'); hs.className = 'wr2-host'; hs.textContent = host;
    const go = document.createElement('span'); go.className = 'wr2-go'; go.textContent = 'فتح ↗';
    top.append(ic, hs, go);
    const title = document.createElement('div'); title.className = 'ai-web-result-title'; title.textContent = item.title || host;
    a.append(top, title);
    if (path) { const pe = document.createElement('div'); pe.className = 'wr2-path'; pe.textContent = path; a.append(pe); }
    appendToAIMessages(a); messagesEl.scrollTop = messagesEl.scrollHeight;
}

// بيجيب قايمة السيرفرات الشغّالة دلوقتي (Piped / Invidious) من قوائمها الرسمية، ويخزّنها 10 دقايق
let aiLiveInstCache = null;
async function aiLiveInstances() {
    if (aiLiveInstCache && Date.now() - aiLiveInstCache.at < 600000) return aiLiveInstCache.v;
    const get = async (url) => {
        const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 5000);
        try { const r = await fetch(url, { signal: ctrl.signal, mode: 'cors' }); if (!r.ok) return null; return await r.json(); } catch (e) { return null; } finally { clearTimeout(t); }
    };
    const [pl, il] = await Promise.all([get('https://piped-instances.kavin.rocks/'), get('https://api.invidious.io/instances.json?sort_type=health')]);
    const clean = u => String(u || '').replace(/\/+$/, '');
    const piped = Array.isArray(pl) ? pl.map(x => clean(x && x.api_url)).filter(u => /^https:\/\//.test(u)).slice(0, 6) : [];
    const inv = Array.isArray(il) ? il.filter(x => Array.isArray(x) && x[1] && x[1].api && x[1].type === 'https').map(x => clean(x[1].uri)).filter(Boolean).slice(0, 4) : [];
    const v = { piped, inv };
    if (piped.length || inv.length) aiLiveInstCache = { at: Date.now(), v };
    return v;
}
const AI_YT_PIPED_FALLBACK = ['https://pipedapi.adminforge.de', 'https://pipedapi.reallyaweso.me', 'https://pipedapi.leptons.xyz', 'https://api.piped.private.coffee', 'https://pipedapi.kavin.rocks'];
const AI_YT_INV_FALLBACK = ['https://yewtu.be', 'https://inv.nadeko.net', 'https://invidious.nerdvpn.de', 'https://inv.tux.pizza'];
// السيرفرات الشغّالة دلوقتي (من القوائم الرسمية) + قايمة احتياطية ثابتة، من غير تكرار
async function aiYtInstances() {
    let lv = { piped: [], inv: [] };
    try { lv = await aiLiveInstances(); } catch (e) {}
    const uniq = a => [...new Set(a)];
    return { piped: uniq(lv.piped.concat(AI_YT_PIPED_FALLBACK)).slice(0, 8), inv: uniq(lv.inv.concat(AI_YT_INV_FALLBACK)).slice(0, 5) };
}
async function aiSearchYouTube(query, limit = 5) {
    const q = String(query || '').trim();
    if (!q) return [];
    const n = Math.max(1, Math.min(6, Number(limit) || 5));
    const out = [], seen = new Set();
    const cleanText = v => String(v || '').replace(/<[^>]*>/g,' ').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
    const add = (videoId, title, channel, thumbnail, url, duration, views, verified) => {
        const id = String(videoId || '').trim();
        if (!/^[A-Za-z0-9_-]{6,}$/.test(id) || seen.has(id)) return;
        seen.add(id);
        out.push({views:Number(views)||0,verified:!!verified,duration:Number(duration)||0,videoId:id,title:cleanText(title)||'فيديو YouTube',channel:cleanText(channel)||'YouTube',url:url||`https://www.youtube.com/watch?v=${id}`,thumbnail:thumbnail||`https://i.ytimg.com/vi/${id}/hqdefault.jpg`});
    };
    const encoded = encodeURIComponent(q);

    // مصادر بحث متعددة بالتوازي؛ لا نعتمد على خادم واحد لأن خدمات Piped/Invidious بتقف مؤقتًا.
    const inst = await aiYtInstances();
    const apis = inst.piped.map(b => b + '/search?q=' + encoded + '&filter=videos').concat(inst.inv.map(b => b + '/api/v1/search?q=' + encoded + '&type=video&hl=ar'));
    const apiDiag = []; window.aiYtSearchDiag = apiDiag;
    const apiResults = await Promise.all(apis.map(async api => {
        const host = (api.match(/^https?:\/\/([^\/]+)/) || [])[1] || api;
        const ctrl = new AbortController(); const tm = setTimeout(() => ctrl.abort(), 7000);
        try {
            const res = await fetch(api, { headers: { 'Accept': 'application/json' }, mode: 'cors', signal: ctrl.signal });
            if (!res.ok) { apiDiag.push(host + ': HTTP ' + res.status); return []; }
            const data = await res.json();
            const rows = Array.isArray(data) ? data : (Array.isArray(data && data.items) ? data.items : []);
            if (!rows.length) apiDiag.push(host + ': رجّع نتايج فاضية');
            return rows;
        } catch (e) { apiDiag.push(host + ': ' + (e && e.name === 'AbortError' ? 'مفيش رد (7 ثواني)' : 'مش شغال أو محجوب')); return []; }
        finally { clearTimeout(tm); }
    }));
    for (const rows of apiResults) {
        for (const item of rows) {
            if (out.length >= n) break;
            if (item.type && item.type !== 'video' && item.type !== 'stream') continue; // Piped بيسمّي الفيديو stream مش video
            const rawUrl = String(item.url || item.link || '');
            const id = String(item.videoId || ((rawUrl.match(/[?&]v=([A-Za-z0-9_-]{6,})/) || [])[1] || ''));
            if (!id) continue;
            const thumbs = Array.isArray(item.videoThumbnails) ? item.videoThumbnails : [];
            const thumb = String(item.thumbnail || item.thumbnailUrl || (thumbs.find(x => /maxres|high|medium|default/i.test(String(x.quality || ''))) || {}).url || (thumbs[0] || {}).url || '');
            add(id, item.title, item.uploaderName || item.channelName || item.author, thumb, `https://www.youtube.com/watch?v=${id}`, item.duration || item.lengthSeconds, item.views || item.viewCount, item.uploaderVerified);
        }
    }

    // احتياطي قوي: محركات البحث عبر CORS proxy، مع استخراج watch/shorts/youtu.be.
    if(out.length<n){
        const targets=[
            'https://www.google.com/search?tbm=vid&hl=ar&q='+encodeURIComponent(q+' site:youtube.com/watch OR site:youtube.com/shorts'),
            'https://www.google.com/search?hl=ar&q='+encodeURIComponent(q+' site:youtube.com/watch'),
            'https://www.bing.com/search?q='+encodeURIComponent(q+' site:youtube.com/watch')
        ];
        const proxies=[];
        targets.forEach(t=>proxies.push('https://api.allorigins.win/raw?url='+encodeURIComponent(t)));
        targets.slice(0,2).forEach(t=>proxies.push('https://r.jina.ai/'+t));
        for(const proxy of proxies){
            if(out.length>=n) break;
            try{
                const res=await fetch(proxy,{headers:{'Accept':'text/plain,text/html,*/*'},mode:'cors'});
                if(!res.ok) continue;
                const raw=await res.text(); if(!raw) continue;
                const ids=[]; let m;
                const addId=id=>{if(id&&/^[A-Za-z0-9_-]{6,}$/.test(id)&&!ids.includes(id))ids.push(id);};
                const patterns=[
                    /(?:https?:\\?\/\\?\/)?(?:www\\?\.)?youtube\\?\.com\\?\/(?:watch\\?[^\s"'<>]*?[?&]v=|shorts\/)([A-Za-z0-9_-]{6,})/gi,
                    /(?:https?:\\?\/\\?\/)?youtu\\?\.be\/([A-Za-z0-9_-]{6,})/gi,
                    /[?&]v=([A-Za-z0-9_-]{6,})/gi,
                    /"videoId"\s*:\s*"([A-Za-z0-9_-]{6,})"/gi
                ];
                for(const re of patterns) while((m=re.exec(raw))&&ids.length<n*3)addId(m[1]);
                // العنوان الموجود في نتيجة Google غالبًا يسبق/يتبع رابط الفيديو؛ وإن لم نستطع استخراجه نستخدم عنوانًا عامًا.
                ids.forEach(id=>add(id,'فيديو YouTube','YouTube',`https://i.ytimg.com/vi/${id}/hqdefault.jpg`,`https://www.youtube.com/watch?v=${id}`));
            }catch(e){}
        }
    }
    // 4) استخدم محرك البحث الداخلي الموجود في التطبيق كآخر مسار؛ هذا المسار
    // أثبت أنه أكثر تحمّلًا عندما تكون واجهات Piped/Invidious غير متاحة.
    if(out.length<n && typeof aiSearchInternetText==='function') {
        try {
            const webRows = await aiSearchInternetText(q + ' site:youtube.com/watch', n * 3);
            for(const row of (Array.isArray(webRows)?webRows:[])) {
                if(out.length>=n) break;
                const u=String(row?.url||'');
                let id='';
                const m=u.match(/(?:youtube\.com\/(?:watch\?[^#]*?[?&]v=|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/i) || u.match(/[?&]v=([A-Za-z0-9_-]{6,})/i);
                if(m) id=m[1];
                if(id) add(id,row.title||'فيديو YouTube','YouTube',`https://i.ytimg.com/vi/${id}/hqdefault.jpg`,`https://www.youtube.com/watch?v=${id}`);
            }
        } catch(e) {}
    }
    return out.slice(0,n);
}

function appendAIYouTubeResults(items) {
    const messagesEl=document.getElementById('aiChatMessages'); if(!messagesEl||!Array.isArray(items)||!items.length)return;
    const emptyState=document.getElementById('aiChatEmptyState'); if(emptyState)emptyState.style.display='none';
    const box=document.createElement('div'); box.className='ai-youtube-results';
    items.forEach(item=>{
        if(item.kind==='search'){
            const a=document.createElement('a'); a.className='ai-youtube-search-card'; a.href=item.url; a.target='_blank'; a.rel='noopener noreferrer';
            a.innerHTML='<span class="ai-youtube-search-icon">▶</span><span><b>نتائج YouTube</b><small>افتح كل النتائج عن البحث المطلوب</small></span><span class="ai-youtube-search-arrow">↗</span>';
            box.appendChild(a); return;
        }
        const card=document.createElement('article'); card.className='ai-youtube-card ai-youtube-card-large'; card.setAttribute('data-ai-youtube-card','1');
        const media=document.createElement('div'); media.className='ai-youtube-media';
        const img=document.createElement('img'); img.className='ai-youtube-thumb'; img.src=item.thumbnail; img.alt='صورة مصغرة للفيديو'; img.loading='lazy'; img.onerror=()=>{img.src=`https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`;};
        const play=document.createElement('button'); play.type='button'; play.className='ai-youtube-play'; play.setAttribute('aria-label','تشغيل الفيديو'); play.innerHTML='▶';
        media.append(img,play);
        const info=document.createElement('div'); info.className='ai-youtube-info';
        const title=document.createElement('div'); title.className='ai-youtube-title'; title.textContent=item.title;
        const meta=document.createElement('div'); meta.className='ai-youtube-meta'; meta.textContent=item.channel||'YouTube';
        const link=document.createElement('a'); link.className='ai-youtube-link'; link.href=item.url; link.target='_blank'; link.rel='noopener noreferrer'; link.textContent='🔗 فتح الفيديو على YouTube';
        info.append(title,meta,link); card.append(media,info);
        const start=()=>openAIYouTubePlayer(item,card,media,play);
        play.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();start();});
        media.addEventListener('click',e=>{if(e.target!==play)start();});
        box.appendChild(card);
    });
    appendToAIMessages(box); messagesEl.scrollTop=messagesEl.scrollHeight;
}
