/* pages/more/quran/audio/player-bar.js — الإعدادات العامة */
// ===== الإعدادات العامة =====
    let quranArabicOnlyNames = (localStorage.getItem('quranArabicOnlyNames') === '1');

    function quranToggleArabicOnlyNames() {
        quranArabicOnlyNames = !quranArabicOnlyNames;
        try { localStorage.setItem('quranArabicOnlyNames', quranArabicOnlyNames ? '1' : '0'); } catch (e) {}
        document.getElementById('qdsArabicNamesToggle').classList.toggle('on', quranArabicOnlyNames);
        renderQuranSurahList();
    }

    function quranInitDisplaySettingsSheet() {
        quranInitFontCarousel();
        quranUpdateTranslationValueLabel();
        quranUpdateTafsirValueLabel();
        document.getElementById('qdsTajweedLegendToggle').classList.toggle('on', quranTajweedLegendEnabledSetting);
        document.getElementById('qdsArabicNamesToggle').classList.toggle('on', quranArabicOnlyNames);
        quranRenderTajweedColorRow();
    }

    function quranToggleAutoAdvance() {
        quranAutoAdvance = !quranAutoAdvance;
        localStorage.setItem('app_quran_auto_advance', quranAutoAdvance ? '1' : '0');
        document.getElementById('qpsAutoAdvanceToggle').classList.toggle('on', quranAutoAdvance);
    }

    function quranSetRepeatCount(v) {
        quranRepeatCount = Number(v) || 1;
        quranRepeatDone = 0;
        localStorage.setItem('app_quran_repeat_count', String(quranRepeatCount));
    }

    // ===== شريط تقدّم واحد بيمثّل السورة كلها (مش كل آية لوحدها) — لشيت "الاستماع والتنزيل" بس =====
    // بما إن كل آية ملفها الصوتي منفصل، بنحسب لكل آية "إزاحة" (نقطة بدايتها على شريط السورة كله)
    // بجمع مدد الآيات اللي قبلها. المدد بتترفع تدريجيًا كل ما الملفات تتحمّل (شوف quranPreloadSurahDurations).

    function quranRecalcSurahOffsets() {
        if (!quranCurrentSurah || !quranCurrentSurah.ayahs) return;
        const known = quranCurrentSurah.ayahs.filter(a => a.duration);
        const avg = known.length ? (known.reduce((s, a) => s + a.duration, 0) / known.length) : 6;
        let offset = 0;
        quranCurrentSurah.ayahs.forEach(a => {
            a.offset = offset;
            offset += (a.duration || avg);
        });
        quranCurrentSurah.totalDuration = offset;
    }

    // بيلغي عناصر الـ Audio المؤقتة اللي كنا بنستخدمها لقياس مدة الآيات، من غير ما يوقف التشغيل الأساسي
    function quranClearDurationProbes() {
        quranDurationProbes.forEach(p => { try { p.src = ''; } catch (e) {} });
        quranDurationProbes = [];
    }

    // بيجهّز في الخلفية مدة كل آية في السورة الحالية عشان شريط "الاستماع" يبقى دقيق لطول السورة كلها
    function quranPreloadSurahDurations(surahNumber) {
        quranClearDurationProbes();
        const surahRef = quranCurrentSurah;
        if (!surahRef || surahRef.number !== surahNumber) return;
        surahRef.ayahs.forEach(ayah => {
            if (!ayah.audio) return;
            const probe = new Audio();
            probe.preload = 'metadata';
            probe.addEventListener('loadedmetadata', () => {
                if (quranCurrentSurah !== surahRef) return; // المستخدم غيّر السورة قبل ما القياس يخلص
                ayah.duration = probe.duration || ayah.duration || 0;
                quranRecalcSurahOffsets();
                quranUpdateListenSheetProgress();
            });
            probe.addEventListener('error', () => {});
            probe.src = ayah.audio;
            quranDurationProbes.push(probe);
        });
    }

    // بيحدّث شريط شيت "الاستماع والتنزيل" (بيمثّل السورة كلها) وشريط شيت "قراءة المصحف" (بيمثّل الآية الحالية بس) مع بعض
    function quranUpdateAllSheetsProgress() {
        quranUpdateSheetProgress();
        quranUpdateListenSheetProgress();
        quranUpdateBarProgress();
    }

    // ===== تحكمات الشريط المصغّر الموسّع (بتظهر لما المستخدم يكبّر الشريط بالسحب) =====
    // بتوجّه لنفس فنكشنز شيت القراءة أو شيت الاستماع حسب السياق النشط حاليًا (quranActiveSheetContext)
    function quranBarSeek(val) {
        if (quranActiveSheetContext === 'listen') quranSeekFromListenSlider(val);
        else quranSeekFromSlider(val);
    }
    function quranBarSeekRelative(deltaSeconds) {
        if (quranActiveSheetContext === 'listen') quranSeekRelativeListen(deltaSeconds);
        else quranSeekRelative(deltaSeconds);
    }
    function quranBarNext() {
        if (quranActiveSheetContext === 'listen') quranPlaySiblingSurah(1);
        else quranPlayNextAyahManual();
    }
    function quranBarPrev() {
        if (quranActiveSheetContext === 'listen') quranPlaySiblingSurah(-1);
        else quranPlayPrevAyah();
    }
    function quranUpdateBarProgress() {
        const bar = document.getElementById('quranPlayerBar');
        const slider = document.getElementById('quranBarProgress');
        const cur = document.getElementById('quranBarTimeCurrent');
        const tot = document.getElementById('quranBarTimeTotal');
        if (!bar || !slider || !bar.classList.contains('qpb-tall')) return; // مفيش داعي نحدّث لو صف التحكمات مش ظاهر أصلًا
        if (quranActiveSheetContext === 'listen') {
            // نسخ نفس القيم من شيت الاستماع (بيتحسب فيه الوقت الإجمالي عبر كل آيات السورة)
            const src = document.getElementById('qlsProgress');
            const srcCur = document.getElementById('qlsTimeCurrent');
            const srcTot = document.getElementById('qlsTimeTotal');
            if (src) { slider.max = src.max; slider.value = src.value; }
            if (cur && srcCur) cur.textContent = srcCur.textContent;
            if (tot && srcTot) tot.textContent = srcTot.textContent;
        } else {
            if (!quranAudioEl) return;
            const dur = quranAudioEl.duration || 0;
            slider.max = dur || 100;
            slider.value = quranAudioEl.currentTime || 0;
            if (cur) cur.textContent = quranFormatTime(quranAudioEl.currentTime);
            if (tot) tot.textContent = quranFormatTime(dur);
        }
    }

    function quranUpdateListenSheetProgress() {
        if (!quranAudioEl || !quranCurrentSurah || quranPlayingAyah == null) return;
        const slider = document.getElementById('qlsProgress');
        const cur = document.getElementById('qlsTimeCurrent');
        const tot = document.getElementById('qlsTimeTotal');
        if (!slider) return;
        const ayah = quranCurrentSurah.ayahs.find(a => a.numberInSurah === quranPlayingAyah);
        if (!ayah) return;
        if (ayah.offset == null) quranRecalcSurahOffsets();
        const globalCur = (ayah.offset || 0) + (quranAudioEl.currentTime || 0);
        const totalDur = quranCurrentSurah.totalDuration || globalCur;
        slider.max = totalDur || 100;
        slider.value = globalCur;
        if (cur) cur.textContent = quranFormatTime(globalCur);
        if (tot) tot.textContent = quranFormatTime(totalDur);
    }

    // بيتنادى لما ملف الآية الشغّالة حاليًا يحمّل بياناته — بنحدّث مدتها الحقيقية ونعيد حساب الإزاحات
    function quranHandleAyahMetadataLoaded() {
        if (quranCurrentSurah && quranPlayingAyah != null && quranAudioEl && quranAudioEl.duration) {
            const a = quranCurrentSurah.ayahs.find(x => x.numberInSurah === quranPlayingAyah);
            if (a) { a.duration = quranAudioEl.duration; quranRecalcSurahOffsets(); }
        }
        quranUpdateAllSheetsProgress();
    }

    // بيودّي التشغيل لأي نقطة على شريط السورة كله (بيحدد الآية المناسبة والثانية جواها) — شيت "الاستماع" بس
    function quranSeekToGlobalTime(target) {
        if (!quranCurrentSurah) return;
        if (target < 0) target = 0;
        quranRecalcSurahOffsets();
        const ayahs = quranCurrentSurah.ayahs;
        let targetAyah = ayahs[ayahs.length - 1];
        for (let i = 0; i < ayahs.length; i++) {
            const nextOffset = ayahs[i + 1] ? ayahs[i + 1].offset : Infinity;
            if (target < nextOffset) { targetAyah = ayahs[i]; break; }
        }
        const localTime = Math.max(0, target - (targetAyah.offset || 0));
        if (quranPlayingAyah === targetAyah.numberInSurah && quranAudioEl) {
            quranAudioEl.currentTime = localTime;
            quranUpdateListenSheetProgress();
        } else {
            quranPlayAyah(targetAyah.numberInSurah, localTime);
        }
    }

    function quranSeekFromListenSlider(val) {
        quranSeekToGlobalTime(Number(val));
    }

    // زرار ⏪ / ⏩ في شيت "الاستماع والتنزيل" — يرجّع أو يقدّم 10 ثواني على شريط السورة كله (ممكن يعدّي لآية تانية)
    function quranSeekRelativeListen(deltaSeconds) {
        if (!quranAudioEl || !quranCurrentSurah || quranPlayingAyah == null) return;
        const ayah = quranCurrentSurah.ayahs.find(a => a.numberInSurah === quranPlayingAyah);
        if (!ayah) return;
        const globalCur = (ayah.offset || 0) + (quranAudioEl.currentTime || 0);
        let target = globalCur + deltaSeconds;
        const total = quranCurrentSurah.totalDuration || target;
        if (target < 0) target = 0;
        if (target > total) target = total;
        quranSeekToGlobalTime(target);
    }

    // زرار ⏮ / ⏭ في شيت "الاستماع والتنزيل" — ينتقل للسورة اللي قبل أو بعد بنفس القارئ الحالي
    function quranPlaySiblingSurah(step) {
        if (!quranCurrentSurah) return;
        const targetNum = quranCurrentSurah.number + step;
        if (targetNum < 1 || targetNum > 114) {
            showToast(step > 0 ? '✅ دي آخر سورة في المصحف' : '📖 دي أول سورة في المصحف');
            return;
        }
        quranStartSurahAudioOnly(targetNum);
    }

    function quranRefreshListenSheetHead() {
        if (!quranCurrentSurah) return;
        const reciter = QURAN_LISTEN_RECITERS.find(r => String(r.id) === String(quranReciter));
        document.getElementById('qlsHeadMain').textContent = `${(quranCurrentSurah.meta && quranCurrentSurah.meta.name) || ''}`;
        document.getElementById('qlsHeadSub').textContent = reciter ? reciter.name : '';
        quranSetHeadAvatarPhoto('qlsHeadAvatar', reciter);
        setPlayPauseIcons(quranAudioEl && !quranAudioEl.paused ? '⏸️' : '▶️');
        quranUpdateListenSheetProgress();
    }

    function openQuranListenSheet() {
        if (!quranCurrentSurah || quranPlayingAyah == null) return;
        quranActiveSheetContext = 'listen';
        quranRefreshListenSheetHead();
        document.getElementById('quranListenSheetBackdrop').classList.add('open');
        document.getElementById('quranListenSheet').classList.add('open');
    }

    function closeQuranListenSheet() {
        document.getElementById('quranListenSheetBackdrop').classList.remove('open');
        document.getElementById('quranListenSheet').classList.remove('open');
    }

    // بيفتح الشيت المناسب لسياق التشغيل الحالي (قراءة مصحف أو استماع وتنزيل) لما يُدَس على الشريط المصغّر تحت
    function quranOpenActiveSheet() {
        if (quranActiveSheetContext === 'listen') openQuranListenSheet();
        else openQuranPlayerSheet();
    }

    // ===== قايمة القراء داخل شيت التشغيل (فيها التحميل للأوفلاين) =====
    async function renderQuranSheetReciterList() {
        const wrap = document.getElementById('qpsReciterScroll');
        if (!wrap || !quranCurrentSurah) return;
        const surahNum = quranCurrentSurah.number;
        wrap.innerHTML = QURAN_RECITERS.map(r => {
            const isActive = String(r.id) === String(quranReciter);
            const isDownloaded = quranIsDownloaded(r.id, surahNum);
            const isDownloading = quranDownloadingKey === `${r.id}:${surahNum}`;
            return `
            <div class="qps-reciter-card${isActive ? ' active' : ''}">
                <div class="qps-reciter-avatar" onclick="quranSheetSelectReciter('${r.id}')">
                    ${r.photo ? `<img src="${r.photo}" alt="${r.name}">` : '🎙️'}
                    ${isActive ? '<span class="qps-reciter-check">✓</span>' : ''}
                    <span class="qps-reciter-dl${isDownloaded ? ' downloaded' : ''}${isDownloading ? ' downloading' : ''}"
                          onclick="event.stopPropagation(); quranDownloadChoice('${r.id}', this)">${isDownloading ? '⏳' : (isDownloaded ? '✓' : '⬇️')}</span>
                </div>
                <div class="qps-reciter-name">${r.name}</div>
            </div>`;
        }).join('');
    }

    function quranSheetSelectReciter(id) {
        quranSelectReciter(id, true);
    }

    // ===== اختيار القارئ =====
    async function openQuranReciterPicker() {
        const wrap = document.getElementById('quranReciterList');
        const surahNum = quranCurrentSurah ? quranCurrentSurah.number : null;
        wrap.innerHTML = QURAN_RECITERS.map(r => {
            const isDownloaded = surahNum && quranIsDownloaded(r.id, surahNum);
            const isDownloading = surahNum && quranDownloadingKey === `${r.id}:${surahNum}`;
            return `
            <div class="quran-reciter-item${String(r.id) === String(quranReciter) ? ' active' : ''}" onclick="quranSelectReciter('${r.id}')">
                <span class="quran-reciter-item-name">${r.photo ? `<img class="quran-reciter-item-photo" src="${r.photo}" alt="${r.name}">` : ''}${r.name}</span>
                <span style="display:flex; align-items:center; gap:10px;">
                    <span onclick="event.stopPropagation(); quranDownloadChoice('${r.id}', this)" style="font-size:0.9rem; padding:4px;">${isDownloading ? '⏳' : (isDownloaded ? '✅' : '⬇️')}</span>
                    <span>${String(r.id) === String(quranReciter) ? '✓' : ''}</span>
                </span>
                <div class="qdl-bar" data-dlbar="${r.id}">${quranDlBarHtml(r.id)}</div>
            </div>`;
        }).join('');
        document.getElementById('quranReciterModal').style.display = 'flex';
    }

    function quranSelectReciter(id, keepPlaying) {
        if (String(id) === String(quranReciter)) { closeModalById('quranReciterModal'); return; }
        quranReciter = id;
        try { localStorage.setItem('app_quran_reciter', String(id)); } catch (e) {}
        closeModalById('quranReciterModal');
        const wasSurah = quranCurrentSurah ? quranCurrentSurah.number : null;
        const wasAyah = quranPlayingAyah;
        const wasPlaying = quranAudioEl && !quranAudioEl.paused;
        quranStopAudio();
        if (wasSurah && quranCurrentSurah && quranCurrentSurah.number === wasSurah) {
            // تبديل القارئ في مكانه: بنحدّث روابط الصوت بس من غير إعادة رسم السورة، فمكان القراءة (السكرول) يفضل زي ما هو
            quranRevokeOfflineAudioUrls();
            quranCurrentSurah.ayahs.forEach(a => {
                a.audio = quranBuildAudioUrl(quranReciter, wasSurah, a.numberInSurah);
                a.offlineAudio = null;
            });
            if (quranIsDownloaded(quranReciter, wasSurah)) quranPreloadOfflineAudioForCurrentSurah(wasSurah);
            if (keepPlaying && wasPlaying && wasAyah) quranPlayAyah(wasAyah);
        }
        showToast('✅ اتغيّر القارئ');
    }

    // ===== تحميل صوت سورة كاملة بصوت قارئ معيّن عشان تشتغل من غير نت =====
    async function quranDownloadReciterSurah(reciterId) {
        return quranDlStart(reciterId, 'surah');
    }

    function openQuranReciterPicker_refreshIfOpen() {
        const m = document.getElementById('quranReciterModal');
        if (m && m.style.display === 'flex') openQuranReciterPicker();
    }


    // ===== سحب الشيت (المصحف أو الاستماع) لتحت عشان يتقفل، بإصبعك من على المقبض فوق =====
    function quranEnableSheetDrag(handleId, sheetId, closeFn) {
        const handle = document.getElementById(handleId);
        const sheetEl = document.getElementById(sheetId);
        if (!handle || !sheetEl) return;
        let startY = 0, dragY = 0, dragging = false, sheetHeight = 0;

        function onDown(e) {
            dragging = true;
            startY = e.clientY;
            sheetHeight = sheetEl.offsetHeight || 400;
            sheetEl.style.transition = 'none';
            try { handle.setPointerCapture(e.pointerId); } catch (err) {}
        }
        function onMove(e) {
            if (!dragging) return;
            dragY = e.clientY - startY;
            if (dragY < 0) dragY = dragY * 0.15; // مقاومة بسيطة لو حاول يشدّه لفوق أكتر من حجمه
            sheetEl.style.transform = `translateY(${dragY}px)`;
        }
        function onUp() {
            if (!dragging) return;
            dragging = false;
            sheetEl.style.transition = '';
            const threshold = sheetHeight * 0.28;
            sheetEl.style.transform = '';
            if (dragY > threshold) closeFn();
            dragY = 0;
        }
        handle.addEventListener('pointerdown', onDown);
        handle.addEventListener('pointermove', onMove);
        handle.addEventListener('pointerup', onUp);
        handle.addEventListener('pointercancel', onUp);
    }

    // شيت "قابل للتمدد": بيفتح بارتفاع افتراضي محدود (60% من الشاشة)، وميوصلش لملء الشاشة كامل
    // إلا لما المستخدم يسحب مقبضه لفوق بنفسه (بيتمدد لـ 92%)؛ السحب لتحت يقفله أو يرجّعه للارتفاع الافتراضي.
    function quranEnableExpandableSheetDrag(handleId, sheetId, closeFn) {
        const handle = document.getElementById(handleId);
        const sheetEl = document.getElementById(sheetId);
        if (!handle || !sheetEl) return;
        const DEFAULT_VH = 0.60, EXPANDED_VH = 0.92, MIN_VH = 0.30;
        let startY = 0, dragging = false, baseHeightPx = 0, wasExpanded = false;

        function px(vhFraction) { return window.innerHeight * vhFraction; }

        function onDown(e) {
            dragging = true;
            startY = e.clientY;
            baseHeightPx = sheetEl.getBoundingClientRect().height;
            wasExpanded = sheetEl.classList.contains('qds-expanded');
            sheetEl.style.transition = 'none';
            sheetEl.style.maxHeight = 'none';
            try { handle.setPointerCapture(e.pointerId); } catch (err) {}
        }
        function onMove(e) {
            if (!dragging) return;
            const delta = startY - e.clientY; // موجب = بيسحب لفوق
            let newH = baseHeightPx + delta;
            const minH = px(MIN_VH), maxH = px(EXPANDED_VH);
            if (newH < minH) newH = minH + (newH - minH) * 0.2; // مقاومة تحت الحد الأدنى
            if (newH > maxH) newH = maxH + (newH - maxH) * 0.1; // مقاومة فوق الحد الأقصى
            sheetEl.style.height = newH + 'px';
        }
        function onUp() {
            if (!dragging) return;
            dragging = false;
            sheetEl.style.transition = '';
            const finalH = sheetEl.getBoundingClientRect().height;
            const defaultPx = px(DEFAULT_VH), expandedPx = px(EXPANDED_VH);
            const midPoint = (defaultPx + expandedPx) / 2;
            const closeThreshold = defaultPx - px(0.15);
            sheetEl.style.height = '';
            sheetEl.style.maxHeight = '';
            if (finalH >= midPoint) {
                sheetEl.classList.add('qds-expanded');
            } else {
                sheetEl.classList.remove('qds-expanded');
                if (wasExpanded && finalH < defaultPx - px(0.05)) {
                    // اتسحب من وضع التمدد الكامل لتحت الحجم الافتراضي بمسافة كبيرة -> اقفل
                    closeFn();
                } else if (!wasExpanded && finalH < closeThreshold) {
                    closeFn();
                }
            }
        }
        handle.addEventListener('pointerdown', onDown);
        handle.addEventListener('pointermove', onMove);
        handle.addEventListener('pointerup', onUp);
        handle.addEventListener('pointercancel', onUp);
    }

    // ===== شريط تشغيل القرآن المصغّر: قابل للسحب لأي مكان في الشاشة + قابل لتغيير الحجم =====
    // بيتفعّل مرة واحدة بس عند تحميل التطبيق (الشريط عنصر عام دايمًا موجود، مش بس وقت فتح قسم القرآن).
    // بنفرّق بين "دوسة" و"سحب" بقياس إجمالي المسافة اللي اتحركت أثناء اللمسة: لو قليلة (أقل من 6px)
    // بنعتبرها دوسة عادية وبنفتح شيت التشغيل، ولو أكبر بنعتبرها سحب فعلي ومنفتحش الشيت.
    function quranEnablePlayerBarDragResize() {
        const bar = document.getElementById('quranPlayerBar');
        const handle = document.getElementById('quranPlayerResizeHandle');
        if (!bar || !handle || bar.dataset.dragResizeReady) return;
        bar.dataset.dragResizeReady = '1';

        const STORE_KEY = 'app_quran_playerbar_rect';
        const MIN_W = 210, MIN_H = 56;
        const EXPAND_THRESHOLD = 118; // px — لو ارتفاع الشريط وصله أو زاد، يظهر صف التحكمات الموسّع

        function clamp(val, min, max) { return Math.max(min, Math.min(max, val)); }

        // بتطبّق موضع/حجم مع ضمان إن الشريط يفضل جوّه حدود الشاشة دايمًا (حتى لو الشاشة اتدارت أو اتغيّر حجمها)
        function applyRect(rect) {
            const maxW = Math.min(window.innerWidth * 0.94, window.innerWidth - 12);
            const maxH = window.innerHeight * 0.6;
            const w = clamp(rect.width || 310, MIN_W, maxW);
            const wantsCustomHeight = !!rect.height;
            const h = wantsCustomHeight ? clamp(rect.height, MIN_H, maxH) : null;
            const maxLeft = Math.max(6, window.innerWidth - w - 6);
            const maxTop = Math.max(6, window.innerHeight - (h || MIN_H) - 6);
            const left = clamp(rect.left, 6, maxLeft);
            const top = clamp(rect.top, 6, maxTop);
            bar.style.width = w + 'px';
            bar.style.height = h ? (h + 'px') : '';
            bar.style.left = left + 'px';
            bar.style.top = top + 'px';
            // لو المستخدم كبّر الشريط بالسحب لحد العتبة، تظهر تحكمات إضافية (تقدّم، سابق/تالي، تقديم/ترجيع)
            const isTall = !!(h && h >= EXPAND_THRESHOLD);
            if (bar.classList.contains('qpb-tall') !== isTall) {
                bar.classList.toggle('qpb-tall', isTall);
                if (isTall) quranUpdateBarProgress();
            }
        }

        function loadSavedRect() {
            try {
                const raw = localStorage.getItem(STORE_KEY);
                if (raw) return JSON.parse(raw);
            } catch (e) {}
            return null;
        }
        function saveRect() {
            try {
                const r = bar.getBoundingClientRect();
                localStorage.setItem(STORE_KEY, JSON.stringify({ top: r.top, left: r.left, width: r.width, height: r.height }));
            } catch (e) {}
        }

        // الموضع الافتراضي أول مرة (لو مفيش حاجة محفوظة قبل كده): قريب من مكان الشريط القديم، أسفل الشاشة في المنتصف
        const saved = loadSavedRect();
        const defaultW = Math.min(320, window.innerWidth - 24);
        applyRect(saved || {
            width: defaultW,
            height: null,
            left: (window.innerWidth - defaultW) / 2,
            top: window.innerHeight - 110
        });

        // لو الشاشة اتدارت أو اتغيّر حجمها، نتأكد إن الشريط لسه جوّه حدود الشاشة
        window.addEventListener('resize', () => {
            const r = bar.getBoundingClientRect();
            applyRect({ top: r.top, left: r.left, width: r.width, height: bar.style.height ? r.height : null });
        });

        function isInteractive(target) {
            return target.closest && target.closest('.quran-player-btn, .quran-player-close, .quran-player-resize-handle, .qpb-progress, .qpb-ctrl-btn, .qpb-volume-slider, .qpb-volume-icon');
        }

        // ---- سحب الشريط نفسه لتحريكه ----
        // ملحوظة: هامش الـ 6px القديم كان صغير جدًا بالنسبة للمسة إصبع واحد حقيقية على الموبايل —
        // أي لمسة طبيعية بيحصل فيها اهتزاز بسيط في الإصبع بيعدي الـ6px دول بسهولة، فكانت بتتحسب
        // "سحب" مش "دوسة" ومنعتش الشيت من يفتح. عشان كده بنستخدم هامش أوسع (18px) + كمان بنحسب
        // الوقت: أي لمسة سريعة (أقل من 350ms) بتتحسب دوسة حتى لو اتحركت شوية زيادة عن الهامش.
        const TAP_MOVE_THRESHOLD = 18;
        const TAP_TIME_THRESHOLD = 350;
        let dragging = false, dragStartX = 0, dragStartY = 0, barStartLeft = 0, barStartTop = 0, moved = 0, downTime = 0;

        function onDown(e) {
            if (isInteractive(e.target)) return;
            dragging = true;
            moved = 0;
            downTime = Date.now();
            dragStartX = e.clientX; dragStartY = e.clientY;
            const r = bar.getBoundingClientRect();
            barStartLeft = r.left; barStartTop = r.top;
            bar.classList.add('qpb-dragging');
            try { bar.setPointerCapture(e.pointerId); } catch (err) {}
        }
        function onMove(e) {
            if (!dragging) return;
            const dx = e.clientX - dragStartX, dy = e.clientY - dragStartY;
            moved = Math.max(moved, Math.abs(dx) + Math.abs(dy));
            const r = bar.getBoundingClientRect();
            applyRect({ top: barStartTop + dy, left: barStartLeft + dx, width: r.width, height: bar.style.height ? r.height : null });
        }
        function onUp(e) {
            if (!dragging) return;
            dragging = false;
            bar.classList.remove('qpb-dragging');
            const elapsed = Date.now() - downTime;
            // دوسة (تفتح الشيت) لو الحركة قليلة عمومًا، أو لو كانت أكبر شوية لكن حصلت بسرعة جدًا
            // (لسه في حدود لمسة إصبع واحد طبيعية) — غير كده (حركة كبيرة أو ببطء) تتحسب سحب فعلي
            const isTap = moved < TAP_MOVE_THRESHOLD || (elapsed < TAP_TIME_THRESHOLD && moved < TAP_MOVE_THRESHOLD * 2);
            if (isTap) {
                quranOpenActiveSheet(); // اتحسبت دوسة عادية مش سحب
            } else {
                saveRect();
            }
        }
        bar.addEventListener('pointerdown', onDown);
        bar.addEventListener('pointermove', onMove);
        bar.addEventListener('pointerup', onUp);
        bar.addEventListener('pointercancel', onUp);

        // ---- سحب المقبض لتغيير الحجم (الركن السفلي الأيسر: بيكبّر لتحت ولليسار) ----
        let resizing = false, rzStartX = 0, rzStartY = 0, rzStartW = 0, rzStartH = 0, rzStartLeft = 0, rzStartTop = 0;
        function onRzDown(e) {
            e.stopPropagation();
            resizing = true;
            const r = bar.getBoundingClientRect();
            rzStartX = e.clientX; rzStartY = e.clientY;
            rzStartW = r.width; rzStartH = r.height;
            rzStartLeft = r.left; rzStartTop = r.top;
            bar.classList.add('qpb-resizing');
            try { handle.setPointerCapture(e.pointerId); } catch (err) {}
        }
        function onRzMove(e) {
            if (!resizing) return;
            const dx = rzStartX - e.clientX; // سحب لليسار = تكبير عرض
            const dy = e.clientY - rzStartY;  // سحب لتحت = تكبير ارتفاع
            applyRect({ top: rzStartTop, left: rzStartLeft - dx, width: rzStartW + dx, height: rzStartH + dy });
        }
        function onRzUp() {
            if (!resizing) return;
            resizing = false;
            bar.classList.remove('qpb-resizing');
            saveRect();
        }
        handle.addEventListener('pointerdown', onRzDown);
        handle.addEventListener('pointermove', onRzMove);
        handle.addEventListener('pointerup', onRzUp);
        handle.addEventListener('pointercancel', onRzUp);
    }

updateAIThinkingButton();
