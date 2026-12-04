/* pages/more/ai-coach/files/files.js — كروت الملفات الاحترافية (حسب نوع الملف) */
// ===== كروت الملفات الاحترافية (حسب نوع الملف) =====
function aiFileMeta(name, mime) {
    const ext = ((String(name || '').split('.').pop() || '') + '').toLowerCase();
    const m = String(mime || '').toLowerCase();
    const T = (l, c, e) => ({ label: l, color: c, ext: (e || ext || l).toUpperCase().slice(0, 4) });
    if (ext === 'pdf' || m.indexOf('pdf') !== -1) return T('PDF', '#e5484d', 'PDF');
    if (/^(doc|docx|dotx|odt|rtf)$/.test(ext)) return T('مستند Word', '#2b6cd9');
    if (/^(xls|xlsx|xlsm|csv|tsv|ods)$/.test(ext)) return T('جدول بيانات', '#1f9d55');
    if (/^(ppt|pptx|potx|odp|key)$/.test(ext)) return T('عرض تقديمي', '#e8761a');
    if (/^(zip|rar|7z|tar|gz)$/.test(ext)) return T('أرشيف', '#8a6d3b');
    if (/^(mp3|wav|m4a|ogg|aac|flac|opus)$/.test(ext) || m.indexOf('audio/') === 0) return T('ملف صوتي', '#8b5cf6');
    if (/^(mp4|mov|mkv|webm|avi)$/.test(ext) || m.indexOf('video/') === 0) return T('فيديو', '#db2777');
    if (/^(png|jpg|jpeg|gif|webp|svg|bmp|heic)$/.test(ext) || m.indexOf('image/') === 0) return T('صورة', '#0ea5a4');
    if (/^(js|ts|py|html|css|json|xml|java|c|cpp|kt|sh|sql|yml|yaml|md)$/.test(ext)) return T('كود', '#334155');
    if (ext === 'txt') return T('نص', '#64748b');
    return T('ملف', '#6b7280', ext || 'FILE');
}
function aiFmtSize(n) {
    n = Number(n) || 0;
    if (!n) return '';
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n / 1024).toFixed(n < 10240 ? 1 : 0) + ' KB';
    return (n / 1048576).toFixed(1) + ' MB';
}
function aiDataUrlSize(u) {
    const i = String(u || '').indexOf(',');
    return i < 0 ? 0 : Math.floor((u.length - i - 1) * 0.75);
}
function aiBuildFileCard(name, mime, size, dlUrl) {
    const meta = aiFileMeta(name, mime);
    const box = document.createElement('div');
    box.className = 'aiFC';
    const b = document.createElement('div'); b.className = 'aiFC-b'; b.style.setProperty('--c', meta.color); b.textContent = meta.ext;
    const mm = document.createElement('div'); mm.className = 'aiFC-m';
    const n = document.createElement('div'); n.className = 'aiFC-n'; n.textContent = name || 'ملف';
    const s = document.createElement('div'); s.className = 'aiFC-s'; s.textContent = [meta.label, aiFmtSize(size)].filter(Boolean).join(' · ');
    mm.appendChild(n); mm.appendChild(s);
    box.appendChild(b); box.appendChild(mm);
    if (dlUrl) {
        const a = document.createElement('a'); a.className = 'aiFC-dl'; a.href = dlUrl; a.download = name || 'file'; a.textContent = '⬇'; a.title = 'تنزيل';
        a.onclick = ev => ev.stopPropagation();
        box.appendChild(a);
    }
    return box;
}
function aiAppendFileCardMsg(name, mime, dataUrl) {
    const messagesEl = document.getElementById('aiChatMessages');
    if (!messagesEl) return;
    const es = document.getElementById('aiChatEmptyState'); if (es) es.style.display = 'none';
    const div = document.createElement('div');
    div.className = 'ai-msg-user-image aiFileMsg';
    div.appendChild(aiBuildFileCard(name, mime, aiDataUrlSize(dataUrl), dataUrl));
    if (dataUrl) { div.style.cursor = 'pointer'; div.title = 'دوس تفتح الملف'; div.onclick = () => openAIFileViewer(name || 'ملف', mime, dataUrl); }
    appendToAIMessages(div);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return div;
}
function aiAppendFileBubble(name, dataUrl) { return aiAppendFileCardMsg(name, aiMimeFor(name, ''), dataUrl); }
function appendAIUserPdfBubble(fileName, dataUrl) { return aiAppendFileCardMsg(fileName || 'ملف.pdf', 'application/pdf', dataUrl); }

// بيحفظ ملف ناتج في المحادثة (يظهر كبطاقة + يتخزن + المساعد يقدر يكمل عليه)
async function aiAddOutputFile(name, mime, bytes) {
    const data = aiBytesToB64(bytes); const part = { inlineData: { mimeType: mime, data }, fileName: name };
    if (!aiIsNativeMime(mime)) part.extract = await aiExtractBytes(bytes, name, mime, 20000);
    aiChatHistory.push({ role: 'model', parts: [part] });
    const url = 'data:' + mime + ';base64,' + data;
    if (mime.indexOf('pdf') !== -1) appendAIUserPdfBubble(name, url);
    else if (mime.indexOf('image/') === 0 && mime !== 'image/svg+xml') appendAIImageBubble(url);
    else aiAppendFileBubble(name, url);
    persistAIChatState();
    const l = await aiFileList(); return { id: l[l.length - 1].id, name, size: bytes.length };
}
function aiPageSpec(spec, total) { // "1-3,5" -> [0,1,2,4]
    const out = []; String(spec || '').split(',').forEach(s => { s = s.trim(); if (!s) return; const m = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(s); if (!m) throw new Error('صيغة الصفحات غلط: ' + s); const a = +m[1], b = m[2] ? +m[2] : a; for (let i = a; i <= b; i++) { if (i < 1 || i > total) throw new Error('الصفحة ' + i + ' برّه النطاق (1-' + total + ')'); out.push(i - 1); } });
    return out;
}
function aiOk(msg, file) { return { status: 'ok', message: msg, file }; }
function aiFail(e) { return { status: 'error', message: (e && e.message) || String(e) }; }
function aiBase(name, suffix, ext) { return (name || 'ملف').replace(/\.[^.]+$/, '') + suffix + '.' + ext; }

