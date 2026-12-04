/* pages/more/quran/reader/tools.js — الشريط العلوي في شاشة القراءة: مخفي افتراضيًا، يظهر بالزر المربّع، ويختفي تلقائيًا لو المستخدم شدّ (اسكرول) ال */
// ===== الشريط العلوي في شاشة القراءة: مخفي افتراضيًا، يظهر بالزر المربّع،
    // ويختفي تلقائيًا لو المستخدم شدّ (اسكرول) الآيات لفوق شويّة =====
    let quranHeaderScrollHandler = null;
    let quranHeaderHideAccum = 0;
    let quranHeaderLastScrollY = 0;
    const QURAN_HEADER_HIDE_THRESHOLD = 130; // px تقريبًا = كذا سطر/آية

    // ===== زرار السداسي بيتحول لكبسولة "الانتقال للسورة التالية" لما نوصل لآخر آية في السورة =====
    let quranAtSurahEnd = false; // هل إحنا واصلين لآخر السورة دلوقتي وليه الزرار متحول
    const QURAN_END_REACHED_MARGIN = 24; // px مسافة تسامح من نهاية الصفحة عشان نعتبرها "خلصت السورة"

    // لما نضغط على الزرار: لو إحنا في وضع "آخر السورة" ينقلنا للسورة التالية، وإلا يفتح/يقفل أدوات القراءة
    // (الشريط العلوي بيظهر لوحده لما تشد لتحت، فمبقاش محتاج زرار)
    function quranHeaderToggleBtnClick(e) {
        // في آخر السورة: الكلام بينقل للسورة التالية، والشكل السداسي نفسه لسه بيفتح الأدوات
        const onIcon = !!(e && e.target && e.target.closest && e.target.closest('svg'));
        if (quranAtSurahEnd && !onIcon) {
            quranGoToNextSurahFromEnd();
        } else if (document.getElementById('qfabMenu').classList.contains('open')) {
            quranFabClose();
        } else {
            quranFabOpen();
        }
    }

    // ===== إخفاء نص الآيات (زي ترتيل) =====
    // كل كلمة في الكارت بتتلف في span.qw من غير ما نغيّر رسمها، وبنخفي اللي لسه ما اتكشفتش. الكروت بتتبني وتتشال
    // مع التمرير، فالحالة محفوظة هنا (رقم الآية → الكلمات المكشوفة) وبتتطبق على أي كارت جديد
    var quranHideOn = false, quranTest = null;
    // shown: Infinity (الآية كلها) أو Set بأرقام الكلمات · marks: 'red' | 'fix' | 'hint'
    const qHide = { surah: 0, shown: new Map(), marks: new Map(), next: null, cur: null, mo: null };

    function quranHideWrapWords(box) {
        let cur = null;
        const walk = parent => {
            Array.from(parent.childNodes).forEach(node => {
                if (node.nodeType === 3) {
                    const bits = node.data.split(/(\s+)/);
                    if (bits.length === 1 && cur && node.data) { cur.appendChild(node); return; }
                    bits.forEach(bit => {
                        if (!bit) return;
                        if (/^\s+$/.test(bit)) { parent.insertBefore(document.createTextNode(bit), node); cur = null; return; }
                        if (!cur) { cur = document.createElement('span'); cur.className = 'qw'; parent.insertBefore(cur, node); }
                        cur.appendChild(document.createTextNode(bit));
                    });
                    node.remove();
                } else if (node.nodeType === 1) {
                    if (node.classList.contains('tw-lbl-ov') || node.classList.contains('quran-ayah-end-mark')) { cur = null; return; }
                    // غلاف فيه أكتر من كلمة: ندخل جواه
                    if (!node.classList.contains('tw-dual') && /\s/.test(node.textContent)) { cur = null; walk(node); cur = null; return; }
                    if (!cur) { cur = document.createElement('span'); cur.className = 'qw'; parent.insertBefore(cur, node); }
                    cur.appendChild(node);
                }
            });
        };
        walk(box);
        let wi = -1;
        box.querySelectorAll('.qw').forEach(w => {
            const letters = quranTokenHasLetter(w.textContent);
            if (letters) wi++;
            w.dataset.wi = Math.max(0, wi); // علامة الوقف اللي لوحدها بتتبع الكلمة اللي قبلها
        });
        box.dataset.qw = '1';
    }
    function quranHideUnwrap(box) {
        box.querySelectorAll('.qw').forEach(w => { while (w.firstChild) w.parentNode.insertBefore(w.firstChild, w); w.remove(); });
        box.normalize();
        delete box.dataset.qw;
    }
    function quranHidePaint(card) {
        const n = Number(String(card.id).replace('quranAyah-', ''));
        const shown = qHide.shown.get(n), marks = qHide.marks.get(n);
        card.classList.toggle('qh-full', shown === Infinity);
        card.classList.toggle('qt-cur', !!quranTest && qHide.cur === n);
        card.querySelectorAll('.quran-ayah-text').forEach(box => {
            if (!box.dataset.qw) {
                if (!quranHideOn && !marks) return;
                quranHideWrapWords(box);
            }
            box.querySelectorAll('.qw').forEach(w => {
                const i = Number(w.dataset.wi), mark = marks && marks.get(i);
                const show = shown === Infinity || (!!shown && shown.has(i));
                if (show && quranTest && !w.classList.contains('qw-show')) w.classList.add('qw-new');
                else if (!show) w.classList.remove('qw-new');
                w.classList.toggle('qw-show', show);
                w.classList.toggle('qw-red', mark === 'red');
                w.classList.toggle('qw-fix', mark === 'fix');
                w.classList.toggle('qw-hint', mark === 'hint');
                w.classList.toggle('qw-next', qHide.next === n + ':' + i);
            });
        });
    }
    function quranHideRefresh() {
        const wrap = document.getElementById('quranAyahsWrap');
        if (!wrap) return;
        // سورة تانية → ننسى اللي اتكشف
        const sn = quranCurrentSurah ? quranCurrentSurah.number : 0;
        if (qHide.surah !== sn) { qHide.surah = sn; qHide.shown.clear(); qHide.marks.clear(); qHide.next = null; }
        wrap.classList.toggle('qhide', quranHideOn);
        wrap.classList.toggle('qtsession', !!quranTest);
        wrap.classList.toggle('qpeek', !!(quranTest && quranTest.peek));
        wrap.classList.toggle('qexam', !!(quranTest && quranTest.mode === 'test'));
        wrap.querySelectorAll('.quran-ayah-card').forEach(quranHidePaint);
        if (!quranHideOn && !qHide.marks.size) {
            const boxes = wrap.querySelectorAll('.quran-ayah-text[data-qw]');
            boxes.forEach(quranHideUnwrap);
        }
        if (!qHide.mo) { // كروت جديدة (تمرير / إعادة رسم) تتخبى قبل ما تبان
            qHide.mo = new MutationObserver(muts => {
                if (!quranHideOn && !qHide.marks.size) return;
                if (quranCurrentSurah && qHide.surah !== quranCurrentSurah.number) { quranHideRefresh(); return; }
                const cards = new Set();
                muts.forEach(m => m.addedNodes.forEach(nd => {
                    if (nd.nodeType !== 1) return;
                    if (nd.matches('.quran-ayah-card')) cards.add(nd);
                    else if (nd.matches('.quran-ayah-text')) { const c = nd.closest('.quran-ayah-card'); if (c) cards.add(c); }
                    else nd.querySelectorAll('.quran-ayah-card').forEach(c => cards.add(c));
                }));
                cards.forEach(quranHidePaint);
            });
            qHide.mo.observe(wrap, { childList: true, subtree: true });
        }
    }
    function quranHideSet(on) {
        quranHideOn = !!on;
        if (quranHideOn) { qHide.shown.clear(); qHide.marks.clear(); }
        qHide.next = null;
        quranExitNextSurahMode();
        quranHideRefresh();
        quranFabSync();
        setTimeout(quranCheckSurahEndReached, 60);
    }
    function quranHideToggle() {
        quranFabClose();
        if (quranTest) { quranTestEye(); return; } // أثناء التسميع: إظهار مؤقت (تدريب بس)
        const marked = qHide.marks.size > 0;
        quranHideSet(!quranHideOn);
        showToast(quranHideOn ? '🙈 الآيات اتخفت — المس الآية عشان تكشفها' : (marked ? 'الآيات ظهرت' : '👁️ الآيات ظهرت'));
    }
    function quranHideRevealAyah(n) {
        if (qHide.shown.get(n) === Infinity) qHide.shown.delete(n);
        else qHide.shown.set(n, Infinity);
        const card = document.getElementById('quranAyah-' + n);
        if (card) quranHidePaint(card);
    }

    // ===== التسميع: الصوت والمتابعة في asr/tasmee.js و asr/tasmee-core.js =====
    // الدوال دي بدائل مؤقتة لحد ما الملفين يتحمّلوا (وبعدين بيستبدلوها)
    function quranTestToggle() { quranFabClose(); showToast('ملفات التسميع لسه ما اتحمّلتش — اقفل التطبيق وافتحه تاني'); }
    function quranTestStop() {}
    function quranTestJump() {}
    function quranTestPause() {}
    function quranTestHint() {}
    function quranTestMode() {}
    function quranTestPickMode() { quranTestToggle(); }
    function quranTestEye() {}
    function quranTestFabSync() {}
    function quranTestMenuOpened() {}

    // كلمات السورة كما هي على الكروت. forms = «هيكل» الكلمة (الحروف من غير تشكيل ولا ألف ولا همزة)
    function qtSkelForms(word) {
        const finish = t => t
            .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08D0-\u08FF\u0640]/g, '') // التشكيل وعلامات المصحف
            .replace(/[\u0621-\u0627\u0671]/g, '') // الألف والهمزة بكل أشكالها
            .replace(/\u06A9/g, '\u0643').replace(/\u06CC/g, '\u064A').replace(/[\u06BE\u06C1]/g, '\u0647') // حروف رسم الإندوباك
            .replace(/\u0649/g, '\u064A').replace(/\u0629/g, '\u0647')
            .replace(/[^\u0628-\u064A]/g, '')
            .replace(/(.)\1+/g, '$1');
        const w = String(word || '').replace(/\u0640[\u064B-\u0652]*\u0654[\u064B-\u0652]*/g, '');
        const a = finish(w.replace(/[\u0648\u0649\u064A](?=\u0670)/g, '')); // صلوٰة / هدىٰهم: الواو/الياء كرسي للألف
        const b = finish(w);
        return a === b ? [a] : [a, b];
    }
    const QT_LETTER_NAMES = { 'ا': 'الف', 'ل': 'لام', 'م': 'ميم', 'ر': 'را', 'ك': 'كاف', 'ه': 'ها', 'ي': 'يا', 'ع': 'عين', 'ص': 'صاد', 'ط': 'طا', 'س': 'سين', 'ح': 'حا', 'ق': 'قاف', 'ن': 'نون' };
    const QT_OPENERS = ['الم', 'المص', 'الر', 'المر', 'كهيعص', 'طه', 'طسم', 'طس', 'يس', 'ص', 'حم', 'عسق', 'ق', 'ن'];
    function qtBuildWords(surahNum, ayahs) {
        const out = [];
        ayahs.forEach(a => {
            let text = a.text;
            if (a.numberInSurah === 1 && surahNum !== 1 && surahNum !== 9) text = quranStripLeadingPlainWords(text, 4);
            text.split(/\s+/).filter(t => t && quranTokenHasLetter(t)).forEach((raw, wi) => {
                const forms = qtSkelForms(raw);
                const item = { ayah: a.numberInSurah, wi: wi, raw: raw, forms: forms, join: 3 };
                const bare = raw.replace(/[^ء-ي]/g, '');
                const opener = wi === 0 && QT_OPENERS.indexOf(bare) >= 0 && (a.numberInSurah === 1 || (surahNum === 42 && a.numberInSurah === 2));
                if (opener) { qtSkelForms(Array.from(bare).map(c => QT_LETTER_NAMES[c] || c).join('')).forEach(f => forms.push(f)); item.join = 8; item.opener = true; }
                out.push(item);
            });
        });
        return out;
    }
    // ===== أدوات القراءة =====
    const QURAN_AUTO_STEPS = ['0.5', '0.75', '1', '1.25', '1.5', '2']; // مضاعفات السرعة العادية (RP_SPEEDS.mid كلمة/ثانية)
    let quranAutoSpeed = '1';
    try { const v = localStorage.getItem('quranAutoScrollSpeed'); if (v === 'me' || QURAN_AUTO_STEPS.indexOf(v) >= 0) quranAutoSpeed = v; else if (rpCalAvg()) quranAutoSpeed = 'me'; } catch (e) {}
    let quranAuto = null; // حالة التمرير التلقائي وهو شغال

    function quranAutoSpeedName(k) {
        if (k === 'me') return 'سرعتي';
        return '×' + ({ '0.5': '½', '0.75': '¾', '1': '1', '1.25': '1¼', '1.5': '1½', '2': '2' })[k];
    }
    // «سرعتي» المحفوظة من قبل كده لو القياس اتمسح بترجع للعادية
    function quranAutoEffectiveSpeed() { return (quranAutoSpeed === 'me' && !rpCalAvg()) ? '1' : quranAutoSpeed; }
    // وقت قراءة الآية بالثواني: «سرعتي» بنفس حساب التقارير (حروف + مدود)، والعادية بالكلمات
    function quranAutoAyahSec(n) {
        const a = QV.byNum.get(n);
        if (!a) return 4;
        const k = quranAutoEffectiveSpeed();
        const sec = k === 'me' ? rpEff(a.text) / rpCalAvg() : rpWords(a.text) / (RP_SPEEDS.mid[1] * Number(k));
        return Math.max(1.2, sec);
    }
    // صف الآية اللي عند ارتفاع معيّن من الشاشة (نسبة من طولها)
    function quranRowAtLine(ratio) {
        const line = window.innerHeight * ratio;
        let best = null, bd = Infinity;
        QV.rowEl.forEach(row => {
            const r = row.getBoundingClientRect();
            const d = line < r.top ? r.top - line : (line > r.bottom ? line - r.bottom : 0);
            if (d < bd) { bd = d; best = row; }
        });
        return best;
    }
    function quranFabTimeLeft() {
        const row = quranRowAtLine(0.35);
        if (!row) return '';
        let sec = 0;
        const from = Number(row.dataset.n);
        QV.byNum.forEach((a, n) => { if (n >= from) sec += quranAutoAyahSec(n); });
        const min = Math.round(sec / 60);
        return min < 1 ? 'أقل من دقيقة' : 'حوالي ' + quranToArabicNum(min) + ' دقيقة';
    }

    function quranFabSync() {
        const q = id => document.getElementById(id);
        if (!q('qfabHideBtn')) return;
        q('qfabSpeedBtn').classList.toggle('on', !!quranAuto);
        const t = quranTest, hid = quranHideOn && !(t && t.peek), rec = !!t && !t.paused;
        q('qfabHideBtn').classList.toggle('on', hid);
        q('qfabHideTxt').textContent = hid ? 'إظهار' : 'إخفاء';
        q('qfabHideBtn').querySelector('.qfab-slash').style.display = hid ? 'none' : '';
        q('qfabMicBtn').classList.toggle('rec', rec);
        q('qfabMicTxt').textContent = rec ? 'إيقاف' : 'تسميع';
        quranTestFabSync();
    }
    function quranFabOpen() {
        const menu = document.getElementById('qfabMenu'), btn = document.getElementById('quranHeaderToggleBtn');
        if (quranAtSurahEnd) quranExitNextSurahMode();
        quranFabSync();
        quranTestMenuOpened();
        menu.classList.remove('speed');
        menu.classList.add('open');
        document.getElementById('qfabBackdrop').classList.add('open');
        btn.classList.add('qfab-open');
        btn.setAttribute('aria-expanded', 'true');
    }
    function quranFabClose() {
        const menu = document.getElementById('qfabMenu'), btn = document.getElementById('quranHeaderToggleBtn');
        const wasOpen = !!menu && menu.classList.contains('open');
        if (menu) menu.classList.remove('open', 'speed');
        const bd = document.getElementById('qfabBackdrop');
        if (bd) bd.classList.remove('open');
        if (btn) { btn.classList.remove('qfab-open'); btn.setAttribute('aria-expanded', 'false'); }
        if (wasOpen) setTimeout(quranCheckSurahEndReached, 60);
    }
    document.addEventListener('keydown', e => { if (e.key === 'Escape') quranFabClose(); });

    function quranFabSpeedOpen() {
        if (!document.getElementById('qfabMenu').classList.contains('open')) quranFabOpen();
        const menu = document.getElementById('qfabMenu'), cur = quranAutoEffectiveSpeed(), cal = rpCalAvg();
        menu.querySelectorAll('button[data-sp]').forEach(b => b.classList.toggle('on', b.dataset.sp === cur));
        const w = cal ? parseFloat(localStorage.getItem('rp_read_calw')) || 0 : 0;
        document.getElementById('qfabMeVal').textContent = cal ? (w ? '· ' + w.toFixed(2) + ' كلمة/ث' : '') : '· احسبها الأول';
        document.getElementById('qfabLeft').textContent = 'باقي على آخر السورة: ' + quranFabTimeLeft() + ' — المس الشاشة يقف، شيل صباعك يكمّل';
        menu.classList.add('speed');
    }

    function quranFabGoEnd() {
        quranFabClose();
        quranAutoStop();
        if (!quranCurrentSurah || !quranCurrentSurah.ayahs.length) return;
        const surah = quranCurrentSurah.number;
        const lastN = quranCurrentSurah.ayahs[quranCurrentSurah.ayahs.length - 1].numberInSurah;
        quranVMountAround(lastN, 3);
        // الكروت اللي بتتبني في السكة طولها الحقيقي بيختلف عن التقدير، فبنصحّح كذا مرة لحد ما نوصل للآخر فعلًا
        let tries = 0;
        const go = () => {
            if (!quranCurrentSurah || quranCurrentSurah.number !== surah) return;
            window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
            if (++tries < 5) setTimeout(go, 120); else quranCheckSurahEndReached();
        };
        go();
    }

    function quranAutoPick(k) {
        if (k === 'me' && !rpCalAvg()) { quranFabClose(); quranAutoStop(); rpCalOpen(); return; }
        quranAutoSpeed = k;
        try { localStorage.setItem('quranAutoScrollSpeed', k); } catch (e) {}
        quranFabClose();
        if (quranAuto) { quranAuto.paused = false; quranAutoSync(); } else quranAutoStart();
    }
    function quranAutoStep(dir) {
        const cur = quranAutoEffectiveSpeed();
        let i;
        if (cur === 'me') i = QURAN_AUTO_STEPS.indexOf('1') + dir; // من «سرعتي» بنتحرك على المضاعفات العادية
        else i = QURAN_AUTO_STEPS.indexOf(cur) + dir;
        quranAutoSpeed = QURAN_AUTO_STEPS[Math.max(0, Math.min(QURAN_AUTO_STEPS.length - 1, i))];
        try { localStorage.setItem('quranAutoScrollSpeed', quranAutoSpeed); } catch (e) {}
        quranAutoSync();
    }
    function quranAutoSync() {
        const pill = document.getElementById('qfabPill'), btn = document.getElementById('quranHeaderToggleBtn');
        if (pill) pill.classList.toggle('show', !!quranAuto);
        if (btn) btn.classList.toggle('qfab-running', !!quranAuto && !quranAuto.paused);
        if (!quranAuto) return;
        const wait = Math.ceil((quranAuto.startAt - performance.now()) / 1000);
        document.getElementById('qfabPillLabel').textContent = quranAuto.paused ? 'واقف' : (wait > 0 ? 'يبدأ بعد ' + quranToArabicNum(wait) : quranAutoSpeedName(quranAutoEffectiveSpeed()));
        const play = document.getElementById('qfabPlay');
        play.textContent = quranAuto.paused ? '▶' : '⏸';
        play.setAttribute('aria-label', quranAuto.paused ? 'تكملة التمرير' : 'إيقاف مؤقت');
    }
    function quranAutoTogglePause() {
        if (!quranAuto) return;
        quranAuto.paused = !quranAuto.paused;
        quranAuto.startAt = 0; quranAuto.holdUntil = 0;
        quranAutoSync();
    }
    function quranAutoStart() {
        if (!quranCurrentSurah) return;
        quranAutoStop();
        quranTestStop();
        if (quranPlayingAyah != null) quranStopAudio(); // الصوت بيحرّك الصفحة لوحده فمينفعش الاتنين مع بعض
        const now = performance.now();
        const st = quranAuto = { surah: quranCurrentSurah.number, paused: false, startAt: now + 3000, holdUntil: 0, touching: false, last: now, acc: 0, rate: 0, y: window.scrollY, raf: 0 };
        // لمس الشاشة أو عجلة الماوس بيوقف مؤقتًا عشان تتحرك براحتك
        const mine = e => e.target && e.target.closest && e.target.closest('#qfabPill, #qfabMenu, #qfabBackdrop, #quranHeaderToggleBtn');
        st.on = {
            touchstart: e => { if (!mine(e)) st.touching = true; },
            touchend: e => { if (!e.touches.length && st.touching) { st.touching = false; st.holdUntil = performance.now() + 900; } },
            wheel: () => { st.holdUntil = performance.now() + 900; },
            mousedown: e => { if (!mine(e)) st.holdUntil = performance.now() + 900; }
        };
        st.on.touchcancel = st.on.touchend;
        Object.keys(st.on).forEach(k => window.addEventListener(k, st.on[k], { passive: true }));
        quranHideReadingHeader();
        quranAutoSync();
        quranFabSync();
        const tick = t => {
            if (quranAuto !== st) return;
            const dt = Math.max(0, Math.min(0.1, (t - st.last) / 1000));
            st.last = t;
            const wrap = document.getElementById('quranAyahsWrap');
            // خرج من السورة / فتح غيرها / شغّل صوت → التمرير بيقف خالص
            if (!wrap || wrap.offsetParent === null || !quranCurrentSurah || quranCurrentSurah.number !== st.surah || quranPlayingAyah != null) { quranAutoStop(); return; }
            st.raf = requestAnimationFrame(tick);
            if (st.paused) return;
            if (st.startAt) {
                if (t < st.startAt) { quranAutoSync(); return; }
                st.startAt = 0; quranAutoSync();
            }
            const y = window.scrollY;
            if (st.touching || t < st.holdUntil) {
                if (y !== st.y) { st.y = y; st.holdUntil = Math.max(st.holdUntil, t + 600); } // لسه بيتحرك بالقصور الذاتي
                return;
            }
            // فيه نافذة أو قايمة مغطية الآيات → استنى لحد ما تتقفل
            const rect = wrap.getBoundingClientRect();
            const top = document.elementFromPoint(rect.left + rect.width / 2, window.innerHeight * 0.5);
            if (document.getElementById('qfabMenu').classList.contains('open')) return;
            if (top && !top.contains(wrap) && !document.getElementById('quranReadingView').contains(top)) return;
            const row = quranRowAtLine(0.35);
            if (!row) return;
            const target = row.offsetHeight / quranAutoAyahSec(Number(row.dataset.n)); // بيكسل/ثانية: الآية تعدي في وقت قراءتها
            st.rate = st.rate ? st.rate + (target - st.rate) * Math.min(1, dt * 2) : target;
            st.acc += st.rate * dt;
            const px = Math.floor(st.acc);
            if (px >= 1) { st.acc -= px; window.scrollBy({ top: px, behavior: 'instant' }); }
            st.y = window.scrollY;
            try { RPR.act = Date.now(); } catch (e) {} // عشان حساب الورد (لو العين شغالة) مايفتكرش إنك سبت الشاشة
            if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
                quranAutoStop();
                showToast('وصلت لآخر السورة 🌙');
                quranCheckSurahEndReached();
            }
        };
        st.raf = requestAnimationFrame(tick);
    }
    function quranAutoStop() {
        const st = quranAuto;
        if (st) {
            quranAuto = null;
            cancelAnimationFrame(st.raf);
            Object.keys(st.on || {}).forEach(k => window.removeEventListener(k, st.on[k]));
        }
        quranAutoSync();
    }

    // بيتحسب لما نوصل لآخر آية فعليًا (خلصنا سكرول السورة) ويحوّل شكل الزرار بأنيميشن
    function quranCheckSurahEndReached() {
        const btn = document.getElementById('quranHeaderToggleBtn');
        if (!btn || !btn.classList.contains('qhtb-show')) return;
        const scrollBottom = window.scrollY + window.innerHeight;
        const pageHeight = document.documentElement.scrollHeight;
        const menu = document.getElementById('qfabMenu');
        if (menu && menu.classList.contains('open')) return;
        // وقت الإخفاء/التسميع الزرار بيفضل أدوات (من غير كبسولة السورة التالية)
        const reachedEnd = !quranHideOn && !quranTest && scrollBottom >= pageHeight - QURAN_END_REACHED_MARGIN;
        if (reachedEnd && !quranAtSurahEnd) {
            quranEnterNextSurahMode();
        } else if (!reachedEnd && quranAtSurahEnd) {
            quranExitNextSurahMode();
        }
    }

    function quranEnterNextSurahMode() {
        quranAtSurahEnd = true;
        const btn = document.getElementById('quranHeaderToggleBtn');
        const label = document.getElementById('quranHeaderToggleBtnLabel');
        if (!btn || !label) return;
        const isLastSurah = quranCurrentSurah && quranCurrentSurah.number === 114;
        label.textContent = isLastSurah ? '🌙 بدء ختمة جديدة' : 'الانتقال إلى السورة التالية';
        btn.title = isLastSurah ? 'بدء ختمة جديدة' : 'الانتقال إلى السورة التالية';
        btn.classList.add('qhtb-next-mode');
    }

    function quranExitNextSurahMode() {
        quranAtSurahEnd = false;
        const btn = document.getElementById('quranHeaderToggleBtn');
        if (!btn) return;
        btn.classList.remove('qhtb-next-mode');
        btn.title = 'أدوات القراءة';
    }

    // تنفيذ الانتقال الفعلي للسورة التالية (أو بداية ختمة جديدة لو إحنا في سورة الناس)
    function quranGoToNextSurahFromEnd() {
        if (!quranCurrentSurah) return;
        const isLastSurah = quranCurrentSurah.number === 114;
        const nextNumber = isLastSurah ? 1 : quranCurrentSurah.number + 1;
        quranAtSurahEnd = false;
        showToast(isLastSurah ? '🌙 بداية ختمة جديدة، بالتوفيق' : '➡️ الانتقال إلى السورة التالية');
        openSurah(nextNumber);
    }

    function quranShowReadingHeader() {
        const header = document.getElementById('quranReadingHeader');
        if (!header) return;
        header.classList.add('qrh-visible');
        quranHeaderHideAccum = 0;
        quranHeaderLastScrollY = window.scrollY;
    }

    function quranHideReadingHeader() {
        const header = document.getElementById('quranReadingHeader');
        if (!header) return;
        header.classList.remove('qrh-visible');
        quranHeaderHideAccum = 0;
    }

    function quranInitReadingHeaderToggle() {
        quranTeardownReadingHeaderToggle();
        const btn = document.getElementById('quranHeaderToggleBtn');
        if (btn) btn.classList.add('qhtb-show');
        quranShowReadingHeader();
        quranHeaderLastScrollY = window.scrollY;
        quranHeaderHideAccum = 0;
        quranHeaderScrollHandler = function () {
            const header = document.getElementById('quranReadingHeader');
            if (!header) return;
            const y = window.scrollY;
            const delta = y - quranHeaderLastScrollY;
            quranHeaderLastScrollY = y;
            if (delta > 0 && header.classList.contains('qrh-visible') && !quranAtSurahEnd) {
                // بينزل/يشد الآيات لفوق (اسكرول لتحت) وهو شايف الشريط -> نجمّع المسافة
                quranHeaderHideAccum += delta;
                if (quranHeaderHideAccum >= QURAN_HEADER_HIDE_THRESHOLD) {
                    quranHideReadingHeader();
                }
            } else if (delta < 0) {
                // رجع لفوق (اسكرول لفوق) أو وصل لأول آية -> يظهر الشريط تاني
                quranHeaderHideAccum = 0;
                if (!header.classList.contains('qrh-visible')) {
                    quranShowReadingHeader();
                }
            }
            if (y <= 4 && !header.classList.contains('qrh-visible')) {
                // وصل لأول آية بالظبط -> يظهر الشريط
                quranShowReadingHeader();
            }
            quranCheckSurahEndReached();
        };
        window.addEventListener('scroll', quranHeaderScrollHandler, { passive: true });
        window.addEventListener('resize', quranHeaderScrollHandler, { passive: true });
        // نتأكد بعد ما الآيات تترندر لو أصلًا السورة قصيرة وبادئة ظاهرة كلها (زي الإخلاص/الكوثر)
        setTimeout(quranCheckSurahEndReached, 300);
    }

    function quranTeardownReadingHeaderToggle() {
        const btn = document.getElementById('quranHeaderToggleBtn');
        if (btn) btn.classList.remove('qhtb-show');
        quranAutoStop();
        quranTestStop();
        quranFabClose();
        quranExitNextSurahMode();
        quranHideReadingHeader();
        if (quranHeaderScrollHandler) {
            window.removeEventListener('scroll', quranHeaderScrollHandler);
            window.removeEventListener('resize', quranHeaderScrollHandler);
            quranHeaderScrollHandler = null;
        }
    }

    function quranSetLastRead(ayahNumberInSurah) {
        if (!quranCurrentSurah) return;
        quranLastRead = { surah: quranCurrentSurah.number, ayahNumberInSurah, readAt: Date.now() };
        saveQuranLastRead();
        document.querySelectorAll('.quran-ayah-card').forEach(c => c.classList.remove('quran-ayah-active'));
        document.querySelectorAll('.quran-last-read-badge').forEach(b => b.remove());
        const el = quranVGetCard(ayahNumberInSurah);
        if (el) {
            el.classList.add('quran-ayah-active');
            const badge = document.createElement('div');
            badge.className = 'quran-last-read-badge';
            badge.title = 'آخر آية قرأتها';
            badge.textContent = '👁️';
            el.appendChild(badge);
        }
    }

    // بتتنادى لما تدوسي على كارت الآية نفسه: أول دوسة بتشغّل صوت الآية، ولو دُست على نفس الآية اللي شغّالة
    // دلوقتي تاني بتوقف الصوت خالص (زي ما تكوني دوستي على ✕) — يعني دوسة تشغّل ودوسة تقفل
    function quranCardTap(ayahNumberInSurah) {
        // في التسميع: الضغط على آية بيبدأ منها. وفي الإخفاء: بيكشف الآية / يخبيها (الصوت من ⋮)
        if (quranTest) { quranTestJump(ayahNumberInSurah); return; }
        if (quranHideOn) { quranHideRevealAyah(ayahNumberInSurah); return; }
        if (quranPlayingAyah === ayahNumberInSurah && quranAudioEl && quranCurrentSurah) {
            quranStopAudio();
            const el = document.getElementById(`quranAyah-${ayahNumberInSurah}`);
            if (el) el.classList.remove('quran-ayah-active'); // نشيل توهّج الكرت خالص لما نقفل الصوت منه
            return;
        }
        quranActiveSheetContext = 'reading';
        quranRangeSpec = null;
        quranPlayAyah(ayahNumberInSurah);
    }

    // ===== قايمة إجراءات الآية (⋮) =====
    function openQuranAyahMenu(evt, ayahNumberInSurah) {
        if (evt) evt.stopPropagation();
        if (!quranCurrentSurah) return;
        const ayah = quranCurrentSurah.ayahs.find(a => a.numberInSurah === ayahNumberInSurah);
        if (!ayah) return;
        quranMenuTarget = ayah;
        const isBookmarked = quranBookmarks.some(b => b.surah === quranCurrentSurah.number && b.ayah === ayahNumberInSurah);
        document.getElementById('quranMenuBookmarkItem').innerHTML = isBookmarked
            ? '<span>إزالة الإشارة المرجعية</span><span class="qmi-ic" style="background:#d9a521;">🔖</span>'
            : '<span>إضافة إشارة مرجعية</span><span class="qmi-ic" style="background:#d9a521;">🔖</span>';

        document.getElementById('quranMenuBackdrop').classList.add('open');
        document.getElementById('quranAyahMenu').classList.add('open');
    }

    function closeQuranAyahMenu() {
        document.getElementById('quranAyahMenu').classList.remove('open');
        document.getElementById('quranMenuBackdrop').classList.remove('open');
    }

    function quranMenuAction(action) {
        const ayah = quranMenuTarget;
        closeQuranAyahMenu();
        if (!ayah || !quranCurrentSurah) return;
        const surahNum = quranCurrentSurah.number;
        if (action === 'play') {
            quranActiveSheetContext = 'reading';
            quranRangeSpec = null;
            quranPlayAyah(ayah.numberInSurah);
        } else if (action === 'lastread') {
            quranSetLastRead(ayah.numberInSurah);
            showToast('👁️ اتحفظ آخر مكان للقراءة');
        } else if (action === 'bookmark') {
            const idx = quranBookmarks.findIndex(b => b.surah === surahNum && b.ayah === ayah.numberInSurah);
            if (idx >= 0) {
                quranBookmarks.splice(idx, 1);
                showToast('اتشالت العلامة المرجعية 🗑️');
            } else {
                quranBookmarks.push({ surah: surahNum, ayah: ayah.numberInSurah, surahName: (quranCurrentSurah.meta && quranCurrentSurah.meta.name) || '', addedAt: Date.now() });
                showToast('🔖 اتضافت العلامة المرجعية');
            }
            saveQuranBookmarks();
            renderQuranReading();
            renderQuranBookmarksHomeCard();
        } else if (action === 'note') {
            openQuranNoteModal(ayah.numberInSurah);
        } else if (action === 'tafsir') {
            openQuranAyahTafsirModal(ayah.numberInSurah);
        } else if (action === 'ttsTafsir') {
            quranTtsReadTafsir(surahNum, ayah.numberInSurah);
        } else if (action === 'ttsTrans') {
            quranTtsReadTranslation(surahNum, ayah.numberInSurah);
        } else if (action === 'copy') {
            const text = quranAyahTextNoBasmala(surahNum, ayah.numberInSurah, ayah.text);
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(text).then(() => showToast('📋 اتنسخت الآية')).catch(() => showToast('تعذّر النسخ'));
            } else {
                showToast('النسخ مش متاح دلوقتي');
            }
        } else if (action === 'share') {
            const meta = quranCurrentSurah.meta;
            const text = `${quranAyahTextNoBasmala(quranCurrentSurah.number, ayah.numberInSurah, ayah.text)}\n— ${meta ? meta.name : ''} (${ayah.numberInSurah})`;
            if (navigator.share) {
                navigator.share({ text }).catch(() => {});
            } else if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(text).then(() => showToast('📋 اتنسخت الآية للمشاركة')).catch(() => {});
            } else {
                showToast('المشاركة مش متاحة دلوقتي');
            }
        }
    }

    // ===== الملاحظات =====
    function openQuranNoteModal(ayahNumberInSurah) {
        if (!quranCurrentSurah) return;
        quranNoteTarget = { surah: quranCurrentSurah.number, ayah: ayahNumberInSurah };
        const key = `${quranCurrentSurah.number}:${ayahNumberInSurah}`;
        const existing = quranNotes[key] || '';
        document.getElementById('quranNoteModalSub').textContent = `${(quranCurrentSurah.meta && quranCurrentSurah.meta.name) || ''} — آية ${ayahNumberInSurah}`;
        document.getElementById('quranNoteTextarea').value = existing;
        document.getElementById('quranNoteDeleteBtn').style.display = existing ? 'flex' : 'none';
        document.getElementById('quranNoteModal').style.display = 'flex';
    }

    function quranSaveNote() {
        if (!quranNoteTarget) return;
        const key = `${quranNoteTarget.surah}:${quranNoteTarget.ayah}`;
        const val = document.getElementById('quranNoteTextarea').value.trim();
        if (val) { quranNotes[key] = val; } else { delete quranNotes[key]; }
        saveQuranNotes();
        closeModalById('quranNoteModal');
        if (quranCurrentSurah) renderQuranReading();
        showToast('✅ اتحفظت الملاحظة');
    }

    function quranDeleteNote() {
        if (!quranNoteTarget) return;
        const key = `${quranNoteTarget.surah}:${quranNoteTarget.ayah}`;
        delete quranNotes[key];
        saveQuranNotes();
        closeModalById('quranNoteModal');
        if (quranCurrentSurah) renderQuranReading();
        showToast('🗑️ اتحذفت الملاحظة');
    }

    