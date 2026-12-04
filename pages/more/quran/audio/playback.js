/* pages/more/quran/audio/playback.js — الصوت (أونلاين، وأوفلاين لو الملف محمّل) — آية بآية بيدوّر على نسخة محمّلة من الملف الصوتي في الكاش، ولو لقاها */
// ===== الصوت (أونلاين، وأوفلاين لو الملف محمّل) — آية بآية =====

    // بيدوّر على نسخة محمّلة من الملف الصوتي في الكاش، ولو لقاها بيرجّع رابط محلي (blob) يشتغل من غير نت
    async function quranResolveAudioSrc(url) {
        try {
            if (!('caches' in window)) return url;
            const cache = await caches.open(QURAN_AUDIO_CACHE_NAME);
            const cached = await cache.match(url);
            if (cached) {
                const blob = await cached.blob();
                return URL.createObjectURL(blob);
            }
        } catch (e) { /* هنرجع للرابط الأونلاين لو حصل أي مشكلة */ }
        return url;
    }

    // بيجهّز روابط blob محلية لكل آيات السورة الحالية في الخلفية (من غير ما يقطع أي تشغيل شغّال)
    // بحيث لما المستخدم يدوس على آية، التشغيل ياخد من الكاش على طول من غير محاولة اتصال بالنت الأول
    async function quranPreloadOfflineAudioForCurrentSurah(surahNumber) {
        if (!('caches' in window)) return;
        try {
            const cache = await caches.open(QURAN_AUDIO_CACHE_NAME);
            for (const ayah of (quranCurrentSurah ? quranCurrentSurah.ayahs : [])) {
                // لو المستخدم فتح سورة تانية أو اتغيّر القارئ وإحنا لسه بنجهّز، وقف على طول
                if (!quranCurrentSurah || quranCurrentSurah.number !== surahNumber) return;
                if (!ayah.audio || ayah.offlineAudio) continue;
                const cached = await cache.match(ayah.audio);
                if (cached) {
                    const blob = await cached.blob();
                    ayah.offlineAudio = URL.createObjectURL(blob);
                }
            }
        } catch (e) { /* لو فشل التجهيز، التشغيل هيرجع تلقائيًا لأسلوب أونلاين-ثم-كاش القديم */ }
    }

    // بيسيب روابط الـ blob القديمة (بتاعة السورة اللي كنا فيها) عشان مايحصلش تسريب ذاكرة
    function quranRevokeOfflineAudioUrls() {
        if (!quranCurrentSurah || !quranCurrentSurah.ayahs) return;
        quranCurrentSurah.ayahs.forEach(a => {
            if (a.offlineAudio) { try { URL.revokeObjectURL(a.offlineAudio); } catch (e) {} }
        });
    }

    async function quranPlayAyah(ayahNumberInSurah, startAt) {
        if (!quranCurrentSurah) return;
        const ayah = quranCurrentSurah.ayahs.find(a => a.numberInSurah === ayahNumberInSurah);
        if (!ayah || !ayah.audio) { showToast('⚠️ الصوت مش متاح لهذه الآية'); return; }
        stopAllSoundPreviews();
        // أي قراءة صوتية للتفسير/الترجمة شغالة تقف، وبنجهّز شرح الآية دي وانت سامع القارئ
        try {
            quranTtsStop();
            quranTtsUnlock();
            if (quranTtsAfter !== 'off' && quranActiveSheetContext !== 'listen') quranTtsPrefetchAyah(quranCurrentSurah.number, ayahNumberInSurah);
        } catch (e) { console.error(e); }
        if (!quranAudioEl) {
            quranAudioEl = new Audio();
            quranAudioElMode = 'ayah';
            quranAttachAudioListeners(quranAudioEl, 'ayah');
            // ملحوظة: التشغيل بيمشي بمخرج العنصر الطبيعي (audio.volume) بس — مفيش Web Audio API
            // ولا AudioContext خالص، عشان كده الصوت موثوق 100% ومفيش أي احتمال إنه "يتقفل" فجأة.
            quranAudioEl.volume = quranMuted ? 0 : quranBoostLevel;
        }
        const wasSameAyah = quranPlayingAyah === ayahNumberInSurah;
        quranPlayingAyah = ayahNumberInSurah;
        if (!wasSameAyah) quranRepeatDone = 0;

        // لو المستخدم عايز يبدأ من ثانية معيّنة جوه الآية دي (مثلاً بعد سحب شريط تقدّم السورة كلها)
        if (startAt != null) {
            const applyStartAt = () => {
                try { quranAudioEl.currentTime = startAt; } catch (e) {}
                quranAudioEl.removeEventListener('loadedmetadata', applyStartAt);
            };
            quranAudioEl.addEventListener('loadedmetadata', applyStartAt);
        }

        // لو عندنا رابط محلي جاهز خلاص (السورة دي متحمّلة ومجهّزة مسبقًا)، بنشغّل منه على طول من غير أي محاولة اتصال بالنت
        // غير كده، بنشغّل بالرابط الأونلاين فورًا (لازم play() يتنادى جوه لمسة المستخدم على طول، من غير await قبلها،
        // عشان المتصفح خصوصًا على الموبايل ميرفضش التشغيل)، وبعدين نفحص الكاش ونبدّل لو لقينا نسخة محمّلة
        const hasOfflineReady = !!ayah.offlineAudio;
        quranAudioEl.src = hasOfflineReady ? ayah.offlineAudio : ayah.audio;
        const playAttempt = quranAudioEl.play();
        if (playAttempt && playAttempt.catch) playAttempt.catch(err => { if (err && err.name === 'AbortError') return; /* الدوسة التانية أو تغيير المصدر قطعت التشغيل بنفسنا: مش خطأ */ showToast('⚠️ تعذّر تشغيل الصوت'); });

        // ملحوظة: مش بنعلّم الآية دي كـ"آخر آية قرأتها" تلقائيًا هنا — التعليم بيحصل بس لما المستخدم يدوس
        // على قايمة (⋮) ويختار "آخر مكان قرأته" بنفسه (شوف quranMenuAction)
        quranUpdatePlayerBar();
        quranHighlightPlayingAyah();
        if (document.getElementById('quranPlayerSheet').classList.contains('open')) quranRefreshSheetHead();
        if (document.getElementById('quranListenSheet').classList.contains('open')) quranRefreshListenSheetHead();

        if (hasOfflineReady) return; // خلاص شغّالة من الكاش، مفيش داعي نفحص تاني

        // دلوقتي (بعد ما بدأ التشغيل) بنفحص لو فيه نسخة محمّلة أوفلاين، ولو لقيناها بنبدّل المصدر من غير ما نقطع التشغيل
        try {
            const offlineSrc = await quranResolveAudioSrc(ayah.audio);
            if (offlineSrc !== ayah.audio && quranPlayingAyah === ayahNumberInSurah) {
                ayah.offlineAudio = offlineSrc;
                const wasPlaying = !quranAudioEl.paused;
                const t = quranAudioEl.currentTime;
                quranAudioEl.src = offlineSrc;
                quranAudioEl.currentTime = t;
                if (wasPlaying) quranAudioEl.play().catch(() => {});
            }
        } catch (e) { /* ولو الفحص فشل، سيبها تكمل تشغيل بالرابط الأونلاين اللي شغّال أصلًا */ }
    }

    // لو المساعد شغّل آية أو مدى آيات (quran_play_ayah): بنوقف بعد آخر آية في المدى حتى لو التقدّم التلقائي مفعّل
    function quranRangeDone() {
        const r = quranRangeSpec;
        if (!r || !quranCurrentSurah || quranCurrentSurah.number !== r.surah) return false;
        if (quranPlayingAyah == null || quranPlayingAyah < r.from || quranPlayingAyah > r.to) return false;
        if (quranPlayingAyah >= r.to) { quranRangeSpec = null; return true; }
        return false;
    }

    function quranHandleAyahEnded() {
        if (!quranCurrentSurah || quranPlayingAyah == null) { quranStopAudio(); return; }
        if (quranActiveSheetContext === 'listen') {
            // في شيت "الاستماع والتنزيل" بنكمّل على طول للآية اللي بعدها عشان السورة كلها تتسمع في شريط واحد متواصل
            quranPlayNextAyah();
            return;
        }
        // في شيت "قراءة المصحف" بنحترم إعدادات التكرار والانتقال التلقائي اللي المستخدم اختارها
        quranRepeatDone++;
        if (quranRepeatDone < quranRepeatCount) {
            quranAudioEl.currentTime = 0;
            quranAudioEl.play().catch(() => {});
            return;
        }
        quranRepeatDone = 0;
        // بعد تلاوة الآية (وتكرارها لو متظبط) بنقرأ التفسير/الترجمة بصوت Gemini لو مفعّل من الإعدادات
        if (quranTtsAfter !== 'off' && quranPlayingAyah != null) {
            quranTtsAfterAyah(quranPlayingAyah, () => {
                if (!quranAutoAdvance || quranRangeDone()) { quranStopAudio(); return; }
                quranPlayNextAyah();
            });
            return;
        }
        if (!quranAutoAdvance || quranRangeDone()) { quranStopAudio(); return; }
        quranPlayNextAyah();
    }

    // كارت قصير: بنوسّطه. كارت طويل (تفسير/ترجمة كبيرة): بنوصّل لأوله عشان الآية تفضل ظاهرة بدل ما نقع في نص التفسير
    function quranScrollToAyahCard(el) {
        const tall = el.offsetHeight > window.innerHeight * 0.7;
        el.scrollIntoView({ behavior: 'smooth', block: tall ? 'start' : 'center' });
    }
    function quranPlayNextAyah() {
        if (!quranCurrentSurah || quranPlayingAyah == null) { quranStopAudio(); return; }
        const next = quranPlayingAyah + 1;
        const ayah = quranCurrentSurah.ayahs.find(a => a.numberInSurah === next);
        if (ayah) {
            quranPlayAyah(next);
            const el = quranVGetCard(next);
            if (el) quranScrollToAyahCard(el);
        } else {
            quranStopAudio();
            showToast('✅ خلصت تلاوة السورة');
        }
    }

    // زرار ⏭ في شيت التشغيل — بيتخطى للآية اللي بعدها فورًا (من غير ما يستنى التكرار)
    function quranPlayNextAyahManual() {
        quranRepeatDone = 0;
        quranPlayNextAyah();
    }

    // زرار ⏮ في شيت التشغيل
    function quranPlayPrevAyah() {
        if (!quranCurrentSurah || quranPlayingAyah == null) return;
        const prev = quranPlayingAyah - 1;
        const ayah = quranCurrentSurah.ayahs.find(a => a.numberInSurah === prev);
        if (ayah) {
            quranRepeatDone = 0;
            quranPlayAyah(prev);
            const el = quranVGetCard(prev);
            if (el) quranScrollToAyahCard(el);
        }
    }

    function quranTogglePlayPause() {
        if (quranTtsIsActive() && QTTS.chain) { quranTtsToggle(); return; }
        if (!quranAudioEl) return;
        if (quranAudioEl.paused) {
            quranAudioEl.play().catch(() => {});
            setPlayPauseIcons('⏸️');
        } else {
            quranAudioEl.pause();
            setPlayPauseIcons('▶️');
        }
    }

    function setPlayPauseIcons(icon) {
        const b1 = document.getElementById('quranPlayerToggleBtn');
        const b2 = document.getElementById('qpsMainToggleBtn');
        const b3 = document.getElementById('qlsMainToggleBtn');
        if (b1) b1.textContent = icon;
        if (b2) b2.textContent = icon;
        if (b3) b3.textContent = icon;
    }

    function quranStopAudio() {
        try { quranTtsStop(); } catch (e) {}
        if (quranAudioEl) {
            try { quranAudioEl.pause(); quranAudioEl.currentTime = 0; } catch (e) {}
        }
        quranPlayingAyah = null;
        quranRangeSpec = null;
        quranRepeatDone = 0;
        quranClearDurationProbes();
        const bar = document.getElementById('quranPlayerBar');
        if (bar) bar.classList.remove('open');
        closeQuranPlayerSheet();
        closeQuranListenSheet();
        quranHighlightPlayingAyah();
    }

    function quranHighlightPlayingAyah() {
        document.querySelectorAll('.quran-ayah-card').forEach(c => c.classList.remove('quran-ayah-playing'));
        if (quranPlayingAyah != null) {
            const el = quranVGetCard(quranPlayingAyah);
            if (el) el.classList.add('quran-ayah-playing');
        }
    }

    function quranUpdatePlayerBar() {
        const bar = document.getElementById('quranPlayerBar');
        if (!bar || !quranCurrentSurah) return;
        bar.classList.add('open');
        setPlayPauseIcons('⏸️');
        const reciter = QURAN_LISTEN_RECITERS.find(r => String(r.id) === String(quranReciter));
        const mainText = `${(quranCurrentSurah.meta && quranCurrentSurah.meta.name) || ''}`;
        const subText = reciter ? reciter.name : '';
        document.getElementById('quranPlayerMain').textContent = mainText;
        document.getElementById('quranPlayerSub').textContent = subText;
    }

    function quranFormatTime(sec) {
        if (!isFinite(sec) || sec < 0) sec = 0;
        const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
        return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
    }

    // ===== شيت القراءة (المصحف): شريط تقدّم للآية الحالية بس =====
    function quranUpdateSheetProgress() {
        if (!quranAudioEl) return;
        const slider = document.getElementById('qpsProgress');
        const cur = document.getElementById('qpsTimeCurrent');
        const tot = document.getElementById('qpsTimeTotal');
        if (!slider) return;
        const dur = quranAudioEl.duration || 0;
        slider.max = dur || 100;
        slider.value = quranAudioEl.currentTime || 0;
        if (cur) cur.textContent = quranFormatTime(quranAudioEl.currentTime);
        if (tot) tot.textContent = quranFormatTime(dur);
    }

    function quranSeekFromSlider(val) {
        if (!quranAudioEl) return;
        quranAudioEl.currentTime = Number(val);
    }

    // زرار ⏪ / ⏩ في شيت قراءة المصحف — يرجّع أو يقدّم 10 ثواني جوه الآية الحالية بس
    function quranSeekRelative(deltaSeconds) {
        if (!quranAudioEl) return;
        const dur = quranAudioEl.duration || 0;
        let t = (quranAudioEl.currentTime || 0) + deltaSeconds;
        if (t < 0) t = 0;
        if (dur && t > dur) t = dur;
        quranAudioEl.currentTime = t;
        quranUpdateSheetProgress();
    }

    // ===== شريط التحكم في الصوت (0% - 100%) عبر خاصية audio.volume الطبيعية =====
    // بعد تجربة تكبير الصوت فوق 100% عن طريق Web Audio API (GainNode)، اتضح إنه مش موثوق —
    // بيعتمد على إن الـ AudioContext ينجح يشتغل (resume) وده مش دايمًا بيحصل، ولو فشل بيسيب
    // الصوت مقفول خالص لأن عنصر الـ <audio> بيبقى متقطّع عن مخرج الصوت الطبيعي بمجرد ما يتوصّل
    // بالـ AudioContext مرة واحدة (بدون رجعة). عشان كده استبدلناها بحل بسيط وموثوق 100%: بنستخدم
    // خاصية audio.volume الطبيعية بتاعة عنصر الصوت مباشرة (0 إلى 1)، من غير أي AudioContext أو
    // GainNode خالص. الشريط بيفضل من 0% لـ 100% ومطابق تمامًا لصوت الجهاز الطبيعي — من غير تكبير
    // فوق أعلى صوت الجهاز (وده حد المتصفح نفسه، مش حاجة ممكن نتخطاها من غير الطريقة اللي كانت
    // بتسبب قطع الصوت).
    let quranBoostLevel = 1; // المستوى الفعلي المطبّق على audio.volume: من 0 إلى 1 (0% - 100%)
    let quranAudioElMode = 'ayah'; // 'ayah' أو 'preview' — بيحدد أي مجموعة مستمعين (listeners) نركّبها لو عملنا عنصر جديد

    function quranAttachAudioListeners(el, mode) {
        if (mode === 'preview') {
            el.addEventListener('ended', quranPlayNextAyah);
            el.addEventListener('error', () => { if (!el.getAttribute('src') || !el.error) return; showToast('⚠️ تعذّر تشغيل الصوت'); });
        } else {
            el.addEventListener('ended', quranHandleAyahEnded);
            el.addEventListener('error', () => { if (!el.getAttribute('src') || !el.error) return; /* إيقاف يدوي مش خطأ تحميل */ showToast('⚠️ تعذّر تشغيل الصوت'); });
            el.addEventListener('timeupdate', quranUpdateAllSheetsProgress);
            el.addEventListener('loadedmetadata', quranHandleAyahMetadataLoaded);
        }
    }

    // بتتنادى من شريط الصوت اللي بيتحرك من 0% لـ 100%. بتطبّق القيمة مباشرة على audio.volume —
    // من غير أي AudioContext أو GainNode، عشان تفضل موثوقة 100% ومفيش قطع صوت مفاجئ خالص.
    function quranSetVolumeBoost(val) {
        quranBoostLevel = clamp0to1(Number(val));
        try { localStorage.setItem('app_quran_volume_boost', String(quranBoostLevel)); } catch (e) {}
        if (quranMuted && quranBoostLevel > 0) { quranMuted = false; } // تحريك الشريط أثناء الكتم بيلغي الكتم تلقائي
        if (quranAudioEl) quranAudioEl.volume = quranMuted ? 0 : quranBoostLevel;
        quranUpdateVolumeUI();
    }

    function clamp0to1(v) { return Math.max(0, Math.min(1, isFinite(v) ? v : 1)); }

    function quranUpdateVolumeUI() {
        const slider = document.getElementById('quranBarVolumeSlider');
        const pct = document.getElementById('quranBarVolumePct');
        const icon = document.getElementById('quranBarVolumeIcon');
        const pctVal = Math.round(quranBoostLevel * 100);
        if (slider) slider.value = quranBoostLevel;
        if (pct) pct.textContent = (quranMuted ? '🔇 ' : '') + pctVal + '%';
        if (icon) icon.textContent = quranMuted ? '🔇' : (quranBoostLevel > 0.5 ? '🔊' : (quranBoostLevel < 0.02 ? '🔈' : '🔉'));
        const btn = document.getElementById('qpsMuteBtn');
        if (btn) btn.textContent = quranMuted ? '🔇' : '🔊';
    }

    // بتتحمّل مرة واحدة أول ما التطبيق يفتح — بتقرا آخر مستوى صوت اختاره المستخدم
    function quranInitVolumeBoost() {
        try {
            const saved = localStorage.getItem('app_quran_volume_boost');
            if (saved !== null) quranBoostLevel = clamp0to1(parseFloat(saved));
        } catch (e) {}
        quranUpdateVolumeUI();
    }

    let quranMuted = false;
    function quranToggleMute() {
        if (!quranAudioEl) return;
        quranMuted = !quranMuted;
        quranAudioEl.muted = quranMuted;
        quranUpdateVolumeUI();
    }

    function quranRefreshSheetHead() {
        if (!quranCurrentSurah) return;
        const reciter = QURAN_RECITERS.find(r => String(r.id) === String(quranReciter));
        document.getElementById('qpsHeadMain').textContent = `${(quranCurrentSurah.meta && quranCurrentSurah.meta.name) || ''} — آية ${quranPlayingAyah != null ? quranPlayingAyah : ''}`;
        document.getElementById('qpsHeadSub').textContent = reciter ? reciter.name : '';
        quranSetHeadAvatarPhoto('qpsHeadAvatar', reciter);
        setPlayPauseIcons(quranAudioEl && !quranAudioEl.paused ? '⏸️' : '▶️');
        quranUpdateSheetProgress();
    }

    // بيحط صورة القارئ الحالي جوه دايرة الأفاتار في شيت التشغيل (بدل إيموجي المايك) لو الصورة متاحة
    function quranSetHeadAvatarPhoto(avatarId, reciter) {
        const el = document.getElementById(avatarId);
        if (!el) return;
        if (reciter && reciter.photo) {
            el.innerHTML = `<img src="${reciter.photo}" alt="${escapeHtml(reciter.name || '')}">`;
        } else {
            el.innerHTML = '🎙️';
        }
    }

    // بيودّي المستخدم من شيت التشغيل لصفحة القارئ الحالي، وبيعمل سكرول للسورة اللي شغّالة دلوقتي جوه قايمته ويهايلايتها
    function quranGoToReciterPageForCurrentSurah() {
        if (!quranCurrentSurah || !quranReciter) return;
        const surahNum = quranCurrentSurah.number;
        closeQuranPlayerSheet();
        closeQuranListenSheet();
        // لو المستخدم كان واقف في تاب تاني خالص (مش قسم القرآن)، نرجّعه لتاب القرآن الأول عشان الصفحة تبان فعليًا
        const quranSection = document.getElementById('section-quran');
        if (quranSection && !quranSection.classList.contains('active')) switchTab('quran');
        quranHideAllTopViews(); // نقفل أي شاشة تانية شغّالة (الهوم، قايمة السور، القراءة...) عشان صفحة القارئ تحل محلها مش تتحط تحتها
        quranOpenReciterDownloadPage(quranReciter);
        setTimeout(() => quranHighlightReciterSurahRow(surahNum), 380);
    }

    // بيقفل كل شاشات قسم القرآن الرئيسية (الهوم، قايمة السور، صفحة القراءة، البحث، العلامات، استماع وتنزيل، صفحة القارئ)
    // عشان نضمن إن أي تنقل جديد بيحل محل الشاشة الشغّالة مش بيتحط تحتها فوق بعض
    function quranHideAllTopViews() {
        const readingView = document.getElementById('quranReadingView');
        if (readingView && readingView.style.display !== 'none') {
            quranTeardownReadingHeaderToggle();
        }
        ['quranHomeView', 'quranListView', 'quranReadingView', 'quranSearchPageView',
         'quranSearchSurahResultsView', 'quranBookmarksPageView', 'quranWeakPageView', 'quranListenDownloadPageView',
         'quranReciterDownloadPageView'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.style.display = 'none';
        });
    }

    // بيدوّر على بند السورة جوه قايمة سور القارئ ويعمله سكرول + هاي لايت مؤقت (بيحاول أكتر من مرة لو القايمة لسه بترسم)
    function quranHighlightReciterSurahRow(surahNum, attempt) {
        attempt = attempt || 0;
        const row = document.getElementById(`quranSurahRow-${surahNum}`);
        if (!row) {
            if (attempt < 6) setTimeout(() => quranHighlightReciterSurahRow(surahNum, attempt + 1), 250);
            return;
        }
        row.scrollIntoView({ behavior: 'smooth', block: 'center' });
        row.classList.remove('qsr-highlight');
        void row.offsetWidth; // إعادة تشغيل الأنيميشن لو كانت شغّالة قبل كده
        row.classList.add('qsr-highlight');
        setTimeout(() => row.classList.remove('qsr-highlight'), 1800);
    }

    function openQuranPlayerSheet() {
        if (!quranCurrentSurah || quranPlayingAyah == null) return;
        quranActiveSheetContext = 'reading';
        quranRefreshSheetHead();
        document.getElementById('qpsAutoAdvanceToggle').classList.toggle('on', quranAutoAdvance);
        document.getElementById('qpsRepeatSelect').value = String(quranRepeatCount);
        renderQuranSheetReciterList();
        document.getElementById('quranPlayerSheetBackdrop').classList.add('open');
        document.getElementById('quranPlayerSheet').classList.add('open');
    }

    function closeQuranPlayerSheet() {
        document.getElementById('quranPlayerSheetBackdrop').classList.remove('open');
        document.getElementById('quranPlayerSheet').classList.remove('open');
    }

    // اعدادات العرض: التحكم في حجم خط الآيات وحفظه محليًا
    const QDS_DEFAULT_FONT_SIZE = 30; // الحجم الافتراضي لخط الآيات (px) — نفس مكان النقطة المرجعية على الشريط

    // بتخلي أي دوسة في أي مكان على شريط حجم الخط تنقل المؤشر على طول لمكان الدوسة
    // (مش لازم تسحب من مكان المؤشر الحالي)، وبعدين السحب العادي فاضل شغال زي ما هو
    function qdsFontSliderJumpTo(e, slider) {
        const rect = slider.getBoundingClientRect();
        if (!rect.width) return;
        const clientX = (e.touches && e.touches[0]) ? e.touches[0].clientX : e.clientX;
        let ratio = (clientX - rect.left) / rect.width;
        ratio = Math.max(0, Math.min(1, ratio));
        if (getComputedStyle(slider).direction === 'rtl') ratio = 1 - ratio;
        const min = parseFloat(slider.min), max = parseFloat(slider.max), step = parseFloat(slider.step) || 1;
        let val = min + ratio * (max - min);
        val = Math.round(val / step) * step;
        val = Math.max(min, Math.min(max, val));
        quranSetAyahFontSize(val);
    }

    function quranSetAyahFontSize(px) {
        document.documentElement.style.setProperty('--quran-ayah-font-size', px + 'px');
        const label = document.getElementById('qdsFontSizeValue');
        if (label) label.textContent = px + 'px';
        const slider = document.getElementById('qdsFontSizeSlider');
        if (slider) slider.value = px;
        try { localStorage.setItem('quranAyahFontSize', px); } catch (e) {}
    }

    function quranInitAyahFontSize() {
        let saved = QDS_DEFAULT_FONT_SIZE;
        try { saved = parseInt(localStorage.getItem('quranAyahFontSize'), 10) || QDS_DEFAULT_FONT_SIZE; } catch (e) {}
        quranSetAyahFontSize(saved);
    }

    function openQuranDisplaySettingsSheet() {
        quranRenderTajweedColorRow();
        try { quranRenderTtsSettings(); } catch (e) { console.error(e); }
        document.getElementById('quranDisplaySettingsBackdrop').classList.add('open');
        document.getElementById('quranDisplaySettingsSheet').classList.add('open');
    }

    function closeQuranDisplaySettingsSheet() {
        document.getElementById('quranDisplaySettingsBackdrop').classList.remove('open');
        document.getElementById('quranDisplaySettingsSheet').classList.remove('open');
        document.getElementById('quranDisplaySettingsSheet').classList.remove('qds-expanded');
    }

    