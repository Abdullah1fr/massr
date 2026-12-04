/* pages/reports/levels/levels.js — نظام الشارات المتدرج */
// ===== نظام الشارات المتدرج =====
    const RP_TIERS = [['🥉', 'برونزي', '#cd7f32'], ['🥈', 'فضي', '#9ca3af'], ['🥇', 'ذهبي', '#eab308'], ['💎', 'ماسي', '#38bdf8'], ['👑', 'أسطوري', '#a855f7']];
    const RP_LEVELS = ['مبتدئ', 'متحمس', 'منضبط', 'محترف', 'خبير', 'أسطورة'];
    function rpTracks() {
        const bs = getBadgeStats(), q = rpQuranStats(); let gd = 0, jdn = 0; try { gd = Object.keys(rpQLoad().gh || {}).length; const js = rpJuzStats(); js.rd.forEach((r, i) => { if (r >= js.tot[i]) jdn++; }); } catch (e) { }
        return [
            { id: 'focus', icon: '⏱️', name: 'ساعات التركيز', unit: 'ساعة', val: bs.focusHours, steps: [1, 10, 50, 100, 500] },
            { id: 'streak', icon: '🔥', name: 'الالتزام المتتالي', unit: 'يوم', val: Math.max(bs.streak || 0, rpLongestStreak(rpActiveKeys())), steps: [3, 7, 30, 100, 365] },
            { id: 'tasks', icon: '✅', name: 'المهام المنجزة', unit: 'مهمة', val: bs.tasksCompleted, steps: [1, 10, 50, 200, 1000] },
            { id: 'sess', icon: '🍅', name: 'جلسات التركيز', unit: 'جلسة', val: bs.sessions, steps: [5, 20, 100, 300, 1000] },
            { id: 'ayah', icon: '📖', name: 'قراءة القرآن', unit: 'آية', val: q.total, steps: [50, 300, 1000, 3000, 6236] },
            { id: 'qgoal', icon: '🎯', name: 'أيام حققت فيها هدف القرآن', unit: 'يوم', val: gd, steps: [1, 7, 30, 100, 365] },
            { id: 'juz', icon: '📚', name: 'أجزاء مكتملة', unit: 'جزء', val: jdn, steps: [1, 5, 10, 20, 30] },
            { id: 'mark', icon: '🔖', name: 'علامات وملاحظات', unit: 'علامة', val: q.marks, steps: [1, 5, 20, 50, 100] }
        ];
    }
    function rpRenderBadgesV2() {
        const wrap = document.getElementById('badgesGrid'); if (!wrap) return false;
        const tracks = rpTracks(); let pts = 0, seen = {}, first = false;
        try { seen = JSON.parse(localStorage.getItem('rp_tiers_seen') || 'null'); } catch (e) { }
        if (!seen) { seen = {}; first = true; }
        const f = v => v >= 10 ? Math.floor(v) : (Math.round(v * 10) / 10);
        wrap.className = 'rp-bv2';
        wrap.innerHTML = tracks.map(t => {
            const tier = t.steps.filter(x => t.val >= x).length; pts += tier;
            if (!first && tier > (seen[t.id] || 0)) showToast(`🎖️ ترقية: ${t.name} → ${RP_TIERS[tier - 1][1]} ${RP_TIERS[tier - 1][0]}`);
            seen[t.id] = tier;
            const nxt = t.steps[tier], prv = tier ? t.steps[tier - 1] : 0, col = tier ? RP_TIERS[tier - 1][2] : 'var(--accent)';
            const pc = nxt ? Math.min(100, Math.round((t.val - prv) / (nxt - prv) * 100)) : 100;
            return `<div class="rp-bt"><div class="rp-bt-head"><span class="rp-bt-ic" style="${tier ? '' : 'filter:grayscale(1);opacity:.5'}">${t.icon}</span><div><div class="rp-bt-nm">${t.name}</div><div class="rp-bt-tier" style="color:${col}">${tier ? RP_TIERS[tier - 1][0] + ' ' + RP_TIERS[tier - 1][1] : '🔒 لسه ما بدأتش'}</div></div></div>
                <div class="rp-bt-bar"><i style="width:${pc}%;background:${col}"></i></div>
                <div class="rp-bt-sub"><span>${f(t.val)} ${t.unit}</span><span>${nxt ? 'الهدف: ' + nxt + ' (' + RP_TIERS[tier][1] + ')' : '✨ أعلى مستوى'}</span></div>
                <div class="rp-steps">${t.steps.map((x, i) => `<span class="rp-step ${t.val >= x ? 'on' : ''}" style="${t.val >= x ? 'background:' + RP_TIERS[i][2] : ''}">${x}</span>`).join('')}</div></div>`;
        }).join('');
        try { localStorage.setItem('rp_tiers_seen', JSON.stringify(seen)); } catch (e) { }
        const lv = Math.floor(pts / 4), prog = (pts % 4) * 25, box = document.getElementById('rpLevelBox'), cnt = document.getElementById('rpBadgeCount');
        if (cnt) cnt.textContent = pts + ' / ' + tracks.length * 5;
        if (box) box.innerHTML = `<div class="rp-lvl"><div class="rp-lvl-n">${lv + 1}</div><div style="flex:1"><div class="rp-goal-title">المستوى ${lv + 1} · ${RP_LEVELS[Math.min(lv, RP_LEVELS.length - 1)]}</div><div class="rp-bt-bar"><i style="width:${prog}%;background:var(--accent)"></i></div><div class="rp-goal-sub">${pts} نقطة من ${tracks.length * 5} · كل درجة شارة = نقطة، وكل 4 نقاط مستوى جديد</div></div></div>`;
        return true;
    }

    function rpRenderTasks() {
        const sum = document.getElementById('rpTaskSummary'), tr = document.getElementById('rpTrendBox');
        const total = tasks.length, left = tasks.filter(t => t.completed !== true).length, done = rpUniqueDone();
        const rate = total ? Math.round(done / total * 100) : 0;
        const todayKey = getDateKey(new Date());
        const seen = new Set(); const perDay = {};
        completedHistory.forEach(e => {
            if (!e || !e.date) return;
            const k = getDateKey(new Date(e.date)), u = (e.taskId != null ? e.taskId : (e.title || e.id)) + '|' + k;
            if (seen.has(u)) return; seen.add(u); perDay[k] = (perDay[k] || 0) + 1;
        });
        if (sum) sum.innerHTML = `<div class="rp-facts" style="margin-bottom:0">
            <div class="rp-fact"><b>${left}</b><small>متبقية</small></div>
            <div class="rp-fact"><b>${done}</b><small>منجزة (كل الوقت)</small></div>
            <div class="rp-fact"><b>${perDay[todayKey] || 0}</b><small>أنجزت النهاردة</small></div></div>`;
        if (!tr) return;
        const days = [];
        for (let i = 13; i >= 0; i--) { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i); days.push({ d: d, k: getDateKey(d) }); }
        const vals = days.map(x => perDay[x.k] || 0);
        if (vals.every(v => v === 0)) { tr.innerHTML = '<div class="rp-empty">لسه مفيش مهام منجزة في آخر أسبوعين</div>'; rpSyncToggles(); return; }
        const items = days.map((x, i) => ({ l: x.d.getDate(), v: vals[i], hit: vals[i] >= RP_TASK_GOAL, today: x.k === todayKey, future: false, s: String(vals[i]), tip: `${x.d.getDate()}/${x.d.getMonth() + 1}: ${vals[i]} مهمة` }));
        const o = { goal: RP_TASK_GOAL, steps: [2, 4, 8, 16, 32, 64, 128], lbl: v => String(v), goalTxt: RP_TASK_GOAL + ' مهام' };
        if (rpMode('tasks') === 'dots') tr.innerHTML = rpDotSVG(items, o);
        else { const pp = rpBarParts(items, o); tr.innerHTML = `<div class="bar-chart-wrap"><div class="bar-chart-grid">${pp.grid}</div><div class="bar-chart-bars">${pp.bars}</div></div>`; }
        tr.innerHTML += `<div style="margin-top:10px;font-size:0.72rem;color:var(--text-secondary);">إجمالي آخر 14 يوم: <b style="color:var(--text-primary)">${vals.reduce((a, c) => a + c, 0)}</b> مهمة</div>`;
        rpSyncToggles();
    }

    function rpRenderCategories() {
        const box = document.getElementById('categoryAnalysisContainer'); if (!box) return;
        const st = {};
        tasks.forEach(t => { const c = t.category || 'عام'; (st[c] = st[c] || { total: 0, comp: 0 }).total++; if (t.completed === true) st[c].comp++; });
        const cats = Object.keys(st).sort((a, b) => st[b].total - st[a].total);
        if (!cats.length) { box.innerHTML = '<div class="rp-empty">لا توجد مهام لتحليلها حالياً.</div>'; return; }
        box.innerHTML = '';
        cats.forEach((c, i) => {
            const pct = Math.round(st[c].comp / st[c].total * 100), col = RP_COLORS[i % RP_COLORS.length];
            const item = document.createElement('div');
            item.className = 'category-progress-item'; item.style.cursor = 'pointer'; item.title = 'عرض مهام ' + c;
            item.innerHTML = `<div class="cat-prog-header"><span><i class="rp-cat-dot" style="background:${col}"></i>${escapeHtml(c)}</span><span style="color:${col};">${pct}% (${st[c].comp}/${st[c].total})</span></div><div class="cat-prog-bar-bg"><div class="cat-prog-bar-fill" style="width:0%;background:${col};"></div></div>`;
            item.addEventListener('click', () => goToCategoryTasks(c));
            box.appendChild(item);
            setTimeout(() => { const f = item.querySelector('.cat-prog-bar-fill'); if (f) f.style.width = pct + '%'; }, 80);
        });
    }

    function rpRender() {
        [rpRenderGoal, rpRenderWeekdays, rpRenderInsights, rpRenderTasks, rpRenderQuran, rpRenderBadgesV2, rpSyncToggles].forEach(fn => { try { fn(); } catch (e) { } });
        try { const el = document.getElementById('adv-completed'); if (el) el.innerText = rpUniqueDone(); } catch (e) { }
        rpSwitchTab(window.__rpTab || localStorage.getItem('rp_tab') || 'overview');
    }

    function changeWeek(delta) {
        weekOffset += delta;
        if (weekOffset > 0) weekOffset = 0; // مينفعش نشوف أسبوع في المستقبل
        updateStatsUI();
    }

    function shortDayName(fullName) {
        const map = { 'الأحد': 'أحد', 'الاثنين': 'إثنين', 'الثلاثاء': 'ثلاثاء', 'الأربعاء': 'أربعاء', 'الخميس': 'خميس', 'الجمعة': 'جمعة', 'السبت': 'سبت' };
        return map[fullName] || fullName;
    }

    function renderWeeklyBarChart(weekData) {
        window.__rpWeek = weekData;
        const totalEl = document.getElementById('barChartTotal'), gridEl = document.getElementById('barChartGrid'), barsEl = document.getElementById('barChartBars'), dotsEl = document.getElementById('rpFocusDots');
        if (!totalEl || !gridEl || !barsEl) return;
        const goal = Math.max(1, dailyGoalMinutes || 60), past = weekData.filter(d => !d.isFuture);
        const totalMin = past.reduce((a, d) => a + (d.rawMins || 0), 0), hits = past.filter(d => d.mins >= goal).length;
        totalEl.innerHTML = `الإجمالي: <b style="color:var(--text-primary)">${rpFmtSec(totalMin)}</b> · متوسط اليوم: <b style="color:var(--text-primary)">${rpFmt(past.length ? totalMin / past.length : 0)}</b> · حققت الهدف <b style="color:var(--success)">${hits}</b> من ${past.length} أيام`;
        const items = weekData.map(d => ({ l: shortDayName(d.day), v: d.mins, hit: d.mins >= goal, today: d.isToday, future: d.isFuture, s: rpFmt(d.mins), tip: d.day + ': ' + (d.isFuture ? 'قادم' : rpFmtSec(d.rawMins)) }));
        const o = { goal: goal, steps: [15, 30, 60, 90, 120, 180, 240, 360, 480, 720], lbl: v => v === 0 ? '0' : (v >= 60 ? (Math.round(v / 6) / 10) + 'س' : v + 'د'), goalTxt: rpFmt(goal) };
        const mode = rpMode('focus'), pp = rpBarParts(items, o);
        gridEl.innerHTML = pp.grid; barsEl.innerHTML = pp.bars;
        gridEl.parentNode.style.display = mode === 'bars' ? '' : 'none';
        if (dotsEl) { dotsEl.style.display = mode === 'dots' ? '' : 'none'; dotsEl.innerHTML = mode === 'dots' ? rpDotSVG(items, o) : ''; }
        rpSyncToggles();
    }

    // =============================
    // 8. الملاحظات وإدارة التصنيفات
    // =============================
    let notePages = [];
    let currentNoteId = null;

    // لون خلفية تصدير الملاحظات كـ PDF (منفصل تمامًا عن لون التطبيق نفسه). كان قبل كده
    // ثابت على أبيض دايمًا جوه captureNoteContentCanvas؛ دلوقتي قابل للتغيير من المستخدم
    // (زرار 🖨️ خلفية PDF) أو من الذكاء الاصطناعي (set_pdf_background) ومحفوظ محليًا.
    let pdfBackgroundColor = localStorage.getItem('app_pdf_bg_color') || '#ffffff';

    // مقاس صفحة الـ PDF المخصص (طول × عرض بالسنتيمتر) لتصدير الملاحظات ودمجها.
    // null يعني "استخدم المقاس الافتراضي A4". القيمة بتتحفظ محليًا وبتفضل زي ما هي
    // لحد ما المستخدم يغيّرها من مودال "📐 مقاس PDF".
    let pdfCustomSizeCm = null;
    (function loadPdfCustomSize() {
        try {
            const saved = localStorage.getItem('app_pdf_custom_size_cm');
            if (saved) {
                const parsed = JSON.parse(saved);
                if (parsed && parsed.width > 0 && parsed.height > 0) pdfCustomSizeCm = parsed;
            }
        } catch (e) { pdfCustomSizeCm = null; }
    })();

    function initNotes() {
        const savedNotes = localStorage.getItem('app_note_pages');
        if (savedNotes) { notePages = JSON.parse(savedNotes); }
        if (notePages.length === 0) { addNewNotePage(); } 
        else { switchNotePage(notePages[0].id); renderNotesTabs(); }

        const editor = document.getElementById('currentNoteContent');
        if (editor) { editor.addEventListener('beforeinput', handleNoteBeforeInput); }

        const pdfBgPicker = document.getElementById('pdfBgColorPicker');
        if (pdfBgPicker) pdfBgPicker.value = pdfBackgroundColor;
    }

    