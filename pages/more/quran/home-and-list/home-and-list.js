/* pages/more/quran/home-and-list/home-and-list.js — كارت "استماع للقراء" في الواجهة الرئيسية */
// ===== كارت "استماع للقراء" في الواجهة الرئيسية =====
    const QURAN_FEATURED_RECITER_IDS = ['alafasy', 'husary', 'abdulbasitmurattal', 'abdurrahmaansudais'];

    function renderQuranFeaturedReciters() {
        const wrap = document.getElementById('quranFeaturedReciterList');
        if (!wrap) return;
        const list = QURAN_RECITERS.filter(r => QURAN_FEATURED_RECITER_IDS.includes(r.seedKey));
        wrap.innerHTML = list.map(r => `
            <div class="quran-featured-reciter-row${String(r.id) === String(quranReciter) ? ' active' : ''}" onclick="quranPreviewReciter('${r.id}')">
                ${r.photo ? `<img class="quran-featured-reciter-photo" src="${r.photo}" alt="${r.name}">` : ''}
                <div class="quran-featured-reciter-name">${r.name}</div>
                <button class="quran-featured-play-btn">▶️</button>
            </div>
        `).join('');
    }

    // بيشغّل معاينة سريعة (أول آية في الفاتحة) بصوت القارئ ده، وبيخليه القارئ المختار
    async function quranPreviewReciter(id) {
        quranReciter = id;
        try { localStorage.setItem('app_quran_reciter', String(id)); } catch (e) {}
        renderQuranFeaturedReciters();
        try {
            stopAllSoundPreviews();
            if (!quranAudioEl) {
                quranAudioEl = new Audio();
                quranAudioElMode = 'preview';
                quranAttachAudioListeners(quranAudioEl, 'preview');
                quranAudioEl.volume = Math.min(1, quranBoostLevel);
            }
            const audioUrl = quranBuildAudioUrl(id, 1, 1);
            if (!audioUrl) { showToast('⚠️ الصوت مش متاح لهذا القارئ'); return; }
            quranCurrentSurah = null;
            quranPlayingAyah = null;
            quranAudioEl.src = audioUrl;
            quranAudioEl.play().catch(err => { if (err && err.name === 'AbortError') return; showToast('⚠️ تعذّر تشغيل الصوت'); });
            const bar = document.getElementById('quranPlayerBar');
            bar.classList.add('open');
            document.getElementById('quranPlayerToggleBtn').textContent = '⏸️';
            document.getElementById('quranPlayerMain').textContent = 'الفاتحة — آية ١ (معاينة)';
            const reciter = QURAN_RECITERS.find(r => r.id === id);
            document.getElementById('quranPlayerSub').textContent = reciter ? reciter.name : '';
        } catch (e) {
            showToast('⚠️ تعذّر تشغيل المعاينة');
        }
    }

    // ===== كارت "آية اليوم" في الواجهة الرئيسية =====
    function quranAyahOfDayNumber() {
        // بيتحسب من عدد الأيام منذ تاريخ ثابت (مش "يوم في السنة")، عشان ميتكررش نفس الترتيب كل سنة
        // (لو كان بالطريقة القديمة: يوم 1 يناير هيدي نفس الآية كل سنة، ويوم 2 يناير كذلك... وهكذا)
        const QURAN_AOD_EPOCH = Date.UTC(2024, 0, 1); // نقطة بداية ثابتة
        const now = new Date();
        const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
        const daysSinceEpoch = Math.floor((todayUtc - QURAN_AOD_EPOCH) / 86400000);
        return (((daysSinceEpoch % 6236) + 6236) % 6236) + 1; // رقم عام من 1 لـ 6236 (بيدعم تواريخ قبل الـ epoch كمان)
    }

    async function loadQuranAyahOfDay() {
        const todayKey = new Date().toISOString().slice(0, 10);
        let cached = null;
        try { cached = JSON.parse(localStorage.getItem('app_quran_ayah_of_day') || 'null'); } catch (e) {}
        if (cached && cached.date === todayKey) { renderQuranAyahOfDay(cached.data); return; }
        try {
            const num = quranAyahOfDayNumber();
            const { surah, ayah } = await quranGlobalNumberToSurahAyah(num);
            const data = await quranFetchAyahText(surah, ayah);
            try { localStorage.setItem('app_quran_ayah_of_day', JSON.stringify({ date: todayKey, data })); } catch (e) {}
            renderQuranAyahOfDay(data);
        } catch (e) {
            document.getElementById('quranAodText').textContent = '⚠️ تعذّر تحميل آية اليوم';
        }
    }

    function renderQuranAyahOfDay(data) {
        document.getElementById('quranAodText').textContent = data.text;
        document.getElementById('quranAodRef').textContent = `${data.surah.name} (${data.numberInSurah})`;
    }

    function quranOpenAyahOfDay() {
        let cached = null;
        try { cached = JSON.parse(localStorage.getItem('app_quran_ayah_of_day') || 'null'); } catch (e) {}
        if (!cached || !cached.data) return;
        openSurah(cached.data.surah.number, cached.data.numberInSurah);
    }

    function quranShareAyahOfDay() {
        let cached = null;
        try { cached = JSON.parse(localStorage.getItem('app_quran_ayah_of_day') || 'null'); } catch (e) {}
        if (!cached || !cached.data) return;
        const text = `${cached.data.text}\n— ${cached.data.surah.name} (${cached.data.numberInSurah})`;
        if (navigator.share) {
            navigator.share({ text }).catch(() => {});
        } else if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(() => showToast('📋 اتنسخت آية اليوم')).catch(() => {});
        } else {
            showToast('المشاركة مش متاحة دلوقتي');
        }
    }

    // ===== التنقل بين الواجهة الرئيسية وقايمة السور =====
    function quranOpenMushaf() {
        document.getElementById('quranHomeView').style.display = 'none';
        document.getElementById('quranListView').style.display = 'block';
        quranSwitchListTab('surah');
        renderQuranHomeProgress();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function quranBackToHome() {
        quranStopAudio();
        document.getElementById('quranListView').style.display = 'none';
        document.getElementById('quranReadingView').style.display = 'none';
        document.getElementById('quranBookmarksPageView').style.display = 'none';
        document.getElementById('quranWeakPageView').style.display = 'none';
        document.getElementById('quranListenDownloadPageView').style.display = 'none';
        document.getElementById('quranReciterDownloadPageView').style.display = 'none';
        document.getElementById('quranHomeView').style.display = 'block';
        renderQuranHomeProgress();
        renderQuranBookmarksHomeCard();
        if (window.QuranWeak) QuranWeak.renderHome();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function renderQuranSurahList() {
        const wrap = document.getElementById('quranSurahListWrap');
        if (!wrap) return;
        if (!quranSurahList) { wrap.innerHTML = `<div class="quran-empty-state">⏳ جاري تحميل قايمة السور...</div>`; return; }
        const q = (document.getElementById('quranSearchInput')?.value || '').trim();
        let list = quranSurahList;
        if (q) {
            const qn = parseInt(q);
            list = quranSurahList.filter(s => s.name.includes(q) || (s.englishName || '').toLowerCase().includes(q.toLowerCase()) || (!isNaN(qn) && s.number === qn));
        }
        if (!list.length) { wrap.innerHTML = `<div class="quran-empty-state">مفيش نتائج مطابقة 🔍</div>`; return; }
        wrap.innerHTML = list.map(s => `
            <div class="quran-surah-item" onclick="openSurah(${s.number})">
                <div class="quran-surah-num">${s.number}</div>
                <div class="quran-surah-info">
                    ${quranArabicOnlyNames ? '' : `<div class="quran-surah-name">${escapeHtml(s.englishName || '')}</div>`}
                    <div class="quran-surah-meta">${QURAN_REVELATION_AR[s.revelationType] || s.revelationType} · ${s.numberOfAyahs} آية</div>
                </div>
                <div class="quran-surah-arabic">${s.name}</div>
            </div>
        `).join('');
    }

    // ===== تبويبات قايمة المصحف: السورة / الأجزاء / علامات / ملاحظات =====
    function quranSwitchListTab(tab) {
        ['surah', 'juz', 'bookmarks', 'notes'].forEach(t => {
            document.getElementById(`quranTabBtn-${t}`).classList.toggle('active', t === tab);
            document.getElementById(`quranTabPane-${t}`).style.display = (t === tab) ? 'block' : 'none';
        });
        if (tab === 'juz') renderQuranJuzList();
        else if (tab === 'bookmarks') renderQuranBookmarksList();
        else if (tab === 'notes') renderQuranNotesList();
    }

    function quranGetSurahName(number) {
        const s = (quranSurahList || []).find(x => x.number === number);
        return s ? s.name : `سورة ${number}`;
    }

    function renderQuranJuzList() {
        const wrap = document.getElementById('quranJuzListWrap');
        if (!wrap) return;
        wrap.innerHTML = QURAN_JUZ_STARTS.map(([surah, ayah], i) => `
            <div class="quran-surah-item" onclick="openSurah(${surah}, ${ayah})">
                <div class="quran-surah-num">${i + 1}</div>
                <div class="quran-surah-info">
                    <div class="quran-surah-name">الجزء ${i + 1}</div>
                    <div class="quran-surah-meta">يبدأ من ${escapeHtml(quranGetSurahName(surah))} — آية ${ayah}</div>
                </div>
            </div>
        `).join('');
    }

    function renderQuranBookmarksList() {
        const wrap = document.getElementById('quranBookmarksListWrap');
        if (!wrap) return;
        if (!quranBookmarks.length) { wrap.innerHTML = `<div class="quran-empty-state">مفيش علامات مرجعية لسه 🔖</div>`; return; }
        const sorted = [...quranBookmarks].sort((a, b) => b.addedAt - a.addedAt);
        wrap.innerHTML = sorted.map(b => `
            <div class="quran-surah-item" onclick="openSurah(${b.surah}, ${b.ayah})">
                <div class="quran-surah-num">🔖</div>
                <div class="quran-surah-info">
                    <div class="quran-surah-name">${escapeHtml(b.surahName || quranGetSurahName(b.surah))}</div>
                    <div class="quran-surah-meta">آية ${b.ayah}</div>
                </div>
                <button class="icon-btn" onclick="event.stopPropagation(); quranRemoveBookmarkFromList(${b.surah}, ${b.ayah})">🗑️</button>
            </div>
        `).join('');
    }

    function quranRemoveBookmarkFromList(surah, ayah) {
        const idx = quranBookmarks.findIndex(b => b.surah === surah && b.ayah === ayah);
        if (idx >= 0) { quranBookmarks.splice(idx, 1); saveQuranBookmarks(); renderQuranBookmarksList(); renderQuranBookmarksHomeCard(); showToast('اتشالت العلامة المرجعية 🗑️'); }
    }

    function renderQuranNotesList() {
        const wrap = document.getElementById('quranNotesListWrap');
        if (!wrap) return;
        const keys = Object.keys(quranNotes);
        if (!keys.length) { wrap.innerHTML = `<div class="quran-empty-state">مفيش ملاحظات لسه 📝</div>`; return; }
        wrap.innerHTML = keys.map(key => {
            const [surah, ayah] = key.split(':').map(Number);
            const note = quranNotes[key];
            return `
                <div class="quran-surah-item" onclick="openSurah(${surah}, ${ayah})">
                    <div class="quran-surah-num">📝</div>
                    <div class="quran-surah-info">
                        <div class="quran-surah-name">${escapeHtml(quranGetSurahName(surah))} — آية ${ayah}</div>
                        <div class="quran-surah-meta">${escapeHtml(note)}</div>
                    </div>
                </div>
            `;
        }).join('');
    }

    async function openSurah(number, jumpToAyahInSurah, autoOpenMenu) {
        document.getElementById('quranHomeView').style.display = 'none';
        document.getElementById('quranListView').style.display = 'none';
        document.getElementById('quranBookmarksPageView').style.display = 'none';
        document.getElementById('quranWeakPageView').style.display = 'none';
        document.getElementById('quranListenDownloadPageView').style.display = 'none';
        document.getElementById('quranReciterDownloadPageView').style.display = 'none';
        document.getElementById('quranReadingView').style.display = 'block';
        document.getElementById('quranAyahsWrap').innerHTML = `<div class="quran-empty-state">⏳ جاري تحميل الآيات...</div>`;
        document.getElementById('quranBismillahWrap').innerHTML = '';
        quranRevokeOfflineAudioUrls();
        quranCurrentSurah = null;
        window.scrollTo({ top: 0, behavior: 'smooth' });
        quranInitReadingHeaderToggle();

        const meta = (quranSurahList || []).find(s => s.number === number);
        document.getElementById('quranReadingMain').textContent = meta ? meta.name : `سورة ${number}`;
        document.getElementById('quranReadingSub').textContent = meta ? `${QURAN_REVELATION_AR[meta.revelationType] || meta.revelationType} · ${meta.numberOfAyahs} آية` : '';

        try {
            // النص بيتاخد دايمًا من البيانات المحلية (من غير نت)
            const s = QURAN_OFFLINE_DATA[String(number)];
            let combined = ((s && s.verses) || []).map((text, i) => ({
                number: null,
                numberInSurah: i + 1,
                text,
                audio: null
            }));

            // الصوت بيتبني من روابط ثابتة على everyayah.com (مفيش أي طلب شبكة لازم قبل التشغيل)
            combined = combined.map(a => ({ ...a, audio: quranBuildAudioUrl(quranReciter, number, a.numberInSurah) }));

            // لو بيانات التجويد اتحمّلت قبل كده ومفعّلة، بنضيف a.tajweedHtml لكل آية من النسخة المخزّنة في IndexedDB
            if ((quranTajweedColoringEnabled || quranMaddEnabled || quranIzharEnabled || quranHamsEnabled) && localStorage.getItem('quranTajweedDownloadedAll_v2') === '1') {
                try {
                    const storedTajweed = await quranTajweedDBGet(number);
                    if (Array.isArray(storedTajweed)) {
                        combined = combined.map((a, i) => storedTajweed[i]
                            ? { ...a, tajweedHtml: quranParseTajweedHtml(storedTajweed[i]), tajweedPositions: quranExtractTajweedPositions(storedTajweed[i]) }
                            : a);
                    }
                } catch (e) { /* لو حصل خطأ في القراءة، هيفضل يعرض النص العادي من غير تلوين */ }
            }

            quranCurrentSurah = { number, meta, ayahs: combined };
            renderQuranReading(jumpToAyahInSurah, autoOpenMenu, true);
            document.getElementById('quranTajweedLegend').classList.toggle('open', quranTajweedLegendEnabledSetting);
            quranRenderTajweedColorRow();
            // لو السورة دي متحمّلة بصوت القارئ الحالي، نجهّز روابط محلية (blob) لكل آية في الخلفية
            // عشان التشغيل ياخدها من الكاش على طول من غير ما يحاول يتصل بالنت الأول
            if (quranIsDownloaded(quranReciter, number)) quranPreloadOfflineAudioForCurrentSurah(number);
        } catch (e) {
            document.getElementById('quranAyahsWrap').innerHTML = `<div class="quran-empty-state">⚠️ تعذّر تحميل السورة.<br><br><button class="btn" onclick="openSurah(${number})">إعادة المحاولة</button></div>`;
        }
    }

    let quranRenderToken = 0;

    // ===== قايمة افتراضية: الكروت اللي بعيدة عن الشاشة بتتشال من الصفحة (بيفضل مكانها فاضي بنفس الطول)،
    // والقريبة منها بس (حوالي ٢ شاشة فوق وتحت) هي اللي بتتبني — فالبقرة بقت صفحتها خفيفة زي أي سورة قصيرة
    const QV = { byNum: new Map(), rowEl: new Map(), mounted: new Set(), near: null, scrollFn: null, sweepT: 0, hydT: 0 };
    function quranVEstimate(a) { return Math.round(150 + String(a.text || '').length * 1.7); }
    function quranVPinned(row) {
        const n = Number(row.dataset.n);
        if (typeof quranPlayingAyah !== 'undefined' && quranPlayingAyah === n) return true;
        if (row.querySelector('.qtts-btn.active, .qtw-on')) return true;
        try { const sel = window.getSelection(); if (sel && !sel.isCollapsed && sel.anchorNode && row.contains(sel.anchorNode)) return true; } catch (e) {}
        return false;
    }
    function quranVMount(row) {
        if (!row || row.dataset.m === '1') return false;
        const a = QV.byNum.get(Number(row.dataset.n));
        if (!a || !quranCurrentSurah) return false;
        row.innerHTML = renderQuranAyahCardInner(a);
        row.dataset.m = '1';
        row.classList.remove('qv-ph');
        row.style.height = '';
        QV.mounted.add(row);
        try {
            if (typeof quranPlayingAyah !== 'undefined' && quranPlayingAyah === a.numberInSurah && row.firstElementChild) row.firstElementChild.classList.add('quran-ayah-playing');
        } catch (e) {}
        return true;
    }
    function quranVUnmount(rows) {
        const hs = rows.map(r => r.offsetHeight);          // قراءات الأول
        rows.forEach((r, i) => {                           // وبعدين كتابة (عشان ما نعملش layout كل مرة)
            if (hs[i] > 0) r.style.height = hs[i] + 'px';
            r.classList.add('qv-ph');
            r.innerHTML = '';
            r.dataset.m = '0';
            QV.mounted.delete(r);
        });
    }
    function quranVAfterMount() {
        if (QV.hydT) return;
        QV.hydT = requestAnimationFrame(() => {
            QV.hydT = 0;
            try { quranHydrateInlineTafsir(document.getElementById('quranAyahsWrap')); } catch (e) {}
        });
    }
    function quranVSweep() {
        const wrap = document.getElementById('quranAyahsWrap');
        if (!wrap || wrap.offsetParent === null || !QV.mounted.size) return;
        const vh = window.innerHeight, far = vh * 5;
        const out = [];
        QV.mounted.forEach(r => {
            if (!r.isConnected) { QV.mounted.delete(r); return; }
            const b = r.getBoundingClientRect();
            if ((b.bottom < -far || b.top > vh + far) && !quranVPinned(r)) out.push(r);
        });
        if (out.length) quranVUnmount(out);
    }
    function quranVTeardown() {
        if (QV.near) { QV.near.disconnect(); QV.near = null; }
        if (QV.scrollFn) { window.removeEventListener('scroll', QV.scrollFn); QV.scrollFn = null; }
        if (QV.sweepT) { clearTimeout(QV.sweepT); QV.sweepT = 0; }
        if (QV.hydT) { cancelAnimationFrame(QV.hydT); QV.hydT = 0; }
        QV.byNum = new Map(); QV.rowEl = new Map(); QV.mounted = new Set();
    }
    function quranVSetup(wrap) {
        wrap.querySelectorAll('.quran-ayah-row').forEach(r => QV.rowEl.set(Number(r.dataset.n), r));
        if (!('IntersectionObserver' in window)) { QV.rowEl.forEach(r => quranVMount(r)); return; }
        QV.near = new IntersectionObserver(entries => {
            let any = false;
            entries.forEach(e => { if (e.isIntersecting && quranVMount(e.target)) any = true; });
            if (any) quranVAfterMount();
        }, { rootMargin: '200% 0px' });
        QV.rowEl.forEach(r => QV.near.observe(r));
        QV.scrollFn = () => { if (!QV.sweepT) QV.sweepT = setTimeout(() => { QV.sweepT = 0; quranVSweep(); }, 500); };
        window.addEventListener('scroll', QV.scrollFn, { passive: true });
    }
    // تتبّع القراءة لقسم التقارير: الآية بتتحسب مقروءة لما تفضل ظاهرة على الشاشة ثانيتين
    const __rpOrigVSetup = quranVSetup;
    quranVSetup = function (wrap) { __rpOrigVSetup(wrap); try { rpReadTrack(wrap); } catch (e) { } };
    function quranVMountAround(n, r) {
        r = r == null ? 3 : r;
        for (let k = n - r; k <= n + r; k++) { const row = QV.rowEl.get(k); if (row) quranVMount(row); }
        quranVAfterMount();
    }
    // بترجّع كارت الآية (وبتبنيه لو كان فاضي)
    function quranVGetCard(n) {
        const row = QV.rowEl.get(Number(n));
        if (!row) return document.getElementById(`quranAyah-${n}`);
        if (row.dataset.m !== '1') { quranVMount(row); quranVAfterMount(); }
        return row.firstElementChild;
    }
    // التمركز على آية: القفزة البعيدة فورية (عشان الأماكن بين الآيتين مقاسها تقدير)، وبنصحّح الموضع لما الكروت اللي حواليها تتبني
    function quranVCenter(el) {
        const far = Math.abs(el.getBoundingClientRect().top) > window.innerHeight * 3;
        el.scrollIntoView({ behavior: far ? 'auto' : 'smooth', block: 'center' });
        if (far) {
            let k = 0;
            const fix = () => {
                if (!el.isConnected || ++k > 4) return;
                const r = el.getBoundingClientRect();
                const want = (window.innerHeight - r.height) / 2;
                if (Math.abs(r.top - want) > 4) window.scrollBy(0, r.top - Math.max(0, want));
                setTimeout(fix, 150);
            };
            setTimeout(fix, 100);
        }
    }

    function renderQuranReading(jumpToAyahInSurah, autoOpenMenu, progressive) {
        if (!quranCurrentSurah) return;
        const { number, ayahs } = quranCurrentSurah;
        ++quranRenderToken;
        quranVTeardown();
        const bwrap = document.getElementById('quranBismillahWrap');
        if (bwrap) bwrap.innerHTML = '';

        const wrap = document.getElementById('quranAyahsWrap');
        ayahs.forEach(a => QV.byNum.set(a.numberInSurah, a));
        // كل الكروت بتتحط فاضية بطول تقديري حسب طول الآية (رخيص جدًا)، وبعدين بنبني القريب بس
        wrap.innerHTML = ayahs.map(a => `<div class="quran-ayah-row qv-ph" data-n="${a.numberInSurah}" data-m="0" style="height:${quranVEstimate(a)}px"></div>`).join('');
        quranVSetup(wrap);
        quranHideRefresh();
        // أول فتح: نبني أول كروت فورًا (أو اللي حوالين الآية المطلوبة) عشان مفيش لحظة فاضية
        const focusN = jumpToAyahInSurah || (ayahs[0] && ayahs[0].numberInSurah) || 1;
        quranVMountAround(focusN, jumpToAyahInSurah ? 2 : 5);
        quranHydrateInlineTafsir();
        quranFixStickyAyahs();
        try { quranCheckSurahEndReached(); } catch (e) {}

        if (jumpToAyahInSurah) {
            setTimeout(() => {
                const el = quranVGetCard(jumpToAyahInSurah);
                if (el) {
                    quranVMountAround(jumpToAyahInSurah, 2);
                    quranVCenter(el);
                    flashHighlight(el);
                    if (autoOpenMenu) openQuranAyahMenu(null, jumpToAyahInSurah);
                }
            }, 150);
        }
    }


    // تحويل رقم لأرقام هندية (عربية-هندية) زي المصحف
    function quranToArabicNum(n) {
        const d = ['٠','١','٢','٣','٤','٥','٦','٧','٨','٩'];
        return String(n).split('').map(c => /[0-9]/.test(c) ? d[Number(c)] : c).join('');
    }

    