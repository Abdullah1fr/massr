/* pages/more/ai-coach/chat/chat.js — عرض الشات */
// -------- عرض الشات --------
function renderAIAssistantView() {
    const key = getEffectiveAIApiKey();
    aiUsageCount = loadAIUsageCount();
    const noKeyBox = document.getElementById('aiNoKeyBox');
    const limitBox = document.getElementById('aiLimitReachedBox');
    const chatBox = document.getElementById('aiChatBox');
    const bottomBar = document.getElementById('aiChatBottomBar');
    if (!noKeyBox || !chatBox) return;

    if (!key) {
        // مفيش مفتاح شخصي، وكل المفاتيح الافتراضية استهلكت حدها الأقصى
        noKeyBox.style.display = 'none';
        limitBox.style.display = 'block';
        chatBox.style.display = 'none';
        if (bottomBar) bottomBar.style.display = 'none';
        return;
    }
    if (aiUsageCount >= AI_REQUEST_LIMIT) {
        noKeyBox.style.display = 'none';
        limitBox.style.display = 'block';
        chatBox.style.display = 'none';
        if (bottomBar) bottomBar.style.display = 'none';
        return;
    }
    noKeyBox.style.display = 'none';
    limitBox.style.display = 'none';
    chatBox.style.display = 'flex';
    if (bottomBar) bottomBar.style.display = 'flex';

    const counter = document.getElementById('aiRequestCounter');
    if (counter) counter.textContent = `الطلبات المتبقية: ${AI_REQUEST_LIMIT - aiUsageCount} من ${AI_REQUEST_LIMIT}`;

    // إعادة رسم المحادثة المحفوظة (لو دخل التاب أول مرة في الجلسة)
    const messagesEl = document.getElementById('aiChatMessages');
    if (messagesEl && messagesEl.childElementCount === 0 && aiHistoryNeedsHydration()) {
        // المحادثة فيها مرفقات محفوظة: نرجّعها من IndexedDB الأول ثم نعيد الرسم
        if (!aiHydratingHistory) {
            aiHydratingHistory = true;
            hydrateAIChatHistory().catch(() => {}).finally(() => { aiHydratingHistory = false; renderAIAssistantView(); });
        }
        updateAIChatInputRowState();
        return;
    }
    if (messagesEl && messagesEl.childElementCount === 0 && aiChatHistory.length > 0) {
        aiChatHistory.forEach(turn => {
            if (turn.quiet) return; // كلام مساعدة الاختبار: المدرب فاكره بس مش بيتعرض
            const textPart = (turn.parts || []).find(p => p.text && p.text !== '[🖼️ نتائج بحث صور]');
            // رسالة المستخدم: الصور (صف أفقي) الأول وبعدها النص، زي ما بتظهر وقت الإرسال
            if (textPart && turn.role !== 'user') appendAIBubble('bot', textPart.text, false);
            const imageParts = (turn.parts || []).filter(p => p.inlineData && (p.inlineData.mimeType || '').indexOf('audio') !== 0 && aiIsNativeMime(p.inlineData.mimeType));
            if (turn.role === 'user' && imageParts.length > 1) {
                const urlOf = p => `data:${p.inlineData.mimeType};base64,${p.inlineData.data}`;
                const isPdfP = p => (p.inlineData.mimeType || '').indexOf('pdf') !== -1;
                const imgUrls = imageParts.filter(p => !isPdfP(p)).map(urlOf);
                if (imgUrls.length > 1) appendAIUserImagesRowBubble(imgUrls);
                else if (imgUrls.length === 1) appendAIUserImageBubble(imgUrls[0]);
                imageParts.filter(isPdfP).forEach(p => appendAIUserPdfBubble(p.fileName || 'ملف.pdf', urlOf(p)));
            } else if (imageParts.length > 1) {
                appendAIImageSearchGallery(imageParts.map((p, i) => ({
                    dataUrl: `data:${p.inlineData.mimeType};base64,${p.inlineData.data}`,
                    title: `نتيجة بحث ${i + 1}`
                })), false);
            } else {
                const imgPart = imageParts[0];
                if (imgPart) {
                    const dataUrl = `data:${imgPart.inlineData.mimeType};base64,${imgPart.inlineData.data}`;
                    const isPdfPart = (imgPart.inlineData.mimeType || '').indexOf('pdf') !== -1;
                    if (isPdfPart) appendAIUserPdfBubble(imgPart.fileName || 'ملف.pdf', dataUrl);
                    else if (turn.role === 'user') appendAIUserImageBubble(dataUrl); else appendAIImageBubble(dataUrl);
                }
            }
            (turn.parts || []).filter(p => p.inlineData && !aiIsNativeMime(p.inlineData.mimeType)).forEach(p => aiAppendFileBubble(p.fileName || 'ملف', `data:${p.inlineData.mimeType};base64,${p.inlineData.data}`));
            if (textPart && turn.role === 'user') appendAIBubble('user', textPart.text, false);
            if (Array.isArray(turn.ui) && turn.ui.length) aiReplayCards(turn.ui);
        });
    }
    // شاشة الترحيب الفارغة: بتبان لما لسه مفيش أي رسائل في الشات (وبتطلب الاسم أول مرة)
    renderAIChatEmptyState(messagesEl && messagesEl.childElementCount === 0);
    updateAIChatInputRowState();
}

