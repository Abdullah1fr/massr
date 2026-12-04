/* pages/more/ai-coach/actions/nav-and-flags.js — سجل الأفعال المركزي (Action Registry) — "تحكم كامل" لمساعد الذكاء الاصطناعي الفكرة: بدل ما نكتب أداة Gemini يد */
// ============================================================
// سجل الأفعال المركزي (Action Registry) — "تحكم كامل" لمساعد الذكاء الاصطناعي
// ============================================================
// الفكرة: بدل ما نكتب أداة Gemini يدوي واحدة واحدة، كل فعل متاح في التطبيق (تاسك،
// مؤقت، ملاحظة، تصنيف، تقرير، تنقل...) بيتسجل مرة واحدة هنا في كائن واحد (APP_ACTIONS).
// AI_TOOLS_DECLARATION (اللي بتتبعت لـ Gemini) بيتولد تلقائيًا من مفاتيح الكائن ده،
// وتنفيذ أي استدعاء بييجي من Gemini بيدور على handler بتاعه هنا وينفذه — يعني أي فعل
// جديد يتضاف هنا بعد كده (لأي ميزة جديدة في التطبيق) يدخل تلقائيًا تحت تحكم المساعد
// من غير ما نلمس منطق الشات أو الـ prompt أو executeAIFunctionCall تاني.
//
// قرارات أمان اتاخدت بالتنسيق مع صاحب التطبيق:
// 1) الأفعال الحساسة لكن المحدودة النطاق (حذف مهمة/ملاحظة/تصنيف واحد) بتتنفذ على طول
//    من غير خطوة تأكيد إضافية — بنفس أسلوب delete_task الأصلي.
// 2) الإعدادات شديدة الحساسية (كلمة مرور قفل التطبيق/البصمة، حساب الإيميل، النسخ
//    الاحتياطي المحلي والسحابي) — الذكاء الاصطناعي *ممنوع* يتحكم فيها أو يغيّرها خالص.
//    أقصى حاجة يقدر يعملها إنه يودي المستخدم للمكان ده بالظبط (تنقل + هايلايت) ويشرحله
//    الخطوات اللي يعملها بنفسه. مفيش أي APP_ACTIONS handler بيغيّر القفل أو الحساب أو
//    ينفذ استيراد/تصدير نسخة احتياطية — دي مقصوده عمدًا برة الـ registry كله.
// 3) التنقل لمودال (زي مودال التصنيفات) بيفتح المودال تلقائي، مش بس يوديك للتاب.
// ============================================================

