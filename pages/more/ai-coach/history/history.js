/* pages/more/ai-coach/history/history.js — إدارة المحادثات المحفوظة (أرشيف) بيرجّع كل المحادثات المؤرشفة (كل واحدة فيها نسخة نصية من الشات، من غير بيانات */
// -------- إدارة المحادثات المحفوظة (أرشيف) --------
// بيرجّع كل المحادثات المؤرشفة (كل واحدة فيها نسخة نصية من الشات، من غير بيانات الصور الخام عشان الحجم)
function getAIConversations() {
    try { return JSON.parse(localStorage.getItem('app_ai_conversations')) || []; }
    catch (e) { return []; }
}

function saveAIConversationsList(list) {
    // لو المساحة ناقصة نشيل أقدم محادثة مؤرشفة ونحاول تاني، عشان المحادثة الجديدة ما تضيعش
    const copy = list.slice();
    while (copy.length) {
        try { localStorage.setItem('app_ai_conversations', JSON.stringify(copy)); return; }
        catch (e) { if (copy.length === 1) return; copy.pop(); }
    }
}

// بيولّد عنوان مختصر للمحادثة من أول رسالة نصية للمستخدم فيها
function deriveAIConversationTitle(history) {
    const firstUserTurn = (history || []).find(t => t.role === 'user');
    const textPart = firstUserTurn && (firstUserTurn.parts || []).find(p => p.text);
    const raw = (textPart && textPart.text) ? textPart.text.trim() : '';
    if (raw) return raw.length > 40 ? raw.slice(0, 40) + '…' : raw;
    return 'محادثة بدون عنوان';
}

// تخزين صور المحادثات المؤرشفة بشكل دائم في IndexedDB بدل حشر الصور الكبيرة داخل localStorage.
// كده صورة البحث تفضل موجودة بالحجم الأصلي حتى بعد الرجوع للمحادثة لاحقًا.
const AI_CHAT_IMAGE_DB_NAME = 'productivity_ai_chat_images_v1';
const AI_CHAT_IMAGE_STORE = 'images';
function openAIChatImageDB() {
    return new Promise((resolve, reject) => {
        if (!('indexedDB' in window)) return reject(new Error('IndexedDB غير مدعوم'));
        const req = indexedDB.open(AI_CHAT_IMAGE_DB_NAME, 1);
        req.onupgradeneeded = () => {
            const db = req.result;
            if (!db.objectStoreNames.contains(AI_CHAT_IMAGE_STORE)) db.createObjectStore(AI_CHAT_IMAGE_STORE);
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error || new Error('تعذر فتح مخزن الصور'));
    });
}
async function saveAIChatImageToDB(dataUrl, refId) {
    const db = await openAIChatImageDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(AI_CHAT_IMAGE_STORE, 'readwrite');
        tx.objectStore(AI_CHAT_IMAGE_STORE).put(String(dataUrl), String(refId));
        tx.oncomplete = () => { db.close(); resolve(refId); };
        tx.onerror = () => { db.close(); reject(tx.error || new Error('تعذر حفظ الصورة')); };
    });
}
async function loadAIChatImageFromDB(refId) {
    const db = await openAIChatImageDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(AI_CHAT_IMAGE_STORE, 'readonly');
        const req = tx.objectStore(AI_CHAT_IMAGE_STORE).get(String(refId));
        req.onsuccess = () => { const value = req.result || null; db.close(); resolve(value); };
        req.onerror = () => { db.close(); reject(req.error || new Error('تعذر قراءة الصورة')); };
    });
}
async function deleteAIChatImagesFromDB(refIds) {
    if (!Array.isArray(refIds) || !refIds.length) return;
    try {
        const db = await openAIChatImageDB();
        await new Promise((resolve, reject) => {
            const tx = db.transaction(AI_CHAT_IMAGE_STORE, 'readwrite');
            const store = tx.objectStore(AI_CHAT_IMAGE_STORE);
            refIds.forEach(id => store.delete(String(id)));
            tx.oncomplete = resolve;
            tx.onerror = () => reject(tx.error);
        });
        db.close();
    } catch (e) {}
}
function collectAIImageRefsFromHistory(history) {
    const refs = [];
    (history || []).forEach(turn => (turn.parts || []).forEach(p => {
        if (p && p.imageRef) refs.push(p.imageRef);
    }));
    return refs;
}
async function resolveAIArchivedImages(history) {
    const out = JSON.parse(JSON.stringify(history || []));
    for (const turn of out) {
        for (const part of (turn.parts || [])) {
            if (!part?.imageRef) continue;
            let dataUrl = null;
            try { dataUrl = await loadAIChatImageFromDB(part.imageRef); } catch (e) {}
            const m = dataUrl && /^data:([^;]+);base64,(.+)$/.exec(dataUrl);
            if (m) {
                delete part.imageRef;
                part.inlineData = { mimeType: m[1], data: m[2] };
            } else {
                const nm = part.fileName;
                delete part.imageRef;
                part.text = nm ? ('[📎 ' + nm + ' — مش متاح على الجهاز ده]') : '[📎 المرفق ده مش متاح على الجهاز ده]';
            }
        }
    }
    return out;
}