// -------- بوابة الدخول لمدرب الذكاء الاصطناعي: من غير اسم محفوظ، مش بيدخل الشات خالص --------
// بتفتح لما يدوس على أيقونة "مدرب الذكاء الاصطناعي" من صفحة "المزيد"
function openAIAssistantEntry() {
    if (getAIUserName()) { switchTab('ai-assistant'); return; }
    const modal = document.getElementById('aiNameGateModal');
    if (modal) modal.style.display = 'flex';
    setTimeout(() => { const input = document.getElementById('aiGateNameInput'); if (input) input.focus(); }, 100);
}

function closeAINameGateModal() {
    const modal = document.getElementById('aiNameGateModal');
    if (modal) modal.style.display = 'none';
    const input = document.getElementById('aiGateNameInput');
    if (input) input.value = '';
}

function confirmAIGateName() {
    const input = document.getElementById('aiGateNameInput');
    const name = (input?.value || '').trim();
    if (!name) { showToast('اكتب اسمك الأول 🙂'); return; }
    localStorage.setItem('app_ai_user_name', name);
    closeAINameGateModal();
    switchTab('ai-assistant');
}

// -------- اسم المستخدم: بيتسأل عنه أول مرة يدخل الشات بس، وبعدين بيتحفظ ويتستخدم في الترحيب --------
function getAIUserName() {
    return (localStorage.getItem('app_ai_user_name') || '').trim();
}

function saveAIUserName() {
    const input = document.getElementById('aiChatNameInput');
    const name = (input?.value || '').trim();
    if (!name) { showToast('اكتب اسمك الأول 🙂'); return; }
    localStorage.setItem('app_ai_user_name', name);
    renderAIChatEmptyState(true);
}

function renderAIChatEmptyState(shouldShow) {
    const emptyState = document.getElementById('aiChatEmptyState');
    const nameForm = document.getElementById('aiChatNameForm');
    const greeting = document.getElementById('aiChatEmptyGreeting');
    const title = document.getElementById('aiChatEmptyTitle');
    const sectionSubtitle = document.getElementById('aiSectionSubtitle');
    if (!emptyState) return;
    emptyState.style.display = shouldShow ? 'flex' : 'none';
    if (!shouldShow) { if (sectionSubtitle) sectionSubtitle.style.display = ''; return; }

    const name = getAIUserName();
    if (!name) {
        if (nameForm) nameForm.style.display = 'flex';
        if (greeting) greeting.style.display = 'none';
        if (sectionSubtitle) sectionSubtitle.style.display = 'none'; // لسه معرفناش اسمه، الوصف العادي مالوش لازمة دلوقتي
    } else {
        if (nameForm) nameForm.style.display = 'none';
        if (greeting) greeting.style.display = 'flex';
        if (sectionSubtitle) sectionSubtitle.style.display = '';
        if (title) title.textContent = `إيه اللي في بالك يا ${name}؟`;
    }
}

function escapeHtmlAI(str) {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// شبكة أمان لمحتوى الملاحظات اللي بيولّده الذكاء الاصطناعي: التعليمات بتطلب منه HTML منسّق
// (فقرات <p>، عناوين، ألوان..)، لكن لو رجّع نص عادي من غير أي وسوم HTML (بيحصل أحيانًا)،
// كنا قبل كده بنحطه زي ما هو فيتلزق كله في سطر واحد لأن المتصفح بيتجاهل \n. هنا لو مفيش
// وسوم بلوكية خالص، بنقسّم على الأسطر ونلف كل سطر في <p> مستقل بنفسه عشان يتعرض صح دايمًا.
function normalizeAINoteContent(raw) {
    const content = (raw || '').toString();
    if (!content.trim()) return '';
    const hasBlockHtml = /<(p|div|h[1-6]|ul|ol|li|br|table|blockquote|img)[\s>]/i.test(content);
    if (hasBlockHtml) return content;
    return content.split(/\r?\n+/).filter(line => line.trim() !== '').map(line => `<p>${escapeHtmlAI(line)}</p>`).join('');
}

// بيحوّل أي رابط جوه النص لعنصر <a> قابل للضغط (زي شات الذكاء الاصطناعي العادي)
function linkifyAI(escapedText) {
    const urlRegex = /(https?:\/\/[^\s<>"']+)/g;
    return escapedText.replace(urlRegex, (url) => {
        const clean = url.replace(/[.,;:!?)\]]+$/, '');
        const trailing = url.slice(clean.length);
        return `<a href="${clean}" target="_blank" rel="noopener noreferrer">${clean}</a>${trailing}`;
    });
}

function copyAIMessage(btn, rawText) {
    const doCopySuccess = () => {
        const original = btn.textContent;
        btn.textContent = '✅ اتنسخت';
        setTimeout(() => { btn.textContent = original; }, 1500);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(rawText).then(doCopySuccess).catch(() => showToast('تعذر النسخ ⚠️'));
    } else {
        const ta = document.createElement('textarea');
        ta.value = rawText;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); doCopySuccess(); } catch (e) { showToast('تعذر النسخ ⚠️'); }
        document.body.removeChild(ta);
    }
}

