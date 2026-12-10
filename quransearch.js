/* quransearch.js — تحسين البحث النصي في القرآن (تبويب القرآن + أداة البحث بتاعة المدرب).
   بيستبدل quranFindSearchMatches (نفس الاسم ونفس الشكل بالظبط) بنسخة بتتعامل مع:
   1) كتابة المصحف: «يَـٰٓأَهۡلَ» (تطويل + ألف خنجرية + من غير مسافة)، «ٱلتَّوۡرَىٰةَ»، «ءَامَنُواْ»، «إِسۡرَٰٓءِيلَ»...
      فالكتابة العادية («قل يا اهل الكتاب») بتتطابق، والمسافة اختيارية (من غير ما كلمة تلزق في كلمة تانية في النص).
   2) كل ما الكتابة تبقى أدق البحث بيبقى أدق: لو كتبت «أدبار» بالهمزة على الألف مش هيجيبلك «إدبار»، ولو كتبت «ادبار» عادي هيجيب الاتنين،
      ولو كتبت حركات (فتحة/ضمة/كسرة/شدة/سكون/تنوين) بيطابقها في المواضع اللي كتبتها بس.
   3) «بسم الله الرحمن الرحيم» اللي متضافة في أول أول آية في كل سورة في البيانات مش بتتحسب (ولا بتظهر) في نتايج البحث، ما عدا الفاتحة.
   4) لو مفيش تطابق دقيق: مرحلة متسامحة بتقارن هيكل الحروف الساكنة (من غير حروف المد والهمزات)، بشرط 4 حروف على الأقل.
   بتشتغل بعد تحميل الصفحة، ولو أي حاجة ناقصة بتسيب البحث القديم زي ما هو. */
