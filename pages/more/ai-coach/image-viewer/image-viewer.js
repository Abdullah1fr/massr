/* pages/more/ai-coach/image-viewer/image-viewer.js — فقاعة ملف PDF مرفق في المحادثة (مفيش معاينة صورة، بس اسم الملف) عارض الصورة بالحجم الكامل + التعليم عليها بالق */
// -------- فقاعة ملف PDF مرفق في المحادثة (مفيش معاينة صورة، بس اسم الملف) --------
// ============================================
// عارض الصورة بالحجم الكامل + التعليم عليها بالقلم
// ============================================
const imageMarkupState = { gallery: [], index: 0, strokesByIndex: {}, penOn: false, ctx: null, canvas: null, img: null, drawing: false, color: '#ff3b30', size: 5, strokes: [], currentStroke: null, boundEvents: false, onApply: null };

function openImageMarkupViewer(dataUrl, options) {
    if (!dataUrl) return;
    const modal = document.getElementById('imageMarkupModal');
    const img = document.getElementById('imageMarkupBaseImg');
    const useBtn = document.getElementById('markupUseBtn');
    if (!modal || !img) return;
    imageMarkupState.strokes = [];
    imageMarkupState.strokesByIndex = {};
    imageMarkupState.currentStroke = null;
    imageMarkupState.onApply = (options && options.onApply) || null;
    const g = options && Array.isArray(options.gallery) && options.gallery.length ? options.gallery : [dataUrl];
    imageMarkupState.gallery = g;
    imageMarkupState.index = Math.min(Math.max(0, (options && options.index) || 0), g.length - 1);
    setMarkupPen(false); setMarkupPin(false);
    if (useBtn) { useBtn.style.display = 'inline-block'; useBtn.textContent = imageMarkupState.onApply ? '✅ استخدم الصورة دي' : '📤 ابعتها للمدرب'; }
    img.onload = () => setupImageMarkupCanvas();
    img.src = g[imageMarkupState.index];
    updateMarkupNavUI();
    modal.style.display = 'flex';
    modal.style.alignItems = 'stretch';
    modal.style.justifyContent = 'stretch';
    bindMarkupNavEvents();
}

function updateMarkupNavUI() {
    const n = imageMarkupState.gallery.length, i = imageMarkupState.index;
    const prev = document.getElementById('markupPrevBtn'), next = document.getElementById('markupNextBtn'), cnt = document.getElementById('markupCounter');
    if (prev) { prev.style.display = n > 1 ? 'flex' : 'none'; prev.disabled = i <= 0; }
    if (next) { next.style.display = n > 1 ? 'flex' : 'none'; next.disabled = i >= n - 1; }
    if (cnt) { cnt.style.display = n > 1 ? 'inline-block' : 'none'; cnt.textContent = (i + 1) + ' / ' + n; }
}

// تقليب بين الصور (التعليم على كل صورة بيتحفظ لحد ما تقفل العارض)
function markupGoTo(delta) {
    const n = imageMarkupState.gallery.length;
    const ni = imageMarkupState.index + delta;
    if (ni < 0 || ni >= n) return;
    imageMarkupState.strokesByIndex[imageMarkupState.index] = imageMarkupState.strokes;
    imageMarkupState.index = ni;
    imageMarkupState.strokes = imageMarkupState.strokesByIndex[ni] || [];
    imageMarkupState.currentStroke = null;
    imageMarkupState.drawing = false;
    const img = document.getElementById('imageMarkupBaseImg');
    img.onload = () => setupImageMarkupCanvas();
    img.src = imageMarkupState.gallery[ni];
    updateMarkupNavUI();
}