// ============================================================
// أزرار الرسائل: دوسة واحدة (أو مطوّلة) على أي رسالة تظهر أزرارها تحتها
// رسالتك: نسخ / تعديل / مشاركة — رسالة المدرب: نسخ / قراءة بصوت عالي / إعادة الإجابة / مشاركة
// ============================================================
let aiOpenMsgActions = null;
let aiSpeakingBubble = null;

function aiMsgRawText(bubble) {
    return (bubble && (bubble._rawText != null ? bubble._rawText : bubble.textContent)) || '';
}

function closeAIMsgActions() {
    if (aiOpenMsgActions && aiOpenMsgActions.bar && aiOpenMsgActions.bar.parentNode) {
        aiOpenMsgActions.bar.parentNode.removeChild(aiOpenMsgActions.bar);
    }
    aiOpenMsgActions = null;
}

function bindAIMsgActions(bubble, role) {
    let longFired = false;
    bubble.addEventListener('click', (e) => {
        // الضغط على كارت أو زرار جوه الرسالة (اختبار، صور، أزرار) مايفتحش شريط الرسالة ولا يحرّك الشات
        if (e.target.closest && e.target.closest('a,button,input,select,textarea,label,summary,[role=button],[role=radio],[role=checkbox],.mc,.cq,.ca')) return;
        const sel = window.getSelection && window.getSelection().toString();
        if (sel && sel.length > 0) return;
        if (longFired) { longFired = false; return; }
        if (aiOpenMsgActions && aiOpenMsgActions.bubble === bubble) closeAIMsgActions();
        else openAIMsgActions(bubble, role);
    });
    bubble.addEventListener('contextmenu', (e) => {
        if (e && e.target && e.target.closest && e.target.closest('.cq,.ca,input,textarea')) return;
        longFired = true;
        openAIMsgActions(bubble, role);
        setTimeout(() => { longFired = false; }, 600);
    });
}

document.addEventListener('click', (e) => {
    if (!aiOpenMsgActions) return;
    if (e.target.closest && e.target.closest('.ai-msg-actions, .ai-msg-user, .ai-msg-bot')) return;
    closeAIMsgActions();
});

function openAIMsgActions(bubble, role) {
    closeAIMsgActions();
    const bar = document.createElement('div');
    bar.className = 'ai-msg-actions ' + (role === 'user' ? 'for-user' : 'for-bot');
    const mk = (label, fn) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = label;
        b.onclick = (ev) => { ev.stopPropagation(); fn(b); };
        bar.appendChild(b);
        return b;
    };
    mk('📋 نسخ', (b) => copyAIMessage(b, aiMsgRawText(bubble)));
    if (role === 'user') {
        mk('✏️ تعديل', () => { closeAIMsgActions(); editAIUserMessage(bubble); });
    } else {
        const speaking = aiSpeakingBubble === bubble;
        mk(speaking ? '⏹️ إيقاف القراءة' : '🔊 قراءة بصوت عالي', (b) => aiSpeakMessage(bubble, b));
        const wraps = document.querySelectorAll('#aiChatMessages .ai-msg-wrap');
        const isLast = wraps.length && wraps[wraps.length - 1] === bubble.parentNode;
        if (isLast) mk('🔄 إعادة الإجابة', () => { closeAIMsgActions(); regenerateAIAnswer(); });
    }
    mk('📤 مشاركة', () => aiShareMessage(aiMsgRawText(bubble)));
    if (role === 'user') bubble.parentNode.insertBefore(bar, bubble.nextSibling);
    else bubble.parentNode.appendChild(bar);
    aiOpenMsgActions = { bubble, bar };
    try { bar.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {}
}

function aiShareMessage(raw) {
    if (navigator.share) {
        navigator.share({ text: raw }).catch(() => {});
    } else {
        copyAIMessage({ textContent: '' }, raw);
        showToast('المشاركة مش متاحة هنا — اتنسخت الرسالة 📋');
    }
}

