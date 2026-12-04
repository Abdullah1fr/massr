/* pages/reports/quran-reports/quran-reports.js — تطوير قسم التقارير: تبويبات + رؤى + تحليلات إضافية */
// =====================================================
    // تطوير قسم التقارير: تبويبات + رؤى + تحليلات إضافية
    // =====================================================
    const RP_WD = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    const RP_COLORS = ['#38bdf8', '#22c55e', '#eab308', '#f97316', '#a855f7', '#ec4899', '#14b8a6', '#ef4444'];
    function rpFmt(m) { m = Math.round(m || 0); return m >= 60 ? Math.floor(m / 60) + 'س ' + (m % 60) + 'د' : m + 'د'; }
    function rpSecOf(key, todayKey) { return key === todayKey ? (todayFocusSeconds || 0) : (dailyFocusHistory[key] || 0); }

    function rpSwitchTab(name) {
        const valid = ['overview', 'focus', 'tasks', 'quran', 'achv'];
        if (valid.indexOf(name) === -1) name = 'overview';
        window.__rpTab = name;
        try { localStorage.setItem('rp_tab', name); } catch (e) { }
        document.querySelectorAll('#rpTabs .rp-tab').forEach(b => b.classList.toggle('active', b.getAttribute('data-rp') === name));
        document.querySelectorAll('#section-analytics .rp-pane').forEach(p => p.classList.toggle('active', p.getAttribute('data-rp-pane') === name));
        if (name === 'focus') { try { renderYearHeatmap(); } catch (e) { } }
        if (name === 'quran') { try { rpRenderQuran(); } catch (e) { } try { rpCalIntro(); } catch (e) { } }
    }
    function rpCalIntro() {
        if (rpCalAvg() || window.__rpCalAsked || document.getElementById('rpCalIntro')) return;
        try { if (+localStorage.getItem('rp_cal_snooze') > Date.now()) return; } catch (e) { }      // «لاحقًا» = متسألنيش 24 ساعة
        if (window.__onbPending && window.__onbPending()) return;      // مش فوق شاشة التسجيل
        try { if ((rpT && rpT.ov) || !rpTourDone()) return; } catch (e) { }      // الجولة الأول، وبعدها النافذة دي
        window.__rpCalAsked = true;
        const ov = document.createElement('div'); ov.id = 'rpCalIntro';
        ov.style.cssText = 'position:fixed;inset:0;z-index:2147481900;background:rgba(8,10,16,.8);display:flex;align-items:center;justify-content:center;padding:14px;';
        ov.innerHTML = '<div style="background:var(--card-bg);color:var(--text-primary);border:1px solid var(--card-border);border-radius:18px;padding:18px;width:100%;max-width:420px;text-align:center;box-shadow:0 18px 50px rgba(0,0,0,.5);"><div style="font-size:2rem">⏱️</div><div style="font-weight:900;font-size:1.05rem;margin:6px 0;">احسب سرعة قراءتك</div><div style="font-size:.8rem;line-height:1.9;color:var(--text-secondary);margin-bottom:14px;">اقرأ 4 آيات بصوتك الداخلي (حوالي دقيقة)، وبعدها تقدمك في القرآن بيتحسب أوتوماتيك على سرعتك.</div><div style="display:flex;gap:8px;"><button class="btn btn-secondary" style="flex:1" onclick="try{localStorage.setItem(\'rp_cal_snooze\',String(Date.now()+864e5))}catch(e){}document.getElementById(\'rpCalIntro\').remove()">لاحقًا</button><button class="btn" style="flex:1" onclick="document.getElementById(\'rpCalIntro\').remove();rpCalOpen()">▶ ابدأ القياس</button></div></div>';
        document.body.appendChild(ov);
    }

    // كل الأيام اللي فيها تركيز (مع اليوم الحالي)
    function rpActiveKeys() {
        const todayKey = getDateKey(new Date());
        const set = new Set();
        Object.keys(dailyFocusHistory).forEach(k => { if ((dailyFocusHistory[k] || 0) > 0) set.add(k); });
        if ((todayFocusSeconds || 0) > 0) set.add(todayKey);
        return Array.from(set).sort();
    }
    function rpLongestStreak(keys) {
        let best = 0, run = 0, prev = null;
        keys.forEach(k => {
            const d = new Date(k + 'T00:00:00');
            run = (prev && Math.round((d - prev) / 86400000) === 1) ? run + 1 : 1;
            if (run > best) best = run;
            prev = d;
        });
        return best;
    }

    const RP_TASK_GOAL = 3; let RP_AYAH_GOAL = (function () { try { const v = parseInt(localStorage.getItem('rp_ayah_goal')); return v >= 1 && v <= 500 ? v : 10; } catch (e) { return 10; } })();   // أهداف يومية افتراضية للمهام والقرآن (غيّرهم براحتك)
    // ===== سجل القراءة الدقيق (v2): وقت كل آية بحسب كلماتها + توزيع الوقت على الآيات الظاهرة بالترتيب =====
    let RPL = null, RPL_T = 0;
    const RP_QURAN_WORDS = 77430;   // عدد كلمات المصحف تقريبًا (للنسبة بالكلمات)
    const RP_SPEEDS = { slow: ['بطيئة', 1.6], mid: ['متوسطة', 2.5], fast: ['سريعة', 3.6] };   // كلمة / ثانية
    function rpSpeedKey() { try { const k = localStorage.getItem('rp_read_speed'); if (RP_SPEEDS[k]) return k; if (k === 'cal' && rpCalList().length) return 'cal'; } catch (e) { } return 'mid'; }
    function rpSetSpeed(k) {
        if (!RP_SPEEDS[k] && !(k === 'cal' && rpCalList().length)) return;
        try { localStorage.setItem('rp_read_speed', k); } catch (e) { }
        RPR.st.clear(); showToast('سرعة القراءة: ' + (k === 'cal' ? 'سرعتك المقاسة' : RP_SPEEDS[k][0]));
        try { rpRenderQuran(); } catch (e) { }
    }
    // ===== سرعة القراءة المقاسة (معايرة بآية حقيقية) =====
    function rpCalList() { try { const a = JSON.parse(localStorage.getItem('rp_read_cal2') || '[]'); return Array.isArray(a) ? a.filter(x => x > 2 && x < 40).slice(-3) : []; } catch (e) { return []; } }
    function rpCalAvg() { const l = rpCalList(); return l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0; }
    function rpSpeedVal() { return rpCalAvg(); }
    // وزن الآية للوقت: حروفها + المدود (المد بياخد وقت أكتر من حرف عادي)
    function rpEff(txt) { const t = String(txt || ''); return (t.match(/[\u0621-\u064A\u0671-\u06D3]/g) || []).length + 2 * (t.match(/\u0653/g) || []).length; }
    function rpCalPick() {
        const B = { s: [], m: [], d: [], l: [] };
        for (let sr = 1; sr <= 114; sr++) { const sd = QURAN_OFFLINE_DATA[String(sr)]; if (!sd || !sd.verses) continue; sd.verses.forEach((t, i) => { const n = rpWords(t), md = (t.match(/\u0653/g) || []).length; const it = { s: sr, a: i + 1, n: n, e: rpEff(t), t: t };
            if (n >= 7 && n <= 11) B.s.push(it); if (n >= 14 && n <= 20) B.m.push(it); if (n >= 28 && n <= 45) B.l.push(it); if (n >= 12 && n <= 26 && md >= 4) B.d.push(it); }); }
        const pk = x => x.length ? x[Math.floor(Math.random() * x.length)] : null;
        return [pk(B.s), pk(B.d), pk(B.m), pk(B.l)].filter(Boolean);
    }
    let RPC = null;
    function rpCalClose() { if (RPC) { clearInterval(RPC.iv); document.removeEventListener('keydown', RPC.key, true); if (RPC.ov) RPC.ov.remove(); RPC = null; } }
    function rpCalOpen() {
        rpQMenuClose(); rpCalClose();
        let items = []; try { items = rpCalPick(); } catch (e) { }
        if (!items.length) { showToast('بيانات المصحف مش متاحة'); return; }
        const ov = document.createElement('div'); ov.id = 'rpCal';
        ov.style.cssText = 'position:fixed;inset:0;z-index:2147482000;background:rgba(8,10,16,.8);display:flex;align-items:center;justify-content:center;padding:14px;';
        RPC = { ov: ov, iv: 0, t0: 0, items: items, i: 0, res: [], key: e => { if (e.key === 'Escape') rpCalClose(); } };
        document.addEventListener('keydown', RPC.key, true);
        ov.innerHTML = `<div style="background:var(--card-bg);color:var(--text-primary);border:1px solid var(--card-border);border-radius:18px;padding:16px;width:100%;max-width:440px;max-height:calc(100vh - 28px);overflow:auto;box-shadow:0 18px 50px rgba(0,0,0,.5);text-align:center;">
            <div id="rpCalTitle" style="font-weight:900;font-size:1rem;margin-bottom:4px;"></div>
            <div id="rpCalHint" style="font-size:.76rem;color:var(--text-secondary);line-height:1.8;margin-bottom:12px;"></div>
            <div id="rpCalText" class="quran-ayah-text" style="font-size:1.45rem;line-height:2.3;padding:12px;border-radius:12px;background:var(--input-bg);filter:blur(9px);transition:filter .2s;user-select:none;"></div>
            <div id="rpCalTime" style="font-size:1.6rem;font-weight:900;margin:10px 0 2px;color:var(--accent);min-height:2.2rem;"></div>
            <div id="rpCalRes" style="font-size:.8rem;line-height:1.8;margin-bottom:6px;"></div>
            <div id="rpCalBtns" style="display:flex;gap:8px;margin-top:8px;"></div></div>`;
        document.body.appendChild(ov);
        rpCalShow(0);
    }
    function rpCalBtns(arr) { const b = document.getElementById('rpCalBtns'); if (!b) return; b.innerHTML = arr.map(x => `<button class="btn ${x[2] || ''}" style="flex:1;padding:11px;font-size:.84rem;" onclick="${x[1]}">${x[0]}</button>`).join(''); }
    function rpCalShow(i) {
        if (!RPC) return; RPC.i = i; RPC.t0 = 0; clearInterval(RPC.iv); const it = RPC.items[i], N = RPC.items.length;
        document.getElementById('rpCalTitle').textContent = '⏱️ حساب متوسط سرعة قراءتك · آية ' + (i + 1) + ' من ' + N;
        document.getElementById('rpCalHint').innerHTML = 'دوس <b>ابدأ</b> واقرأ الآية بصوتك الداخلي بسرعتك العادية، وبعدين دوس <b>خلصت</b>.';
        const t = document.getElementById('rpCalText'); t.textContent = it.t; t.style.filter = 'blur(9px)';
        document.getElementById('rpCalTime').textContent = ''; document.getElementById('rpCalRes').innerHTML = '';
        rpCalBtns([['إلغاء', 'rpCalClose()', 'btn-secondary'], ['▶ ابدأ', 'rpCalStart()']]);
    }
    function rpCalStart() {
        if (!RPC) return; const t = document.getElementById('rpCalText'); if (t) t.style.filter = 'none';
        document.getElementById('rpCalRes').innerHTML = '';
        RPC.t0 = performance.now(); const tm = document.getElementById('rpCalTime');
        clearInterval(RPC.iv); RPC.iv = setInterval(() => { if (tm) tm.textContent = ((performance.now() - RPC.t0) / 1000).toFixed(1) + ' ث'; }, 100);
        rpCalBtns([['إلغاء', 'rpCalClose()', 'btn-secondary'], ['✅ خلصت', 'rpCalStop()']]);
    }
    function rpCalStop() {
        if (!RPC || !RPC.t0) return;
        clearInterval(RPC.iv); const it = RPC.items[RPC.i], words = it.n, sec = (performance.now() - RPC.t0) / 1000, spd = words / sec, res = document.getElementById('rpCalRes'), tm = document.getElementById('rpCalTime');
        if (tm) tm.textContent = sec.toFixed(1) + ' ث'; RPC.t0 = 0;
        const again = [['إلغاء', 'rpCalClose()', 'btn-secondary'], ['🔁 أعد الآية', 'rpCalShow(' + RPC.i + ')']];
        if (spd > 6.5) { res.innerHTML = '⚠️ ده سريع جدًا، غالبًا ما قريتش الآية كاملة. جرّب تاني بهدوء.'; rpCalBtns(again); return; }
        if (spd < 0.5) { res.innerHTML = '⚠️ الوقت طويل أوي، شكلك اتشتتت. جرّب تاني.'; rpCalBtns(again); return; }
        RPC.res[RPC.i] = { w: words, e: it.e, s: sec };
        res.innerHTML = `${words} كلمة في ${sec.toFixed(1)} ثانية = <b>${spd.toFixed(2)}</b> كلمة/ثانية`;
        if (RPC.i + 1 < RPC.items.length) { rpCalBtns([['إلغاء', 'rpCalClose()', 'btn-secondary'], ['الآية التالية ◀', 'rpCalShow(' + (RPC.i + 1) + ')']]); return; }
        const W = RPC.res.reduce((a, r) => a + r.w, 0), S = RPC.res.reduce((a, r) => a + r.s, 0), E = RPC.res.reduce((a, r) => a + r.e, 0); RPC.spd = E / S; RPC.spdW = W / S;
        res.innerHTML += `<hr style="border:0;border-top:1px solid var(--card-border);margin:10px 0;">قريت <b>${W}</b> كلمة في <b>${S.toFixed(1)}</b> ثانية<br>متوسط سرعتك: <b style="color:var(--accent);font-size:1.05rem">${RPC.spdW.toFixed(2)}</b> كلمة/ثانية`;
        rpCalBtns([['🔁 أعد القياس', 'rpCalOpen()', 'btn-secondary'], ['💾 احفظ واعتمد', 'rpCalSave()']]);
    }
    function rpCalSave() {
        if (!RPC || !RPC.spd) return; const v = RPC.spd;
        try { localStorage.setItem('rp_read_cal2', JSON.stringify([v])); localStorage.setItem('rp_read_calw', String(RPC.spdW)); localStorage.setItem('rp_read_speed', 'cal'); } catch (e) { }
        rpCalClose(); RPR.st.clear(); showToast('اتعتمد متوسط سرعتك');
        try { rpRenderQuran(); } catch (e) { }
    }
    // ===== حساب التقدم القديم من علامة العين =====
    function rpBaseDone() { try { return localStorage.getItem('rp_q_baseline') === '1'; } catch (e) { return true; } }
    function rpBaseSet() { try { localStorage.setItem('rp_q_baseline', '1'); } catch (e) { } }
    function rpBaseCount(fs, fa) {
        let n = 0; const lr = quranLastRead; if (!lr) return 0;
        for (let s = fs; s <= lr.surah; s++) { const sd = QURAN_OFFLINE_DATA[String(s)]; if (!sd) continue; const a0 = (s === fs ? fa : 1), a1 = (s === lr.surah ? lr.ayahNumberInSurah : (sd.verses || []).length); n += Math.max(0, a1 - a0 + 1); }
        return n;
    }
    function rpBaseApply(fs, fa) {
        const lr = quranLastRead; if (!lr) return;
        fs = Number(fs) || 1; fa = Number(fa) || 1;
        if (fs > lr.surah || (fs === lr.surah && fa > lr.ayahNumberInSurah)) { showToast('نقطة البداية لازم تكون قبل علامة العين'); return; }
        const L = rpQLoad(); let added = 0, w = 0;
        for (let s = fs; s <= lr.surah; s++) {
            const sd = QURAN_OFFLINE_DATA[String(s)]; if (!sd) continue; const v = sd.verses || [], a0 = (s === fs ? fa : 1), a1 = (s === lr.surah ? lr.ayahNumberInSurah : v.length);
            const arr = L.seen[s] || (L.seen[s] = []), have = new Set(arr);
            for (let a = a0; a <= a1 && a <= v.length; a++) { if (have.has(a)) continue; arr.push(a); added++; w += rpWords(v[a - 1]); }
        }
        L.w = (L.w || 0) + w; rpQFlush(); rpBaseSet();
        [rpRenderQuran, rpRenderBadgesV2, rpRenderGoal].forEach(f => { try { f(); } catch (e) { } });
        showToast(added ? 'اتحسب ' + added + ' آية من تقدمك القديم' : 'كل الآيات دي متسجلة قبل كده');
    }
    function rpBaseEditToggle2() { try { localStorage.removeItem('rp_q_baseline'); } catch (e) { } const q = rpQuranStats(); if (q.total > 0) { rpBaseApplyAsk(); return; } rpRenderQuran(); }
    function rpBaseApplyAsk() { if (confirm('هنحسب كل الآيات من أول المصحف لحد علامة العين (اللي مسجلة قبل كده مش هتتكرر). نكمل؟')) rpBaseApply(1, 1); else rpBaseSet(); }
    function rpBaseSkip() { rpBaseSet(); try { rpRenderQuran(); } catch (e) { } }
    function rpBaseEditToggle() { const f = document.getElementById('rpBaseForm'); if (f) f.style.display = f.style.display === 'none' ? 'flex' : 'none'; }
    function rpBaseFromForm() { rpBaseApply(document.getElementById('rpBaseS').value, document.getElementById('rpBaseA').value); }
    function rpBaseBanner(q) {
        if (rpBaseDone() || q.total > 0 || !quranLastRead) return '';
        const lr = quranLastRead, n = rpBaseCount(1, 1), nm = escapeHtml(rpSurahName(lr.surah));
        let opts = ''; for (let s = 1; s <= 114; s++) { const sd = QURAN_OFFLINE_DATA[String(s)]; if (sd) opts += `<option value="${s}">${s} · ${escapeHtml(sd.name)}</option>`; }
        return `<div style="background:var(--accent-glow);border:1px solid var(--accent);border-radius:12px;padding:12px;margin:0 0 12px;font-size:.78rem;line-height:1.9;">
            👁️ علامة العين عندك على <b>${nm} · آية ${lr.ayahNumberInSurah}</b>.<br>تحب نحسب كل اللي قبلها (حوالي <b>${n}</b> آية من أول المصحف) على إنك قريته، عشان تقدمك يبدأ من مكانك مش من الصفر؟
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;"><button class="btn" style="flex:1;font-size:.74rem;padding:8px;" onclick="rpBaseApply(1,1)">✅ احسب من البداية</button><button class="btn btn-secondary" style="flex:1;font-size:.74rem;padding:8px;" onclick="rpBaseEditToggle()">✏️ من سورة تانية</button><button class="btn btn-secondary" style="flex:1;font-size:.74rem;padding:8px;" onclick="rpBaseSkip()">لأ، من الصفر</button></div>
            <div id="rpBaseForm" style="display:none;gap:6px;margin-top:8px;align-items:center;"><select id="rpBaseS" style="flex:2;padding:8px;border-radius:8px;border:1px solid var(--card-border);background:var(--input-bg);color:var(--text-primary);font-family:inherit;">${opts}</select><input id="rpBaseA" type="number" min="1" value="1" style="flex:1;width:60px;padding:8px;border-radius:8px;border:1px solid var(--card-border);background:var(--input-bg);color:var(--text-primary);" aria-label="رقم الآية"><button class="btn" style="font-size:.74rem;padding:8px 12px;" onclick="rpBaseFromForm()">احسب</button></div></div>`;
    }
    function rpQLoad() {
        if (RPL) return RPL;
        try { RPL = JSON.parse(localStorage.getItem('app_quran_read_log') || 'null'); } catch (e) { }
        if (!RPL || !RPL.seen) RPL = { seen: {}, days: {}, tk: '', ts: {} };
        if (!RPL.wd) RPL.wd = {}; if (!RPL.sd) RPL.sd = {}; if (!RPL.w) RPL.w = 0; RPL.v = 2;
        return RPL;
    }
    // دمج سجلين قراءة (من جهازين أو من نسخة احتياطية): الآيات اتحاد، والأعداد بالأكبر
    function rpMergeReadLog(a, b) {
        if (!a || !a.seen) return b; if (!b || !b.seen) return a;
        const o = Object.assign({}, a, b, { seen: {}, days: {}, wd: {}, sd: {}, gh: {}, ts: {}, v: 2 });
        [a, b].forEach(x => {
            Object.keys(x.seen || {}).forEach(k => { const st = new Set(o.seen[k] || []); (x.seen[k] || []).forEach(n => st.add(n)); o.seen[k] = Array.from(st).sort((p, q) => p - q); });
            ['days', 'wd', 'sd'].forEach(f => Object.keys(x[f] || {}).forEach(k => { o[f][k] = Math.max(o[f][k] || 0, Number(x[f][k]) || 0); }));
            Object.keys(x.gh || {}).forEach(k => { o.gh[k] = 1; });
        });
        o.w = Math.max(Number(a.w) || 0, Number(b.w) || 0); o.tk = String(a.tk || '') > String(b.tk || '') ? a.tk : b.tk;
        [a, b].forEach(x => { if (x.tk === o.tk) Object.assign(o.ts, x.ts || {}); });
        return o;
    }
    window.rpMergeReadLog = rpMergeReadLog;
    window.rpQDrop = function () { RPL = null; clearTimeout(RPL_T); RPL_T = 0; };
    window.rpQReload = function () { RPL = null; try { RPR.st.clear(); } catch (e) { } try { rpRenderQuran(); } catch (e) { } try { rpAfterQ(); } catch (e) { } try { if (typeof rpRenderBadgesV2 === 'function') rpRenderBadgesV2(); } catch (e) { } };
    function rpQFlush() { clearTimeout(RPL_T); RPL_T = 0; if (RPL) { try { localStorage.setItem('app_quran_read_log', JSON.stringify(RPL)); } catch (e) { } } }
    function rpQSchedule() { if (!RPL_T) RPL_T = setTimeout(rpQFlush, 3000); }
    window.addEventListener('pagehide', rpQFlush);
    document.addEventListener('visibilitychange', () => { if (document.hidden) rpQFlush(); });
    // آية اتقرت: unique في seen (التقدم الكلي)، ومرة واحدة في اليوم في days (آيات النهاردة)
    function rpQuranAdd(sr, a, words) {
        if (!sr || !a) return;
        const L = rpQLoad(), tk = getDateKey(new Date());
        if (L.tk !== tk) { L.tk = tk; L.ts = {}; }
        const arr = L.seen[sr] || (L.seen[sr] = []), k = sr + ':' + a, w = Math.max(0, Math.round(words || 0));
        if (arr.indexOf(a) === -1) { arr.push(a); L.w = (L.w || 0) + w; }
        if (!L.ts[k]) { L.ts[k] = 1; L.days[tk] = (L.days[tk] || 0) + 1; L.wd[tk] = (L.wd[tk] || 0) + w; rpAutoEye(sr, a); try { if ((L.days[tk] || 0) >= rpGoalNow()) (L.gh || (L.gh = {}))[tk] = 1; } catch (e) { } }
        rpQSchedule();
    }
    // آخر آية خلصها فعلًا: علامة العين تتحرك لها لوحدها (done = خلّصها، فـ"أكمل" يروح للّي بعدها)
    function rpAutoEye(sr, a) {
        try {
            const c = quranLastRead;
            if (c && c.surah === sr && a < c.ayahNumberInSurah && Date.now() - (c.readAt || 0) < 600000) return;
            quranLastRead = { surah: sr, ayahNumberInSurah: a, readAt: Date.now(), done: true }; saveQuranLastRead();
            document.querySelectorAll('.quran-last-read-badge').forEach(x => x.remove());
            if (quranCurrentSurah && quranCurrentSurah.number === sr) { const el = quranVGetCard(a); if (el) { const bd = document.createElement('div'); bd.className = 'quran-last-read-badge'; bd.title = 'آخر آية قرأتها'; bd.textContent = '👁️'; el.appendChild(bd); } }
        } catch (e) { }
    }
    function rpContTarget() {
        const lr = quranLastRead; if (!lr || !lr.surah) return null;
        let s = lr.surah, a = lr.ayahNumberInSurah || 1;
        if (lr.done) { let n = 0; try { n = (QURAN_OFFLINE_DATA[String(s)].verses || []).length; } catch (e) { } if (n && a >= n) { if (s < 114) { s++; a = 1; } } else a++; }
        return { s: s, a: a };
    }
    function rpResetQuranLog() {
        if (!confirm('هتمسح سجل القراءة كله (الآيات والكلمات والوقت) وتبدأ العدّ من الصفر.\nالعلامات والملاحظات وآخر قراءة مش هتتمسح. تكمل؟')) return;
        RPL = { seen: {}, days: {}, tk: '', ts: {}, wd: {}, sd: {}, w: 0, v: 2 }; RPR.st.clear(); rpQFlush();
        [rpRenderQuran, rpRenderBadgesV2, rpRenderGoal].forEach(f => { try { f(); } catch (e) { } });
        showToast('اتصفّر سجل القراءة');
    }

    const RPR = { on: false, io: null, vis: new Set(), st: new Map(), t: 0, last: Date.now(), act: Date.now(), wrap: null };
    ['scroll', 'touchstart', 'touchmove', 'pointerdown', 'pointermove', 'keydown', 'wheel', 'click'].forEach(ev =>
        window.addEventListener(ev, () => { RPR.act = Date.now(); }, { passive: true, capture: true }));
    // كلمات حقيقية بس (أي رمز وقف أو علامة مالوش حروف مش بيتعد)
    function rpWords(txt) { let n = 0; String(txt || '').split(/\s+/).forEach(w => { if (/[\u0621-\u064A\u0671-\u06D3A-Za-z\u00C0-\u024F]/.test(w)) n++; }); return n; }
    function rpTextEl(row) { return row.querySelector('.quran-ayah-text:not(.quran-ayah-text-small)') || row.querySelector('.quran-ayah-text') || row.firstElementChild; }
    // بيقسّم الآية لشرايح طولية ويفحص كل شريحة ظاهرة فعلًا (مش مغطيها قايمة / نافذة / شريط) باستخدام elementFromPoint
    function rpProbe(el, row) {
        const r = el.getBoundingClientRect(), vh = window.innerHeight;
        if (r.height < 4 || r.width < 4) return null;
        const top = Math.max(r.top, 0), bot = Math.min(r.bottom, vh);
        if (bot - top < 4) return null;
        const sc = el.scrollTop || 0, full = Math.max(el.scrollHeight || 0, r.height), ch = Math.max(el.clientHeight || 0, Math.min(r.height, full));
        const sh = Math.max(36, full / 24), n = Math.max(1, Math.ceil(full / sh)), x = r.left + r.width / 2;
        const hit = new Set(), step = Math.max(8, sh / 3);
        for (let y = top + 2; y < bot; y += step) {
            const e = document.elementFromPoint(x, y);
            if (e && row.contains(e)) { const i = Math.min(n - 1, Math.max(0, Math.floor((y - r.top + sc) / sh))); hit.add(i); }
        }
        // أقل عدد شرايح لازم يبان عشان نعتبر الآية "مقروءة دلوقتي": 80% منها، أو (للآية الأطول من الشاشة) حوالي نص الشاشة
        const req = Math.max(1, Math.min(Math.ceil(n * 0.8), Math.ceil(vh * 0.45 / sh), Math.ceil(ch / sh * 0.8)));
        return { n: n, hit: hit, readable: hit.size >= req };
    }
    function rpReadTick() {
        const now = Date.now(), dt = Math.min(0.6, (now - RPR.last) / 1000); RPR.last = now;
        if (!RPR.on) return;      // العين لازم تتشغّل بإيد المستخدم الأول — من غير كده مفيش أي حساب للورد
        const w = RPR.wrap;
        if (quranHideOn) return;      // النص مخفي = مفيش قراءة تتحسب
        if (document.hidden || !w || !w.isConnected || w.offsetParent === null || !quranCurrentSurah) return;
        if (now - RPR.act > 75000 || dt <= 0) return;      // سايب الشاشة من غير أي لمس أو تمرير
        const sr = quranCurrentSurah.number, L = rpQLoad(), tk = getDateKey(new Date()), spd = rpSpeedVal(); if (!spd) return;      // من غير قياس السرعة التتبع مش بيشتغل
        
        if (L.tk !== tk) { L.tk = tk; L.ts = {}; }
        const everSeen = L.seen[sr] || [], cand = [];
        Array.from(RPR.vis).filter(r => r.isConnected && r.dataset.m === '1')
            .sort((p, q) => Number(p.dataset.n) - Number(q.dataset.n)).forEach(row => {
                const n = Number(row.dataset.n), el = rpTextEl(row); if (!el) return;
                const p = rpProbe(el, row); if (!p || !p.readable) return;
                const key = sr + ':' + n;
                let st = RPR.st.get(key);
                if (!st || st.n !== p.n || now - st.last > 45000) { st = { n: p.n, cov: new Array(p.n).fill(0), acc: 0, last: now }; RPR.st.set(key, st); }
                st.last = now; p.hit.forEach(i => { st.cov[i] = 1; });
                if (L.ts[key]) return;                      // اتقرت النهاردة خلاص
                const words = rpWords(el.textContent); st.words = words; st.need = Math.min(60, Math.max(1.2, rpEff(el.textContent) / spd * 0.75));
                cand.push({ n: n, key: key, st: st, words: words, need: st.need, isNew: everSeen.indexOf(n) === -1 });
            });
        // آيات عدّى عليها وطلعت فوق من الشاشة بعد ما قعد عليها وقت معقول: تتحسب (لأنه كمّل لحد اللي بعدها)
        let minVis = Infinity; RPR.vis.forEach(r => { if (r.isConnected && r.dataset.m === '1') minVis = Math.min(minVis, Number(r.dataset.n)); });
        if (minVis !== Infinity) {
            const past = []; RPR.st.forEach((v, key) => { if (key.indexOf(sr + ':') !== 0 || !v.need || L.ts[key]) return; const n = Number(key.split(':')[1]); if (n < minVis && v.acc >= v.need * 0.3 && v.cov.reduce((x, y) => x + y, 0) >= Math.ceil(v.n * 0.5)) past.push([n, key, v]); });
            past.sort((x, y) => x[0] - y[0]).forEach(x => { rpQuranAdd(sr, x[0], x[2].words); RPR.st.delete(x[1]); });
        }
        if (!cand.length) { if (RPR.st.size > 300) RPR.st.forEach((v, k) => { if (now - v.last > 120000) RPR.st.delete(k); }); return; }
        // القارئ بيقرأ آية واحدة في المرة: الوقت كله يتحسب للآية الأولى (من فوق) اللي لسه ما خلصتش، وبنفضّل الآيات الجديدة على اللي اتقرت قبل كده
        const c = cand.find(x => x.isNew) || cand[0];
        c.st.acc += dt; L.sd[tk] = (L.sd[tk] || 0) + dt; rpQSchedule();
        const covered = c.st.cov.reduce((s, v) => s + v, 0);
        if (c.st.acc >= c.need && covered >= Math.ceil(c.st.n * 0.7)) { rpQuranAdd(sr, c.n, c.words); RPR.st.delete(c.key); }
    }
    function rpEyeSync() {
        const e = document.getElementById('quranEyeTrackBtn'); if (!e) return;
        e.style.opacity = RPR.on ? '1' : '.45';
        e.style.background = RPR.on ? 'var(--accent-glow)' : '';
        e.style.boxShadow = RPR.on ? '0 0 0 2px var(--accent)' : '';
        e.title = RPR.on ? 'العين شغالة: بيتحسب وردك (دوس تقفلها)' : 'شغّل العين عشان تبدأ حساب وردك';
    }
    function rpEyeToggle() {
        RPR.on = !RPR.on; RPR.last = Date.now(); RPR.act = Date.now(); try { RPR.st.clear(); } catch (e) { }
        rpEyeSync();
        try { showToast(RPR.on ? '👁 العين شغالة — بدأ حساب وردك' : '👁 العين اتقفلت — مش بيتحسب حاجة'); } catch (e) { }
    }
    function rpReadTrack(wrap) {
        try { if (RPR.io) RPR.io.disconnect(); } catch (e) { }
        RPR.vis.clear(); RPR.wrap = wrap || null;
        if (RPR.t) { clearInterval(RPR.t); RPR.t = 0; }
        if (!('IntersectionObserver' in window) || !wrap) return;
        RPR.io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) RPR.vis.add(e.target); else RPR.vis.delete(e.target); }), { threshold: [0] });
        wrap.querySelectorAll('.quran-ayah-row').forEach(r => RPR.io.observe(r));
        RPR.last = Date.now(); RPR.t = setInterval(rpReadTick, 300);
    }
    function rpQuranStats() {
        const L = rpQLoad();
        let total = 0, surahs = 0, full = null;
        let list = null; try { list = quranSurahList; } catch (e) { }
        if (list && list.length) full = 0;
        Object.keys(L.seen).forEach(k => {
            const n = (L.seen[k] || []).length; total += n; if (n) surahs++;
            if (full !== null) { const m = list.find(x => x.number === Number(k)); if (m && m.numberOfAyahs && n >= m.numberOfAyahs) full++; }
        });
        const tk = getDateKey(new Date()); let w7 = 0;
        for (let i = 0; i < 7; i++) { const d = new Date(); d.setDate(d.getDate() - i); w7 += L.days[getDateKey(d)] || 0; }
        let sec7 = 0; for (let i = 0; i < 7; i++) { const d = new Date(); d.setDate(d.getDate() - i); sec7 += (L.sd || {})[getDateKey(d)] || 0; }
        let bm = 0, nt = 0; try { bm = quranBookmarks.length; nt = Object.keys(quranNotes).length; } catch (e) { }
        let last = null; try { last = quranLastRead; } catch (e) { }
        return { words: L.w || 0, wToday: L.tk === tk ? ((L.wd || {})[tk] || 0) : 0, secToday: (L.sd || {})[tk] || 0, sec7: sec7, total: total, surahs: surahs, full: full, today: L.tk === tk ? (L.days[tk] || 0) : 0, w7: w7, days: L.days, bm: bm, nt: nt, marks: bm + nt, last: last };
    }
    // زراير التقارير كانت بتشتغل جوه قسم القرآن وهو مخفي، فلازم نروح للقسم الأول
    // ===== مركز القرآن: خطة الختمة، الهدف الذكي، الأجزاء، خريطة السور، تقارير وتحفيز =====
    const RP_JUZ = [[1,1],[2,142],[2,253],[3,93],[4,24],[4,148],[5,82],[6,111],[7,88],[8,41],[9,93],[11,6],[12,53],[15,1],[17,1],[18,75],[21,1],[23,1],[25,21],[27,56],[29,46],[33,31],[36,28],[39,32],[41,47],[46,1],[51,31],[58,1],[67,1],[78,1]];
    function rpJuzOf(s, a) { let j = 0; for (let i = 0; i < 30; i++) { const x = RP_JUZ[i]; if (s > x[0] || (s === x[0] && a >= x[1])) j = i; else break; } return j; }
    function rpJuzStats() {
        if (!rpJuzStats.t) { const t = new Array(30).fill(0); for (let s = 1; s <= 114; s++) { const sd = QURAN_OFFLINE_DATA[String(s)], n = sd && sd.verses ? sd.verses.length : 0; for (let a = 1; a <= n; a++) t[rpJuzOf(s, a)]++; } rpJuzStats.t = t; }
        const L = rpQLoad(), rd = new Array(30).fill(0); Object.keys(L.seen).forEach(k => (L.seen[k] || []).forEach(a => { rd[rpJuzOf(Number(k), a)]++; }));
        return { tot: rpJuzStats.t, rd: rd };
    }
    function rpManualGoal() { try { const v = parseInt(localStorage.getItem('rp_ayah_goal')); return v >= 1 && v <= 500 ? v : 10; } catch (e) { return 10; } }
    function rpPlan() { try { const p = JSON.parse(localStorage.getItem('rp_khatma') || 'null'); return p && p.days > 0 ? p : null; } catch (e) { return null; } }
    function rpPlanJuzMode(p) { return p.days === 30 && !p.base; }
    function rpPlanBound(p, d) {
        if (d >= p.days) return 6236;
        if (rpPlanJuzMode(p)) { const t = rpJuzStats().tot; let c = 0; for (let i = 0; i < d; i++) c += t[i]; return c; }
        return Math.min(6236, p.base + Math.ceil((6236 - p.base) * d / p.days));
    }
    function rpPlanInfo(q) {
        const p = rpPlan(); if (!p) return null;
        const t0 = new Date(p.start); t0.setHours(0, 0, 0, 0); const t = new Date(); t.setHours(0, 0, 0, 0);
        const el = Math.round((t - t0) / 86400000) + 1, left = Math.max(1, p.days - el + 1), over = el > p.days;
        const before = Math.max(0, q.total - q.today), remStart = Math.max(0, 6236 - before);
        const bnd = rpPlanBound(p, Math.min(el, p.days)), prev = rpPlanBound(p, Math.min(el, p.days) - 1 < 0 ? 0 : Math.min(el, p.days) - 1);
        let goal = Math.max(1, Math.ceil(remStart / left));
        if (rpPlanJuzMode(p) && !over && before >= prev) goal = Math.max(1, bnd - before);   // 30 يوم: آيات الجزء الفعلية
        const per = Math.ceil((6236 - p.base) / p.days);
        return { p: p, el: el, left: left, goal: goal, per: per, diff: q.total - bnd, over: over, rem: 6236 - q.total, juz: rpPlanJuzMode(p) };
    }
    function rpGoalNow() { const q = rpQuranStats(), pi = rpPlanInfo(q); return pi && !pi.over && pi.rem > 0 ? pi.goal : rpManualGoal(); }
    function rpAfterQ() { [rpRenderQuran, rpRenderGoal, rpRenderBadgesV2].forEach(f => { try { f(); } catch (e) { } }); }
    function rpSetAyahGoal() {
        const q = rpQuranStats(), pi = rpPlanInfo(q); if (pi && !pi.over && pi.rem > 0) { showToast('هدفك اليومي بيتحدد من خطة الختمة. الغي الخطة لو عاوز هدف ثابت'); return; }
        const v = parseInt(prompt('هدفك اليومي من الآيات (من 1 لـ 500):', rpManualGoal())); if (!(v >= 1 && v <= 500)) return;
        try { localStorage.setItem('rp_ayah_goal', String(v)); } catch (e) { } rpAfterQ(); showToast('هدفك اليومي: ' + v + ' آية');
    }
    function rpPlanSet(days) {
        if (!days) { days = parseInt(prompt('تخلص الختمة في كام يوم؟ (من 1 لـ 365)', '30')); if (!(days >= 1 && days <= 365)) return; }
        const q = rpQuranStats(), st = new Date(); st.setHours(0, 0, 0, 0);
        try { localStorage.setItem('rp_khatma', JSON.stringify({ days: days, start: st.getTime(), base: Math.max(0, q.total - q.today) })); } catch (e) { }
        rpAfterQ(); showToast('اتحددت ختمتك في ' + days + ' يوم');
    }
    function rpPlanClear() { if (!confirm('تلغي خطة الختمة؟')) return; try { localStorage.removeItem('rp_khatma'); } catch (e) { } rpAfterQ(); }
    function rpStreakOf(days) { let n = 0; for (let i = 0; i < 400; i++) { const d = new Date(); d.setDate(d.getDate() - i); if ((days[getDateKey(d)] || 0) > 0) n++; else if (i === 0) continue; else break; } return n; }
    function rpOpenSurah(n, a) { switchTab('quran'); try { quranBackToHome(); } catch (e) { } try { openSurah(n, a || undefined, false); } catch (e) { showToast('تعذّر فتح السورة'); } }
    function rpSurahClose() { const m = document.getElementById('rpSurahModal'); if (m) m.remove(); }
    function rpSurahInfo(n) {
        const L = rpQLoad(), sd = QURAN_OFFLINE_DATA[String(n)]; if (!sd) return; rpSurahClose();
        const tot = (sd.verses || []).length, seen = new Set(L.seen[n] || []), c = seen.size, p = tot ? Math.round(c / tot * 10000) / 100 : 0; let first = 1; while (first <= tot && seen.has(first)) first++;
        const ov = document.createElement('div'); ov.id = 'rpSurahModal'; ov.style.cssText = 'position:fixed;inset:0;z-index:2147481800;background:rgba(8,10,16,.75);display:flex;align-items:center;justify-content:center;padding:14px;'; ov.onclick = e => { if (e.target === ov) rpSurahClose(); };
        ov.innerHTML = '<div style="background:var(--card-bg);color:var(--text-primary);border:1px solid var(--card-border);border-radius:18px;padding:18px;width:100%;max-width:380px;text-align:center;box-shadow:0 18px 50px rgba(0,0,0,.5);"><div style="font-weight:900;font-size:1.1rem;">' + escapeHtml(sd.name) + '</div><div style="font-size:.7rem;color:var(--text-secondary);margin-bottom:10px;">سورة رقم ' + n + ' · ' + tot + ' آية</div><div class="rp-ring" style="--p:' + Math.min(100, p) + ';margin:0 auto 10px;"><span>' + p.toFixed(2) + '%</span></div><div style="font-size:.82rem;line-height:2;">قرأت <b>' + c + '</b> آية · فاضل <b>' + (tot - c) + '</b>' + (c >= tot ? '<br>✅ سورة مكتملة' : '') + '</div><div style="display:flex;gap:6px;margin-top:12px;"><button class="btn btn-secondary" style="flex:1;font-size:.74rem;padding:9px;" onclick="rpSurahClose()">إغلاق</button><button class="btn btn-secondary" style="flex:1;font-size:.74rem;padding:9px;" onclick="rpSurahClose();rpOpenSurah(' + n + ',1)">📖 فتح السورة</button>' + (c < tot && c > 0 ? '<button class="btn" style="flex:1;font-size:.74rem;padding:9px;" onclick="rpSurahClose();rpOpenSurah(' + n + ',' + first + ')">▶ كمّل من ' + first + '</button>' : '') + '</div></div>';
        document.body.appendChild(ov);
    }
    function rpDailyMsg(q, goal, streak) {
        const h = new Date().getHours();
        if (q.today >= goal) return '✅ ممتاز! حققت هدف النهاردة' + (q.today >= goal * 2 ? ' وضاعفته 🔥' : '');
        if (q.today > 0) return '👏 كمّل، فاضل <b>' + (goal - q.today) + '</b> آية وتحقق هدفك';
        if (streak > 0) return '⚠️ لسه ما قرأتش النهاردة، وسلسلتك (' + streak + ' يوم) هتتقطع ' + (h >= 20 ? 'الليلة' : 'لو عدّى اليوم') + '. اقرأ ولو آية.';
        return (h >= 20 ? '😔 إنتاجك في القرآن النهاردة صفر. ' : '') + 'ابدأ بآية النهاردة وارجع لمسارك.';
    }
    const RP_QSUB = [['progress', '📖', 'تقدمك'], ['goal', '🎯', 'الهدف والختمة'], ['reports', '📊', 'التقارير'], ['map', '🗺️', 'الأجزاء والسور']];
    function rpQSubKey() { try { const k = localStorage.getItem('rp_qsub'); return RP_QSUB.some(x => x[0] === k) ? k : 'progress'; } catch (e) { return 'progress'; } }
    function rpQSub(k) { try { localStorage.setItem('rp_qsub', k); } catch (e) { } rpQSubRender(); }
    // أسهم من تبويب "القرآن" لكل قسم (زي الخريطة الذهنية)، والقسم الشغال ملوّن والباقي خافت
    function rpQSubArrows() {
        const el = document.getElementById('rpQSub'); if (!el || !el.offsetWidth) return;
        const svg = el.querySelector('svg'), tab = document.querySelector('#rpTabs [data-rp="quran"]'); if (!svg || !tab) return;
        const c = el.getBoundingClientRect(), t = tab.getBoundingClientRect(), k = rpQSubKey(), top = 30;
        if (!t.width || !c.width) return; const tx = Math.max(14, Math.min(c.width - 14, t.left + t.width / 2 - c.left)), ty = Math.min(t.bottom - c.top - 2, -4); let h = '';
        el.querySelectorAll('[data-qb]').forEach(b => {
            const r = b.getBoundingClientRect(), bx = r.left + r.width / 2 - c.left, on = b.dataset.qb === k, mid = ty + (top - ty) * 0.55, col = on ? 'var(--accent)' : 'var(--text-secondary)', op = on ? 1 : 0.35;
            h += '<path d="M' + tx + ' ' + ty + ' C' + tx + ' ' + mid + ',' + bx + ' ' + mid + ',' + bx + ' ' + (top - 5) + '" fill="none" stroke="' + col + '" stroke-width="' + (on ? 2.2 : 1.5) + '" stroke-linecap="round" opacity="' + op + '"/><path d="M' + (bx - 5) + ' ' + (top - 8) + ' L' + bx + ' ' + (top - 1) + ' L' + (bx + 5) + ' ' + (top - 8) + ' Z" fill="' + col + '" opacity="' + op + '"/>';
        });
        h += '<circle cx="' + tx + '" cy="' + ty + '" r="3.5" fill="var(--accent)"/>';
        svg.innerHTML = h;
    }
    function rpQSubRender() {
        const el = document.getElementById('rpQSub'); if (!el) return; const k = rpQSubKey();
        el.style.cssText = 'position:relative;padding-top:30px;margin:0 0 14px;';
        el.innerHTML = '<svg style="position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible;pointer-events:none;"></svg><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;position:relative;">' + RP_QSUB.map(x => { const on = x[0] === k; return '<button data-qb="' + x[0] + '" class="btn ' + (on ? '' : 'btn-secondary') + '" style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:10px 2px;min-height:64px;border-radius:14px;font-size:.64rem;font-weight:800;line-height:1.3;text-align:center;transition:all .2s;' + (on ? 'box-shadow:0 4px 14px var(--accent-glow);' : 'opacity:.55;') + '" onclick="rpQSub(\'' + x[0] + '\')"><span style="font-size:1.25rem;line-height:1;">' + x[1] + '</span><span>' + x[2] + '</span></button>'; }).join('') + '</div>';
        if (!el._ro && window.ResizeObserver) { el._ro = new ResizeObserver(() => rpQSubArrows()); el._ro.observe(el); }
        const tb = document.getElementById('rpTabs'); if (tb && !tb._qa) { tb._qa = 1; tb.addEventListener('scroll', () => { try { rpQSubArrows(); } catch (e) { } }, { passive: true }); }
        const m = document.getElementById('rpQuranMain'); if (m) m.dataset.qs = 'progress'; const tr = document.getElementById('rpQuranTrend'); if (tr && tr.parentElement) tr.parentElement.dataset.qs = 'progress';
        document.querySelectorAll('[data-rp-pane="quran"] [data-qs]').forEach(c => { c.style.display = c.dataset.qs === k ? '' : 'none'; });
        rpQSubArrows(); requestAnimationFrame(rpQSubArrows); setTimeout(rpQSubArrows, 250); setTimeout(rpQSubArrows, 700);
    }
    window.addEventListener('resize', () => { try { rpQSubArrows(); } catch (e) { } });
    let RP_QWO = 0;
    function rpQWeek(d) { RP_QWO = Math.max(-104, Math.min(0, RP_QWO + d)); try { rpRenderQuranExtra(rpQuranStats()); } catch (e) { } }
    function rpRangeText(s, a, cnt) {
        if (cnt <= 0) return ''; let es = s, ea = a, left = cnt - 1;
        while (left > 0) { const n = (QURAN_OFFLINE_DATA[String(es)].verses || []).length, room = n - ea; if (left <= room) { ea += left; left = 0; } else { left -= room + 1; if (es >= 114) { ea = n; break; } es++; ea = 1; } }
        return 'من ' + rpSurahName(s) + ' آية ' + a + ' إلى ' + rpSurahName(es) + ' آية ' + ea;
    }
    function rpRenderQuranExtra(q) {
        try { rpQSubRender(); } catch (e) { }
        const box = document.getElementById('rpQuranExtra'); if (!box) return;
        const L = rpQLoad(), goal = RP_AYAH_GOAL, pi = rpPlanInfo(q), streak = rpStreakOf(q.days), card = (h, b, k) => '<div class="chart-box" data-qs="' + k + '"><div class="chart-header">' + h + '</div>' + b + '</div>';
        const bt = 'margin-top:8px;font-size:.72rem;padding:8px;';
        // 1) الهدف والختمة
        let g = '<div style="font-size:.8rem;line-height:1.9;margin-bottom:8px;">' + rpDailyMsg(q, goal, streak) + '</div><div class="rp-bt-bar"><i style="width:' + Math.min(100, q.today / goal * 100) + '%;background:var(--accent)"></i></div><div class="rp-bt-sub"><span>النهاردة ' + q.today + ' آية</span><span>الهدف ' + goal + ' آية</span></div>';
        { const rem = Math.max(0, goal - q.today); if (rem > 0) { const t = rpContTarget() || { s: 1, a: 1 }; g += '<div style="margin-top:8px;font-size:.74rem;line-height:1.9;">📍 المطلوب النهاردة (' + rem + ' آية): <b>' + rpRangeText(t.s, t.a, rem) + '</b></div>'; } }
        if (pi && pi.rem <= 0) g += '<div style="margin-top:10px;font-size:.8rem;">🎉 ختمت المصحف! تقدر تبدأ ختمة جديدة.</div><button class="btn" style="width:100%;' + bt + '" onclick="rpPlanClear()">بدء ختمة جديدة</button>';
        else if (pi) {
            const rate = Math.max(0.01, (q.total - pi.p.base) / Math.max(1, pi.el)), need = Math.ceil(pi.rem / rate);
            g += '<div style="margin-top:10px;padding:10px 12px;border-radius:12px;background:var(--input-bg);font-size:.74rem;line-height:2;">📅 ختمة في <b>' + pi.p.days + '</b> يوم' + (pi.juz ? ' (جزء كل يوم)' : '') + ' · أنت في اليوم <b>' + Math.min(pi.el, pi.p.days) + '</b>' + (pi.over ? ' (المدة خلصت)' : ' · فاضل <b>' + pi.left + '</b> يوم') + '<br>' +
                (pi.diff >= 0 ? '✅ أنت ' + (pi.diff > 0 ? 'متقدم بـ <b>' + pi.diff + '</b> آية' : 'على المسار بالظبط') : '⚠️ أنت متأخر <b>' + (-pi.diff) + '</b> آية عن الخطة، هدف النهاردة اتعدّل لـ <b>' + goal + '</b>') + '<br>' +
                (pi.over ? 'فاضل لك <b>' + pi.rem + '</b> آية، حدد خطة جديدة تكمل بيها.' : (need <= pi.left ? '🎯 بالتقدم ده هتخلص في موعدك (حوالي ' + need + ' يوم)' : '⏳ بالتقدم ده هتخلص بعد حوالي <b>' + need + '</b> يوم يعني ' + (need - pi.left) + ' يوم زيادة عن الخطة')) + '</div><button class="btn btn-secondary" style="width:100%;' + bt + '" onclick="rpPlanClear()">إلغاء الخطة</button>';
        } else {
            g += '<div style="margin-top:12px;font-size:.74rem;font-weight:800;">📅 عاوز تخلص ختمة؟ حدد المدة وأنا أحسب هدفك كل يوم:</div><div style="display:flex;gap:6px;flex-wrap:wrap;"><button class="btn btn-secondary" style="flex:1;' + bt + '" onclick="rpPlanSet(30)">30 يوم</button><button class="btn btn-secondary" style="flex:1;' + bt + '" onclick="rpPlanSet(60)">60 يوم</button><button class="btn btn-secondary" style="flex:1;' + bt + '" onclick="rpPlanSet(90)">90 يوم</button><button class="btn" style="flex:1;' + bt + '" onclick="rpPlanSet()">مدة تانية</button></div><button class="btn btn-secondary" style="width:100%;' + bt + '" onclick="rpSetAyahGoal()">🎯 أو غيّر هدفك اليومي الثابت</button>';
        }
        let h = card('🎯 هدفك وختمتك', g, 'goal');
        // 2) تقرير الأسبوع
        let w0 = 0, w1 = 0, s0 = 0, s1 = 0, best = 0, bd = null;
        for (let i = 0; i < 14; i++) { const d = new Date(); d.setDate(d.getDate() - i); const k = getDateKey(d), v = q.days[k] || 0, sc = (L.sd || {})[k] || 0; if (i < 7) { w0 += v; s0 += sc; if (v > best) { best = v; bd = d; } } else { w1 += v; s1 += sc; } }
        const ch = w1 > 0 ? Math.round((w0 - w1) / w1 * 100) : null;
        h += card('📊 تقرير الأسبوع', '<div class="rp-facts"><div class="rp-fact"><b>' + w0 + '</b><small>آيات آخر 7 أيام</small></div><div class="rp-fact"><b>' + w1 + '</b><small>الأسبوع اللي قبله</small></div><div class="rp-fact"><b>' + (ch === null ? '—' : (ch > 0 ? '+' : '') + ch + '%') + '</b><small>' + (ch === null ? 'مفيش مقارنة لسه' : ch >= 0 ? 'تحسّن 📈' : 'نزول 📉') + '</small></div></div><div style="font-size:.72rem;line-height:2;margin-top:8px;">⏱️ وقت القراءة: <b>' + rpFmtSec(s0 / 60) + '</b> (قبله ' + rpFmtSec(s1 / 60) + ')<br>🏆 أحسن يوم: ' + (bd ? '<b>' + RP_WD[bd.getDay()] + '</b> (' + best + ' آية)' : '—') + ' · المتوسط <b>' + (w0 / 7).toFixed(1) + '</b> آية/يوم</div>', 'reports');
        // 3) نشاط الأسبوع (نفس شكل "مسار الأسبوع" في التركيز)
        const WDN = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'], t0 = new Date(); t0.setHours(0, 0, 0, 0);
        const wst = new Date(t0); wst.setDate(wst.getDate() - t0.getDay() + RP_QWO * 7); const wen = new Date(wst); wen.setDate(wen.getDate() + 6);
        const fm = d => String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0'), gl = Math.max(1, goal); let wTot = 0, wHit = 0, wc = '';
        for (let i = 0; i < 7; i++) {
            const d = new Date(wst); d.setDate(d.getDate() + i); const v = q.days[getDateKey(d)] || 0, fut = d > t0, td = d.getTime() === t0.getTime(), hit = !fut && v >= gl, pct = Math.min(100, Math.round(v / gl * 100));
            if (!fut) { wTot += v; if (hit) wHit++; }
            let cls = 'status-past', txt = '— ما قرأتش';
            if (fut) { cls = 'status-future'; txt = '🔒 قادم'; } else if (hit) txt = '🏆 حققت الهدف'; else if (v > 0) { cls = 'status-today'; txt = '⏳ ' + pct + '% من الهدف'; } else if (td) { cls = 'status-today'; txt = '📍 ابدأ دلوقتي'; }
            wc += '<div class="day-card ' + (td ? 'active' : '') + '"><span class="day-name">' + WDN[i] + '</span><span class="day-mins">' + (fut ? '—' : v + ' آية') + '</span><div class="day-prog ' + (hit ? 'hit' : '') + '"><i style="width:' + (fut ? 0 : pct) + '%"></i></div><span class="day-status ' + cls + '">' + txt + '</span></div>';
        }
        h += card('<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;width:100%;"><span>🗓️ نشاط الأسبوع</span><div style="display:flex;align-items:center;gap:8px;"><button class="icon-btn" title="الأسبوع السابق" onclick="rpQWeek(-1)">◀</button><span style="font-size:.72rem;color:var(--text-secondary);white-space:nowrap;">' + (RP_QWO === 0 ? 'الأسبوع الحالي (' : '') + fm(wst) + ' - ' + fm(wen) + (RP_QWO === 0 ? ')' : '') + '</span><button class="icon-btn" title="الأسبوع التالي" onclick="rpQWeek(1)" ' + (RP_QWO >= 0 ? 'disabled style="opacity:.4;cursor:not-allowed;"' : '') + '>▶</button></div></div>',
            '<div class="week-path-container">' + wc + '</div><div style="font-size:.72rem;color:var(--text-secondary);margin-top:4px;">الأسبوع ده: <b style="color:var(--text-primary)">' + wTot + '</b> آية · حققت الهدف في <b style="color:var(--text-primary)">' + wHit + '</b> يوم · أطول سلسلة ليك <b style="color:var(--text-primary)">' + rpLongestStreak(Object.keys(q.days).filter(k => q.days[k] > 0).sort()) + '</b> يوم</div>', 'reports');
        // 4) الأجزاء
        const js = rpJuzStats(); let jc = '', jd = 0; js.rd.forEach((r, i) => { const p = Math.round(r / js.tot[i] * 100); if (r >= js.tot[i]) jd++; jc += '<div title="الجزء ' + (i + 1) + ': ' + r + '/' + js.tot[i] + ' (' + p + '%)" style="height:34px;border-radius:8px;border:1px solid var(--card-border);display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:.62rem;font-weight:800;background:linear-gradient(to top,var(--accent) ' + p + '%,var(--input-bg) ' + p + '%);color:' + (p >= 60 ? "#fff" : "var(--text-primary)") + '"><span>' + (i + 1) + '</span><span style="font-size:.52rem;opacity:.85">' + p + '%</span></div>'; });
        h += card('📚 الأجزاء الـ30 <span class="rp-pill">' + jd + ' / 30</span>', '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(46px,1fr));gap:5px;">' + jc + '</div>', 'map');
        // 5) خريطة السور التفاعلية
        let sc = '', sdn = 0; for (let n = 1; n <= 114; n++) { const sd = QURAN_OFFLINE_DATA[String(n)], tot = sd && sd.verses ? sd.verses.length : 0, c = (L.seen[n] || []).length, p = tot ? Math.min(100, Math.round(c / tot * 100)) : 0; if (p >= 100) sdn++; sc += '<div onclick="rpSurahInfo(' + n + ')" title="' + (sd ? sd.name : n) + ': ' + c + '/' + tot + '" style="cursor:pointer;height:30px;border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:.58rem;font-weight:800;border:1px solid var(--card-border);background:linear-gradient(to top,var(--accent) ' + p + '%,var(--input-bg) ' + p + '%);color:' + (p >= 60 ? '#fff' : 'var(--text-secondary)') + '">' + n + '</div>'; }
        h += card('🗺️ خريطة السور <span class="rp-pill">' + sdn + ' مكتملة</span>', '<div style="font-size:.68rem;color:var(--text-secondary);margin-bottom:8px;">اضغط على أي سورة تشوف قرأت منها كام وفاضل كام، وتفتحها.</div><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(32px,1fr));gap:4px;">' + sc + '</div>', 'map');
        // 6) وقت ومحطات
        const wps = parseFloat(localStorage.getItem('rp_read_calw')) || 0, remW = Math.max(0, RP_QURAN_WORDS - q.words), hrs = wps ? remW / wps / 3600 : 0, totSec = Object.keys(L.sd || {}).reduce((a, k) => a + (L.sd[k] || 0), 0), act = Object.keys(q.days).filter(k => q.days[k] > 0).length;
        const MS = [100, 500, 1000, 2000, 3000, 4000, 5000, 6236], nx = MS.find(x => x > q.total);
        h += card('⏳ وقتك ومحطاتك', '<div style="font-size:.74rem;line-height:2.1;">⏱️ إجمالي وقت قراءتك الفعلي: <b>' + rpFmtSec(totSec / 60) + '</b>' + (act ? ' · متوسط اليوم النشط <b>' + rpFmtSec(totSec / act / 60) + '</b>' : '') + '<br>' + (wps && remW ? '🕌 باقي لختمة كاملة حوالي <b>' + Math.floor(hrs) + ' ساعة و ' + Math.round((hrs % 1) * 60) + ' دقيقة</b> قراءة صافية على سرعتك<br>' : '') + (nx ? '🏁 فاضل <b>' + (nx - q.total) + '</b> آية على محطة <b>' + nx + '</b> آية' : '🏁 وصلت لآخر محطة، ختمت المصحف') + '<br>🔥 سلسلتك الحالية: <b>' + streak + '</b> يوم</div>', 'reports');
        box.innerHTML = h; try { rpQSubRender(); } catch (e) { }
    }
    function rpGoQuran(kind) {
        switchTab('quran');
        const go = () => {
            try {
                quranBackToHome();
                if (kind === 'continue' && quranLastRead) { const t = rpContTarget(); if (t) openSurah(t.s, t.a, false); else quranContinueReading(); }
                else { quranOpenMushaf(); window.scrollTo({ top: 0, behavior: 'auto' }); }
            } catch (e) { showToast('تعذّر فتح المصحف'); }
        };
        go();
        if (kind !== 'continue') setTimeout(() => { try { const lv = document.getElementById('quranListView'); if (lv && lv.style.display !== 'block') go(); window.scrollTo({ top: 0, behavior: 'auto' }); } catch (e) { } }, 160);
    }
    function rpUniqueDone() {
        const set = new Set();
        completedHistory.forEach(e => { if (e) set.add(String(e.taskId != null ? e.taskId : (e.title || e.id))); });
        tasks.forEach(t => { if (t.completed === true) set.add(String(t.id)); });
        return set.size;
    }
    function rpSurahName(n) { try { const o = QURAN_OFFLINE_DATA[String(n)]; if (o && o.name) return o.name; } catch (e) { } try { const f = quranSurahList && quranSurahList.find(x => x.number === n); if (f) return f.name; } catch (e) { } return 'سورة رقم ' + n; }

    function rpRing(pct, title, sub) { return `<div class="rp-ringcol"><div class="rp-ring" style="--p:${Math.min(100, pct)}"><span>${Math.min(100, pct)}%</span></div><b>${title}</b><small>${sub}</small></div>`; }
    function rpRenderGoal() {
        const box = document.getElementById('rpGoalCard'); if (!box) return; try { RP_AYAH_GOAL = rpGoalNow(); } catch (e) { }
        const goal = Math.max(1, dailyGoalMinutes || 60), mins = Math.round((todayFocusSeconds || 0) / 60), tk = getDateKey(new Date());
        let td = 0; const seen = new Set();
        completedHistory.forEach(e => { if (e && e.date && getDateKey(new Date(e.date)) === tk) { const u = (e.taskId != null ? e.taskId : (e.title || e.id)); if (!seen.has(u)) { seen.add(u); td++; } } });
        const q = rpQuranStats();
        box.className = 'chart-box';
        box.innerHTML = `<div class="chart-header">🎯 حلقات اليوم</div><div class="rp-rings">` +
            rpRing(Math.round(mins / goal * 100), 'التركيز', rpFmt(mins) + ' / ' + rpFmt(goal)) +
            rpRing(Math.round(td / RP_TASK_GOAL * 100), 'المهام', td + ' / ' + RP_TASK_GOAL) +
            rpRing(Math.round(q.today / RP_AYAH_GOAL * 100), 'القرآن', q.today + ' / ' + RP_AYAH_GOAL + ' آية') + `</div>`;
    }

    function rpRenderWeekdays() {
        const box = document.getElementById('rpWeekdayBox'); if (!box) return;
        const keys = rpActiveKeys(), todayKey = getDateKey(new Date());
        if (!keys.length) { box.innerHTML = '<div class="rp-empty">ابدأ جلسة تركيز واحدة وهتظهر تحليلاتك هنا 🚀</div>'; return; }
        const goal = Math.max(1, dailyGoalMinutes || 60), tot = [0, 0, 0, 0, 0, 0, 0], cnt = [0, 0, 0, 0, 0, 0, 0], hit = [0, 0, 0, 0, 0, 0, 0];
        const t0 = new Date(); t0.setHours(0, 0, 0, 0);
        // بنحسب كل الأيام من أول نشاط لحد النهاردة (بما فيها الأيام اللي مفيهاش تركيز) عشان المتوسط يبقى عادل
        for (let d = new Date(keys[0] + 'T00:00:00'); d <= t0; d.setDate(d.getDate() + 1)) {
            const sec = rpSecOf(getDateKey(d), todayKey), w = d.getDay(); tot[w] += sec; cnt[w]++; if (sec / 60 >= goal) hit[w]++;
        }
        const avg = tot.map((t, i) => cnt[i] ? t / 60 / cnt[i] : 0), seenW = avg.map((v, i) => i).filter(i => cnt[i] > 0);
        const max = Math.max.apply(null, avg), bi = avg.indexOf(max);
        const low = seenW.length > 1 ? seenW.reduce((a, b) => avg[b] < avg[a] ? b : a, seenW[0]) : -1;
        const all = tot.reduce((a, b) => a + b, 0), days = cnt.reduce((a, b) => a + b, 0), hits = hit.reduce((a, b) => a + b, 0), longest = rpLongestStreak(keys);
        let html = `<div class="rp-facts"><div class="rp-fact"><b>${longest}</b><small>أطول سلسلة (يوم)</small></div><div class="rp-fact"><b>${keys.length}/${days}</b><small>أيام نشطة</small></div><div class="rp-fact"><b>${Math.round(hits / days * 100)}%</b><small>أيام حققت فيها الهدف</small></div></div>`;
        RP_WD.forEach((n, i) => {
            const w = max > 0 ? Math.round(avg[i] / max * 100) : 0;
            html += `<div class="rp-wd-row ${i === bi && max > 0 ? 'best' : ''}"><span class="nm">${i === bi && max > 0 ? '🥇 ' : ''}${n}</span><div class="bar"><i style="width:${w}%"></i></div><span class="v">${rpFmt(avg[i])}</span></div>`;
        });
        html += `<div style="font-size:.66rem;color:var(--text-secondary);margin-top:8px;">المتوسط محسوب على كل مرة جه فيها اليوم ده من أول نشاط ليك، يعني الأيام اللي فاتت من غير تركيز بتتحسب صفر.</div>`;
        box.innerHTML = html;
        window.__rpBest = { wd: bi, avg: max, low: low, lowAvg: low >= 0 ? avg[low] : 0, longest: longest, active: keys.length, rate: Math.round(hits / days * 100), total: all };
    }

    function rpRenderInsights() {
        const box = document.getElementById('rpInsights'); if (!box) return;
        const items = [], b = window.__rpBest, q = rpQuranStats();
        if (b && b.avg > 0) items.push(['⭐', `أقوى يوم عندك <b>${RP_WD[b.wd]}</b> (متوسط ${rpFmt(b.avg)})` + (b.low >= 0 && b.low !== b.wd ? `، وأضعف يوم <b>${RP_WD[b.low]}</b> (${rpFmt(b.lowAvg)})` : '')]);
        if (b) items.push(['🔥', `سلسلتك الحالية <b>${currentStreak || 0}</b> يوم، وأطول سلسلة <b>${b.longest}</b> يوم، وبتحقق هدفك في <b>${b.rate}%</b> من الأيام`]);
        const stat = {}; completedHistory.forEach(e => { if (e) { const c = e.category || 'عام'; stat[c] = (stat[c] || 0) + 1; } });
        const top = Object.keys(stat).sort((x, y) => stat[y] - stat[x])[0];
        if (top) items.push(['🏷️', `أكتر تصنيف بتنجز فيه: <b>${escapeHtml(top)}</b> (${stat[top]} مهمة)`]);
        if (q.total > 0) items.push(['📖', `قرأت <b>${q.w7}</b> آية آخر 7 أيام، وإجمالي <b>${q.total}</b> آية (${(q.total / 62.36).toFixed(2)}% من المصحف)`]);
        else items.push(['📖', 'لسه ما سجلتش قراءة في القرآن، حدد "آخر قراءة" وهتتحسب هنا']);
        box.innerHTML = items.map(x => `<div class="rp-insight"><span style="font-size:1.1rem">${x[0]}</span><span>${x[1]}</span></div>`).join('');
    }

    // ===== قايمة الثلاث نقاط في كارت القرآن =====
    function rpQMenuClose() { const m = document.getElementById('rpQMenu'); if (m) m.style.display = 'none'; }
    function rpQMenuOpen() { const m = document.getElementById('rpQMenu'); if (m) m.style.display = 'block'; }
    function rpQMenuToggle(ev) { if (ev) ev.stopPropagation(); const m = document.getElementById('rpQMenu'); if (m) m.style.display = m.style.display === 'block' ? 'none' : 'block'; }
    document.addEventListener('click', e => { const w = document.getElementById('rpQuranMenuWrap'); if (w && !w.contains(e.target)) rpQMenuClose(); });

    