// القلم مقفول افتراضيًا: الصورة تتقلّب وتتكبّر براحتك، واضغط ✏️ عشان ترسم
function setMarkupPen(on) {
    imageMarkupState.penOn = !!on;
    const stage = document.getElementById('imageMarkupStage');
    const btn = document.getElementById('markupPenBtn');
    const tools = document.getElementById('markupPenTools');
    if (on && imageMarkupState.pinOn) { imageMarkupState.pinOn = false; const pb = document.getElementById('markupPinBtn'); if (pb) { pb.classList.remove('active'); pb.textContent = '📍 ملاحظة'; } }
    if (stage) stage.classList.toggle('pen-on', imageMarkupState.penOn || imageMarkupState.pinOn);
    if (btn) { btn.classList.toggle('active', imageMarkupState.penOn); btn.textContent = imageMarkupState.penOn ? '✏️ القلم شغال' : '✏️ قلم'; }
    if (tools) tools.style.display = imageMarkupState.penOn ? 'flex' : 'none';
}
function toggleMarkupPen() { setMarkupPen(!imageMarkupState.penOn); }

// علامات مرقمة: دوس على مكان في الصورة واكتب التعديل المطلوب عنده
function setMarkupPin(on) {
    imageMarkupState.pinOn = !!on;
    if (on && imageMarkupState.penOn) setMarkupPen(false);
    const stage = document.getElementById('imageMarkupStage');
    const btn = document.getElementById('markupPinBtn');
    if (stage) stage.classList.toggle('pen-on', imageMarkupState.penOn || imageMarkupState.pinOn);
    if (btn) { btn.classList.toggle('active', imageMarkupState.pinOn); btn.textContent = imageMarkupState.pinOn ? '📍 دوس على المكان' : '📍 ملاحظة'; }
}
function toggleMarkupPin() { setMarkupPin(!imageMarkupState.pinOn); }
function addMarkupPin(pos) {
    const n = imageMarkupState.strokes.filter(s => s.pin).length + 1;
    const text = (window.prompt('اكتب التعديل المطلوب عند العلامة رقم ' + n + ':') || '').trim();
    if (!text) return;
    imageMarkupState.strokes.push({ pin: true, n, text, x: pos.x, y: pos.y });
    redrawImageMarkup();
}
function drawMarkupPin(ctx, x, y, n, r) {
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = '#ff3b30'; ctx.fill();
    ctx.lineWidth = Math.max(2, r / 6); ctx.strokeStyle = '#fff'; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = 'bold ' + Math.round(r * 1.2) + 'px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(n), x, y + r * 0.05);
    ctx.restore();
}
// وصف العلامات بالنص (رقم + التعديل + مكانها) عشان المدرب يعرف كل تعديل فين بالظبط
function getMarkupNotesText() {
    const c = imageMarkupState.canvas; if (!c) return '';
    return imageMarkupState.strokes.filter(s => s.pin).map(p => {
        const fx = p.x / c.width, fy = p.y / c.height;
        const h = fx < 0.33 ? 'الشمال' : fx > 0.66 ? 'اليمين' : 'النص';
        const v = fy < 0.33 ? 'فوق' : fy > 0.66 ? 'تحت' : 'النص';
        return p.n + ') ' + p.text + ' — مكانها: ' + h + ' / ' + v + ' (' + Math.round(fx * 100) + '% من الشمال، ' + Math.round(fy * 100) + '% من فوق)';
    }).join(' | ');
}