(function () {
'use strict';
if (window.__quranSearchFixInstalled) return;

const DROP_LOOSE = /[اأإآٱءئؤويى]/;
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PUNCT = /[\u060C\u061B\u061F\u066A-\u066D\uFD3E\uFD3F.,;:!?"'“”‘’«»()\[\]{}<>\-–—_*\/\\|…]/g;
const sanitize = s => String(s == null ? '' : s).replace(PUNCT, ' ');

// أنواع الحركات اللي بنقارنها لو المستخدم كتبها (السكون بصورتيه واحد، وكل أنواع التنوين واحد)
const MARK_CLASS = {
    '\u064E': 'a', '\u064F': 'u', '\u0650': 'i', '\u0651': 's', '\u0652': 'o', '\u06E1': 'o',
    '\u064B': 'T', '\u064C': 'T', '\u064D': 'T', '\u065E': 'T', '\u0657': 'T', '\u0656': 'T'
};
const isDiac = ch => QURAN_DIACRITIC_CHAR_RE.test(ch);
const foldHamzaForms = ch => (ch === 'ئ' || ch === 'ؤ') ? 'ء' : ch;
const foldCh = ch => ch === 'ى' ? 'ي' : (ch === 'ة' ? 'ه' : foldHamzaForms(ch));

// ---------- الاستعلام ----------
// لو الاستعلام جاي من خانة البحث (النص الخام متاح) بنحتفظ بالهمزات والحركات اللي كتبها المستخدم عشان ندقق بيها
function buildQuery(qNorm) {
    let raw = null;
    try {
        if (typeof quranLastSearchQueryRaw === 'string' && quranLastSearchQueryRaw &&
            quranNormalizeForSearch(quranLastSearchQueryRaw).normalized === qNorm) raw = quranLastSearchQueryRaw;
    } catch (e) {}
    const rs = sanitize(raw !== null ? raw : qNorm);
    const r = quranNormalizeForSearch(rs);
    const s = r.normalized;
    let folded = '';
    const feats = [];
    let prevH = false;
    for (let i = 0; i < s.length; i++) {
        const ch = s[i];
        if (ch === '\u0640') continue;
        if (ch === 'ء' && s[i + 1] === 'ا') { prevH = true; continue; }
        folded += foldCh(ch);
        if (/\s/.test(ch)) { prevH = false; continue; }
        if (raw !== null) {
            const rawIdx = r.map[i], rawCh = rs[rawIdx];
            const m = new Set();
            for (let j = rawIdx + 1; j < rs.length; j++) {
                const c = rs[j];
                if (c === '\u0640') continue;
                if (!isDiac(c)) break;
                if (MARK_CLASS[c]) m.add(MARK_CLASS[c]);
            }
            const h = (rawCh === 'أ' || rawCh === 'إ' || rawCh === 'آ' || rawCh === 'ٱ') ? rawCh : null;
            feats.push({ h, ph: prevH, m: m.size ? m : null });
        }
        prevH = false;
    }
    const need = raw !== null && feats.some(f => f.h || f.ph || f.m);
    return { folded, feats: need ? feats : null };
}

// ---------- النص ----------
// بسم الله الرحمن الرحيم المتضافة في أول أول آية في كل سورة (غير الفاتحة) مش جزء من الآية
let BISM = null;
function verseText(surahNum, i, s) {
    const t = s.verses[i];
    if (i === 0 && surahNum !== 1) {
        if (BISM === null) { const f = QURAN_OFFLINE_DATA['1']; BISM = (f && f.verses && f.verses[0]) || ''; }
        if (BISM && t.startsWith(BISM)) return t.slice(BISM.length).replace(/^\s+/, '');
    }
    return t;
}

// الهمزة اللي المصحف بيكتبها كعلامة فوق تطويل («يَسۡـَٔلُونَكَ»، «مَسۡـُٔولٗا») بنحوّلها لهمزة (ئ) عادية (من غير ما نغيّر أماكن الحروف)
function prepHamza(text) {
    if (text.indexOf('\u0654') === -1 && text.indexOf('\u0655') === -1) return text;
    const out = text.split('');
    for (let i = 0; i < out.length; i++) {
        if (out[i] !== '\u0640') continue;
        for (let j = i + 1; j < out.length; j++) {
            const c = out[j];
            if (c === '\u0654' || c === '\u0655') { out[i] = 'ئ'; break; }
            if (!isDiac(c)) break;
        }
    }
    return out.join('');
}

// نص الآية بعد التطبيع. mode: 2 / 0 / 1 / 3 (3 = زي 0 بس الـ «ى» اللي بعدها ألف خنجرية بتتشال)
function normalizeVerse(text, mode) {
    text = prepHamza(text);
    const r = quranNormalizeForSearch(text, mode === 3 ? 0 : mode);
    const s = r.normalized;
    let n = '';
    const map = [];
    for (let i = 0; i < s.length; i++) {
        const ch = s[i];
        if (ch === '\u0640') continue;
        if (ch === 'ء' && s[i + 1] === 'ا') continue;
        if (mode === 3 && text[r.map[i]] === 'ى' && i + 1 < s.length && text[r.map[i + 1]] === '\u0670') continue;
        n += foldCh(ch);
        map.push(r.map[i]);
    }
    return { normalized: n, map };
}

// هيكل الحروف الساكنة: من غير تشكيل/تطويل/مسافات/ألفات/همزات/و/ي
function normalizeLoose(text) {
    let n = '';
    const map = [];
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (isDiac(ch) || ch === '\u0640' || /\s/.test(ch) || DROP_LOOSE.test(ch)) continue;
        n += ch === 'ة' ? 'ه' : ch;
        map.push(i);
    }
    return { normalized: n, map };
}

// كاش للنصوص المطبّعة بس (من غير الخرائط) عشان البحث يفضل سريع على الموبايل
const strCache = {};
function verseStr(mode, surahNum, i, text) {
    const c = strCache[mode] || (strCache[mode] = {});
    const k = surahNum * 1000 + i;
    let v = c[k];
    if (v === undefined) {
        v = (mode === 'loose' ? normalizeLoose(text) : normalizeVerse(text, mode)).normalized;
        c[k] = v;
    }
    return v;
}

// ---------- التدقيق على اللي المستخدم كتبه بدقة ----------
function prevBase(text, o) {
    for (let j = o - 1; j >= 0; j--) { const c = text[j]; if (c === '\u0640' || isDiac(c)) continue; return c; }
    return '';
}
function marksAt(text, o) {
    const set = new Set();
    for (let j = o + 1; j < text.length; j++) {
        const c = text[j];
        if (c === '\u0640') continue;
        if (!isDiac(c)) break;
        if (MARK_CLASS[c]) set.add(MARK_CLASS[c]);
    }
    return set;
}
function hamzaOk(f, text, o) {
    const tc = text[o];
    const alefAfterHamza = tc === 'ا' && prevBase(text, o) === 'ء'; // «ءَا» في المصحف = آ
    if (f.h === 'أ') return tc === 'أ';
    if (f.h === 'إ') return tc === 'إ';
    if (f.h === 'ٱ') return tc === 'ٱ';
    if (f.h === 'آ') return tc === 'آ' || alefAfterHamza;
    if (f.ph) return tc === 'آ' || alefAfterHamza;
    return true;
}
function verify(text, aNorm, aMap, idx, len, feats) {
    if (!feats) return true;
    let k = 0;
    for (let p = idx; p < idx + len; p++) {
        if (/\s/.test(aNorm[p])) continue;
        const f = feats[k++];
        if (!f) continue;
        const o = aMap[p];
        if ((f.h || f.ph) && !hamzaOk(f, text, o)) return false;
        if (f.m) { const tm = marksAt(text, o); for (const c of f.m) if (!tm.has(c)) return false; }
    }
    return true;
}

function isTail(ch) { return ch === '\u0640' || isDiac(ch); }

function findMatches(qNorm, surahFilter) {
    const bound = surahFilter ? null : quranSearchUpperBound();
    const surahRange = surahFilter ? [surahFilter] : Array.from({ length: 114 }, (_, i) => i + 1);

    const q = buildQuery(qNorm);
    const parts = q.folded.split(/\s+/).filter(Boolean);
    const src = parts.map(esc).join('\\s*');
    const reTest = parts.length ? new RegExp(src) : null;
    const qLoose = normalizeLoose(qNorm).normalized;

    function rangesOf(ayahText, mode, isLoose, check) {
        const r = isLoose ? normalizeLoose(ayahText) : normalizeVerse(ayahText, mode);
        const aNorm = r.normalized, aMap = r.map, out = [];
        if (isLoose) {
            let from = 0;
            while (true) {
                const idx = aNorm.indexOf(qLoose, from);
                if (idx === -1) break;
                out.push([idx, qLoose.length]);
                from = idx + qLoose.length;
            }
        } else {
            const re = new RegExp(src, 'g');
            let mt;
            while ((mt = re.exec(aNorm)) !== null) {
                if (!mt[0].length) { re.lastIndex++; continue; }
                if (!check || verify(ayahText, aNorm, aMap, mt.index, mt[0].length, q.feats)) out.push([mt.index, mt[0].length]);
                re.lastIndex = mt.index + 1; // نسمح بتطابق متداخل بسيط عشان التدقيق مايفوّتش مكان تاني
            }
        }
        return { out, aMap };
    }

    function scan(modes, isLoose) {
        const results = [];
        outer:
        for (const surahNum of surahRange) {
            const s = QURAN_OFFLINE_DATA[String(surahNum)];
            if (!s || !Array.isArray(s.verses)) continue;
            for (let i = 0; i < s.verses.length; i++) {
                const ayahNumInSurah = i + 1;
                if (bound && (surahNum > bound[0] || (surahNum === bound[0] && ayahNumInSurah >= bound[1]))) break outer;
                const ayahText = verseText(surahNum, i, s);

                let found = null;
                for (const m of modes) {
                    const str = verseStr(m, surahNum, i, ayahText);
                    if (isLoose ? str.indexOf(qLoose) === -1 : !reTest.test(str)) continue;
                    const r = rangesOf(ayahText, m, isLoose, !isLoose);
                    if (r.out.length) { found = r; break; }
                }
                if (!found) continue;

                // نشيل التطابقات المتداخلة ونبني الهايلايت
                let html = '', cursor = 0, lastEnd = -1;
                found.out.forEach(([idx, len]) => {
                    if (idx < lastEnd) return;
                    lastEnd = idx + len;
                    const rs = found.aMap[idx];
                    let re2 = found.aMap[idx + len - 1] + 1;
                    while (re2 < ayahText.length && isTail(ayahText[re2])) re2++; // التشكيل/التطويل الملزّق في آخر الحرف
                    if (rs < cursor) return;
                    html += escapeHtml(ayahText.slice(cursor, rs));
                    html += `<span class="quran-search-highlight">${escapeHtml(ayahText.slice(rs, re2))}</span>`;
                    cursor = re2;
                });
                html += escapeHtml(ayahText.slice(cursor));
                results.push({ surahNum, ayahNumInSurah, html, surahName: s.name });
            }
        }
        return results;
    }

    let results = reTest ? scan([2, 0, 1, 3], false) : [];
    // مفيش تطابق دقيق: نجرب المتسامح (لازم 4 حروف على الأقل عشان مايطلعش نتايج عشوائية)
    if (!results.length && qLoose.length >= 4) results = scan(['loose'], true);
    return { results, truncated: false };
}

try {
    if (typeof quranFindSearchMatches !== 'function' || typeof quranNormalizeForSearch !== 'function' ||
        typeof QURAN_OFFLINE_DATA === 'undefined' || typeof quranSearchUpperBound !== 'function' ||
        typeof escapeHtml !== 'function' || typeof QURAN_DIACRITIC_CHAR_RE === 'undefined') return;
    const original = quranFindSearchMatches;
    window.quranFindSearchMatches = function (qNorm, surahFilter) {
        try { return findMatches(qNorm, surahFilter); }
        catch (e) { try { console.warn('quransearch fallback', e); } catch (z) {} return original(qNorm, surahFilter); }
    };
    window.__quranSearchFixInstalled = true;
} catch (e) { try { console.warn('quransearch install failed', e); } catch (z) {} }
})();