function aiColorRgb(hex) { const c = hex.replace('#', ''); return [parseInt(c.substr(0, 2), 16), parseInt(c.substr(2, 2), 16), parseInt(c.substr(4, 2), 16)]; }
function aiRgbHex(r, g, b) { return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join(''); }
// بيطلّع الألوان السائدة في الصورة (مع نسبة كل لون) بتجميع البكسلات وتدمير الدرجات المتقاربة
async function aiExtractImagePalette(bytes, mime) {
    const bm = await createImageBitmap(new Blob([bytes], { type: mime }));
    const W = 120, H = Math.max(1, Math.round(120 * bm.height / bm.width));
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(bm, 0, 0, W, H);
    const d = ctx.getImageData(0, 0, W, H).data;
    const buckets = new Map(); let total = 0;
    for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 128) continue;
        const k = ((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4);
        let b = buckets.get(k); if (!b) { b = { n: 0, r: 0, g: 0, b: 0 }; buckets.set(k, b); }
        b.n++; b.r += d[i]; b.g += d[i + 1]; b.b += d[i + 2]; total++;
    }
    if (!total) throw new Error('الصورة فاضية أو شفافة');
    const items = [...buckets.values()].map(b => ({ n: b.n, r: b.r / b.n, g: b.g / b.n, b: b.b / b.n })).sort((x, y) => y.n - x.n);
    const merged = [];
    items.forEach(it => {
        const m = merged.find(c => Math.hypot(c.r - it.r, c.g - it.g, c.b - it.b) < 48);
        if (m) { const n = m.n + it.n; m.r = (m.r * m.n + it.r * it.n) / n; m.g = (m.g * m.n + it.g * it.n) / n; m.b = (m.b * m.n + it.b * it.n) / n; m.n = n; }
        else merged.push({ n: it.n, r: it.r, g: it.g, b: it.b });
    });
    const colors = merged.sort((x, y) => y.n - x.n).slice(0, 12).map(c => {
        const hex = aiRgbHex(c.r, c.g, c.b), hsl = hexToHsl(hex);
        return { hex, share: c.n / total, h: hsl.h, s: hsl.s, l: hsl.l };
    });
    return { colors, total };
}
// من الألوان السائدة بنبني ألوان عناصر التطبيق للوضع الحالي (نهاري أو ليلي)
function aiBuildThemeFromPalette(pal, light) {
    const cs = pal.colors;
    const score = c => c.s * (0.4 + Math.min(c.share, 0.3) * 2);
    let ac = cs.filter(c => c.s >= 25 && c.l >= 22 && c.l <= 78 && c.share >= 0.01).sort((a, b) => score(b) - score(a))[0]
        || cs.find(c => c.s >= 12 && c.l >= 20 && c.l <= 80) || cs[0];
    const hue = ac.h, sat = Math.max(20, Math.min(ac.s, 85));
    const bgC = cs.filter(c => light ? c.l >= 85 : c.l <= 22).sort((a, b) => b.share - a.share)[0] || null;
    const bl = bgC ? bgC.l : (light ? 96 : 7);
    const bgHue = bgC && bgC.s >= 8 ? bgC.h : hue;
    const bgSat = bgC ? Math.min(bgC.s, 45) : Math.min(sat * 0.4, 35);
    const Bg = bgC ? bgC.hex : (light ? hslToHex(hue, sat * 0.3, 96) : hslToHex(hue, sat * 0.5, 7));
    const cardC = cs.find(c => c.share >= 0.03 && c.s <= 60 && (light ? (c.l < bl && bl - c.l <= 16) || c.l >= 99 : (c.l > bl && c.l - bl >= 3 && c.l - bl <= 16)));
    const Card = cardC ? cardC.hex : (light ? (bl >= 97 ? '#ffffff' : hslToHex(bgHue, bgSat, Math.min(100, bl + 3))) : hslToHex(bgHue, bgSat, Math.min(bl + 6, 30)));
    let al = ac.l;
    if (!light && al < 55) al = 55;
    if (light && al > 42) al = 42;
    const Accent = hslToHex(ac.h, sat, al);
    const lumOf = hex => { const [r, g, b] = aiColorRgb(hex).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    return {
        Bg, Card,
        InputBg: light ? hslToHex(bgHue, bgSat * 0.6, Math.max(bl - 3, 90)) : hslToHex(bgHue, bgSat, Math.max(bl - 3, 2)),
        Border: light ? hslToHex(bgHue, bgSat, Math.max(bl - 10, 80)) : hslToHex(bgHue, bgSat, Math.min(bl + 14, 40)),
        Text: light ? hslToHex(bgHue, 25, 10) : hslToHex(bgHue, 20, 95),
        TextSecondary: light ? hslToHex(bgHue, 14, 40) : hslToHex(bgHue, 18, 66),
        Accent, AccentDark: hslToHex(ac.h, sat, Math.max(6, al - 12)), AccentGlow: Accent,
        BtnText: lumOf(Accent) > 0.45 ? '#17110a' : '#ffffff'
    };
}

Object.assign(APP_ACTIONS, {
    apply_theme_from_image: {
        description: 'يحلل ألوان صورة مرفقة (صورة فيها ألوان أو سكرين شوت لتطبيق) فعليًا بالكود، ويظبط ألوان التطبيق على الوضع اللي المستخدم فيه دلوقتي (نهاري أو ليلي). استخدمها لما المستخدم يبعت صورة ويقول "خلي ألوان التطبيق كده". بترجع الألوان اللي استخرجتها وطبّقتها، وبعدها تقدر تعدّل أي عنصر بـ set_app_color.',
        parameters: { type: 'object', properties: { file: { type: 'string', description: 'رقم أو اسم الصورة (f1, f2...) من files_list. لو فاضي بياخد آخر صورة في المحادثة' } } },
        handler: async (a) => {
            try {
                const list = await aiFileList();
                const imgs = list.filter(x => x.mime.indexOf('image/') === 0 && x.mime !== 'image/svg+xml');
                if (!imgs.length) return { status: 'error', message: 'مفيش صورة في المحادثة أحلل ألوانها' };
                const f = a && a.file ? await aiFindFile(a.file) : imgs[imgs.length - 1];
                const pal = await aiExtractImagePalette(aiB64ToBytes(f.part.inlineData.data), f.mime);
                const light = document.body.getAttribute('data-theme') === 'light';
                const theme = aiBuildThemeFromPalette(pal, light);
                Object.keys(theme).forEach(k => setAppCustomColor(k, theme[k]));
                appendAIBubble('action', '🎨 اتظبطت ألوان التطبيق من الصورة (الوضع ' + (light ? 'النهاري ☀️' : 'الليلي 🌙') + ')');
                return { status: 'ok', mode: light ? 'light' : 'dark', message: 'تم تطبيق ألوان الصورة على الوضع ' + (light ? 'النهاري' : 'الليلي') + '. لتطبيقها على الوضع التاني يبدّل المستخدم الوضع ويطلب نفس الشيء.', dominantColors: pal.colors.slice(0, 6).map(c => c.hex + ' (' + Math.round(c.share * 100) + '%)'), applied: theme };
            } catch (e) { return aiFail(e); }
        }
    }
});

Object.assign(APP_ACTIONS, {
    files_list: { description: 'عرض كل الملفات الموجودة في المحادثة (المرفقات اللي المستخدم بعتها + الملفات اللي اتعملت) بأرقامها وأسمائها. استخدمها قبل أي عملية على ملف لو مش متأكد من الاسم.', parameters: { type: 'object', properties: {} },
        handler: async () => { const l = await aiFileList(); return { status: 'ok', files: l.map(x => ({ id: x.id, name: x.name, type: x.mime, bytes: x.size })) }; } },
    file_read: { description: 'قراءة محتوى أي ملف في المحادثة كنص: نصوص وكود، DOCX، XLSX، PPTX، ZIP (قائمة محتويات). لو الملف طويل استخدم offset للجزء اللي بعده.', parameters: { type: 'object', properties: { file: { type: 'string', description: 'رقم الملف (مثل f2) أو اسمه' }, offset: { type: 'number' }, max_chars: { type: 'number', description: 'افتراضي 20000' } }, required: ['file'] },
        handler: async (a) => { try { const { f, bytes } = await aiFileBytes(a.file); const t = await aiExtractBytes(bytes, f.name, f.mime, 2000000); const o = a.offset || 0, m = a.max_chars || 20000; return { status: 'ok', name: f.name, total_chars: t.length, content: t.slice(o, o + m), has_more: t.length > o + m }; } catch (e) { return aiFail(e); } } },
    file_write: { description: 'إنشاء أو تعديل ملف نصي/كود بأي امتداد (txt, md, html, css, js, json, csv, xml, svg, py, java, php... إلخ). لتعديل ملف موجود: اكتب المحتوى الكامل الجديد بنفس الاسم أو اسم جديد. الملف الأصلي بيفضل زي ما هو.', parameters: { type: 'object', properties: { name: { type: 'string', description: 'اسم الملف بامتداده' }, content: { type: 'string', description: 'المحتوى الكامل' } }, required: ['name', 'content'] },
        handler: async (a) => { try { const b = new TextEncoder().encode(a.content || ''); return aiOk('تم إنشاء الملف', await aiAddOutputFile(a.name, aiMimeFor(a.name, 'text/plain'), b)); } catch (e) { return aiFail(e); } } },
    file_replace: { description: 'استبدال نص بنص داخل ملف موجود وإنتاج نسخة معدّلة منه — بيشتغل على الملفات النصية والكود وعلى DOCX وPPTX (النص لازم يكون متصل في الملف).', parameters: { type: 'object', properties: { file: { type: 'string' }, find: { type: 'string' }, replace: { type: 'string' } }, required: ['file', 'find', 'replace'] },
        handler: async (a) => { try {
            const { f, bytes } = await aiFileBytes(a.file); const ext = aiExt(f.name); let out, count = 0;
            const swap = (s, esc) => { const fi = esc ? aiXmlEsc(a.find) : a.find, re = fi; const parts = s.split(re); count += parts.length - 1; return parts.join(esc ? aiXmlEsc(a.replace) : a.replace); };
            if (ext === 'docx' || ext === 'pptx') { const z = await (await aiLib('JSZip')).loadAsync(bytes); for (const n of Object.keys(z.files)) if (/^(word\/document|word\/header\d*|word\/footer\d*|ppt\/slides\/slide\d+)\.xml$/.test(n)) z.file(n, swap(await z.file(n).async('string'), true)); out = await z.generateAsync({ type: 'uint8array' }); }
            else out = new TextEncoder().encode(swap(new TextDecoder().decode(bytes), false));
            if (!count) return { status: 'error', message: 'النص "' + a.find + '" مش موجود في الملف (أو متقسّم جواه).' };
            return aiOk('اتبدّل ' + count + ' مرة', await aiAddOutputFile(aiBase(f.name, '_معدّل', ext || 'txt'), f.mime, out)); } catch (e) { return aiFail(e); } } },
    docx_create: { description: 'إنشاء مستند Word (.docx) منسّق من فقرات. style: title عنوان الغلاف | h1 | h2 | h3 | p فقرة | li نقطة | num قايمة مرقّمة | quote اقتباس | table جدول (headers: مصفوفة العناوين، rows: مصفوفة صفوف) | pagebreak فاصل صفحة. جوه أي نص: **غامق** و[نص الرابط](https://..) رابط قابل للضغط، وأي رابط عادي بيتحول لرابط. accent لون hex للعناوين وترويسة الجداول.', parameters: { type: 'object', properties: { name: { type: 'string' }, rtl: { type: 'boolean', description: 'true للعربي (اتجاه من اليمين)' }, accent: { type: 'string', description: 'لون hex رئيسي مثل 1F4E79' }, paragraphs: { type: 'array', items: { type: 'object', properties: { text: { type: 'string' }, style: { type: 'string', description: 'title | h1 | h2 | h3 | p | li | num | quote | table | pagebreak' }, headers: { type: 'array', items: { type: 'string' }, description: 'لو style=table: عناوين الأعمدة' }, rows: { type: 'array', items: { type: 'array', items: { type: 'string' } }, description: 'لو style=table: الصفوف' } } } } }, required: ['name', 'paragraphs'] },
        handler: async (a) => { try {
            const z = new (await aiLib('JSZip'))(), H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', rtl = a.rtl !== false;
            z.file('[Content_Types].xml', H + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
            z.file('_rels/.rels', H + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
            const acc = /^#?[0-9a-fA-F]{6}$/.test(a.accent || '') ? a.accent.replace('#', '').toUpperCase() : '1F4E79', rels = [], qa = s => aiXmlEsc(s).replace(/"/g, '&quot;');
            const FONT = '<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Arial"/>';
            const run = (t, x) => { if (!t) return ''; return '<w:r><w:rPr>' + FONT + (x.b ? '<w:b/><w:bCs/>' : '') + (x.i ? '<w:i/><w:iCs/>' : '') + (x.color ? '<w:color w:val="' + x.color + '"/>' : '') + '<w:sz w:val="' + x.sz + '"/><w:szCs w:val="' + x.sz + '"/>' + (x.u ? '<w:u w:val="single"/>' : '') + (rtl ? '<w:rtl/>' : '') + '</w:rPr><w:t xml:space="preserve">' + aiXmlEsc(t) + '</w:t></w:r>'; };
            const runs = (txt, o) => { txt = String(txt == null ? '' : txt); const re = /\*\*([^*\n]+)\*\*|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>"'،)\]]+)/g; let out = '', last = 0, m; const link = (label, url) => { const id = 'rIdL' + (rels.length + 1); rels.push([id, url]); return '<w:hyperlink r:id="' + id + '">' + run(label, Object.assign({}, o, { color: '0563C1', u: 1 })) + '</w:hyperlink>'; };
                while ((m = re.exec(txt))) { out += run(txt.slice(last, m.index), o); if (m[1] !== undefined) out += run(m[1], Object.assign({}, o, { b: 1 })); else if (m[3]) out += link(m[2], m[3]); else { const u = m[4].replace(/[.,;:!؟،]+$/, ''); out += link(u, u); out += run(m[4].slice(u.length), o); } last = m.index + m[0].length; }
                return out + run(txt.slice(last), o); };
            const para = (inner, ppr) => '<w:p><w:pPr>' + (ppr.pre || '') + (rtl ? '<w:bidi/>' : '') + (ppr.sp || '') + (ppr.ind || '') + (ppr.jc || '') + '</w:pPr>' + inner + '</w:p>';
            const cell = (t, w, hdr, alt) => '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/>' + (hdr ? '<w:shd w:val="clear" w:color="auto" w:fill="' + acc + '"/>' : alt ? '<w:shd w:val="clear" w:color="auto" w:fill="F2F5F9"/>' : '') + '</w:tcPr>' + para(runs(t, { sz: 21, b: hdr ? 1 : 0, color: hdr ? 'FFFFFF' : '' }), { sp: '<w:spacing w:before="40" w:after="40"/>' }) + '</w:tc>';
            const table = p => { const hd = Array.isArray(p.headers) ? p.headers.map(String) : [], rows = (Array.isArray(p.rows) ? p.rows : []).map(r => (Array.isArray(r) ? r : [r]).map(String)), n = Math.max(hd.length, ...rows.map(r => r.length), 1), w = Math.floor(9300 / n), fix = r => Array.from({ length: n }, (_, k) => r[k] == null ? '' : r[k]);
                let x = '<w:tbl><w:tblPr>' + (rtl ? '<w:bidiVisual/>' : '') + '<w:tblW w:w="5000" w:type="pct"/><w:tblBorders>' + ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(s => '<w:' + s + ' w:val="single" w:sz="4" w:space="0" w:color="BFBFBF"/>').join('') + '</w:tblBorders><w:tblCellMar><w:top w:w="40" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:bottom w:w="40" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>' + Array.from({ length: n }, () => '<w:gridCol w:w="' + w + '"/>').join('') + '</w:tblGrid>';
                if (hd.length) x += '<w:tr><w:trPr><w:cantSplit/><w:tblHeader/></w:trPr>' + fix(hd).map(c => cell(c, w, true, false)).join('') + '</w:tr>';
                rows.forEach((r, i) => { x += '<w:tr><w:trPr><w:cantSplit/></w:trPr>' + fix(r).map(c => cell(c, w, false, i % 2 === 1)).join('') + '</w:tr>'; });
                return x + '</w:tbl>' + para('', { sp: '<w:spacing w:after="120"/>' }); };
            let num = 0;
            const body = (a.paragraphs || []).map(p => { const st = String(p.style || 'p').toLowerCase(); if (st !== 'num') num = st === 'li' ? num : 0; const txt = p.text == null ? '' : p.text;
                if (st === 'pagebreak') return '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
                if (st === 'table') return table(p);
                if (st === 'title') return para(runs(txt, { sz: 56, b: 1, color: acc }), { sp: '<w:spacing w:before="120" w:after="240"/>', jc: '<w:jc w:val="center"/>' });
                if (st === 'h1') return para(runs(txt, { sz: 40, b: 1, color: acc }), { pre: '<w:keepNext/><w:pBdr><w:bottom w:val="single" w:sz="8" w:space="2" w:color="' + acc + '"/></w:pBdr>', sp: '<w:spacing w:before="360" w:after="140"/>' });
                if (st === 'h2') return para(runs(txt, { sz: 32, b: 1, color: acc }), { pre: '<w:keepNext/>', sp: '<w:spacing w:before="280" w:after="100"/>' });
                if (st === 'h3') return para(runs(txt, { sz: 26, b: 1, color: '404040' }), { pre: '<w:keepNext/>', sp: '<w:spacing w:before="200" w:after="80"/>' });
                if (st === 'li') return para(runs('• ' + txt, { sz: 24 }), { sp: '<w:spacing w:after="60" w:line="340" w:lineRule="auto"/>', ind: '<w:ind w:left="360" w:hanging="260"/>' });
                if (st === 'num') { num++; return para(runs(num + '. ' + txt, { sz: 24 }), { sp: '<w:spacing w:after="60" w:line="340" w:lineRule="auto"/>', ind: '<w:ind w:left="420" w:hanging="320"/>' }); }
                if (st === 'quote') return para(runs(txt, { sz: 24, i: 1, color: '595959' }), { pre: '<w:pBdr><w:' + (rtl ? 'right' : 'left') + ' w:val="single" w:sz="18" w:space="8" w:color="' + acc + '"/></w:pBdr>', sp: '<w:spacing w:before="80" w:after="120"/>', ind: '<w:ind w:left="480" w:right="240"/>' });
                return para(runs(txt, { sz: 24, b: st === 'b' ? 1 : 0 }), { sp: '<w:spacing w:after="140" w:line="360" w:lineRule="auto"/>' }); }).join('');
            z.file('word/document.xml', H + '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>' + body + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>');
            if (rels.length) z.file('word/_rels/document.xml.rels', H + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + rels.map(r => '<Relationship Id="' + r[0] + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="' + qa(r[1]) + '" TargetMode="External"/>').join('') + '</Relationships>');
            const nm = /\.docx$/i.test(a.name) ? a.name : a.name + '.docx';
            return aiOk('تم إنشاء مستند Word', await aiAddOutputFile(nm, AI_MIME_BY_EXT.docx, await z.generateAsync({ type: 'uint8array' }))); } catch (e) { return aiFail(e); } } },
    xlsx_tool: { description: 'جداول Excel: operation=create ينشئ ملف من أوراق (sheets) كل ورقة صفوف (rows) — والقيمة اللي تبدأ بـ = بتتحول معادلة. operation=edit يعدّل خلايا في ملف xlsx موجود (cells: مصفوفة من {sheet, cell, value}).', parameters: { type: 'object', properties: { operation: { type: 'string', description: 'create | edit' }, name: { type: 'string' }, file: { type: 'string', description: 'للتعديل: الملف الأصلي' }, sheets: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, rows: { type: 'array', items: { type: 'array', items: { type: 'string' } } } } } }, cells: { type: 'array', items: { type: 'object', properties: { sheet: { type: 'string' }, cell: { type: 'string', description: 'مثل B3' }, value: { type: 'string' } } } } }, required: ['operation'] },
        handler: async (a) => { try {
            const X = await aiLib('XLSX'); const val = v => { if (typeof v === 'string' && v !== '' && !isNaN(v) && v.trim() === v) return Number(v); return v; };
            let wb, nm;
            if (a.operation === 'edit') { const { f, bytes } = await aiFileBytes(a.file); wb = X.read(bytes, { type: 'array' }); nm = a.name || aiBase(f.name, '_معدّل', 'xlsx');
                (a.cells || []).forEach(c => { const ws = wb.Sheets[c.sheet] || wb.Sheets[wb.SheetNames[0]]; let v = val(c.value); const cell = (typeof v === 'string' && v[0] === '=') ? { t: 'n', f: v.slice(1) } : { t: typeof v === 'number' ? 'n' : 's', v }; ws[c.cell.toUpperCase()] = cell; const r = X.utils.decode_range(ws['!ref'] || 'A1'), p = X.utils.decode_cell(c.cell.toUpperCase()); r.e.r = Math.max(r.e.r, p.r); r.e.c = Math.max(r.e.c, p.c); ws['!ref'] = X.utils.encode_range(r); }); }
            else { wb = X.utils.book_new(); nm = a.name || 'جدول.xlsx'; (a.sheets || [{ name: 'Sheet1', rows: [] }]).forEach((s, i) => { const ws = X.utils.aoa_to_sheet((s.rows || []).map(r => r.map(val))); (s.rows || []).forEach((r, ri) => r.forEach((v, ci) => { if (typeof v === 'string' && v[0] === '=') ws[X.utils.encode_cell({ r: ri, c: ci })] = { t: 'n', f: v.slice(1) }; })); X.utils.book_append_sheet(wb, ws, String(s.name || 'Sheet' + (i + 1)).slice(0, 31)); }); }
            if (!/\.xlsx$/i.test(nm)) nm += '.xlsx';
            return aiOk('تم تجهيز ملف Excel', await aiAddOutputFile(nm, AI_MIME_BY_EXT.xlsx, new Uint8Array(X.write(wb, { type: 'array', bookType: 'xlsx' })))); } catch (e) { return aiFail(e); } } },
    pptx_create: { description: 'إنشاء عرض PowerPoint (.pptx): كل شريحة لها عنوان ونقاط (bullets).', parameters: { type: 'object', properties: { name: { type: 'string' }, rtl: { type: 'boolean' }, slides: { type: 'array', items: { type: 'object', properties: { title: { type: 'string' }, bullets: { type: 'array', items: { type: 'string' } } }, required: ['title'] } } }, required: ['name', 'slides'] },
        handler: async (a) => { try {
            const P = new (await aiLib('PptxGenJS'))(), rtl = a.rtl !== false;
            (a.slides || []).forEach(s => { const sl = P.addSlide(); sl.addText(s.title || '', { x: 0.5, y: 0.3, w: 9, h: 1, fontSize: 30, bold: true, align: rtl ? 'right' : 'left', rtlMode: rtl }); if ((s.bullets || []).length) sl.addText(s.bullets.map(t => ({ text: t, options: { bullet: true, breakLine: true } })), { x: 0.5, y: 1.4, w: 9, h: 4, fontSize: 20, align: rtl ? 'right' : 'left', rtlMode: rtl, valign: 'top' }); });
            const nm = /\.pptx$/i.test(a.name) ? a.name : a.name + '.pptx';
            return aiOk('تم إنشاء العرض', await aiAddOutputFile(nm, AI_MIME_BY_EXT.pptx, new Uint8Array(await P.write({ outputType: 'uint8array' })))); } catch (e) { return aiFail(e); } } },
    pdf_tool: { description: 'عمليات PDF: merge دمج عدة ملفات (files) | extract استخراج صفحات (pages مثل "1-3,5") | split تقسيم لملفات حسب نطاقات مفصولة بـ ; مثل "1-2;3-5" | delete حذف صفحات | rotate تدوير صفحات (degrees: 90/180/270، pages اختياري) | reorder إعادة ترتيب (pages = الترتيب الجديد كامل) | from_images تحويل صور لـ PDF (files = الصور) | info مقاسات الصفحات بالمم | autocrop قص الصفحات على قد المحتوى الفعلي وإزالة الفراغات البيضاء (axis: both|vertical|horizontal، margin_mm الهامش الافتراضي 4، uniform لنفس المقاس لكل الصفحات، threshold حساسية) | resize تغيير مقاس الصفحات (size: A3/A4/A5/Letter/Legal أو width_mm وheight_mm، fit: contain|cover|stretch). للملفات اللي في المحادثة بس (مش تصدير الملاحظات).', parameters: { type: 'object', properties: { operation: { type: 'string' }, files: { type: 'array', items: { type: 'string' }, description: 'أرقام أو أسماء الملفات' }, pages: { type: 'string' }, degrees: { type: 'number' }, name: { type: 'string' }, margin_mm: { type: 'number', description: 'autocrop: الهامش حوالين المحتوى بالمم' }, axis: { type: 'string', description: 'autocrop: both | vertical | horizontal' }, uniform: { type: 'boolean', description: 'autocrop: نفس المقاس لكل الصفحات' }, threshold: { type: 'number', description: 'autocrop: حساسية اللون (1-80)' }, size: { type: 'string', description: 'resize: A3 | A4 | A5 | Letter | Legal' }, width_mm: { type: 'number' }, height_mm: { type: 'number' }, fit: { type: 'string', description: 'resize: contain | cover | stretch' } }, required: ['operation', 'files'] },
        handler: async (a) => { try {
            const L = await aiLib('PDFLib'), D = L.PDFDocument, op = a.operation, base = a.name || '';
            const save = async (doc, nm) => aiAddOutputFile(/\.pdf$/i.test(nm) ? nm : nm + '.pdf', 'application/pdf', await doc.save());
            if (op === 'from_images') { const doc = await D.create(); for (const r of a.files) { const { f, bytes } = await aiFileBytes(r); let img; if (/png/.test(f.mime)) img = await doc.embedPng(bytes); else if (/jpe?g/.test(f.mime)) img = await doc.embedJpg(bytes); else { const bm = await createImageBitmap(new Blob([bytes], { type: f.mime })); const c = document.createElement('canvas'); c.width = bm.width; c.height = bm.height; c.getContext('2d').drawImage(bm, 0, 0); img = await doc.embedPng(aiB64ToBytes(c.toDataURL('image/png').split(',')[1])); } const pg = doc.addPage([img.width, img.height]); pg.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height }); } return aiOk('تم تحويل الصور لـ PDF', await save(doc, base || 'صور.pdf')); }
            if (op === 'merge') { const doc = await D.create(); for (const r of a.files) { const src = await D.load((await aiFileBytes(r)).bytes); (await doc.copyPages(src, src.getPageIndices())).forEach(p => doc.addPage(p)); } return aiOk('تم دمج الملفات', await save(doc, base || 'مدموج.pdf')); }
            const { f, bytes } = await aiFileBytes(a.files[0]); const src = await D.load(bytes), total = src.getPageCount(), nb = aiBase(f.name, '', 'pdf');
            if (op === 'split') { const outs = []; for (const [i, grp] of String(a.pages || '').split(';').entries()) { const doc = await D.create(); (await doc.copyPages(src, aiPageSpec(grp, total))).forEach(p => doc.addPage(p)); outs.push(await save(doc, aiBase(f.name, '_جزء' + (i + 1), 'pdf'))); } return { status: 'ok', message: 'تم التقسيم لـ ' + outs.length + ' ملفات', files: outs }; }
            if (op === 'info') { const rows = []; src.getPages().forEach((p, i) => { const sz = p.getSize(); rows.push('ص' + (i + 1) + ': ' + (sz.width * 25.4 / 72).toFixed(1) + '×' + (sz.height * 25.4 / 72).toFixed(1) + ' مم'); }); return { status: 'ok', message: total + ' صفحة — ' + rows.slice(0, 40).join(' | ') }; }
            if (op === 'autocrop') {
                const PJ = await aiPdfJs(), pdoc = await PJ.getDocument({ data: bytes.slice() }).promise;
                const idx = a.pages ? aiPageSpec(a.pages, total) : src.getPageIndices();
                const axis = ['both', 'vertical', 'horizontal'].includes(a.axis) ? a.axis : 'both';
                const padPt = Math.max(0, +(a.margin_mm == null || isNaN(+a.margin_mm) ? 4 : a.margin_mm)) * 72 / 25.4;
                const thr = Math.max(1, Math.min(80, +a.threshold || 12));
                const boxes = [], skipped = [];
                for (const i of idx) {
                    const pg = await pdoc.getPage(i + 1);
                    if (pg.rotate) { skipped.push(i + 1); continue; }
                    const view = pg.view, vp0 = pg.getViewport({ scale: 1 });
                    const sc = Math.min(2, 1800 / Math.max(vp0.width, vp0.height));
                    const vp = pg.getViewport({ scale: sc });
                    const cv = document.createElement('canvas'); cv.width = Math.ceil(vp.width); cv.height = Math.ceil(vp.height);
                    const cx = cv.getContext('2d', { willReadFrequently: true }); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height);
                    await pg.render({ canvasContext: cx, viewport: vp }).promise;
                    const d = cx.getImageData(0, 0, cv.width, cv.height).data, W = cv.width, H = cv.height;
                    const br = d[0], bg = d[1], bb = d[2];
                    let x0 = W, x1 = -1, y0 = H, y1 = -1;
                    for (let y = 0; y < H; y++) { let o = y * W * 4; for (let x = 0; x < W; x++, o += 4) { if (Math.abs(d[o] - br) > thr || Math.abs(d[o + 1] - bg) > thr || Math.abs(d[o + 2] - bb) > thr) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } } }
                    cv.width = cv.height = 0;
                    if (x1 < 0) { skipped.push(i + 1); continue; }
                    let L = view[0] + x0 / sc - padPt, R = view[0] + (x1 + 1) / sc + padPt, T = view[3] - y0 / sc + padPt, B = view[3] - (y1 + 1) / sc - padPt;
                    if (axis === 'vertical') { L = view[0]; R = view[2]; }
                    if (axis === 'horizontal') { T = view[3]; B = view[1]; }
                    boxes.push({ i, L: Math.max(view[0], L), R: Math.min(view[2], R), T: Math.min(view[3], T), B: Math.max(view[1], B) });
                }
                if (!boxes.length) throw new Error('مفيش محتوى واضح اتلقى في الصفحات دي (الصفحات فاضية أو متدوّرة).');
                if (a.uniform) { const u = { L: Math.min(...boxes.map(b => b.L)), R: Math.max(...boxes.map(b => b.R)), T: Math.max(...boxes.map(b => b.T)), B: Math.min(...boxes.map(b => b.B)) }; boxes.forEach(b => Object.assign(b, u)); }
                const before = [], after = [];
                boxes.forEach(b => { const p = src.getPage(b.i), sz = p.getSize(); before.push((sz.height * 25.4 / 72).toFixed(0)); p.setMediaBox(b.L, b.B, b.R - b.L, b.T - b.B); p.setCropBox(b.L, b.B, b.R - b.L, b.T - b.B); after.push(((b.T - b.B) * 25.4 / 72).toFixed(0)); });
                return aiOk('اتقصّت ' + boxes.length + ' صفحة على قد المحتوى (المحور: ' + axis + '، هامش ' + (padPt * 25.4 / 72).toFixed(1) + ' مم). الطول بالمم قبل: ' + before.slice(0, 8).join(',') + ' ← بعد: ' + after.slice(0, 8).join(',') + (skipped.length ? '. اتخطّى صفحات: ' + skipped.join(',') + ' (فاضية أو متدوّرة)' : '') + '. المحتوى نفسه ما اتغيّرش، اتقص الإطار بس.', await save(src, base || aiBase(f.name, '_مقصوص', 'pdf')));
            }
            if (op === 'resize') {
                const PS = { A3: [297, 420], A4: [210, 297], A5: [148, 210], Letter: [215.9, 279.4], Legal: [215.9, 355.6] };
                let wmm, hmm; if (a.size && PS[a.size]) { wmm = PS[a.size][0]; hmm = PS[a.size][1]; } else { wmm = +a.width_mm; hmm = +a.height_mm; }
                if (!(wmm >= 20 && hmm >= 20 && wmm <= 3000 && hmm <= 3000)) throw new Error('حدد size (A3/A4/A5/Letter/Legal) أو width_mm وheight_mm (من 20 لـ 3000)');
                const WP = wmm * 72 / 25.4, HP = hmm * 72 / 25.4, mode = ['contain', 'cover', 'stretch'].includes(a.fit) ? a.fit : 'contain';
                const idx = a.pages ? aiPageSpec(a.pages, total) : src.getPageIndices();
                const out = await D.create(), eps = await out.embedPdf(src, idx);
                eps.forEach(ep => { const pg = out.addPage([WP, HP]); let sx = WP / ep.width, sy = HP / ep.height; if (mode === 'contain') sx = sy = Math.min(sx, sy); else if (mode === 'cover') sx = sy = Math.max(sx, sy); pg.drawPage(ep, { x: (WP - ep.width * sx) / 2, y: (HP - ep.height * sy) / 2, xScale: sx, yScale: sy }); });
                return aiOk('اتغيّر مقاس ' + eps.length + ' صفحة لـ ' + wmm + '×' + hmm + ' مم (الوضع: ' + mode + ').', await save(out, base || aiBase(f.name, '_مقاس', 'pdf')));
            }
            if (op === 'extract' || op === 'reorder') { const doc = await D.create(); (await doc.copyPages(src, aiPageSpec(a.pages, total))).forEach(p => doc.addPage(p)); return aiOk('تم', await save(doc, base || aiBase(f.name, op === 'extract' ? '_مستخرج' : '_مرتّب', 'pdf'))); }
            if (op === 'delete') { const del = new Set(aiPageSpec(a.pages, total)); const keep = src.getPageIndices().filter(i => !del.has(i)); if (!keep.length) throw new Error('كده هتتشال كل الصفحات'); const doc = await D.create(); (await doc.copyPages(src, keep)).forEach(p => doc.addPage(p)); return aiOk('تم حذف ' + del.size + ' صفحة', await save(doc, base || aiBase(f.name, '_بعد_الحذف', 'pdf'))); }
            if (op === 'rotate') { const idx = a.pages ? aiPageSpec(a.pages, total) : src.getPageIndices(); idx.forEach(i => { const p = src.getPage(i); p.setRotation(L.degrees((p.getRotation().angle + (a.degrees || 90)) % 360)); }); return aiOk('تم التدوير', await save(src, base || aiBase(f.name, '_مدوّر', 'pdf'))); }
            throw new Error('عملية غير معروفة: ' + op); } catch (e) { return aiFail(e); } } },
    zip_tool: { description: 'ملفات ZIP: create ضغط ملفات من المحادثة في ZIP واحد (files) | extract فك ZIP وإضافة محتوياته للمحادثة (files[0]).', parameters: { type: 'object', properties: { operation: { type: 'string', description: 'create | extract' }, files: { type: 'array', items: { type: 'string' } }, name: { type: 'string' } }, required: ['operation', 'files'] },
        handler: async (a) => { try {
            const J = await aiLib('JSZip');
            if (a.operation === 'create') { const z = new J(); for (const r of a.files) { const { f, bytes } = await aiFileBytes(r); z.file(f.name, bytes); } const nm = a.name || 'ملفات.zip'; return aiOk('تم الضغط', await aiAddOutputFile(/\.zip$/i.test(nm) ? nm : nm + '.zip', 'application/zip', await z.generateAsync({ type: 'uint8array', compression: 'DEFLATE' }))); }
            const { bytes } = await aiFileBytes(a.files[0]); const z = await J.loadAsync(bytes), outs = []; const names = Object.keys(z.files).filter(n => !z.files[n].dir).slice(0, 40);
            for (const n of names) outs.push(await aiAddOutputFile(n.split('/').pop(), aiMimeFor(n, 'application/octet-stream'), await z.files[n].async('uint8array')));
            return { status: 'ok', message: 'اتفك ' + outs.length + ' ملف', files: outs }; } catch (e) { return aiFail(e); } } },
    image_tool: { description: 'تعديل صورة: operation = convert (تحويل الصيغة png/jpeg/webp) | resize (width/height) | rotate (degrees) | grayscale | crop (x,y,width,height بالبكسل).', parameters: { type: 'object', properties: { file: { type: 'string' }, operation: { type: 'string' }, format: { type: 'string', description: 'png | jpeg | webp' }, width: { type: 'number' }, height: { type: 'number' }, degrees: { type: 'number' }, x: { type: 'number' }, y: { type: 'number' } }, required: ['file', 'operation'] },
        handler: async (a) => { try {
            const { f, bytes } = await aiFileBytes(a.file); const bm = await createImageBitmap(new Blob([bytes], { type: f.mime }));
            let w = bm.width, h = bm.height, sx = 0, sy = 0, sw = w, sh = h, rot = 0, gray = false;
            if (a.operation === 'resize') { if (a.width && a.height) { w = a.width; h = a.height; } else if (a.width) { h = Math.round(bm.height * a.width / bm.width); w = a.width; } else if (a.height) { w = Math.round(bm.width * a.height / bm.height); h = a.height; } }
            if (a.operation === 'crop') { sx = a.x || 0; sy = a.y || 0; sw = Math.min(a.width || bm.width, bm.width - sx); sh = Math.min(a.height || bm.height, bm.height - sy); w = sw; h = sh; }
            if (a.operation === 'rotate') rot = ((a.degrees || 90) % 360 + 360) % 360; if (a.operation === 'grayscale') gray = true;
            const sw90 = rot === 90 || rot === 270, c = document.createElement('canvas'); c.width = sw90 ? h : w; c.height = sw90 ? w : h; const g = c.getContext('2d');
            if (gray) g.filter = 'grayscale(1)'; g.translate(c.width / 2, c.height / 2); g.rotate(rot * Math.PI / 180); g.drawImage(bm, sx, sy, sw, sh, -w / 2, -h / 2, w, h);
            const fmt = (a.format || (f.mime.split('/')[1] || 'png')).replace('jpg', 'jpeg'), mime = 'image/' + fmt;
            const out = aiB64ToBytes(c.toDataURL(mime, 0.92).split(',')[1]);
            return aiOk('تم تعديل الصورة', await aiAddOutputFile(aiBase(f.name, '_' + a.operation, fmt === 'jpeg' ? 'jpg' : fmt), mime, out)); } catch (e) { return aiFail(e); } } },
    calculate: { description: 'حساب تعبير رياضي بدقة (+ - * / ^ % وأقواس وsqrt وsin وcos وlog وPI). استخدمها لأي حساب بدل التخمين.', parameters: { type: 'object', properties: { expression: { type: 'string' } }, required: ['expression'] },
        handler: async (a) => { try { const e = String(a.expression || '').replace(/\^/g, '**').replace(/÷/g, '/').replace(/[×x]/g, '*'); if (!/^[0-9+\-*/().,%\s]*(?:(?:sqrt|sin|cos|tan|log|abs|round|floor|ceil|PI|pow|min|max|exp)[0-9+\-*/().,%\s]*)*$/.test(e)) throw new Error('تعبير غير مسموح'); const r = Function('"use strict";const {sqrt,sin,cos,tan,log,abs,round,floor,ceil,PI,pow,min,max,exp}=Math;return (' + e + ')')(); return { status: 'ok', result: r }; } catch (e) { return aiFail(e); } } }
});

