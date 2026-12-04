/* pages/more/appearance/appearance.js — مولّد ألوان بطابع كامل: كل لون ليه خلفية وكروت وحدود ونصوص ولون ذهبي خاص بيه (مش بس لون الزرار) h = درجة لون ا */
// ===== مولّد ألوان بطابع كامل: كل لون ليه خلفية وكروت وحدود ونصوص ولون ذهبي خاص بيه (مش بس لون الزرار) =====
// h = درجة لون الخلفية، s = تشبعها، dL/lL = إضاءة الخلفية في الليلي/النهاري
function buildCharacterPreset(key, name, o) {
    const lumOf = (hex) => {
        const c = hex.replace('#', '');
        const f = (i) => { const v = parseInt(c.substr(i, 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
        return 0.2126 * f(0) + 0.7152 * f(2) + 0.0722 * f(4);
    };
    const btnTextFor = (hex) => { const L = lumOf(hex); return ((L + 0.05) / 0.06) > (1.05 / (L + 0.05)) ? '#17110a' : '#ffffff'; };
    const h = o.h, s = o.s;
    const dark = {
        Bg: hslToHex(h, s, o.dL),
        Card: hslToHex(h, s * 0.95, o.dL + 6),
        InputBg: hslToHex(h, s, Math.max(2, o.dL - 3)),
        Border: hslToHex(h, s * 0.75, o.dL + 16),
        Text: hslToHex(h, 28, 95),
        TextSecondary: hslToHex(h, 16, 66),
        Accent: o.accent,
        Gold: o.gold[0]
    };
    const light = {
        Bg: hslToHex(h, s * 0.9, o.lL),
        Card: hslToHex(h, s * 0.55, 98.5),
        InputBg: hslToHex(h, s * 0.8, o.lL - 3.5),
        Border: hslToHex(h, s * 0.5, o.lL - 13),
        Text: hslToHex(h, 38, 11),
        TextSecondary: hslToHex(h, 18, 38),
        Accent: o.accentLight,
        Gold: o.gold[1]
    };
    const semDark = { Success: '#2fd18b', Warning: '#ffb020', Info: '#5b8def', Danger: '#ff5c5c' };
    const semLight = { Success: '#13995f', Warning: '#cf8300', Info: '#2f6fe0', Danger: '#d63a3a' };
    const finish = (set, sem) => {
        const a = hexToHsl(set.Accent);
        return Object.assign({}, sem, set, {
            AccentDark: hslToHex(a.h, a.s, Math.max(6, a.l - 12)),
            AccentGlow: set.Accent,
            BtnText: btnTextFor(set.Accent)
        });
    };
    let full = { dark: finish(dark, semDark), light: finish(light, semLight) };
    if (o.override) {
        ['dark', 'light'].forEach(v => { if (o.override[v]) full[v] = Object.assign({}, full[v], o.override[v]); });
    }
    return {
        key, name, accent: full.dark.Accent, accentLight: full.light.Accent,
        dark: { bgMain: full.dark.Bg, cardBg: full.dark.Card, inputBg: full.dark.InputBg },
        light: { bgMain: full.light.Bg, cardBg: full.light.Card, inputBg: full.light.InputBg },
        full
    };
}

const THEME_PRESET_GROUPS = {
    // الأساسي: أول واحد هو الشكل الأصلي للتطبيق (من غير أي تعديل)، والباقي ألوان أساسية بديلة
    base: [
        // الافتراضي ١ (أخضر على بيج): هو شكل التطبيق الأصلي من الـ CSS مباشرة — نهاري بيج وأخضر، وليلي أخضر غامق
        { key: 'base-default', name: 'الافتراضي ١', isDefault: true, accent: '#2f8f78', accentLight: '#2f8f78',
          dark: { bgMain: '#0b1410', cardBg: '#14201a', inputBg: '#09100c' },
          light: { bgMain: '#e4d9ae', cardBg: '#f8f1d9', inputBg: '#eee1b8' } },
        // الافتراضي ٢ (عنبري/أصفر على أبيض): نهاري أبيض وعنبري، وليلي كحلي غامق وعنبري
        { key: 'base-default2', name: 'الافتراضي ٢', accent: '#ffb020', accentLight: '#b9790a',
          dark: { bgMain: '#060911', cardBg: '#0f1626', inputBg: '#0a0f1c' },
          light: { bgMain: '#f4f5f9', cardBg: '#ffffff', inputBg: '#eef0f6' },
          full: {
            dark: { Bg: '#060911', Card: '#0f1626', Border: '#312c25', InputBg: '#0a0f1c', Text: '#f5f7fb', TextSecondary: '#7c88a8', Accent: '#ffb020', AccentDark: '#d99000', AccentGlow: '#ffb020', Gold: '#ffcf6b', Success: '#2fd18b', Warning: '#ffb020', Info: '#5b8def', Danger: '#ff5c5c', BtnText: '#17110a' },
            light: { Bg: '#f4f5f9', Card: '#ffffff', Border: '#e7e8ec', InputBg: '#eef0f6', Text: '#141a2e', TextSecondary: '#616c8c', Accent: '#b9790a', AccentDark: '#96620a', AccentGlow: '#b9790a', Gold: '#96620a', Success: '#2fd18b', Warning: '#ffb020', Info: '#5b8def', Danger: '#ff5c5c', BtnText: '#ffffff' }
          } },
        buildCharacterPreset('base-forest-yellow', 'أخضر غامق وأصفر', { h: 150, s: 55, dL: 8, lL: 94, accent: '#facc15', accentLight: '#2e7d32', gold: ['#fde68a', '#8a6a00'] }),
        buildCharacterPreset('base-royal-purple', 'بنفسجي ملكي', { h: 265, s: 45, dL: 9, lL: 95, accent: '#c084fc', accentLight: '#7c3aed', gold: ['#fcd34d', '#92400e'] }),
        buildCharacterPreset('base-ocean', 'أزرق محيطي', { h: 200, s: 60, dL: 8, lL: 94, accent: '#38bdf8', accentLight: '#0369a1', gold: ['#fde68a', '#8a6a00'] }),
        buildCharacterPreset('base-ruby', 'ياقوتي أحمر', { h: 350, s: 55, dL: 8, lL: 95, accent: '#fb7185', accentLight: '#be123c', gold: ['#fcd34d', '#92400e'] }),
        buildCharacterPreset('base-terracotta', 'تيراكوتا دافئ', { h: 18, s: 42, dL: 9, lL: 95, accent: '#fb8f4a', accentLight: '#c2410c', gold: ['#fcd34d', '#92400e'] }),
        buildCharacterPreset('base-mint', 'نعناعي', { h: 165, s: 50, dL: 8, lL: 94, accent: '#2dd4bf', accentLight: '#0f766e', gold: ['#fde68a', '#8a6a00'] }),
        buildCharacterPreset('base-mono', 'أبيض وأسود', { h: 0, s: 0, dL: 0, lL: 100, accent: '#f5f5f5', accentLight: '#111111', gold: ['#e5e5e5', '#333333'],
            override: {
                dark: { Bg: '#000000', Card: '#0d0d0d', InputBg: '#080808', Border: '#2a2a2a', Text: '#ffffff', TextSecondary: '#9a9a9a', AccentDark: '#bdbdbd', BtnText: '#000000' },
                light: { Bg: '#ffffff', Card: '#f4f4f4', InputBg: '#ececec', Border: '#d8d8d8', Text: '#0a0a0a', TextSecondary: '#5c5c5c', AccentDark: '#000000', BtnText: '#ffffff' }
            } })
    ],
    // كلاسيك: ألوان هادية دافئة وتقليدية، تشبع متوسط
    classic: [
        buildCharacterPreset('classic-navy', 'كحلي ملكي', { h: 222, s: 45, dL: 12, lL: 93, accent: '#5b8cff', accentLight: '#1e3a8a', gold: ['#e6c36a', '#8a6a1c'] }),
        buildCharacterPreset('classic-forest', 'أخضر غابة', { h: 145, s: 38, dL: 10, lL: 93, accent: '#5fbf7f', accentLight: '#166534', gold: ['#d9c27a', '#7a6420'] }),
        buildCharacterPreset('classic-mocha', 'بني موكا', { h: 28, s: 35, dL: 11, lL: 94, accent: '#d89a62', accentLight: '#78350f', gold: ['#f0c987', '#8a5a1a'] }),
        buildCharacterPreset('classic-charcoal', 'رمادي فحمي', { h: 215, s: 8, dL: 14, lL: 92, accent: '#9aa5b8', accentLight: '#374151', gold: ['#d6c28a', '#7a6a30'] }),
        buildCharacterPreset('classic-burgundy', 'بوردو غامق', { h: 350, s: 40, dL: 11, lL: 94, accent: '#e0707f', accentLight: '#7f1d1d', gold: ['#e8c27a', '#8a5a1a'] }),
        buildCharacterPreset('classic-midnight', 'كحلي منتصف الليل', { h: 230, s: 55, dL: 6, lL: 91, accent: '#7c9cff', accentLight: '#1e2a5a', gold: ['#e9d58a', '#7a6420'] })
    ],
    // عصري: ألوان زاهية جريئة، تشبع عالي وخلفيات غامقة جدًا مع لمعة
    modern: [
        buildCharacterPreset('modern-neon-purple', 'بنفسجي نيون', { h: 275, s: 60, dL: 9, lL: 95, accent: '#a855f7', accentLight: '#7e22ce', gold: ['#f0abfc', '#a21caf'] }),
        buildCharacterPreset('modern-turquoise', 'فيروزي كهربائي', { h: 190, s: 65, dL: 8, lL: 94, accent: '#06b6d4', accentLight: '#0e7490', gold: ['#67e8f9', '#0e7490'] }),
        buildCharacterPreset('modern-fuchsia', 'فوشيا', { h: 300, s: 60, dL: 9, lL: 95, accent: '#d946ef', accentLight: '#a21caf', gold: ['#f9a8d4', '#be185d'] }),
        buildCharacterPreset('modern-lime', 'ليموني', { h: 85, s: 55, dL: 8, lL: 94, accent: '#a3e635', accentLight: '#4d7c0f', gold: ['#fde047', '#854d0e'] }),
        buildCharacterPreset('modern-sunrise', 'برتقالي شروق', { h: 22, s: 65, dL: 9, lL: 95, accent: '#fb923c', accentLight: '#c2410c', gold: ['#ffd08a', '#b45309'] }),
        buildCharacterPreset('modern-cyber-blue', 'أزرق سايبر', { h: 220, s: 70, dL: 8, lL: 95, accent: '#4f8cff', accentLight: '#1d4ed8', gold: ['#7dd3fc', '#0369a1'] })
    ],
    // احترافي: ألوان رزينة ونظيفة، تشبع منخفض (طابع مكتبي)
    professional: [
        buildCharacterPreset('pro-corp-navy', 'كحلي شركات', { h: 212, s: 28, dL: 13, lL: 94, accent: '#5b9bd5', accentLight: '#1e3a5f', gold: ['#c9b37e', '#7a6532'] }),
        buildCharacterPreset('pro-emerald', 'زمردي غامق', { h: 160, s: 30, dL: 11, lL: 94, accent: '#34b58a', accentLight: '#065f46', gold: ['#cdbb86', '#76651f'] }),
        buildCharacterPreset('pro-steel', 'فولاذي رمادي', { h: 210, s: 14, dL: 14, lL: 93, accent: '#94a3b8', accentLight: '#475569', gold: ['#d2c08c', '#7a6a30'] }),
        buildCharacterPreset('pro-maroon', 'نبيتي غامق', { h: 340, s: 32, dL: 11, lL: 94, accent: '#c9657a', accentLight: '#7f1d3a', gold: ['#dcbf86', '#7a5a24'] }),
        buildCharacterPreset('pro-petrol', 'بترولي', { h: 185, s: 38, dL: 11, lL: 93, accent: '#3fb6bc', accentLight: '#155e63', gold: ['#d8c88c', '#7a6a30'] }),
        buildCharacterPreset('pro-bronze', 'برونزي ذهبي', { h: 35, s: 30, dL: 12, lL: 94, accent: '#d29a4c', accentLight: '#92400e', gold: ['#e8c97a', '#7c5214'] })
    ]
};
const ALL_THEME_PRESETS = [].concat(THEME_PRESET_GROUPS.base, THEME_PRESET_GROUPS.classic, THEME_PRESET_GROUPS.modern, THEME_PRESET_GROUPS.professional);

// بيطبّق اللون المختار بالكامل: الأساس + الخلفية + الكروت + مربعات الإدخال، حسب الوضع الليلي/النهاري الحالي
// من لون جاهز بنبني طقم كامل لكل عناصر التطبيق للوضعين (ليلي ونهاري) مرة واحدة
function presetToFullSets(preset) {
    if (preset.full) return { dark: Object.assign({}, preset.full.dark), light: Object.assign({}, preset.full.light) };
    const base = hexToHsl(preset.accent);
    const sat = Math.max(20, Math.min(base.s, 70));
    const lum = (hex) => {
        const c = hex.replace('#', '');
        const f = (i) => { const v = parseInt(c.substr(i, 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
        return 0.2126 * f(0) + 0.7152 * f(2) + 0.0722 * f(4);
    };
    const build = (variant) => {
        const m = preset[variant];
        const acc = variant === 'light' ? preset.accentLight : preset.accent;
        const a = hexToHsl(acc);
        const fixed = variant === 'light'
            ? { Text: '#141a2e', TextSecondary: '#616c8c', Gold: '#96620a' }
            : { Text: '#f5f7fb', TextSecondary: '#7c88a8', Gold: '#ffcf6b' };
        return Object.assign({ Success: '#2fd18b', Warning: '#ffb020', Info: '#5b8def', Danger: '#ff5c5c' }, fixed, {
            Bg: m.bgMain, Card: m.cardBg, InputBg: m.inputBg,
            Border: variant === 'light' ? hslToHex(base.h, sat * 0.25, 88) : hslToHex(base.h, sat * 0.4, 22),
            Accent: acc,
            AccentDark: hslToHex(a.h, a.s, Math.max(6, a.l - 10)),
            AccentGlow: acc,
            BtnText: lum(acc) > 0.45 ? '#17110a' : '#ffffff'
        });
    };
    return { dark: build('dark'), light: build('light') };
}

// بيطبّق اللون المختار على الوضعين: بنخزّن الطقم الليلي والنهاري سوا، فلما تبدّل الوضع يفضل نفس اللون
// بيرجّع التطبيق لألوانه الأصلية (من غير أي ألوان متعدّلة فوق CSS)
function resetAppThemeToDefault() {
    const b = document.body;
    CUSTOM_COLOR_FIELDS.forEach(f => b.style.removeProperty(f.cssVar));
    ['--d-ground','--d-sheet','--d-tile','--d-line','--d-text','--d-mute','--d-glaze','--d-glaze-ink','--d-brass','--d-rail'].forEach(v => b.style.removeProperty(v));
    ['--accent-gradient', '--btn-shadow', '--header-bg', '--nav-bg', '--bg-outer'].forEach(v => b.style.removeProperty(v));
    document.documentElement.style.removeProperty('--bg-outer');
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', b.getAttribute('data-theme') === 'light' ? '#e4d9ae' : '#0b1410');
}

function applyFullTheme(key) {
    if (key === 'base-default') {
        resetAppThemeToDefault();
        localStorage.removeItem('app_custom_theme');
        localStorage.removeItem('app_theme_custom_active');
        localStorage.setItem('app_theme_color', 'base-default');
        renderColorSwatches();
        return;
    }
    const preset = ALL_THEME_PRESETS.find(p => p.key === key)
        || (key === 'ai-custom' ? JSON.parse(localStorage.getItem('app_ai_custom_theme') || 'null') : null)
        || ALL_THEME_PRESETS[0];
    const sets = presetToFullSets(preset);
    localStorage.setItem('app_custom_theme', JSON.stringify(sets));
    const isLight = document.body.getAttribute('data-theme') === 'light';
    applyCustomTheme(sets[isLight ? 'light' : 'dark']);
    localStorage.setItem('app_theme_color', key);
    localStorage.removeItem('app_theme_custom_active');
    renderColorSwatches();
}

function applyThemeColor(key) { applyFullTheme(key); }

// -------- ترجمة طلب لون بالكلام (من المساعد الذكي) لثيم فعلي في التطبيق --------
// أمثلة مدعومة: اسم لون جاهز بالظبط ("كحلي ملكي")، كلمة لون عربي/إنجليزي عامة
// ("أزرق"، "بنفسجي"، "purple")، أو كود hex مباشر ("#2563eb"). الترتيب هنا مهم:
// عبارات أدق (زي "أزرق غامق" أو "منتصف الليل") لازم تيجي قبل الكلمة العامة المشابهة
// ("أزرق"، "كحلي") عشان الأدق ياخد الأولوية في المطابقة.
const AI_COLOR_SYNONYMS = [
    ['أخضر وأصفر', 'base-default'], ['أخضر واصفر', 'base-default'], ['أخضر غامق وأصفر', 'base-forest-yellow'], ['أبيض وأسود', 'base-mono'], ['اسود وابيض', 'base-mono'], ['الافتراضي ٢', 'base-default2'], ['الافتراضي 2', 'base-default2'], ['الافتراضي', 'base-default'], ['الأصلي', 'base-default'],
    ['كحلي منتصف الليل', 'classic-midnight'], ['منتصف الليل', 'classic-midnight'], ['midnight', 'classic-midnight'],
    ['أزرق غامق', 'classic-navy'], ['كحلي', 'classic-navy'], ['navy', 'classic-navy'],
    ['أزرق سايبر', 'modern-cyber-blue'], ['أزرق فاتح', 'modern-cyber-blue'], ['أزرق', 'modern-cyber-blue'], ['blue', 'modern-cyber-blue'],
    ['أخضر غابة', 'classic-forest'], ['أخضر غامق', 'classic-forest'], ['أخضر', 'classic-forest'], ['green', 'classic-forest'],
    ['زمردي', 'pro-emerald'], ['emerald', 'pro-emerald'],
    ['بني موكا', 'classic-mocha'], ['موكا', 'classic-mocha'], ['بني', 'classic-mocha'], ['brown', 'classic-mocha'],
    ['برونزي', 'pro-bronze'], ['ذهبي', 'pro-bronze'], ['gold', 'pro-bronze'], ['bronze', 'pro-bronze'],
    ['فولاذي', 'pro-steel'], ['steel', 'pro-steel'],
    ['رمادي فحمي', 'classic-charcoal'], ['رمادي', 'classic-charcoal'], ['gray', 'classic-charcoal'], ['grey', 'classic-charcoal'],
    ['بوردو', 'classic-burgundy'], ['أحمر', 'classic-burgundy'], ['red', 'classic-burgundy'], ['burgundy', 'classic-burgundy'],
    ['نبيتي', 'pro-maroon'], ['maroon', 'pro-maroon'],
    ['بنفسجي نيون', 'modern-neon-purple'], ['بنفسجي', 'modern-neon-purple'], ['purple', 'modern-neon-purple'], ['violet', 'modern-neon-purple'],
    ['فيروزي', 'modern-turquoise'], ['تركواز', 'modern-turquoise'], ['turquoise', 'modern-turquoise'], ['cyan', 'modern-turquoise'],
    ['فوشيا', 'modern-fuchsia'], ['وردي', 'modern-fuchsia'], ['pink', 'modern-fuchsia'], ['magenta', 'modern-fuchsia'],
    ['ليموني', 'modern-lime'], ['lime', 'modern-lime'],
    ['برتقالي شروق', 'modern-sunrise'], ['برتقالي', 'modern-sunrise'], ['orange', 'modern-sunrise'],
    ['بترولي', 'pro-petrol'], ['petrol', 'pro-petrol'], ['teal', 'pro-petrol'],
    ['كحلي شركات', 'pro-corp-navy'], ['شركات', 'pro-corp-navy']
];

// بيبني ثيم كامل (خلفية/كروت/مميز) من لون accent واحد (hex) بنفس منطق الألوان الجاهزة
// بالظبط، ويحفظه كـ"لون مخصص من المساعد" عشان يفضل موجود بعد إغلاق التطبيق وفتحه تاني
function applyAiCustomAccent(hex) {
    const hh = hexToHsl(hex);
    const built = buildCharacterPreset('ai-custom', 'لون مخصص', { h: hh.h, s: Math.max(25, Math.min(hh.s, 60)), dL: 9, lL: 94, accent: hex, accentLight: hslToHex(hh.h, Math.min(hh.s + 10, 85), 34), gold: [hslToHex(hh.h, 70, 78), hslToHex(hh.h, 70, 28)] });
    localStorage.setItem('app_ai_custom_theme', JSON.stringify(built));
    applyThemeColor('ai-custom');
}

// بترجع { name } لو نجحت في تطبيق اللون المطلوب، أو null لو معرفتش تفهم الطلب خالص
function resolveAndApplyAiThemeColor(colorInput) {
    if (!colorInput) return null;
    const raw = colorInput.trim();
    const normalized = raw.toLowerCase();

    // 1) تطابق مباشر مع مفتاح أو اسم أحد الألوان الجاهزة في التطبيق بالظبط
    const exactPreset = ALL_THEME_PRESETS.find(p => p.key === normalized || p.name === raw || p.name.toLowerCase() === normalized);
    if (exactPreset) { applyThemeColor(exactPreset.key); return { name: exactPreset.name }; }

    // 2) كود hex مباشر (لو المستخدم حدد لون بنفسه بالكود)
    if (/^#?[0-9a-f]{6}$/i.test(raw)) {
        const hex = raw.startsWith('#') ? raw : ('#' + raw);
        applyAiCustomAccent(hex);
        return { name: hex };
    }

    // 3) قاموس المرادفات (اسم لون عربي/إنجليزي عام)
    const match = AI_COLOR_SYNONYMS.find(([word]) => normalized.includes(word.toLowerCase()));
    if (match) {
        const key = match[1];
        applyThemeColor(key);
        const matched = ALL_THEME_PRESETS.find(p => p.key === key);
        return { name: matched ? matched.name : key };
    }

    return null;
}

// خريطة أسماء ألوان عامة (عربي/إنجليزي) لكود hex خام — تُستخدم لتلوين شرائح الثيم "مخصص"
// (خلفية/كروت/مميز/نصوص/حدود) كل عنصر لوحده، عكس AI_COLOR_SYNONYMS اللي بتحدد ثيم كامل جاهز.
// نفس منطق الأولوية: العبارات الأدق ("أخضر غامق") لازم تيجي قبل الكلمة العامة ("أخضر").
const AI_RAW_COLOR_MAP = [
    ['أبيض', '#ffffff'], ['white', '#ffffff'],
    ['أسود', '#000000'], ['black', '#000000'],
    ['أحمر', '#e53935'], ['red', '#e53935'],
    ['أخضر فاتح', '#66bb6a'], ['أخضر غامق', '#1b5e20'], ['أخضر', '#2e7d32'], ['green', '#2e7d32'],
    ['أزرق فاتح', '#42a5f5'], ['أزرق غامق', '#0d47a1'], ['أزرق', '#1565c0'], ['blue', '#1565c0'],
    ['كحلي', '#0a1f44'], ['navy', '#0a1f44'],
    ['أصفر', '#fdd835'], ['yellow', '#fdd835'],
    ['برتقالي', '#fb8c00'], ['orange', '#fb8c00'],
    ['بنفسجي', '#8e24aa'], ['purple', '#8e24aa'], ['violet', '#8e24aa'],
    ['وردي فاتح', '#f8bbd0'], ['وردي', '#ec407a'], ['pink', '#ec407a'],
    ['فيروزي', '#00acc1'], ['تركواز', '#00acc1'], ['turquoise', '#00acc1'], ['cyan', '#00acc1'],
    ['بني فاتح', '#8d6e63'], ['بني', '#5d4037'], ['brown', '#5d4037'],
    ['رمادي فاتح', '#cfd8dc'], ['رمادي غامق', '#37474f'], ['رمادي', '#78909c'], ['gray', '#78909c'], ['grey', '#78909c'],
    ['ذهبي', '#c9a227'], ['gold', '#c9a227'],
    ['فضي', '#b0bec5'], ['silver', '#b0bec5'],
    ['بيج', '#e8dcc8'], ['beige', '#e8dcc8'],
    ['كريمي', '#f6f1ea'], ['cream', '#f6f1ea']
];

// بيرجّع كود hex من كلمة لون عامة أو من hex مباشر، أو null لو معرفش يفهم الطلب
function resolveAiRawColorToHex(input) {
    if (!input) return null;
    const raw = String(input).trim();
    if (/^#?[0-9a-f]{6}$/i.test(raw)) return raw.startsWith('#') ? raw : ('#' + raw);
    const normalized = raw.toLowerCase();
    const match = AI_RAW_COLOR_MAP.find(([word]) => normalized.includes(word.toLowerCase()));
    return match ? match[1] : null;
}

// كل عناصر التطبيق اللونية القابلة للتخصيص الحر (كل واحد منها مستقل تمامًا عن التاني،
// أي درجة لون وأي تشبع يختاره المستخدم بيتطبّق زي ما هو من غير أي قيود على أسماء ألوان جاهزة)
const CUSTOM_COLOR_FIELDS = [
    { suffix: 'Bg', cssVar: '--bg-main', label: 'الخلفية الرئيسية', dark: '#120e0b', light: '#f6f1ea' },
    { suffix: 'Card', cssVar: '--card-bg', label: 'خلفية الكروت', dark: '#1e1712', light: '#ffffff' },
    { suffix: 'Border', cssVar: '--card-border', label: 'حدود الكروت والحقول', dark: '#3a2f24', light: '#e5ded2' },
    { suffix: 'InputBg', cssVar: '--input-bg', label: 'خلفية حقول الإدخال', dark: '#170f0a', light: '#f3ede2' },
    { suffix: 'Text', cssVar: '--text-primary', label: 'النص الأساسي', dark: '#f6f1ea', light: '#1e1712' },
    { suffix: 'TextSecondary', cssVar: '--text-secondary', label: 'النص الثانوي', dark: '#7c88a8', light: '#616c8c' },
    { suffix: 'Accent', cssVar: '--accent', label: 'اللون المميز', dark: '#c9873f', light: '#c9873f' },
    { suffix: 'AccentDark', cssVar: '--accent-dark', label: 'اللون المميز الغامق', dark: '#d99000', light: '#96620a' },
    { suffix: 'AccentGlow', cssVar: '--accent-glow', label: 'توهج اللون المميز', dark: '#c9873f', light: '#c9873f', isGlow: true },
    { suffix: 'Gold', cssVar: '--accent-gold', label: 'اللون الذهبي', dark: '#ffcf6b', light: '#96620a' },
    { suffix: 'Success', cssVar: '--success', label: 'لون النجاح', dark: '#2fd18b', light: '#2fd18b' },
    { suffix: 'Warning', cssVar: '--warning', label: 'لون التحذير', dark: '#ffb020', light: '#ffb020' },
    { suffix: 'Info', cssVar: '--info', label: 'لون المعلومات', dark: '#5b8def', light: '#5b8def' },
    { suffix: 'Danger', cssVar: '--danger', label: 'لون الخطر', dark: '#ff5c5c', light: '#ff5c5c' },
    { suffix: 'BtnText', cssVar: '--btn-text', label: 'نص الأزرار', dark: '#17110a', light: '#ffffff' }
];

// بيبني صفوف تخصيص الألوان جوه تاب "مخصص" مرة واحدة بس (بدل ما تتكتب كل صفوف الـ HTML يدويًا)
function renderCustomColorGrid() {
    const grid = document.getElementById('customColorGridContainer');
    if (!grid || grid.dataset.rendered === '1') return;
    grid.innerHTML = CUSTOM_COLOR_FIELDS.map(f => `
        <div class="custom-color-row">
            <span>${f.label}</span>
            <input type="text" class="custom-color-hex" id="customColor${f.suffix}Hex" placeholder="${f.dark}" maxlength="7" oninput="onCustomColorHexInput('${f.suffix}', this.value)">
            <input type="color" id="customColor${f.suffix}" oninput="onCustomColorPickerInput('${f.suffix}', this.value)" onchange="saveCustomThemeColors()">
        </div>
    `).join('');
    grid.dataset.rendered = '1';
}

// بيطبّق كل الألوان المخصصة (كل عنصر لوني في التطبيق مستقل وقابل للتخصيص الحر)
function applyCustomTheme(custom) {
    const body = document.body;
    CUSTOM_COLOR_FIELDS.forEach(f => {
        const value = custom[f.suffix] || f.dark;
        body.style.setProperty(f.cssVar, f.isGlow ? hexToRgba(value, 0.22) : value);
    });
    // التدرج المميز (Accent Gradient) بيتكوّن تلقائيًا من اللون المميز ونسخته الغامقة
    body.style.setProperty('--accent-gradient', `linear-gradient(135deg, ${custom.Accent || '#c9873f'}, ${custom.AccentDark || '#96620a'})`);
    body.style.setProperty('--btn-shadow', `0 10px 24px ${hexToRgba(custom.Accent || '#c9873f', 0.28)}`);
    // الشريط العلوي + شريط التنقل السفلي + الخلفية الخارجية بتتلوّن بطابع الثيم كمان (قبل كده كانت ثابتة)
    try {
        const bgHsl = hexToHsl(custom.Bg || '#120e0b');
        const accHsl = hexToHsl(custom.Accent || '#c9873f');
        const isLightBg = bgHsl.l > 55;
        const hs = Math.min(accHsl.s, 60) * 0.8;
        const hL = isLightBg ? Math.min(Math.max(accHsl.l, 22), 34) : 26;
        body.style.setProperty('--header-bg', `linear-gradient(135deg, ${hslToHex(accHsl.h, hs, hL)}, ${hslToHex(accHsl.h, hs, Math.max(8, hL - 10))})`);
        body.style.setProperty('--nav-bg', isLightBg ? hslToHex(bgHsl.h, Math.min(bgHsl.s, 40) * 0.6, 12) : (custom.InputBg || custom.Bg));
        const outerCol = isLightBg ? hslToHex(bgHsl.h, bgHsl.s, Math.max(60, bgHsl.l - 8)) : (custom.InputBg || custom.Bg);
        body.style.setProperty('--bg-outer', outerCol);
        document.documentElement.style.setProperty('--bg-outer', outerCol);
    } catch (e) { /* لو حصل أي خطأ الألوان الأساسية اتطبّقت خلاص */ }
    // وضع الكمبيوتر بيرسم من متغيّرات --d-* مش من --bg-main/--accent... فلازم نربطهم بألوان المستخدم،
    // وإلا التغيير كان بيطبّق على الأزرار بس. كل لون مستقل: خلفية، كارت، حقول، حدود، نص، ثانوي، مميز، ذهبي، شريط جانبي.
    try {
        const dmap = { '--d-ground': '--bg-main', '--d-sheet': '--card-bg', '--d-tile': '--input-bg', '--d-line': '--card-border',
                       '--d-text': '--text-primary', '--d-mute': '--text-secondary', '--d-glaze': '--accent',
                       '--d-glaze-ink': '--btn-text', '--d-brass': '--accent-gold' };
        Object.keys(dmap).forEach(k => { const v = body.style.getPropertyValue(dmap[k]); if (v) body.style.setProperty(k, v); });
        const navV = body.style.getPropertyValue('--nav-bg');
        if (navV) body.style.setProperty('--d-rail', navV);
    } catch (e) {}
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', custom.Bg || '#120e0b');
}

// نفس ألوان الـ CSS الافتراضية بالظبط، عشان أول تعديل على عنصر واحد ما يقلبش شكل التطبيق كله
var APP_CSS_DEFAULT_SETS = {
    dark: { Bg: '#0b1410', Card: '#14201a', Border: '#24372d', InputBg: '#09100c', Text: '#eef3ea', TextSecondary: '#8fa597', Accent: '#37a68c', AccentDark: '#1f6e5c', AccentGlow: '#37a68c', Gold: '#5fc4a8', Success: '#34c58e', Warning: '#f0a81a', Info: '#6b9cf5', Danger: '#ff6a60', BtnText: '#ffffff' },
    light: { Bg: '#e4d9ae', Card: '#f8f1d9', Border: '#e2dabf', InputBg: '#eee1b8', Text: '#3a3220', TextSecondary: '#7a7052', Accent: '#2f8f78', AccentDark: '#1f6e5c', AccentGlow: '#2f8f78', Gold: '#2f8f78', Success: '#2f8f78', Warning: '#d99000', Info: '#5b8def', Danger: '#d1423a', BtnText: '#ffffff' }
};

function getDefaultCustomColors(variant) {
    const out = {};
    CUSTOM_COLOR_FIELDS.forEach(f => { out[f.suffix] = variant === 'light' ? f.light : f.dark; });
    return out;
}

// بيرجّع { dark, light } دايمًا — بيعمل ترحيل تلقائي (مرة واحدة بس) لو كان فيه طقم قديم
// (سواء بصيغة مسطّحة قديمة جدًا، أو صيغة الـ 5 حقول القديمة قبل التوسعة لكل ألوان التطبيق)
function loadCustomThemeSets() {
    let raw = JSON.parse(localStorage.getItem('app_custom_theme') || 'null');
    if (!raw) {
        if (typeof APP_CSS_DEFAULT_SETS !== 'undefined' && APP_CSS_DEFAULT_SETS) return { dark: Object.assign({}, APP_CSS_DEFAULT_SETS.dark), light: Object.assign({}, APP_CSS_DEFAULT_SETS.light) };
        return { dark: getDefaultCustomColors('dark'), light: getDefaultCustomColors('light') };
    }
    if (raw.bg) { // صيغة قديمة جدًا (من غير فصل ليلي/نهاري)
        raw = { dark: raw, light: getDefaultCustomColors('light') };
    }
    ['dark', 'light'].forEach(variant => {
        if (!raw[variant]) { raw[variant] = getDefaultCustomColors(variant); return; }
        const legacy = raw[variant];
        // ترحيل من مفاتيح الصيغة القديمة (bg/card/accent/text/border بحروف صغيرة) لو موجودة
        const legacyMap = { bg: 'Bg', card: 'Card', accent: 'Accent', text: 'Text', border: 'Border' };
        Object.keys(legacyMap).forEach(oldKey => {
            if (legacy[oldKey] && !legacy[legacyMap[oldKey]]) legacy[legacyMap[oldKey]] = legacy[oldKey];
        });
        // نكمّل أي حقل جديد ناقص بالقيمة الافتراضية
        CUSTOM_COLOR_FIELDS.forEach(f => { if (!legacy[f.suffix]) legacy[f.suffix] = (variant === 'light' ? f.light : f.dark); });
    });
    localStorage.setItem('app_custom_theme', JSON.stringify(raw));
    return raw;
}

// أي وضع (ليلي/نهاري) التطبيق شغال فيه فعليًا دلوقتي
function getActiveCustomVariantKey() {
    return document.body.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
}

// أي وضع المستخدم بيعدّل ألوانه دلوقتي جوه تاب "مخصص" (ممكن يختلف عن الوضع الفعلي
// لو بيظبط ألوان الوضع التاني وهو لسه في الوضع الحالي)
let customEditingVariant = 'dark';

function switchCustomVariant(variant) {
    customEditingVariant = variant;
    updateCustomVariantToggleUI();
    loadCustomThemeInputs();
    // معاينة فورية للطقم اللي بيتعدّل دلوقتي، حتى لو مش هو وضع الجهاز الفعلي حاليًا
    const sets = loadCustomThemeSets();
    applyCustomTheme(sets[variant]);
}

function updateCustomVariantToggleUI() {
    const dBtn = document.getElementById('customVariantBtn-dark');
    const lBtn = document.getElementById('customVariantBtn-light');
    if (dBtn) dBtn.classList.toggle('active', customEditingVariant === 'dark');
    if (lBtn) lBtn.classList.toggle('active', customEditingVariant === 'light');
}

function loadCustomThemeInputs() {
    renderCustomColorGrid();
    const sets = loadCustomThemeSets();
    const saved = sets[customEditingVariant];
    CUSTOM_COLOR_FIELDS.forEach(f => {
        const el = document.getElementById('customColor' + f.suffix);
        if (el) el.value = saved[f.suffix];
        const hexEl = document.getElementById('customColor' + f.suffix + 'Hex');
        if (hexEl) hexEl.value = saved[f.suffix];
    });
}

// المنتقي الأصلي (input type=color) بيفتح دايرة اختيار اللون اللي بتوفرها النظام/الهاتف —
// بعض الأجهزة عندها مشكلة معروفة في تطبيق الأبيض/الأسود بالظبط من الدايرة دي. الخانة النصية
// جنبه بتدّي طريقة مضمونة 100%: اكتب الكود وهيتطبّق فورًا من غير المرور بدايرة النظام خالص.
function onCustomColorPickerInput(fieldSuffix, value) {
    const hexInput = document.getElementById('customColor' + fieldSuffix + 'Hex');
    if (hexInput) hexInput.value = value;
    previewCustomTheme();
}

function onCustomColorHexInput(fieldSuffix, value) {
    const raw = (value || '').trim();
    if (!/^#?[0-9a-fA-F]{6}$/.test(raw)) return; // يستنى لحد ما يتكتب كود سليم كامل
    const hex = (raw.startsWith('#') ? raw : '#' + raw).toLowerCase();
    const colorInput = document.getElementById('customColor' + fieldSuffix);
    if (colorInput) colorInput.value = hex;
    previewCustomTheme();
    saveCustomThemeColors();
}

// معاينة فورية أثناء تحريك المنتقيات (من غير حفظ نهائي)
function previewCustomTheme() {
    const custom = readCustomColorInputs();
    applyCustomTheme(custom);
}

function readCustomColorInputs() {
    const out = {};
    CUSTOM_COLOR_FIELDS.forEach(f => {
        const el = document.getElementById('customColor' + f.suffix);
        out[f.suffix] = el ? el.value : f.dark;
    });
    return out;
}

function saveCustomThemeColors() {
    const custom = readCustomColorInputs();
    const sets = loadCustomThemeSets();
    sets[customEditingVariant] = custom;
    localStorage.setItem('app_custom_theme', JSON.stringify(sets));
    localStorage.setItem('app_theme_custom_active', '1');
    applyCustomTheme(custom);
    showToast('تم حفظ ألوان الوضع ' + (customEditingVariant === 'dark' ? 'الليلي 🌙' : 'النهاري ☀️'));
}

// بيدّي الذكاء الاصطناعي (أو أي كود تاني) طريقة مباشرة لتغيير أي عنصر لوني في التطبيق
// بالاسم (target) بدل ما يحتاج يعرف اسم متغير الـ CSS بالظبط — يشتغل على الوضع الحالي
// (ليلي/نهاري) اللي التطبيق شغال بيه فعليًا دلوقتي، ويحفظ التغيير فورًا
const AI_COLOR_TARGET_ALIASES = {
    background: 'Bg', bg: 'Bg', main_background: 'Bg',
    card: 'Card', cards: 'Card', card_background: 'Card',
    border: 'Border', borders: 'Border',
    input: 'InputBg', input_background: 'InputBg', fields: 'InputBg',
    text: 'Text', main_text: 'Text',
    secondary_text: 'TextSecondary', text_secondary: 'TextSecondary',
    accent: 'Accent', main_color: 'Accent', primary: 'Accent',
    accent_dark: 'AccentDark',
    glow: 'AccentGlow', accent_glow: 'AccentGlow',
    gold: 'Gold',
    success: 'Success',
    warning: 'Warning',
    info: 'Info',
    danger: 'Danger', error: 'Danger',
    button_text: 'BtnText', btn_text: 'BtnText'
};
function resolveAiColorTarget(target) {
    if (!target) return null;
    const key = String(target).trim().toLowerCase().replace(/\s+/g, '_');
    if (AI_COLOR_TARGET_ALIASES[key]) return AI_COLOR_TARGET_ALIASES[key];
    const found = CUSTOM_COLOR_FIELDS.find(f => f.suffix.toLowerCase() === key);
    return found ? found.suffix : null;
}
function setAppCustomColor(target, hex) {
    const suffix = resolveAiColorTarget(target);
    if (!suffix || !/^#[0-9a-f]{6}$/i.test(hex)) return null;
    customEditingVariant = getActiveCustomVariantKey();
    const sets = loadCustomThemeSets();
    sets[customEditingVariant][suffix] = hex.toLowerCase();
    localStorage.setItem('app_custom_theme', JSON.stringify(sets));
    localStorage.setItem('app_theme_custom_active', '1');
    applyCustomTheme(sets[customEditingVariant]);
    const savedTab = localStorage.getItem('app_theme_tab');
    if (savedTab === 'custom') loadCustomThemeInputs();
    const field = CUSTOM_COLOR_FIELDS.find(f => f.suffix === suffix);
    return field ? field.label : suffix;
}
function getAppCustomColorHex(target) {
    const suffix = resolveAiColorTarget(target);
    if (!suffix) return null;
    const sets = loadCustomThemeSets();
    return sets[getActiveCustomVariantKey()][suffix] || null;
}

function switchThemeTab(tab) {
    ['base', 'classic', 'modern', 'professional', 'custom'].forEach(t => {
        const btn = document.getElementById(`themeTabBtn-${t}`);
        const panel = document.getElementById(`themeTabPanel-${t}`);
        if (btn) btn.classList.toggle('active', t === tab);
        if (panel) panel.classList.toggle('active', t === tab);
    });
    localStorage.setItem('app_theme_tab', tab);
    if (tab === 'custom') {
        customEditingVariant = getActiveCustomVariantKey();
        updateCustomVariantToggleUI();
        loadCustomThemeInputs();
        const sets = loadCustomThemeSets();
        if (localStorage.getItem('app_theme_custom_active') === '1') applyCustomTheme(sets[customEditingVariant]);
    }
}

function applySavedThemeColor() {
    if (localStorage.getItem('app_theme_custom_active') === '1') {
        const sets = loadCustomThemeSets();
        applyCustomTheme(sets[getActiveCustomVariantKey()]);
        renderColorSwatches();
        return;
    }
    const saved = localStorage.getItem('app_theme_color');
    if (saved) {
        // المستخدم اختار لونًا بنفسه من قبل: نطبّقه
        applyFullTheme(saved);
    } else {
        // لا يوجد اختيار محفوظ: نترك ألوان التصميم الاحترافي الافتراضية كما هي
        renderColorSwatches();
    }
}

function renderColorSwatches() {
    const current = localStorage.getItem('app_theme_color') || 'base-default';
    const customActive = localStorage.getItem('app_theme_custom_active') === '1';
    ['base', 'classic', 'modern', 'professional'].forEach(group => {
        const wrap = document.getElementById(`colorSwatches-${group}`);
        if (!wrap) return;
        wrap.innerHTML = '';
        THEME_PRESET_GROUPS[group].forEach(function (preset) {
            const col = document.createElement('div');
            col.style.cssText = 'display:flex; flex-direction:column; align-items:center; gap:4px; width:60px;';
            const el = document.createElement('div');
            el.className = 'color-swatch' + (!customActive && preset.key === current ? ' selected' : '');
            el.style.background = 'radial-gradient(circle at 50% 50%, ' + preset.accent + ' 0 42%, transparent 45%), linear-gradient(135deg, ' + preset.dark.bgMain + ' 50%, ' + preset.light.bgMain + ' 50%)';
            el.title = preset.name + ' — ليلي ونهاري';
            el.onclick = function () { applyThemeColor(preset.key); };
            if (!customActive && preset.key === current) el.innerText = '✓';
            const label = document.createElement('span');
            label.style.cssText = 'font-size:0.6rem; color:var(--text-secondary); text-align:center;';
            label.innerText = preset.name;
            col.appendChild(el);
            col.appendChild(label);
            wrap.appendChild(col);
        });
    });
    const activeTab = localStorage.getItem('app_theme_tab') || 'base';
    switchThemeTab(customActive ? 'custom' : activeTab);
}

