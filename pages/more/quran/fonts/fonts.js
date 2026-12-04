/* pages/more/quran/fonts/fonts.js — كاروسيل اختيار الخط العربي الخطوط دي كلها من إنتاج مجمع الملك فهد لطباعة المصحف الشريف (KFGQPC) فعليًا — مُستض */
// ===== كاروسيل اختيار الخط العربي =====
    // الخطوط دي كلها من إنتاج مجمع الملك فهد لطباعة المصحف الشريف (KFGQPC) فعليًا —
    // مُستضافة عبر jsDelivr (CDN عام بيعكس نفس ملفات مجمع الملك فهد المتاحة على fonts.qurancomplex.gov.sa،
    // اللي بيمنع التحميل الآلي المباشر من موقعه هو نفسه). المصدر الأصلي مذكور في كل عنصر تحت.
    const QDS_FONTS = [
        { id: 'default', name: 'الافتراضي', riwaya: 'حفص', family: "'KFGQPC HAFS Uthmanic Script'", builtIn: true },
        {
            id: 'hafs18', name: 'عثماني (الإصدار الكامل)', riwaya: 'حفص — نسخة v18', family: "'KFGQPC Hafs v18'",
            url: 'https://cdn.jsdelivr.net/gh/thetruetruth/quran-data-kfgqpc@main/hafs/font/hafs.18.woff2',
            source: 'مجمع الملك فهد لطباعة المصحف الشريف — qurancomplex.gov.sa/en/techquran/dev'
        },
        {
            id: 'hafssmart8', name: 'عثماني (نسخة الآيات)', riwaya: 'حفص — نسخة v8 مبسّطة', family: "'KFGQPC Hafs Smart v8'",
            url: 'https://cdn.jsdelivr.net/gh/thetruetruth/quran-data-kfgqpc@main/hafs-smart/font/hafssmart.8.woff2',
            source: 'مجمع الملك فهد لطباعة المصحف الشريف — qurancomplex.gov.sa/en/techquran/dev'
        },
        {
            id: 'uthmani1', name: 'عثماني (نسخة v22)', riwaya: 'حفص — Uthmanic Hafs v22', family: "'Uthmanic Hafs V22'",
            url: 'https://static-cdn.tarteel.ai/qul/fonts/UthmanicHafs_V22.ttf',
            fallbackUrl: 'https://verses.quran.foundation/fonts/quran/hafs/uthmanic_hafs/UthmanicHafs1Ver18.ttf',
            source: 'Quranic Universal Library (QUL) / Quran Foundation'
        },
        {
            id: 'uthmani3', name: 'ديجيتال خط قرآني', riwaya: 'حفص — Digital Khatt Quranic v1', family: "'Digital Khatt Quranic V1'",
            url: 'https://static-cdn.tarteel.ai/qul/fonts/dk/DigitalKhattQuranicV1.otf',
            source: 'https://qul.tarteel.ai/resources/font/248'
        },
        {
            id: 'nastaleeqUrdu', name: 'أردو نستعليق', riwaya: 'حفص — KFGQPC Nastaleeq', family: "'KFGQPC Nastaleeq'",
            url: 'https://static-cdn.tarteel.ai/qul/fonts/nastaleeq/KFGQPCNastaleeq-Regular.ttf',
            source: 'https://qul.tarteel.ai/resources/font/462'
        },
        {
            id: 'nastaleeqIndoPak', name: 'إندوباك نستعليق (حنفي)', riwaya: 'حنفي — مع وقف لازمي', family: "'Nastaleeq IndoPak Hanafi'",
            url: 'https://static-cdn.tarteel.ai/qul/fonts/nastaleeq/Hanafi/normal-v4.2.2/with-waqf-lazmi/font.ttf',
            source: 'https://qul.tarteel.ai/resources/font/242'
        },
        {
            id: 'digitalKhattIndoPak', name: 'ديجيتال خط إندوباك', riwaya: 'إندوباك — Digital Khatt', family: "'Digital Khatt IndoPak'",
            url: 'https://static-cdn.tarteel.ai/qul/fonts/dk/DigitalKhattIndoPak.otf',
            // حزمة الخط المعدّلة (الخط + طبقات التجويد). حط لينك GitHub هنا؛ لو فاضي الخط بيتحمّل من الرابط اللي فوق زي الأول.
            bundleUrl: '', /* حط هنا لينك حزمة الخط (DigitalKhattIndoPak-v8.qfont) على GitHub. فاضي = الخط بيتحمّل من الرابط الأصلي فوق */ bundleVer: '8',
            source: 'https://qul.tarteel.ai/resources/font/568'
        }
    ];
    let quranSelectedFontId = 'default';
    try { quranSelectedFontId = localStorage.getItem('quranAyahFontId') || 'default'; } catch (e) {}
    let quranFontDownloadingId = null;

    // ===== تخزين ملفات الخطوط في IndexedDB (أكبر من حد localStorage العملي ~5MB) =====
    function quranOpenFontsDB() {
        return new Promise((resolve, reject) => {
            const req = indexedDB.open('quranFontsDB', 1);
            req.onupgradeneeded = () => { req.result.createObjectStore('fonts'); };
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
    }

    async function quranFontDBPut(id, blob) {
        const db = await quranOpenFontsDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction('fonts', 'readwrite');
            tx.objectStore('fonts').put(blob, id);
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
    }

    async function quranFontDBGet(id) {
        const db = await quranOpenFontsDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction('fonts', 'readonly');
            const req = tx.objectStore('fonts').get(id);
            req.onsuccess = () => resolve(req.result || null);
            req.onerror = () => reject(req.error);
        });
    }

    function quranFontIsDownloaded(id) {
        const f = QDS_FONTS.find(x => x.id === id);
        if (!f) return false;
        if (f.builtIn) return true;
        try {
            if (localStorage.getItem('quranFontDownloaded:' + id) !== '1') return false;
            // نسخة الحزمة اتغيّرت (أو الخط اتحمّل قبل ما الحزمة تتضاف): نعتبره مش متحمّل عشان يتحمّل بطبقاته
            if (f.bundleUrl && f.bundleVer && localStorage.getItem('quranFontBundleVer:' + id) !== f.bundleVer) return false;
            return true;
        } catch (e) { return false; }
    }

    // ===== معاينة شكل الخط في دايرة "بِسْمِ اللَّهِ" قبل ما يتحمّل رسميًا =====
    // بنحقن @font-face خفيف (بيستخدم رابط الخط مباشرة) على اسم عائلة مستقل، بحيث المتصفح
    // نفسه يحمّل بيانات الخط بس لما فعلاً يحتاج يرسم نص "بِسْمِ اللَّهِ" جوه الدايرة —
    // ومربوط بـ IntersectionObserver عشان ميحصلش تحميل إلا لما الدايرة تظهر فعليًا في الشاشة.
    const quranFontPreviewFacesInjected = new Set();
    let quranFontPreviewObserver = null;

    function quranFontPreviewFamily(f) {
        return 'qdsPreview_' + f.id;
    }

    function quranInjectFontPreviewFace(f) {
        if (quranFontPreviewFacesInjected.has(f.id)) return;
        quranFontPreviewFacesInjected.add(f.id);
        const fam = quranFontPreviewFamily(f);
        const srcs = [`url('${f.url}')`];
        if (f.fallbackUrl) srcs.push(`url('${f.fallbackUrl}')`);
        const style = document.createElement('style');
        style.textContent = `@font-face { font-family: '${fam}'; src: ${srcs.join(', ')}; font-display: swap; }`;
        document.head.appendChild(style);
    }

    function quranSetupFontPreviewObserver() {
        if (quranFontPreviewObserver) quranFontPreviewObserver.disconnect();
        quranFontPreviewObserver = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (!entry.isIntersecting) return;
                const id = entry.target.getAttribute('data-font-id');
                const f = QDS_FONTS.find(x => x.id === id);
                if (!f) return;
                quranInjectFontPreviewFace(f);
                entry.target.style.fontFamily = `'${quranFontPreviewFamily(f)}', ${f.family}`;
                quranFontPreviewObserver.unobserve(entry.target);
            });
        }, { root: document.getElementById('qdsFontScroll'), threshold: 0.4 });
        document.querySelectorAll('.qds-font-avatar[data-font-id]').forEach(el => quranFontPreviewObserver.observe(el));
    }

    function quranRenderFontCarousel() {
        const wrap = document.getElementById('qdsFontScroll');
        if (!wrap) return;
        wrap.innerHTML = QDS_FONTS.map(f => {
            const downloaded = quranFontIsDownloaded(f.id);
            const active = quranSelectedFontId === f.id;
            const downloading = quranFontDownloadingId === f.id;
            let dlIcon = '';
            if (!f.builtIn) {
                if (downloading) dlIcon = `<div class="qds-font-dl downloading">⏳</div>`;
                else if (downloaded) dlIcon = `<div class="qds-font-dl downloaded">✓</div>`;
                else dlIcon = `<div class="qds-font-dl" onclick="event.stopPropagation(); quranDownloadFont('${f.id}')" title="تحميل الخط">⬇️</div>`;
            }
            // لو الخط اتحمّل فعليًا (مُضمّن أو متحقن من IndexedDB) بنستخدم عائلته الحقيقية على طول.
            // لو لسه ماتحملش، بنسيب المعاينة الخفيفة (IntersectionObserver) هي اللي تحدد الخط لما الكارت يظهر.
            const avatarFontStyle = (f.builtIn || downloaded) ? ` style="font-family:${f.family};"` : '';
            const avatarPreviewAttr = (f.builtIn || downloaded) ? '' : ` data-font-id="${f.id}"`;
            return `
                <div class="qds-font-card${active ? ' active' : ''}${(!f.builtIn && !downloaded) ? ' locked' : ''}" onclick="quranSelectFont('${f.id}')" title="${f.source ? escapeHtml(f.source) : ''}">
                    <div class="qds-font-avatar"${avatarFontStyle}${avatarPreviewAttr}>بِسْمِ اللَّهِ</div>
                    ${active ? `<div class="qds-font-check">✓</div>` : dlIcon}
                    <div class="qds-font-name">${f.name}</div>
                    <div class="qds-font-riwaya">${f.riwaya}</div>
                </div>
            `;
        }).join('');
        quranSetupFontPreviewObserver();
    }

    function quranSelectFont(id) {
        const f = QDS_FONTS.find(x => x.id === id);
        if (!f) return;
        if (!f.builtIn && !quranFontIsDownloaded(id)) { quranDownloadFont(id); return; }
        quranSelectedFontId = id;
        quranSyncFontAttr();
        document.documentElement.style.setProperty('--quran-ayah-font-family', f.family);
        try { localStorage.setItem('quranAyahFontId', id); } catch (e) {}
        quranRenderFontCarousel();
        quranRenderTajweedColorRow();
        // الآيات المرسومة قبل كده متبنيّة على الخط القديم: طبقات التلوين بخطوطها الخاصة وتنضيف التنوين بيتحسبوا وقت الرسم،
        // فلو ما أعدناش الرسم دلوقتي الخط الجديد مابيبانش غير لما كروت جديدة تتبني وإنت بتسكرول
        try { quranRerenderReadingKeepScroll(); } catch (e) { console.error(e); }
    }

    // ===== حزمة الخط: الخط نفسه + نسخ طبقات التجويد (علامات المد، الألف، علامات الوقف) في ملف واحد =====
    // الصيغة: 'QFB1' + عدد الملفات (4 bytes) + لكل ملف [طول الاسم (1) + الاسم + الحجم (4) + البيانات].
    // الملف 'main' هو الخط، والباقي نسخ منه بنفس الـ GSUB/GPOS (فالمواضع تطلع مطابقة) بس فيها جلايفات متفرّغة.
    const quranFontLayersReady = {};
    const QURAN_FONT_LAYER_KINDS = ['base', 'marks', 'noalef', 'alefonly', 'fulll', 'basel', 'waqf'];
    function quranMarksFamily() {
        try { return quranFontLayersReady[quranSelectedFontId] ? 'QL_' + quranSelectedFontId + '_marks' : 'QHafsMarks'; } catch (e) { return 'QHafsMarks'; }
    }
    function quranFontBundleParse(buf) {
        const u = new Uint8Array(buf);
        if (u.length < 8 || String.fromCharCode(u[0], u[1], u[2], u[3]) !== 'QFB1') return null;
        const dv = new DataView(buf);
        let p = 4; const n = dv.getUint32(p); p += 4;
        const out = {};
        for (let i = 0; i < n; i++) {
            const nl = u[p++];
            const name = new TextDecoder().decode(u.subarray(p, p + nl)); p += nl;
            const sz = dv.getUint32(p); p += 4;
            out[name] = buf.slice(p, p + sz); p += sz;
        }
        return out;
    }
    async function quranInstallFontBundle(f, parts) {
        const fam = f.family.replace(/^['"]|['"]$/g, '');
        const main = new FontFace(fam, parts.main);
        await main.load(); document.fonts.add(main);
        const id = f.id;
        for (const k of QURAN_FONT_LAYER_KINDS) {
            if (!parts[k]) continue;
            const ff = new FontFace('QL_' + id + '_' + k, parts[k]);
            await ff.load(); document.fonts.add(ff);
        }
        const fb = f.family + ",'KFGQPC HAFS Uthmanic Script','Amiri Quran','Traditional Arabic',serif";
        const s = 'html[data-qfont="' + id + '"]';
        const q = k => "'QL_" + id + '_' + k + "'";
        // طبقات العلامات / الألف / الوقف من غير خط احتياطي: أي حرف مش في الخط بيترسم مرة واحدة بس (في الطبقة الأساسية)
        const css = [
            s + ' .tw-dual-b{font-family:' + q('base') + ',' + fb + '}',
            s + ' .tw-aw .tw-dual-b{font-family:' + q('noalef') + ',' + fb + '}',
            s + ' .tw-aw .tw-dual-o{font-family:' + q('alefonly') + ',serif}',
            s + ' .tw-dual-o{font-family:' + q('marks') + ',serif}',
            s + ' .tw-dual:not(.tw-aw)>.tw-dual-o:not(.tw-p1):not(.tw-p2)[class*="tw-n-"]{font-family:' + q('marks') + ',serif}',
            s + ' .tw-lay>.tw-dual-b{font-family:' + q('fulll') + ',' + fb + '}',
            s + ' .tw-lay.tw-lay-d>.tw-dual-b{font-family:' + q('basel') + ',' + fb + '}',
            s + ' .tw-dual-o.tw-wq{font-family:' + q('waqf') + ',serif}'
        ].join('\n');
        let st = document.getElementById('qfl-' + id);
        if (!st) { st = document.createElement('style'); st.id = 'qfl-' + id; document.head.appendChild(st); }
        st.textContent = css;
        quranFontLayersReady[id] = true;
    }
    function quranSyncFontAttr() {
        try { document.documentElement.setAttribute('data-qfont', quranSelectedFontId); } catch (e) {}
    }

    // بيحقن خط مُحمَّل بالفعل (من IndexedDB) في الصفحة عن طريق FontFace API
    async function quranInjectFontFromDB(f) {
        const blob = await quranFontDBGet(f.id);
        if (!blob) return false;
        const buf = await blob.arrayBuffer();
        const parts = quranFontBundleParse(buf);
        if (parts && parts.main) { await quranInstallFontBundle(f, parts); return true; }
        const fam = f.family.replace(/^['"]|['"]$/g, '');
        const face = new FontFace(fam, buf);
        await face.load();
        document.fonts.add(face);
        return true;
    }

    async function quranDownloadFont(id) {
        const f = QDS_FONTS.find(x => x.id === id);
        if (!f || f.builtIn) return;
        if (quranFontDownloadingId) { showToast('⏳ استني تحميل الخط الحالي يخلص'); return; }
        quranFontDownloadingId = id;
        quranRenderFontCarousel();
        // نجرب الرابط الأساسي، ولو فشل (وفيه رابط احتياطي) نجرب الاحتياطي قبل ما نستسلم
        const urlsToTry = [f.bundleUrl, f.url, f.fallbackUrl].filter(Boolean);
        let lastErr = null;
        for (const tryUrl of urlsToTry) {
            try {
                const res = await fetch(tryUrl);
                if (!res.ok) throw new Error('HTTP ' + res.status);
                const blob = await res.blob();
                if (!blob || blob.size < 1000) throw new Error('الملف الراجع فاضي أو صغير جدًا (' + (blob ? blob.size : 0) + ' bايت)');
                await quranFontDBPut(id, blob);
                try { localStorage.setItem('quranFontDownloaded:' + id, '1'); if (f.bundleVer) localStorage.setItem('quranFontBundleVer:' + id, f.bundleVer); } catch (e) {}
                await quranInjectFontFromDB(f);
                quranFontDownloadingId = null;
                showToast('✅ اتحمّل الخط، هيشتغل من غير نت دلوقتي');
                quranSelectFont(id);
                return;
            } catch (e) {
                // بنسجّل السبب بالظبط (شبكة/CORS بيرمي TypeError باسم "Failed to fetch"، وخطأ HTTP بيرمي الرسالة اللي فوق)
                console.error('quranDownloadFont failed for', tryUrl, '—', e && (e.name + ': ' + e.message));
                lastErr = e;
                // لو ده مش آخر رابط في القايمة، نكمل نجرب اللي بعده من غير ما نطلع رسالة فشل للمستخدم
            }
        }
        quranFontDownloadingId = null;
        quranRenderFontCarousel();
        const reason = lastErr ? (lastErr.name === 'TypeError'
            ? 'الاتصال اتمنع (ممكن يكون CORS أو مفيش نت فعليًا)'
            : (lastErr.message || 'خطأ غير معروف'))
            : 'خطأ غير معروف';
        showToast('⚠️ تعذّر تحميل الخط — ' + reason);
    }

    async function quranInitFontCarousel() {
        // نحقن كل خط اتحمّل قبل كده من IndexedDB عشان يبقى جاهز فورًا (وقت التشغيل مش مضمّن في الملف)
        for (const f of QDS_FONTS) {
            if (!f.builtIn && quranFontIsDownloaded(f.id)) {
                try { await quranInjectFontFromDB(f); } catch (e) { /* لو فشل الحقن نسيب الخط الافتراضي شغال */ }
            }
        }
        const f = QDS_FONTS.find(x => x.id === quranSelectedFontId && (x.builtIn || quranFontIsDownloaded(x.id))) || QDS_FONTS[0];
        quranSelectedFontId = f.id;
        quranSyncFontAttr();
        document.documentElement.style.setProperty('--quran-ayah-font-family', f.family);
        quranRenderFontCarousel();
        if (quranFontLayersReady[f.id]) { try { quranRerenderReadingKeepScroll(); } catch (e) {} }
    }

    