// ============================================================
// عارض الملفات الداخلي (بدون نت): PDF (pdf.js مدمج) / HTML (معاينة + كود) / نصوص وكود / صور / صوت وفيديو / Word / Excel / PowerPoint / ZIP
// ============================================================
var aiPdfModP = null;
function aiPdfJs() {
    if (aiPdfModP) return aiPdfModP;
    aiPdfModP = (async () => {
        const url = t => URL.createObjectURL(new Blob([document.getElementById(t).textContent], { type: 'text/javascript' }));
        const mod = await import(url('embPdfJs')); mod.GlobalWorkerOptions.workerSrc = url('embPdfWorker'); return mod;
    })().catch(e => { aiPdfModP = null; throw e; });
    return aiPdfModP;
}
function aiHtmlEsc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function aiLooksText(u8) { const n = Math.min(u8.length, 4000); for (let i = 0; i < n; i++) if (u8[i] === 0) return false; return true; }
async function aiDocxToHtml(z) {
    const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main', RN = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', AN = 'http://schemas.openxmlformats.org/drawingml/2006/main';
    const dom = s => new DOMParser().parseFromString(s, 'application/xml');
    const x = dom(await z.file('word/document.xml').async('string'));
    // الصور: علاقات word/_rels/document.xml.rels → data URL
    const imgs = {}, MT = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', webp: 'image/webp', svg: 'image/svg+xml' };
    const rf = z.file('word/_rels/document.xml.rels');
    if (rf) for (const r of Array.from(dom(await rf.async('string')).getElementsByTagName('Relationship'))) {
        if (!/\/image$/.test(r.getAttribute('Type') || '') || r.getAttribute('TargetMode') === 'External') continue;
        const tg = (r.getAttribute('Target') || '').replace(/^\//, ''), parts = [];
        (tg.indexOf('word/') === 0 ? tg : 'word/' + tg).split('/').forEach(s => { if (s === '..') parts.pop(); else if (s && s !== '.') parts.push(s); });
        const pth = parts.join('/'), mt = MT[(pth.split('.').pop() || '').toLowerCase()], ff = z.file(pth);
        if (mt && ff) imgs[r.getAttribute('Id')] = 'data:' + mt + ';base64,' + await ff.async('base64');
    }
    const drawing = dr => {
        const bl = dr.getElementsByTagNameNS(AN, 'blip')[0]; if (!bl) return '';
        const src = imgs[bl.getAttributeNS(RN, 'embed') || bl.getAttributeNS(RN, 'link')]; if (!src) return '<span style="opacity:.6">[صورة غير مدعومة]</span>';
        return '<img src="' + src + '" style="max-width:100%;height:auto;display:block;margin:6px auto">';
    };
    const para = p => { let h = '';
        Array.from(p.getElementsByTagNameNS(W, 'r')).forEach(r => {
            let e = '';
            Array.from(r.childNodes).forEach(c => { if (c.nodeType !== 1) return; const n = c.localName;
                if (n === 't') e += aiHtmlEsc(c.textContent); else if (n === 'br' || n === 'cr') e += '<br>'; else if (n === 'tab') e += '&emsp;'; else if (n === 'drawing') e += drawing(c); });
            if (!e) return;
            if (r.getElementsByTagNameNS(W, 'b').length) e = '<b>' + e + '</b>'; if (r.getElementsByTagNameNS(W, 'i').length) e = '<i>' + e + '</i>'; h += e; });
        const ps = p.getElementsByTagNameNS(W, 'pStyle')[0], st = ps ? (ps.getAttributeNS(W, 'val') || ps.getAttribute('w:val') || '') : ''; const hd = /Heading ?(\d)|Title/i.exec(st);
        const rtl = p.getElementsByTagNameNS(W, 'bidi').length ? ' dir="rtl"' : ''; const jc = p.getElementsByTagNameNS(W, 'jc')[0], jv = jc ? (jc.getAttributeNS(W, 'val') || jc.getAttribute('w:val')) : '', al = jv === 'center' ? ' style="text-align:center"' : '';
        return hd ? '<h' + (hd[1] || 1) + rtl + al + '>' + h + '</h' + (hd[1] || 1) + '>' : '<p' + rtl + al + '>' + (h || '&nbsp;') + '</p>'; };
    let out = ''; Array.from(x.getElementsByTagNameNS(W, 'body')[0].children).forEach(c => { if (c.localName === 'p') out += para(c); else if (c.localName === 'tbl') out += '<table>' + Array.from(c.getElementsByTagNameNS(W, 'tr')).map(tr => '<tr>' + Array.from(tr.getElementsByTagNameNS(W, 'tc')).map(tc => '<td>' + Array.from(tc.getElementsByTagNameNS(W, 'p')).map(para).join('') + '</td>').join('') + '</tr>').join('') + '</table>'; });
    return out || '<p>(مستند فاضي)</p>';
}
function aiColIdx(ref) { let n = 0; for (const ch of /^[A-Z]+/.exec(ref)[0]) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; }
async function aiXlsxToTabs(z) {
    const dom = s => new DOMParser().parseFromString(s, 'application/xml');
    const ss = z.file('xl/sharedStrings.xml') ? Array.from(dom(await z.file('xl/sharedStrings.xml').async('string')).getElementsByTagName('si')).map(si => Array.from(si.getElementsByTagName('t')).map(t => t.textContent).join('')) : [];
    const names = Array.from(dom(await z.file('xl/workbook.xml').async('string')).getElementsByTagName('sheet')).map(s => s.getAttribute('name'));
    const tabs = [];
    for (let i = 0; i < names.length; i++) {
        const f = z.file('xl/worksheets/sheet' + (i + 1) + '.xml'); if (!f) continue; const rows = [];
        Array.from(dom(await f.async('string')).getElementsByTagName('row')).slice(0, 500).forEach(r => { const arr = []; Array.from(r.getElementsByTagName('c')).forEach(c => { const ci = aiColIdx(c.getAttribute('r')); if (ci > 60) return; const v = c.getElementsByTagName('v')[0], t = c.getAttribute('t'); arr[ci] = t === 's' && v ? (ss[+v.textContent] || '') : t === 'inlineStr' ? Array.from(c.getElementsByTagName('t')).map(x => x.textContent).join('') : (v ? v.textContent : ''); }); rows.push(arr); });
        const w = Math.max(0, ...rows.map(r => r.length));
        tabs.push({ label: names[i], html: '<table>' + rows.map(r => '<tr>' + Array.from({ length: w }, (_, k) => '<td>' + aiHtmlEsc(r[k] == null ? '' : r[k]) + '</td>').join('') + '</tr>').join('') + '</table>' });
    }
    return tabs;
}
async function openAIFileViewer(name, mime, src) {
    name = name || 'ملف'; const b64 = String(src || '').startsWith('data:') ? (String(src).split(',')[1] || '') : String(src || '');
    if (!b64) { showToast('تعذر فتح الملف'); return; }
    const bytes = aiB64ToBytes(b64), ext = aiExt(name); mime = mime || aiMimeFor(name, 'application/octet-stream');
    document.getElementById('aiFileViewer')?.remove();
    const urls = [], mk = (u8, m) => { const u = URL.createObjectURL(new Blob([u8], { type: m })); urls.push(u); return u; };
    const root = document.createElement('div'); root.id = 'aiFileViewer';
    root.style.cssText = 'position:fixed;inset:0;z-index:100000;background:#0d1117;color:#e6edf3;display:flex;flex-direction:column;font-family:inherit;';
    root.innerHTML = '<style>#aiFileViewer table{border-collapse:collapse;font-size:.85rem;margin:8px 0}#aiFileViewer td{border:1px solid #30363d;padding:4px 8px;vertical-align:top}#aiFileViewer .fvdoc{background:#fff;color:#111;max-width:860px;margin:12px auto;padding:24px;border-radius:8px;line-height:1.8}#aiFileViewer .fvdoc td{border-color:#bbb}#aiFileViewer pre{margin:0;padding:14px;direction:ltr;text-align:left;white-space:pre-wrap;word-break:break-word;font:13px/1.6 monospace;tab-size:4}#aiFileViewer button,#aiFileViewer a.fvb{background:#21262d;color:#e6edf3;border:1px solid #30363d;border-radius:8px;padding:6px 12px;font:inherit;cursor:pointer;text-decoration:none}#aiFileViewer button.on{background:#238636}</style>'
        + '<div style="display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid #30363d"><button id="fvX">✕</button><div style="flex:1;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;direction:ltr;text-align:center"></div><a class="fvb" id="fvDl">⬇️ تنزيل</a></div><div id="fvTabs" style="display:none;gap:6px;padding:8px 12px;overflow-x:auto;border-bottom:1px solid #30363d"></div><div id="fvBody" style="flex:1;overflow:auto;-webkit-overflow-scrolling:touch"></div>';
    root.children[1].children[1].textContent = name; document.body.appendChild(root);
    const close = () => { urls.forEach(u => URL.revokeObjectURL(u)); if (root._pdf) { try { root._pdf.destroy(); } catch (e) {} } root.remove(); };
    root.querySelector('#fvX').onclick = close; const dl = root.querySelector('#fvDl'); dl.href = mk(bytes, mime); dl.download = name;
    const body = root.querySelector('#fvBody'), tabsEl = root.querySelector('#fvTabs'), msg = t => { body.innerHTML = '<div style="padding:24px;text-align:center;opacity:.85"></div>'; body.firstChild.textContent = t; };
    const showTabs = tabs => { tabsEl.style.display = tabs.length > 1 ? 'flex' : 'none'; tabsEl.innerHTML = ''; const sel = (t, b) => { Array.from(tabsEl.children).forEach(x => x.classList.remove('on')); b.classList.add('on'); body.innerHTML = ''; t.render(body); }; tabs.forEach((t, i) => { const b = document.createElement('button'); b.textContent = t.label; b.onclick = () => sel(t, b); tabsEl.appendChild(b); if (i === 0) sel(t, b); }); };
    const codeTab = (label, text) => ({ label, render: el => { const p = document.createElement('pre'); p.textContent = text; el.appendChild(p); } });
    const htmlTab = (label, html, doc) => ({ label, render: el => { const d = document.createElement('div'); if (doc) d.className = 'fvdoc'; d.style.padding = doc ? '' : '12px'; d.innerHTML = html; el.appendChild(d); } });
    try {
        msg('جاري فتح الملف...');
        const text = () => new TextDecoder('utf-8').decode(bytes);
        if (ext === 'pdf' || mime.indexOf('pdf') !== -1) {
            const pdfjs = await aiPdfJs(); const doc = await pdfjs.getDocument({ data: bytes.slice() }).promise; root._pdf = doc; body.innerHTML = ''; body.style.background = '#525659';
            const wrap = document.createElement('div'); wrap.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:10px;padding:10px'; body.appendChild(wrap);
            const width = Math.min(body.clientWidth - 20, 900), dpr = Math.min(window.devicePixelRatio || 1, 2.5);
            const first = await doc.getPage(1), v1 = first.getViewport({ scale: 1 }), ratio = v1.height / v1.width;
            const io = new IntersectionObserver(es => es.forEach(async en => { if (!en.isIntersecting) return; io.unobserve(en.target); const c = en.target; try { const pg = await doc.getPage(+c.dataset.p), vp0 = pg.getViewport({ scale: 1 }), sc = width / vp0.width, vp = pg.getViewport({ scale: sc * dpr }); c.width = vp.width; c.height = vp.height; c.style.height = (vp.height / dpr) + 'px'; await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; } catch (e) {} }), { root: body, rootMargin: '600px' });
            for (let i = 1; i <= doc.numPages; i++) { const c = document.createElement('canvas'); c.dataset.p = i; c.style.cssText = 'background:#fff;width:' + width + 'px;height:' + Math.round(width * ratio) + 'px;max-width:100%'; wrap.appendChild(c); io.observe(c); }
            showTabs([]); return;
        }
        if (mime.indexOf('image/') === 0 && ext !== 'svg') { body.innerHTML = ''; const im = document.createElement('img'); im.src = mk(bytes, mime); im.style.cssText = 'max-width:100%;display:block;margin:12px auto'; body.appendChild(im); showTabs([]); return; }
        if (mime.indexOf('audio/') === 0 || mime.indexOf('video/') === 0) { body.innerHTML = ''; const m = document.createElement(mime.indexOf('audio') === 0 ? 'audio' : 'video'); m.controls = true; m.src = mk(bytes, mime); m.style.cssText = 'width:100%;max-height:100%;margin-top:12px'; body.appendChild(m); showTabs([]); return; }
        if (ext === 'html' || ext === 'htm' || ext === 'svg') { const t = text(); showTabs([{ label: '👁️ معاينة', render: el => { const f = document.createElement('iframe'); f.setAttribute('sandbox', 'allow-scripts allow-forms allow-modals allow-popups'); f.style.cssText = 'width:100%;height:100%;border:0;background:#fff'; f.srcdoc = t; el.style.height = '100%'; el.appendChild(f); } }, codeTab('</> الكود', t)]); return; }
        if (['docx', 'pptx', 'xlsx', 'zip'].includes(ext)) {
            const z = await (await aiLib('JSZip')).loadAsync(bytes);
            if (ext === 'docx') { showTabs([htmlTab('📄 المستند', await aiDocxToHtml(z), true)]); return; }
            if (ext === 'xlsx') { const tb = await aiXlsxToTabs(z); showTabs(tb.map(t => htmlTab(t.label, t.html)).concat(tb.length ? [] : [codeTab('محتوى', '(ورق فاضي)')])); return; }
            if (ext === 'pptx') { const sl = Object.keys(z.files).filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a, b) => parseInt(a.replace(/\D/g, '')) - parseInt(b.replace(/\D/g, ''))); let h = ''; for (let i = 0; i < sl.length; i++) h += '<div class="fvdoc" style="min-height:140px"><div style="opacity:.5;font-size:.8rem">شريحة ' + (i + 1) + '</div>' + (await z.file(sl[i]).async('string')).split('</a:p>').map(p => p.replace(/<[^>]+>/g, '')).filter(Boolean).map(t => '<p style="margin:4px 0">' + aiHtmlEsc(t) + '</p>').join('') + '</div>'; showTabs([htmlTab('🖼️ الشرائح (نص)', h || '<p>(مفيش شرائح)</p>')]); return; }
            showTabs([htmlTab('📦 المحتويات', '<table>' + Object.keys(z.files).map(n => '<tr><td>' + (z.files[n].dir ? '📁' : '📄') + '</td><td dir="ltr">' + aiHtmlEsc(n) + '</td></tr>').join('') + '</table>')]); return;
        }
        if (['xls', 'ods'].includes(ext)) { const X = await aiLib('XLSX'), wb = X.read(bytes, { type: 'array' }); showTabs(wb.SheetNames.map(n => htmlTab(n, X.utils.sheet_to_html(wb.Sheets[n])))); return; }
        if (aiLooksText(bytes)) { showTabs([codeTab('</> المحتوى', text())]); return; }
        msg('الملف ده نوعه مش قابل للعرض جوه التطبيق (' + mime + ') — تقدر تنزّله من زرار التنزيل فوق.');
    } catch (e) { msg('تعذر عرض الملف: ' + (e && e.message || e)); }
}

