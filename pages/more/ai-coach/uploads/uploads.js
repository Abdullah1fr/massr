/* pages/more/ai-coach/uploads/uploads.js — رفع المرفقات مسبقًا لـ Gemini Files API (صور / PDF / أي ملف بنفس المسار) 1) الرفع بيبدأ فور الاختيار بنسبة حقي */
// ============================================================
// رفع المرفقات مسبقًا لـ Gemini Files API (صور / PDF / أي ملف بنفس المسار)
// 1) الرفع بيبدأ فور الاختيار بنسبة حقيقية  2) بننتظر حالة الملف ACTIVE
// 3) الإرسال بيتقفل لحد ما كل المرفقات تجهز  4) وقت الإرسال بنبعت URI بدل الداتا
// ============================================================
const AI_FILES_UPLOAD_URL = 'https://generativelanguage.googleapis.com/upload/v1beta/files';
const AI_FILES_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/';
const AI_FILE_TTL_MS = 46 * 60 * 60 * 1000; // جوجل بتمسح الملفات بعد ~48 ساعة
let aiUploadSeq = 0;
let aiToastAt = 0;
let aiForceInlineFiles = false;

function aiHashKey(str) { let h = 5381; for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
function aiKeyTag(ctx) { return ctx.isDefault ? 'd' + ctx.index : 'u' + aiHashKey(ctx.key || ''); }
function aiKeyForTag(tag) {
    if (!tag) return '';
    if (tag[0] === 'd') { const i = parseInt(tag.slice(1), 10); return isNaN(i) ? '' : decodeDefaultAIKey(i); }
    const uk = localStorage.getItem('app_gemini_api_key') || '';
    return uk && ('u' + aiHashKey(uk)) === tag ? uk : '';
}
function aiFileRefValid(ref) { return !!(ref && ref.uri && ref.keyTag && (Date.now() - (ref.at || 0)) < AI_FILE_TTL_MS); }
function aiBlobFromBase64(b64, mime) {
    const bin = atob(b64 || '');
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime || 'application/octet-stream' });
}
function aiSleep(ms) { return new Promise(r => setTimeout(r, ms)); }
function aiToastThrottled(msg) { const n = Date.now(); if (n - aiToastAt > 4000) { aiToastAt = n; showToast(msg); } }

// المرفق "مشغول" = لسه بيتقرا محليًا أو بيترفع أو بيتجهّز عند جوجل أو مستني النت
function aiAttBusy(att) {
    if (att.loading) return true;
    try { if (aiLiveCallActive) return false; } catch (e) {} // المكالمة مش محتاجة النسخة المرفوعة
    return att.upState === 'uploading' || att.upState === 'processing' || att.upState === 'offline';
}
function aiAttachmentsBusy() { return Array.isArray(pendingAIImages) && pendingAIImages.some(aiAttBusy); }

function aiCancelUpload(att) {
    att.upToken = ++aiUploadSeq;
    if (att.upCtl) { try { att.upCtl.abort(); } catch (e) {} att.upCtl = null; }
    if (att.xhr) { try { att.xhr.abort(); } catch (e) {} att.xhr = null; }
    if (att.retryTimer) { clearTimeout(att.retryTimer); att.retryTimer = null; }
}

function aiDeleteRemoteFile(ref) {
    try {
        const key = aiKeyForTag(ref && ref.keyTag);
        if (!key || !ref.name) return;
        fetch(AI_FILES_BASE_URL + ref.name, { method: 'DELETE', headers: { 'x-goog-api-key': key } }).catch(() => {});
    } catch (e) {}
}

function aiSetTileProgress(att, pc) {
    att.upProgress = pc;
    const el = document.getElementById('aiAttPct-' + att.id);
    if (el) el.textContent = pc + '%';
    const rg = document.getElementById('aiAttRing-' + att.id);
    if (rg) rg.style.strokeDashoffset = String(100.53 * (1 - pc / 100));
}

