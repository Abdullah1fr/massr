/* pages/more/quran/tafsir/tafsir.js — الترجمة: ١٢ لغة من أشهر لغات العالم المصدر: Al Quran Cloud — طلب واحد بيجيب ترجمة القرآن كله، فبنخزنه في Index */
// ===== الترجمة: ١٢ لغة من أشهر لغات العالم =====
    // المصدر: Al Quran Cloud — طلب واحد بيجيب ترجمة القرآن كله، فبنخزنه في IndexedDB وبعد كده بيشتغل من غير نت.
    // كل لغة ليها أكتر من إصدار احتياطي لو الأول مش متاح.
    const QDS_TRANSLATIONS = [
        { id: 'en', name: 'English — الإنجليزية',    sub: 'Saheeh International',      editions: ['en.sahih'],                    dir: 'ltr' },
        { id: 'es', name: 'Español — الإسبانية',     sub: 'Julio Cortés',              editions: ['es.cortes', 'es.asad'],         dir: 'ltr' },
        { id: 'fr', name: 'Français — الفرنسية',     sub: 'Muhammad Hamidullah',       editions: ['fr.hamidullah'],                dir: 'ltr' },
        { id: 'ru', name: 'Русский — الروسية',       sub: 'Эльмир Кулиев',             editions: ['ru.kuliev'],                    dir: 'ltr' },
        { id: 'de', name: 'Deutsch — الألمانية',     sub: 'Abu Rida',                  editions: ['de.aburida', 'de.bubenheim'],   dir: 'ltr' },
        { id: 'tr', name: 'Türkçe — التركية',        sub: 'Diyanet İşleri',            editions: ['tr.diyanet', 'tr.ates'],        dir: 'ltr' },
        { id: 'id', name: 'Indonesia — الإندونيسية', sub: 'Bahasa Indonesia',          editions: ['id.indonesian'],                dir: 'ltr' },
        { id: 'ur', name: 'اردو — الأردية',           sub: 'فتح محمد جالندھری',         editions: ['ur.jalandhry'],                 dir: 'rtl' },
        { id: 'zh', name: '中文 — الصينية',           sub: 'Ma Jian',                   editions: ['zh.jian', 'zh.majian'],         dir: 'ltr' },
        { id: 'bn', name: 'বাংলা — البنغالية',        sub: 'Muhiuddin Khan',            editions: ['bn.bengali', 'bn.hoque'],       dir: 'ltr' },
        { id: 'pt', name: 'Português — البرتغالية',  sub: 'Samir El-Hayek',            editions: ['pt.elhayek'],                   dir: 'ltr' },
        { id: 'hi', name: 'हिन्दी — الهندية',          sub: 'Suhel Farooq Khan',         editions: ['hi.hindi', 'hi.farooq'],        dir: 'ltr' },
    ];
    let quranSelectedTranslationId = 'none';
    try { quranSelectedTranslationId = localStorage.getItem('quranTranslationId') || 'none'; } catch (e) {}
    if (quranSelectedTranslationId !== 'none' && !QDS_TRANSLATIONS.some(t => t.id === quranSelectedTranslationId)) quranSelectedTranslationId = 'none';

    let quranTranslationMem = { id: null, data: null }; // الترجمة المختارة محمّلة في الذاكرة: data[سورة-1][آية-1] = نص
    let quranTranslationDownloadingId = null;
    let quranTranslationDownloadInfo = '';
    let quranTranslationAbort = null;

    // ===== أوضاع عرض الترجمة والتفسير جوه كارت الآية =====
    // below: العربي كبير والترجمة تحته | only: الترجمة بس | top: الترجمة كبيرة والعربي صغير تحتها | side: الكارت نصين (العربي يمين والترجمة شمال)
    const QURAN_TRANSLATION_MODES = [['below', 'العربي ثم الترجمة'], ['only', 'الترجمة فقط'], ['top', 'الترجمة ثم العربي'], ['side', 'جنب بعض']];
    const QURAN_TAFSIR_MODES = [['modal', 'نافذة (من ⋮)'], ['below', 'تحت الآية'], ['only', 'التفسير فقط'], ['top', 'التفسير ثم الآية'], ['side', 'جنب بعض']];
    let quranTranslationMode = 'below';
    let quranTafsirMode = 'modal';
    try { const m = localStorage.getItem('quranTranslationMode'); if (QURAN_TRANSLATION_MODES.some(x => x[0] === m)) quranTranslationMode = m; } catch (e) {}
    try { const m = localStorage.getItem('quranTafsirMode'); if (QURAN_TAFSIR_MODES.some(x => x[0] === m)) quranTafsirMode = m; } catch (e) {}

    function quranModeBarHtml(modes, current, setter) {
        return modes.map(([k, label]) => `<button type="button" class="${current === k ? 'active' : ''}" onclick="${setter}('${k}')">${label}</button>`).join('');
    }
    function quranRenderTranslationModeBar() {
        const el = document.getElementById('qdsTranslationModeBar');
        if (el) el.innerHTML = quranModeBarHtml(QURAN_TRANSLATION_MODES, quranTranslationMode, 'quranSetTranslationMode');
    }
    function quranRenderTafsirModeBar() {
        const el = document.getElementById('qdsTafsirModeBar');
        if (el) el.innerHTML = quranModeBarHtml(QURAN_TAFSIR_MODES, quranTafsirMode, 'quranSetTafsirMode');
    }
    function quranSetTranslationMode(m) {
        quranTranslationMode = m;
        try { localStorage.setItem('quranTranslationMode', m); } catch (e) {}
        quranRenderTranslationModeBar();
        quranRerenderReadingKeepScroll();
    }
    function quranSetTafsirMode(m) {
        quranTafsirMode = m;
        try { localStorage.setItem('quranTafsirMode', m); } catch (e) {}
        // العرض جوه الكارت محتاج تفسير مختار؛ لو مفيش، نختار ابن كثير تلقائيًا (زي نافذة التفسير)
        if (m !== 'modal' && quranSelectedTafsirId === 'none') {
            quranSelectedTafsirId = 'ibnkathir';
            try { localStorage.setItem('quranTafsirId', 'ibnkathir'); } catch (e) {}
            quranUpdateTafsirValueLabel();
            quranRenderTafsirPicker();
        }
        quranRenderTafsirModeBar();
        quranRerenderReadingKeepScroll();
    }

    function quranOpenTranslationsDB() {
        return new Promise((resolve, reject) => {
            const req = indexedDB.open('quranTranslationsDB', 1);
            req.onupgradeneeded = () => { req.result.createObjectStore('translations'); };
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
    }
    async function quranTranslationDBPut(id, data) {
        const db = await quranOpenTranslationsDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction('translations', 'readwrite');
            tx.objectStore('translations').put(data, id);
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
    }
    async function quranTranslationDBGet(id) {
        const db = await quranOpenTranslationsDB();
        return new Promise((resolve, reject) => {
            const req = db.transaction('translations', 'readonly').objectStore('translations').get(id);
            req.onsuccess = () => resolve(req.result || null);
            req.onerror = () => reject(req.error);
        });
    }
    function quranTranslationIsDownloaded(id) {
        try { return localStorage.getItem('quranTranslationDownloaded:' + id) === '1'; } catch (e) { return false; }
    }

    // بيجيب ترجمة القرآن كله (طلب واحد) ويحوّلها لمصفوفة: ١١٤ سورة × نصوص الآيات، مع عدّاد حجم التحميل وإمكانية الإلغاء
    async function quranFetchTranslationEdition(def, onProgress, signal) {
        let lastErr = null;
        for (const ed of def.editions) {
            try {
                const res = await fetch(`https://api.alquran.cloud/v1/quran/${ed}`, signal ? { signal } : undefined);
                if (!res.ok) throw new Error('HTTP ' + res.status);
                let text = '';
                if (res.body && res.body.getReader) {
                    const reader = res.body.getReader();
                    const dec = new TextDecoder('utf-8');
                    let got = 0;
                    while (true) {
                        const { done, value } = await reader.read();
                        if (done) break;
                        got += value.length;
                        text += dec.decode(value, { stream: true });
                        if (onProgress) onProgress(got);
                    }
                    text += dec.decode();
                } else {
                    text = await res.text();
                }
                const json = JSON.parse(text);
                const surahs = json && json.data && json.data.surahs;
                if (!Array.isArray(surahs) || surahs.length !== 114) throw new Error('الرد مش كامل');
                const out = [];
                let total = 0;
                surahs.forEach(sr => {
                    const arr = [];
                    (sr.ayahs || []).forEach(a => { arr[a.numberInSurah - 1] = a.text || ''; total++; });
                    out[sr.number - 1] = arr;
                });
                if (total < 6000) throw new Error('الترجمة ناقصة');
                return out;
            } catch (e) {
                if (e && e.name === 'AbortError') throw e;
                console.error('quranFetchTranslationEdition failed:', ed, e && (e.name + ': ' + e.message));
                lastErr = e;
            }
        }
        throw lastErr || new Error('تعذّر تحميل الترجمة');
    }

    // تنزيل ترجمة لغة كاملة (القرآن كله) وتخزينها في الجهاز عشان تشتغل من غير نت
    async function quranDownloadTranslation(id) {
        const def = QDS_TRANSLATIONS.find(t => t.id === id);
        if (!def) return false;
        if (quranTranslationDownloadingId) {
            if (quranTranslationDownloadingId !== id) showToast('⏳ استنى تحميل الترجمة الحالية يخلص');
            return false;
        }
        quranTranslationDownloadingId = id;
        quranTranslationDownloadInfo = 'جاري التحميل…';
        quranTranslationAbort = (typeof AbortController !== 'undefined') ? new AbortController() : null;
        quranRenderTranslationPicker();
        try {
            const data = await quranFetchTranslationEdition(def, got => {
                quranTranslationDownloadInfo = `جاري التحميل… ${quranToArabicNum(Math.round(got / 1024))} ك.ب`;
                quranRenderTranslationPicker();
            }, quranTranslationAbort ? quranTranslationAbort.signal : undefined);
            await quranTranslationDBPut(id, data);
            try { localStorage.setItem('quranTranslationDownloaded:' + id, '1'); } catch (e) {}
            if (quranSelectedTranslationId === id) quranTranslationMem = { id, data };
            showToast('✅ اتحمّلت الترجمة كاملة، وهتشتغل من غير نت');
            return true;
        } catch (e) {
            if (e && e.name === 'AbortError') showToast('⏹️ اتلغى تحميل الترجمة');
            else showToast('⚠️ تعذّر تحميل الترجمة — ' + ((e && e.name === 'TypeError') ? 'تعذّر الاتصال بالنت' : ((e && e.message) || 'خطأ غير معروف')));
            return false;
        } finally {
            quranTranslationDownloadingId = null;
            quranTranslationAbort = null;
            quranRenderTranslationPicker();
        }
    }
    function quranCancelTranslationDownload() {
        if (quranTranslationAbort) quranTranslationAbort.abort();
    }

    // بيتأكد إن الترجمة دي جاهزة في الذاكرة: من الذاكرة، أو IndexedDB، أو بيحمّلها من النت لو أول مرة
    async function quranTranslationEnsureLoaded(id) {
        if (quranTranslationMem.id === id && quranTranslationMem.data) return true;
        if (!QDS_TRANSLATIONS.some(t => t.id === id)) return false;
        if (quranTranslationIsDownloaded(id)) {
            try {
                const stored = await quranTranslationDBGet(id);
                if (Array.isArray(stored) && stored.length === 114) { quranTranslationMem = { id, data: stored }; return true; }
            } catch (e) { console.error('quranTranslationEnsureLoaded: IndexedDB —', e); }
        }
        const ok = await quranDownloadTranslation(id);
        return ok && quranTranslationMem.id === id && !!quranTranslationMem.data;
    }

    // نص ترجمة آية (خام) — فاضي لو مفيش ترجمة مختارة/جاهزة
    function quranTranslationTextFor(surahNum, ayahNum) {
        if (quranSelectedTranslationId === 'none' || quranTranslationMem.id !== quranSelectedTranslationId || !quranTranslationMem.data) return '';
        const sr = quranTranslationMem.data[surahNum - 1];
        return (sr && sr[ayahNum - 1]) || '';
    }

    // بيركّب جسم كارت الآية (العربي + الترجمة + التفسير) حسب أوضاع العرض المختارة
    function quranComposeAyahBodyHtml(sNum, aNum, bismillahHtml, arabicBodyHtml) {
        const tTxt = quranTranslationTextFor(sNum, aNum);
        const tDef = QDS_TRANSLATIONS.find(t => t.id === quranSelectedTranslationId);
        const fDef = (quranTafsirMode !== 'modal' && quranSelectedTafsirId !== 'none') ? quranEffectiveTafsirDef() : null;
        const tMode = tTxt ? quranTranslationMode : null;
        const fMode = fDef ? quranTafsirMode : null;
        const hideArabic = tMode === 'only' || fMode === 'only';
        const smallArabic = !hideArabic && (tMode === 'top' || fMode === 'top');

        const tBlock = kind => `<div class="quran-ayah-translation qat-${kind}" dir="${tDef ? tDef.dir : 'ltr'}" lang="${quranSelectedTranslationId}"><div class="qtts-trow">${quranTtsBtnHtml('r:' + sNum + ':' + aNum)}</div>${escapeHtml(tTxt)}</div>`;
        const fBlock = kind => `<div class="quran-ayah-tafsir qat-${kind}" dir="rtl" data-s="${sNum}" data-a="${aNum}"><div class="qat-label"><span class="qat-name">📖 ${escapeHtml(fDef.name)}</span>${quranTtsBtnHtml('t:' + sNum + ':' + aNum)}</div><div class="qat-body">جاري تحميل التفسير…</div></div>`;

        const mains = [], belows = [], sides = [];
        [[tMode, tBlock], [fMode, fBlock]].forEach(([m, mk]) => {
            if (!m) return;
            if (m === 'only' || m === 'top') mains.push(mk('main'));
            else if (m === 'below') belows.push(mk('below'));
            else if (m === 'side') sides.push(mk('side'));
        });

        const stickyArabic = !hideArabic && !smallArabic && mains.length === 0 && (belows.length > 0 || sides.length > 0);
        const arabicHtml = hideArabic ? '' : `<div class="quran-ayah-text${smallArabic ? ' quran-ayah-text-small' : ''}${stickyArabic ? ' qat-sticky' : ''}${(quranTajweedLabelsActive() && (quranTajweedColoringEnabled || quranMaddEnabled || quranIzharEnabled || quranHamsEnabled)) ? ' qat-lbl' : ''}">${arabicBodyHtml}</div>`;
        const primary = (hideArabic ? '' : bismillahHtml) + mains.join('') + arabicHtml + belows.join('');
        if (sides.length) {
            return `<div class="quran-ayah-split"><div class="qas-main">${primary}</div><div class="qas-side">${sides.join('')}</div></div>`;
        }
        return primary;
    }

    // لو الآية نفسها طويلة (زي آية الدَّيْن) منثبتهاش عشان ماتاخدش الشاشة كلها وتخبي التفسير
    function quranFixStickyAyahs() {
        const limit = Math.max(120, window.innerHeight * 0.34);
        document.querySelectorAll('.quran-ayah-text.qat-sticky').forEach(el => {
            /* الآية الطويلة مش بتتشال من التثبيت: CSS بيحدّد أقصى ارتفاع ليها وبتتسكرول جوّاها */
        });
    }

    function quranRerenderReadingKeepScroll() {
        const rv = document.getElementById('quranReadingView');
        if (!quranCurrentSurah || !rv || rv.style.display === 'none') return;
        const y = window.scrollY;
        // نفتكر أول آية ظاهرة ومكانها، عشان نرجع لها بالظبط (الكروت اللي لسه ما اتبنتش مقاسها تقدير)
        let anchorN = null, anchorTop = 0;
        const mountedRows = document.querySelectorAll('#quranAyahsWrap .quran-ayah-row[data-m="1"]');
        for (let i = 0; i < mountedRows.length; i++) { const b = mountedRows[i].getBoundingClientRect(); if (b.bottom > 0) { anchorN = Number(mountedRows[i].dataset.n); anchorTop = b.top; break; } }
        renderQuranReading();
        const anchorRow = anchorN != null ? QV.rowEl.get(anchorN) : null;
        if (anchorRow) {
            quranVMountAround(anchorN, 3);
            window.scrollTo(0, window.scrollY + anchorRow.getBoundingClientRect().top - anchorTop);
        } else window.scrollTo(0, y);
    }

    async function quranApplySelectedTranslation() {
        if (quranSelectedTranslationId === 'none') {
            quranTranslationMem = { id: null, data: null };
            quranRerenderReadingKeepScroll();
            return;
        }
        const wanted = quranSelectedTranslationId;
        const ok = await quranTranslationEnsureLoaded(wanted);
        if (!ok && quranSelectedTranslationId === wanted) {
            // فشل التحميل (مفيش نت مثلًا): نرجع لـ"بدون ترجمة" عشان الاختيار ميفضلش معلّق على حاجة مش موجودة
            quranSelectedTranslationId = 'none';
            try { localStorage.setItem('quranTranslationId', 'none'); } catch (e) {}
            quranRenderTranslationPicker();
            quranUpdateTranslationValueLabel();
        }
        quranRerenderReadingKeepScroll();
    }

    function quranRenderTranslationPicker() {
        quranRenderTranslationModeBar();
        const list = document.getElementById('qdsTranslationPickerList');
        if (!list) return;
        const items = [{ id: 'none', name: 'بدون ترجمة', sub: '' }, ...QDS_TRANSLATIONS];
        list.innerHTML = items.map(t => {
            const sel = quranSelectedTranslationId === t.id;
            if (t.id === 'none') {
                return `
                <div class="qds-picker-item${sel ? ' active' : ''}" onclick="quranSelectTranslation('none')">
                    <div class="qds-picker-main"><div class="qds-picker-title">${t.name}</div></div>
                    ${sel ? '<div class="qds-picker-status">✓</div>' : ''}
                </div>`;
            }
            const downloading = quranTranslationDownloadingId === t.id;
            const downloaded = quranTranslationIsDownloaded(t.id);
            let dlBtn;
            if (downloading) dlBtn = `<div class="qds-tafsir-dl downloading" onclick="event.stopPropagation(); quranCancelTranslationDownload()" title="إلغاء التحميل">⏹️</div>`;
            else if (downloaded) dlBtn = `<div class="qds-tafsir-dl downloaded" title="متحمّلة — شغالة من غير نت">✓</div>`;
            else dlBtn = `<div class="qds-tafsir-dl" onclick="event.stopPropagation(); quranDownloadTranslation('${t.id}')" title="تحميل الترجمة كاملة للأوفلاين">⬇️</div>`;
            const progressHtml = downloading ? `
                <div class="qds-tafsir-progress-wrap">
                    <div class="qds-tafsir-progress-bar"><div class="qds-tafsir-progress-fill qds-indeterminate" style="width:100%;"></div></div>
                    <div class="qds-tafsir-progress-label">${quranTranslationDownloadInfo}</div>
                </div>` : '';
            return `
            <div class="qds-picker-item qds-tafsir-item${sel ? ' active' : ''}" onclick="quranSelectTranslation('${t.id}')">
                <div class="qds-picker-row">
                    <div class="qds-picker-main">
                        <div class="qds-picker-title">${t.name}${downloaded ? ' <span style="font-size:0.6rem; color:#2E7D32; font-weight:700;">(أوفلاين)</span>' : ''}</div>
                        ${t.sub ? `<div class="qds-picker-sub">${t.sub}</div>` : ''}
                    </div>
                    <div style="display:flex; align-items:center; gap:8px;">
                        ${sel ? '<div class="qds-picker-status">✓</div>' : ''}
                        ${dlBtn}
                    </div>
                </div>
                ${progressHtml}
            </div>`;
        }).join('');
    }

    function quranUpdateTranslationValueLabel() {
        const el = document.getElementById('qdsTranslationValue');
        if (!el) return;
        const t = QDS_TRANSLATIONS.find(x => x.id === quranSelectedTranslationId);
        el.textContent = t ? t.name : 'بدون ترجمة';
    }

    function quranSelectTranslation(id) {
        quranSelectedTranslationId = id;
        try { localStorage.setItem('quranTranslationId', id); } catch (e) {}
        quranRenderTranslationPicker();
        quranUpdateTranslationValueLabel();
        closeQuranTranslationPickerSheet();
        quranApplySelectedTranslation();
    }

    // عند فتح التطبيق: لو فيه ترجمة مختارة ومتحمّلة، نحمّلها من IndexedDB في الذاكرة (من غير أي طلب نت)
    (function quranInitTranslationOnStart() {
        quranUpdateTranslationValueLabel();
        if (quranSelectedTranslationId !== 'none' && quranTranslationIsDownloaded(quranSelectedTranslationId)) {
            quranTranslationEnsureLoaded(quranSelectedTranslationId).then(ok => { if (ok) quranRerenderReadingKeepScroll(); });
        }
    })();

    function openQuranTranslationPickerSheet() {
        quranRenderTranslationPicker();
        document.getElementById('quranTranslationPickerBackdrop').classList.add('open');
        document.getElementById('quranTranslationPickerSheet').classList.add('open');
    }

    function closeQuranTranslationPickerSheet() {
        document.getElementById('quranTranslationPickerBackdrop').classList.remove('open');
        document.getElementById('quranTranslationPickerSheet').classList.remove('open');
    }

    // ===== التفسير =====
    // المصدر الأساسي لكل التفاسير: Quran Tafseer REST API (api.quran-tafseer.com) — بيرجّع نص التفسير لكل آية لوحدها.
    // ولو المصدر الأساسي فشل (شبكة/CORS)، بنجرب مصدر احتياطي بيرجّع تفسير السورة كاملة ونستخرج منه الآية المطلوبة (متاح لبعض التفاسير بس).
    const QDS_TAFSIRS = [
        { id: 'muyassar', name: 'التفسير الميسر', sub: 'نخبة من العلماء', apiId: 1, altSlug: 'muyassar' },
        { id: 'saadi', name: 'تفسير السعدي', sub: 'عبد الرحمن بن ناصر السعدي', apiId: 3, altSlug: 'al-saddi' },
        { id: 'ibnkathir', name: 'تفسير ابن كثير', sub: 'إسماعيل بن كثير', apiId: 4, altSlug: 'ibn-kathir' },
        { id: 'baghawi', name: 'تفسير البغوي', sub: 'الحسين بن مسعود البغوي', apiId: 6 },
        { id: 'qurtubi', name: 'تفسير القرطبي', sub: 'محمد بن أحمد القرطبي', apiId: 7 },
        { id: 'tabari', name: 'تفسير الطبري', sub: 'ابن جرير الطبري', apiId: 8, altSlug: 'al-tabari' },
    ];
    const QURAN_TAFSEER_API_BASE = 'http://api.quran-tafseer.com/tafseer';
    const QURAN_TAFSEER_ALT_BASE = 'https://alfurqan.online/api/v1/tafseer';
    let quranSelectedTafsirId = 'none';
    try { quranSelectedTafsirId = localStorage.getItem('quranTafsirId') || 'none'; } catch (e) {}
    const quranTafsirCache = {}; // "tafsirId:surah:ayah" -> نص التفسير (كاش للجلسة الحالية عشان منكررش الطلبات)
    let quranTafsirViewTarget = null; // { surah, ayah, ayahText }
    let quranTafsirFetchToken = 0; // بيمنع تعارض النتايج لو المستخدم بدّل التفسير أو الآية وطلب لسه شغال

    // ===== تخزين التفاسير كاملة في IndexedDB عشان تشتغل من غير نت (زي نظام تحميل الخطوط بالظبط) =====
    let quranTafsirDownloadingId = null;      // معرّف التفسير اللي بيتحمّل دلوقتي (null لو مفيش تحميل شغال)
    let quranTafsirDownloadPercent = 0;       // نسبة تقدّم التحميل الحالي (0-100)
    let quranTafsirDownloadCancelled = false; // بيتحط true لو المستخدم لغى التحميل من النص

    function quranOpenTafsirsDB() {
        return new Promise((resolve, reject) => {
            const req = indexedDB.open('quranTafsirsDB', 1);
            req.onupgradeneeded = () => { req.result.createObjectStore('tafsirs'); };
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
    }

    // بيخزن كل آيات سورة معيّنة لتفسير معيّن دفعة واحدة (transaction واحدة) عشان الأداء يبقى أسرع من تخزين آية آية
    async function quranTafsirDBPutSurah(tafsirId, surahNumber, ayahTextsMap) {
        const db = await quranOpenTafsirsDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction('tafsirs', 'readwrite');
            const store = tx.objectStore('tafsirs');
            Object.keys(ayahTextsMap).forEach(ayahNum => {
                store.put(ayahTextsMap[ayahNum], `${tafsirId}:${surahNumber}:${ayahNum}`);
            });
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
    }

    async function quranTafsirDBGetAyah(tafsirId, surahNumber, ayahNumber) {
        const db = await quranOpenTafsirsDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction('tafsirs', 'readonly');
            const req = tx.objectStore('tafsirs').get(`${tafsirId}:${surahNumber}:${ayahNumber}`);
            req.onsuccess = () => resolve(req.result || null);
            req.onerror = () => reject(req.error);
        });
    }

    // التفسير الفعلي المعروض: لو فيه نت -> المختار. لو مفيش نت والمختار مش متحمّل -> أول تفسير متحمّل عندك (الافتراضي أوفلاين)
    function quranEffectiveTafsirDef() {
        const sel = QDS_TAFSIRS.find(t => t.id === quranSelectedTafsirId);
        if (!sel) return null;
        if (navigator.onLine !== false || quranTafsirIsDownloaded(sel.id)) return sel;
        return QDS_TAFSIRS.find(t => quranTafsirIsDownloaded(t.id)) || sel;
    }
    // بديل متحمّل (غير التفسير ده) لو الجلب فشل لأي سبب
    function quranDownloadedTafsirFallback(def) {
        return QDS_TAFSIRS.find(t => t.id !== def.id && quranTafsirIsDownloaded(t.id)) || null;
    }
    window.addEventListener('online', () => { try { quranRerenderReadingKeepScroll(); } catch (e) {} });
    window.addEventListener('offline', () => { try { quranRerenderReadingKeepScroll(); } catch (e) {} });

    function quranTafsirIsDownloaded(id) {
        try { return localStorage.getItem('quranTafsirDownloaded:' + id) === '1'; } catch (e) { return false; }
    }

    // بيجيب نص التفسير لآية معيّنة: أولًا من IndexedDB (لو التفسير ده متحمّل كامل)، وإلا من النت
    // (المصدر الأساسي، وبعدين الاحتياطي لو موجود).
    async function quranFetchTafsirText(tafsirDef, surahNumber, ayahNumber) {
        const cacheKey = tafsirDef.id + ':' + surahNumber + ':' + ayahNumber;
        if (quranTafsirCache[cacheKey]) return quranTafsirCache[cacheKey];

        // 0) لو التفسير متحمّل أوفلاين بالكامل، نجيب النص من IndexedDB على طول من غير أي طلب نت
        if (quranTafsirIsDownloaded(tafsirDef.id)) {
            try {
                const offlineText = await quranTafsirDBGetAyah(tafsirDef.id, surahNumber, ayahNumber);
                if (offlineText) {
                    quranTafsirCache[cacheKey] = offlineText;
                    return offlineText;
                }
            } catch (e) {
                console.error('quranFetchTafsirText: فشل القراءة من IndexedDB —', e);
            }
        }

        let lastErr = null;
        // 1) المصدر الأساسي — نص الآية لوحدها
        try {
            const res = await fetch(`${QURAN_TAFSEER_API_BASE}/${tafsirDef.apiId}/${surahNumber}/${ayahNumber}`);
            if (!res.ok) throw new Error('HTTP ' + res.status);
            const data = await res.json();
            if (data && data.text) {
                quranTafsirCache[cacheKey] = data.text;
                return data.text;
            }
            throw new Error('لا يوجد نص تفسير لهذه الآية');
        } catch (e) {
            console.error('quranFetchTafsirText: فشل المصدر الأساسي —', e && (e.name + ': ' + e.message));
            lastErr = e;
        }

        // 2) المصدر الاحتياطي — تفسير السورة كاملة، نستخرج منه الآية
        if (tafsirDef.altSlug) {
            try {
                const res = await fetch(`${QURAN_TAFSEER_ALT_BASE}/${tafsirDef.altSlug}/surah/${surahNumber}`);
                if (!res.ok) throw new Error('HTTP ' + res.status);
                const data = await res.json();
                const ayahs = data && data.surah && data.surah.ayahs;
                const found = Array.isArray(ayahs) ? ayahs.find(a => a.ayah === ayahNumber) : null;
                if (found && found.text) {
                    quranTafsirCache[cacheKey] = found.text;
                    return found.text;
                }
                throw new Error('لا يوجد نص تفسير لهذه الآية في المصدر الاحتياطي');
            } catch (e2) {
                console.error('quranFetchTafsirText: فشل المصدر الاحتياطي —', e2 && (e2.name + ': ' + e2.message));
                lastErr = e2;
            }
        }

        throw lastErr || new Error('تعذّر جلب التفسير');
    }

    // بيحمّل تفسير معيّن كامل (كل السور، كل الآيات) ويخزنه في IndexedDB عشان يشتغل من غير نت تمامًا،
    // زي بالظبط نظام تحميل الخطوط. بيفضّل المصدر الاحتياطي (تفسير سورة كاملة بطلب واحد) لو متاح
    // لأنه أسرع بكتير من طلب كل آية لوحدها؛ ولو مش متاح لهذا التفسير، بيرجع لطلب آية آية.
    async function quranDownloadTafsirFull(id) {
        const def = QDS_TAFSIRS.find(t => t.id === id);
        if (!def) return;
        if (quranTafsirDownloadingId) { showToast('⏳ استني تحميل التفسير الحالي يخلص'); return; }

        quranTafsirDownloadingId = id;
        quranTafsirDownloadPercent = 0;
        quranTafsirDownloadCancelled = false;
        quranRenderTafsirPicker();

        const surahs = quranSurahsMetaList(); // [{ number, numberOfAyahs }, ...] لكل الـ 114 سورة
        const totalAyahs = surahs.reduce((sum, s) => sum + (s.numberOfAyahs || 0), 0);
        let doneAyahs = 0;
        let hadAnyError = false;

        for (const s of surahs) {
            if (quranTafsirDownloadCancelled) break;
            const ayahMap = {};
            let surahOk = false;

            // المحاولة الأسرع: طلب واحد لتفسير السورة كاملة (المصدر الاحتياطي)
            if (def.altSlug) {
                try {
                    const res = await fetch(`${QURAN_TAFSEER_ALT_BASE}/${def.altSlug}/surah/${s.number}`);
                    if (!res.ok) throw new Error('HTTP ' + res.status);
                    const data = await res.json();
                    const ayahs = data && data.surah && data.surah.ayahs;
                    if (Array.isArray(ayahs) && ayahs.length > 0) {
                        ayahs.forEach(a => { if (a && a.ayah && a.text) ayahMap[a.ayah] = a.text; });
                        surahOk = Object.keys(ayahMap).length > 0;
                    }
                } catch (e) {
                    console.error('quranDownloadTafsirFull: فشل تحميل سورة كاملة —', s.number, e && (e.name + ': ' + e.message));
                }
            }

            // لو المصدر الاحتياطي مش متاح أو فشل، نطلب كل آية لوحدها من المصدر الأساسي
            if (!surahOk) {
                for (let ayahNum = 1; ayahNum <= s.numberOfAyahs; ayahNum++) {
                    if (quranTafsirDownloadCancelled) break;
                    try {
                        const res = await fetch(`${QURAN_TAFSEER_API_BASE}/${def.apiId}/${s.number}/${ayahNum}`);
                        if (!res.ok) throw new Error('HTTP ' + res.status);
                        const data = await res.json();
                        if (data && data.text) ayahMap[ayahNum] = data.text;
                    } catch (e) {
                        hadAnyError = true;
                        console.error('quranDownloadTafsirFull: فشل جلب آية —', s.number, ayahNum, e && (e.name + ': ' + e.message));
                    }
                }
            }

            if (Object.keys(ayahMap).length > 0) {
                try { await quranTafsirDBPutSurah(id, s.number, ayahMap); } catch (e) { console.error('quranDownloadTafsirFull: فشل التخزين —', e); hadAnyError = true; }
            }

            doneAyahs += (s.numberOfAyahs || 0);
            quranTafsirDownloadPercent = Math.min(100, Math.round((doneAyahs / totalAyahs) * 100));
            quranRenderTafsirPicker();
        }

        quranTafsirDownloadingId = null;

        if (quranTafsirDownloadCancelled) {
            showToast('⏹️ اتلغى تحميل التفسير');
        } else {
            try { localStorage.setItem('quranTafsirDownloaded:' + id, '1'); } catch (e) {}
            showToast(hadAnyError ? '✅ اتحمّل التفسير (بعض الآيات ممكن تكون ناقصة) — هيشتغل من غير نت' : '✅ اتحمّل التفسير كامل، هيشتغل من غير نت دلوقتي');
        }
        quranRenderTafsirPicker();
    }

    function quranCancelTafsirDownload() {
        if (quranTafsirDownloadingId) quranTafsirDownloadCancelled = true;
    }

    function quranRenderTafsirPicker() {
        quranRenderTafsirModeBar();
        const list = document.getElementById('qdsTafsirPickerList');
        if (!list) return;
        const items = [{ id: 'none', name: 'بدون تفسير', sub: '' }, ...QDS_TAFSIRS];
        list.innerHTML = items.map(t => {
            if (t.id === 'none') {
                return `
                <div class="qds-picker-item${quranSelectedTafsirId === t.id ? ' active' : ''}" onclick="quranSelectTafsir('${t.id}')">
                    <div class="qds-picker-main">
                        <div class="qds-picker-title">${t.name}</div>
                    </div>
                    ${quranSelectedTafsirId === t.id ? '<div class="qds-picker-status">✓</div>' : ''}
                </div>`;
            }
            const downloading = quranTafsirDownloadingId === t.id;
            const downloaded = quranTafsirIsDownloaded(t.id);
            let dlBtn;
            if (downloading) dlBtn = `<div class="qds-tafsir-dl downloading" onclick="event.stopPropagation(); quranCancelTafsirDownload()" title="إلغاء التحميل">⏹️</div>`;
            else if (downloaded) dlBtn = `<div class="qds-tafsir-dl downloaded" title="متحمّل — شغال من غير نت">✓</div>`;
            else dlBtn = `<div class="qds-tafsir-dl" onclick="event.stopPropagation(); quranDownloadTafsirFull('${t.id}')" title="تحميل التفسير كامل للأوفلاين">⬇️</div>`;
            const progressHtml = downloading ? `
                <div class="qds-tafsir-progress-wrap">
                    <div class="qds-tafsir-progress-bar"><div class="qds-tafsir-progress-fill" style="width:${quranTafsirDownloadPercent}%;"></div></div>
                    <div class="qds-tafsir-progress-label">جاري التحميل… ${quranTafsirDownloadPercent}%</div>
                </div>` : '';
            return `
                <div class="qds-picker-item qds-tafsir-item${quranSelectedTafsirId === t.id ? ' active' : ''}" onclick="quranSelectTafsir('${t.id}')">
                    <div class="qds-picker-row">
                        <div class="qds-picker-main">
                            <div class="qds-picker-title">${t.name}${downloaded ? ' <span style="font-size:0.6rem; color:#2E7D32; font-weight:700;">(أوفلاين)</span>' : ''}</div>
                            ${t.sub ? `<div class="qds-picker-sub">${t.sub}</div>` : ''}
                        </div>
                        <div style="display:flex; align-items:center; gap:8px;">
                            ${quranSelectedTafsirId === t.id ? '<div class="qds-picker-status">✓</div>' : ''}
                            ${dlBtn}
                        </div>
                    </div>
                    ${progressHtml}
                </div>`;
        }).join('');
    }

    function quranUpdateTafsirValueLabel() {
        const el = document.getElementById('qdsTafsirValue');
        if (!el) return;
        const t = QDS_TAFSIRS.find(x => x.id === quranSelectedTafsirId);
        el.textContent = t ? t.name : 'بدون تفسير';
    }

    function quranSelectTafsir(id) {
        quranSelectedTafsirId = id;
        try { localStorage.setItem('quranTafsirId', id); } catch (e) {}
        quranRenderTafsirPicker();
        quranUpdateTafsirValueLabel();
        closeQuranTafsirPickerSheet();
        // لو كارت تفسير الآية مفتوح دلوقتي، حدّث محتواه بالتفسير الجديد على طول
        if (quranTafsirViewTarget && document.getElementById('quranTafsirViewModal').style.display === 'flex') {
            quranRenderTafsirViewContent();
        }
        // لو التفسير معروض جوه كروت الآيات، نعيد الرسم بالتفسير الجديد
        if (quranTafsirMode !== 'modal') quranRerenderReadingKeepScroll();
    }

    // ===== التفسير جوه كروت الآيات (تحت الآية / فقط / جنب بعض): بيتحمّل كسول للكروت اللي بتظهر على الشاشة بس =====
    let quranInlineTafsirToken = 0;
    let quranInlineTafsirObserver = null;

    // بيجيب تفسير السورة كلها بطلب واحد (من المصدر الاحتياطي) ويحطه في الكاش، عشان منطلبش كل آية لوحدها
    async function quranPrefetchTafsirSurah(def, surahNumber) {
        if (!def.altSlug) return;
        try {
            const res = await fetch(`${QURAN_TAFSEER_ALT_BASE}/${def.altSlug}/surah/${surahNumber}`);
            if (!res.ok) throw new Error('HTTP ' + res.status);
            const data = await res.json();
            const ayahs = data && data.surah && data.surah.ayahs;
            if (Array.isArray(ayahs)) ayahs.forEach(a => { if (a && a.ayah && a.text) quranTafsirCache[def.id + ':' + surahNumber + ':' + a.ayah] = a.text; });
        } catch (e) {
            console.error('quranPrefetchTafsirSurah failed —', e && (e.name + ': ' + e.message));
        }
    }

    let quranInlineTafsirReady = null;
    async function quranHydrateInlineTafsir(root) {
        const partial = !!root; // استدعاء جزئي: للكروت اللي اتبنت لسه (القايمة الافتراضية) من غير ما نلغي اللي شغال
        if (!partial && quranInlineTafsirObserver) { quranInlineTafsirObserver.disconnect(); quranInlineTafsirObserver = null; }
        const els = Array.from((root || document).querySelectorAll(partial ? '.quran-ayah-tafsir[data-a]:not([data-done="1"])' : '.quran-ayah-tafsir[data-a]'));
        if (!els.length) return;
        const def = quranEffectiveTafsirDef();
        if (!def) return;
        const token = partial ? quranInlineTafsirToken : ++quranInlineTafsirToken;
        const surahNum = Number(els[0].dataset.s);

        if (!partial) quranInlineTafsirReady = quranTafsirIsDownloaded(def.id) ? null : quranPrefetchTafsirSurah(def, surahNum);
        if (quranInlineTafsirReady) { try { await quranInlineTafsirReady; } catch (e) {} }
        if (token !== quranInlineTafsirToken) return;

        const load = async (el) => {
            if (el.dataset.done === '1') return;
            el.dataset.done = '1';
            const body = el.querySelector('.qat-body');
            try {
                const txt = await quranFetchTafsirText(def, Number(el.dataset.s), Number(el.dataset.a));
                if (token !== quranInlineTafsirToken || !el.isConnected) { el.dataset.done = ''; return; }
                body.textContent = txt;
            } catch (e) {
                if (token !== quranInlineTafsirToken || !el.isConnected) return;
                const fb = quranDownloadedTafsirFallback(def);
                if (fb) {
                    try {
                        const txt2 = await quranFetchTafsirText(fb, Number(el.dataset.s), Number(el.dataset.a));
                        if (token !== quranInlineTafsirToken || !el.isConnected) return;
                        const lbl = el.querySelector('.qat-name');
                        if (lbl) lbl.textContent = '📖 ' + fb.name;
                        body.textContent = txt2;
                        return;
                    } catch (e2) { /* نكمل لرسالة الخطأ */ }
                }
                el.dataset.done = '';
                body.textContent = '⚠️ تعذّر جلب التفسير (دوس عشان تعيد المحاولة)';
                body.onclick = (ev) => { ev.stopPropagation(); body.textContent = 'جاري تحميل التفسير…'; body.onclick = null; load(el); };
            }
        };

        if ('IntersectionObserver' in window) {
            if (!quranInlineTafsirObserver) quranInlineTafsirObserver = new IntersectionObserver(entries => {
                entries.forEach(en => { if (en.isIntersecting) { quranInlineTafsirObserver && quranInlineTafsirObserver.unobserve(en.target); load(en.target); } });
            }, { rootMargin: '600px' });
            els.forEach(el => quranInlineTafsirObserver.observe(el));
        } else {
            els.forEach(load);
        }
    }

    function openQuranTafsirPickerSheet() {
        quranRenderTafsirPicker();
        document.getElementById('quranTafsirPickerBackdrop').classList.add('open');
        document.getElementById('quranTafsirPickerSheet').classList.add('open');
    }

    function closeQuranTafsirPickerSheet() {
        document.getElementById('quranTafsirPickerBackdrop').classList.remove('open');
        document.getElementById('quranTafsirPickerSheet').classList.remove('open');
    }

    // ===== كارت تفسير الآية (من قايمة ⋮ ← "إظهار تفسير الآية") =====
    function openQuranAyahTafsirModal(ayahNumberInSurah) {
        if (!quranCurrentSurah) return;
        const ayah = quranCurrentSurah.ayahs.find(a => a.numberInSurah === ayahNumberInSurah);
        if (!ayah) return;
        quranTafsirViewTarget = {
            surah: quranCurrentSurah.number,
            ayah: ayahNumberInSurah,
            ayahText: quranAyahTextNoBasmala(quranCurrentSurah.number, ayahNumberInSurah, ayah.text),
        };
        document.getElementById('qtvSub').textContent = `${(quranCurrentSurah.meta && quranCurrentSurah.meta.name) || ''} — آية ${ayahNumberInSurah}`;
        document.getElementById('qtvAyahText').textContent = quranTafsirViewTarget.ayahText;
        document.getElementById('quranTafsirViewModal').style.display = 'flex';
        try { quranTtsSyncModalKeys(); } catch (e) {}

        // لو مفيش تفسير محدد من قبل، نختار أول تفسير (ابن كثير) تلقائيًا عشان الكارت ميفضلش فاضي
        if (quranSelectedTafsirId === 'none') {
            quranSelectedTafsirId = 'ibnkathir';
            try { localStorage.setItem('quranTafsirId', quranSelectedTafsirId); } catch (e) {}
            quranUpdateTafsirValueLabel();
        }
        quranRenderTafsirViewContent();
    }

    function quranTafsirViewChangeTafsir() {
        openQuranTafsirPickerSheet();
    }

    async function quranRenderTafsirViewContent() {
        if (!quranTafsirViewTarget) return;
        const def = quranEffectiveTafsirDef() || QDS_TAFSIRS[0];
        document.getElementById('qtvSelectedName').textContent = def.name;

        const stateEl = document.getElementById('qtvState');
        const bodyEl = document.getElementById('qtvBody');
        stateEl.style.display = 'block';
        stateEl.textContent = 'جاري تحميل التفسير...';
        bodyEl.style.display = 'none';
        bodyEl.textContent = '';

        const myToken = ++quranTafsirFetchToken;
        const target = quranTafsirViewTarget;
        try {
            const text = await quranFetchTafsirText(def, target.surah, target.ayah);
            if (myToken !== quranTafsirFetchToken) return; // المستخدم بدّل التفسير/الآية قبل ما الطلب يخلص
            stateEl.style.display = 'none';
            bodyEl.style.display = 'block';
            bodyEl.textContent = text;
        } catch (e) {
            if (myToken !== quranTafsirFetchToken) return;
            const fb = quranDownloadedTafsirFallback(def);
            if (fb) {
                try {
                    const text2 = await quranFetchTafsirText(fb, target.surah, target.ayah);
                    if (myToken !== quranTafsirFetchToken) return;
                    document.getElementById('qtvSelectedName').textContent = fb.name;
                    stateEl.style.display = 'none';
                    bodyEl.style.display = 'block';
                    bodyEl.textContent = text2;
                    return;
                } catch (e2) { /* نكمل لرسالة الخطأ */ }
            }
            stateEl.style.display = 'block';
            const reason = (e && e.name === 'TypeError')
                ? 'تعذّر الاتصال (ممكن يكون مفيش نت أو مشكلة في المصدر)'
                : ((e && e.message) || 'خطأ غير معروف');
            stateEl.innerHTML = `⚠️ تعذّر جلب التفسير<br><span style="font-size:0.72rem;">${reason}</span>`;
        }
    }

    