let markupNavBound = false;
function bindMarkupNavEvents() {
    if (markupNavBound) return;
    markupNavBound = true;
    const stage = document.getElementById('imageMarkupStage');
    let sx = 0, sy = 0, multi = false;
    stage.addEventListener('touchstart', (e) => { multi = e.touches.length > 1; sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    stage.addEventListener('touchend', (e) => {
        if (imageMarkupState.penOn || imageMarkupState.pinOn || multi || !e.changedTouches.length) return;
        if (stage.scrollWidth > stage.clientWidth + 4) return; // الصورة متكبّرة: السحب للتحريك مش للتقليب
        const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) markupGoTo(dx < 0 ? 1 : -1);
    }, { passive: true });
    document.addEventListener('keydown', (e) => {
        const modal = document.getElementById('imageMarkupModal');
        if (!modal || modal.style.display !== 'flex') return;
        if (e.key === 'ArrowLeft') markupGoTo(1);
        else if (e.key === 'ArrowRight') markupGoTo(-1);
        else if (e.key === 'Escape') closeImageMarkupViewer();
    });
}

function closeImageMarkupViewer() {
    const modal = document.getElementById('imageMarkupModal');
    if (modal) modal.style.display = 'none';
}

function setupImageMarkupCanvas() {
    const img = document.getElementById('imageMarkupBaseImg');
    const canvas = document.getElementById('imageMarkupCanvas');
    if (!img || !canvas) return;
    const stageEl = document.getElementById('imageMarkupStage');
    if (stageEl && img.naturalWidth) {
        const availW = Math.max(50, stageEl.clientWidth - 20), availH = Math.max(50, stageEl.clientHeight - 20);
        const fit = Math.min(availW / img.naturalWidth, availH / img.naturalHeight);
        img.style.width = Math.round(img.naturalWidth * fit) + 'px';
        img.style.height = Math.round(img.naturalHeight * fit) + 'px';
    }
    const rect = img.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(rect.width));
    canvas.height = Math.max(1, Math.round(rect.height));
    canvas.style.width = rect.width + 'px';
    canvas.style.height = rect.height + 'px';
    imageMarkupState.canvas = canvas;
    imageMarkupState.img = img;
    imageMarkupState.ctx = canvas.getContext('2d');
    imageMarkupState.ctx.lineCap = 'round';
    imageMarkupState.ctx.lineJoin = 'round';
    redrawImageMarkup();
    bindImageMarkupEvents(canvas);
}

function bindImageMarkupEvents(canvas) {
    if (imageMarkupState.boundEvents) return;
    imageMarkupState.boundEvents = true;
    const getPos = (e) => {
        const rect = canvas.getBoundingClientRect();
        const point = e.touches && e.touches.length ? e.touches[0] : e;
        return { x: point.clientX - rect.left, y: point.clientY - rect.top };
    };
    const start = (e) => {
        e.preventDefault();
        if (imageMarkupState.pinOn) { const pp = getPos(e); setTimeout(() => addMarkupPin(pp), 30); return; }
        imageMarkupState.drawing = true;
        const pos = getPos(e);
        imageMarkupState.currentStroke = { color: imageMarkupState.color, size: imageMarkupState.size, points: [pos] };
    };
    const move = (e) => {
        if (!imageMarkupState.drawing) return;
        e.preventDefault();
        imageMarkupState.currentStroke.points.push(getPos(e));
        redrawImageMarkup();
    };
    const end = () => {
        if (!imageMarkupState.drawing) return;
        imageMarkupState.drawing = false;
        if (imageMarkupState.currentStroke && imageMarkupState.currentStroke.points.length > 1) {
            imageMarkupState.strokes.push(imageMarkupState.currentStroke);
        }
        imageMarkupState.currentStroke = null;
    };
    canvas.addEventListener('mousedown', start);
    canvas.addEventListener('mousemove', move);
    window.addEventListener('mouseup', end);
    canvas.addEventListener('touchstart', start, { passive: false });
    canvas.addEventListener('touchmove', move, { passive: false });
    canvas.addEventListener('touchend', end);
    window.addEventListener('resize', () => {
        const modal = document.getElementById('imageMarkupModal');
        if (modal && modal.style.display === 'flex') setupImageMarkupCanvas();
    });
}

function redrawImageMarkup() {
    const ctx = imageMarkupState.ctx;
    if (!ctx) return;
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    const all = imageMarkupState.currentStroke ? imageMarkupState.strokes.concat([imageMarkupState.currentStroke]) : imageMarkupState.strokes;
    all.forEach(stroke => {
        if (!stroke.points || stroke.points.length < 2) return;
        ctx.strokeStyle = stroke.color;
        ctx.lineWidth = stroke.size;
        ctx.beginPath();
        ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
        for (let i = 1; i < stroke.points.length; i++) ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
        ctx.stroke();
    });
    all.forEach(p => { if (p.pin) drawMarkupPin(ctx, p.x, p.y, p.n, 14); });
}