function aiSpeakMessage(bubble, btn) {
    if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
        showToast('القراءة بصوت عالي مش مدعومة على الجهاز ده ⚠️');
        return;
    }
    const synth = window.speechSynthesis;
    if (aiSpeakingBubble === bubble) {
        aiSpeakingBubble = null;
        synth.cancel();
        if (btn) btn.textContent = '🔊 قراءة بصوت عالي';
        return;
    }
    synth.cancel();
    const clean = String(aiMsgRawText(bubble))
        .replace(/https?:\/\/\S+/g, '')
        .replace(/[*_#`>~|]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
    if (!clean) return;
    // نقسّم النص لأجزاء قصيرة عشان محرك الصوت في أندرويد ما يقطعش على النصوص الطويلة
    const parts = clean.split(/(?<=[.!?؟،\n])\s+/);
    const chunks = [];
    let cur = '';
    parts.forEach(p => {
        if ((cur + ' ' + p).length > 200 && cur) { chunks.push(cur); cur = p; }
        else cur = cur ? cur + ' ' + p : p;
    });
    if (cur) chunks.push(cur);
    const voices = synth.getVoices ? synth.getVoices() : [];
    const arVoice = voices.find(v => /^ar/i.test(v.lang || ''));
    aiSpeakingBubble = bubble;
    if (btn) btn.textContent = '⏹️ إيقاف القراءة';
    chunks.forEach((c, i) => {
        const u = new SpeechSynthesisUtterance(c);
        u.lang = arVoice ? arVoice.lang : 'ar-EG';
        if (arVoice) u.voice = arVoice;
        if (i === chunks.length - 1) {
            u.onend = () => { if (aiSpeakingBubble === bubble) aiSpeakingBubble = null; if (btn) btn.textContent = '🔊 قراءة بصوت عالي'; };
        }
        u.onerror = () => { if (aiSpeakingBubble === bubble) aiSpeakingBubble = null; if (btn) btn.textContent = '🔊 قراءة بصوت عالي'; };
        synth.speak(u);
    });
}

// تعديل رسالة المستخدم: بيرجّع نصها (ومرفقاتها) لخانة الكتابة، وبيشيل الرسالة وكل اللي بعدها من الشات
function editAIUserMessage(bubble) {
    if (aiRequestInProgress) { showToast('استنى الرد يخلص أو دوس ■ لإيقافه الأول'); return; }
    const messagesEl = document.getElementById('aiChatMessages');
    if (!messagesEl) return;
    const raw = aiMsgRawText(bubble);
    const userBubbles = Array.from(messagesEl.querySelectorAll('.ai-msg-user'));
    const nth = userBubbles.slice(0, userBubbles.indexOf(bubble)).filter(b => aiMsgRawText(b) === raw).length;
    let seen = 0, histIdx = -1;
    for (let i = 0; i < aiChatHistory.length; i++) {
        const t = aiChatHistory[i];
        if (t.role !== 'user' || t.quiet) continue;
        const tp = (t.parts || []).find(p => p.text);
        if (tp && tp.text === raw) { if (seen === nth) { histIdx = i; break; } seen++; }
    }
    // المرفقات اللي كانت مع الرسالة ترجع كمربعات جاهزة
    const restored = [];
    if (histIdx !== -1) {
        (aiChatHistory[histIdx].parts || []).forEach(p => {
            if (!p.inlineData || (p.inlineData.mimeType || '').indexOf('audio') === 0) return;
            const isPdf = (p.inlineData.mimeType || '').indexOf('pdf') !== -1;
            restored.push({
                id: ++aiAttachIdSeq, mimeType: p.inlineData.mimeType, data: p.inlineData.data,
                previewUrl: isPdf ? '' : `data:${p.inlineData.mimeType};base64,${p.inlineData.data}`,
                kind: isPdf ? 'pdf' : 'image', fileName: isPdf ? 'ملف.pdf' : 'صورة', loading: false, progress: 100,
                fileRef: aiFileRefValid(p.fileRef) ? p.fileRef : null,
                upState: aiFileRefValid(p.fileRef) ? 'ready' : undefined
            });
        });
        aiChatHistory = aiChatHistory.slice(0, histIdx);
    }
    // نشيل الرسالة ومعاها صورها اللي قبلها وكل اللي بعدها
    let start = bubble;
    while (start.previousElementSibling && /(^|\s)(ai-msg-user-image|ai-msg-user-images)(\s|$)/.test(start.previousElementSibling.className)) {
        start = start.previousElementSibling;
    }
    while (start.nextSibling) messagesEl.removeChild(start.nextSibling);
    messagesEl.removeChild(start);
    aiOpenMsgActions = null;
    if (restored.length) {
        pendingAIImages = restored;
        restored.forEach(a => { if (!a.fileRef) { a.file = aiBlobFromBase64(a.data, a.mimeType); aiRunUpload(a); } });
        renderPendingAIImages();
    }
    const input = document.getElementById('aiChatInput');
    if (input) { input.value = raw; updateAIChatInputRowState(); input.focus(); }
    persistAIChatState();
    renderAIChatEmptyState(messagesEl.childElementCount === 0);
}

// إعادة الإجابة: بيشيل آخر رد ويطلب رد جديد على نفس آخر رسالة
async function regenerateAIAnswer() {
    if (aiRequestInProgress) { showToast('استنى الرد الحالي يخلص أو دوس ■ لإيقافه'); return; }
    if (!getEffectiveAIApiKey()) { renderAIAssistantView(); return; }
    const messagesEl = document.getElementById('aiChatMessages');
    if (!messagesEl) return;
    let lastUserIdx = -1;
    for (let i = aiChatHistory.length - 1; i >= 0; i--) { if (aiChatHistory[i].role === 'user' && !aiChatHistory[i].quiet) { lastUserIdx = i; break; } }
    if (lastUserIdx === -1) return;
    aiChatHistory = aiChatHistory.slice(0, lastUserIdx + 1);
    const userBubbles = messagesEl.querySelectorAll('.ai-msg-user');
    const lastUserBubble = userBubbles[userBubbles.length - 1];
    if (lastUserBubble) { while (lastUserBubble.nextSibling) messagesEl.removeChild(lastUserBubble.nextSibling); }
    aiOpenMsgActions = null;
    showAITypingIndicator('🔄 بعيد توليد الإجابة...');
    aiCurrentAbort = new AbortController();
    aiUserStopped = false;
    aiPartialStreamText = '';
    setAIBusy(true);
    try {
        await runAIConversationTurn();
    } catch (e) {
        if (e && (e.name === 'AbortError' || aiUserStopped)) { handleAIStopped(); return; }
        console.error('AI assistant error:', e);
        hideAITypingIndicator();
        appendAIBubble('error', 'تعذر الاتصال بالمساعد ⚠️\n' + (e?.message || 'خطأ غير معروف'));
    } finally {
        setAIBusy(false);
        hideAITypingIndicator();
        persistAIChatState();
        renderAIAssistantView();
    }
}

// بيضيف عنصر رسالة جوه صندوق الشات، وبيراعي إن مؤشر "بيكتب..." (لو ظاهر) يفضل آخر عنصر دايمًا
function appendToAIMessages(el) {
    const messagesEl = document.getElementById('aiChatMessages');
    if (!messagesEl) return;
    const typingRow = document.getElementById('aiTypingRow');
    if (typingRow) messagesEl.insertBefore(el, typingRow);
    else messagesEl.appendChild(el);
}

// بيظهر مؤشر "بيكتب..." كآخر عنصر جوه صندوق الرسائل نفسه (مش تابت في مكانه تحت الشاشة)
// عشان يبان فعليًا تحت آخر رسالة ويتحرك مع السكرول زي أي شات عادي
function showAITypingIndicator(label) {
    const messagesEl = document.getElementById('aiChatMessages');
    if (!messagesEl) return;
    hideAITypingIndicator();
    const row = document.createElement('div');
    row.className = 'ai-typing-row';
    row.id = 'aiTypingRow';
    row.innerHTML = '<div class="ai-typing-dots"><span></span><span></span><span></span></div><span class="ai-typing-status" id="aiTypingStatus"></span>';
    const st = row.querySelector('#aiTypingStatus');
    if (st) st.textContent = label || '';
    row.classList.toggle('has-label', !!label);
    messagesEl.appendChild(row);
    messagesEl.scrollTop = messagesEl.scrollHeight;
}

// بيغيّر نص العملية الحالية تحت النقط المتحركة (وبيرجّع المؤشر لو كان اتشال)
function updateAITypingStatus(label) {
    if (!document.getElementById('aiTypingRow')) { showAITypingIndicator(label); return; }
    const st = document.getElementById('aiTypingStatus');
    if (st) st.textContent = label || '';
    const rowEl = document.getElementById('aiTypingRow');
    if (rowEl) rowEl.classList.toggle('has-label', !!label);
}

const AI_FN_STATUS_LABELS = {
    create_task: '📝 بضيف المهمة', update_task: '✏️ بعدّل المهمة', delete_task: '🗑️ بحذف المهمة', complete_task: '✅ بكمّل المهمة',
    list_tasks: '📋 بقرا مهامك', search_tasks: '🔍 بدوّر في المهام', postpone_task: '⏭️ بأجّل المهمة', add_subtask: '🧩 بضيف مهمة فرعية',
    close_project: '⏹️ بقفل المشروع', create_note: '🗒️ بكتب الملاحظة', edit_note: '✏️ بعدّل الملاحظة', list_notes: '🗒️ بقرا ملاحظاتك', search_notes: '🔍 بدوّر في الملاحظات', open_note: '📂 بفتح الملاحظة', delete_note: '🗑️ بحذف الملاحظة',
    create_task_table: '📊 بعمل الجدول', set_task_table_cell: '📊 بعدّل خانة في الجدول', add_task_table_row: '📊 بضيف صف', add_task_table_column: '📊 بضيف عمود', open_task_table: '📊 بفتح الجدول', set_task_table_color: '🎨 بلوّن الجدول',
    generate_image: '🎨 برسم الصورة', web_search: '🌐 بدوّر على الإنترنت', youtube_search: '▶️ بدوّر في يوتيوب',
    navigate_to: '🧭 بوديك للصفحة', quran_navigate: '📖 بفتح المصحف', quran_search: '📖 بدوّر في القرآن', quran_play_surah: '🎧 بشغّل السورة', quran_play_ayah: '▶️ بشغّل الآية',
    start_timer: '⏱️ بشغّل المؤقت', pause_timer: '⏸️ بوقّف المؤقت', reset_timer: '⏱️ بصفّر المؤقت', create_alarm: '⏰ بضبط المنبه',
    set_app_color: '🎨 بغيّر ألوان التطبيق', set_app_color_hsl: '🎨 بغيّر ألوان التطبيق', set_custom_theme_colors: '🎨 بضبط ثيم التطبيق', change_theme_color: '🎨 بغيّر الثيم', set_dark_light_mode: '🌓 بغيّر الوضع',
    preview_pdf_pages: '📄 بقرا صفحات الـ PDF', analyze_pdf_shape: '📄 بحلل شكل الـ PDF', get_productivity_summary: '📈 بحسب إنتاجيتك', export_report: '📑 بجهّز التقرير',
    files_list: '📂 بقرا قائمة الملفات', file_read: '📖 بقرا الملف', file_write: '📝 بكتب الملف', file_replace: '✏️ بعدّل الملف',
    docx_create: '📄 بعمل ملف Word', xlsx_tool: '📊 بشتغل على ملف Excel', pptx_create: '📽️ بعمل العرض التقديمي',
    merge_task_table_cells: '🔗 بدمج خانات الجدول', set_task_table_cell_shape: '🔷 بغيّر شكل الخانة', set_task_table_color: '🎨 بلوّن الجدول',
    pdf_tool: '📄 بشتغل على الـ PDF', zip_tool: '🗜️ بشتغل على ملف الـ ZIP', image_tool: '🖼️ بعدّل الصورة', calculate: '🧮 بحسب',
    apply_theme_from_image: '🎨 بحلل ألوان الصورة', save_last_image_to_note: '🗒️ بحط الصورة في الملاحظة', manage_note_image: '🖼️ بظبط صورة الملاحظة'
};
const AI_PDF_OP_LABELS = { merge: '📄 بدمج ملفات الـ PDF', split: '✂️ بقسّم الـ PDF', extract: '📄 بستخرج صفحات من الـ PDF', delete: '🗑️ بحذف صفحات من الـ PDF', rotate: '🔄 بدوّر صفحات الـ PDF', reorder: '🔀 برتّب صفحات الـ PDF', from_images: '🖼️ بحوّل الصور لـ PDF' };
const AI_IMG_OP_LABELS = { convert: '🖼️ بحوّل صيغة الصورة', resize: '📐 بغيّر حجم الصورة', rotate: '🔄 بدوّر الصورة', grayscale: '⚫ بحوّل الصورة لأبيض وأسود', crop: '✂️ بقص الصورة' };
const AI_ZIP_OP_LABELS = { create: '🗜️ بضغط الملفات', extract: '📦 بفك ضغط الملف' };
function aiFnStatusLabel(name, args) {
    const op = args && args.operation;
    if (name === 'pdf_tool' && AI_PDF_OP_LABELS[op]) return AI_PDF_OP_LABELS[op];
    if (name === 'image_tool' && AI_IMG_OP_LABELS[op]) return AI_IMG_OP_LABELS[op];
    if (name === 'zip_tool' && AI_ZIP_OP_LABELS[op]) return AI_ZIP_OP_LABELS[op];
    return AI_FN_STATUS_LABELS[name] || ('⚙️ بنفّذ: ' + name);
}

// ---------- زرار "اذهب إلى..." بعد إنشاء مهمة/ملاحظة/جدول ----------
function aiLastUserText() {
    for (let i = aiChatHistory.length - 1; i >= 0; i--) {
        const t = aiChatHistory[i];
        if (t && t.role === 'user') {
            const s = (t.parts || []).filter(x => x && typeof x.text === 'string').map(x => x.text).join(' ');
            if (s.trim()) return s;
        }
    }
    return '';
}
// لو المستخدم قال صراحةً "وديني / خدني / وصلني" بنوديه على طول من غير زرار
function aiUserAskedToNavigate() {
    return /(وديني|ودّيني|ودّيني|وديلي|خدني|وصلني|روحني)/.test(aiLastUserText());
}
// ================= مقطع آية محددة من النت (شورتس/مقطع قصير مش السورة كاملة) =================
function aiAyahClipExpected(surahNum, from, to) {
    const sd = QURAN_OFFLINE_DATA[String(surahNum)] || {}; let words = 0;
    for (let a = from; a <= to; a++) words += String((sd.verses || [])[a - 1] || '').split(/\s+/).filter(Boolean).length;
    const base = Math.max(6, words * 1.3);
    return { words, maxDur: Math.min(600, Math.max(90, Math.round(base * 3 + 30))), minDur: 4 };
}
function aiScoreAyahClip(c, ctx) {
    const t = aiNormAr(String(c.title || '')).replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
    const hay = t + ' ' + aiNormAr(String(c.channel || ''));
    const surahStem = aiNormAr(ctx.surahName).replace(/^ال/, '');
    const surahMatch = !!surahStem && t.includes(surahStem);
    // رقم الآية: "آية 13" / "الآية ١٣" / مدى "13-15" / أو الرقم لوحده جنب اسم السورة
    let ayahMatch = false, wrongAyah = false;
    const numsAll = [...t.matchAll(/(?:^|\s)(\d{1,3})(?=\s|$)/g)].map(m => +m[1]);
    for (let i = 0; i + 1 < numsAll.length; i++) { if (numsAll[i] < numsAll[i + 1] && numsAll[i + 1] - numsAll[i] <= 30 && ctx.from >= numsAll[i] && ctx.to <= numsAll[i + 1]) ayahMatch = true; } // مدى زي 12-15
    const lab = [...t.matchAll(/(?:ايه|ايات|اية|ayah|ayat|verse|v)\s*[:.\-]?\s*(\d{1,3})/g)].map(m => +m[1]);
    if (lab.length) { if (lab.includes(ctx.from)) ayahMatch = true; else if (!ayahMatch) wrongAyah = true; }
    if (!ayahMatch && !wrongAyah) { const nums = [...t.matchAll(/(?:^|\s)(\d{1,3})(?=\s|$)/g)].map(m => +m[1]); if (nums.includes(ctx.from)) ayahMatch = true; }
    const toks = aiNormAr(ctx.reciter || '').split(/\s+/).map(x => x.replace(/^ال/, '')).filter(x => x.length >= 3);
    const hits = toks.filter(x => hay.includes(x)).length;
    const reciterMatch = !toks.length || hits > 0;
    const dur = Number(c.duration) || 0;
    const durKnown = dur > 0;
    const tooLong = durKnown && dur > ctx.exp.maxDur;
    const tooShort = durKnown && dur < ctx.exp.minDur;
    const fullSurah = /كامل|full|ختم|الحلقه|حلقه/.test(t) && !ayahMatch;
    let sc = 0;
    if (surahMatch) sc += 0.35; if (ayahMatch) sc += 0.5; if (wrongAyah) sc -= 0.8;
    if (toks.length) sc += hits > 0 ? 0.3 + 0.2 * (hits / toks.length) : -0.2;
    if (durKnown && !tooLong && !tooShort) sc += 0.35;
    if (tooLong) sc -= 1; if (tooShort) sc -= 1; if (fullSurah) sc -= 0.6;
    sc += Math.min(0.1, Math.log10((c.views || 0) + 1) / 70);
    const okDur = !tooLong && !tooShort;
    const exact = surahMatch && ayahMatch && reciterMatch && okDur;
    const plausible = surahMatch && !wrongAyah && reciterMatch && okDur && durKnown && dur <= 75 && !fullSurah;
    return { sc, exact, plausible, ayahMatch, surahMatch, reciterMatch, dur };
}
async function aiFindAyahClip(surahNum, from, to, reciterName) {
    const sd = QURAN_OFFLINE_DATA[String(surahNum)] || {};
    const exp = aiAyahClipExpected(surahNum, from, to);
    const ctx = { surahName: sd.name || '', from, to, reciter: reciterName || '', exp };
    const rangeTxt = to > from ? `الآيات ${from} ${to}` : `الآية ${from}`;
    const queries = [
        `سورة ${sd.name} ${rangeTxt} ${reciterName || ''}`.replace(/\s+/g, ' ').trim(),
        `${reciterName || ''} ${sd.name} آية ${from} shorts`.replace(/\s+/g, ' ').trim()
    ];
    const seen = new Map(); const diag = [];
    for (const q of queries) {
        let res = [];
        try { res = (await aiWithTimeout(aiSearchYouTube(q, 10), 20000)) || []; } catch (e) {}
        if (!res.length && window.aiYtSearchDiag) window.aiYtSearchDiag.slice(0, 6).forEach(d => diag.push(d));
        res.forEach(c => { if (c && c.videoId && !seen.has(c.videoId)) seen.set(c.videoId, c); });
        const scored = [...seen.values()].map(c => Object.assign({}, c, { _m: aiScoreAyahClip(c, ctx) }));
        if (scored.some(x => x._m.exact)) break;
    }
    const all = [...seen.values()].map(c => Object.assign({}, c, { _m: aiScoreAyahClip(c, ctx) })).sort((a, b) => b._m.sc - a._m.sc);
    return { all, exact: all.find(x => x._m.exact) || null, plausible: all.find(x => x._m.plausible) || null, diag, exp };
}

// ================= حفظ الكروت والأزرار جوه المحادثة =================
// كل كارت/زرار/رسالة فعل بيتسجّل كوصف خفيف جوه آخر رسالة في المحادثة (turn.ui)، فبيتحفظ مع المحادثة
// ويرجع زي ما هو بعد قفل التطبيق أو فتح محادثة قديمة. الوصف ده عمره ما بيتبعت لـ Gemini (الإرسال بياخد role/parts بس).
let aiReplayingUI = false;
let aiUiPersistT = null;
function aiRecordCard(kind, data) {
    if (aiReplayingUI) return;
    try {
        const t = aiChatHistory[aiChatHistory.length - 1];
        if (!t) return;
        (t.ui = t.ui || []).push({ k: kind, d: data });
        clearTimeout(aiUiPersistT);
        aiUiPersistT = setTimeout(() => { try { persistAIChatState(); } catch (e) {} }, 300);
    } catch (e) {}
}
function aiGotoRunFromSpec(spec) {
    spec = spec || {};
    switch (spec.t) {
        case 'tab': return () => switchTab(spec.tab);
        case 'note': return () => { switchTab('notes'); switchNotePage(spec.id); };
        case 'table': return () => { switchTab('taskTable'); setTimeout(() => openTaskTableEditor(spec.id), 60); };
        case 'art': return () => { if (window.aiShell && aiShell.art) aiShell.art(spec.id); };
    }
    return () => {};
}
function aiReplayCards(list) {
    aiReplayingUI = true;
    try {
        (list || []).forEach(c => {
            try {
                const d = c.d || {};
                switch (c.k) {
                    case 'b': appendAIBubble(d.kind, d.text, false); break;
                    case 'goto': aiBuildGotoButton(d.label, aiGotoRunFromSpec(d.spec)); break;
                    case 'media': appendAIMediaPlayerCard(d.item, { autoplay: false, lazy: true }); break;
                    case 'ytres': appendAIYouTubeResults(d.items); break;
                    case 'web': appendAIWebResultCard(d.item); break;
                    case 'webaudio': appendAIWebAudioBubble(d.item); break;
                    default: { const xr = window.aiExtraReplay && window.aiExtraReplay[c.k]; if (typeof xr === 'function') xr(d); }
                }
            } catch (e) {}
        });
    } finally { aiReplayingUI = false; }
}
function aiBuildGotoButton(label, runFn) {
    const messagesEl = document.getElementById('aiChatMessages');
    if (!messagesEl) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ai-goto-btn';
    btn.innerHTML = '<span>اذهب إلى ' + escapeHtml(label) + '</span><span class="ai-goto-ico">←</span>';
    btn.onclick = () => { try { runFn(); } catch (e) { console.error(e); } };
    appendToAIMessages(btn);
    messagesEl.scrollTop = messagesEl.scrollHeight;
}
function aiOfferGoto(label, runFn, spec) {
    if (aiUserAskedToNavigate()) {
        try { runFn(); } catch (e) { console.error(e); }
        appendAIBubble('action', '🧭 وديتك على ' + label);
        return;
    }
    aiBuildGotoButton(label, runFn);
    if (spec) aiRecordCard('goto', { label, spec });
}

function appendAIUserImagesRowBubble(urls) {
    const messagesEl = document.getElementById('aiChatMessages');
    if (!messagesEl || !urls || !urls.length) return;
    const emptyState = document.getElementById('aiChatEmptyState');
    if (emptyState) emptyState.style.display = 'none';
    const div = document.createElement('div');
    div.className = 'ai-msg-user-images';
    urls.forEach(u => {
        const wrap = document.createElement('div');
        wrap.className = 'ai-msg-uimg-wrap';
        const img = document.createElement('img');
        img.src = u;
        const idx = urls.indexOf(u);
        img.onclick = () => openImageMarkupViewer(u, { gallery: urls, index: idx });
        wrap.appendChild(img);
        div.appendChild(wrap);
    });
    appendToAIMessages(div);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return div;
}

// دايرة تحميل في نص الصورة المبعوتة لحد ما المساعد يبدأ يرد
let aiSendingOverlays = [];
function aiShowSendingOverlay(bubble) {
    if (!bubble) return;
    const targets = bubble.classList.contains('ai-msg-user-images') ? Array.from(bubble.querySelectorAll('.ai-msg-uimg-wrap')) : [bubble];
    targets.forEach(t => {
        const ov = document.createElement('div');
        ov.className = 'ai-send-overlay';
        ov.innerHTML = '<div class="ring"></div>';
        t.appendChild(ov);
        aiSendingOverlays.push(ov);
    });
}
function aiClearSendingOverlays() {
    aiSendingOverlays.forEach(o => { if (o.parentNode) o.parentNode.removeChild(o); });
    aiSendingOverlays = [];
}

function hideAITypingIndicator() {
    aiClearSendingOverlays();
    const row = document.getElementById('aiTypingRow');
    if (row && row.parentNode) row.parentNode.removeChild(row);
}

function appendAIBubble(kind, text, scroll = true) {
    const messagesEl = document.getElementById('aiChatMessages');
    if (!messagesEl) return null;
    const emptyState = document.getElementById('aiChatEmptyState');
    if (emptyState) emptyState.style.display = 'none';

    if (kind === 'action' || kind === 'error') {
        const div = document.createElement('div');
        div.className = kind === 'action' ? 'ai-msg-action' : 'ai-msg-error';
        div.textContent = text;
        appendToAIMessages(div);
        if (scroll) messagesEl.scrollTop = messagesEl.scrollHeight;
        return div;
    }

    const htmlText = linkifyAI(escapeHtmlAI(text));

    if (kind === 'user') {
        const div = document.createElement('div');
        div.className = 'ai-msg ai-msg-user';
        div.innerHTML = htmlText;
        div._rawText = text;
        bindAIMsgActions(div, 'user');
        appendToAIMessages(div);
        if (scroll) messagesEl.scrollTop = messagesEl.scrollHeight;
        return div;
    } else {
        const wrap = document.createElement('div');
        wrap.className = 'ai-msg-wrap';
        const avatarRow = document.createElement('div');
        avatarRow.className = 'ai-msg-avatar-row';
        avatarRow.innerHTML = '<div class="ai-msg-avatar"><span class="ai-ico-ci"></span></div><span class="ai-msg-bot-name">مدرب الإنتاجية</span>';
        const bubble = document.createElement('div');
        bubble.className = 'ai-msg ai-msg-bot';
        if (typeof aixSet === 'function') aixSet(bubble, text); else bubble.innerHTML = htmlText;
        bubble._rawText = text;
        bindAIMsgActions(bubble, 'bot');
        wrap.appendChild(avatarRow);
        wrap.appendChild(bubble);
        appendToAIMessages(wrap);
        if (scroll) messagesEl.scrollTop = messagesEl.scrollHeight;
        return bubble;
    }
}