function aiMarkOffline(att) {
    att.upState = 'offline';
    att.offlineTries = (att.offlineTries || 0) + 1;
    if (!aiLiveCallActive) aiToastThrottled('لا يوجد اتصال بالإنترنت — سيتم إعادة المحاولة عند عودة الاتصال 📡');
    if (att.retryTimer) clearTimeout(att.retryTimer);
    att.retryTimer = setTimeout(() => aiRunUpload(att), Math.min(30000, 4000 * Math.pow(2, Math.min(att.offlineTries, 3))));
    renderPendingAIImages();
}

// فشل الرفع المسبق لسبب غير النت (مفتاح مالوش صلاحية Files API مثلًا): المرفق يتبعت مع الرسالة بالداتا بدل ما الإرسال يتقفل للأبد
function aiFallbackInline(att) {
    att.upState = 'inline';
    att.fileRef = null;
    if (!att.generic) aiToastThrottled('تعذر الرفع المسبق، المرفق هيتبعت مع الرسالة ⚠️');
    renderPendingAIImages();
}

// ============================================================
// رفع متقطّع قابل للاستكمال (Resumable): الملف بيتقسّم لأجزاء 8MB،
// ولو النت قطع بنحتفظ برابط الجلسة، وبعد رجوع النت بنسأل جوجل "استلمت كام؟"
// ونكمل من نفس النقطة بدل ما نبدأ من صفر. النسبة على الشاشة عمرها ما بترجع لورا.
// ============================================================
const AI_UPLOAD_CHUNK = 8 * 1024 * 1024; // لازم يكون مضاعفات 8MiB (شرط جوجل) ما عدا الجزء الأخير

function aiUploadBump(att, pc) { if (pc > (att.upProgress || 0)) aiSetTileProgress(att, pc); }

function aiResetUploadSession(att) { att.upUrl = null; att.upOffset = 0; att.upKeyTag = null; att.upSize = 0; }

// بيبعت جزء واحد. بيرجّع { status, text } أو يرفض بـ { network: true } لو النت وقع
function aiSendChunk(att, upUrl, offset, alive) {
    return new Promise((resolve, reject) => {
        const size = att.file.size;
        const end = Math.min(size, offset + AI_UPLOAD_CHUNK);
        const isLast = end >= size;
        const xhr = new XMLHttpRequest();
        att.xhr = xhr;
        xhr.open('POST', upUrl);
        xhr.timeout = 120000;
        xhr.setRequestHeader('X-Goog-Upload-Offset', String(offset));
        xhr.setRequestHeader('X-Goog-Upload-Command', isLast ? 'upload, finalize' : 'upload');
        xhr.upload.onprogress = (e) => {
            if (!e.lengthComputable || !alive()) return;
            aiUploadBump(att, Math.min(99, Math.floor(((offset + e.loaded) / size) * 100)));
        };
        xhr.onload = () => resolve({ status: xhr.status, text: xhr.responseText, isLast, end });
        xhr.onerror = () => reject({ network: true });
        xhr.ontimeout = () => reject({ network: true });
        xhr.onabort = () => reject({ aborted: true });
        xhr.send(att.file.slice(offset, end));
    });
}

// بيسأل جوجل: الجلسة دي استلمت كام بايت فعلًا؟
async function aiQueryUpload(att, upUrl) {
    const r = await fetch(upUrl, {
        method: 'POST',
        headers: { 'X-Goog-Upload-Command': 'query' },
        signal: att.upCtl.signal
    });
    if (!r.ok) throw { http: r.status, sessionLost: true };
    const status = (r.headers.get('x-goog-upload-status') || '').toLowerCase();
    const recv = parseInt(r.headers.get('x-goog-upload-size-received'), 10);
    return { status, received: isNaN(recv) ? null : recv, res: r };
}