function setMarkupColor(color) { imageMarkupState.color = color; }
function setMarkupSize(size) { imageMarkupState.size = parseInt(size, 10) || 5; }
function undoMarkupStroke() { imageMarkupState.strokes.pop(); redrawImageMarkup(); }
function clearMarkup() { imageMarkupState.strokes = []; redrawImageMarkup(); }

function getFlattenedMarkupDataUrl(mimeType) {
    const img = imageMarkupState.img;
    const canvas = imageMarkupState.canvas;
    if (!img || !canvas) return null;
    const outCanvas = document.createElement('canvas');
    outCanvas.width = img.naturalWidth || canvas.width;
    outCanvas.height = img.naturalHeight || canvas.height;
    const outCtx = outCanvas.getContext('2d');
    outCtx.drawImage(img, 0, 0, outCanvas.width, outCanvas.height);
    const scaleX = outCanvas.width / canvas.width;
    const scaleY = outCanvas.height / canvas.height;
    const avgScale = (scaleX + scaleY) / 2;
    outCtx.lineCap = 'round';
    outCtx.lineJoin = 'round';
    imageMarkupState.strokes.forEach(stroke => {
        if (!stroke.points || stroke.points.length < 2) return;
        outCtx.strokeStyle = stroke.color;
        outCtx.lineWidth = stroke.size * avgScale;
        outCtx.beginPath();
        outCtx.moveTo(stroke.points[0].x * scaleX, stroke.points[0].y * scaleY);
        for (let i = 1; i < stroke.points.length; i++) outCtx.lineTo(stroke.points[i].x * scaleX, stroke.points[i].y * scaleY);
        outCtx.stroke();
    });
    imageMarkupState.strokes.forEach(p => { if (p.pin) drawMarkupPin(outCtx, p.x * scaleX, p.y * scaleY, p.n, Math.max(14, 14 * avgScale)); });
    return outCanvas.toDataURL(mimeType || 'image/png');
}

function downloadMarkedImage() {
    const outUrl = getFlattenedMarkupDataUrl('image/png');
    if (!outUrl) return;
    const a = document.createElement('a');
    a.href = outUrl;
    a.download = 'صورة_معلمة_' + Date.now() + '.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast('تم حفظ الصورة مع التعليمات ✅');
}

// بيستخدم الصورة بعد التعليم عليها بدل ما ينزّلها — بيستدعي onApply اللي اتبعت
// وقت فتح العارض (مثلاً عشان يحدّث الصورة المرفقة قبل إرسالها للمساعد)
function applyImageMarkup() {
    const outUrl = getFlattenedMarkupDataUrl('image/png'); // بدون ضغط: PNG بدقة الصورة الأصلية
    if (!outUrl) return;
    const notes = getMarkupNotesText();
    const hasDraw = imageMarkupState.strokes.some(s => !s.pin);
    if (imageMarkupState.onApply) imageMarkupState.onApply(outUrl, imageMarkupState.index);
    else aiAttachMarkedImage(outUrl);
    aiPutMarkupNotesInChat(notes, hasDraw);
    closeImageMarkupViewer();
}
// صورة من الشات (مولّدة أو كارت) اتعلّم عليها: تتحط كمرفق جاهز للإرسال للمدرب
function aiAttachMarkedImage(dataUrl) {
    try {
        fetch(dataUrl).then(r => r.blob()).then(b => {
            addPendingAIFile(new File([b], 'صورة_معلمة.png', { type: b.type || 'image/png' }));
            showToast('الصورة المعلَّم عليها اتحطت مرفق ✅ اكتب أي تفاصيل زيادة وابعت');
        });
    } catch (e) {}
}
function aiPutMarkupNotesInChat(notes, hasDraw) {
    const inp = document.getElementById('aiChatInput');
    if (!inp || (!notes && !hasDraw)) return;
    let t = notes
        ? 'عدّل الصورة المرفقة حسب العلامات الحمرا المرقمة عليها (كل رقم هو مكان التعديل): ' + notes + ' | (العلامات والأرقام مجرد إشارة للمكان، متظهرهاش في الصورة الجديدة.)'
        : 'عدّل الصورة المرفقة في الأماكن اللي معلّم عليها بالقلم الأحمر (والتعليم نفسه متظهرهوش في الصورة الجديدة):';
    inp.value = inp.value ? inp.value + ' ' + t : t;
    try { if (typeof updateAIChatInputRowState === 'function') updateAIChatInputRowState(); } catch (e) {}
    try { inp.dispatchEvent(new Event('input', { bubbles: true })); inp.focus(); } catch (e) {}
}