// بيحفظ المحادثة الحالية في الأرشيف (لو فيها رسائل فعلاً) قبل ما نمسحها من الشاشة
let aiActiveConvId = (() => { try { const v = localStorage.getItem('app_ai_active_conv'); return v ? Number(v) : null; } catch (e) { return null; } })();
function setAIActiveConv(id) {
    aiActiveConvId = id == null ? null : id;
    try { if (id == null) localStorage.removeItem('app_ai_active_conv'); else localStorage.setItem('app_ai_active_conv', String(id)); } catch (e) {}
}
async function archiveCurrentAIChatIfNeeded(historySnapshot = aiChatHistory) {
    window.__aiLastArchivedId = null;
    if (!Array.isArray(historySnapshot) || historySnapshot.length === 0) return null;

    // نفس المحادثة بتفضل بنفس الرقم (من غير نسخ مكررة)، والرقم بيتحدد فورًا قبل أي await
    const prevId = aiActiveConvId;
    const convId = (prevId != null && getAIConversations().some(c => c.id === prevId)) ? prevId : Date.now();
    window.__aiLastArchivedId = convId;

    const lastTurn = historySnapshot[historySnapshot.length - 1] || {};
    const sig = historySnapshot.length + '|' + JSON.stringify((lastTurn.parts || []).map(p => (p && p.text) || '')).slice(0, 400) + '|u' + historySnapshot.reduce((n, t) => n + ((t && t.ui && t.ui.length) || 0), 0);
    const before = getAIConversations().find(c => c.id === convId);
    if (before && before.sig === sig) return convId; // مفيش تغيير: منلمسش الترتيب ولا الصور

    const archiveId = 'chat_' + convId + '_' + Date.now().toString(36);
    const imagePartsToStore = [];
    const sanitized = historySnapshot.map(turn => ({
        role: turn.role,
        parts: (turn.parts || []).map(p => {
            if (!p?.inlineData || (p.inlineData.mimeType || '').indexOf('audio') === 0) return p;
            const refId = archiveId + '_' + imagePartsToStore.length;
            imagePartsToStore.push({ refId, dataUrl: `data:${p.inlineData.mimeType};base64,${p.inlineData.data}` });
            const refPart = { imageRef: refId };
            if (p.fileName) refPart.fileName = p.fileName;
            if (p.extract) refPart.extract = p.extract;
            return refPart;
        })
    }));
    historySnapshot.forEach((t, i) => { if (t && sanitized[i]) { if (t.ui && t.ui.length) sanitized[i].ui = t.ui; if (t.note) sanitized[i].note = t.note; if (t.voice) sanitized[i].voice = true; if (t.quiet) sanitized[i].quiet = true; } });

    // نحفظ الصور أولًا في IndexedDB، ثم نحفظ المحادثة بمراجع خفيفة داخل localStorage.
    for (const item of imagePartsToStore) {
        try { await saveAIChatImageToDB(item.dataUrl, item.refId); } catch (e) {}
    }

    const list = getAIConversations();
    const idx = list.findIndex(c => c.id === convId);
    const oldTitle = idx >= 0 ? list[idx].title : '';
    const prev = idx >= 0 ? list[idx] : null;
    let nTitle, nSrc, nN;
    if (window.__aiCustomTitle) { nTitle = window.__aiCustomTitle; nSrc = 'user'; window.__aiCustomTitle = null; }
    else if (prev && (prev.titleSrc === 'user' || prev.titleSrc === 'ai')) { nTitle = prev.title; nSrc = prev.titleSrc; nN = prev.titleN; }
    else { nTitle = (oldTitle && oldTitle !== 'محادثة بدون عنوان') ? oldTitle : deriveAIConversationTitle(historySnapshot); nSrc = 'first'; }
    const entry = {
        id: convId,
        title: nTitle,
        titleSrc: nSrc,
        titleN: nN,
        savedAt: new Date().toISOString(),
        sig,
        history: sanitized
    };
    if (idx >= 0) list.splice(idx, 1);
    list.unshift(entry);
    saveAIConversationsList(list.slice(0, 30));
    void aiRetitleConv(convId, historySnapshot, false);
    return convId;
}