async function aiRunUpload(att) {
    if (!att || att.removed) return;
    aiCancelUpload(att);
    const token = att.upToken;
    const alive = () => !att.removed && att.upToken === token && pendingAIImages.indexOf(att) !== -1;
    const ctx = peekActiveAIKeyContext();
    if (!ctx.key || !att.file) { att.upState = 'inline'; renderPendingAIImages(); return; }
    const tag = aiKeyTag(ctx);
    // جلسة قديمة ينفع نكمّلها بس لو نفس المفتاح ونفس الملف
    const canResume = !!(att.upUrl && att.upKeyTag === tag && att.upSize === att.file.size);
    if (!canResume) aiResetUploadSession(att);
    att.upState = 'uploading';
    if (!canResume) att.upProgress = 0;
    att.fileRef = null;
    att.upCtl = new AbortController();
    renderPendingAIImages();
    if (navigator.onLine === false) { aiMarkOffline(att); return; }
    try {
        let upUrl = canResume ? att.upUrl : null;
        let offset = canResume ? (att.upOffset || 0) : 0;
        let info = null;

        // لو فيه جلسة سابقة: اسأل جوجل وصلنا لفين بالظبط
        if (upUrl) {
            try {
                const q = await aiQueryUpload(att, upUrl);
                if (!alive()) return;
                if (q.status === 'final') {
                    try { info = (await q.res.json() || {}).file || null; } catch (err) { info = null; }
                    if (!info) { upUrl = null; offset = 0; }
                } else if (q.received === null) {
                    upUrl = null; offset = 0;
                } else {
                    offset = q.received;
                }
            } catch (qe) {
                if (qe && qe.http) { upUrl = null; offset = 0; } // الجلسة انتهت عند جوجل: نبدأ جلسة جديدة
                else throw qe;                                   // مشكلة نت: نفس مسار الـ offline
            }
            if (!upUrl) { aiResetUploadSession(att); att.upProgress = 0; }
        }

        // 1) فتح جلسة رفع (لو مفيش جلسة صالحة)
        if (!upUrl && !info) {
            const startRes = await fetch(AI_FILES_UPLOAD_URL, {
                method: 'POST',
                headers: {
                    'x-goog-api-key': ctx.key,
                    'X-Goog-Upload-Protocol': 'resumable',
                    'X-Goog-Upload-Command': 'start',
                    'X-Goog-Upload-Header-Content-Length': String(att.file.size),
                    'X-Goog-Upload-Header-Content-Type': att.mimeType || att.file.type || 'application/octet-stream',
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ file: { display_name: String(att.fileName || 'file').slice(0, 100) } }),
                signal: att.upCtl.signal
            });
            if (!alive()) return;
            if (!startRes.ok) throw { http: startRes.status };
            upUrl = startRes.headers.get('x-goog-upload-url');
            if (!upUrl) throw { fallback: true };
            att.upUrl = upUrl; att.upKeyTag = tag; att.upSize = att.file.size; att.upOffset = 0;
            offset = 0;
        }

        // 2) رفع الأجزاء واحد ورا التاني، وكل جزء يتأكد قبل ما نتقدم
        while (!info) {
            const res = await aiSendChunk(att, upUrl, offset, alive);
            if (!alive()) return;
            if (res.status < 200 || res.status >= 300) throw { http: res.status };
            if (res.isLast) {
                try { info = (JSON.parse(res.text) || {}).file || {}; } catch (err) { throw { fallback: true }; }
            } else {
                offset = res.end;
                att.upOffset = offset;
                aiUploadBump(att, Math.min(99, Math.floor((offset / att.file.size) * 100)));
            }
        }
        att.xhr = null;
        aiResetUploadSession(att);

        // 3) ننتظر حالة الملف ACTIVE (جاهز فعلًا للاستدلال)
        let f = info;
        att.upState = 'processing';
        att.upProgress = 100;
        renderPendingAIImages();
        const t0 = Date.now();
        while (f.state && f.state !== 'ACTIVE') {
            if (f.state === 'FAILED' || Date.now() - t0 > 120000) throw { fallback: true };
            await aiSleep(1000);
            if (!alive()) return;
            const r = await fetch(AI_FILES_BASE_URL + f.name, { headers: { 'x-goog-api-key': ctx.key }, signal: att.upCtl.signal });
            if (!r.ok) throw { http: r.status };
            f = await r.json();
        }
        if (!alive()) return;
        if (!f.uri) throw { fallback: true };
        att.fileRef = { uri: f.uri, name: f.name, keyTag: tag, at: Date.now() };
        att.upState = 'ready';
        att.upRetries = 0;
        att.offlineTries = 0;
        renderPendingAIImages();
    } catch (e) {
        if (!alive() || (e && (e.aborted || e.name === 'AbortError'))) return;
        if (e && e.http) {
            if ((e.http === 429 || e.http >= 500) && (att.upRetries = (att.upRetries || 0) + 1) <= 3) {
                att.upState = 'uploading';
                // نحتفظ بالجلسة: المحاولة الجاية بتكمل من آخر نقطة مش من الصفر
                att.retryTimer = setTimeout(() => aiRunUpload(att), 2000 * att.upRetries);
                renderPendingAIImages();
                return;
            }
            aiResetUploadSession(att);
            aiFallbackInline(att);
            return;
        }
        if (e && e.fallback) { aiResetUploadSession(att); aiFallbackInline(att); return; }
        aiMarkOffline(att); // أي خطأ شبكة: المرفق يفضل مقفول، والجلسة محفوظة عشان نكمّل منها
    }
}