// بيحدّث الصورة المرفقة (اللي لسه ما اتبعتش للمساعد) بالنسخة المعلَّم عليها
function applyMarkupToPendingImage(newDataUrl, id) {
    const att = pendingAIImages.find(x => x.id === id) || pendingAIImages[0];
    if (!att) return;
    att.data = String(newDataUrl).split(',')[1] || '';
    att.mimeType = (String(newDataUrl).match(/^data:([^;]+);/) || [])[1] || 'image/png';
    att.previewUrl = newDataUrl;
    // الصورة اتغيّرت: نلغي رفعها القديم ونرفع النسخة المعلَّم عليها
    if (att.fileRef) { aiDeleteRemoteFile(att.fileRef); att.fileRef = null; }
    att.file = aiBlobFromBase64(att.data, att.mimeType);
    att.upRetries = 0; att.offlineTries = 0;
    aiRunUpload(att);
    renderPendingAIImages();
    showToast('اتسجلت التعليمات على الصورة ✅');
}

// ============================================
// إضافة الصورة المكبّرة (بما فيها أي تعليم رسمه المستخدم عليها) لملاحظة
// ============================================
function openAddImageToNoteChooser() {
    const listEl = document.getElementById('addImageToNoteList');
    if (listEl) {
        listEl.innerHTML = '';
        if (!notePages.length) {
            listEl.innerHTML = '<div style="font-size:0.8rem; color:var(--text-secondary);">مفيش ملاحظات موجودة، اعمل ملاحظة جديدة تحت 👇</div>';
        } else {
            notePages.forEach(page => {
                const row = document.createElement('div');
                row.style.cssText = 'display:flex; justify-content:space-between; align-items:center; background:var(--input-bg); padding:8px 10px; border-radius:8px; border:1px solid var(--card-border); cursor:pointer;';
                row.innerHTML = `<span style="font-size:0.8rem; font-weight:600;">${escapeHtml(page.title || 'بدون عنوان')}</span><span style="font-size:0.75rem; color:var(--accent);">إضافة ▶</span>`;
                row.onclick = () => confirmAddImageToExistingNote(page.id);
                listEl.appendChild(row);
            });
        }
    }
    const input = document.getElementById('addImageToNoteNewTitle');
    if (input) input.value = '';
    const modal = document.getElementById('addImageToNoteModal');
    if (modal) modal.style.display = 'flex';
}

function closeAddImageToNoteModal() {
    const modal = document.getElementById('addImageToNoteModal');
    if (modal) modal.style.display = 'none';
}

function confirmAddImageToExistingNote(pageId) {
    const page = notePages.find(p => p.id === pageId);
    if (!page) return;
    const outUrl = getFlattenedMarkupDataUrl('image/png');
    if (!outUrl) { showToast('تعذر تجهيز الصورة'); return; }
    const title = saveImageAsNote(outUrl, '', page.title);
    closeAddImageToNoteModal();
    showToast(`تم إضافة الصورة لملاحظة "${title}" ✅`);
}

