/* coach/bookfig.js — «الرسمة من الكتاب»: بياخد الشكل نفسه من صفحة الكتاب أو الملزمة المرفقة في المحادثة ويحطه على السؤال.
   المدرب بيقول (الملف، رقم الصفحة، وصف الرسمة)، والتطبيق بيفتح الصفحة، بيحدد مكان الرسمة بالظبط، ويقصّها. */
/* تحميل تحسين البحث النصي في القرآن (ملف منفصل: quransearch.js) */
(function () { try { if (window.__quranSearchFixLoading) return; window.__quranSearchFixLoading = 1; var s = document.createElement('script'); s.src = 'quransearch.js?v=1'; s.async = false; document.head.appendChild(s); } catch (e) {} })();
(function () {
'use strict';
if (window.CoachBook) return;

const isPdf = f => /pdf/i.test(f.mime || '') || /\.pdf$/i.test(f.name || '');
const isImg = f => /^image\/(?!svg)/i.test(f.mime || '');
const num = v => { const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v; return typeof n === 'number' && isFinite(n) ? n : NaN; };

/* صندوق [ymin, xmin, ymax, xmax] على مقياس 0..1000 */
function boxOf(b, maxArea) {
    if (typeof b === 'string') b = b.split(/[\s,،]+/).filter(Boolean);
    if (!Array.isArray(b) || b.length !== 4) return null;
    let [y0, x0, y1, x1] = b.map(num);
    if (![y0, x0, y1, x1].every(n => n >= -5 && n <= 1005)) return null;
    const c = n => Math.max(0, Math.min(1000, n));
    y0 = c(y0); x0 = c(x0); y1 = c(y1); x1 = c(x1);
    if (y1 - y0 < 30 || x1 - x0 < 30) return null;
    if ((y1 - y0) * (x1 - x0) > 1e6 * (maxArea || 0.96)) return null;
    return [Math.round(y0), Math.round(x0), Math.round(y1), Math.round(x1)];
}
// اللي بيتقبل من المدرب (أو من المحفوظ)
function clean(s) {
    if (!s || typeof s !== 'object') return null;
    const page = Math.round(num(s.page));
    const out = { file: String(s.file || '').slice(0, 120), page: page > 0 && page < 5000 ? page : 1, about: String(s.about || '').replace(/\s+/g, ' ').trim().slice(0, 260), box: boxOf(s.box) };
    if (s.exact && out.box) out.exact = 1;
    return out.about || out.box ? out : null;
}

async function pickFile(ref) {
    if (typeof aiFileList !== 'function') return null;
    const usable = (await aiFileList()).filter(f => isPdf(f) || isImg(f));
    if (!usable.length) return null;
    const r = String(ref || '').trim().toLowerCase(), last = l => l[l.length - 1] || null;
    if (r) {
        const hit = last(usable.filter(f => f.name.toLowerCase() === r)) || usable.find(f => f.id === r) ||
            (r.length > 3 ? last(usable.filter(f => f.name.toLowerCase().indexOf(r) !== -1)) : null);
        if (hit) return hit;
    }
    return last(usable.filter(isPdf)) || (usable.length === 1 ? usable[0] : null);
}

/* ---------- فتح الملف ورسم الصفحات ---------- */
const docs = []; // آخر ملفين مفتوحين بس عشان الذاكرة
const free = c => { c.width = c.height = 0; }; // الموبايل ذاكرة رسمه محدودة
async function openDoc(f) {
    let d = docs.find(x => x.part === f.part);
    if (!d) {
        d = { part: f.part, canv: new Map() };
        d.p = (async () => {
            if (isPdf(f)) { const lib = await aiPdfJs(); return lib.getDocument({ data: aiB64ToBytes(f.part.inlineData.data) }).promise; }
            const im = new Image();
            await new Promise((ok, no) => { im.onload = ok; im.onerror = () => no(new Error('الصورة مش مدعومة')); im.src = 'data:' + f.mime + ';base64,' + f.part.inlineData.data; });
            return { numPages: 1, image: im };
        })();
        d.p.catch(() => { const i = docs.indexOf(d); if (i >= 0) docs.splice(i, 1); });
        docs.push(d);
        while (docs.length > 2) { const old = docs.shift(); old.canv.forEach(free); old.p.then(x => { try { x.destroy && x.destroy(); } catch (e) {} }).catch(() => {}); }
    }
    d.doc = await d.p;
    return d;
}
async function pageCanvas(d, n, long) {
    const key = n + '@' + long;
    if (d.canv.has(key)) return d.canv.get(key);
    const cv = document.createElement('canvas'), x = cv.getContext('2d', { willReadFrequently: true });
    if (d.doc.image) {
        const im = d.doc.image, k = Math.min(1, long / Math.max(im.naturalWidth, im.naturalHeight));
        cv.width = Math.max(1, Math.round(im.naturalWidth * k)); cv.height = Math.max(1, Math.round(im.naturalHeight * k));
        x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.drawImage(im, 0, 0, cv.width, cv.height);
    } else {
        const pg = await d.doc.getPage(n), v0 = pg.getViewport({ scale: 1 });
        const vp = pg.getViewport({ scale: Math.min(5, long / Math.max(v0.width, v0.height)) });
        cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
        x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height);
        await pg.render({ canvasContext: x, viewport: vp }).promise;
    }
    d.canv.set(key, cv);
    while (d.canv.size > 4) { const k = d.canv.keys().next().value; free(d.canv.get(k)); d.canv.delete(k); }
    return cv;
}

/* ---------- تحديد مكان الرسمة (نظر) ---------- */
function parseJson(t) {
    const s = String(t || '').replace(/```(?:json)?/gi, '');
    const a = s.search(/[\[{]/), b = Math.max(s.lastIndexOf('}'), s.lastIndexOf(']'));
    if (a < 0 || b <= a) return null;
    try { return JSON.parse(s.slice(a, b + 1)); } catch (e) { return null; }
}
// بيرجّع JSON من النموذج، أو null لو مقدرناش نوصله (نت/حصة المفاتيح)
async function askVision(parts) {
    for (let attempt = 0; attempt < 3; attempt++) {
        const ctx = consumeActiveAIKeyContext();
        if (!ctx || !ctx.key) return null;
        let nextKey = false;
        for (const model of [window.__aiModelOverride || AI_MODEL, 'gemini-2.5-flash']) {
            const ctl = typeof AbortController === 'function' ? new AbortController() : null;
            const timer = ctl ? setTimeout(() => ctl.abort(), 45000) : 0;
            try {
                const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', {
                    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': ctx.key }, signal: ctl ? ctl.signal : undefined,
                    body: JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig: { temperature: 0, responseMimeType: 'application/json' } })
                });
                if (res.ok) {
                    try { bumpAIUsageCount(ctx); } catch (e) {}
                    const j = await res.json();
                    const out = ((((j.candidates || [])[0] || {}).content || {}).parts || []).map(p => p.text || '').join('');
                    const data = parseJson(out);
                    if (data) return data;
                    continue;
                }
                if (res.status === 429 || res.status === 401 || res.status === 403) { nextKey = true; break; }
            } catch (e) {
                if (navigator.onLine === false) return null;
            } finally { clearTimeout(timer); }
        }
        if (!nextKey) break;
    }
    return null;
}
// بيدوّر على كل الرسومات المطلوبة في مجموعة صفحات بطلب واحد
async function locate(d, jobs, pages) {
    const parts = [{ text: 'These are pages from a student\'s book. Each image is preceded by its PDF page number.' }];
    for (const n of pages) {
        const cv = await pageCanvas(d, n, 1100);
        parts.push({ text: 'PAGE ' + n + ':' }, { inlineData: { mimeType: 'image/jpeg', data: cv.toDataURL('image/jpeg', .8).split(',')[1] } });
    }
    parts.push({ text: 'Locate these figures (drawing / diagram / graph / picture):\n' +
        jobs.map((j, i) => 'id ' + (i + 1) + ' (expected around page ' + j.spec.page + '): ' + (j.spec.about || 'the figure inside the box the user referred to')).join('\n') +
        '\n\nReturn JSON only: {"figures":[{"id":1,"found":true,"page":<one of the page numbers above>,"box_2d":[ymin,xmin,ymax,xmax]}]} with coordinates normalized 0-1000 on that page image. ' +
        'The box must contain the whole figure including the point letters, measurements, arrows and part labels that belong to the drawing, and must NOT include the question text, answer choices, solutions, answer keys or neighbouring figures. ' +
        'Match the description carefully (letters, shapes, exercise number). If a requested figure is not clearly on these pages, return found:false for it. Never guess.' });
    const data = await askVision(parts);
    if (!data) return null;
    const list = Array.isArray(data) ? data : Array.isArray(data.figures) ? data.figures : [data];
    return jobs.map((j, i) => {
        const r = list.find(x => x && Number(x.id) === i + 1) || (jobs.length === 1 ? list[0] : null);
        if (!r || r.found === false) return { found: false };
        const page = Math.round(num(r.page != null ? r.page : pages.length === 1 ? pages[0] : NaN)), box = boxOf(r.box_2d || r.box);
        return pages.indexOf(page) >= 0 && box ? { found: true, page, box } : { found: false };
    });
}

/* ---------- القص ---------- */
function cut(page, box) {
    const W = page.width, H = page.height, pad = Math.round(Math.max(W, H) * 0.006);
    let x0 = Math.max(0, Math.floor(box[1] / 1000 * W) - pad), y0 = Math.max(0, Math.floor(box[0] / 1000 * H) - pad);
    let x1 = Math.min(W, Math.ceil(box[3] / 1000 * W) + pad), y1 = Math.min(H, Math.ceil(box[2] / 1000 * H) + pad);
    let w = x1 - x0, h = y1 - y0;
    if (w < 8 || h < 8) return null;
    // قص الهوامش الفاضية
    const data = page.getContext('2d').getImageData(x0, y0, w, h).data;
    const lum = i => data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
    const sample = []; for (let i = 0; i < data.length; i += 4 * 97) sample.push(lum(i));
    sample.sort((a, b) => a - b);
    const limit = sample[Math.floor(sample.length * 0.85)] - 38;
    const cols = new Uint32Array(w), rows = new Uint32Array(h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (lum((y * w + x) * 4) < limit) { cols[x]++; rows[y]++; }
    const first = a => { let i = 0; while (i < a.length && a[i] < 2) i++; return i; };
    const last = a => { let i = a.length - 1; while (i >= 0 && a[i] < 2) i--; return i; };
    let l = first(cols), r = last(cols), t = first(rows), b = last(rows);
    if (r - l < 6 || b - t < 6) return null; // مساحة فاضية: مفيش رسمة هنا
    // شوية هامش عشان أطراف الحروف الرفيعة ماتتقصش
    const g0 = Math.round(Math.max(w, h) * 0.006) + 2;
    l = Math.max(0, l - g0); t = Math.max(0, t - g0); r = Math.min(w - 1, r + g0); b = Math.min(h - 1, b + g0);
    x0 += l; y0 += t; w = r - l + 1; h = b - t + 1;
    const m = Math.round(Math.max(w, h) * 0.03) + 4, k = Math.min(1, 1400 / (Math.max(w, h) + 2 * m));
    const out = document.createElement('canvas'); out.width = Math.round((w + 2 * m) * k); out.height = Math.round((h + 2 * m) * k);
    const g = out.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, out.width, out.height);
    g.imageSmoothingQuality = 'high';
    g.drawImage(page, x0, y0, w, h, m * k, m * k, w * k, h * k);
    return { url: out.toDataURL('image/jpeg', .92), w: out.width, h: out.height };
}
async function finish(job, d, page, box) {
    const cv = await pageCanvas(d, page, 2000), img = cut(cv, box);
    if (!img) return { error: 'المنطقة المحددة في الصفحة ' + page + ' فاضية' };
    return Object.assign(img, { file: job.file.name, page, box });
}

/* ---------- طابور: الأسئلة اللي من نفس الصفحات بتتحدد بطلب واحد ---------- */
let queue = [], timer = 0, chain = Promise.resolve();
const cache = new Map();
async function runFile(jobs) {
    let d;
    try { d = await openDoc(jobs[0].file); } catch (e) { jobs.forEach(j => j.done({ error: 'مقدرتش أفتح الملف', retry: false })); return; }
    const total = d.doc.numPages;
    jobs.forEach(j => { j.spec.page = Math.max(1, Math.min(total, j.spec.page)); });
    const safe = async (j, fn) => { try { j.done(await fn()); } catch (e) { j.done({ error: 'مقدرتش أقص الرسمة', retry: true }); } };
    // المحفوظ والمحدد قبل كده: قص على طول
    for (const j of jobs.filter(x => x.spec.exact)) await safe(j, () => finish(j, d, j.spec.page, j.spec.box));
    const rest = jobs.filter(x => !x.spec.exact).sort((a, b) => a.spec.page - b.spec.page);
    const groups = [];
    rest.forEach(j => { const g = groups[groups.length - 1]; if (g && j.spec.page - g[0].spec.page <= 2 && g.length < 6) g.push(j); else groups.push([j]); });
    for (const g of groups) {
        try {
            const near = [];
            for (let n = Math.max(1, g[0].spec.page - 1); n <= Math.min(total, g[g.length - 1].spec.page + 1); n++) near.push(n);
            const found = await locate(d, g, near);
            if (!found) { // النظر مش متاح (نت/حصة): بنعتمد على تحديد المدرب لو صغير ومعقول
                for (const j of g) { const b = boxOf(j.spec.box, 0.6); await safe(j, async () => (b ? finish(j, d, j.spec.page, b) : { error: 'مقدرتش أحدد مكان الرسمة دلوقتي', retry: true })); }
                continue;
            }
            const lost = [];
            for (let i = 0; i < g.length; i++) { if (found[i].found) await safe(g[i], () => finish(g[i], d, found[i].page, found[i].box)); else lost.push(g[i]); }
            // رقم الصفحة المطبوع غالبًا بيفرق كام صفحة عن ترتيبها في الملف: ندوّر أوسع مرة واحدة
            for (const j of lost) {
                const wide = [];
                [2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, 8].forEach(off => { const n = j.spec.page + off; if (n >= 1 && n <= total && near.indexOf(n) < 0 && wide.length < 8) wide.push(n); });
                const again = wide.length ? await locate(d, [j], wide.sort((a, b) => a - b)) : null;
                if (again && again[0].found) await safe(j, () => finish(j, d, again[0].page, again[0].box));
                else j.done({ error: 'مالقيتش الرسمة دي في الصفحة ' + j.spec.page + ' ولا حواليها', retry: !!wide.length && !again });
            }
        } catch (e) { g.forEach(j => j.done({ error: 'مقدرتش أقرا صفحات الملف', retry: true })); }
    }
}
async function flush() {
    timer = 0;
    const batch = queue; queue = [];
    const ready = [];
    for (const j of batch) {
        let f = null;
        try { f = await pickFile(j.spec.file); } catch (e) {}
        if (!f) j.done({ error: 'مفيش كتاب أو ملف مرفق في المحادثة دي', retry: true, free: true });
        else { j.file = f; ready.push(j); }
    }
    const byFile = new Map();
    ready.forEach(j => { if (!byFile.has(j.file.part)) byFile.set(j.file.part, []); byFile.get(j.file.part).push(j); });
    for (const jobs of byFile.values()) await runFile(jobs);
}
const keyOf = s => JSON.stringify([s.file, s.page, s.about, s.box, s.exact || 0]);
// «جرّب تاني»: ننسى النتيجة اللي فاتت
function forget(spec) { const s = clean(spec); if (s) cache.delete(keyOf(s)); }
/* بيرجّع {url, w, h, file, page, box} أو {error} */
function get(spec) {
    const s = clean(spec);
    if (!s) return Promise.resolve({ error: 'بيانات الرسمة ناقصة' });
    // المحادثة جزء من المفتاح: نفس اسم الملف في محادثة تانية ممكن يكون كتاب تاني
    const conv = typeof aiChatHistory !== 'undefined' && Array.isArray(aiChatHistory) ? aiChatHistory : null;
    const key = keyOf(s);
    const hit = cache.get(key);
    if (hit && hit.conv === conv) return hit.p;
    const p = new Promise(resolve => {
        let settled = false;
        queue.push({ spec: s, done(r) {
            if (settled) return; settled = true;
            // الفشل المؤقت بيتفتكر دقيقة: إعادة رسم المحادثة ماتصرفش من حصة المفاتيح كل مرة
            if (r.error && r.retry) setTimeout(() => { const c = cache.get(key); if (c && c.p === p) cache.delete(key); }, r.free ? 0 : 60000);
            resolve(r);
        } });
        if (!timer) timer = setTimeout(() => { chain = chain.then(flush).catch(e => { try { console.warn('book', e); } catch (z) {} }); }, 90);
    });
    cache.set(key, { p, conv });
    if (cache.size > 60) cache.delete(cache.keys().next().value);
    return p;
}

window.CoachBook = { get, clean, forget };
})();
