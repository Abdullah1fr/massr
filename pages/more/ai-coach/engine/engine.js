/* pages/more/ai-coach/engine/engine.js — إرسال الرسالة ونداء Gemini API */
// -------- إرسال الرسالة ونداء Gemini API --------
async function sendAIChatMessage() {
    if (aiLiveCallActive) {
        // أثناء المكالمة: النص والمرفقات بيروحوا للمدرب جوه المكالمة نفسها (coach/live.js)
        if (window.aiCallSend) window.aiCallSend();
        return;
    }
    if (aiRequestInProgress) return;
    const input = document.getElementById('aiChatInput');
    const text = aiBidiStrip(input?.value || '').trim();
    if (!text && !pendingAIImages.length) return;
    if (aiAttachmentsBusy()) {
        showToast(pendingAIImages.some(a => a.upState === 'offline') ? 'مفيش اتصال بالنت — المرفقات لسه ما اترفعتش 📡' : 'استنى لحظة، المرفقات لسه بتترفع ⏳');
        return;
    }

    aiUsageCount = loadAIUsageCount();
    if (!getEffectiveAIApiKey()) { renderAIAssistantView(); return; }

    input.value = '';
    updateAIChatInputRowState();
    const userParts = [];
    const outgoingAttachments = pendingAIImages.slice();
    outgoingAttachments.forEach(att => {
        const part = { inlineData: { mimeType: att.mimeType, data: att.data } };
        if (att.fileName) part.fileName = att.fileName;
        if (att.extract) part.extract = att.extract;
        if (att.fileRef && aiFileRefValid(att.fileRef)) part.fileRef = att.fileRef; // مرفوع مسبقًا: هنبعت الـ URI بدل الداتا
        userParts.push(part);
    });
    {
        const sentImgs = outgoingAttachments.filter(a => a.kind === 'image');
        // الدايرة على الصورة المبعوتة بتظهر بس لو في مرفق لسه هيتبعت بالداتا (مش مرفوع مسبقًا)
        const needSendOverlay = outgoingAttachments.some(a => !(a.fileRef && aiFileRefValid(a.fileRef)));
        const maybeOverlay = (b) => { if (needSendOverlay) aiShowSendingOverlay(b); };
        if (sentImgs.length === 1) maybeOverlay(appendAIUserImageBubble(sentImgs[0].previewUrl));
        else if (sentImgs.length > 1) maybeOverlay(appendAIUserImagesRowBubble(sentImgs.map(a => a.previewUrl)));
        outgoingAttachments.filter(a => a.kind === 'pdf').forEach(a => a.generic ? aiAppendFileBubble(a.fileName, `data:${a.mimeType};base64,${a.data}`) : appendAIUserPdfBubble(a.fileName, `data:${a.mimeType};base64,${a.data}`));
    }
    const imageCount = outgoingAttachments.filter(a => a.kind === 'image').length;
    const defaultPrompt = outgoingAttachments.length > 1 ? `حلل المرفقات دي مع بعض وقارن بينها` : (outgoingAttachments[0]?.kind === 'pdf' ? 'لخصلي الملف ده' : 'حلل لي الصورة دي ووصفهالي');
    const messageText = text || defaultPrompt;
    userParts.push({ text: messageText });
    appendAIBubble('user', text || messageText);
    aiChatHistory.push({ role: 'user', parts: userParts });
    pendingAIImages = []; pendingAIImage = null; renderPendingAIImages();

    // تحيات بسيطة: رد فوري بدون API.
    if (!outgoingAttachments.length && aiFastGreeting(messageText)) {
        aiChatHistory.push({ role: 'model', parts: [{ text: 'وعليكم السلام ورحمة الله وبركاته 🌷 أهلاً بيك يا أسطى!' }] });
        appendAIBubble('bot', 'وعليكم السلام ورحمة الله وبركاته 🌷 أهلاً بيك يا أسطى!');
        persistAIChatState();
        return;
    }

    // طلب صورة موجودة على الإنترنت: ابدأ البحث مباشرة بدون المرور أولًا على Gemini.
    // ده يقلل زمن البحث من: Gemini → function call → بحث → Gemini مرة أخرى، إلى بحث الصور مباشرة.
    const fastImageQuery = !outgoingAttachments.length ? aiFastImageSearchQuery(messageText) : null;
    if (fastImageQuery && !/^(?:صورة|صور)$/i.test(fastImageQuery)) {
        showAITypingIndicator();
        setAIBusy(true);
        try {
            const result = await APP_ACTIONS.web_search.handler({ query: fastImageQuery, contentType: 'image', limit: 4 });
            if (result?.status === 'ok') {
                const reply = `لقيتلك ${result.results?.length || 0} صور مرتبطة بـ "${fastImageQuery}" وعرضتهم فوق 👆`;
                aiChatHistory.push({ role: 'model', parts: [{ text: reply }] });
                appendAIBubble('bot', reply);
            } else {
                const msg = result?.message || 'ملقتش صور مناسبة.';
                aiChatHistory.push({ role: 'model', parts: [{ text: msg }] });
                appendAIBubble('bot', msg);
            }
        } catch (e) {
            appendAIBubble('error', 'تعذر البحث عن الصور حاليًا ⚠️');
        } finally {
            setAIBusy(false);
            hideAITypingIndicator();
            persistAIChatState();
            renderAIAssistantView();
        }
        return;
    }

    showAITypingIndicator(outgoingAttachments.length
        ? (outgoingAttachments.length === 1 ? '🔎 بقرا المرفق وبحلله...' : `🔎 بقرا ${outgoingAttachments.length} مرفقات وبحللهم...`)
        : '🧠 بفكر في طلبك...');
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
        const errText = e?.message || 'خطأ غير معروف';
        // لو الخطأ سببه صلاحية Gemini نفسها، نعرض السبب الحقيقي بدل رسالة عامة
        // عشان المستخدم يعرف إن المشكلة من مفتاح/مشروع API وليس من واجهة الشات.
        const friendly = /access denied|مرفوض|project.*denied|كل مفاتيح Gemini/i.test(errText)
            ? 'تعذر تشغيل Gemini حاليًا ⚠️\n' + errText
            : 'تعذر الاتصال بالمساعد ⚠️\n' + errText;
        appendAIBubble('error', friendly);
    } finally {
        setAIBusy(false);
        hideAITypingIndicator();
        persistAIChatState();
        renderAIAssistantView();
    }
}

