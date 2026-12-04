/* pages/more/quran/tajweed/settings-and-explain.js — إعدادات التجويد */
// ===== إعدادات التجويد =====
    let quranTajweedColoringEnabled = (localStorage.getItem('quranTajweedColoring') === '1');
    let quranTajweedLegendEnabledSetting = (localStorage.getItem('quranTajweedLegendSetting') !== '0'); // مفعّل افتراضيًا زي الوضع الحالي

    // الأحكام/المدود المشطوبة (محفوظة لحد ما المستخدم يشيل الشطب بنفسه)
    const QURAN_RULE_CHIPS = [
        ['tw-qalqalah', 'قلقلة'], ['tw-iqlab', 'إقلاب'], ['tw-idgham', 'إدغام بغنة'], ['tw-idgham-ng', 'إدغام بغير غنة'],
        ['tw-ikhfa', 'إخفاء'], ['tw-ghunnah', 'غنة'], ['tw-izhar', 'إظهار'], ['tw-hams', 'همس']
    ];
    const QURAN_MADD_CHIPS = [['tw-madd-n', 'مد طبيعي'], ['tw-madd-p', 'مد جائز'], ['tw-madd-o', 'مد واجب'], ['tw-madd-m', 'مد لازم']];
    var quranTajweedStruck = new Set();
    try { (JSON.parse(localStorage.getItem('quranTajweedStruck_v1') || '[]') || []).forEach(k => quranTajweedStruck.add(k)); } catch (e) {}
    // الإظهار والهمس بقوا جزء من «تلوين الأحكام»: بيشتغلوا لما الزرار شغّال وهم مش مشطوبين
    function quranSyncTajweedFlags() {
        quranIzharEnabled = !!quranTajweedColoringEnabled && !quranTajweedStruck.has('tw-izhar');
        quranHamsEnabled = !!quranTajweedColoringEnabled && !quranTajweedStruck.has('tw-hams');
    }
    quranSyncTajweedFlags();
    function quranToggleStruck(key) {
        if (quranTajweedStruck.has(key)) quranTajweedStruck.delete(key); else quranTajweedStruck.add(key);
        try { localStorage.setItem('quranTajweedStruck_v1', JSON.stringify(Array.from(quranTajweedStruck))); } catch (e) {}
        quranSyncTajweedFlags();
        quranRenderTajweedColorRow();
        if (quranCurrentSurah) openSurah(quranCurrentSurah.number);
    }

    // تنظيف لمرة واحدة: مسح أي بقايا نصوص تجويد قديمة اتخزّنت في localStorage (من نسخة سابقة
    // كانت بتستخدم localStorage قبل التحويل لـ IndexedDB)، سواء كانت كاملة أو ناقصة بسبب امتلاء
    // المساحة، عشان نفضّي حيّز localStorage تاني. البيانات دلوقتي بتتخزّن في IndexedDB بدالها.
    (function quranCleanupLegacyTajweedLocalStorage() {
        try {
            const keysToRemove = [];
            for (let i = 0; i < localStorage.length; i++) {
                const k = localStorage.key(i);
                if (k && k.indexOf('quranTajweedText_v2:') === 0) keysToRemove.push(k);
            }
            keysToRemove.forEach(k => localStorage.removeItem(k));
        } catch (e) { /* تجاهل أي خطأ هنا، مش حرج */ }
    })();

    // بيانات التجويد بتتحمّل مرة واحدة للقرآن كله (رواية حفص عن عاصم) مش سورة سورة —
    // فبمجرد ما المستخدم يدوس "تحميل" بيتحمّل كل الـ ١١٤ سورة في طلب واحد ويتخزّنوا محليًا
    //
    // ===== تخزين نصوص التجويد في IndexedDB (بدل localStorage) =====
    // بيانات التجويد لكل القرآن كبيرة (أكبر من حد localStorage العملي ~٥-١٠ ميجا)،
    // فبنستخدم IndexedDB اللي مساحته أكبر بكتير ومناسب للبيانات دي، بنفس فكرة تخزين الخطوط فوق.
    function quranOpenTajweedDB() {
        return new Promise((resolve, reject) => {
            const req = indexedDB.open('quranTajweedDB', 1);
            req.onupgradeneeded = () => { req.result.createObjectStore('surahs'); };
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
    }

    async function quranTajweedDBPutAll(entries) {
        // entries: [[surahNumber, textsArray], ...] — بتتكتب كلها في transaction واحدة عشان الأداء
        const db = await quranOpenTajweedDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction('surahs', 'readwrite');
            const store = tx.objectStore('surahs');
            entries.forEach(([number, texts]) => store.put(texts, number));
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
    }

    async function quranTajweedDBGet(surahNumber) {
        const db = await quranOpenTajweedDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction('surahs', 'readonly');
            const req = tx.objectStore('surahs').get(surahNumber);
            req.onsuccess = () => resolve(req.result || null);
            req.onerror = () => reject(req.error);
        });
    }

    async function quranTajweedDBClear() {
        const db = await quranOpenTajweedDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction('surahs', 'readwrite');
            tx.objectStore('surahs').clear();
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
    }

    function quranSurahHasTajweedDownloaded(surahNumber) {
        try { return localStorage.getItem('quranTajweedDownloadedAll_v2') === '1'; } catch (e) { return false; }
    }

    function quranRenderTajweedChips(boxId, list, masterOn) {
        const box = document.getElementById(boxId);
        if (!box) return;
        box.classList.toggle('off', !masterOn);
        box.innerHTML = list.map(([k, name]) =>
            `<button type="button" class="qds-chip${quranTajweedStruck.has(k) ? ' struck' : ''}" onclick="quranToggleStruck('${k}')"><span class="qds-chip-dot" style="background:var(--${k});"></span>${name}</button>`
        ).join('');
    }

    // تأكيد إن بيانات التجويد موجودة فعلًا في IndexedDB على الجهاز ده، مش بس علامة في localStorage.
    // لو العلامة موجودة والبيانات لأ، بنمسح العلامة فيرجع زرار «تحميل التجويد» يظهر
    async function quranVerifyTajweedStored() {
        try {
            if (localStorage.getItem('quranTajweedDownloadedAll_v2') !== '1') return;
            let ok = false;
            try {
                const arr = await quranTajweedDBGet(1);
                ok = Array.isArray(arr) && arr.length > 0;
            } catch (e) { ok = false; }
            if (!ok) {
                try { localStorage.removeItem('quranTajweedDownloadedAll_v2'); } catch (e) {}
                quranRenderTajweedColorRow();
            }
        } catch (e) {}
    }
    setTimeout(quranVerifyTajweedStored, 800);
    window.addEventListener('load', () => setTimeout(quranVerifyTajweedStored, 1500));

    function quranRenderTajweedColorRow() {
        const dlBox = document.getElementById('qdsTajDlBox');
        const ctl = document.getElementById('qdsTajControls');
        if (!dlBox || !ctl) return;
        const downloaded = quranSurahHasTajweedDownloaded();
        // قبل التحميل: زرار «تحميل التجويد» لوحده. بعد التحميل: يختفي وتظهر الأزرار
        dlBox.style.display = downloaded ? 'none' : 'block';
        ctl.style.display = downloaded ? 'block' : 'none';
        const toggle = document.getElementById('qdsTajweedColorToggle');
        if (toggle) toggle.classList.toggle('on', downloaded && quranTajweedColoringEnabled);
        const mdToggle = document.getElementById('qdsMaddToggle');
        if (mdToggle) mdToggle.classList.toggle('on', downloaded && quranMaddEnabled);
        quranRenderTajweedChips('qdsRuleChips', QURAN_RULE_CHIPS, quranTajweedColoringEnabled);
        quranRenderTajweedChips('qdsMaddChips', QURAN_MADD_CHIPS, quranMaddEnabled);
        quranSyncLegendPage();
        const modeBtn = document.getElementById('qdsTajweedModeBtn');
        if (modeBtn) modeBtn.textContent = ({ colors: 'ألوان', names: 'أسماء', both: 'ألوان + أسماء' })[quranTajweedDisplayMode];
    }

    // ===== فصل أسماء الأحكام اللي بتتزاحم فوق بعض =====
    // بعد رسم الآيات: بنقيس مكان كل اسم وعرضه، ولو اتنين على نفس السطر هيركبوا على بعض، التاني بيتحط في مستوى أعلى
    let _quranLblCtx = null;
    let _quranLblMO = null, _quranLblWrap = null;
    function quranLayoutTajweedLabels(incremental) {
        let boxes = Array.from(document.querySelectorAll('.quran-ayah-text.qat-lbl'));
        if (incremental) boxes = boxes.filter(b => b.dataset.lbld !== '1' || (!b.querySelector('.tw-lbl-ov') && b.querySelector('.tw-lbl')));
        if (_quranLblMO) _quranLblMO.disconnect();
        try {
            if (!incremental) {
                if (window.quranTwHlClear) window.quranTwHlClear();
                document.querySelectorAll('.tw-lbl-ov').forEach(n => n.remove());
            }
            if (!boxes.length) return;
            if (!_quranLblCtx) { try { _quranLblCtx = document.createElement('canvas').getContext('2d'); } catch (e) { return; } }
            const ctx = _quranLblCtx;
            boxes.forEach(box => {
                box.dataset.lbld = '1';
                const spans = Array.prototype.slice.call(box.querySelectorAll('.tw-lbl'));
                if (!spans.length) return;
                const boxR = box.getBoundingClientRect();
                const subsMap = new Map();
                try { if (window.quranTxSubsForBox) window.quranTxSubsForBox(box, spans).forEach((s, i) => { if (s) subsMap.set(spans[i], s); }); } catch (e) {}
                const items = spans.map(sp => {
                    // الاسم المتثبّت على طبقة (حرف مقسوم أو علامة مد): الارتفاع من طبقة الكلمة الأساسية، والمكان الأفقي من حبر الحرف/العلامة نفسها
                    const dualB = sp.classList.contains('tw-dual-o') && sp.parentElement ? sp.parentElement.querySelector(':scope > .tw-dual-b') : null;
                    const r = (dualB || sp).getBoundingClientRect();
                    const base = parseFloat(getComputedStyle(dualB || sp).fontSize);
                    const fs = base * 0.27;
                    ctx.font = '700 ' + fs + 'px Cairo, Tajawal, "Segoe UI", Tahoma, sans-serif';
                    let lbl = sp.getAttribute('data-lbl') || '';
                    { const sb = subsMap.get(sp); if (sb && lbl.indexOf(sb) < 0) lbl += ' ' + sb; }
                    const w = ctx.measureText(lbl).width + fs * 0.5;
                    let cx = r.left + r.width / 2;
                    try {
                        const iw = sp.getAttribute('data-inkw'), ifn = sp.getAttribute('data-inkf'), dual = sp.closest('.tw-dual');
                        if (iw && ifn && dual) {
                            ctx.font = base + 'px ' + ifn; ctx.direction = 'rtl'; ctx.textAlign = 'right';
                            const mm = ctx.measureText(iw);
                            if (mm.actualBoundingBoxLeft + mm.actualBoundingBoxRight > 0.5) cx = dual.getBoundingClientRect().right + (mm.actualBoundingBoxRight - mm.actualBoundingBoxLeft) / 2;
                        }
                    } catch (e) {}
                    ctx.font = '700 ' + fs + 'px Cairo, Tajawal, "Segoe UI", Tahoma, sans-serif'; ctx.direction = 'inherit'; ctx.textAlign = 'start';
                    const t = sp.getAttribute('data-inkt') || sp.textContent || '';
                    // حرف عليه شدة + حركة/تنوين = عمود علامات طويل، فالاسم بيترفع فوقه عشان ما يغطّيش التنوين
                    const tall = /\u0651/.test(t) && /[\u064B-\u0650\u0656\u0657\u065E\u08F0-\u08F2]/.test(t);
                    const hasTanween = /[\u064B-\u064D\u0656\u0657\u065E\u08F0-\u08F2]/.test(t);
                    return { sp, lbl, color: getComputedStyle(sp).getPropertyValue('--tw-lbl'), top: r.top, l: cx - w / 2, r: cx + w / 2, cx, fs, base, lift: (tall ? 0.30 : (hasTanween ? 0.14 : 0)) * base };
                });
                items.sort((a, b) => a.top - b.top || a.l - b.l);
                const lines = [];
                items.forEach(it => {
                    const ln = lines[lines.length - 1];
                    if (ln && Math.abs(ln.top - it.top) < it.fs * 3) ln.items.push(it); else lines.push({ top: it.top, items: [it] });
                });
                lines.forEach(ln => {
                    ln.items.sort((a, b) => a.l - b.l);
                    const placed = [];
                    ln.items.forEach(it => {
                        const mx = it.fs * 1.3;    // مسافة أفقية دنيا بين اسمين متجاورين
                        const gapY = it.fs * 1.6;  // مسافة رأسية دنيا
                        const w = it.r - it.l, maxShift = Math.max(w * 1.2, it.fs * 4);
                        // بنحاول الأول نزحزح الاسم أفقيًا (يمين/شمال) عشان ما يلزقش في اللي جنبه على نفس المستوى، وبعدين بس نرفعه مستوى
                        const clash = (l, r, off) => placed.some(o => l < o.r + mx && r + mx > o.l && Math.abs(off - o.off) < gapY);
                        let lv = 0, dx = 0, done = false;
                        while (lv < 10 && !done) {
                            const off = it.lift + lv * it.fs * 1.7;
                            const cands = [0];
                            /* من غير أي زحزحة أفقية: الاسم دايمًا فوق حرفه بالظبط، والزحمة بتتحل برفعه لمستوى أعلى */
                            for (const d of cands) { if (!clash(it.l + d, it.r + d, off)) { dx = d; done = true; break; } }
                            if (!done) lv++;
                        }
                        if (!done) { lv = 10; dx = 0; }
                        it.lv = lv; it.dx = dx;
                        placed.push({ l: it.l + dx, r: it.r + dx, off: it.lift + lv * it.fs * 1.7 });
                    });
                });
                const frag = document.createDocumentFragment();
                items.forEach(it => {
                    const el = document.createElement('span');
                    el.className = 'tw-lbl-ov';
                    el.textContent = it.lbl;
                    el.style.fontSize = it.fs + 'px';
                    el.style.left = (it.cx + (it.dx || 0) - boxR.left) + 'px';
                    // أسفل الاسم = أعلى الكلمة + رفعة (للعلامات الطويلة) + مستوى (لو اتزاحم مع اسم تاني)
                    const bottomY = (it.top - boxR.top) + it.base * 0.04 - it.lift - it.lv * it.fs * 1.7;
                    el.style.top = (bottomY - it.fs) + 'px';
                    if (it.color && it.color.trim()) el.style.color = it.color.trim();
                    frag.appendChild(el);
                    el._src = it;
                });
                box.appendChild(frag);
            });
        } finally {
            if (_quranLblMO && _quranLblWrap) _quranLblMO.observe(_quranLblWrap, { childList: true, subtree: true });
        }
    }
    let _quranLblRaf = 0, _quranLblFull = false;
    function quranScheduleLabelLayout(incremental) {
        if (incremental !== true) _quranLblFull = true;
        if (_quranLblRaf) return;
        _quranLblRaf = requestAnimationFrame(() => { _quranLblRaf = 0; const inc = !_quranLblFull; _quranLblFull = false; try { quranLayoutTajweedLabels(inc); } catch (e) { console.warn(e); } });
    }
    document.addEventListener('DOMContentLoaded', () => {
        const wrap = document.getElementById('quranAyahsWrap');
        _quranLblWrap = wrap;
        if (wrap && window.MutationObserver) { _quranLblMO = new MutationObserver(function (muts) { // نسخ التنوير المؤقتة (tw-pick-clone) مالهاش علاقة بترتيب الأسماء، فمانعيدش الترتيب (لأنه كان بيمسح التنوير)
            const isClone = n => n.nodeType === 1 && n.classList.contains('tw-pick-clone');
            if (muts.every(m => Array.prototype.every.call(m.addedNodes, isClone) && Array.prototype.every.call(m.removedNodes, isClone))) return;
            quranScheduleLabelLayout(true);
        }); _quranLblMO.observe(wrap, { childList: true, subtree: true }); }
        if (wrap && window.ResizeObserver) { let _lw = wrap.clientWidth; new ResizeObserver(() => { const w = wrap.clientWidth; if (w !== _lw) { _lw = w; quranScheduleLabelLayout(); } }).observe(wrap); } // بنراقب العرض بس: طول الصفحة بيتغيّر مع كل كارت بيتبني
        window.addEventListener('resize', quranScheduleLabelLayout);
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(quranScheduleLabelLayout);
        if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', quranScheduleLabelLayout);
    });

    // ===== تلوين الهمس بـ CSS Highlight API =====
    // تلوين الحرف بـ span ملوّن بيخلّي المتصفح يعيد تشكيل الحرف بمعزل عن اللي جنبه (الهاء بتتغيّر شكلها).
    // الـ Highlight بيلوّن وقت الرسم بس من غير ما يغيّر التشكيل، فالحرف بيفضل بشكله الصح.
    (function () {
        if (!(window.CSS && CSS.highlights && window.Highlight)) return;
        document.documentElement.classList.add('tw-hl-ok');
        let raf = 0;
        function paint() {
            raf = 0;
            try {
                const ranges = [];
                document.querySelectorAll('.quran-ayah-text .tw-hams').forEach(sp => {
                    if (!sp.firstChild) return;
                    const r = document.createRange(); r.selectNodeContents(sp); ranges.push(r);
                });
                if (ranges.length) CSS.highlights.set('qhams', new Highlight(...ranges)); else CSS.highlights.delete('qhams');
            } catch (e) { console.warn(e); }
        }
        window.quranPaintHams = function () { if (!raf) raf = requestAnimationFrame(paint); };
        document.addEventListener('DOMContentLoaded', () => {
            const wrap = document.getElementById('quranAyahsWrap');
            if (wrap && window.MutationObserver) new MutationObserver(window.quranPaintHams).observe(wrap, { childList: true, subtree: true });
            window.quranPaintHams();
        });
    })();

    function quranCycleTajweedDisplayMode() {
        quranTajweedDisplayMode = ({ colors: 'names', names: 'both', both: 'colors' })[quranTajweedDisplayMode] || 'colors';
        try { localStorage.setItem('quranTajweedDisplayMode', quranTajweedDisplayMode); } catch (e) {}
        quranRenderTajweedColorRow();
        const surahNumber = quranCurrentSurah ? quranCurrentSurah.number : null;
        if (surahNumber) openSurah(surahNumber);
    }

    // بيظبط القايمة اللي تحت على حسب اللي شغّال: لو الأحكام بس (أو الإظهار) → قايمة الأحكام من غير سهم،
    // لو المدود بس → قايمة المدود من غير سهم، لو الاتنين → السهم بيبدّل، ولو مفيش حاجة شغّالة → القايمة تتخفي
    function quranSyncLegendPage() {
        const lg = document.getElementById('quranTajweedLegend');
        if (!lg) return;
        const rulesOn = !!quranTajweedColoringEnabled, izharOn = !!quranIzharEnabled, maddOn = !!quranMaddEnabled;
        const ruleSide = rulesOn || izharOn;
        lg.setAttribute('data-has-rules', rulesOn ? '1' : '0');
        lg.setAttribute('data-has-izhar', izharOn ? '1' : '0');
        lg.setAttribute('data-has-hams', quranHamsEnabled ? '1' : '0');
        lg.querySelectorAll('.qtl-item[data-k]').forEach(it => it.classList.toggle('qtl-struck', quranTajweedStruck.has(it.getAttribute('data-k'))));
        lg.classList.toggle('qtl-empty', !(ruleSide || maddOn));
        lg.setAttribute('data-single', (ruleSide && maddOn) ? '0' : '1');
        const cur = lg.getAttribute('data-page');
        if (ruleSide && !maddOn) lg.setAttribute('data-page', 'rules');
        else if (maddOn && !ruleSide) lg.setAttribute('data-page', 'madd');
        else if (cur !== 'rules' && cur !== 'madd') lg.setAttribute('data-page', 'rules');
    }


    // ===== شرح الأحكام والمدود بالضغط على اسمها في الليجند =====
    // [حرف] = الحرف اللي بيتلوّن بلون الحكم. ⚠️ المحتوى يتراجع مع معلم تجويد قبل النشر.
    const QURAN_TX = {
        'tw-izhar': { t:'إظهار', subs:[
            { t:'حلقي', def:'النطق بالحرف واضح من غير غنة ولا إدغام.', out:'من الحلق.', cond:'نون ساكنة أو تنوين قبل أحد حروف الحلق الستة: ء هـ ع ح غ خ.', shape:'مِ[نۡ] ءَامَنَ', ex:'مَنۡ ءَامَنَ، أَنۡعَمۡتَ، مِنۡ هَادٍ' },
            { t:'شفوي', def:'النطق بالميم الساكنة واضحة من غير غنة.', out:'من الشفتين.', cond:'ميم ساكنة قبل أي حرف غير الباء والميم.', shape:'عَلَيۡهِ[مۡ] وَلَا', ex:'عَلَيۡهِمۡ وَلَا' } ] },
        'tw-ikhfa': { t:'إخفاء', subs:[
            { t:'حقيقي', def:'نطق بين الإظهار والإدغام مع غنة.', out:'غنة من الخيشوم.', cond:'نون ساكنة أو تنوين قبل الـ١٥ حرف الباقية: ت ث ج د ذ ز س ش ص ض ط ظ ف ق ك.', shape:'مِ[نۡ] قَبۡلِ', ex:'مِن قَبۡلِ، أَنتُمۡ، مَّنثُورًا' },
            { t:'شفوي', def:'إخفاء الميم الساكنة مع غنة.', out:'غنة من الخيشوم.', cond:'ميم ساكنة قبل الباء.', shape:'تَرۡمِي[هِم] بِحِجَارَةٖ', ex:'تَرۡمِيهِم بِحِجَارَةٖ' } ] },
        'tw-idgham': { t:'إدغام بغنة', subs:[
            { t:'بغنة (ينمو)', def:'دخول النون الساكنة أو التنوين في الحرف اللي بعده مع غنة.', out:'غنة من الخيشوم.', cond:'نون ساكنة أو تنوين قبل ي ن م و في كلمتين. (في كلمة واحدة زي «دُنۡيَا» و«صِنۡوَانٌ» بيتظهروا.)', shape:'مَ[ن] يَقُولُ', ex:'مَن يَقُولُ، مِن مَّآءٖ، يَوۡمَئِذٖ نَّاعِمَةٌ' },
            { t:'شفوي (مثلين صغير)', def:'إدغام الميم الساكنة في ميم بعدها مع غنة.', out:'غنة من الخيشوم.', cond:'ميم ساكنة بعدها ميم.', shape:'لَهُ[م] مَّا', ex:'لَهُم مَّا' } ] },
        'tw-idgham-ng': { t:'إدغام بغير غنة', subs:[
            { t:'لام وراء', def:'دخول النون الساكنة أو التنوين في اللام أو الراء من غير غنة.', out:'من اللسان (مخرج اللام والراء).', cond:'نون ساكنة أو تنوين قبل اللام أو الراء.', shape:'مِ[ن] رَّبِّهِمۡ', ex:'مِن رَّبِّهِمۡ، هُدٗى لِّلۡمُتَّقِينَ' },
            { t:'متجانسين', def:'حرفان اتفقا في المخرج والصفة (التطبيق بيلوّنهم بنفس اللون).', out:'مخرج واحد.', cond:'ساكن ثم متحرك متفقين في المخرج والصفة.', shape:'قَد [تَّ]بَيَّنَ', ex:'قَد تَّبَيَّنَ' },
            { t:'متقاربين', def:'حرفان تقاربا في المخرج أو الصفة (التطبيق بيلوّنهم بنفس اللون).', out:'مخرجان متقاربان.', cond:'ساكن ثم متحرك متقاربين.', shape:'قُل [رَّ]بِّ', ex:'قُل رَّبِّ' } ] },
        'tw-qalqalah': { t:'قلقلة', subs:[
            { t:'صغرى', def:'اضطراب المخرج عند النطق بحرف ساكن حتى يُسمع له نبرة. الصغرى لما يكون الساكن في وسط الكلمة.', out:'من مخرج الحرف نفسه.', cond:'حروفها «قُطۡبُ جَدٍّ»: ق ط ب ج د.', shape:'يَ[دۡ]خُلُونَ', ex:'يَدۡخُلُونَ، يَقۡطَعُونَ' },
            { t:'كبرى', def:'نفس القلقلة لكن عند الوقف على الحرف (أقوى).', out:'من مخرج الحرف نفسه.', cond:'حرف قلقلة في آخر الكلمة الموقوف عليها.', shape:'أَحَ[دٌ]', ex:'ٱلۡفَلَقِ، أَحَدٌ' } ] },
        'tw-hams': { t:'همس', def:'صفة في الحرف: جريان النفس عند النطق به لضعف الاعتماد على مخرجه.', out:'مش مخرج لوحده: كل حرف بيطلع من مخرجه والنفس بيجري معاه.', cond:'حروفه عشرة، مجموعة في «فَحَثَّهُ شَخۡصٌ سَكَتَ»: ف ح ث ه ش خ ص س ك ت. (التطبيق بيلوّنها لما تكون ساكنة بس.)', shape:'نَ[سۡ]تَعِينُ', ex:'نَسۡتَعِينُ، أَصۡحَٰبُ، وَٱشۡكُرُواْ، يَفۡقَهُونَ' },
        'tw-iqlab': { t:'إقلاب', def:'النون الساكنة أو التنوين بتتقلب ميماً مخفاة مع غنة.', out:'الغنة من الخيشوم.', cond:'نون ساكنة أو تنوين قبل الباء بس.', shape:'مِ[نۢ] بَعۡدِ', ex:'مِنۢ بَعۡدِ، سَمِيعُۢ بَصِيرٌ، أَنۢبِئۡهُم' },
        'tw-ghunnah': { t:'غنة', def:'صوت ثابت في النون والميم المشددتين، مقدارها حركتان.', out:'من الخيشوم.', cond:'النون أو الميم المشددة.', shape:'إِ[نَّ]', ex:'إِنَّ، ثُمَّ، ٱلنَّاسِ' },

        'tw-madd-n': { t:'مد طبيعي (٢)', subs:[
            { t:'طبيعي', q:'٢', kind:'طبيعي', why:'حرف مد (ا و ي) مفيش بعده همزة ولا سكون. لا يزيد ولا ينقص.', when:'وصلاً ووقفاً', shape:'قَ[ا]لَ', ex:'قَالَ، يَقُولُ، قِيلَ' },
            { t:'بدل', q:'٢', kind:'طبيعي', why:'همزة قبل حرف المد، ومفيش بعده همزة ولا سكون.', when:'وصلاً ووقفاً', shape:'ءَ[ا]مَنُواْ', ex:'ءَامَنُواْ، ءَادَمَ، إِيمَٰنٗا' },
            { t:'عوض', q:'٢', kind:'طبيعي', why:'تنوين الفتح آخر الكلمة بيتنطق ألف وقفاً (إلا التاء المربوطة).', when:'وقفاً بس', shape:'عَلِيم[ًا]', ex:'عَلِيمًا، حَكِيمًا' },
            { t:'تمكين', q:'٢', kind:'طبيعي', why:'ياءان: الأولى مشددة مكسورة والتانية ساكنة مدية.', when:'وصلاً ووقفاً', shape:'حُيِّ[ي]تُم', ex:'حُيِّيتُم، ٱلنَّبِيِّـۧنَ، عِلِّيِّينَ' },
            { t:'صلة صغرى', q:'٢', kind:'طبيعي', why:'هاء الضمير بين حرفين متحركين، بعدها واو أو ياء صغيرة ومفيش همزة قطع بعدها.', when:'وصلاً بس', shape:'إِنَّه[ُۥ] كَانَ', ex:'إِنَّهُۥ كَانَ، بِهِۦ بَصِيرٗا' } ] },
        'tw-madd-o': { t:'مد واجب (٤ – ٥)', card:{ t:'متصل', q:'٤–٥ (وقفاً يجوز ٦)', kind:'واجب', why:'حرف مد وبعده همزة في نفس الكلمة. واجب: كل القراء بيزيدوه عن الطبيعي.', when:'وصلاً ووقفاً', shape:'ٱلسَّمَ[آ]ءِ', ex:'ٱلسَّمَآءِ، جَآءَ، ٱلسُّوٓءِ' } },
        'tw-madd-m': { t:'مد لازم (٦)', subs:[
            { t:'كلمي مثقل', q:'٦', kind:'لازم', why:'حرف مد وبعده حرف مشدد في نفس الكلمة.', when:'وصلاً ووقفاً', shape:'ٱلضَّ[آ]لِّينَ', ex:'ٱلضَّآلِّينَ، ٱلۡحَآقَّةُ' },
            { t:'كلمي مخفف', q:'٦', kind:'لازم', why:'حرف مد وبعده سكون أصلي في نفس الكلمة (موضع واحد، يونس ٥١ و٩١).', when:'وصلاً ووقفاً', shape:'ءَ[آ]لۡـَٰٔنَ', ex:'ءَآلۡـَٰٔنَ' },
            { t:'حرفي', q:'٦', kind:'لازم', why:'حرف من فواتح السور اسمه فيه حرف مد وبعده ساكن. مثقل لو اتدغم في اللي بعده، ومخفف لو لأ.', when:'وصلاً ووقفاً', shape:'ال[ٓ]مٓ', ex:'الٓمٓ، قٓ، صٓ، نٓ' },
            { t:'فرق', q:'٦', kind:'لازم', why:'همزة استفهام قبل همزة وصل (لام التعريف أو اسم)، بتتمد عشان يتفرق بين الاستفهام والخبر.', when:'وصلاً ووقفاً', shape:'ءَ[آ]لذَّكَرَيۡنِ', ex:'ءَآلذَّكَرَيۡنِ، ءَآللَّهُ' } ] },
        'tw-madd-p': { t:'مد جائز (٢ / ٤ / ٥ / ٦)', subs:[
            { t:'منفصل', q:'٤–٥ (وبعض المصادر تجيز غير كده)', kind:'جائز', why:'حرف مد آخر كلمة وبعده همزة قطع أول الكلمة اللي بعدها.', when:'وصلاً', shape:'إِنَّ[آ] أَنزَلۡنَٰهُ', ex:'إِنَّآ أَنزَلۡنَٰهُ، وَفِيٓ أَنفُسِكُمۡ' },
            { t:'صلة كبرى', q:'٤–٥', kind:'جائز', why:'نفس الصلة الصغرى لكن بعدها همزة قطع.', when:'وصلاً بس', shape:'مَالَه[ُۥٓ] أَخۡلَدَهُۥ', ex:'مَالَهُۥٓ أَخۡلَدَهُۥ، بِهِۦٓ أَن يُوصَلَ' },
            { t:'عارض للسكون', q:'٢ أو ٤ أو ٦', kind:'جائز', why:'حرف مد وبعده حرف أخير بيسكن بسبب الوقف.', when:'وقفاً بس', shape:'ٱلۡعَٰلَ[مِي]نَ', ex:'ٱلۡعَٰلَمِينَ، ٱلرَّحِيمِ، نَسۡتَعِينُ' },
            { t:'لين', q:'٢ أو ٤ أو ٦', kind:'جائز', why:'واو أو ياء ساكنة بعد فتحة، وبعدها حرف أخير بيسكن بالوقف.', when:'وقفاً بس', shape:'قُرَ[يۡ]شٍ', ex:'قُرَيۡشٍ، ٱلصَّيۡفِ، خَوۡفِ' } ] }
    };
    var quranTxStack = [];
    function quranTxMark(txt, k) { return txt.replace(/\[([^\]]+)\]/g, '<i>$1</i>'); }
    function quranTxPlain(txt) { return txt.replace(/[\[\]]/g, ''); }
    function quranTxCardHTML(c, isMadd) {
        let h = '';
        if (isMadd) {
            h += `<p class="qtx-row"><b>المقدار:</b> ${c.q}${c.q.length < 10 ? ' حركة' : ''}</p>`;
            h += `<p class="qtx-row"><b>النوع:</b> ${c.kind}</p>`;
            h += `<p class="qtx-row"><b>السبب:</b> ${c.why}</p>`;
            h += `<p class="qtx-row"><b>بيظهر:</b> ${c.when}</p>`;
        } else {
            h += `<p class="qtx-row"><b>إيه هو:</b> ${c.def}</p>`;
            h += `<p class="qtx-row"><b>بيطلع منين:</b> ${c.out}</p>`;
            h += `<p class="qtx-row"><b>حروفه / شرطه:</b> ${c.cond}</p>`;
        }
        h += `<p class="qtx-row"><b>شكله في المصحف:</b></p><div class="qtx-ex">${quranTxMark(c.shape)}</div>`;
        h += `<p class="qtx-row"><b>أمثلة:</b></p><div class="qtx-ex" style="color:var(--text-primary)">${c.ex}</div>`;
        h += `<div class="qtx-note">⚠️ المحتوى يتراجع مع معلم تجويد.</div>`;
        return h;
    }
    function quranTxRender() {
        const top = quranTxStack[quranTxStack.length - 1];
        const ov = document.getElementById('quranTajweedExplainOverlay');
        const body = document.getElementById('qtxBody');
        const isMadd = top.key.indexOf('tw-madd') === 0;
        const d = QURAN_TX[top.key];
        ov.querySelector('.qtx-sheet').style.setProperty('--qtx-c', 'var(--' + top.key + ')');
        document.getElementById('qtxBack').style.display = quranTxStack.length > 1 ? '' : 'none';
        if (top.view === 'list') {
            document.getElementById('qtxTitle').textContent = d.t;
            body.innerHTML = '<div class="qtx-list">' + d.subs.map((s, i) => `<button onclick="quranTxOpenSub(${i})"><span>${s.t}</span><small>${isMadd && s.q.length < 10 ? s.q + ' حركة' : ''} ‹</small></button>`).join('') + '</div>';
        } else {
            const c = top.card;
            document.getElementById('qtxTitle').textContent = c.t || d.t;
            body.innerHTML = quranTxCardHTML(c, isMadd);
        }
        body.scrollTop = 0;
    }
    function quranTxOpen(key) {
        const d = QURAN_TX[key];
        if (!d) return;
        quranTxStack = [];
        if (d.subs && d.subs.length > 1) quranTxStack.push({ key, view: 'list' });
        else quranTxStack.push({ key, view: 'card', card: d.card || (d.subs && d.subs[0]) || d });
        document.getElementById('quranTajweedExplainOverlay').classList.add('open');
        quranTxRender();
    }
    function quranTxOpenSub(i) {
        const top = quranTxStack[quranTxStack.length - 1];
        quranTxStack.push({ key: top.key, view: 'card', card: QURAN_TX[top.key].subs[i] });
        quranTxRender();
    }
    function quranTxBack() { if (quranTxStack.length > 1) { quranTxStack.pop(); quranTxRender(); } }
    function quranTxClose() { document.getElementById('quranTajweedExplainOverlay').classList.remove('open'); quranTxStack = []; }
    document.getElementById('quranTajweedLegend').addEventListener('click', function (e) {
        const it = e.target.closest('.qtl-item[data-k]');
        if (it) quranTxOpen(it.getAttribute('data-k'));
    });


    // ===== ضغطة مطولة على الكلمة (أو حرفها الملوّن) أو على اسم الحكم في الليجند → بطاقة صغيرة بالنوع بالظبط + «الشرح الكامل» =====
    const QURAN_TXP_RE = /(?:^|\s)tw-(?:n-)?(qalqalah|iqlab|idgham-ng|idgham|ikhfa|ghunnah|izhar|hams|madd-[nopm])(?=\s|$)/;
    const QXL_LETTER = /[ء-ؿف-يٱ-ۓ]/;
    const QXL_MARK = /[ؐ-ًؚ-ٰٟۖ-ۜ۟-۪ۨ-ࣰۭ-ࣿ]/;
    const QXL_HAMZA = /[ءأإؤئٕٔ]/;
    const QXL_TAN = /[ً-ࣰٍٖٗٞ-ࣲ]/;
    function qxlClusters(str) {
        const out = [];
        for (const ch of str) {
            if (QXL_MARK.test(ch) && out.length) { const c = out[out.length - 1]; c.t += ch; c.m += ch; }
            else out.push({ t: ch, b: ch, m: '' });
        }
        return out;
    }
    function qxlLetters(str) { return Array.from(str).filter(ch => QXL_LETTER.test(ch)); }
    function qxlLastCluster(str) { const cs = qxlClusters(str.replace(/\s+$/, '')); return cs.length ? cs[cs.length - 1] : null; }

    // بيحدّد النوع الدقيق من نص الآية وقت الضغط. بيرجّع اسم النوع زي ما هو في QURAN_TX أو null لو مش متأكد
    function quranTxClassify(key, c) {
        const seg = c.clean.slice(c.item.start, c.item.end);
        const segCl = qxlClusters(seg);
        const first = segCl[0] || { b: '', m: '', t: '' };
        const word = c.clean.slice(c.w.start, c.w.end);
        const before = qxlClusters(c.clean.slice(c.w.start, c.item.start));
        const after = qxlClusters(c.clean.slice(c.item.end, c.w.end));
        const prevC = before.length ? before[before.length - 1] : null;
        const nextC0 = after.length ? after[0] : null;
        const silentTail = !!nextC0 && after.length === 1 && nextC0.b === '\u0627' && /[\u06DF\u0652\u06E1]/.test(nextC0.m);
        const nextC = silentTail ? null : nextC0;
        const nextWord = c.words[c.wi + 1] ? c.clean.slice(c.words[c.wi + 1].start, c.words[c.wi + 1].end) : null;
        const lettersAfter = qxlLetters(c.clean.slice(c.item.end)).length;
        const isLastWord = c.wi === c.words.length - 1;
        const tan = QXL_TAN.test(first.m);
        const base = first.b;
        switch (key) {
            case 'tw-izhar': case 'tw-ikhfa': case 'tw-idgham': case 'tw-idgham-ng': {
                // الحرف المتلوّن ممكن يكون حرف السبب (نون/تنوين/ميم) أو الحرف اللي بعده: نحدّد السبب والحرف التاني
                const pcAll = qxlLastCluster(c.clean.slice(0, c.item.start));
                const qual = x => !!x && (x.b === 'ن' || x.b === 'م' || QXL_TAN.test(x.m));
                let trig = first, tgt;
                if ((!qual(first) || /ّ/.test(first.m)) && qual(pcAll)) { trig = pcAll; tgt = first.b; }
                if (tgt === undefined) tgt = qxlLetters(c.clean.slice(c.item.start))[1];
                const meem = trig.b === 'م' && !QXL_TAN.test(trig.m);
                if (key === 'tw-izhar') return meem ? 'شفوي' : 'حلقي';
                if (key === 'tw-ikhfa') return meem ? 'شفوي' : 'حقيقي';
                if (key === 'tw-idgham') return meem ? 'شفوي (مثلين صغير)' : 'بغنة (ينمو)';
                let L = trig.b, M = tgt, noon = trig.b === 'ن' || QXL_TAN.test(trig.m);
                if (/ّ/.test(first.m) && pcAll) { L = pcAll.b; M = first.b; noon = pcAll.b === 'ن' || QXL_TAN.test(pcAll.m); }
                if (noon && (M === 'ل' || M === 'ر')) return 'لام وراء';
                const pair = L + M;
                if (['تد', 'دت', 'طت', 'تط', 'ذظ', 'ثذ', 'بم'].indexOf(pair) >= 0) return 'متجانسين';
                if (['لر', 'قك'].indexOf(pair) >= 0) return 'متقاربين';
                return null;
            }
            case 'tw-qalqalah': return lettersAfter === 0 ? 'كبرى' : 'صغرى';
            case 'tw-madd-o': return 'متصل';
            case 'tw-madd-n': {
                if (/[ۥۦ]/.test(seg)) return 'صلة صغرى';
                if ((base === '\u0627' || base === '\u0649') && prevC && /[\u064B\u0657\u08F0]/.test(prevC.m) && prevC.b !== '\u0629' && lettersAfter === 0) return 'عوض'; // الألف/الياء بعد تنوين الفتح آخر الآية (خطوة هـ)
                if (/[ًࣰٗ]/.test(first.m) && lettersAfter <= 1) return 'عوض';
                const isYa = base === 'ي' || /ۧ/.test(seg);
                if (isYa && prevC && prevC.b === 'ي' && /ّ/.test(prevC.m) && /ِ/.test(prevC.m)) return 'تمكين';
                if (prevC && QXL_HAMZA.test(prevC.t) && !QXL_HAMZA.test(seg)) return 'بدل';
                return 'طبيعي';
            }
            case 'tw-madd-m': {
                const ws = word.replace(/[ـ۝]/g, '').split('').filter(ch => !QXL_MARK.test(ch)).join('').replace(/آ/g, 'ا');
                if (/^[الصرمكهيعطسحقن]{1,5}$/.test(ws)) return 'حرفي';
                if (/^[ءأ]الن$/.test(ws)) return 'كلمي مخفف';
                if (/^ءال/.test(ws) && ws.length >= 4) return 'فرق';
                if (nextC && /ّ/.test(nextC.m)) return 'كلمي مثقل';
                return null;
            }
            case 'tw-madd-p': {
                if (/[ۥۦ]/.test(seg)) return 'صلة كبرى';
                if (nextC && QXL_HAMZA.test(nextC.t)) return 'منفصل';
                if (!nextC && nextWord && (QXL_HAMZA.test(nextWord.charAt(0)) || /^\u0627\u0653/.test(nextWord))) return 'منفصل';
                if (silentTail) return null;
                if (isLastWord && lettersAfter <= 1) {
                    if ((base === 'و' || base === 'ي') && prevC && /َ/.test(prevC.m) && !/[ُِ]/.test(first.m)) return 'لين';
                    return 'عارض للسكون';
                }
                return null;
            }
        }
        return null;
    }

    function qxlTextOf(key) { return (typeof QURAN_TAJWEED_LABELS !== 'undefined' && QURAN_TAJWEED_LABELS[key]) || QURAN_TX[key].t; }
    function qxlSubOf(key, name) { const d = QURAN_TX[key]; return (name && d.subs) ? (d.subs.find(x => x.t === name) || null) : (d.subs && d.subs.length === 1 ? d.subs[0] : null); }
    function qxlLine(key, sub) {
        const d = QURAN_TX[key], isMadd = key.indexOf('tw-madd') === 0;
        if (sub) return isMadd ? (sub.q + (sub.q.length < 10 ? ' حركة' : '') + ' — ' + sub.why) : sub.def;
        if (d.card) return d.card.q + ' — ' + d.card.why;
        return d.def || (d.subs && d.subs[0] && d.subs[0].def) || '';
    }
    // فتح البطاقة الكاملة لنوع معيّن (والرجوع بيودّي لقايمة الأنواع)
    function quranTxOpenAt(key, name) {
        const d = QURAN_TX[key]; if (!d) return;
        const sub = (name && d.subs) ? d.subs.find(x => x.t === name) : null;
        if (!sub) { quranTxOpen(key); return; }
        quranTxStack = [];
        if (d.subs.length > 1) quranTxStack.push({ key, view: 'list' });
        quranTxStack.push({ key, view: 'card', card: sub });
        document.getElementById('quranTajweedExplainOverlay').classList.add('open');
        quranTxRender();
    }

    (function () {
        const wrap = document.getElementById('quranAyahsWrap');
        const legend = document.getElementById('quranTajweedLegend');
        const pop = document.getElementById('quranTajweedPop');
        if (!wrap || !pop) return;
        const HOLD_MS = 450, HOLD_MS_TOUCH = 350, MOVE_PX = 10; // اللمس أسرع شوية من ضغطة كروم/إيدج الطويلة الأصلية
        let timer = null, sx = 0, sy = 0, swallow = false, swallowT = null, actions = [];

        function keyOf(el, stop) {
            for (let n = el; n && n !== stop; n = n.parentElement) {
                let m = typeof n.className === 'string' && QURAN_TXP_RE.exec(n.className);
                if (m) return { key: 'tw-' + m[1], el: n };
                // لام+ألف: الجزء الملوّن بيتلوّن بـ style مش كلاس
                const st = n.style && n.style.getPropertyValue ? n.style.getPropertyValue('--tw-lbl') : '';
                m = st && /var\(--(tw-[a-z-]+)\)/.exec(st);
                if (m && QURAN_TX[m[1]]) return { key: m[1], el: n };
                // لام+ألف بمد (طبقة الألف): اللون على طبقة العلامات مش على النص
                if (n.classList && n.classList.contains('tw-aw')) {
                    const o = n.querySelector(':scope > .tw-dual-o');
                    m = o && typeof o.className === 'string' && QURAN_TXP_RE.exec(o.className);
                    if (m) return { key: 'tw-' + m[1], el: n };
                }
            }
            return null;
        }
        // بيجمّع نص الآية النضيف (من غير الطبقات الزايدة) وأماكن الحروف الملوّنة فيه
        function collect(textEl) {
            const segs = []; let clean = '';
            const walker = document.createTreeWalker(textEl, NodeFilter.SHOW_TEXT, { acceptNode(n) {
                for (let p = n.parentElement; p && p !== textEl; p = p.parentElement) {
                    if (p.hasAttribute && p.hasAttribute('aria-hidden')) return NodeFilter.FILTER_REJECT;
                    if (p.classList && (p.classList.contains('tw-dual-o') || p.classList.contains('tw-lbl-ov') || p.classList.contains('quran-ayah-end-mark'))) return NodeFilter.FILTER_REJECT;
                }
                return NodeFilter.FILTER_ACCEPT;
            } });
            let n;
            while ((n = walker.nextNode())) {
                const k = keyOf(n.parentElement, textEl);
                segs.push({ node: n, start: clean.length, end: clean.length + n.data.length, key: k ? k.key : null, el: k ? k.el : null });
                clean += n.data;
            }
            const items = [];
            segs.forEach(sg => {
                if (!sg.el) return;
                const last = items[items.length - 1];
                if (last && last.el === sg.el) last.end = sg.end; else items.push({ key: sg.key, el: sg.el, start: sg.start, end: sg.end });
            });
            items.forEach(it => {
                if (it.el.classList && it.el.classList.contains('tw-aw')) {
                    const t = clean.slice(it.start, it.end);
                    const mm = /\u0644[\u064B-\u065F\u0670\u06D6-\u06ED]*([\u0627\u0623\u0625][\u064B-\u065F\u0670\u06D6-\u06ED]*)/.exec(t);
                    if (mm) { const st = mm.index + mm[0].length - mm[1].length; it.end = it.start + st + mm[1].length; it.start = it.start + st; }
                }
            });
            const words = []; const re = /\S+/g; let m;
            while ((m = re.exec(clean))) words.push({ start: m.index, end: m.index + m[0].length });
            return { clean, segs, items, words };
        }
        function offsetAt(c, x, y, targetEl) {
            let node = null, off = 0;
            if (document.caretPositionFromPoint) { const p = document.caretPositionFromPoint(x, y); if (p) { node = p.offsetNode; off = p.offset; } }
            else if (document.caretRangeFromPoint) { const r = document.caretRangeFromPoint(x, y); if (r) { node = r.startContainer; off = r.startOffset; } }
            const sg = node && c.segs.find(z => z.node === node);
            if (sg) return sg.start + Math.min(off, sg.end - sg.start);
            if (node && node.nodeType === 1) { const inner = c.segs.find(z => node.contains(z.node)); if (inner && inner.end - inner.start <= 12) return inner.start; }
            for (const z of c.segs) { // احتياطي: أي جزء نصي مساحته فيها نقطة الضغط
                const rg = document.createRange(); rg.selectNodeContents(z.node);
                const rs = rg.getClientRects();
                for (let i = 0; i < rs.length; i++) if (x >= rs[i].left && x <= rs[i].right && y >= rs[i].top && y <= rs[i].bottom) return z.start;
            }
            const k = keyOf(targetEl, null);
            const it = k && c.items.find(z => z.el === k.el);
            return it ? it.start : -1;
        }
        // الطبقات الملوّنة (.tw-dual-o) عليها pointer-events:none فالضغطة مابتنزلش عليها أبدًا؛ فبنحدد الحرف الملوّن بمكانه على الشاشة:
        // كل طبقة ليها data-hr (أماكن حروفها الملوّنة جوه نصها)، وبنقيس بالـ Range، ونختار أقرب حرف لنقطة الضغط (هامش صغير)
        function overlayItem(c, textEl, x, y) {
            const PAD = 6; let best = null, bd = 1e9;
            textEl.querySelectorAll('.tw-dual-o[data-hr]').forEach(o => {
                const m = typeof o.className === 'string' && QURAN_TXP_RE.exec(o.className); const node = o.firstChild;
                if (!m || !node || node.nodeType !== 3) return;
                const dual = o.parentElement;
                const first = c.segs.find(z => dual.contains(z.node)); if (!first) return;
                o.getAttribute('data-hr').split(';').forEach(q => {
                    const v = q.split(',').map(Number); if (v.length < 4 || v.some(isNaN)) return;
                    let rs; try { const rg = document.createRange(); rg.setStart(node, v[0]); rg.setEnd(node, Math.min(v[1], node.data.length)); rs = rg.getClientRects(); } catch (e) { return; }
                    for (let i = 0; i < rs.length; i++) {
                        const r = rs[i]; if (!r.width && !r.height) continue;
                        const dx = Math.max(r.left - x, 0, x - r.right), dy = Math.max(r.top - y, 0, y - r.bottom);
                        const d = Math.sqrt(dx * dx + dy * dy);
                        if (d <= PAD && d < bd) { bd = d; best = { key: 'tw-' + m[1], start: first.start + v[2], end: first.start + v[3], rect: r, o: o, lr: [v[0], v[1]] }; }
                    }
                });
            });
            if (!best) return null;
            const rect = best.rect;
            best.el = { getBoundingClientRect: () => rect, classList: null }; // مرساة النافذة: مكان الحرف نفسه
            return best;
        }
        // الحاجة الملوّنة اللي ضغط عليها بس (حرف ملوّن أو اسمها اللي فوقه) — مش كل اللي في الكلمة
        function pressedItem(textEl, x, y, targetEl) {
            const hc = textEl.closest('.qhide') && textEl.closest('.quran-ayah-card');
            if (hc && !hc.classList.contains('qh-full')) return null; // النص مخفي: مفيش بطاقة حكم تكشفه
            const c = collect(textEl);
            let el = null;
            if (targetEl && targetEl.classList && targetEl.classList.contains('tw-lbl-ov') && targetEl._src && targetEl._src.sp) { const k0 = keyOf(targetEl._src.sp, textEl); if (k0) el = k0.el; }
            if (!el) { const k = keyOf(targetEl, textEl); if (k) el = k.el; }
            let item = el ? c.items.find(z => z.el === el) : null;
            if (!item && el && el.classList && el.classList.contains('tw-dual-o') && el.firstChild && el.firstChild.nodeType === 3) {
                // الاسم متثبّت على طبقة الحرف المقسوم (أسماء / أسماء+ألوان): الضغط على الاسم = الضغط على الحرف نفسه
                try {
                    const v = (el.getAttribute('data-hr') || '').split(';')[0].split(',').map(Number);
                    const rg = document.createRange(); rg.setStart(el.firstChild, v[0]); rg.setEnd(el.firstChild, Math.min(v[1], el.firstChild.data.length));
                    const rr = rg.getClientRects()[0];
                    if (rr) item = overlayItem(c, textEl, rr.left + rr.width / 2, rr.top + rr.height / 2);
                } catch (e) {}
            }
            if (!item) item = overlayItem(c, textEl, x, y);
            if (!item && !c.items.length) return null;
            if (!item) { // هامش صغير حوالين الحروف الملوّنة الصغيرة (زي الخنجرية)
                let best = 1e9; const PAD = 8;
                c.items.forEach(z => {
                    const rs = z.el.getClientRects();
                    for (let i = 0; i < rs.length; i++) {
                        const r = rs[i];
                        const dx = Math.max(r.left - x, 0, x - r.right), dy = Math.max(r.top - y, 0, y - r.bottom);
                        const d = Math.sqrt(dx * dx + dy * dy);
                        if (d <= PAD && d < best) { best = d; item = z; }
                    }
                });
            }
            if (!item || !QURAN_TX[item.key]) return null;
            // أحكام النون والميم: الحرف السبب والحرف اللي بعده (حتى لو في كلمة تانية) بيتعاملوا كحكم واحد
            let gs = item.start, ge = item.end;
            if (/^tw-(izhar|ikhfa|idgham|idgham-ng)$/.test(item.key) && c.items.indexOf(item) >= 0) {
                const idx = c.items.indexOf(item);
                for (let i = idx - 1; i >= 0 && c.items[i].key === item.key && !c.clean.slice(c.items[i].end, gs).trim(); i--) gs = c.items[i].start;
                for (let i = idx + 1; i < c.items.length && c.items[i].key === item.key && !c.clean.slice(ge, c.items[i].start).trim(); i++) ge = c.items[i].end;
            }
            let wi = c.words.findIndex(w => gs >= w.start && gs < w.end);
            if (wi < 0) wi = 0;
            const sub = quranTxClassify(item.key, { clean: c.clean, item: { start: gs, end: ge }, w: c.words[wi], wi, words: c.words });
            return [{ key: item.key, sub, el: item.el, o: item.o || null, lr: item.lr || null }];
        }

        // ===== تنوير الحرف المرتبط بالحكم (وضع «أسماء فقط» بس) =====
        // الحرف/العلامة بتتلوّن بلون حكمها بإضافة كلاس tw-pick على الطبقة الصح (من غير ما نغيّر الحروف نفسها)
        let picked = [], clones = [];
        function hlClear() { picked.forEach(n => n.classList.remove('tw-pick')); picked = []; clones.forEach(n => { if (n.parentNode) n.parentNode.removeChild(n); }); clones = []; }
        window.quranTwHlClear = hlClear;
        window.quranTxSubsForBox = function (textEl, spans) {
            const c = collect(textEl), out = [];
            spans.forEach(sp => {
                let r = null;
                try {
                    const m = QURAN_TXP_RE.exec(typeof sp.className === 'string' ? sp.className : '');
                    const key = m ? 'tw-' + m[1] : '';
                    if (/^tw-(madd-[nopm]|izhar|ikhfa|qalqalah)$/.test(key)) {
                        let start = -1, end = -1;
                        const k = keyOf(sp, textEl), item = k && c.items.find(z => z.el === k.el);
                        if (item) { start = item.start; end = item.end; }
                        else if (sp.classList.contains('tw-dual-o') && sp.parentElement) {
                            const first = c.segs.find(z => sp.parentElement.contains(z.node));
                            const v = (sp.getAttribute('data-hr') || '').split(';')[0].split(',').map(Number);
                            if (first && v.length >= 4 && !v.some(isNaN)) { start = first.start + v[2]; end = first.start + v[3]; }
                        }
                        if (start >= 0) {
                            let wi = c.words.findIndex(w => start >= w.start && start < w.end); if (wi < 0) wi = 0;
                            r = quranTxClassify(key, { clean: c.clean, item: { start: start, end: end }, w: c.words[wi], wi: wi, words: c.words });
                        }
                    }
                } catch (e) {}
                out.push(r === 'طبيعي' ? null : r);
            });
            return out;
        };
        // مكان عنصر (بالحروف) جوه نص الغلاف tw-dual (من غير الطبقات الزايدة) — نفس مقياس data-hr
        function spanRange(dual, sp) {
            let pos = 0, s = -1, e = -1;
            const w = document.createTreeWalker(dual, NodeFilter.SHOW_TEXT, { acceptNode(n) {
                for (let p = n.parentElement; p && p !== dual; p = p.parentElement) {
                    if (p.hasAttribute && p.hasAttribute('aria-hidden')) return NodeFilter.FILTER_REJECT;
                    if (p.classList && (p.classList.contains('tw-dual-o') || p.classList.contains('tw-lbl-ov'))) return NodeFilter.FILTER_REJECT;
                }
                return NodeFilter.FILTER_ACCEPT;
            } });
            let n;
            while ((n = w.nextNode())) { if (sp.contains(n)) { if (s < 0) s = pos; e = pos + n.data.length; } pos += n.data.length; }
            return s < 0 ? null : [s, e];
        }
        // نسخة من طبقة العلامات فيها علامات المدّ اللي في المدى [a,b) بس (الباقي متشال) — بتتلوّن هي لوحدها فتلوّن العلامة دي بس
        function layerSpec(o, a, b) {
            if (!o || !o.firstChild || o.firstChild.nodeType !== 3) return null;
            if ((o.parentElement && o.parentElement.classList.contains('tw-aw')) || /(?:^|\s)tw-p\d/.test(o.className) || a == null) return { whole: o };
            return { o: o, a: a, b: b };
        }
        function hlApply(plain, specs) {
            hlClear();
            if (quranTajweedDisplayMode !== 'names') return;
            plain.forEach(n => { if (n && n.classList) { n.classList.add('tw-pick'); picked.push(n); } });
            specs.forEach(sp => {
                if (!sp) return;
                if (sp.whole) { sp.whole.classList.add('tw-pick'); picked.push(sp.whole); return; }
                const t = sp.o.firstChild.data; let out = '';
                for (let i = 0; i < t.length; i++) out += (QURAN_MADD_OVERLAY_RE.test(t[i]) && !(i >= sp.a && i < sp.b)) ? '' : t[i];
                const c = sp.o.cloneNode(false);
                c.removeAttribute('data-hr'); c.classList.remove('tw-lbl'); c.classList.add('tw-pick'); c.classList.add('tw-pick-clone');
                c.textContent = out;
                sp.o.parentNode.insertBefore(c, sp.o.nextSibling); clones.push(c);
            });
        }
        // الطبقة المفلوقة اللي ضغط على علامتها بالظبط (من مكان الضغط)
        function hlForOverlay(o, lr) { hlApply([], [layerSpec(o, lr ? lr[0] : null, lr ? lr[1] : null)]); }
        // عنصر أساسي (حرف/علامة ملوّنة في الكلمة): بنلوّنه هو، وعلامات المد اللي في مكانه بس من الطبقات (مش كل علامات الحكم)
        function hlForSpan(sp, key) {
            if (!sp || !sp.classList) return;
            const isDual = sp.classList.contains('tw-dual');
            const dual = isDual ? sp : (sp.closest && sp.closest('.tw-dual'));
            if (!dual) { hlApply([sp], []); return; }
            if (dual.classList.contains('tw-aw')) { // لام+ألف: طبقة الألف
                const o = dual.querySelector(':scope > .tw-dual-o'); hlApply(o ? [o] : [sp], []); return;
            }
            const r = isDual ? null : spanRange(dual, sp);
            const specs = [];
            if (r) {
                dual.querySelectorAll(':scope > .tw-dual-o[data-hr]').forEach(o => {
                    const m = QURAN_TXP_RE.exec(typeof o.className === 'string' ? o.className : '');
                    if (!m || (key && 'tw-' + m[1] !== key)) return;
                    o.getAttribute('data-hr').split(';').forEach(q => {
                        const v = q.split(',').map(Number); if (v.length < 4 || v.some(isNaN)) return;
                        if (v[2] < r[1] && v[3] > r[0]) specs.push(layerSpec(o, v[0], v[1]));
                    });
                });
            }
            // الغلاف الأساسي لحكم «علامات مد بس»: الحرف نفسه ما يتلوّنش، بس علامات ٥/٦ الصغيرة (جوّاه) والعلامات اللي في الطبقة
            if (sp.getAttribute && /^(QHafsMarks|QL_.+_marks)$/.test(sp.getAttribute('data-inkf') || '')) {
                hlApply(Array.prototype.slice.call(sp.querySelectorAll('span')), specs); return;
            }
            hlApply([sp], specs);
        }
        function hlForItem(it) {
            try { if (!it) return; if (it.o) hlForOverlay(it.o, it.lr); else hlForSpan(it.el, it.key); } catch (e) {}
        }
        function hlForLabelSrc(sp) {
            try {
                const m = QURAN_TXP_RE.exec(typeof sp.className === 'string' ? sp.className : '');
                hlForSpan(sp, m ? 'tw-' + m[1] : '');
            } catch (e) {}
        }
        function hide() { pop.classList.remove('open'); hlClear(); }
        function place(anchor) {
            const r = anchor.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
            const left = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), window.innerWidth - w - 8);
            let top = r.top - h - 8; if (top < 8) top = Math.min(r.bottom + 8, window.innerHeight - h - 8);
            pop.style.left = left + 'px'; pop.style.top = Math.max(8, top) + 'px';
        }
        function render(rows, anchor, color) {
            actions = [];
            pop.style.setProperty('--qtp-c', 'var(--' + color + ')');
            pop.innerHTML = rows.map((r, i) => {
                actions.push(r.open);
                return '<div class="qtp-item" style="--qtp-c:var(--' + r.key + ')"><h4><span></span>' + r.title + (r.small ? '<small>' + r.small + '</small>' : '') + '</h4>' + (r.line ? '<p>' + r.line + '</p>' : '') + (r.btn ? '<button type="button" data-i="' + i + '">الشرح الكامل</button>' : '') + '</div>';
            }).join('');
            pop.classList.add('open'); place(anchor);
        }
        function showWord(list, anchor) {
            render(list.map(it => {
                const sub = qxlSubOf(it.key, it.sub);
                const hk = qxlTextOf(it.key);
                return { key: it.key, title: it.sub || hk, small: it.sub ? hk : '', line: qxlLine(it.key, sub), btn: true, open: () => quranTxOpenAt(it.key, it.sub) };
            }), anchor, list[0].key);
        }
        function showLegend(key, anchor) {
            const d = QURAN_TX[key]; if (!d) return;
            const isMadd = key.indexOf('tw-madd') === 0;
            let rows;
            if (d.subs && d.subs.length > 1) rows = d.subs.map(sb => ({ key, title: sb.t, small: isMadd ? (sb.q.length < 10 ? sb.q + ' حركة' : '') : '', line: isMadd ? sb.why : sb.def, btn: false }));
            else rows = [{ key, title: qxlTextOf(key), line: qxlLine(key, d.subs && d.subs[0]), btn: false }];
            rows.push({ key, title: '', line: '', btn: true, open: () => quranTxOpen(key) });
            render(rows, anchor, key);
        }
        pop.addEventListener('click', function (e) {
            const b = e.target.closest('button[data-i]'); if (!b) return;
            const fn = actions[+b.getAttribute('data-i')]; hide(); if (fn) fn();
        });

        function arm(e, fire) {
            hide(); cancel(); swallow = false; sx = e.clientX; sy = e.clientY;
            timer = setTimeout(function () { timer = null; if (fire()) { swallow = true; try { const sel = window.getSelection(); sel && sel.removeAllRanges(); } catch (er) {} if (navigator.vibrate) { try { navigator.vibrate(12); } catch (er) {} } } }, e.pointerType === 'touch' ? HOLD_MS_TOUCH : HOLD_MS);
        }
        function cancel() { if (timer) { clearTimeout(timer); timer = null; } }
        function release() { cancel(); if (swallow) { clearTimeout(swallowT); swallowT = setTimeout(function () { swallow = false; }, 400); } }
        function moved(e) { if (timer && (Math.abs(e.clientX - sx) > MOVE_PX || Math.abs(e.clientY - sy) > MOVE_PX)) cancel(); }

        // --- على الآيات ---
        wrap.addEventListener('pointerdown', function (e) {
            if (e.pointerType === 'mouse' && e.button !== 0) return;
            const textEl = e.target.closest && e.target.closest('.quran-ayah-text'); if (!textEl) { hide(); cancel(); return; }
            const x = e.clientX, y = e.clientY, tg = e.target;
            arm(e, function () { const l = pressedItem(textEl, x, y, tg); if (!l) return false; showWord(l, l[0].el); hlForItem(l[0]); return true; });
        });
        wrap.addEventListener('dblclick', function (e) {
            const textEl = e.target.closest && e.target.closest('.quran-ayah-text'); if (!textEl) return;
            const l = pressedItem(textEl, e.clientX, e.clientY, e.target); if (l) { cancel(); showWord(l, l[0].el); hlForItem(l[0]); }
        });
        wrap.addEventListener('contextmenu', function (e) {
            const textEl = e.target.closest && e.target.closest('.quran-ayah-text');
            if (textEl && (swallow || timer || keyOf(e.target, wrap))) e.preventDefault();
        });
        // الكمبيوتر: الماوس على اسم الحكم ينوّر الحرف بتاعه (pointerType=mouse بس، فاللمس في الموبايل مايعملش كده أبدًا)
        wrap.addEventListener('pointerover', function (e) {
            if (e.pointerType !== 'mouse' || pop.classList.contains('open')) return;
            const ov = e.target.closest && e.target.closest('.tw-lbl-ov'); if (!ov || !ov._src || !ov._src.sp) return;
            hlForLabelSrc(ov._src.sp);
        });
        wrap.addEventListener('pointerout', function (e) {
            if (e.pointerType !== 'mouse' || pop.classList.contains('open')) return;
            const ov = e.target.closest && e.target.closest('.tw-lbl-ov');
            if (ov && !(e.relatedTarget && ov.contains(e.relatedTarget))) hlClear();
        });
        wrap.addEventListener('pointermove', moved);
        // كروم/إيدج بيبعتوا pointercancel بمجرد ما الضغطة الطويلة تبدأ عندهم؛ ده مايلغيش الانتظار (الحركة والاسكرول بيلغوه لوحدهم)
        ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => wrap.addEventListener(ev, function (e) { if (ev !== 'pointerup' && e.pointerType === 'touch' && timer) return; release(); }));
        wrap.addEventListener('selectstart', function (e) { if ((timer || swallow || pop.classList.contains('open')) && e.cancelable) e.preventDefault(); });
        wrap.addEventListener('click', function (e) { if (swallow) { e.stopPropagation(); e.preventDefault(); } }, true);

        // --- على أسماء الأحكام في الليجند ---
        if (legend) {
            legend.addEventListener('pointerdown', function (e) {
                if (e.pointerType === 'mouse' && e.button !== 0) return;
                const it = e.target.closest('.qtl-item[data-k]'); if (!it) { hide(); cancel(); return; }
                arm(e, function () { showLegend(it.getAttribute('data-k'), it); return true; });
            });
            legend.addEventListener('pointermove', moved);
            ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => legend.addEventListener(ev, release));
            legend.addEventListener('click', function (e) { if (swallow) { e.stopPropagation(); e.preventDefault(); } }, true);
            legend.addEventListener('contextmenu', function (e) { if (e.target.closest('.qtl-item[data-k]')) e.preventDefault(); });
        }
        document.addEventListener('pointerdown', function (e) { if (pop.classList.contains('open') && !pop.contains(e.target)) hide(); }, true);
        window.addEventListener('scroll', function () { cancel(); hide(); }, true);
        window.addEventListener('resize', hide);
    })();

    // قياس ارتفاع شريط ألوان التجويد (بيتغيّر لو اتحوّل لسطرين أو اتبدّل بين الأحكام والمدود) عشان الزرار السداسي يفضل فوقه
    (function () {
        const lg = document.getElementById('quranTajweedLegend');
        if (!lg) return;
        const root = document.documentElement;
        function sync() {
            const h = lg.classList.contains('open') ? Math.round(lg.getBoundingClientRect().height) : 0;
            root.style.setProperty('--qtl-h', h + 'px');
            root.classList.toggle('qtl-open', h > 0);
        }
        try { new ResizeObserver(sync).observe(lg); } catch (e) {}
        try { new MutationObserver(sync).observe(lg, { attributes: true, attributeFilter: ['class', 'data-page', 'style'] }); } catch (e) {}
        window.addEventListener('resize', sync);
        sync();
    })();

    // تبديل صفحة القايمة اللي تحت بين الأحكام والمدود
    function quranToggleLegendPage() {
        const lg = document.getElementById('quranTajweedLegend');
        if (!lg) return;
        lg.setAttribute('data-page', lg.getAttribute('data-page') === 'madd' ? 'rules' : 'madd');
    }

    // بيتأكد إن بيانات التجويد المخزّنة للسورة دي فيها مدود فعلًا (الأكواد n p o m اتحوّلت لوسوم المدود)
    async function quranStoredTajweedHasMadd(surahNumber) {
        try {
            const arr = await quranTajweedDBGet(surahNumber);
            if (!Array.isArray(arr)) return null;
            return arr.some(t => /class=madda?_(normal|permissible|obligatory|necessary)/i.test(t || ''));
        } catch (e) { return null; }
    }

    async function quranToggleMaddColoring() {
        quranMaddEnabled = !quranMaddEnabled;
        try { localStorage.setItem('quranMaddColoring', quranMaddEnabled ? '1' : '0'); } catch (e) {}
        quranRenderTajweedColorRow();
        const surahNumber = quranCurrentSurah ? quranCurrentSurah.number : null;
        if (!surahNumber || !quranSurahHasTajweedDownloaded(surahNumber)) {
            showToast('ℹ️ الإعداد اتحفظ — المدود هتظهر بعد ما تنزّل بيانات التجويد');
            return;
        }
        if (quranMaddEnabled) {
            const has = await quranStoredTajweedHasMadd(surahNumber);
            if (has === false) {
                showToast('ℹ️ بيانات التجويد المحمّلة مفيهاش علامات مدود — المدود هتتحسب من النص');
            }
        }
        openSurah(surahNumber);
    }

    function quranRefreshTajweedFromNet() {
        if (!confirm('هيحمّل بيانات التجويد من النت ويستبدل المحمّلة دلوقتي (عشان المدود تظهر). تكمّل؟')) return;
        quranDownloadAllTajweed(true);
    }

    function quranToggleIzharColoring() {
        quranIzharEnabled = !quranIzharEnabled; // (مش مستخدمة في الواجهة دلوقتي)
        try { localStorage.setItem('quranIzharColoring', quranIzharEnabled ? '1' : '0'); } catch (e) {}
        quranRenderTajweedColorRow();
        const surahNumber = quranCurrentSurah ? quranCurrentSurah.number : null;
        if (!surahNumber || !quranSurahHasTajweedDownloaded(surahNumber)) {
            showToast('ℹ️ الإعداد اتحفظ — الإظهار هيظهر بعد ما تنزّل بيانات التجويد');
            return;
        }
        openSurah(surahNumber);
    }

    function quranToggleHamsLabel() {
        quranHamsEnabled = !quranHamsEnabled;
        try { localStorage.setItem('quranHamsLabel', quranHamsEnabled ? '1' : '0'); } catch (e) {}
        quranRenderTajweedColorRow();
        const surahNumber = quranCurrentSurah ? quranCurrentSurah.number : null;
        if (!surahNumber || !quranSurahHasTajweedDownloaded(surahNumber)) {
            showToast('ℹ️ الإعداد اتحفظ — الهمس هيظهر بعد ما تنزّل بيانات التجويد');
            return;
        }
        openSurah(surahNumber);
    }

    function quranToggleTajweedColoring() {
        const surahNumber = quranCurrentSurah ? quranCurrentSurah.number : null;
        quranTajweedColoringEnabled = !quranTajweedColoringEnabled;
        try { localStorage.setItem('quranTajweedColoring', quranTajweedColoringEnabled ? '1' : '0'); } catch (e) {}
        quranSyncTajweedFlags();
        quranRenderTajweedColorRow();
        if (surahNumber) openSurah(surahNumber);
    }

    let quranTajweedDownloadInProgress = false;

    // بيجيب بيانات تجويد القرآن كله (رواية حفص عن عاصم) في طلب واحد من Al Quran Cloud API
    // (edition: quran-tajweed) ويخزّن نص كل سورة (بعد تحويله لصيغة tajweed tags) في IndexedDB
    // (بدل localStorage اللي مساحته محدودة جدًا ~٥-١٠ ميجا ومش كافي لبيانات القرآن كله) —
    // فمرة واحدة بس محتاجة نت، وبعدها التلوين شغال أوفلاين زي باقي الأب بالظبط
    let quranTajweedCheckInProgress = false;

    // ===== المرحلة 3: فحص مطابقة عدد الكلمات بين بيانات التجويد ونص الخط المختار لكل آيات القرآن =====
    // بتمشي على الـ 114 سورة كلهم، ولكل آية بتقارن عدد كلمات نص الخط (a.text من QURAN_OFFLINE_DATA)
    // بعد حساب فرق البسملة المتوقع، بعدد كلمات نص التجويد (plainText الناتج من quranExtractTajweedPositions).
    // أي آية العددين فيها مش متطابقين معناها إن التلوين فيها هيرجع "بدون تلوين" (زي ما quranApplyTajweedToText
    // بتعمل دفاعيًا) بدل تلوين غلط — والتقرير ده بيجمعهم كلهم في مكان واحد عشان نعرف نصلحهم واحد واحد
    async function quranRunTajweedAlignmentCheck() {
        if (quranTajweedCheckInProgress) return;
        if (localStorage.getItem('quranTajweedDownloadedAll_v2') !== '1') {
            showToast('⚠️ نزّل بيانات التجويد الأول قبل الفحص');
            return;
        }
        quranTajweedCheckInProgress = true;
        const linkEl = document.getElementById('qdsTajweedCheckLink');
        if (linkEl) linkEl.textContent = '⏳ جاري فحص كل آيات القرآن...';
        try {
            const mismatches = [];
            let totalChecked = 0;
            for (let surahNum = 1; surahNum <= 114; surahNum++) {
                const s = QURAN_OFFLINE_DATA[String(surahNum)];
                const verses = (s && s.verses) || [];
                let storedTajweed;
                try { storedTajweed = await quranTajweedDBGet(surahNum); } catch (e) { storedTajweed = null; }
                if (!Array.isArray(storedTajweed)) continue;
                verses.forEach((text, i) => {
                    const raw = storedTajweed[i];
                    if (!raw) return;
                    totalChecked++;
                    const pos = quranExtractTajweedPositions(raw);
                    const isFirstAyah = (i === 0) && surahNum !== 1 && surahNum !== 9;
                    let baseText = text;
                    if (isFirstAyah) baseText = quranStripLeadingPlainWords(baseText, 4);
                    const targetWords = quranBuildWordSpans(baseText).words.length;
                    const sourceWords = quranBuildWordSpans(pos.plainText).words.length;
                    if (targetWords !== sourceWords) {
                        mismatches.push({ surah: surahNum, ayah: i + 1, sourceWords, targetWords });
                    }
                });
                // بنسيب فرصة للمتصفح يتنفّس كل شوية سور عشان مايهنجش وهو بيفحص 6236 آية
                if (surahNum % 10 === 0) await new Promise(r => setTimeout(r, 0));
            }
            console.table(mismatches);
            const reportLines = [
                `فحص تطابق بيانات التجويد — ${new Date().toLocaleString('ar-EG')}`,
                `إجمالي الآيات المفحوصة: ${totalChecked}`,
                `عدد الآيات غير المتطابقة: ${mismatches.length}`,
                '',
                ...mismatches.map(m => `سورة ${m.surah}:${m.ayah} — كلمات نص الخط: ${m.targetWords} / كلمات بيانات التجويد: ${m.sourceWords}`)
            ];
            const blob = new Blob([reportLines.join('\n')], { type: 'text/plain;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url; a.download = 'quran-tajweed-alignment-report.txt';
            document.body.appendChild(a); a.click(); a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 5000);
            showToast(mismatches.length ? `⚠️ لقيت ${mismatches.length} آية مش متطابقة من أصل ${totalChecked} — اتنزّل تقرير كامل` : `✅ كل الـ ${totalChecked} آية متطابقة تمامًا`);
        } catch (e) {
            console.error('quranRunTajweedAlignmentCheck failed:', e);
            showToast('⚠️ حصل خطأ أثناء الفحص — شوف الكونسول');
        } finally {
            quranTajweedCheckInProgress = false;
            if (linkEl) linkEl.textContent = 'فحص تطابق بيانات التجويد مع نص الخط (تشخيص)';
        }
    }

    // ===== تشخيص: نسخ نص التجويد الخام (الأقواس زي ما جاي من مصدر البيانات) لآية معيّنة =====
    // مفيدة لما فيه حكم تجويد معيّن (زي غنة "إنّ") مش بيتلوّن في مكان معيّن رغم إنه بيتلوّن في مكان
    // تاني بنفس الحكم — بنشوف النص الخام نفسه عشان نعرف الكود اللي المصدر حاطّه على الحرف ده بالظبط
    async function quranCopyAyahRawTajweed() {
        if (localStorage.getItem('quranTajweedDownloadedAll_v2') !== '1') {
            showToast('⚠️ نزّل بيانات التجويد الأول قبل الفحص');
            return;
        }
        const input = prompt('اكتب رقم السورة والآية بالصيغة دي: رقم_السورة:رقم_الآية\nمثال: 2:12');
        if (!input) return;
        const parts = input.split(':').map(s => parseInt(s.trim(), 10));
        const surahNum = parts[0], ayahNum = parts[1];
        if (!surahNum || !ayahNum) { showToast('⚠️ الصيغة غلط، لازم تكون زي 2:12'); return; }
        try {
            const storedTajweed = await quranTajweedDBGet(surahNum);
            if (!Array.isArray(storedTajweed) || !storedTajweed[ayahNum - 1]) {
                showToast('⚠️ مفيش بيانات محفوظة للآية دي'); return;
            }
            const raw = storedTajweed[ayahNum - 1];
            const s = QURAN_OFFLINE_DATA[String(surahNum)];
            const fontText = (s && s.verses && s.verses[ayahNum - 1]) || '(مش موجود)';
            const pos = quranExtractTajweedPositions(raw);
            const sourceWordCount = quranBuildWordSpans(pos.plainText).words.length;
            const targetWordCount = quranBuildWordSpans(fontText).words.length;
            const combined = [
                `سورة ${surahNum}:${ayahNum}`,
                `-- نص الخط (${targetWordCount} كلمة) --`,
                fontText,
                `-- نص التجويد الخام (${sourceWordCount} كلمة) --`,
                raw
            ].join('\n');
            try {
                await navigator.clipboard.writeText(combined);
                showToast('✅ اتنسخ — الصقه في المحادثة');
            } catch (e) {
                prompt('انسخ النص ده يدويًا (تحديد كامل ثم نسخ):', combined);
            }
        } catch (e) {
            console.error('quranCopyAyahRawTajweed failed:', e);
            showToast('⚠️ حصل خطأ — شوف الكونسول');
        }
    }

    // ===== تشخيص: بتلاقي كل الآيات المتبقية اللي عدد كلماتها مش متطابق (زي quranRunTajweedAlignmentCheck)
    // وبتنسخ نص الخط + نص التجويد الخام بتاعهم كلهم مرة واحدة، عشان محتاجش تكتب كل آية لوحدها =====
    async function quranCopyAllMismatchedAyahsRaw() {
        if (localStorage.getItem('quranTajweedDownloadedAll_v2') !== '1') {
            showToast('⚠️ نزّل بيانات التجويد الأول قبل الفحص');
            return;
        }
        showToast('⏳ جاري تجميع الآيات غير المتطابقة...');
        try {
            const blocks = [];
            for (let surahNum = 1; surahNum <= 114; surahNum++) {
                const s = QURAN_OFFLINE_DATA[String(surahNum)];
                const verses = (s && s.verses) || [];
                let storedTajweed;
                try { storedTajweed = await quranTajweedDBGet(surahNum); } catch (e) { storedTajweed = null; }
                if (!Array.isArray(storedTajweed)) continue;
                verses.forEach((fontText, i) => {
                    const raw = storedTajweed[i];
                    if (!raw) return;
                    const pos = quranExtractTajweedPositions(raw);
                    const sourceWordCount = quranBuildWordSpans(pos.plainText).words.length;
                    const targetWordCount = quranBuildWordSpans(fontText).words.length;
                    if (sourceWordCount !== targetWordCount) {
                        blocks.push([
                            `سورة ${surahNum}:${i + 1}`,
                            `-- نص الخط (${targetWordCount} كلمة) --`,
                            fontText,
                            `-- نص التجويد الخام (${sourceWordCount} كلمة) --`,
                            raw
                        ].join('\n'));
                    }
                });
                if (surahNum % 10 === 0) await new Promise(r => setTimeout(r, 0));
            }
            if (!blocks.length) { showToast('✅ مفيش آيات غير متطابقة'); return; }
            const combined = blocks.join('\n\n=====\n\n');
            try {
                await navigator.clipboard.writeText(combined);
                showToast(`✅ اتنسخ نص ${blocks.length} آية — الصقهم في المحادثة`);
            } catch (e) {
                prompt('انسخ النص ده يدويًا (تحديد كامل ثم نسخ):', combined);
            }
        } catch (e) {
            console.error('quranCopyAllMismatchedAyahsRaw failed:', e);
            showToast('⚠️ حصل خطأ — شوف الكونسول');
        }
    }

    async function quranDownloadAllTajweed(forceApi) {
        if (quranTajweedDownloadInProgress) return;
        quranTajweedDownloadInProgress = true;
        const btn = document.getElementById('qdsTajDlBtn');
        const prog = document.getElementById('qdsTajProgress');
        const fill = document.getElementById('qdsTajFill');
        const pct = document.getElementById('qdsTajPct');
        const setP = (v) => {
            v = Math.max(0, Math.min(100, Math.round(v)));
            if (fill) fill.style.width = v + '%';
            if (pct) pct.textContent = v + '%';
        };
        if (btn) { btn.disabled = true; btn.textContent = '⏳ جاري تحميل التجويد...'; }
        if (prog) prog.style.display = 'block';
        setP(0);
        let ok = false;
        try {
            let entries = null;
            if (!forceApi) {
                if (!window.QURAN_TAJWEED_LOCAL_DATA) {
                    // التحميل من GitHub (عبر jsDelivr) مع نسبة تقدّم، ولو فشل بنجرّب تحميل السكريبت العادي
                    let loaded = false;
                    try {
                        const res = await fetch(QURAN_TAJWEED_DATA_URL);
                        if (!res.ok) throw new Error('HTTP ' + res.status);
                        const total = Number(res.headers.get('content-length')) || 0;
                        let text = '';
                        if (res.body && res.body.getReader) {
                            const reader = res.body.getReader();
                            const dec = new TextDecoder('utf-8');
                            let got = 0;
                            for (;;) {
                                const r = await reader.read();
                                if (r.done) break;
                                got += r.value.length;
                                text += dec.decode(r.value, { stream: true });
                                setP(total ? Math.min(got / total, 1) * 70 : Math.min(70, (got / 4000000) * 70));
                            }
                            text += dec.decode();
                        } else {
                            text = await res.text();
                        }
                        setP(72);
                        const sc = document.createElement('script');
                        sc.textContent = text;
                        document.head.appendChild(sc);
                        sc.remove();
                        loaded = !!window.QURAN_TAJWEED_LOCAL_DATA;
                    } catch (fe) {
                        console.warn('tajweed fetch failed, falling back to script tag:', fe);
                    }
                    if (!loaded) {
                        await new Promise((resolve, reject) => {
                            const sc = document.createElement('script');
                            sc.src = QURAN_TAJWEED_DATA_URL;
                            sc.onload = () => resolve();
                            sc.onerror = () => reject(new Error('تعذّر تحميل ملف التجويد من الإنترنت — اتأكد من الاتصال'));
                            document.head.appendChild(sc);
                        });
                    }
                }
                if (!window.QURAN_TAJWEED_LOCAL_DATA) throw new Error('ملف التجويد اتحمّل بس مفيهوش بيانات');
                setP(80);
                entries = Object.keys(window.QURAN_TAJWEED_LOCAL_DATA).map(n => [Number(n), window.QURAN_TAJWEED_LOCAL_DATA[n]]);
            } else {
                const res = await fetch('https://api.alquran.cloud/v1/quran/quran-tajweed');
                if (!res.ok) throw new Error('network response not ok');
                const json = await res.json();
                const surahs = json && json.data && json.data.surahs;
                if (!Array.isArray(surahs) || !surahs.length) throw new Error('unexpected response shape');
                setP(80);
                entries = surahs.map(sh => [sh.number, (sh.ayahs || []).map(a => quranConvertBracketTajweedToTag(a.text))]);
            }
            await quranTajweedDBPutAll(entries);
            localStorage.setItem('quranTajweedDownloadedAll_v2', '1');
            try { window.QURAN_TAJWEED_LOCAL_DATA = null; } catch (e) {}
            setP(100);
            ok = true;
            await new Promise(r => setTimeout(r, 500));
            showToast('✅ تم تحميل التجويد');
        } catch (e) {
            console.error('quranDownloadAllTajweed failed:', e);
            const detail = (e && (e.message || e.name)) ? String(e.message || e.name) : 'خطأ غير معروف';
            showToast('⚠️ تعذّر تحميل التجويد — ' + detail);
        } finally {
            quranTajweedDownloadInProgress = false;
            if (!ok) {
                if (btn) { btn.disabled = false; btn.textContent = '⬇️ تحميل التجويد'; }
                if (prog) prog.style.display = 'none';
            }
            quranRenderTajweedColorRow();
            if (ok && quranCurrentSurah) openSurah(quranCurrentSurah.number);
        }
    }

    function quranToggleTajweedLegendSetting() {
        quranTajweedLegendEnabledSetting = !quranTajweedLegendEnabledSetting;
        try { localStorage.setItem('quranTajweedLegendSetting', quranTajweedLegendEnabledSetting ? '1' : '0'); } catch (e) {}
        document.getElementById('qdsTajweedLegendToggle').classList.toggle('on', quranTajweedLegendEnabledSetting);
        const legend = document.getElementById('quranTajweedLegend');
        if (legend) legend.classList.toggle('open', quranTajweedLegendEnabledSetting && !!quranCurrentSurah);
    }

    