// أول ما النت يرجع: كمّل رفع أي مرفق كان واقف
window.addEventListener('online', () => {
    (pendingAIImages || []).forEach(a => { if (a.upState === 'offline') aiRunUpload(a); });
});

// بيحوّل الـ input لشكل Interactions API حسب المفتاح اللي هيتبعت بيه الطلب:
// المرفق المرفوع بنفس المفتاح (وصالح) يتبعت URI، غير كده يتبعت بالداتا
function aiResolveFileRefs(input, ctx) {
    let usedUris = false;
    const tag = aiKeyTag(ctx);
    const out = (input || []).map(turn => {
        if (!turn || !Array.isArray(turn.content)) return turn;
        return Object.assign({}, turn, {
            content: turn.content.map(item => {
                if (!item || !item._ref) return item;
                const ref = item._ref;
                const base = { type: item.type, mime_type: item.mime_type };
                if (!aiForceInlineFiles && ref.keyTag === tag && aiFileRefValid(ref)) { usedUris = true; return Object.assign(base, { uri: ref.uri }); }
                return Object.assign(base, { data: item.data });
            })
        });
    });
    return { input: out, usedUris };
}

// لو الرسالة فيها مرفقات مرفوعة بمفتاح افتراضي معيّن، نبعت الطلب بنفس المفتاح (الملف مربوط بالمفتاح اللي رفعه)
function aiPreferredKeyCtx(input) {
    if (aiForceInlineFiles || localStorage.getItem('app_gemini_api_key')) return null;
    for (let i = (input || []).length - 1; i >= 0; i--) {
        const c = input[i] && input[i].content;
        if (!Array.isArray(c)) continue;
        const it = c.find(x => x && x._ref && aiFileRefValid(x._ref));
        if (!it) continue;
        const tag = it._ref.keyTag;
        if (tag && tag[0] === 'd') {
            const idx = parseInt(tag.slice(1), 10);
            if (!isNaN(idx) && !isDefaultKeyExhaustedToday(idx)) return { key: decodeDefaultAIKey(idx), storageKey: aiUsageKeyName(idx), isDefault: true, index: idx };
        }
        return null;
    }
    return null;
}