const AI_TOOLS_DECLARATION = [{
    functionDeclarations: Object.keys(APP_ACTIONS).map(name => ({
        name,
        description: APP_ACTIONS[name].description,
        parameters: APP_ACTIONS[name].parameters
    }))
}];

function findTaskByTitle(title) {
    const needle = (title || '').trim().toLowerCase();
    if (!needle) return null;
    return tasks.find(t => t.title.toLowerCase().includes(needle))
        || tasks.find(t => needle.includes(t.title.toLowerCase()));
}

// بيرسم فقاعة صورة (بوت) جوه الشات
// حماية عامة: التمرير لا يُعتبر ضغطة على كروت المساعد. النقر فقط بعد حركة شبه معدومة يفتح العنصر.
(function installAIScrollTapGuard(){
    if(window.__aiScrollTapGuardInstalled)return; window.__aiScrollTapGuardInstalled=true;
    document.addEventListener('pointerdown',e=>{const el=e.target.closest?.('.ai-image-search-card,.ai-msg-image,.ai-youtube-card'); if(!el)return; el.__aiDownX=e.clientX; el.__aiDownY=e.clientY;},true);
    document.addEventListener('click',e=>{const el=e.target.closest?.('.ai-image-search-card,.ai-msg-image,.ai-youtube-card'); if(!el)return; if(el.__aiDownX==null)return; const moved=Math.hypot(e.clientX-el.__aiDownX,e.clientY-el.__aiDownY); if(moved>12){e.preventDefault();e.stopImmediatePropagation();}},true);
})();