function confirmAddImageToNewNote() {
    const input = document.getElementById('addImageToNoteNewTitle');
    const title = (input && input.value.trim()) || 'صورة محفوظة';
    const outUrl = getFlattenedMarkupDataUrl('image/png');
    if (!outUrl) { showToast('تعذر تجهيز الصورة'); return; }
    const savedTitle = saveImageAsNote(outUrl, '', title);
    closeAddImageToNoteModal();
    showToast(`تم إضافة الصورة لملاحظة "${savedTitle}" ✅`);
}

// بينادي خدمة Pollinations.ai (مجانية بالكامل، من غير API key) لتوليد الصور
// ويرجع data URL جاهز (data:image/...;base64,...) أو يرمي خطأ لو فشل الطلب
// نسبة الأبعاد -> مقاس (Pollinations): 1:1 افتراضي. بتقبل "16:9" أو "1280x720"
function aiImageSizeFor(aspect) {
    const a = String(aspect || '').toLowerCase().replace(/\s/g, '');
    const map = { '1:1': [1024, 1024], '16:9': [1280, 720], '9:16': [720, 1280], '4:3': [1152, 864], '3:4': [864, 1152], '3:2': [1216, 832], '2:3': [832, 1216], '5:4': [1120, 896], '4:5': [896, 1120], '21:9': [1344, 576], '2:1': [1280, 640], '1:2': [640, 1280] };
    if (map[a]) return map[a];
    const m = a.match(/^(\d{3,4})[x×](\d{3,4})$/);
    if (m) { const w = Math.min(1536, Math.max(256, +m[1])), h = Math.min(1536, Math.max(256, +m[2])); return [w, h]; }
    return [1024, 1024];
}
async function callPollinationsImageGeneration(prompt, aspect) {
    const cleanPrompt = (prompt || '').trim();
    if (!cleanPrompt) throw new Error('لازم تبعت وصف للصورة عشان تتولد');
    const encodedPrompt = encodeURIComponent(cleanPrompt);
    // seed عشوائي عشان كل مرة تطلع صورة مختلفة حتى لو نفس الوصف
    const seed = Math.floor(Math.random() * 1000000);
    const url = `https://image.pollinations.ai/prompt/${encodedPrompt}?width=${aiImageSizeFor(aspect)[0]}&height=${aiImageSizeFor(aspect)[1]}&seed=${seed}&nologo=true`;

    // موديل flux + تحسين الوصف تلقائيًا (جودة أعلى)، ولو الخدمة رفضتهم نرجع للطلب العادي
    let res = null;
    try { res = await fetch(url + '&model=flux&enhance=true'); } catch (e) { res = null; }
    if (!res || !res.ok) res = await fetch(url);
    if (!res.ok) {
        throw new Error(`Pollinations Image API error (${res.status}): تعذر توليد الصورة، جرب تاني بعد شوية`);
    }
    const blob = await res.blob();
    if (!blob || blob.size === 0) throw new Error('الخدمة رجعت صورة فاضية، جرب توصيف مختلف');

    return await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('تعذرت قراءة بيانات الصورة'));
        reader.readAsDataURL(blob);
    });
}

// بيحتفظ بآخر صورة اتولدت في المحادثة الحالية (عشان لو المستخدم طلب حفظها بعدين في رسالة منفصلة)
let lastGeneratedImage = null; // { dataUrl, mimeType, base64, prompt }