function renderPendingAIImages() {
    const tray = document.getElementById('aiPendingImageRow');
    if (!tray) return;
    if (!Array.isArray(pendingAIImages) || !pendingAIImages.length) {
        pendingAIImage = null;
        tray.style.display = 'none';
        tray.innerHTML = '';
        updateAIChatInputRowState();
        return;
    }
    pendingAIImage = pendingAIImages[0];
    tray.style.display = 'flex';
    tray.innerHTML = '';
    pendingAIImages.forEach((att) => {
        const tile = document.createElement('div');
        tile.className = 'ai-attach-tile';
        if (att.kind === 'image' && att.previewUrl) {
            const img = document.createElement('img');
            img.src = att.previewUrl;
            tile.appendChild(img);
            if (!aiAttBusy(att)) {
                tile.onclick = () => {
                    const imgs = pendingAIImages.filter(a => a.kind === 'image' && a.previewUrl && !aiAttBusy(a));
                    openImageMarkupViewer(att.previewUrl, {
                        gallery: imgs.map(a => a.previewUrl),
                        index: Math.max(0, imgs.findIndex(a => a.id === att.id)),
                        onApply: (u, i) => applyMarkupToPendingImage(u, (imgs[i] || att).id)
                    });
                };
            }
        } else {
            tile.classList.add('ai-attach-card');
            tile.appendChild(aiBuildFileCard(att.fileName || 'ملف', att.mimeType, att.file ? att.file.size : (att.data ? Math.floor(att.data.length * 0.75) : 0)));
            if (att.kind === 'pdf' && att.data && !aiAttBusy(att)) {
                tile.onclick = () => openAIFileViewer(att.fileName || 'ملف', att.mimeType, `data:${att.mimeType};base64,${att.data}`);
            }
        }
        if (aiAttBusy(att)) {
            const ld = document.createElement('div');
            ld.className = 'ai-attach-loading';
            if (att.upState === 'offline') {
                ld.innerHTML = '<div style="font-size:22px">📡</div><div class="ai-attach-offline">مفيش نت<br>هتتعاد لوحدها</div>';
                tile.onclick = (ev) => { ev.stopPropagation(); aiRunUpload(att); };
            } else if (att.upState === 'processing') {
                ld.innerHTML = '<div class="ai-attach-prog indet"><svg viewBox="0 0 36 36"><circle class="trk" cx="18" cy="18" r="16"></circle><circle class="bar" cx="18" cy="18" r="16" style="stroke-dashoffset:' + (100.53 * 0.7) + '"></circle></svg><span>⏳</span></div>';
            } else {
                const pc = att.upProgress || 0;
                ld.innerHTML = '<div class="ai-attach-prog"><svg viewBox="0 0 36 36"><circle class="trk" cx="18" cy="18" r="16"></circle><circle class="bar" id="aiAttRing-' + att.id + '" cx="18" cy="18" r="16" style="stroke-dashoffset:' + (100.53 * (1 - pc / 100)) + '"></circle></svg><span id="aiAttPct-' + att.id + '">' + pc + '%</span></div>';
            }
            tile.appendChild(ld);
        }
        if (att.kind === 'image') {
            const num = document.createElement('div');
            num.className = 'ai-attach-num';
            num.textContent = String(pendingAIImages.indexOf(att) + 1);
            tile.appendChild(num);
        }
        const rm = document.createElement('button');
        rm.type = 'button';
        rm.className = 'ai-attach-remove';
        rm.textContent = '✕';
        rm.title = 'حذف';
        rm.onclick = (ev) => { ev.stopPropagation(); removePendingAIAttachment(att.id); };
        tile.appendChild(rm);
        tray.appendChild(tile);
    });
    updateAIChatInputRowState();
}

function removePendingAIAttachment(id) {
    const i = pendingAIImages.findIndex(a => a.id === id);
    if (i === -1) return;
    const att = pendingAIImages[i];
    if (att) { att.removed = true; aiCancelUpload(att); if (att.fileRef) aiDeleteRemoteFile(att.fileRef); }
    if (att && att.reader) { try { att.reader.abort(); } catch (e) {} }
    if (att && att.objectUrl) { try { URL.revokeObjectURL(att.objectUrl); } catch (e) {} }
    pendingAIImages.splice(i, 1);
    renderPendingAIImages();
}