// عنوان المحادثة بيتكتب من محتواها كله (مش أول رسالة): ذكاء اصطناعي بيلخّص الموضوع في 2-6 كلمات.
// عنوان كتبه المستخدم (أو طلب تغييره صوت/كتابة) عمره ما بيتلمس.
async function aiRetitleConv(convId, history, force) {
    window.__aiRetitling = window.__aiRetitling || {};
    try {
        if (convId == null || window.__aiRetitling[convId]) return;
        const c0 = getAIConversations().find(z => z.id === convId);
        if (!c0 || c0.titleSrc === 'user') return;
        const n = (history || []).length;
        if (n < 2) return;
        if (c0.titleSrc === 'ai') { if (n - (c0.titleN || 0) < (force ? 2 : 8)) return; }
        else if (n < 4 && !force) return;
        const lines = [];
        history.slice(-20).forEach(t => {
            const tx = ((t && t.parts) || []).map(p => (p && p.text) || '').join(' ').replace(/\s+/g, ' ').trim();
            if (tx) lines.push((t.role === 'user' ? 'المستخدم: ' : 'المساعد: ') + tx.slice(0, 220));
        });
        if (!lines.length) return;
        window.__aiRetitling[convId] = 1;
        const prompt = 'دي محادثة بين مستخدم ومساعد. اكتب عنوانًا قصيرًا (من 2 إلى 6 كلمات) بالعربي يعبّر عن الموضوع الأساسي اللي اتكلموا فيه في المحادثة كلها، مش عن أول رسالة بس. رجّع العنوان فقط، من غير تنصيص ولا ترقيم ولا شرح.\n\n' + lines.join('\n');
        const r = await aiGeminiGrounded(prompt, { grounded: false, timeoutMs: 12000 });
        if (!r || !r.ok || !r.text) return;
        let t = r.text.split('\n')[0].replace(/["“”«»'`*#]/g, '').replace(/^[-\d.\s]+/, '').trim();
        if (t.length < 2) return;
        if (t.length > 45) t = t.slice(0, 45).trim() + '…';
        const list = getAIConversations(), c = list.find(z => z.id === convId);
        if (!c || c.titleSrc === 'user') return;
        c.title = t; c.titleSrc = 'ai'; c.titleN = n;
        saveAIConversationsList(list);
        if (convId === aiActiveConvId) { const tt = document.getElementById('amTT'); if (tt) tt.textContent = t; }
        try { if (typeof renderAIConversationsList === 'function') renderAIConversationsList(); } catch (e) {}
    } catch (e) { } finally { try { delete window.__aiRetitling[convId]; } catch (e) {} }
}

// يبدأ محادثة جديدة فورًا: لا ننتظر حفظ المحادثة القديمة ولا نسمح لطلب قديم
// أو عملية بحث/تحميل معلّقة إنها تعطل الزر. الحفظ يحصل في الخلفية من نسخة ثابتة.
async function startFreshAIChat() {
    // ناخد لقطة مستقلة قبل مسح الشات؛ كده حتى الصور/البيانات الكبيرة ما تعطلش فتح الشات الجديدة.
    const oldHistory = Array.isArray(aiChatHistory) ? aiChatHistory.slice() : [];

    // نغيّر الجلسة فورًا؛ أي طلب قديم يرجع بعد كده يعرف إنه تابع للمحادثة السابقة.
    aiChatSessionToken++;
    setAIBusy(false);
    hideAITypingIndicator();

    // واجهة الشات الجديدة تتفتح فورًا، من غير await على IndexedDB أو أي عملية حفظ.
    aiChatHistory = [];
    lastGeneratedImage = null;
    pendingAIImage = null;

    try { localStorage.removeItem('app_ai_chat_history'); } catch (e) {}

    // الحفظ في الخلفية فقط. لو فيه صور بحث/صور كبيرة، الزر يفضل سريع ولا ينتظرها.
    if (oldHistory.length > 0) {
        const pArc = archiveCurrentAIChatIfNeeded(oldHistory);
        const cArc = window.__aiLastArchivedId;
        pArc.then(() => aiRetitleConv(cArc, oldHistory, true)).catch(() => {});
    } else { window.__aiCustomTitle = null; }
    setAIActiveConv(null);

    const messagesEl = document.getElementById('aiChatMessages');
    if (messagesEl) messagesEl.innerHTML = '';

    const listBox = document.getElementById('aiConversationsListBox');
    if (listBox) listBox.style.display = 'none';

    renderAIAssistantView();

    const input = document.getElementById('aiChatInput');
    if (input) {
        input.value = '';
        input.focus();
        const row = input.closest('.ai-chat-input-row');
        if (row) row.classList.remove('has-text');
    }

    showToast('بدأنا محادثة جديدة ✨');
}

// بيفتح/يقفل صندوق عرض المحادثات المؤرشفة
function toggleAIConversationsList() {
    const box = document.getElementById('aiConversationsListBox');
    if (!box) return;
    const willShow = box.style.display === 'none';
    box.style.display = willShow ? 'block' : 'none';
    if (willShow) renderAIConversationsListUI();
}

// أي دوسة في مكان فاضي بره صندوق "المحادثات المحفوظة" تقفله على طول، من غير ما تحتاج تدوس على "السابقة" تاني
document.addEventListener('click', (e) => {
    const box = document.getElementById('aiConversationsListBox');
    if (!box || box.style.display === 'none') return;
    if (box.contains(e.target)) return;
    if (e.target.closest && e.target.closest('#subpageBackBarMenu, #subpageBackBarMenuBtn')) return;
    box.style.display = 'none';
});

function renderAIConversationsListUI() {
    const wrap = document.getElementById('aiConversationsListContent');
    if (!wrap) return;
    const list = getAIConversations();
    if (list.length === 0) {
        wrap.innerHTML = '<div class="ai-conv-empty">مفيش محادثات محفوظة لسه. اضغط "➕ محادثة جديدة" وهتلاقي المحادثة الحالية بتتحفظ هنا تلقائي.</div>';
        return;
    }
    wrap.innerHTML = list.map(conv => {
        const dateLabel = new Date(conv.savedAt).toLocaleString('ar-EG', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
        const isActive = (typeof aiActiveConvId !== 'undefined' && conv.id === aiActiveConvId) ? ' active' : '';
        return `
        <div class="ai-conv-item${isActive}" onclick="loadAIConversation(${conv.id})">
            <div class="ai-conv-main">
                <div class="ai-conv-title">${escapeHtmlAI(conv.title)}</div>
                <div class="ai-conv-date">${dateLabel}</div>
            </div>
            <button type="button" class="ai-conv-del" aria-label="حذف المحادثة" onclick="event.stopPropagation(); deleteAIConversation(${conv.id})">🗑️</button>
        </div>`;
    }).join('') + '<div style="height:150px; flex-shrink:0;"></div>';
}

// بيفتح محادثة قديمة (وبيحفظ الحالية النشطة دلوقتي في الأرشيف الأول لو فيها حاجة)
async function loadAIConversation(id) {
    const list = getAIConversations();
    const conv = list.find(c => c.id === id);
    if (!conv) return;
    if (id === aiActiveConvId && Array.isArray(aiChatHistory) && aiChatHistory.length) {
        const bx = document.getElementById('aiConversationsListBox'); if (bx) bx.style.display = 'none';
        return; // المحادثة دي مفتوحة بالفعل
    }
    archiveCurrentAIChatIfNeeded().catch(() => {});
    aiChatHistory = await resolveAIArchivedImages(conv.history);
    setAIActiveConv(id);
    persistAIChatState();
    lastGeneratedImage = null;
    const messagesEl = document.getElementById('aiChatMessages');
    if (messagesEl) messagesEl.innerHTML = '';
    renderAIAssistantView();
    document.getElementById('aiConversationsListBox').style.display = 'none';
    showToast('اتفتحت المحادثة 📂');
}

// بيحذف محادثة مؤرشفة نهائيًا (مش بتتأثر بيها المحادثة النشطة دلوقتي)
async function deleteAIConversation(id) {
    if (!confirm('تحذف المحادثة دي نهائيًا من الأرشيف؟')) return;
    const oldList = getAIConversations();
    const removed = oldList.find(c => c.id === id);
    const list = oldList.filter(c => c.id !== id);
    saveAIConversationsList(list);
    if (id === aiActiveConvId) setAIActiveConv(null);
    await deleteAIChatImagesFromDB(collectAIImageRefsFromHistory(removed?.history));
    renderAIConversationsListUI();
    showToast('اتحذفت المحادثة');
}


// بيحذف كل المحادثات المؤرشفة نهائيًا دفعة واحدة (مش بتتأثر بيها المحادثة النشطة دلوقتي)
async function deleteAllAIConversations() {
    const list = getAIConversations();
    if (list.length === 0) { showToast('مفيش محادثات محفوظة أصلًا'); return; }
    if (!confirm('تحذف كل المحادثات المحفوظة نهائيًا؟')) return;
    const refs = list.flatMap(c => collectAIImageRefsFromHistory(c.history));
    saveAIConversationsList([]);
    await deleteAIChatImagesFromDB(refs);
    renderAIConversationsListUI();
    showToast('اتحذفت كل المحادثات المحفوظة');
}