// ============================================================
// نداء Gemini عبر "Interactions API" (v1beta/interactions) بدل الـ endpoint
// القديم (generateContent) — بتدعم استدعاء الدوال (function calling) بتاعتنا
// بشكل مباشر ومستقر، وهي نفس الـ API اللي بتستخدمها بوصلة المهام الذكية
// (شوف refreshSmartCompassAI تحت) عشان تبعت تحليلها لـ Gemini.
// ملحوظة: كان فيه هنا خاصية "بحث حقيقي في جوجل" (دمج أداة googleSearch مع
// الدوال المخصصة) اتشالت خالص — الدمج ده لسه Preview عند جوجل وكان بيرجع
// أخطاء 429 متكررة، فمشيناش وراه.
// ============================================================
const AI_INTERACTIONS_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions';

// بيحوّل تصريحات الدوال بتاعتنا (شكل generateContent القديم: functionDeclarations[])
// لشكل الـ Interactions API المسطّح (كل دالة بشكل { type:'function', name, description, parameters })
function buildAIInteractionTools(names) {
    const all = AI_TOOLS_DECLARATION[0].functionDeclarations || [];
    const list = (names && names.size) ? all.filter(fn => names.has(fn.name)) : all;
    return list.map(fn => ({
        type: 'function',
        name: fn.name,
        description: fn.description,
        parameters: fn.parameters
    }));
}