// المربع بيظهر فورًا بنفس ترتيب اختيار الملفات، وبعدين الداتا بتتحمّل جواه (بدون أي ضغط للصورة)
function addPendingAIFile(file) {
    if (!file) return;
    const isImage = (file.type || '').startsWith('image/');
    const isPdf = file.type === 'application/pdf';
    const isGeneric = !isImage && !isPdf;
    if (pendingAIImages.length >= AI_MAX_ATTACHMENTS) { showToast(`الحد الأقصى ${AI_MAX_ATTACHMENTS} مرفق في الرسالة الواحدة ⚠️`); return; }
    const att = {
        id: ++aiAttachIdSeq,
        mimeType: file.type || aiMimeFor(file.name, 'application/octet-stream'),
        generic: isGeneric,
        data: '',
        previewUrl: '',
        kind: isImage ? 'image' : 'pdf',
        fileName: file.name || (isImage ? 'صورة' : 'ملف.pdf'),
        loading: true,
        progress: 0,
        file: file
    };
    if (isImage) { try { att.objectUrl = URL.createObjectURL(file); att.previewUrl = att.objectUrl; } catch (e) {} }
    pendingAIImages.push(att);
    aiRunUpload(att); // الرفع الفعلي لـ Gemini بيبدأ فورًا، بالتوازي مع قراءة النسخة المحلية
    renderPendingAIImages();
    const reader = new FileReader();
    att.reader = reader;
    reader.onload = (e) => {
        const dataUrl = e.target.result;
        att.data = String(dataUrl).split(',')[1] || '';
        if (isImage) att.previewUrl = dataUrl;
        if (att.objectUrl) { try { URL.revokeObjectURL(att.objectUrl); } catch (err) {} att.objectUrl = null; }
        att.reader = null;
        const fin = () => { att.loading = false; renderPendingAIImages(); };
        if (isGeneric) aiExtractBytes(aiB64ToBytes(att.data), att.fileName, att.mimeType).then(t => { att.extract = t; }).catch(() => {}).finally(fin); else fin();
    };
    reader.onerror = () => {
        showToast(isPdf ? 'تعذر تحميل ملف الـ PDF' : 'تعذر تحميل الصورة');
        removePendingAIAttachment(att.id);
    };
    reader.readAsDataURL(file);
}

function handleAIImageSelected(event) {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length) return;
    const room = Math.max(0, AI_MAX_ATTACHMENTS - pendingAIImages.length);
    if (files.length > room) showToast(`الحد الأقصى ${AI_MAX_ATTACHMENTS} مرفق. الموجود حاليًا ${pendingAIImages.length} ⚠️`);
    files.slice(0, room).forEach(addPendingAIFile);
}

function clearPendingAIImage(index) {
    if (typeof index === 'number') pendingAIImages.splice(index, 1);
    else {
        pendingAIImages.forEach(a => { if (a.reader) { try { a.reader.abort(); } catch (e) {} } if (a.objectUrl) { try { URL.revokeObjectURL(a.objectUrl); } catch (e) {} } });
        pendingAIImages = [];
    }
    renderPendingAIImages();
}

// -------- فتح الكاميرا لالتقاط صورة وبعتها للمساعد (بنفس معاملة رفع صورة من الملفات) --------
function openAICameraCapture() {
    const openCamera = () => {
        const input = document.getElementById('aiCameraFileInput');
        if (input) input.click();
    };

    // جوه تطبيق الأندرويد لازم إذن الكاميرا الحقيقي من النظام قبل ما نجرب، وإلا الكاميرا مش هتفتح
    if (window.AndroidNative && typeof AndroidNative.hasCameraPermission === 'function') {
        if (!AndroidNative.hasCameraPermission()) {
            window.onAndroidCameraPermissionResult = function (granted) {
                if (granted) { openCamera(); }
                else { showToast('محتاجين إذن الكاميرا عشان تقدر تصور 📷⚠️'); }
            };
            AndroidNative.requestCameraPermission();
            return;
        }
    }
    openCamera();
}

