/* quransearch.js — تحسين البحث النصي في القرآن (تبويب القرآن + أداة البحث بتاعة المدرب).
   المشكلة: المصحف بيكتب «يا» بتطويل وألف خنجرية ومن غير مسافة بعدها («يَـٰٓأَهۡلَ»)، وبيكتب «التوراة» بـ «ىٰ»، و«آمنوا» بـ «ءا»...
   فكتابة الناس العادية («قل يا اهل الكتاب») ماكانتش بتطابق.
   الحل: بيستبدل quranFindSearchMatches (نفس الاسم ونفس الشكل بالظبط) بنسخة بتتعامل مع ده كله:
     1) مرحلة دقيقة: تطابق مع تجاهل التشكيل والتطويل، وى/ي، وة/ه، وءا/ا، والمسافة اختيارية (بس من غير ما كلمة تلزق في كلمة تانية في النص).
     2) لو المرحلة الدقيقة مرجّعتش حاجة: مرحلة متسامحة بتقارن هيكل الحروف الساكنة (من غير حروف المد والهمزات)، بشرط 4 حروف على الأقل.
   بتشتغل بعد تحميل الصفحة، ولو أي حاجة ناقصة بتسيب البحث القديم زي ما هو. */
(function () {
'use strict';
if (window.__quranSearchFixInstalled) return;

const DROP_LOOSE = /[اأإآٱءئؤويى]/;
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// توحيد حروف الاستعلام: من غير تطويل، ى→ي، ة→ه، وءا→ا
function foldQuery(s) {
    let out = '';
    for (let i = 0; i < s.length; i++) {
        const ch = s[i];
        if (ch === '\u0640') continue;
        if (ch === 'ء' && s[i + 1] === 'ا') continue;
        out += ch === 'ى' ? 'ي' : (ch === 'ة' ? 'ه' : ch);
    }
    return out;
}

// نص الآية بعد التطبيع (بنفس مبدأ quranNormalizeForSearch + توحيد إضافي). mode: 2 / 0 / 1 / 3
// 3 = زي 0 بس الـ «ى» اللي بعدها ألف خنجرية بتتشال (ٱلتَّوۡرَىٰةَ ← التوراه)
function normalizeVerse(text, mode) {
    const r = quranNormalizeForSearch(text, mode === 3 ? 0 : mode);
    const s = r.normalized;
    let n = '';
    const map = [];
    for (let i = 0; i < s.length; i++) {
        const ch = s[i];
        if (ch === '\u0640') continue;
        if (ch === 'ء' && s[i + 1] === 'ا') continue;
        if (mode === 3 && text[r.map[i]] === 'ى' && i + 1 < s.length && text[r.map[i + 1]] === '\u0670') continue;
        n += ch === 'ى' ? 'ي' : (ch === 'ة' ? 'ه' : ch);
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
        if (QURAN_DIACRITIC_CHAR_RE.test(ch) || ch === '\u0640' || /\s/.test(ch) || DROP_LOOSE.test(ch)) continue;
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

function isTail(ch) { return ch === '\u0640' || QURAN_DIACRITIC_CHAR_RE.test(ch); }

function findMatches(qNorm, surahFilter) {
    const bound = surahFilter ? null : quranSearchUpperBound();
    const surahRange = surahFilter ? [surahFilter] : Array.from({ length: 114 }, (_, i) => i + 1);

    const parts = foldQuery(qNorm).split(/\s+/).filter(Boolean);
    const src = parts.map(esc).join('\\s*');
    const reTest = parts.length ? new RegExp(src) : null;
    const qLoose = normalizeLoose(qNorm).normalized;

    function scan(modes, isLoose) {
        const results = [];
        outer:
        for (const surahNum of surahRange) {
            const s = QURAN_OFFLINE_DATA[String(surahNum)];
            if (!s || !Array.isArray(s.verses)) continue;
            for (let i = 0; i < s.verses.length; i++) {
                const ayahNumInSurah = i + 1;
                if (bound && (surahNum > bound[0] || (surahNum === bound[0] && ayahNumInSurah >= bound[1]))) break outer;
                const ayahText = s.verses[i];

                let hitMode = null;
                for (const m of modes) {
                    const str = verseStr(m, surahNum, i, ayahText);
                    if (isLoose ? str.indexOf(qLoose) !== -1 : reTest.test(str)) { hitMode = m; break; }
                }
                if (hitMode === null) continue;

                // نحدد كل التطابقات في الآية عشان نهايلايتها
                const r = isLoose ? normalizeLoose(ayahText) : normalizeVerse(ayahText, hitMode);
                const aNorm = r.normalized, aMap = r.map;
                const ranges = [];
                if (isLoose) {
                    let from = 0;
                    while (true) {
                        const idx = aNorm.indexOf(qLoose, from);
                        if (idx === -1) break;
                        ranges.push([idx, qLoose.length]);
                        from = idx + qLoose.length;
                    }
                } else {
                    const re = new RegExp(src, 'g');
                    let mt;
                    while ((mt = re.exec(aNorm)) !== null) {
                        if (!mt[0].length) { re.lastIndex++; continue; }
                        ranges.push([mt.index, mt[0].length]);
                    }
                }
                let html = '';
                let cursor = 0;
                ranges.forEach(([idx, len]) => {
                    const rs = aMap[idx];
                    let re2 = aMap[idx + len - 1] + 1;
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