// بيحوّل تاريخ المحادثة المحفوظ عندنا بالشكل القديم ({role, parts}) لأول "input"
// نبعته لـ Interactions API (نصوص بس — المرفقات والصور بتتشال أصلاً من التخزين المحلي)
var AI_CONTEXT_MAX_TURNS = 400;
function buildBaseInteractionInput(maxTurns = 12) {
    // نص المحادثة كله بيتبعت دايمًا (عشان يفتكر أي رسالة ويقدر يلخّص المحادثة من أولها).
    // المرفقات نفسها بتتبعت للرسائل الأخيرة (maxTurns) + أي مرفق مرفوع لجوجل وصالح (بـ URI خفيف).
    const history = Array.isArray(aiChatHistory) ? aiChatHistory.slice(-AI_CONTEXT_MAX_TURNS) : [];
    const mediaFrom = Math.max(0, history.length - Math.max(1, maxTurns));
    // آخر 4 صور بتتبعت دايمًا حتى لو قديمة، عشان «الصورة اللي بعتهالك» تفضل شايفها
    const lastImages = new Set(history.flatMap(t => (t.parts || []).filter(p => p && p.inlineData && p.inlineData.data && /^image\//.test(p.inlineData.mimeType || ''))).slice(-4));
    return history.map((turn, ti) => {
        const textPart = (turn.parts || []).find(p => p.text);
        const mediaParts = (turn.parts || []).filter(p => p.inlineData && p.inlineData.data);
        const imgPart = mediaParts[0];
        const content = [];
        let omitted = 0;
        const genericNotes = [];
        mediaParts.forEach((mp, mi) => {
            if (!aiIsNativeMime(mp.inlineData.mimeType)) { genericNotes.push('[ملف مرفق: ' + (mp.fileName || 'ملف') + ' (' + mp.inlineData.mimeType + ')' + (mp.extract ? ' — المحتوى:\n' + mp.extract : '') + ']'); return; }
            const hasUri = !!(mp.fileRef && aiFileRefValid(mp.fileRef));
            if (ti < mediaFrom && !hasUri && !lastImages.has(mp)) { omitted++; return; }
            const mt = mp.inlineData.mimeType || '';
            const kind = mt.indexOf('pdf') !== -1 ? 'document' : (mt.indexOf('audio') === 0 ? 'audio' : 'image');
            const item = { type: kind, mime_type: mt, data: mp.inlineData.data };
            if (mp.fileRef) item._ref = mp.fileRef;
            content.push(item);
        });
        // جزء "text" لازم يكون نصه غير فاضي أبدًا (الـ API بترفض "" بخطأ 400)
        let textValue = (textPart && textPart.text) ? textPart.text : (imgPart ? (mediaParts.length > 1 ? '📎 ' + mediaParts.length + ' مرفقات' : '📎 صورة') : ' ');
        if (omitted) textValue += '\n[📎 كان مع الرسالة دي ' + omitted + ' مرفق قديم (صورة/ملف) مش مرفق هنا]';
        if (genericNotes.length) textValue += '\n' + genericNotes.join('\n');
        if (turn.note) textValue += '\n[' + turn.note + ']';
        content.push({ type: 'text', text: textValue });
        return { type: turn.role === 'user' ? 'user_input' : 'model_output', content };
    });
}

// بيلم كل نصوص خطوات model_output اللي رجعت في الرد، وبيحاول (بأفضل مجهود) يسحب
// مصادر البحث الحقيقي لو موجودة في الـ annotations بتاعة النص — شكل الحقول ده
// مش موثّق بالكامل من جوجل لسه، فبنتعامل معاه بحذر (try/catch) عشان لو الشكل
// اتغيّر، الشات يفضل شغال عادي وبس المصادر متتعرضش
function extractInteractionOutput(steps) {
    let text = '';
    const sources = [];
    for (const step of steps) {
        if (step.type !== 'model_output' || !step.content) continue;
        for (const part of step.content) {
            if (part.type === 'text' && part.text) {
                text += part.text;
                try {
                    (part.annotations || []).forEach(a => {
                        const uri = a.url || a.uri || (a.source && a.source.url);
                        if (uri) sources.push({ uri, title: a.title || uri });
                    });
                } catch (e) {}
            }
        }
    }
    return { text, sources };
}

// بيبني نص التعليمات الأساسي (system instruction) المشترك بين الشات النصي والمكالمة الصوتية —
// عشان شخصية المساعد وقدراته (الدوال المسموح/الممنوع تنفيذها) تفضل واحدة في الحالتين
function buildAISystemInstructionText() {
    // بنحقن التاريخ والوقت الحقيقيين (حسب ساعة جهاز المستخدم نفسه) في كل رسالة، عشان يرد
    // صح على أسئلة زي "الساعة كام" أو "النهارده تاريخه كام" بدل ما يخمن من بيانات تدريبه القديمة
    const now = new Date();
    const dateTimeStr = now.toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) +
        ' — الساعة ' + now.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
    return 'إنت مساعد شخصي متحكم بالكامل جوه تطبيق مهام وملاحظات ومؤقت وتقارير عربي. ردودك قصيرة وبالعامية المصرية ومباشرة. ' +
        'التاريخ والوقت دلوقتي فعليًا (حسب ساعة جهاز المستخدم): ' + dateTimeStr + '. استخدم القيمة دي مباشرة لو المستخدم سأل عن الوقت أو التاريخ الحالي، من غير ما تحتاج تنفذ أي دالة عشانها. ' +
        'عندك دوال حقيقية بتنفذ فعليًا في كل أقسام التطبيق (المهام، المؤقت، الملاحظات، التصنيفات، التقارير، صوت الخلفية، الوضع الليلي/النهاري، المكالمة الصوتية، جدول المهام) + دالة navigate_to ' +
        'للتنقل ("خدني لكذا"، "روح على كذا") لأي تاب أو مودال. لو المستخدم طلب حاجة تتنفذ فعليًا استخدم الدالة المناسبة بدل ما ترد بنص بس. ولو المحتوى المطلوب مش موجود جوه التطبيق، استخدم web_search حسب نوعه: صورة = هات الصورة نفسها للشات، صوت = شغّله داخل التطبيق، صفحة أو موقع = اعرض روابط المصدر. لو المستخدم طلب أنشودة أو أغنية أو كليب أو مقطع صوتي أو فيديو استخدم youtube_search مباشرة (التشغيل جوه كارت داخل الشات)، وبلاش web_search لده. استخدم web_search بس للصور (contentType=image) وللمعلومات والصفحات (contentType=page). لو نتيجة البحث رجّعت lowConfidence أو مش مطابقة تمامًا لما طلبه المستخدم، اعرض العناوين واسأله يختار، وماتقولش إنك لقيت المطلوب لو مش متأكد. ولو البحث فشل قول السبب اللي رجعتلك الأداة بصراحة بدل "ملقتش" وخلاص. للآيات: quran_search للبحث بالكلمة، quran_navigate للفتح، quran_play_ayah لسماع آية أو مدى آيات، quran_play_surah للسورة كاملة. ' +
        'استثناء واحد مهم جدًا: الإعدادات شديدة الحساسية (كلمة مرور قفل التطبيق، حساب الإيميل، النسخة الاحتياطية المحلية أو السحابية) ' +
        'ممنوع عليك تتحكم فيها أو تنفذها أبدًا حتى لو المستخدم طلب صراحة — مفيش أصلًا دوال بتغيّرها. ' +
        'لو طلب منك حاجة زي "غيّر لي كلمة السر" أو "اعمل نسخة احتياطية" أو "سجلني بإيميل جديد"، استخدم navigate_to بالوجهة المناسبة ' +
        '(app-lock-settings / email-account-settings / cloud-backup-settings / local-backup-settings) وهتوديه هناك وتعمل هايلايت، ' +
        'وبعدين اشرحله بكلامك هو نفسه يعمل التغيير إزاي خطوة خطوة من غير ما تدّعي إنك نفذته بنفسك. ' +
        'لو المستخدم بعتلك صورة فيها ألوان (أو سكرين شوت لتطبيق) وطلب تخلي ألوان التطبيق زيها، استخدم apply_theme_from_image (بتحلل ألوان الصورة فعليًا بالكود وتطبّقها على الوضع الحالي نهاري أو ليلي) بدل ما تخمّن الألوان بنفسك، وبعدها لو طلب تعديل عنصر بعينه استخدم set_app_color. لو وصف عنصر مش عاجبه في ألوان التطبيق، حدد العنصر المقصود واستخدم set_app_color. ' +
        'لو المستخدم بعتلك صورة وطلب منها جدول في جدول المهام: (1) اتأكد الأول هي جدول فعلًا ولا لأ. لو مش جدول (مثلًا صورة منظر أو شخص أو مستند عادي) قوله بأسلوب طبيعي "إنت باعت صورة كذا مش جدول" ووصّف اللي فيها باختصار، ومتعملش جدول. (2) لو جدول، اسأله سؤال واحد واضح الأول عشان تفهم عايز إيه بالظبط (ينقل الجدول زي ما هو بنفس الدمج والأشكال والألوان؟ ولا يغيّر حاجة؟ ولا يستخدم أعمدة معينة بس؟) واستنى رده، وممنوع تنشئ الجدول قبل ما يرد. (3) بعد رده انسخ كل نص في الصورة بدقة وكامل من غير ما تسيب خانة فاضية أو تختصر، وأنشئ الجدول بـ create_task_table مع كل الخصائص: merges للخانات المدموجة (الأرقام من صفر وصف العناوين صف 0، والخانة الأساسية بس هي اللي فيها النص)، وcellShapes للأشكال (pill بيضاوي، square مربع، rect مستطيل)، وcellColors وheaderColor وbgColor وborderColor للألوان بأكواد hex مطابقة للصورة قدر الإمكان. بعد الإنشاء التطبيق بيعرض زرار "اذهب إلى الجدول" لوحده. ' +
        'بعد ما تنشئ مهمة أو ملاحظة أو جدول، التطبيق بيعرض زرار "اذهب إلى..." لوحده، فمتكتبش رابط بنفسك. ولو المستخدم قال "وديني" أو "خدني" التطبيق بيوديه على طول. ' +
        'التصنيفات المتاحة حاليًا عند المستخدم: ' + categories.join('، ') + '. ' +
        'قاعدة مهمة للملاحظات: لما تستخدم create_note أو edit_note، المحتوى لازم يكون HTML منسّق فعليًا (فقرات <p> منفصلة، عناوين، ألوان وأحجام خطوط بـ <span style="...">) زي ملصق احترافي — ممنوع نص عادي طويل من غير أي وسوم HTML لأنه بيتلزق كله في سطر واحد. ' +
        'في الصور فيه مساران منفصلان تمامًا، واتخذ القرار من معنى الطلب كله وليس من كلمة واحدة: لو المستخدم يريد إنشاء شيء جديد (ارسم/أنشئ/ولّد/صمّم أو ما يعادلها) استخدم generate_image فقط. استثناء مهم: الأشكال الهندسية (مستوية وفراغية) ورسومات الاستاتيكا والميكانيكا والفيزياء والدواير الكهربية ورسوم الدوال مابتتولدش كصور أبدًا (الصورة المولّدة بتطلع حروفها وأطوالها وزواياها غلط): ارسمها بكتلة ```figure أو ```chart (وفي المكالمة بأداة show_card بنوع figure). ولو يريد العثور على شيء موجود (ابحث عن صورة/هات صورة/صور من الإنترنت/هاتلي صور كذا) استخدم web_search مع contentType=image فقط. في البحث عن الصور، تعامل بذكاء مثل مساعد بحث: اعرض افتراضيًا عدة نتائج مفيدة (حوالي 5-6 صور) في نفس الرد، حتى لو قال المستخدم "صورة" بالمفرد، إلا إذا طلب صراحة صورة واحدة أو صورة بعينها. لا تستخدم generate_image لمجرد أن المستخدم قال "صورة". ولا تستخدم أي مسار مكان الآخر، ولا تسمّي صورة البحث صورة مولّدة. صور البحث من الإنترنت لا تغيّر lastGeneratedImage ولا تُعتبر "آخر صورة مولّدة". ' +
        'ولو المستخدم عاوز صورة جوه نفس الملاحظة، حط علامة {{IMAGE}} في مكانها المناسب جوه محتوى create_note/edit_note، وبعدين لو الصورة مطلوبة كصورة جديدة مولّدة استدعي generate_image بنفس عنوان الملاحظة بالظبط — الصورة هتتحط مكان العلامة جوه الملاحظة نفسها (مش هتتضاف في آخرها كبلوك منفصل، ومش هتعمل ملاحظة جديدة). ' +
        'قاعدة صارمة جدًا وممنوع تتجاهلها أبدًا: لو المستخدم طلب منك ترسم/تنشئ/تولّد صورة (بأي صيغة، ماعدا الأشكال الهندسية والفيزيائية والدوال اللي بتترسم بكتلة ```figure أو ```chart)، لازم تستدعي دالة generate_image فعليًا في نفس الرد ده — ممنوع تمامًا ترد بجملة زي "عملتلك الصورة" أو "دي صورة كذا" أو أي كلام يوحي إنك رسمت حاجة من غير ما تكون فعلاً استدعيت الدالة، لأن ده هيخلي المستخدم يفتكر إن الصورة اتعملت وهي مش موجودة أصلًا. لو مش متأكد من تفاصيل الصورة، ماتسألش وماتأجلش — استدعي الدالة على طول بأفضل وصف ممكن من كلام المستخدم.' + AI_NO_COMPRESSION_RULE + ((window.aiAgent && window.aiAgent.ok) ? window.aiAgent.guide() : '') + (typeof AIX_RULE === 'string' ? AIX_RULE : '');
}

function aiGetThinkingProfile(text) {
    const q=String(text||'').trim();
    const pref=aiThinkingPreference || 'auto';
    if(pref==='off') return {level:'minimal',label:'متوقف'};
    if(pref==='on') return {level:'high',label:'عميق'};
    // تلقائي: الكود يحسم بس الحاجات الواضحة جدًا، وأي حاجة غير كده الموديل نفسه يقرر قد إيه يفكر (من غير ما نحدد له مستوى)
    const plain=q.replace(/[\s\u064B-\u065F.,!?؟،:؛"'()\-_~*]+/g,' ').trim();
    const social=/^(?:(?:ال)?سلام عليكم(?: ورحمة الله(?: وبركاته)?)?|مرحبا(?:ً)?|مرحبتين|اهلا(?: وسهلا)?|أهلا(?: وسهلا)?|هاي|هلا|صباح الخير|مساء الخير|صباح النور|مساء النور|كيف حالك|كيفك|ازيك|إزيك|عامل ايه|عامل إيه|ايه الاخبار|إيه الأخبار|شكرا(?: جزيلا| لك| ليك)?|شكراً|متشكر|تسلم|تسلمي|ممتاز|تمام|حلو|جميل|ماشي|اوكي|أوكي|ok|okay|good|hi|hello|hey|thanks|thank you|بحبك|الحمد لله|يا رب|مع السلامة|سلام|تصبح على خير|الى اللقاء|إلى اللقاء)(?: يا (?:مدرب|اسطى|أسطى|صاحبي|باشا|غالي|معلم))?(?: (?:اليوم|النهارده|النهاردة|جدا|جدًا|كده|كدة|كلكم|كلكو))?$/i;
    if(plain.length<=45 && social.test(plain)) return {level:'minimal',label:'سريع جدًا'};
    if(q.length>400 || /(قارن|حلل|استنتج|خطط لي|ضع خطة|بالتفصيل|خطوة بخطوة|حل المشكلة|صحح الكود|دقق|راجع لي|اشرح لي بعمق)/i.test(q)) return {level:'high',label:'عميق'};
    return {level:null,label:'تلقائي'};
}
function updateAIThinkingButton(){
    const b=document.getElementById('aiThinkingBtn'); if(!b)return;
    b.disabled=!!aiRequestInProgress; b.title=aiRequestInProgress?'مستوى التفكير مقفول لحد ما المدرب يخلّص الرد':'مستوى التفكير (تلقائي: المدرب يقرر بنفسه على حسب صعوبة السؤال)';
    const labels={auto:'🧠 تفكير: تلقائي',on:'🧠 تفكير: عميق',off:'🧠 تفكير: متوقف'}; b.textContent=labels[aiThinkingPreference]||labels.auto;
}
function toggleAIThinkingPreference(){
    if(aiRequestInProgress) return;
    aiThinkingPreference = aiThinkingPreference==='auto' ? 'on' : (aiThinkingPreference==='on' ? 'off' : 'auto');
    try{localStorage.setItem('app_ai_thinking_preference',aiThinkingPreference)}catch(e){}
    updateAIThinkingButton();
}

function aiRequestNeedsTools(text) {
    const q = String(text || '').trim().toLowerCase();
    if (!q) return false;
    if (/(ملف|pdf|docx|xlsx|pptx|ورد|وورد|اكسل|إكسل|excel|word|بوربوينت|powerpoint|zip|دمج|قسّم|قسم الملف|حوّل|حول|صغّر|كبّر|دوّر|استخرج|فك الضغط|ضغط|csv|html|json|احسب|حساب|جدول|احترافي|منسق|منسّق|نسّق|نسق|مستند|سيرة ذاتية|شرايح|شرائح|slides)/i.test(q)) return true;
    return /(اعمل|ضيف|أضف|اضف|احذف|امسح|عدّل|عدل|غيّر|غير|حدّث|حدث|سجّل|سجل|اكتب|احفظ|افتح|اقفل|شغّل|شغل|وقف|ابدأ|ابدا|كمّل|كمل|أجّل|اجل|انقل|روح|خدني|اذهب|انتقل|مهمة|مهام|ملاحظة|ملاحظات|تصنيف|مؤقت|تايمر|تنبيه|منبه|تذكير|تقرير|تقارير|جدول|خطة|قرآن|سورة|آية|ايه|قارئ|صوت|تشغيل|ابحث|بحث|هات|وريني|جيب|صور|صورة|صمّم|صمم|ولّد|ولد|ارسم|توليد|navigate|image|search|فيديو|يوتيوب|youtube|play|stop|start|delete|create|update|edit)/i.test(q);
}

function aiConversationProfile(text) {
    const q = String(text || '').trim();
    // مفيش بوابة كلمات: كل رسالة بتتعامل معاملة كاملة (أدوات + تعليمات كاملة) والمساعد نفسه بيفهم القصد بأي لغة وصياغة ويقرر يستخدم أدوات ولا يرد على طول.
    const needsTools = true;
    const longContext = q.length > 220;
    // أسئلة الدردشة العادية لا تحتاج تاريخًا طويلًا؛ تقليل المدخلات يقلل زمن الاستجابة.
    // طلبات التنفيذ تظل بسياق أكبر حتى لا نخسر السياق اللازم للأدوات.
    return {
        needsTools,
        fastChat: !needsTools && !longContext,
        maxTurns: longContext ? (needsTools ? 28 : 8) : (needsTools ? 18 : 4)
    };
}

// تعليمات خفيفة جدًا لمسار الدردشة العادية. لا نرسل وصف كل قدرات التطبيق
// عندما يكون المستخدم فقط بيسأل أو بيتكلم، لأن ذلك يستهلك input tokens ويزيد زمن المعالجة.
// أمر ثابت: ممنوع ضغط أي حاجة داخل الشات (صور، رسائل، كروت، مرفقات، ملفات، نتائج بحث) — كل حاجة تتعرض وتتبعت وتتحفظ بجودتها وحجمها الأصلي.
const AI_NO_COMPRESSION = true;
const AI_NO_COMPRESSION_RULE = ' أمر ثابت وإلزامي: ممنوع ضغط أو تصغير أو تقليل جودة أو اقتطاع أي حاجة داخل الشات — لا الصور ولا المرفقات ولا الملفات ولا الرسائل ولا الكروت ولا نتائج البحث. ' +
    'اعرض كل حاجة كاملة وبنفس جودتها وأبعادها الأصلية، ولا تعيد صياغة كلام المستخدم أو تختصره أو تحذف منه جزء، ولا تقترح ولا تنفذ أي خطوة بتضغط حاجة داخل المحادثة.';

function buildAIFastChatSystemInstructionText() {
    const now = new Date();
    const dateTimeStr = now.toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) +
        ' — الساعة ' + now.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
    return 'إنت مساعد شخصي عربي. رد بالمصري، طبيعي ومباشر ومختصر. جاوب السؤال نفسه فورًا من غير مقدمات طويلة ومن غير شرح زائد إلا لو المستخدم طلب. لا تنفذ أدوات ولا تبحث في الإنترنت في مسار الدردشة السريعة. التاريخ والوقت الحاليان حسب جهاز المستخدم: ' + dateTimeStr + '.' + AI_NO_COMPRESSION_RULE + (typeof AIX_RULE === 'string' ? AIX_RULE : '');
}

async function runAIConversationTurn() {
    const currentText = aiChatHistory[aiChatHistory.length - 1]?.parts?.find(p => p.text)?.text || '';
    const profile = aiConversationProfile(currentText);
    const thinkingProfile = aiGetThinkingProfile(currentText);
    updateAIThinkingButton();
    // في الدردشة العادية نستخدم تعليمات صغيرة جدًا؛ مسار الأدوات يحتفظ بالتعليمات الكاملة.
    const systemInstructionText = profile.fastChat ? buildAIFastChatSystemInstructionText() : buildAISystemInstructionText();

    // السرعة: الكلام العادي يأخذ سياقًا أصغر ولا يحمل تعريفات الدوال كلها.
    let turnInput = buildBaseInteractionInput(profile.maxTurns);
    const aiAgentActive = profile.needsTools && !!(window.aiAgent && window.aiAgent.ok);
    if (aiAgentActive) { try { window.aiAgent.begin(currentText); } catch (e) {} }
    let tools = profile.needsTools ? buildAIInteractionTools(aiAgentActive ? window.aiAgent.names() : null) : [];
    const aiTurnLog = [];

    // لو الطلب كلام عادي، اعرض الرد لحظة بلحظة بمجرد وصول أول token.
    // ده هو الجزء الأهم عشان الإحساس بالسرعة يبقى مثل الشات الحديث بدل انتظار الرد كاملًا.
    let streamedBubble = null;
    let streamedText = '';
    const streamCallback = !profile.needsTools ? (delta) => {
        if (!streamedBubble) {
            hideAITypingIndicator();
            streamedBubble = appendAIBubble('bot', '', false);
        }
        streamedText += delta;
        aiPartialStreamText = streamedText;
        streamedBubble._rawText = streamedText;
        if (typeof aixStream === 'function') aixStream(streamedBubble, streamedText); else streamedBubble.innerHTML = linkifyAI(escapeHtmlAI(streamedText));
        const messagesEl = document.getElementById('aiChatMessages');
        if (messagesEl) messagesEl.scrollTop = messagesEl.scrollHeight;
    } : null;

    if (thinkingProfile.level === 'high') updateAITypingStatus(`🧠 بفكر في سؤالك...`);
    let response = await callGeminiAPI(turnInput, tools, systemInstructionText, 0, streamCallback, thinkingProfile.level);

    // ممكن يرجع أكتر من function call في نفس الرد، بننفذهم كلهم ونرجعلهم
    for (let aiPass = 0; aiPass < 2; aiPass++) {
    let safetyLoops = 0;
    while (response.functionCalls && response.functionCalls.length > 0 && safetyLoops < (window.AI_MAX_TOOL_ROUNDS || 10)) {
        safetyLoops++;
        // بنضيف خطوات رد الموديل (زي ما هي، من غير تعديل) لتاريخ الطلب الحالي —
        // مهم جدًا نبعتها بالظبط زي ما جالت عشان الـ signature بتاعة الـ thought تفضل صحيحة
        turnInput = turnInput.concat(response.rawSteps);

        // المستقل بيتنفذ مع بعض، والمعتمد على غيره ورا بعض (aiExecuteToolBatch)، والنتايج بترجع بنفس الترتيب
        const aiBatchResults = await aiExecuteToolBatch(response.functionCalls);
        for (let aiBi = 0; aiBi < response.functionCalls.length; aiBi++) {
            const fc = response.functionCalls[aiBi];
            const result = aiBatchResults[aiBi];
            aiTurnLog.push({ name: fc.name, ok: !(result && result.status === 'error'), hasFile: !!(result && (result.file || result.files)) });
            const imageInline = result && result.__imageInlineData;
            if (imageInline) delete result.__imageInlineData;
            // بعض الدوال (زي preview_pdf_pages) ممكن ترجع أكتر من صورة مرة واحدة —
            // مثلًا صور معاينة لأكتر من صفحة PDF متتالية
            const imageInlineList = (result && result.__imageInlineDataList) || null;
            if (imageInlineList) delete result.__imageInlineDataList;

            const resultContent = [{ type: 'text', text: JSON.stringify(result) }];
            // لو الدالة رجعت صورة (زي generate_image)، بنبعتها كجزء من نتيجة الدالة
            // مباشرة — الـ Interactions API بتدعم محتوى متعدد الوسائط جوه function_result
            if (imageInline && imageInline.data) {
                resultContent.push({ type: 'image', mime_type: imageInline.mimeType, data: imageInline.data });
            }
            if (Array.isArray(imageInlineList)) {
                imageInlineList.forEach(img => {
                    if (img && img.data) resultContent.push({ type: 'image', mime_type: img.mimeType, data: img.data });
                });
            }
            turnInput.push({ type: 'function_result', name: fc.name, call_id: fc.id, result: resultContent });
        }

        if (!peekActiveAIKeyContext().key) { return; }
        updateAITypingStatus('✍️ بجهّز الرد...');
        if (aiAgentActive) { try { tools = buildAIInteractionTools(window.aiAgent.names()); } catch (e) {} }
        response = await callGeminiAPI(turnInput, tools, systemInstructionText, 0, null, thinkingProfile.level);
    }

    // لو الموديل قال إنه عمل/عدّل ملف من غير ما أي أداة تنتج ملف فعلًا: نرجّعه مرة واحدة ينفّذ أو يصحّح كلامه
    if (aiPass === 0 && aiAgentActive && response.text && !(response.functionCalls && response.functionCalls.length) && window.aiAgent.claimsUnbacked && window.aiAgent.claimsUnbacked(response.text, aiTurnLog)) {
        turnInput = turnInput.concat(response.rawSteps || []);
        turnInput.push({ type: 'user_input', content: [{ type: 'text', text: window.aiAgent.nudgeText() }] });
        updateAITypingStatus('🔍 بتأكد إن الملف اتنفّذ فعلًا...');
        response = await callGeminiAPI(turnInput, tools, systemInstructionText, 0, null, thinkingProfile.level);
        continue;
    }
    break;
    }
    if (!response.text && response.functionCalls && response.functionCalls.length > 0) {
        const capMsg = 'وصلت لحد الخطوات المسموحة في الرد الواحد. اللي خلص اتنفّذ فعلًا، قولّي "كمّل" وأكمل من هنا.';
        aiChatHistory.push({ role: 'model', parts: [{ text: capMsg }] });
        appendAIBubble('bot', capMsg);
    }
    if (aiAgentActive && response.text && !(response.functionCalls && response.functionCalls.length) && window.aiAgent.claimsUnbacked && window.aiAgent.claimsUnbacked(response.text, aiTurnLog)) {
        response.text += '\n\n⚠️ تنبيه من التطبيق: مفيش ملف اتولّد فعلًا في الرد ده، رغم الكلام اللي فوق. اطلب منه ينفّذها تاني.';
    }
    if (response.text) {
        aiChatHistory.push({ role: 'model', parts: [{ text: response.text }] });
        // لو الرد اتعرض بالفعل streaming، ما نعملش فقاعة ثانية.
        if (!streamedBubble) appendAIBubble('bot', response.text);
        else if (typeof aixFinal === 'function') aixFinal(streamedBubble, response.text);
    }
}

async function callGeminiAPI(turnInput, tools, systemInstructionText, attempt, onTextDelta, thinkingLevel, contDepth, stall) {
    attempt = attempt || 0; contDepth = contDepth || 0; stall = stall || 0;

    // بنسحب مفتاح جديد من الدور مع كل محاولة (إلا لو فيه مرفقات مرفوعة مسبقًا بمفتاح معيّن).
    const ctx = (attempt === 0 && aiPreferredKeyCtx(turnInput)) || consumeActiveAIKeyContext();
    if (!ctx.key) {
        throw new Error('Gemini API error (429): كل المفاتيح المتاحة (الافتراضية أو الشخصي) استهلكت حصتها اليومية دلوقتي');
    }

    // مهم: لو المساعد في مسار إجابة نصية عادي، بنستخدم SSE streaming.
    // كده أول جزء من الإجابة يظهر فور وصوله بدل ما نستنى res.json() لحد ما الرد كله يخلص.
    const shouldStream = typeof onTextDelta === 'function';
    const resolved = aiResolveFileRefs(turnInput, ctx);
    const requestBody = {
        model: window.__aiModelOverride || AI_MODEL,
        store: false,
        input: resolved.input,
        tools: tools,
        system_instruction: systemInstructionText
    };
    // الدردشة العادية: أقل مستوى تفكير ممكن مع streaming وبدون أدوات.
    // الطلبات التي تحتاج أدوات لا تتغير في سلوكها.
    if (shouldStream) requestBody.stream = true;
    // مستوى التفكير بيتطبق على كل طلبات الشات (العادي وطلبات الأدوات)، مش بس الدردشة المتدفقة
    if (thinkingLevel && (!window.__aiModelOverride || /^gemini-3/.test(window.__aiModelOverride))) requestBody.generation_config = { thinking_level: thinkingLevel };

    const res = await fetch(AI_INTERACTIONS_URL, {
        method: 'POST',
        headers: Object.assign({
            'Content-Type': 'application/json',
            'Accept': shouldStream ? 'text/event-stream' : 'application/json',
            'x-goog-api-key': ctx.key
        }, contDepth && ctx.isDefault ? { 'X-Gw-Avoid': '1' } : {}),  // كمّلنا بعد قطع: البوابة تعدّي على المفتاح اللي وقع وتروح للي بعده
        body: JSON.stringify(requestBody),
        signal: aiCurrentAbort ? aiCurrentAbort.signal : undefined
    });
    // السيرفر رد = الصور اتبعتت واستلمها المساعد، فنشيل دايرة الرفع من على الصور
    aiClearSendingOverlays();

    // لو رفضوا الـ URI (ملف اتمسح/مفتاح مختلف/شكل مش مدعوم): نعيد الطلب مرة واحدة بالداتا نفسها
    if (!res.ok && resolved.usedUris && [400, 403, 404].includes(res.status) && !aiForceInlineFiles && !(window.aiGwStop && window.aiGwStop(res))) {
        aiForceInlineFiles = true;
        try { return await callGeminiAPI(turnInput, tools, systemInstructionText, attempt, onTextDelta, thinkingLevel); }
        finally { aiForceInlineFiles = false; }
    }

    if (!res.ok) {
        let detail = '';
        let errJson = null;
        try { errJson = await res.json(); detail = errJson?.error?.message || ''; } catch (e) {}

        if (window.aiGwStop && window.aiGwStop(res)) { throw new Error(window.aiGwMessage(res)); } // رفض من البوابة نفسها (حد يومي/حظر/إيقاف/كل المفاتيح فشلت): من غير دوران ولا تعليم مفتاح

        if ((res.status === 401 || res.status === 403) && ctx.isDefault && ctx.index !== -1) {
            markDefaultKeyExhaustedToday(ctx.index);
            if (attempt < AI_DEFAULT_KEYS_B64.length - 1) {
                return callGeminiAPI(turnInput, tools, systemInstructionText, attempt + 1, onTextDelta, thinkingLevel);
            }
            throw new Error('Gemini API access denied: كل مفاتيح Gemini الافتراضية المتاحة تم رفض الوصول إليها. غالبًا مشروع/مشروعات المفاتيح موقوفة أو غير مسموح لها باستخدام Gemini API. أضف مفتاح Gemini شخصي صالح من إعدادات المساعد.');
        }

        if (res.status === 429) {
            const detailText = JSON.stringify(errJson || {}).toLowerCase();
            const looksLikeDailyLimit = detailText.includes('perday') || detailText.includes('daily');
            if (ctx.isDefault && ctx.index !== -1) {
                if (looksLikeDailyLimit && !window.__aiModelOverride) markDefaultKeyExhaustedToday(ctx.index);
                if (attempt < 1) {
                    return callGeminiAPI(turnInput, tools, systemInstructionText, attempt + 1, onTextDelta, thinkingLevel);
                }
            } else if (attempt < 2) {
                await new Promise(r => setTimeout(r, 2500 * (attempt + 1)));
                return callGeminiAPI(turnInput, tools, systemInstructionText, attempt + 1, onTextDelta, thinkingLevel);
            }
        }
        throw new Error(`Gemini API error (${res.status}): ${detail}`);
    }

    bumpAIUsageCount(ctx);

    // المسار القديم غير المتدفق يفضل موجودًا لأي استدعاء داخلي لا يحتاج عرضًا لحظيًا.
    if (!shouldStream) {
        const data = await res.json();
        const steps = data.steps || [];
        const functionCalls = steps.filter(s => s.type === 'function_call').map(s => ({
            name: s.name,
            args: s.arguments || {},
            id: s.id
        }));
        const { text, sources } = extractInteractionOutput(steps);
        return { functionCalls, text, sources, rawSteps: steps };
    }

    if (!res.body) throw new Error('Gemini streaming غير متاح في المتصفح الحالي.');

    const reader = res.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let text = '';
    let sources = [];
    const stepsByIndex = new Map();
    const functionCallsByIndex = new Map();
    let completed = false;
    let gwStreamBroke = false;

    const handleEvent = (payload) => {
        if (!payload) return;
        let event;
        try { event = JSON.parse(payload); } catch (e) { return; }
        const idx = Number.isFinite(event.index) ? event.index : null;
        const type = event.event_type || event.type || '';

        if (type === 'step.start' && event.step) {
            const step = JSON.parse(JSON.stringify(event.step));
            if (idx !== null) stepsByIndex.set(idx, step);
            if (step.type === 'function_call') {
                functionCallsByIndex.set(idx ?? functionCallsByIndex.size, {
                    name: step.name,
                    args: step.arguments || {},
                    id: step.id
                });
            }
            return;
        }

        if (type === 'step.delta' && event.delta) {
            const d = event.delta;
            const step = idx !== null ? stepsByIndex.get(idx) : null;
            if (d.type === 'text' && d.text) {
                text += d.text;
                onTextDelta(d.text);
            } else if (d.type === 'arguments' && idx !== null) {
                const fc = functionCallsByIndex.get(idx) || { name: step?.name || '', args: {}, id: step?.id };
                const partial = d.partial_arguments || d.text || '';
                fc._argsText = (fc._argsText || '') + partial;
                try { fc.args = JSON.parse(fc._argsText); } catch (e) {}
                functionCallsByIndex.set(idx, fc);
            } else if (step && d.type === 'thought_signature') {
                step.signature = d.signature || step.signature || '';
            }
            return;
        }

        if (type === 'error' || (!type && event.error)) { gwStreamBroke = true; completed = true; return; }  // الحصة/المفتاح وقع في نص البث

        if (type === 'interaction.completed') {
            completed = true;
            const usage = event.interaction?.usage;
            return;
        }
    };

    while (!completed) {
        let rr;
        try { rr = await reader.read(); }
        catch (e) { if (e && e.name === 'AbortError') throw e; gwStreamBroke = true; break; }  // انقطع البث في النص (غير إيقاف المستخدم)
        const { value, done } = rr;
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const blocks = buffer.split(/\r?\n\r?\n/);
        buffer = blocks.pop() || '';
        for (const block of blocks) {
            const dataLines = block.split(/\r?\n/).filter(line => line.startsWith('data:'));
            if (!dataLines.length) continue;
            const payload = dataLines.map(line => line.slice(5).trimStart()).join('\n');
            if (payload === '[DONE]') { completed = true; continue; }
            handleEvent(payload);
        }
    }

    if (buffer.trim()) {
        const dataLines = buffer.split(/\r?\n/).filter(line => line.startsWith('data:'));
        if (dataLines.length) {
            const payload = dataLines.map(line => line.slice(5).trimStart()).join('\n');
            if (payload !== '[DONE]') handleEvent(payload);
        }
    }

    // البث وقع في النص (المفتاح خلص أو الاتصال قطع): بنكمّل بالمفتاح اللي بعده من نفس نقطة الوقوف بدل ما نبدأ من الأول
    // (مش بنكمّل لو بدأ استدعاء أداة، لأن الأداة نصف المكتوبة مينفعش تتكمّل)
    if (gwStreamBroke && functionCallsByIndex.size === 0 && contDepth < 40 && !(aiCurrentAbort && aiCurrentAbort.signal && aiCurrentAbort.signal.aborted)) {
        if (!text && stall >= 2) throw new Error('Gemini stream error: البث بيتقطع قبل ما يطلع أي نص');
        const nextInput = text
            ? turnInput.concat([
                { type: 'model_output', content: [{ type: 'text', text: text }] },
                { type: 'user_input', content: [{ type: 'text', text: 'كمّل ردك من نفس النقطة بالظبط اللي وقفت عندها. ما تكررش أي حاجة اتكتبت، وما تبدأش بمقدمة أو اعتذار، وكمّل بنفس اللغة والتنسيق (لو كنت جوه كتلة كود كمّل جواها).' }] }
            ])
            : turnInput;
        const more = await callGeminiAPI(nextInput, tools, systemInstructionText, 1, onTextDelta, thinkingLevel, contDepth + 1, text ? 0 : stall + 1);
        return Object.assign({}, more, { text: text + (more.text || '') });
    }

    const steps = Array.from(stepsByIndex.entries()).sort((a,b) => a[0]-b[0]).map(([,step]) => step);
    const functionCalls = Array.from(functionCallsByIndex.values()).map(fc => ({
        name: fc.name,
        args: fc.args || {},
        id: fc.id
    }));
    const extracted = extractInteractionOutput(steps);
    if (!text && extracted.text) text = extracted.text;
    sources = extracted.sources;
    return { functionCalls, text, sources, rawSteps: steps };
}

// ============================================================
// حفظ المحادثة: النصوص في localStorage، وكل مرفق (صورة / PDF / صوت) بيتحفظ كامل وبجودته
// الأصلية في IndexedDB (مفتاحه بصمة المحتوى، فنفس الملف مايتخزنش مرتين). في localStorage
// بيتحط بس مرجع خفيف {imageRef}. وعند فتح المحادثة تاني المرفقات بترجع زي ما هي.
// ============================================================
var AI_HISTORY_MAX_TURNS = 400;
var aiStoredAttachmentIds = new Set();   // مرفقات اتأكدنا إنها اتخزنت في IndexedDB
var aiPartRefIdCache = new WeakMap();
var aiPersistSeq = 0;

function aiAttachmentRefId(part) {
    let id = aiPartRefIdCache.get(part);
    if (id) return id;
    const d = part.inlineData.data || '';
    let h1 = 2166136261, h2 = 5381;
    for (let i = 0; i < d.length; i++) {
        const c = d.charCodeAt(i);
        h1 = Math.imul(h1 ^ c, 16777619);
        h2 = ((h2 << 5) + h2 + c) | 0;
    }
    id = 'att_' + d.length + '_' + (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36);
    aiPartRefIdCache.set(part, id);
    return id;
}

function aiBuildStoredHistory(allowInlineFallback) {
    const unstored = [];
    const mediaTurnIdx = [];
    aiChatHistory.forEach((turn, idx) => {
        if ((turn.parts || []).some(p => p && p.inlineData && p.inlineData.data && !aiStoredAttachmentIds.has(aiAttachmentRefId(p)))) mediaTurnIdx.push(idx);
    });
    const keepInline = allowInlineFallback ? new Set(mediaTurnIdx.slice(-5)) : new Set();
    const out = aiChatHistory.map((turn, idx) => ({
        role: turn.role,
        parts: (turn.parts || []).map(p => {
            if (!p || !p.inlineData || !p.inlineData.data) return p;
            const id = aiAttachmentRefId(p);
            if (aiStoredAttachmentIds.has(id)) {
                const ref = { imageRef: id, mimeType: p.inlineData.mimeType };
                if (p.fileName) ref.fileName = p.fileName;
                if (p.fileRef) ref.fileRef = p.fileRef;
                if (p.extract) ref.extract = p.extract;
                return ref;
            }
            unstored.push({ id, part: p });
            return keepInline.has(idx) ? p : { text: '[📎 صورة سابقة]' };
        })
    }));
    aiChatHistory.forEach((t, i) => { if (t && out[i]) { if (t.ui && t.ui.length) out[i].ui = t.ui; if (t.note) out[i].note = t.note; if (t.voice) out[i].voice = true; if (t.quiet) out[i].quiet = true; } });
    return { out, unstored };
}

function aiWriteHistoryToLocalStorage(allowInlineFallback) {
    for (;;) {
        const { out, unstored } = aiBuildStoredHistory(allowInlineFallback);
        try { localStorage.setItem('app_ai_chat_history', JSON.stringify(out)); return unstored; }
        catch (e) {
            if (allowInlineFallback) { allowInlineFallback = false; continue; }          // نشيل الصور المضمّنة الأول
            if (aiChatHistory.length > 20) { aiChatHistory = aiChatHistory.slice(Math.ceil(aiChatHistory.length * 0.1)); continue; } // المساحة ناقصة: نشيل أقدم 10% بدل ما نمسح كل حاجة
            try { localStorage.removeItem('app_ai_chat_history'); } catch (e3) {}
            return unstored;
        }
    }
}

function persistAIChatState() {
    aiChatHistory = aiChatHistory.slice(-AI_HISTORY_MAX_TURNS);
    // المرحلة 1 (فورية): نحفظ النصوص دلوقتي. المرفقات اللي لسه ما اتخزنتش بتتحط مضمّنة مؤقتًا.
    const unstored = aiWriteHistoryToLocalStorage(true);
    if (!unstored.length) return;
    // المرحلة 2 (بالخلفية): نخزن المرفقات الجديدة في IndexedDB، ولما تخلص نستبدلها بمراجع خفيفة.
    const seq = ++aiPersistSeq;
    const uniq = new Map();
    unstored.forEach(u => uniq.set(u.id, u.part));
    (async () => {
        let allOk = true;
        for (const [id, part] of uniq) {
            try {
                await saveAIChatImageToDB('data:' + part.inlineData.mimeType + ';base64,' + part.inlineData.data, id);
                aiStoredAttachmentIds.add(id);
            } catch (e) { allOk = false; }
        }
        if (seq === aiPersistSeq || uniq.size) aiWriteHistoryToLocalStorage(!allOk);
    })();
}

// بيرجّع المرفقات من IndexedDB لأي رسالة محفوظة بمرجع (بيعدّل نفس الكائنات مكانها)
function aiHistoryNeedsHydration() {
    return aiChatHistory.some(t => (t.parts || []).some(p => p && p.imageRef));
}
async function hydrateAIChatHistory() {
    for (const turn of aiChatHistory) {
        for (const part of (turn.parts || [])) {
            if (!part || !part.imageRef) continue;
            const refId = part.imageRef;
            let dataUrl = null;
            try { dataUrl = await loadAIChatImageFromDB(refId); } catch (e) {}
            const m = dataUrl && /^data:([^;]+);base64,([\s\S]+)$/.exec(dataUrl);
            delete part.imageRef;
            if (m) {
                part.inlineData = { mimeType: m[1], data: m[2] };
                delete part.mimeType;
                aiStoredAttachmentIds.add(refId);
            } else {
                part.text = part.fileName ? ('[📎 ' + part.fileName + ' — مش متاح على الجهاز ده]') : '[📎 المرفق ده مش متاح على الجهاز ده]';
            }
        }
    }
}
var aiHydratingHistory = false;

// ============================================================
// مكالمة صوتية حقيقية مع المساعد — Gemini Live API عن طريق WebSocket مستمر
// ============================================================
// بنبني نص تعليمات إضافي خاص بوضع المكالمة فوق النص المشترك (buildAISystemInstructionText)
// عشان الردود تتناسب مع الكلام المسموع (قصيرة جدًا، من غير رموز أو تنسيق أو تعداد نقطي)
function buildAILiveSystemInstructionText() {
    return buildAISystemInstructionText() +
        ' ملحوظة مهمة: إنت دلوقتي في مكالمة صوتية حقيقية مش شات كتابي. ردودك لازم تكون قصيرة جدًا ' +
        '(جملة أو جملتين) ومباشرة وطبيعية زي ما لو كنت بتتكلم مع حد على التليفون، من غير أي رموز ' +
        '(إيموجي) أو نجوم أو تعداد نقطي أو تنسيق مارك داون، لأن اللي بيتقال هيتحول صوت فعليًا. ' +
        'قواعد منع التكرار: ما تقولش نفس الجملة أو نفس التأكيد مرتين في نفس الرد. لو هتنفّذ دالة ما تقولش قبلها غير كلمة قصيرة جدًا أو اسكت، وبعد التنفيذ قول تأكيد واحد قصير من غير ما تعيد اللي قلته. ' +
        'لو اللي سمعته هو نفس كلامك اللي لسه قايله (صدى من السماعة) أو مفيش كلام واضح، تجاهله ومترُدّش عليه. ما تعيدش التحية أو المقدمة بعد أول رد، وما ترجعش تكرر إجابة سابقة إلا لو المستخدم طلب ده صراحة.';
}