// -------- قائمة وجهات التنقل المعروفة (nav.go_to) --------
// كل وجهة إما تاب كامل، أو هايلايت لعنصر جوه تاب، أو فتح مودال مباشرة، أو (للإعدادات
// شديدة الحساسية بس) هايلايت + تعليمات نصية للمستخدم من غير أي تنفيذ فعلي.
const NAV_TARGETS = {
    'tasks': { label: 'قسم المهام', run: () => switchTab('tasks') },
    'timer': { label: 'قسم المؤقت', run: () => switchTab('timer') },
    'notes': { label: 'قسم الملاحظات', run: () => switchTab('notes') },
    'analytics': { label: 'قسم التقارير والإحصائيات', run: () => switchTab('analytics') },
    'ai-assistant': { label: 'قسم المساعد الذكي', run: () => switchTab('ai-assistant') },
    'more': { label: 'قسم المزيد', run: () => switchTab('more') },
    'smart-compass': { label: 'البوصلة الذكية', run: () => switchTab('matrix') },
    'weekly-calendar': { label: 'خطط أسبوعك على مدار السنة', run: () => switchTab('weekgrid') },
    'exports': { label: 'قسم التصدير', run: () => switchTab('exports') },
    'alarms': { label: 'قسم التنبيهات (المنبّهات)', run: () => switchTab('alarms') },
    'task-tables': { label: 'قسم جدول المهام', run: () => switchTab('taskTable') },
    'repeat-setting': { label: 'إعداد تكرار المهمة', run: () => goToRepeatSetting() },
    'subtask-example': { label: 'مثال المهام الفرعية', run: () => goToSubtaskExample() },
    'weekly-stats': { label: 'إحصائيات الأسبوع', run: () => goToWeeklyStats() },
    'badges': {
        label: 'الشارات والإنجازات',
        run: () => { switchTab('analytics'); setTimeout(() => { const el = document.getElementById('badgesGrid'); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); flashHighlight(el); } }, 120); }
    },
    'categories-modal': { label: 'مودال التصنيفات', run: () => openCategoryModal() },
    'postponed-tasks-modal': { label: 'مودال المهام المؤجلة', run: () => openPostponedTasksModal() },
    'daily-goal-modal': { label: 'مودال الهدف اليومي', run: () => openDailyGoalModal() },
    'settings-modal': { label: 'مودال الإعدادات', run: () => openSettingsModal() },
    'sync-modal': { label: 'مودال نقل البيانات بين جهازين', run: () => openSyncModal() },

    // ---- إعدادات شديدة الحساسية: هايلايت + تعليمات بس، ممنوع أي تنفيذ فعلي ----
    'app-lock-settings': {
        label: 'إعداد قفل التطبيق بكلمة المرور', sensitive: true,
        run: () => { openSettingsModal(); setTimeout(() => { const el = document.getElementById('appLockSettingsSection'); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); flashHighlight(el); } }, 150); },
        instructions: 'وديت المستخدم لقسم "قفل التطبيق بكلمة مرور" جوه الإعدادات وعملت له هايلايت عليه. اشرحله بس إزاي يفعّل القفل أو يغيّر كلمة المرور بنفسه من هنا (زرار "تفعيل القفل" ثم كتابة كلمة مرور جديدة، أو زرار "تغيير كلمة المرور" لو مفعّل بالفعل). ملحوظة: هيلاقي تحت كمان قسم "قفل ببصمة الإصبع" — ده ظاهر دايمًا، ولو جهازه فيه بصمة مسجلة فعليًا هيتفعّل عادي، ولو مفيش هيظهرله تنبيه إن جهازه مفيهوش مستشعر بصمة. متقولش إنك غيّرت أو هتغيّر كلمة المرور بنفسك — إنت مينفعش تلمس الإعداد ده خالص، بس توديه له وتوضحله الخطوات.'
    },
    'email-account-settings': {
        label: 'إعداد حساب الإيميل والمزامنة السحابية', sensitive: true,
        run: () => { openSettingsModal(); setTimeout(() => { const el = document.getElementById('emailAccountSection'); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); flashHighlight(el); } }, 150); },
        instructions: 'وديت المستخدم لقسم "حساب المستخدم بالإيميل" جوه الإعدادات وعملت له هايلايت عليه. اشرحله إزاي يسجل دخول أو ينشئ حساب أو يسجل خروج بنفسه من الأزرار الموجودة هناك. متقولش إنك سجلت دخول أو غيّرت الحساب بنفسك — إنت مينفعش تلمس الإعداد ده خالص.'
    },
    'cloud-backup-settings': {
        label: 'إعداد النسخة الاحتياطية السحابية (جوجل درايف)', sensitive: true,
        run: () => { openSettingsModal(); setTimeout(() => { const el = document.getElementById('gdriveBackupSettingsSection'); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); flashHighlight(el); } }, 150); },
        instructions: 'وديت المستخدم لقسم "نسخة احتياطية سحابية على جوجل درايف" جوه الإعدادات وعملت له هايلايت عليه. اشرحله إنه يضغط زرار "فتح النسخ الاحتياطي" ويربط حسابه بنفسه. متقولش إنك ربطت أو غيّرت أي حساب بنفسك — إنت مينفعش تلمس الإعداد ده خالص.'
    },
    'local-backup-settings': {
        label: 'إعداد النسخة الاحتياطية المحلية (تصدير/استيراد)', sensitive: true,
        run: () => { openSettingsModal(); setTimeout(() => { const el = document.getElementById('localBackupSettingsSection'); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); flashHighlight(el); } }, 150); },
        instructions: 'وديت المستخدم لقسم "النسخة الاحتياطية" جوه الإعدادات وعملت له هايلايت عليه. اشرحله إزاي يصدّر أو يستورد نسخة احتياطية بنفسه من الزراير الموجودة هناك، ونبّهه إن استيراد نسخة بيستبدل كل بياناته الحالية فلازم يكون متأكد قبل ما يعمل كده. متقولش إنك صدّرت أو استوردت أي نسخة بنفسك — إنت مينفعش تلمس الإعداد ده خالص.'
    }
};