// لو فيه ملاحظة موجودة بالفعل بنفس العنوان (زي واحدة اتعملت لسه بـ create_note في نفس
// الطلب)، بنضيف الصورة جواها في الآخر بدل ما نعمل ملاحظة جديدة فاضية غير مرتبطة بأي كلام —
// ده اللي بيخلي "اعمل ملاحظة عن كذا وضيفلها كذا صورة" يحط كل حاجة في ملاحظة واحدة متكاملة.
// لو مفيش ملاحظة بنفس العنوان، بيعمل واحدة جديدة زي الأول بالظبط.
function saveImageAsNote(dataUrl, prompt, noteTitle, align, sizePercent) {
    const title = (noteTitle && noteTitle.trim()) || ('صورة مولّدة');
    // الصورة بتتحط بحجم منسّق ومحاذاة (افتراضيًا متوسّطة بـ60%) جوه فقرتها بدل ما تاخد
    // عرض السطر كله بشكل خام، ومن غير أي وصف/تعليق نصي تحتها (زي البرومبت بالإنجليزي) —
    // برضو نفس الـ img قابلة للتحديد والتحكم بعد كده يدويًا (تكبير/تصغير ومحاذاة وحذف)
    // زي أي صورة تانية في المحرر. align وsizePercent اختياريين وبيتحكموا في المحاذاة
    // والحجم الأولي وقت الإدراج (من الذكاء الاصطناعي أو المستخدم).
    let percent = parseInt(sizePercent, 10);
    if (!percent || isNaN(percent)) percent = 60;
    percent = Math.max(10, Math.min(100, percent));
    const alignValue = ['left', 'center', 'right'].includes(align) ? align : 'center';
    const pStyle = alignValue === 'left' ? 'text-align:left;' : (alignValue === 'right' ? 'text-align:right;' : 'text-align:center;');
    const safeAlt = escapeHtmlAI((prompt || '').slice(0, 120));
    const imageBlockHtml = `<p style="${pStyle}"><img src="${dataUrl}" alt="${safeAlt}" style="width:${percent}%; display:inline-block;"></p>`;

    if (noteTitle && noteTitle.trim()) {
        const needle = noteTitle.trim().toLowerCase();
        const existing = notePages.find(p => (p.title || '').toLowerCase() === needle) ||
            notePages.find(p => (p.title || '').toLowerCase().includes(needle));
        if (existing) {
            const existingContent = existing.content || '';
            // لو الملاحظة فيها العلامة {{IMAGE}} (المفروض المساعد يحطها بنفسه جوه create_note
            // في المكان اللي عايز الصورة تظهر فيه)، نحط الصورة بالظبط في مكانها — تبقى جوه
            // نص الملاحظة زي ما لو المستخدم نفسه دوس "إدراج صورة" في النقطة دي، مش ملزوقة
            // في آخر الملاحظة في بلوك منفصل. لو مفيش علامة، نرجع لسلوك الإضافة في الآخر.
            if (existingContent.indexOf('{{IMAGE}}') !== -1) {
                existing.content = existingContent.replace('{{IMAGE}}', imageBlockHtml);
            } else {
                existing.content = existingContent + imageBlockHtml;
            }
            saveNotesToLocal();
            if (currentNoteId === existing.id) {
                const contentEl = document.getElementById('currentNoteContent');
                if (contentEl) contentEl.innerHTML = existing.content;
            }
            return existing.title;
        }
    }

    const newId = Date.now();
    const uniqueTitle = getUniqueNoteTitle(title);
    notePages.push({ id: newId, title: uniqueTitle, content: imageBlockHtml });
    saveNotesToLocal();
    return uniqueTitle;
}

