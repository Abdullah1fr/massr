/* pages/more/quran/search/search.js — صفحة "عرض الكل" لعلامات التوقف صفحة البحث في القرآن (نصيًا) */
// ===== صفحة "عرض الكل" لعلامات التوقف =====
    // ===== صفحة البحث في القرآن (نصيًا) =====
    function quranOpenSearchPage() {
        document.getElementById('quranListView').style.display = 'none';
        document.getElementById('quranSearchPageView').style.display = 'block';
        const input = document.getElementById('quranFullSearchInput');
        if (input) { input.value = ''; }
        quranSearchSurahFilter = null;
        quranUpdateSearchScopeUI();
        quranRunFullSearch();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        setTimeout(() => { if (input) input.focus(); }, 250);
    }

    function quranBackFromSearchPage() {
        document.getElementById('quranSearchPageView').style.display = 'none';
        document.getElementById('quranListView').style.display = 'block';
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // ===== نطاق البحث (اتوسّع تدريجيًا على 3 مراحل — دلوقتي شامل القرآن كامل) =====
    const QURAN_SEARCH_JUZ_LIMIT = 30;

    // بيرجع [سورة, آية] نقطة أول آية برّة النطاق (يعني البحث بيقف قبلها)، أو null لو مفيش حد (كل القرآن)
    function quranSearchUpperBound() {
        if (QURAN_SEARCH_JUZ_LIMIT >= 30) return null;
        return QURAN_JUZ_STARTS[QURAN_SEARCH_JUZ_LIMIT] || null;
    }

    // ===== طريقة البحث: كامل القرآن (افتراضي) أو مقيّد بسورة واحدة =====
    let quranSearchSurahFilter = null; // رقم السورة لو المستخدم قيّد البحث، أو null لو بيدوّر في القرآن كله

    function quranUpdateSearchScopeUI() {
        const note = document.getElementById('quranSearchScopeNote');
        const chip = document.getElementById('quranSearchFilterChip');
        const chipLabel = document.getElementById('quranSearchFilterChipLabel');
        if (quranSearchSurahFilter) {
            const s = QURAN_OFFLINE_DATA[String(quranSearchSurahFilter)];
            if (chip) chip.style.display = 'flex';
            if (chipLabel) chipLabel.textContent = `📖 البحث مقيّد بسورة ${s ? s.name : quranSearchSurahFilter} بس`;
            if (note) note.textContent = '';
        } else {
            if (chip) chip.style.display = 'none';
            if (note) {
                note.textContent = QURAN_SEARCH_JUZ_LIMIT >= 30
                    ? '🔍 البحث شغال في القرآن كامل'
                    : `🔍 البحث شغال حاليًا في أول ${quranToArabicNum(QURAN_SEARCH_JUZ_LIMIT)} جزء بس (وهيتوسّع لاحقًا)`;
            }
        }
    }

    function quranClearSearchSurahFilter() {
        quranSearchSurahFilter = null;
        quranUpdateSearchScopeUI();
        quranRunFullSearch();
    }

    // إزالة التشكيل (الفتحة/الضمة/الكسرة/السكون/الشدة...) وتوحيد صور الألف والهمزة
    // عشان البحث يلاقي الكلمة حتى لو المستخدم كتبها من غير تشكيل (زي "كيف" بدل "كَيْفَ")
    const QURAN_DIACRITIC_CHAR_RE = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08D4-\u08E1\u08E3-\u08FF]/;
    function quranNormalizeSearchChar(ch) {
        if (ch === 'أ' || ch === 'إ' || ch === 'آ' || ch === 'ٱ') return 'ا';
        return ch;
    }
    // بيرجع { normalized, map } — map[i] هو index الحرف المقابل في النص الأصلي، عشان نقدر نرجع نحدد الهايلايت في النص الأصلي بتشكيله
    // mode: 2 (الافتراضي) = الخنجرية تتشال زي باقي التشكيل | 0 = الخنجرية تتحوّل لألف عادية (السماوات)
    // 1 = زي 0 بس الواو اللي بعدها خنجرية مباشرة تتحذف (الصلاة ← ٱلصَّلَوٰةَ)
    function quranNormalizeForSearch(text, mode) {
        let normalized = '';
        const map = [];
        for (let i = 0; i < text.length; i++) {
            const ch = text[i];
            if (ch === '\u0670' && (mode === 0 || mode === 1)) { normalized += 'ا'; map.push(i); continue; }
            if (QURAN_DIACRITIC_CHAR_RE.test(ch)) continue;
            if (mode === 1 && ch === 'و' && text[i + 1] === '\u0670') continue;
            normalized += quranNormalizeSearchChar(ch);
            map.push(i);
        }
        return { normalized, map };
    }

    let quranSearchDebounceTimer = null;
    function quranRunFullSearch() {
        clearTimeout(quranSearchDebounceTimer);
        quranSearchDebounceTimer = setTimeout(quranExecuteFullSearch, 150);
    }

    // بيدوّر على كل تطابقات كلمة البحث. لو surahFilter اتبعت، بيدوّر جوه السورة دي بس (وبيتجاهل حد الأجزاء)،
    // غير كده بيدوّر في كل السور المسموح بيها حسب QURAN_SEARCH_JUZ_LIMIT. بيرجع { results, truncated }
    function quranFindSearchMatches(qNorm, surahFilter) {
        const bound = surahFilter ? null : quranSearchUpperBound(); // [سورة, آية] أو null
        const results = [];
        const MAX_RESULTS = Infinity; // مفيش سقف: بنرجّع كل النتائج، والعرض بيتحمّل على دفعات عشان الجهاز ميتقلش
        let truncated = false;
        const surahRange = surahFilter ? [surahFilter] : Array.from({ length: 114 }, (_, i) => i + 1);

        outer:
        for (const surahNum of surahRange) {
            const s = QURAN_OFFLINE_DATA[String(surahNum)];
            if (!s || !Array.isArray(s.verses)) continue;
            for (let i = 0; i < s.verses.length; i++) {
                const ayahNumInSurah = i + 1;
                if (bound && (surahNum > bound[0] || (surahNum === bound[0] && ayahNumInSurah >= bound[1]))) break outer;

                const ayahText = s.verses[i];
                let aNorm = '', aMap = null;
                for (const m of [2, 0, 1]) {
                    const r = quranNormalizeForSearch(ayahText, m);
                    if (r.normalized.indexOf(qNorm) !== -1) { aNorm = r.normalized; aMap = r.map; break; }
                }
                if (!aMap) continue;

                // نحدد كل التطابقات في الآية دي عشان نهايلايتهم كلهم
                const ranges = [];
                let from = 0;
                while (true) {
                    const idx = aNorm.indexOf(qNorm, from);
                    if (idx === -1) break;
                    let origStart = aMap[idx];
                    let origEndExclusive = aMap[idx + qNorm.length - 1] + 1;
                    // نمد الهايلايت عشان يشمل أي تشكيل ملزّق فوق آخر حرف اتطابق
                    while (origEndExclusive < ayahText.length && QURAN_DIACRITIC_CHAR_RE.test(ayahText[origEndExclusive])) {
                        origEndExclusive++;
                    }
                    ranges.push([origStart, origEndExclusive]);
                    from = idx + qNorm.length;
                }

                // نبني نص الآية بالهايلايت (escape الأجزاء العادية، ونلوّن أجزاء التطابق)
                let html = '';
                let cursor = 0;
                ranges.forEach(([rs, re]) => {
                    html += escapeHtml(ayahText.slice(cursor, rs));
                    html += `<span class="quran-search-highlight">${escapeHtml(ayahText.slice(rs, re))}</span>`;
                    cursor = re;
                });
                html += escapeHtml(ayahText.slice(cursor));

                results.push({ surahNum, ayahNumInSurah, html, surahName: s.name });
                if (results.length >= MAX_RESULTS) { truncated = true; break outer; }
            }
        }
        return { results, truncated };
    }

    function quranSearchResultCardHtml(r) {
        return `
            <div class="quran-search-result-card" onclick="quranGoToSearchResult(${r.surahNum}, ${r.ayahNumInSurah})">
                <div class="quran-search-result-text">${r.html}</div>
                <div class="quran-search-result-meta">
                    <span class="quran-search-result-surah">سورة ${escapeHtml(r.surahName)} · آية ${quranToArabicNum(r.ayahNumInSurah)}</span>
                    <span class="quran-search-result-badge">${quranAyahSealSvg(quranToArabicNum(r.ayahNumInSurah))}</span>
                </div>
            </div>`;
    }

    // بيحتفظ بآخر كلمة بحث اتنفذت، عشان صفحة "نتائج سورة واحدة" تقدر تعيد البحث جواها لما تتفتح
    let quranLastSearchQueryNorm = '';
    let quranLastSearchQueryRaw = '';

    // ===== طريقة عرض نتائج البحث: surah (غلاف يفتح صفحة) | flat (آيات مباشرة) | accordion (غلاف بسهم تتفتح تحته الآيات) =====
    let quranSearchViewMode = 'surah';
    try { const m = localStorage.getItem('quranSearchViewMode'); if (m === 'surah' || m === 'flat' || m === 'accordion') quranSearchViewMode = m; } catch (e) {}
    let quranSearchCache = { results: [], groups: [], truncated: false };
    let quranFlatShown = 0;
    const QURAN_FLAT_PAGE = 60;
    let quranFlatObserver = null;

    function quranSetSearchViewMode(mode) {
        quranSearchViewMode = mode;
        try { localStorage.setItem('quranSearchViewMode', mode); } catch (e) {}
        quranRenderSearchResults();
    }

    function quranSearchViewBarHtml() {
        const modes = [['surah', 'أغلفة السور'], ['flat', 'آيات مباشرة'], ['accordion', 'أغلفة بسهم']];
        return `<div class="quran-search-view-bar">` + modes.map(([k, label]) =>
            `<button type="button" class="${quranSearchViewMode === k ? 'active' : ''}" onclick="quranSetSearchViewMode('${k}')">${label}</button>`
        ).join('') + `</div>`;
    }

    // عرض الآيات على طول (من غير أغلفة) — بيتحمّل على دفعات
    function quranRenderFlatList(wrap, results) {
        quranFlatShown = 0;
        wrap.insertAdjacentHTML('beforeend', `<div id="quranSearchFlatList"></div><div id="quranSearchFlatMore"></div>`);
        quranFlatShowMore();
    }
    function quranFlatShowMore() {
        const list = document.getElementById('quranSearchFlatList');
        const more = document.getElementById('quranSearchFlatMore');
        if (!list || !more) return;
        const all = quranSearchCache.results;
        const next = all.slice(quranFlatShown, quranFlatShown + QURAN_FLAT_PAGE);
        list.insertAdjacentHTML('beforeend', next.map(quranSearchResultCardHtml).join(''));
        quranFlatShown += next.length;
        if (quranFlatObserver) { quranFlatObserver.disconnect(); quranFlatObserver = null; }
        if (quranFlatShown < all.length) {
            more.innerHTML = `<button type="button" class="quran-search-more-btn" onclick="quranFlatShowMore()">عرض المزيد (باقي ${quranToArabicNum(all.length - quranFlatShown)})</button>`;
            if ('IntersectionObserver' in window) {
                const btn = more.firstElementChild;
                quranFlatObserver = new IntersectionObserver(entries => {
                    if (entries.some(e => e.isIntersecting)) quranFlatShowMore();
                }, { rootMargin: '400px' });
                quranFlatObserver.observe(btn);
            }
        } else {
            more.innerHTML = '';
        }
    }

    // غلاف بسهم: تدوس فتتفتح الآيات تحته
    function quranToggleSearchAccordion(surahNum) {
        const item = document.getElementById('qsacc-' + surahNum);
        if (!item) return;
        const body = item.querySelector('.quran-search-acc-body');
        const open = item.classList.toggle('open');
        if (open && !body.dataset.loaded) {
            const g = quranSearchCache.groups.find(x => x.surahNum === surahNum);
            body.innerHTML = g ? g.results.map(quranSearchResultCardHtml).join('') : '';
            body.dataset.loaded = '1';
        }
    }

    function quranRenderSearchResults() {
        const wrap = document.getElementById('quranFullSearchResultsWrap');
        if (!wrap) return;
        if (quranFlatObserver) { quranFlatObserver.disconnect(); quranFlatObserver = null; }
        const { results, groups, truncated } = quranSearchCache;
        if (!results.length) {
            wrap.innerHTML = `<div class="quran-empty-state">مفيش نتائج مطابقة 🔍</div>`;
            return;
        }

        // لو البحث مقيّد بسورة واحدة، بنعرض الآيات نفسها على طول (أصلًا سورة واحدة بس)
        if (quranSearchSurahFilter) {
            wrap.innerHTML = `<div class="quran-search-result-count">${quranToArabicNum(results.length)} نتيجة في سورة ${escapeHtml(results[0].surahName)}</div>`;
            quranRenderFlatList(wrap, results);
            return;
        }

        const scopeLabel = QURAN_SEARCH_JUZ_LIMIT >= 30 ? 'في القرآن كامل' : `في أول ${quranToArabicNum(QURAN_SEARCH_JUZ_LIMIT)} جزء`;
        const countLabel = `${quranToArabicNum(results.length)} نتيجة في ${quranToArabicNum(groups.length)} سورة ${scopeLabel}`;
        wrap.innerHTML = `<div class="quran-search-result-count">${countLabel}</div>` + quranSearchViewBarHtml();

        if (quranSearchViewMode === 'flat') {
            quranRenderFlatList(wrap, results);
        } else if (quranSearchViewMode === 'accordion') {
            wrap.insertAdjacentHTML('beforeend', groups.map(g => `
                <div class="quran-search-acc" id="qsacc-${g.surahNum}">
                    <div class="quran-surah-item" onclick="quranToggleSearchAccordion(${g.surahNum})">
                        <div class="quran-surah-num">${g.surahNum}</div>
                        <div style="flex:1; min-width:0;">
                            <div class="quran-surah-name">${escapeHtml(g.surahName)}</div>
                            <div class="quran-surah-meta">دوس عشان تظهر الآيات تحت</div>
                        </div>
                        <span class="quran-search-match-count">${quranToArabicNum(g.results.length)}</span>
                        <span class="quran-search-acc-arrow">▾</span>
                    </div>
                    <div class="quran-search-acc-body"></div>
                </div>`).join(''));
        } else {
            wrap.insertAdjacentHTML('beforeend', groups.map(g => `
                <div class="quran-surah-item" onclick="quranOpenSurahSearchResults(${g.surahNum})">
                    <div class="quran-surah-num">${g.surahNum}</div>
                    <div style="flex:1; min-width:0;">
                        <div class="quran-surah-name">${escapeHtml(g.surahName)}</div>
                        <div class="quran-surah-meta">دوس تفتح آيات السورة اللي فيها الكلمة</div>
                    </div>
                    <span class="quran-search-match-count">${quranToArabicNum(g.results.length)}</span>
                </div>`).join(''));
        }
    }

    function quranExecuteFullSearch() {
        const wrap = document.getElementById('quranFullSearchResultsWrap');
        if (!wrap) return;
        const qRaw = (document.getElementById('quranFullSearchInput')?.value || '').trim();
        const emptyMsg = `<div class="quran-empty-state">✍️ اكتب أي كلمة أو آية أو حرف عشان تبدأ البحث</div>`;
        if (!qRaw) {
            wrap.innerHTML = emptyMsg;
            quranLastSearchQueryNorm = ''; quranLastSearchQueryRaw = '';
            return;
        }
        const { normalized: qNorm } = quranNormalizeForSearch(qRaw);
        if (!qNorm) { wrap.innerHTML = emptyMsg; return; }
        quranLastSearchQueryNorm = qNorm;
        quranLastSearchQueryRaw = qRaw;

        const { results, truncated } = quranFindSearchMatches(qNorm, quranSearchSurahFilter);

        // تجميع النتائج حسب السورة (بالترتيب)
        const bySurah = new Map();
        results.forEach(r => {
            if (!bySurah.has(r.surahNum)) bySurah.set(r.surahNum, { surahNum: r.surahNum, surahName: r.surahName, results: [] });
            bySurah.get(r.surahNum).results.push(r);
        });
        quranSearchCache = { results, groups: [...bySurah.values()], truncated };
        quranRenderSearchResults();
    }

    // ===== صفحة "نتائج البحث جوه سورة واحدة" (الغلاف) =====
    function quranOpenSurahSearchResults(surahNum) {
        if (!quranLastSearchQueryNorm) return;
        document.getElementById('quranSearchPageView').style.display = 'none';
        document.getElementById('quranSearchSurahResultsView').style.display = 'block';
        const s = QURAN_OFFLINE_DATA[String(surahNum)];
        const title = document.getElementById('quranSearchSurahResultsTitle');
        if (title) title.textContent = `"${quranLastSearchQueryRaw}" في سورة ${s ? s.name : surahNum}`;

        const { results } = quranFindSearchMatches(quranLastSearchQueryNorm, surahNum);
        const wrap = document.getElementById('quranSearchSurahResultsWrap');
        wrap.innerHTML = results.length
            ? results.map(quranSearchResultCardHtml).join('')
            : `<div class="quran-empty-state">مفيش نتائج مطابقة 🔍</div>`;
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function quranBackFromSearchSurahResults() {
        document.getElementById('quranSearchSurahResultsView').style.display = 'none';
        document.getElementById('quranSearchPageView').style.display = 'block';
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function quranGoToSearchResult(surahNum, ayahNumInSurah) {
        document.getElementById('quranSearchSurahResultsView').style.display = 'none';
        quranBackFromSearchPage();
        openSurah(surahNum, ayahNumInSurah);
    }

    // ===== شيت اختيار طريقة البحث =====
    function openQuranSearchModeSheet() {
        document.getElementById('quranSearchModeBackdrop').classList.add('open');
        document.getElementById('quranSearchModeSheet').classList.add('open');
    }
    function closeQuranSearchModeSheet() {
        document.getElementById('quranSearchModeBackdrop').classList.remove('open');
        document.getElementById('quranSearchModeSheet').classList.remove('open');
    }

    // ===== شيت اختيار سورة للبحث المقيّد =====
    function openQuranSearchSurahPickSheet() {
        const filterInput = document.getElementById('quranSearchSurahPickFilter');
        if (filterInput) filterInput.value = '';
        quranRenderSearchSurahPickList();
        document.getElementById('quranSearchSurahPickBackdrop').classList.add('open');
        document.getElementById('quranSearchSurahPickSheet').classList.add('open');
    }
    function closeQuranSearchSurahPickSheet() {
        document.getElementById('quranSearchSurahPickBackdrop').classList.remove('open');
        document.getElementById('quranSearchSurahPickSheet').classList.remove('open');
    }
    function quranRenderSearchSurahPickList() {
        const list = document.getElementById('quranSearchSurahPickList');
        if (!list) return;
        const q = (document.getElementById('quranSearchSurahPickFilter')?.value || '').trim();
        const items = [];
        for (let n = 1; n <= 114; n++) {
            const s = QURAN_OFFLINE_DATA[String(n)];
            if (!s) continue;
            if (q && !s.name.includes(q) && String(n) !== q) continue;
            items.push({ n, name: s.name });
        }
        if (!items.length) { list.innerHTML = `<div class="quran-empty-state">مفيش نتائج مطابقة 🔍</div>`; return; }
        list.innerHTML = items.map(it => `
            <div class="qds-picker-item" onclick="quranSelectSearchSurahFilter(${it.n})">
                <div class="qds-picker-main">
                    <div class="qds-picker-title">${it.n}. ${escapeHtml(it.name)}</div>
                </div>
            </div>
        `).join('');
    }
    function quranSelectSearchSurahFilter(surahNum) {
        quranSearchSurahFilter = surahNum;
        closeQuranSearchSurahPickSheet();
        quranUpdateSearchScopeUI();
        quranRunFullSearch();
    }

    // ===== شيت الذهاب لآية برقمها =====
    function openQuranGoToAyahSheet() {
        const sel = document.getElementById('qgtaSurahSelect');
        if (sel && !sel.options.length) {
            let opts = '';
            for (let n = 1; n <= 114; n++) {
                const s = QURAN_OFFLINE_DATA[String(n)];
                if (!s) continue;
                opts += `<option value="${n}">${n}. ${escapeHtml(s.name)}</option>`;
            }
            sel.innerHTML = opts;
        }
        const err = document.getElementById('qgtaError');
        if (err) err.style.display = 'none';
        const ayahInput = document.getElementById('qgtaAyahInput');
        if (ayahInput) ayahInput.value = '';
        document.getElementById('quranGoToAyahBackdrop').classList.add('open');
        document.getElementById('quranGoToAyahSheet').classList.add('open');
    }
    function closeQuranGoToAyahSheet() {
        document.getElementById('quranGoToAyahBackdrop').classList.remove('open');
        document.getElementById('quranGoToAyahSheet').classList.remove('open');
    }
    function quranGoToAyahByNumber() {
        const surahNum = Number(document.getElementById('qgtaSurahSelect')?.value);
        const ayahNum = Number(document.getElementById('qgtaAyahInput')?.value);
        const err = document.getElementById('qgtaError');
        const s = QURAN_OFFLINE_DATA[String(surahNum)];
        if (!s || !ayahNum || ayahNum < 1 || ayahNum > s.count) {
            if (err) { err.style.display = 'block'; err.textContent = `⚠️ اكتب رقم آية صحيح — سورة ${s ? s.name : ''} فيها ${s ? s.count : ''} آية`; }
            return;
        }
        closeQuranGoToAyahSheet();
        document.getElementById('quranSearchSurahResultsView').style.display = 'none';
        document.getElementById('quranSearchPageView').style.display = 'none';
        document.getElementById('quranListView').style.display = 'none';
        openSurah(surahNum, ayahNum);
    }

    function quranOpenBookmarksPage() {
        document.getElementById('quranHomeView').style.display = 'none';
        document.getElementById('quranBookmarksPageView').style.display = 'block';
        const input = document.getElementById('quranBookmarksSearchInput');
        if (input) input.value = '';
        renderQuranBookmarksPageList();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function quranBackFromBookmarksPage() {
        document.getElementById('quranBookmarksPageView').style.display = 'none';
        document.getElementById('quranHomeView').style.display = 'block';
        renderQuranBookmarksHomeCard();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function renderQuranBookmarksPageList() {
        const wrap = document.getElementById('quranBookmarksPageListWrap');
        if (!wrap) return;
        if (!quranBookmarks.length) { wrap.innerHTML = `<div class="quran-empty-state">لسه معملتش أي علامة توقف 🔖</div>`; return; }
        const q = (document.getElementById('quranBookmarksSearchInput')?.value || '').trim();
        let list = [...quranBookmarks].sort((a, b) => b.addedAt - a.addedAt);
        if (q) {
            list = list.filter(b => (b.surahName || quranGetSurahName(b.surah)).includes(q));
        }
        if (!list.length) { wrap.innerHTML = `<div class="quran-empty-state">مفيش نتائج مطابقة 🔍</div>`; return; }
        wrap.innerHTML = list.map(b => `
            <div class="quran-surah-item" onclick="quranGoToBookmark(${b.surah}, ${b.ayah})">
                <div class="quran-surah-num">🔖</div>
                <div class="quran-surah-info">
                    <div class="quran-surah-name">${escapeHtml(b.surahName || quranGetSurahName(b.surah))}</div>
                    <div class="quran-surah-meta">آية ${b.ayah} · ${b.addedAt ? quranFormatDateShortAr(b.addedAt) : ''}</div>
                </div>
                <button class="icon-btn" onclick="event.stopPropagation(); quranRemoveBookmarkFromPage(${b.surah}, ${b.ayah})">🗑️</button>
            </div>
        `).join('');
    }

    function quranGoToBookmark(surah, ayah) {
        document.getElementById('quranBookmarksPageView').style.display = 'none';
        openSurah(surah, ayah, false);
    }

    function quranRemoveBookmarkFromPage(surah, ayah) {
        const idx = quranBookmarks.findIndex(b => b.surah === surah && b.ayah === ayah);
        if (idx >= 0) {
            quranBookmarks.splice(idx, 1);
            saveQuranBookmarks();
            renderQuranBookmarksPageList();
            renderQuranBookmarksHomeCard();
            showToast('اتشالت العلامة المرجعية 🗑️');
        }
    }

    