// -------- سجل الأفعال المركزي --------
// ===== الإيموجي والأعلام: تحويل اسم الدولة لعلمها + قص أول إيموجي كوحدة + رسم العلم كصورة لو الجهاز مش بيرسمه =====
const AI_COUNTRY_ISO = {
  'امريكا':'US','أمريكا':'US','الولايات المتحدة':'US','امريكا الشمالية':'US','usa':'US','america':'US','united states':'US',
  'مصر':'EG','egypt':'EG','السعودية':'SA','المملكة العربية السعودية':'SA','saudi':'SA','الامارات':'AE','الإمارات':'AE','uae':'AE',
  'الكويت':'KW','قطر':'QA','البحرين':'BH','عمان':'OM','سلطنة عمان':'OM','الاردن':'JO','الأردن':'JO','لبنان':'LB','سوريا':'SY','سورية':'SY',
  'العراق':'IQ','فلسطين':'PS','اليمن':'YE','ليبيا':'LY','تونس':'TN','الجزائر':'DZ','المغرب':'MA','السودان':'SD','الصومال':'SO','موريتانيا':'MR','جيبوتي':'DJ','جزر القمر':'KM',
  'تركيا':'TR','ايران':'IR','إيران':'IR','باكستان':'PK','الهند':'IN','افغانستان':'AF','أفغانستان':'AF','اندونيسيا':'ID','إندونيسيا':'ID','ماليزيا':'MY','بنجلاديش':'BD',
  'بريطانيا':'GB','انجلترا':'GB','إنجلترا':'GB','المملكة المتحدة':'GB','uk':'GB','فرنسا':'FR','المانيا':'DE','ألمانيا':'DE','ايطاليا':'IT','إيطاليا':'IT','اسبانيا':'ES','إسبانيا':'ES',
  'البرتغال':'PT','هولندا':'NL','بلجيكا':'BE','سويسرا':'CH','النمسا':'AT','السويد':'SE','النرويج':'NO','الدنمارك':'DK','فنلندا':'FI','ايرلندا':'IE','إيرلندا':'IE','اليونان':'GR','بولندا':'PL',
  'روسيا':'RU','اوكرانيا':'UA','أوكرانيا':'UA','الصين':'CN','اليابان':'JP','كوريا الجنوبية':'KR','كوريا':'KR','كوريا الشمالية':'KP','كندا':'CA','المكسيك':'MX','البرازيل':'BR','الارجنتين':'AR','الأرجنتين':'AR',
  'استراليا':'AU','أستراليا':'AU','نيوزيلندا':'NZ','جنوب افريقيا':'ZA','جنوب أفريقيا':'ZA','نيجيريا':'NG','اثيوبيا':'ET','إثيوبيا':'ET','كينيا':'KE','تنزانيا':'TZ','اوغندا':'UG','أوغندا':'UG','السنغال':'SN','غانا':'GH',
  'تايلاند':'TH','فيتنام':'VN','الفلبين':'PH','سنغافورة':'SG','كوبا':'CU','كولومبيا':'CO','تشيلي':'CL','فنزويلا':'VE','البيرو':'PE','اسرائيل':'IL'
};
function aiFlagFromIso(iso) {
  const c = String(iso || '').toUpperCase();
  if (!/^[A-Z]{2}$/.test(c)) return '';
  return String.fromCodePoint(0x1F1E6 + c.charCodeAt(0) - 65, 0x1F1E6 + c.charCodeAt(1) - 65);
}
function aiGraphemes(str) {
  const t = String(str || '');
  try { if (typeof Intl !== 'undefined' && Intl.Segmenter) return Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(t), x => x.segment); } catch (e) {}
  return Array.from(t);
}
const AI_EMOJI_RE = /\p{Extended_Pictographic}|[\u{1F1E6}-\u{1F1FF}]|^[0-9#*]\uFE0F?\u20E3/u;
// بيرجّع أول إيموجي كامل (تركيبات ZWJ / ألوان بشرة / أعلام / keycap) من أي مدخل: إيموجي، حرفين ISO، أو اسم دولة
function aiNormalizeEmoji(value) {
  const raw = String(value == null ? '' : value).trim();
  if (!raw) return '';
  const g = aiGraphemes(raw).find(x => AI_EMOJI_RE.test(x));
  if (g) return g;
  const low = raw.toLowerCase().replace(/^علم\s+/, '').replace(/^دولة\s+/, '').trim();
  if (AI_COUNTRY_ISO[low]) return aiFlagFromIso(AI_COUNTRY_ISO[low]);
  if (/^[A-Za-z]{2}$/.test(raw)) return aiFlagFromIso(raw);
  return '';
}
function aiStartsWithEmoji(text) {
  const g = aiGraphemes(String(text || '').trim())[0];
  return !!(g && AI_EMOJI_RE.test(g));
}
function aiStripLeadingEmoji(text) {
  const t = String(text || '').trim();
  if (!aiStartsWithEmoji(t)) return t;
  const first = aiGraphemes(t)[0];
  return t.slice(first.length).trim();
}
let _aiFlagSupport = null;
function aiFlagsSupported() {
  if (_aiFlagSupport !== null) return _aiFlagSupport;
  try {
    const c = document.createElement('canvas'); c.width = 40; c.height = 20;
    const x = c.getContext('2d'); x.font = '16px sans-serif'; x.textBaseline = 'top';
    const w1 = x.measureText('\u{1F1FA}\u{1F1F8}').width, w2 = x.measureText('\u{1F1FA}').width + x.measureText('\u{1F1F8}').width;
    _aiFlagSupport = Math.abs(w1 - w2) > 1;
  } catch (e) { _aiFlagSupport = true; }
  return _aiFlagSupport;
}
// بياخد HTML جاهز (بعد escapeHtml) ويبدّل الأعلام بصور SVG لو الخط مبيرسمهاش. لو الصورة فشلت (أوفلاين) بترجع للحروف
function aiFlagHtml(html) {
  const h = String(html == null ? '' : html);
  if (aiFlagsSupported() || !/[\u{1F1E6}-\u{1F1FF}]/u.test(h)) return h;
  return h.replace(/([\u{1F1E6}-\u{1F1FF}])([\u{1F1E6}-\u{1F1FF}])/gu, (m, a, b) => {
    const code = [a, b].map(ch => ch.codePointAt(0).toString(16)).join('-');
    return '<img class="ai-flag-img" alt="' + m + '" src="https://cdn.jsdelivr.net/gh/jdecked/twemoji@15.1.0/assets/svg/' + code + '.svg" style="height:1.1em;width:1.4em;vertical-align:-0.2em;object-fit:contain;" onerror="this.replaceWith(document.createTextNode(this.alt))">';
  });
}

// بيلاقي التصنيف الفعلي من اسم المستخدم حتى لو الاسم المخزّن فيه إيموجي ("🕌 الصلاة") والمستخدم قال "الصلاة"
function aiResolveCategory(input) {
    const raw = String(input == null ? '' : input).trim();
    if (!raw) return null;
    if (categories.includes(raw)) return raw;
    const key = c => aiNormAr(aiStripLeadingEmoji(c));
    const k = key(raw);
    if (!k) return null;
    let hit = categories.find(c => key(c) === k);
    if (hit) return hit;
    const part = categories.filter(c => key(c).includes(k) || (key(c).length >= 3 && k.includes(key(c))));
    return part.length === 1 ? part[0] : null;
}
function aiTaskTitleWithEmoji(title, emoji) {
  const e = aiNormalizeEmoji(emoji);
  const t = String(title || '').trim();
  if (!e) return t;
  return e + ' ' + aiStripLeadingEmoji(t);
}
const AI_CATEGORY_EMOJI_HINTS = [
  [/دراس|مذاكر|مدرس|جامع|امتحان|كورس|تعلم/, '📚'], [/شغل|عمل|وظيف|مشروع|عميل/, '💼'], [/رياض|جيم|تمرين|لياق/, '🏋️'],
  [/بيت|منزل|منزلي|شقه|شقة/, '🏠'], [/صح|طب|دوا|دكتور/, '❤️'], [/تسوق|شراء|مشتريات|سوق/, '🛒'], [/فلوس|مال|ميزاني|حساب|مصروف/, '💰'],
  [/سفر|رحل/, '✈️'], [/عائل|اسر|أسر|اهل|أهل/, '👨‍👩‍👧'], [/اصدقا|أصدقا|صحاب|اجتماع/, '👥'], [/قرآن|قران|صلا|دين|ذكر/, '📖'],
  [/برمج|كود|تطوير|تقني|موبايل|تطبيق/, '💻'], [/ترفي|العاب|ألعاب|فيلم|مسلسل/, '🎮'], [/طبخ|اكل|أكل|مطبخ/, '🍳'], [/قراء|كتاب/, '📕'], [/مهم|عاجل|ضروري/, '⭐']
];
function aiPickCategoryEmoji(name) {
  const n = String(name || '');
  for (const [re, em] of AI_CATEGORY_EMOJI_HINTS) if (re.test(n)) return em;
  return '📁';
}
// ===== أدوات مساعدة للمهمة 1: حل أسماء السور والقراء من البيانات الفعلية داخل التطبيق =====
function quranAiNormalizeName(value) {
    return String(value || '')
        .trim()
        .toLowerCase()
        .replace(/[ًٌٍَُِّْـ]/g, '')
        .replace(/[أإآٱ]/g, 'ا')
        .replace(/ة/g, 'ه')
        .replace(/ى/g, 'ي')
        .replace(/الشيخ|الشيخه|الشيخ\s+/g, '')
        .replace(/القارئ|قارئ\s+/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}

function quranResolveSurahNumber(value) {
    const raw = String(value ?? '').trim();
    if (/^\d{1,3}$/.test(raw)) {
        const n = Number(raw);
        return n >= 1 && n <= 114 ? n : null;
    }
    // توحيد الاسم: شيل "سورة" و"ال" والهمزات المنفصلة، عشان "الإخلاص" و"اخلاص" و"سورة الاخلاص" يطلعوا نفس الشكل
    const strip = x => quranAiNormalizeName(x).replace(/^سوره\s+/, '').replace(/^ال\s*/, '').replace(/[ءئؤ]/g, '').replace(/^al[-\s]*/, '').replace(/[-\s]/g, '').trim();
    const q = strip(raw);
    if (!q) return null;
    const items = [];
    for (let n = 1; n <= 114; n++) {
        const sd = QURAN_OFFLINE_DATA[String(n)];
        if (!sd) continue;
        items.push({ n, ar: strip(sd.name), en: strip(sd.en) });
    }
    // أسماء تانية معروفة لنفس السورة
    const aliases = { 'براه': 9, 'فاتحهالكتاب': 1, 'امالكتاب': 1, 'امالقران': 1, 'مجادله': 58, 'غافر': 40, 'ملائكه': 35 };
    if (aliases[q]) return aliases[q];
    // 1) تطابق تام (ده الوحيد المسموح للأسماء القصيرة زي ص وق ويس وطه)
    let hit = items.find(i => i.ar === q || i.en === q);
    if (hit) return hit.n;
    // 2) المدخل جزء من اسم السورة (بداية الاسم أولًا) — بحد أدنى 3 حروف
    if (q.length >= 3) {
        hit = items.find(i => i.ar.startsWith(q)) || items.find(i => i.ar.includes(q));
        if (hit) return hit.n;
    }
    // 3) المدخل جملة فيها اسم السورة — بس لأسماء 4 حروف فأكتر، وبناخد الأطول، عشان "الإخلاص" ماتتطابقش مع "ص"
    const inside = items.filter(i => i.ar.length >= 4 && q.includes(i.ar)).sort((x, y) => y.ar.length - x.ar.length);
    if (inside.length) return inside[0].n;
    // 4) جملة فيها كلمة هي اسم سورة قصير بالظبط (مثلًا "سورة الكهف الكريمة" أو "شغّل سورة هود")
    const tokens = quranAiNormalizeName(raw).split(/\s+/).map(strip).filter(Boolean);
    const tokHit = items.filter(i => tokens.includes(i.ar)).sort((x, y) => y.ar.length - x.ar.length);
    return tokHit.length ? tokHit[0].n : null;
}

function quranResolveListenReciter(value) {
    const raw = String(value ?? '').trim();
    const q = quranAiNormalizeName(raw);
    if (!q) return null;
    const list = Array.isArray(QURAN_LISTEN_RECITERS) ? QURAN_LISTEN_RECITERS : [];
    return list.find(r => quranAiNormalizeName(r.name) === q || quranAiNormalizeName(r.id) === q || quranAiNormalizeName(r.seedKey) === q)
        || list.find(r => quranAiNormalizeName(r.name).includes(q) || q.includes(quranAiNormalizeName(r.name)) || quranAiNormalizeName(r.id).includes(q));
}

