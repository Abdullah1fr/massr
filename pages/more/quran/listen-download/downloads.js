/* pages/more/quran/listen-download/downloads.js — محرك التنزيل (شريط تقدّم لكل قارئ + يكمّل لو النت وقع) */
// ===== محرك التنزيل (شريط تقدّم لكل قارئ + يكمّل لو النت وقع) =====
    const QURAN_DL_PROG_KEY = 'app_quran_dl_prog';
    let quranDlProg = {};   // { reciterId: { mode, done, total } } — بيتحفظ عشان النسبة تفضل بعد قطع النت أو قفل التطبيق
    try { quranDlProg = JSON.parse(localStorage.getItem(QURAN_DL_PROG_KEY) || '{}') || {}; } catch (e) { quranDlProg = {}; }
    let quranDlJob = null;
    function quranDlSaveProg() { try { localStorage.setItem(QURAN_DL_PROG_KEY, JSON.stringify(quranDlProg)); } catch (e) {} }
    function quranDlWaitOnline() {
        return new Promise(res => {
            let t = null;
            const fin = () => { clearTimeout(t); window.removeEventListener('online', fin); res(); };
            window.addEventListener('online', fin);
            t = setTimeout(fin, 8000);
        });
    }
    function quranDlBarHtml(rid) {
        const job = (quranDlJob && String(quranDlJob.reciterId) === String(rid)) ? quranDlJob : null;
        const pr = quranDlProg[rid];
        if (!job && !pr) return '';
        const src = job || pr;
        const pct = src.total ? Math.min(100, Math.floor((src.done / src.total) * 100)) : 0;
        const what = src.mode === 'full' ? 'القرآن كامل' : 'السورة';
        let label;
        if (job) label = job.status === 'paused' ? `⏸️ مستني النت... ${what}` : `⬇️ جاري تنزيل ${what}`;
        else label = `⏸️ متوقف (${what}) — دوس ⬇️ للإكمال`;
        return `<div class="quran-dl-progress-label"><span>${label}</span><span>${pct}%${job ? ` <button type="button" class="qdl-x" onclick="event.stopPropagation(); quranDlCancel()">✖</button>` : ''}</span></div>
            <div class="quran-dl-progress-track"><div class="quran-dl-progress-fill" style="width:${pct}%;"></div></div>`;
    }
    function quranDlRenderBars() {
        document.querySelectorAll('[data-dlbar]').forEach(el => { el.innerHTML = quranDlBarHtml(el.getAttribute('data-dlbar')); });
        try { quranRenderReciterDownloadProgress(); } catch (e) {}
    }
    function quranDlRefreshLists() {
        try { quranRenderReciterSurahList(); } catch (e) {}
        try { renderQuranOfflineReciterList(); } catch (e) {}
        try { renderQuranSheetReciterList(); } catch (e) {}
        try { renderQuranOnlineReciterList(); } catch (e) {}
        try { openQuranReciterPicker_refreshIfOpen(); } catch (e) {}
        quranDlRenderBars();
    }
    function quranDlCancel() {
        if (!quranDlJob) return;
        quranDlJob.cancelled = true;
        quranFullDownloadCancelled = true;
        showToast('⏹️ بيتوقف... اللي اتحمّل فضل محفوظ');
    }
    async function quranDlStart(reciterId, mode) {
        if (quranDlJob) { showToast('⏳ في تحميل شغّال بالفعل — استنى يخلص أو أوقفه'); return; }
        if (!('caches' in window)) { showToast('⚠️ المتصفح ده مش بيدعم التحميل للأوفلاين'); return; }
        if (!quranSurahList || quranSurahList.length !== 114) { try { await loadQuranSurahList(); } catch (e) {} }
        const metaOf = n => (quranSurahList || []).find(x => x.number === n) || {};
        let plan = [];
        if (mode === 'surah') {
            if (!quranCurrentSurah) { showToast('افتح سورة الأول'); return; }
            const n = quranCurrentSurah.number;
            if (quranIsDownloaded(reciterId, n)) { showToast('✅ السورة دي متحمّلة بالفعل'); return; }
            const urls = (String(reciterId) === String(quranReciter))
                ? quranCurrentSurah.ayahs.map(a => a.audio).filter(Boolean)
                : quranCurrentSurah.ayahs.map(a => quranBuildAudioUrl(reciterId, n, a.numberInSurah)).filter(Boolean);
            if (!urls.length) { showToast('⚠️ مفيش ملفات صوتية لهذه السورة بهذا القارئ'); return; }
            plan = [{ n, urls }];
        } else {
            if (quranCountDownloadedSurahs(reciterId) >= quranReciterTotalSurahs(reciterId)) { showToast('✅ المصحف كامل متحمّل بالفعل بصوت القارئ ده'); return; }
            plan = quranSurahList.map(x => x.number).filter(n => quranIsSurahAvailableForReciter(reciterId, n))
                .map(n => ({ n, urls: quranGetSurahDownloadUrls(reciterId, n, metaOf(n).numberOfAyahs) }));
        }
        let total = 0; plan.forEach(p => { total += p.urls.length; });
        const job = { reciterId, mode, cancelled: false, status: 'running', done: 0, total };
        quranDlJob = job;
        if (mode === 'full') { quranFullDownloadActive = reciterId; quranFullDownloadCancelled = false; }
        else quranDownloadingKey = `${reciterId}:${plan[0].n}`;
        quranDlProg[reciterId] = { mode, done: 0, total };
        quranDlRefreshLists();
        showToast(mode === 'full' ? '⬇️ بدأ تنزيل القرآن كامل' : '⬇️ بدأ تنزيل السورة');
        let lastSave = 0;
        const tick = (force) => {
            quranDlProg[reciterId] = { mode, done: job.done, total };
            const now = Date.now();
            if (force || now - lastSave > 1500) { lastSave = now; quranDlSaveProg(); }
            quranDlRenderBars();
        };
        try {
            const cache = await caches.open(QURAN_AUDIO_CACHE_NAME);
            for (const p of plan) {
                if (job.cancelled) break;
                if (quranIsDownloaded(reciterId, p.n)) { job.done += p.urls.length; tick(); continue; }
                let allOk = true;
                for (const url of p.urls) {
                    if (job.cancelled) break;
                    let saved = false;
                    while (!saved && !job.cancelled) {
                        try {
                            if (await cache.match(url)) { saved = true; }
                            else {
                                const res = await fetch(url);
                                if (res.ok) { await cache.put(url, res); saved = true; }
                                else if (res.status >= 400 && res.status < 500) { allOk = false; saved = true; }
                                else throw new Error('http ' + res.status);
                            }
                        } catch (e) {
                            // النت وقع أو السيرفر مشغول: نوقف مؤقتًا ونكمّل من نفس الملف أول ما النت يرجع
                            job.status = 'paused'; tick(true);
                            await quranDlWaitOnline();
                            job.status = 'running';
                        }
                    }
                    job.done++; tick();
                }
                if (!job.cancelled && allOk) {
                    quranDownloadedIndex[`${reciterId}:${p.n}`] = true;
                    saveQuranDownloadedIndex();
                }
            }
        } catch (e) {
            showToast('⚠️ تعذّر التحميل — اللي اتحمّل فضل محفوظ وتقدر تكمّل');
        } finally {
            const cancelled = job.cancelled;
            const finished = !cancelled && job.done >= job.total;
            quranDlJob = null; quranFullDownloadActive = null; quranFullDownloadCancelled = false; quranDownloadingKey = null;
            if (finished) delete quranDlProg[reciterId]; else quranDlProg[reciterId] = { mode, done: job.done, total };
            quranDlSaveProg();
            quranDlRefreshLists();
            if (finished) showToast(mode === 'full' ? '✅ اتحمّل القرآن كامل — هيشتغل من غير نت' : '✅ اتحمّلت السورة — هتشتغل من غير نت');
            else if (cancelled) showToast('⏹️ اتوقف التحميل — دوس ⬇️ تاني لو عايز تكمّل');
        }
    }

    // تنزيل المصحف كامل بصوت قارئ من القايمة مباشرة (من غير ما تفتح صفحته)
    function quranDownloadReciterFullById(reciterId) {
        const r = QURAN_LISTEN_RECITERS.find(x => String(x.id) === String(reciterId));
        if (!r) return;
        quranReciterDownloadTarget = r;
        quranDownloadReciterFull();
    }

    // ===== تاب "أوفلاين" — قايمة القراء اللي عندهم تحميلات، مع تفاصيل كل سورة وإمكانية الحذف =====
    let quranOfflineExpandedReciter = null; // معرّف القارئ المفتوح تفاصيله دلوقتي، أو null
    let quranOfflineDeletingKey = null;     // 'reciterId' أو 'reciterId:surahNumber' اللي بيتحذف دلوقتي
    let quranReciterPageMode = 'online';    // 'online' = صفحة كل السور (تشغيل+تنزيل) — 'offline' = صفحة السور المحمّلة بس (تشغيل+حذف)

    function renderQuranOfflineReciterList() {
        const wrap = document.getElementById('quranOfflineReciterListWrap');
        if (!wrap) return;
        if (!quranSurahList || quranSurahList.length !== 114) loadQuranSurahList();

        const reciterIds = quranRecitersWithDownloads();
        if (!reciterIds.length) {
            wrap.innerHTML = `<div class="quran-empty-state">لسه معملتش أي تنزيل 📥<br><span style="font-size:0.8rem; opacity:0.8;">هتلاقي هنا أي قارئ نزّلت له سور بعد ما تحمّلها من تاب "أونلاين"</span></div>`;
            return;
        }

        wrap.innerHTML = reciterIds.map(reciterId => {
            const r = QURAN_LISTEN_RECITERS.find(x => String(x.id) === String(reciterId));
            const name = r ? r.name : reciterId;
            const done = quranCountDownloadedSurahs(reciterId);
            const isDeletingAll = quranOfflineDeletingKey === String(reciterId);

            return `
            <div class="quran-recdl-row quran-offline-row" onclick="quranOpenOfflineReciterPage('${reciterId}')">
                <div class="quran-recdl-name">${r && r.photo ? `<img class="quran-recdl-photo" src="${r.photo}" alt="${escapeHtml(name)}">` : ''}<span>${escapeHtml(name)}</span><span class="quran-recdl-badge">📥 ${done}/${quranReciterTotalSurahs(reciterId)}</span></div>
                <button class="quran-recdl-btn dl" title="حذف كل تحميلات القارئ ده" ${isDeletingAll ? 'disabled' : ''}
                        onclick="event.stopPropagation(); quranDeleteReciterAllDownloads('${reciterId}')">${isDeletingAll ? '⏳' : '🗑️'}</button>
            </div>
        `; }).join('');
    }

    // بيحذف تحميل سورة واحدة (كل آياتها) بصوت قارئ معيّن من الكاش، وبيحدّث كل الأماكن اللي بتعرض حالة التحميل
    async function quranDeleteReciterSurahDownload(reciterId, surahNumber) {
        if (quranOfflineDeletingKey) return;
        quranOfflineDeletingKey = `${reciterId}:${surahNumber}`;
        renderQuranOfflineReciterList();
        try {
            const meta = (quranSurahList || []).find(s => s.number === surahNumber) || QURAN_OFFLINE_DATA[String(surahNumber)];
            const ayahCount = meta ? (meta.numberOfAyahs || meta.count) : 0;
            if ('caches' in window) {
                const cache = await caches.open(QURAN_AUDIO_CACHE_NAME);
                const urls = quranGetSurahDownloadUrls(reciterId, surahNumber, ayahCount);
                for (const url of urls) { try { await cache.delete(url); } catch (e) {} }
            }
            delete quranDownloadedIndex[`${reciterId}:${surahNumber}`];
            saveQuranDownloadedIndex();
            showToast('🗑️ اتحذف تحميل السورة');
        } catch (e) {
            showToast('⚠️ تعذّر حذف التحميل');
        } finally {
            quranOfflineDeletingKey = null;
            renderQuranOfflineReciterList();
            renderQuranOnlineReciterList();
            if (quranReciterDownloadTarget && String(quranReciterDownloadTarget.id) === String(reciterId)) {
                quranRenderReciterDownloadProgress();
                quranRenderReciterSurahList();
            }
        }
    }

    // بيحذف كل تحميلات قارئ معيّن دفعة واحدة
    async function quranDeleteReciterAllDownloads(reciterId) {
        if (quranOfflineDeletingKey) return;
        if (!confirm('متأكد إنك عايز تحذف كل التحميلات الخاصة بالقارئ ده؟')) return;
        quranOfflineDeletingKey = String(reciterId);
        renderQuranOfflineReciterList();
        try {
            const downloadedSurahs = (quranSurahList && quranSurahList.length === 114 ? quranSurahList : Object.keys(QURAN_OFFLINE_DATA).map(k => ({ number: Number(k), numberOfAyahs: QURAN_OFFLINE_DATA[k].count })))
                .filter(s => quranIsDownloaded(reciterId, s.number));
            if ('caches' in window) {
                const cache = await caches.open(QURAN_AUDIO_CACHE_NAME);
                for (const s of downloadedSurahs) {
                    const urls = quranGetSurahDownloadUrls(reciterId, s.number, s.numberOfAyahs);
                    for (const url of urls) { try { await cache.delete(url); } catch (e) {} }
                }
            }
            downloadedSurahs.forEach(s => { delete quranDownloadedIndex[`${reciterId}:${s.number}`]; });
            saveQuranDownloadedIndex();
            showToast('🗑️ اتحذفت كل تحميلات القارئ ده');
        } catch (e) {
            showToast('⚠️ تعذّر حذف التحميلات');
        } finally {
            quranOfflineDeletingKey = null;
            renderQuranOfflineReciterList();
            renderQuranOnlineReciterList();
            if (quranReciterDownloadTarget && String(quranReciterDownloadTarget.id) === String(reciterId)) {
                quranRenderReciterDownloadProgress();
                quranRenderReciterSurahList();
            }
        }
    }

    // ===== صفحة تفاصيل القارئ =====
    function quranOpenReciterDownloadPage(reciterId) {
        const r = QURAN_LISTEN_RECITERS.find(x => String(x.id) === String(reciterId));
        if (!r) return;
        quranReciterDownloadTarget = r;
        quranReciterPageMode = 'online';
        document.getElementById('quranListenDownloadPageView').style.display = 'none';
        document.getElementById('quranReciterDownloadPageView').style.display = 'block';
        document.getElementById('quranReciterDownloadName').textContent = r.name;
        const dlPhoto = document.getElementById('quranReciterDownloadPhoto');
        if (dlPhoto) { if (r.photo) { dlPhoto.src = r.photo; dlPhoto.alt = r.name; dlPhoto.style.display = ''; } else { dlPhoto.style.display = 'none'; } }
        const dlCard = document.getElementById('quranReciterFullDlCard');
        if (dlCard) dlCard.style.display = '';
        if (!quranSurahList || quranSurahList.length !== 114) loadQuranSurahList();
        quranRenderReciterDownloadProgress();
        quranRenderReciterSurahList();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // بيفتح نفس صفحة القارئ بس في وضع "أوفلاين" — بيعرض السور المحمّلة بس، كل واحدة جنبها زر تشغيل وزر حذف
    function quranOpenOfflineReciterPage(reciterId) {
        const r = QURAN_LISTEN_RECITERS.find(x => String(x.id) === String(reciterId));
        if (!r) return;
        quranReciterDownloadTarget = r;
        quranReciterPageMode = 'offline';
        document.getElementById('quranListenDownloadPageView').style.display = 'none';
        document.getElementById('quranReciterDownloadPageView').style.display = 'block';
        document.getElementById('quranReciterDownloadName').textContent = r.name;
        const dlPhoto = document.getElementById('quranReciterDownloadPhoto');
        if (dlPhoto) { if (r.photo) { dlPhoto.src = r.photo; dlPhoto.alt = r.name; dlPhoto.style.display = ''; } else { dlPhoto.style.display = 'none'; } }
        const dlCard = document.getElementById('quranReciterFullDlCard');
        if (dlCard) dlCard.style.display = 'none';
        if (!quranSurahList || quranSurahList.length !== 114) loadQuranSurahList();
        quranRenderReciterSurahList();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function quranBackFromReciterDownloadPage() {
        document.getElementById('quranReciterDownloadPageView').style.display = 'none';
        document.getElementById('quranListenDownloadPageView').style.display = 'block';
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // ===== تنزيل المصحف كامل بصوت قارئ معيّن (تخزين فعلي في Cache Storage عشان يشتغل من غير نت) =====
    let quranFullDownloadActive = null;     // معرّف القارئ اللي شغّال عليه تحميل كامل دلوقتي، أو null
    let quranFullDownloadCancelled = false;

    async function quranDownloadReciterFull() {
        if (!quranReciterDownloadTarget) return;
        return quranDlStart(quranReciterDownloadTarget.id, 'full');
    }

    function quranCancelReciterFullDownload() {
        if (quranDlJob) { quranDlCancel(); return; }
        if (!quranFullDownloadActive) return;
        quranFullDownloadCancelled = true;
    }

    // بيرسم شريط التقدّم وحالة زرار التحميل في صفحة تفاصيل القارئ
    function quranRenderReciterDownloadProgress() {
        const wrap = document.getElementById('quranReciterDlProgressWrap');
        const fullBtn = document.getElementById('quranReciterFullDlBtn');
        if (!wrap || !fullBtn || !quranReciterDownloadTarget) return;
        const reciterId = quranReciterDownloadTarget.id;
        const done = quranCountDownloadedSurahs(reciterId);
        const total = 114;
        const pct = quranDownloadedPercent(reciterId);
        const isActive = quranFullDownloadActive === reciterId;

        if (done >= total) {
            wrap.style.display = 'none';
            fullBtn.textContent = '✅ متحمّل بالكامل';
            fullBtn.disabled = false;
            return;
        }

        wrap.style.display = 'block';
        wrap.innerHTML = `
            <div class="quran-dl-progress-label">
                <span>${isActive ? '⬇️ جاري التحميل...' : (done ? '📥 محمّل جزئيًا' : '')} ${done}/${total} سورة</span>
                <span>${pct}%</span>
            </div>
            <div class="quran-dl-progress-track"><div class="quran-dl-progress-fill" style="width:${pct}%;"></div></div>
            ${isActive ? `<button class="btn btn-danger quran-dl-cancel-btn" onclick="quranCancelReciterFullDownload()">⏹️ إلغاء التحميل</button>` : ''}
        `;

        fullBtn.textContent = isActive ? '⏳ جاري التحميل...' : (done ? '⬇️ إكمال تحميل القرآن' : '⬇️ تنزيل القرآن كامل');
        fullBtn.disabled = isActive;
    }

    // ===== قايمة الـ ١١٤ سورة داخل صفحة القارئ — تحميل/تشغيل كل سورة لوحدها =====
    let quranReciterRowDownloadingKey = null; // `${reciterId}:${surahNumber}` اللي بيتحمّل دلوقتي من القايمة التفصيلية

    function quranRenderReciterSurahList() {
        const wrap = document.getElementById('quranReciterSurahListWrap');
        if (!wrap || !quranReciterDownloadTarget) return;
        const reciterId = quranReciterDownloadTarget.id;
        let list = (quranSurahList && quranSurahList.length === 114) ? quranSurahList
            : Object.keys(QURAN_OFFLINE_DATA).map(k => ({ number: Number(k), name: QURAN_OFFLINE_DATA[k].name })).sort((a, b) => a.number - b.number);
        // بنعرض بس السور المتاحة فعليًا لصوت القارئ ده (بعض القراء مش عندهم الـ114 كاملة)
        list = list.filter(s => quranIsSurahAvailableForReciter(reciterId, s.number));

        if (quranReciterPageMode === 'offline') {
            const downloaded = list.filter(s => quranIsDownloaded(reciterId, s.number));
            if (!downloaded.length) {
                wrap.innerHTML = `<div class="quran-empty-state">لسه معملتش تنزيل لأي سورة بصوت القارئ ده 📥</div>`;
                return;
            }
            wrap.innerHTML = downloaded.map(s => {
                const isDeleting = quranOfflineDeletingKey === `${reciterId}:${s.number}`;
                return `
                <div class="quran-surah-item" id="quranSurahRow-${s.number}" onclick="quranPlayReciterSurahLive(${s.number})">
                    <div class="quran-surah-num">${s.number}</div>
                    <div class="quran-surah-info">
                        <div class="quran-surah-name">${escapeHtml(s.name)}</div>
                    </div>
                    <button class="icon-btn" title="تشغيل" onclick="event.stopPropagation(); quranPlayReciterSurahLive(${s.number})" style="color:var(--accent);">▶️</button>
                    <button class="icon-btn" title="حذف تحميل السورة دي" ${isDeleting ? 'disabled' : ''}
                            onclick="event.stopPropagation(); quranDeleteReciterSurahDownload('${reciterId}', ${s.number})">${isDeleting ? '⏳' : '🗑️'}</button>
                </div>`;
            }).join('');
            return;
        }

        wrap.innerHTML = list.map(s => {
            const key = `${reciterId}:${s.number}`;
            const isDownloaded = quranIsDownloaded(reciterId, s.number);
            const isDownloading = quranReciterRowDownloadingKey === key;
            const icon = isDownloading ? '⏳' : (isDownloaded ? '✅' : '⬇️');
            return `
            <div class="quran-surah-item" id="quranSurahRow-${s.number}" onclick="quranPlayReciterSurahLive(${s.number})">
                <div class="quran-surah-num">${s.number}</div>
                <div class="quran-surah-info">
                    <div class="quran-surah-name">${escapeHtml(s.name)}</div>
                </div>
                <button class="icon-btn" title="${isDownloaded ? 'متحمّلة' : 'تحميل السورة دي بس'}" ${isDownloading ? 'disabled' : ''}
                        onclick="event.stopPropagation(); quranDownloadReciterOneSurah(${s.number})">${icon}</button>
            </div>`;
        }).join('');
    }

    // بيبني بيانات السورة (نص + روابط صوت) وبيبدأ التشغيل على طول من غير ما يفتح صفحة القراءة (المصحف) —
    // مستخدمة لما المستخدم يدوس على سورة من قايمة "تنزيل وتشغيل" عشان يسمعها بس من غير ما يتنقل لمكان تاني
    function quranStartSurahAudioOnly(number) {
        quranActiveSheetContext = 'listen';
        quranRevokeOfflineAudioUrls();
        const meta = (quranSurahList || []).find(s => s.number === number);

        // لو القارئ ده عنده رابط سورة كاملة متواصل (من غير تقطيع آية آية)، بنستخدمه بدل لزّق ملفات everyayah.com
        // ورا بعض — بنمثّل السورة كلها بـ"آية" وهمية واحدة صوتها هو ملف السورة الكامل، فيبقى التشغيل زي أي MP3 عادي
        const continuousUrl = quranBuildSurahAudioUrl(quranReciter, number);
        let combined;
        if (continuousUrl) {
            combined = [{ number: null, numberInSurah: 1, text: null, audio: continuousUrl }];
        } else {
            const s = QURAN_OFFLINE_DATA[String(number)];
            combined = ((s && s.verses) || []).map((text, i) => ({ number: null, numberInSurah: i + 1, text, audio: null }));
            combined = combined.map(a => ({ ...a, audio: quranBuildAudioUrl(quranReciter, number, a.numberInSurah) }));
        }
        quranCurrentSurah = { number, meta, ayahs: combined, isContinuousAudio: !!continuousUrl };
        quranRecalcSurahOffsets();
        if (quranIsDownloaded(quranReciter, number)) quranPreloadOfflineAudioForCurrentSurah(number);
        quranPlayAyah(1);
        quranPreloadSurahDurations(number);
        openQuranListenSheet();
    }

    // بيشغّل سورة معيّنة على طول بصوت القارئ اللي فاتحين صفحته، من غير ما يودّي المستخدم لصفحة القراءة
    function quranPlayReciterSurahLive(surahNumber) {
        if (!quranReciterDownloadTarget) return;
        quranReciter = quranReciterDownloadTarget.id;
        try { localStorage.setItem('app_quran_reciter', String(quranReciter)); } catch (e) {}
        quranStartSurahAudioOnly(surahNumber);
    }

    // بيحمّل سورة واحدة بس بصوت القارئ اللي فاتحين صفحته، من غير ما يمس باقي السور
    async function quranDownloadReciterOneSurah(surahNumber) {
        if (!quranReciterDownloadTarget) return;
        const reciterId = quranReciterDownloadTarget.id;
        const key = `${reciterId}:${surahNumber}`;
        if (quranFullDownloadActive) { showToast('⏳ في تحميل شغّال بالفعل — دوس "إلغاء" لو عايز توقفه'); return; }
        if (quranReciterRowDownloadingKey) { showToast('⏳ استني السورة اللي بتتحمّل دلوقتي تخلص'); return; }
        if (quranIsDownloaded(reciterId, surahNumber)) { showToast('✅ السورة دي متحمّلة بالفعل'); return; }
        if (!('caches' in window)) { showToast('⚠️ المتصفح ده مش بيدعم التحميل للأوفلاين'); return; }

        quranReciterRowDownloadingKey = key;
        quranRenderReciterSurahList();
        try {
            const meta = (quranSurahList || []).find(s => s.number === surahNumber) || (QURAN_OFFLINE_DATA[String(surahNumber)] ? { numberOfAyahs: QURAN_OFFLINE_DATA[String(surahNumber)].count } : null);
            const ayahCount = meta ? (meta.numberOfAyahs || meta.count) : 0;
            if (!ayahCount) { showToast('⚠️ تعذّر تحديد عدد آيات السورة دي'); return; }
            const cache = await caches.open(QURAN_AUDIO_CACHE_NAME);
            const urls = quranGetSurahDownloadUrls(reciterId, surahNumber, ayahCount);
            let anySaved = false;
            for (const url of urls) {
                try {
                    const existing = await cache.match(url);
                    if (existing) { anySaved = true; }
                    else {
                        const res = await fetch(url);
                        if (res.ok) { await cache.put(url, res); anySaved = true; }
                    }
                } catch (e) { /* نكمل باقي الملفات حتى لو ملف واحد فشل */ }
            }
            if (!anySaved) { showToast('⚠️ تعذّر تحميل السورة — تأكد إنك متصل بالنت'); return; }
            quranDownloadedIndex[key] = true;
            saveQuranDownloadedIndex();
            showToast('✅ اتحمّلت السورة، هتشتغل من غير نت دلوقتي');
        } catch (e) {
            showToast('⚠️ تعذّر التحميل — تأكد إنك متصل بالنت وحاول تاني');
        } finally {
            quranReciterRowDownloadingKey = null;
            quranRenderReciterSurahList();
            quranRenderReciterDownloadProgress();
            renderQuranOnlineReciterList();
            renderQuranOfflineReciterList();
        }
    }

    