// بينفذ استدعاء الدالة اللي طلبه الموديل، بالدور على handler بتاعها جوه APP_ACTIONS،
// ويرجع نتيجة نصية بسيطة تتبعت له تاني كـ functionResponse
// بعد أي أداة للمساعد: تابات الملاحظات تتحدّث فورًا، وللأدوات اللي بتغيّر ملاحظة: الملاحظة المفتوحة كمان (لو مش بتكتب فيها)
function aiNotesRefresh(editor) {
    try { renderNotesTabs(); } catch (e) { }
    if (!editor) return;
    try {
        const p = notePages.find(x => x.id === currentNoteId);
        const ed = document.getElementById('currentNoteContent'), ti = document.getElementById('currentNoteTitle');
        if (p && ed && document.activeElement !== ed && ed.innerHTML !== p.content) ed.innerHTML = p.content;
        if (p && ti && document.activeElement !== ti && ti.value !== p.title) ti.value = p.title;
    } catch (e) { }
}
async function executeAIFunctionCall(name, args, apiKey) {
    const failMap = (window.aiToolFailCount = window.aiToolFailCount || {});
    let key = name;
    try { key = name + '|' + JSON.stringify(args || {}).slice(0, 2000); } catch (e) {}
    const noteFail = () => { failMap[key] = (failMap[key] || 0) + 1; };
    try {
        const action = APP_ACTIONS[name];
        if (!action || typeof action.handler !== 'function') {
            return { status: 'error', message: 'دالة غير معروفة: ' + name + ' — استخدم request_tools لو الأداة مش في قائمتك، أو اختار أداة تانية.' };
        }
        if ((failMap[key] || 0) >= 2) {
            return { status: 'error', message: 'الأداة ' + name + ' فشلت مرتين بنفس المدخلات. غيّر المدخلات أو جرّب أداة/طريقة تانية، وقول للمستخدم لو مفيش بديل.' };
        }
        let timer;
        const result = await Promise.race([
            Promise.resolve(action.handler(args || {})),
            new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('انتهت المهلة (' + Math.round((window.AI_TOOL_TIMEOUT_MS || 240000) / 1000) + ' ثانية)')), window.AI_TOOL_TIMEOUT_MS || 240000); })
        ]).finally(() => clearTimeout(timer));
        if (result && result.status === 'error') noteFail();
        else { try { if (window.aiAgent && window.aiAgent.used) window.aiAgent.used(name); } catch (e) {} try { aiNotesRefresh(/note/i.test(name)); } catch (e) {} try { if (window.__aiMemTool) window.__aiMemTool(name); } catch (e) {} }
        return result || { status: 'error', message: 'الدالة ' + name + ' مرجعتش نتيجة' };
    } catch (e) {
        noteFail();
        return { status: 'error', message: 'حصل خطأ أثناء تنفيذ ' + name + ': ' + String((e && e.message) || e).slice(0, 300) };
    }
}

// بينفذ مجموعة استدعاءات جت من الموديل في نفس الرد: المستقل مع بعض (بالتوازي)، والباقي ورا بعض بنفس الترتيب
async function aiExecuteToolBatch(calls) {
    const abortCheck = () => { if (aiCurrentAbort && aiCurrentAbort.signal.aborted) throw new DOMException('Aborted', 'AbortError'); };
    const exec = fc => executeAIFunctionCall(fc.name, fc.args || {});
    const status = grp => updateAITypingStatus(aiFnStatusLabel(grp[0].name, grp[0].args) + (grp.length > 1 ? ' (+' + (grp.length - 1) + ' بالتوازي)' : '') + '...');
    if (window.aiAgent && window.aiAgent.ok) return window.aiAgent.runBatch(calls, exec, status, abortCheck);
    const out = [];
    for (const fc of calls) { abortCheck(); status([fc]); out.push(await exec(fc)); }
    return out;
}


// -------- رفع صورة أو ملف PDF يحلله المساعد --------
// بيفتح/يقفل قائمة "ارفع صور / ارفع ملفات" اللي بتظهر لما تدوس على دبوس المرفقات 📎
function toggleAIAttachMenu() {
    const overlay = document.getElementById('aiAttachSheetOverlay');
    if (!overlay) return;
    const isOpen = overlay.classList.contains('open');
    if (isOpen) closeAIAttachMenu(); else overlay.classList.add('open');
}
function closeAIAttachMenu() {
    const overlay = document.getElementById('aiAttachSheetOverlay');
    if (overlay) overlay.classList.remove('open');
}

const AI_MAX_ATTACHMENTS = 30;
let aiAttachIdSeq = 0;