function appendAIImageBubble(dataUrl) {
    const messagesEl = document.getElementById('aiChatMessages');
    if (!messagesEl) return;
    const emptyState = document.getElementById('aiChatEmptyState');
    if (emptyState) emptyState.style.display = 'none';
    const div = document.createElement('div');
    div.className = 'ai-msg-image';
    const img = document.createElement('img');
    img.onload = () => {
        try {
            const nw = img.naturalWidth, nh = img.naturalHeight; if (!nw || !nh) return;
            const maxW = Math.min(440, (messagesEl.clientWidth || window.innerWidth) - 48), maxH = Math.min(window.innerHeight * 0.65, 560);
            div.style.width = Math.max(120, Math.round(Math.min(nw, maxW, maxH * nw / nh))) + 'px';
            messagesEl.scrollTop = messagesEl.scrollHeight;
        } catch (e) {}
    };
    img.src = dataUrl;
    img.onclick = () => openImageMarkupViewer(dataUrl);
    div.appendChild(img);
    appendToAIMessages(div);
    messagesEl.scrollTop = messagesEl.scrollHeight;
}

// بيرسم فقاعة صورة (مستخدم) جوه الشات — لما يرفق صورة يحللها المساعد
// معرض مستقل لنتائج البحث عن الصور. يعرض عدة نتائج في نفس الرد، وكل نتيجة تحتفظ بعنوانها ومصدرها.
function appendAIImageSearchGallery(items, persistHistory = true) {
    const messagesEl = document.getElementById('aiChatMessages');
    if (!messagesEl || !Array.isArray(items) || !items.length) return;
    const emptyState = document.getElementById('aiChatEmptyState');
    if (emptyState) emptyState.style.display = 'none';

    // الشكل المقصود: أول نتيجة تكون صورة رئيسية كبيرة، وباقي النتائج صورًا مصغرة بجانبها.
    // لو توفر 5 نتائج يظهر 1 كبيرة + 4 مصغرات، ولو توفر أقل يعرض المتاح بدون كروت نصية.
    const gallery = document.createElement('div');
    gallery.className = 'ai-image-search-gallery';
    gallery.setAttribute('dir', 'rtl');

    const usable = items.filter(item => item?.dataUrl).slice(0, 5);
    usable.forEach((item, index) => {
        const card = document.createElement('div');
        card.className = 'ai-image-search-card';
        if (index === 0) card.classList.add('ai-image-search-main');

        const img = document.createElement('img');
        img.src = item.dataUrl;
        img.alt = item.title || 'نتيجة بحث عن صورة';
        img.loading = index === 0 ? 'eager' : 'lazy';
        img.decoding = 'async';
        img.onclick = () => openImageMarkupViewer(item.dataUrl, { gallery: usable.map(x => x.dataUrl), index });
        card.appendChild(img);
        gallery.appendChild(card);
    });

    if (!gallery.children.length) return;
    // لو النتيجة الوحيدة هي المتاحة، خليها صورة كبيرة كاملة بدل شكل معرض ناقص.
    if (usable.length === 1) gallery.classList.add('ai-image-search-single');

    appendToAIMessages(gallery);
    // نتائج البحث جزء من المحادثة نفسها، وليس عنصر واجهة مؤقتًا.
    // نحفظ الصور الخمس في دور واحد حتى يمكن إعادة بناء نفس المعرض عند فتح المحادثة لاحقًا.
    const searchParts = usable.map(item => {
        const match = /^data:([^;]+);base64,(.+)$/.exec(item.dataUrl || '');
        return match ? { inlineData: { mimeType: match[1], data: match[2] } } : null;
    }).filter(Boolean);
    if (persistHistory && searchParts.length) {
        aiChatHistory.push({ role: 'model', parts: [{ text: '[🖼️ نتائج بحث صور]' }, ...searchParts] });
        persistAIChatState();
    }
    messagesEl.scrollTop = messagesEl.scrollHeight;
}

function appendAIUserImageBubble(dataUrl) {
    const messagesEl = document.getElementById('aiChatMessages');
    if (!messagesEl) return;
    const emptyState = document.getElementById('aiChatEmptyState');
    if (emptyState) emptyState.style.display = 'none';
    const div = document.createElement('div');
    div.className = 'ai-msg-user-image';
    const img = document.createElement('img');
    img.src = dataUrl;
    img.onclick = () => openImageMarkupViewer(dataUrl);
    div.appendChild(img);
    appendToAIMessages(div);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return div;
}

