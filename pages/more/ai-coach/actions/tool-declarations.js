/* pages/more/ai-coach/actions/tool-declarations.js — بيولّد تصريحات الأدوات لـ Gemini تلقائيًا من مفاتيح APP_ACTIONS — أي فعل جديد يتضاف جوه APP_ACTIONS فوق بيظهر  */
// بيولّد تصريحات الأدوات لـ Gemini تلقائيًا من مفاتيح APP_ACTIONS — أي فعل جديد يتضاف
// جوه APP_ACTIONS فوق بيظهر عند الموديل أوتوماتيك من غير أي تعديل هنا
// ============================================================
// أدوات الملفات المحلية: أي ملف يتبعت بيتقري، والمساعد يقدر يعدّله وينشئ ملفات جديدة (PDF / Word / Excel / PowerPoint / ZIP / صور / نصوص وكود).
// المكتبات بتتحمّل من cdnjs عند أول استخدام بس. الملفات الناتجة بتتحفظ في المحادثة وتظهر كبطاقة تنزيل.
// ============================================================
var AI_LIB_URLS = { JSZip: ['https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js', 'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js'], XLSX: ['https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js', 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'], PDFLib: ['https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js', 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js'], PptxGenJS: ['https://cdnjs.cloudflare.com/ajax/libs/pptxgenjs/3.12.0/pptxgen.bundle.js', 'https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js'] };
var aiLibPromises = {};
function aiLib(name) {
    if (name === 'JSZip' && !window.JSZip) { const e = document.getElementById('embJSZip'); if (e) { const sc = document.createElement('script'); sc.textContent = e.textContent; document.head.appendChild(sc); } }
    if (window[name]) return Promise.resolve(window[name]);
    if (aiLibPromises[name]) return aiLibPromises[name];
    aiLibPromises[name] = (async () => {
        for (const u of AI_LIB_URLS[name]) {
            try { await new Promise((ok, no) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); if (window[name]) return window[name]; } catch (e) {}
        }
        delete aiLibPromises[name];
        throw new Error('تعذر تحميل مكتبة ' + name + ' — محتاج اتصال بالإنترنت أول مرة');
    })();
    return aiLibPromises[name];
}
var AI_MIME_BY_EXT = { txt: 'text/plain', md: 'text/markdown', html: 'text/html', css: 'text/css', js: 'text/javascript', json: 'application/json', csv: 'text/csv', xml: 'application/xml', svg: 'image/svg+xml', pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', zip: 'application/zip', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' };
function aiExt(n) { const m = /\.([A-Za-z0-9]+)$/.exec(n || ''); return m ? m[1].toLowerCase() : ''; }
function aiMimeFor(name, fallback) { return AI_MIME_BY_EXT[aiExt(name)] || fallback || 'text/plain'; }
function aiIsNativeMime(mt) { mt = mt || ''; return mt.indexOf('image/') === 0 && mt !== 'image/svg+xml' || mt.indexOf('pdf') !== -1 || mt.indexOf('audio/') === 0; }
function aiBytesToB64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return btoa(s); }
function aiB64ToBytes(b64) { const bin = atob(b64 || ''); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
function aiXmlEsc(s) { return String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])); }

// قراءة محتوى أي ملف كنص (نصوص/كود/DOCX/XLSX/PPTX/ZIP) عشان المساعد يفهمه
async function aiExtractBytes(u8, name, mime, cap) {
    cap = cap || 60000; const ext = aiExt(name); let out = '';
    try {
        if (['docx', 'pptx', 'zip'].includes(ext)) {
            const z = await (await aiLib('JSZip')).loadAsync(u8);
            if (ext === 'zip') out = 'محتويات الـ ZIP:\n' + Object.keys(z.files).map(n => '- ' + n + (z.files[n].dir ? '/' : '')).join('\n');
            else if (ext === 'docx') out = (await z.file('word/document.xml').async('string')).replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, '');
            else { const sl = Object.keys(z.files).filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a, b) => parseInt(a.replace(/\D/g, '')) - parseInt(b.replace(/\D/g, ''))); for (let i = 0; i < sl.length; i++) out += '--- شريحة ' + (i + 1) + ' ---\n' + (await z.file(sl[i]).async('string')).replace(/<\/a:p>/g, '\n').replace(/<[^>]+>/g, '') + '\n'; }
        } else if (['xlsx', 'xls', 'ods'].includes(ext)) {
            const X = await aiLib('XLSX'); const wb = X.read(u8, { type: 'array' });
            out = wb.SheetNames.map(n => '--- ورقة: ' + n + ' ---\n' + X.utils.sheet_to_csv(wb.Sheets[n])).join('\n');
        } else if ((mime || '').indexOf('text/') === 0 || /json|xml|javascript|svg/.test(mime || '') || ['txt', 'md', 'html', 'css', 'js', 'json', 'csv', 'xml', 'py', 'java', 'c', 'cpp', 'cs', 'php', 'ts', 'sql', 'yml', 'yaml', 'ini', 'log', 'rtf', 'svg', 'sh', 'kt', 'go', 'rb'].includes(ext)) out = new TextDecoder('utf-8').decode(u8);
        else out = '(ملف ثنائي ' + (mime || ext || '') + ' — حجمه ' + u8.length + ' بايت — محتواه مش قابل للقراءة كنص، بس ينفع تعمل عليه عمليات زي الضغط أو التحويل)';
    } catch (e) { out = '(تعذر قراءة محتوى الملف: ' + (e.message || e) + ')'; }
    return out.length > cap ? out.slice(0, cap) + '\n…[اتقص — الملف أطول من كده]' : out;
}

// سجل الملفات: كل المرفقات والملفات الناتجة في المحادثة (f1, f2, ...)
async function aiFileList() {
    if (aiHistoryNeedsHydration()) { try { await hydrateAIChatHistory(); } catch (e) {} }
    const list = []; let n = 0;
    aiChatHistory.forEach(t => (t.parts || []).forEach(p => {
        if (!p || !p.inlineData || !p.inlineData.data) return; n++;
        const mt = p.inlineData.mimeType || '';
        list.push({ id: 'f' + n, name: p.fileName || ('ملف_' + n + '.' + (mt.split('/')[1] || 'bin').split('+')[0]), mime: mt, part: p, size: Math.floor(p.inlineData.data.length * 0.75) });
    }));
    return list;
}
async function aiFindFile(ref) {
    const list = await aiFileList(); const r = String(ref || '').trim();
    const f = list.find(x => x.id === r) || list.slice().reverse().find(x => x.name === r) || list.slice().reverse().find(x => x.name.toLowerCase().indexOf(r.toLowerCase()) !== -1);
    if (!f) throw new Error('مش لاقي الملف "' + r + '". الملفات المتاحة: ' + (list.map(x => x.id + '=' + x.name).join('، ') || 'مفيش'));
    return f;
}
async function aiFileBytes(ref) { const f = await aiFindFile(ref); return { f, bytes: aiB64ToBytes(f.part.inlineData.data) }; }

