/* pages/reports/stats/stats.js — 7. دمج تحديث الإحصائيات (الوظيفة المجمعة) */
// =============================
    // 7. دمج تحديث الإحصائيات (الوظيفة المجمعة)
    // =============================
    function showToast(message) {
        let toast = document.getElementById('appToast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'appToast';
            toast.style.cssText = 'position:fixed; bottom:80px; left:50%; transform:translateX(-50%); background:var(--card-bg); color:var(--text-primary); border:1px solid var(--accent); padding:10px 16px; border-radius:12px; font-size:0.8rem; font-weight:700; z-index:5000; box-shadow:0 5px 20px rgba(0,0,0,0.3); transition: opacity 0.3s; pointer-events:none;';
            document.body.appendChild(toast);
        }
        toast.innerText = message;
        toast.style.opacity = '1';
        clearTimeout(toast.hideTimer);
        toast.hideTimer = setTimeout(() => { toast.style.opacity = '0'; }, 2500);
    }

    // ملخص الفترة: اليوم / 7 أيام / 30 يوم / الكل، مع مقارنة بالفترة اللي قبلها
    window.__periodDays = window.__periodDays === undefined ? 7 : window.__periodDays;
    function periodStats(days, offsetDays) {
        const today = new Date(); today.setHours(0, 0, 0, 0);
        let first = null;
        Object.keys(dailyFocusHistory).forEach(k => { if (!first || k < first) first = k; });
        completedHistory.forEach(e => { if (e && e.date) { const k = getDateKey(new Date(e.date)); if (!first || k < first) first = k; } });
        let n = days;
        if (!days) { n = first ? Math.max(1, Math.round((today - new Date(first + 'T00:00:00')) / 86400000) + 1) : 1; }
        const keys = [];
        for (let i = 0; i < n; i++) { const d = new Date(today); d.setDate(today.getDate() - i - (offsetDays || 0)); keys.push(getDateKey(d)); }
        const set = new Set(keys), todayKey = getDateKey(today);
        let focusSec = 0, best = { sec: 0, key: '' }, active = 0;
        keys.forEach(k => { const s = (k === todayKey) ? todayFocusSeconds : (dailyFocusHistory[k] || 0); focusSec += s; if (s > 0) active++; if (s > best.sec) best = { sec: s, key: k }; });
        const seen = new Set(); let tasksDone = 0;
        completedHistory.forEach(e => { if (!e || !e.date) return; const k = getDateKey(new Date(e.date)); if (!set.has(k)) return; const u = (e.taskId != null ? e.taskId : (e.title || e.id)) + '|' + k; if (seen.has(u)) return; seen.add(u); tasksDone++; });
        return { days: n, focusMin: Math.round(focusSec / 60), tasks: tasksDone, active, best, avg: Math.round(focusSec / 60 / n) };
    }
    function setPeriodDays(d) { window.__periodDays = d; renderPeriodSummary(); }
    function renderPeriodSummary() {
        const body = document.getElementById('periodSummaryBody'), chips = document.getElementById('periodChips');
        if (!body || !chips) return;
        const opts = [[1, 'اليوم'], [7, '7 أيام'], [30, '30 يوم'], [0, 'الكل']];
        chips.innerHTML = opts.map(o => `<button class="btn ${window.__periodDays === o[0] ? '' : 'btn-secondary'}" style="padding:4px 10px; font-size:0.7rem;" onclick="setPeriodDays(${o[0]})">${o[1]}</button>`).join('');
        const cur = periodStats(window.__periodDays, 0), prev = window.__periodDays ? periodStats(window.__periodDays, window.__periodDays) : null;
        const delta = (a, b) => { if (!prev) return ''; if (!b) return a ? '<div style="font-size:0.62rem;color:var(--info);">جديد</div>' : ''; const p = Math.round((a - b) / b * 100); return `<div style="font-size:0.62rem;color:${p >= 0 ? 'var(--success)' : 'var(--warning)'};">${p >= 0 ? '▲' : '▼'} ${Math.abs(p)}% عن الفترة اللي قبلها</div>`; };
        const fmt = m => m >= 60 ? Math.floor(m / 60) + 'س ' + (m % 60) + 'د' : m + 'د';
        const bestTxt = cur.best.sec > 0 ? (() => { const d = new Date(cur.best.key + 'T00:00:00'); return `${d.getDate()} ${HEATMAP_MONTH_NAMES[d.getMonth()]} (${fmt(Math.round(cur.best.sec / 60))})`; })() : '—';
        body.innerHTML = `<div class="pro-stats-grid">
            <div class="pro-stat-card"><div class="stat-icon-pro">⏱️</div><div class="stat-value-pro">${fmt(cur.focusMin)}</div><div class="stat-label-pro">وقت التركيز</div>${delta(cur.focusMin, prev && prev.focusMin)}</div>
            <div class="pro-stat-card"><div class="stat-icon-pro">✅</div><div class="stat-value-pro">${cur.tasks}</div><div class="stat-label-pro">مهام منجزة</div>${delta(cur.tasks, prev && prev.tasks)}</div>
            <div class="pro-stat-card"><div class="stat-icon-pro">📅</div><div class="stat-value-pro">${cur.active}/${cur.days}</div><div class="stat-label-pro">أيام نشطة</div></div>
            <div class="pro-stat-card"><div class="stat-icon-pro">📊</div><div class="stat-value-pro">${fmt(cur.avg)}</div><div class="stat-label-pro">متوسط التركيز يوميًا</div></div>
        </div>
        <div style="margin-top:10px;font-size:0.75rem;color:var(--text-secondary);">🌟 أفضل يوم: <b>${bestTxt}</b></div>
        <button class="btn btn-secondary" style="margin-top:10px;width:100%;" onclick="sharePeriodSummary()">📤 شارك ملخصي</button>`;
    }
    function sharePeriodSummary() {
        const c = periodStats(window.__periodDays, 0), label = { 1: 'اليوم', 7: 'آخر 7 أيام', 30: 'آخر 30 يوم', 0: 'كل الوقت' }[window.__periodDays];
        const text = `📊 ملخصي على "سأنجزها" (${label}):\n⏱️ تركيز ${c.focusMin} دقيقة\n✅ ${c.tasks} مهمة منجزة\n📅 ${c.active} يوم نشط\n🔥 سلسلة ${currentStreak} يوم` + (window.spRankLine ? (window.spRankLine() || '') : '');
        if (navigator.share) navigator.share({ text }).catch(() => { }); else { try { navigator.clipboard.writeText(text); showToast('اتنسخ الملخص ✅'); } catch (e) { showToast(text); } }
    }

    function updateStatsUI() {
        // تحديث أرقام الجلسات البسيطة
        const safeSetText = (id, text) => { const el = document.getElementById(id); if(el) el.innerText = text; };
        safeSetText('sessionCount', sessionCount);
        safeSetText('todayFocusMinutes', todayFocusMinutes);
        safeSetText('currentStreak', currentStreak);

        updateGoalProgressUI();
        renderYearHeatmap();
        try { renderPeriodSummary(); if (window.spReportFriendsRender) window.spReportFriendsRender(); } catch (e) { }

        // الحسابات الرئيسية من قائمة المهام المباشرة (بدون قراءة localStorage مرة أخرى)
        const totalTasks = tasks.length;
        const completedTasks = tasks.filter(t => t.completed === true).length;
        const completionRate = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

        // تحديث لوحة التقارير الاحترافية
        safeSetText('adv-completed', completedTasks);
        safeSetText('adv-focus', Math.round(Object.keys(dailyFocusHistory).reduce((a, k) => a + (dailyFocusHistory[k] || 0), 0) / 60));
        safeSetText('adv-rate', completionRate + '%');
        safeSetText('adv-streak', currentStreak);

        // النصائح الذكية
        const insightText = document.getElementById('smartInsightText');
        const insightContainer = document.getElementById('smartInsightContainer');
        const insightIcon = document.getElementById('smartInsightIcon');
        
        if (insightText && insightContainer && insightIcon) {
            const rateForTier = totalTasks === 0 ? 0 : completionRate;
            const tiers = [
                { min: 100, icon: '🏆', color: 'var(--success)', bg: 'rgba(34, 197, 94, 0.1)',
                  text: () => `<strong>أداء مثالي:</strong> لقد أنجزت جميع مهامك بنسبة 100%. خذ قسطاً من الراحة الآن!` },
                { min: 80, icon: '🏅', color: '#eab308', bg: 'rgba(234, 179, 8, 0.12)',
                  text: (c, r) => `<strong>اقتربت من القمة:</strong> أنجزت ${c} مهام بنجاح بنسبة (${r}٪). خطوة أخيرة تفصلك عن الإنجاز الكامل.` },
                { min: 60, icon: '⚡', color: '#9333ea', bg: 'rgba(147, 51, 234, 0.12)',
                  text: (c, r) => `<strong>أداء قوي:</strong> أنجزت ${c} مهام بنجاح بنسبة (${r}٪). القمة على مرمى حجر.` },
                { min: 40, icon: '🔥', color: '#ea580c', bg: 'rgba(234, 88, 12, 0.12)',
                  text: (c, r) => `<strong>تقدم ملحوظ:</strong> أنجزت ${c} مهام بنجاح بنسبة (${r}٪). واصل بنفس الحماس.` },
                { min: 20, icon: '🌟', color: '#c2410c', bg: 'rgba(194, 65, 12, 0.12)',
                  text: (c, r) => `<strong>أحسنت:</strong> لقد أتممت ${c} مهام بنجاح بنسبة (${r}٪). استمر يا بطل.` },
                { min: 1, icon: '🚀', color: 'var(--info)', bg: 'rgba(59, 130, 246, 0.1)',
                  text: (c, r) => `<strong>مؤشر جودة العمل:</strong> أنجزت ${c} مهام بنجاح بنسبة (${r}٪). استمر في هذا الزخم.` },
                { min: 0, icon: '🎯', color: 'var(--warning)', bg: 'rgba(245, 158, 11, 0.1)',
                  text: () => '<strong>ابدأ يومك:</strong> لم تنجز أي مهام بعد. استخدم المؤقت للبدء بأول مهمة.' }
            ];

            const tier = tiers.find(t => rateForTier >= t.min) || tiers[tiers.length - 1];

            insightContainer.style.borderColor = tier.color;
            insightContainer.style.background = tier.bg;
            insightIcon.innerText = tier.icon;
            insightText.innerHTML = tier.text(completedTasks, completionRate);
        }

        // تحليل التصنيفات (دالة منظمة جديدة)
        try { rpRenderCategories(); } catch (e) { }

        // رسم مسار الأسبوع
        const days = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
        const currentDayIndex = new Date().getDay();
        const weekContainer = document.getElementById('weekPathContainer');
        
        const todayMidnight = new Date();
        todayMidnight.setHours(0, 0, 0, 0);

        // بداية الأسبوع الحالي (الأحد)، ثم نزيحها حسب weekOffset لعرض أسابيع سابقة
        const baseStartOfWeek = new Date(todayMidnight);
        baseStartOfWeek.setDate(todayMidnight.getDate() - currentDayIndex);
        const startOfWeek = new Date(baseStartOfWeek);
        startOfWeek.setDate(baseStartOfWeek.getDate() + (weekOffset * 7));

        let weekData = [];
        for(let i = 0; i < 7; i++) {
            const dayDate = new Date(startOfWeek);
            dayDate.setDate(startOfWeek.getDate() + i);
            const dayMidnight = new Date(dayDate);
            dayMidnight.setHours(0, 0, 0, 0);
            // "اليوم" بيتحدد بمقارنة التاريخ الفعلي، مش بالإزاحة، عشان يفضل صحيح مهما اتنقلنا بين الأسابيع
            let isToday = (dayMidnight.getTime() === todayMidnight.getTime());
            let isFuture = dayMidnight.getTime() > todayMidnight.getTime();
            // rawMins: قيمة دقيقة فعلية (تشمل الكسور) مأخوذة من سجل إنجاز ذلك اليوم الحقيقي
            const daySeconds = isToday ? todayFocusSeconds : (dailyFocusHistory[getDateKey(dayDate)] || 0);
            let rawMins = isFuture ? 0 : (daySeconds / 60);
            let mins = Math.round(rawMins);
            weekData.push({ day: days[i], mins: mins, rawMins: rawMins, isToday: isToday, isFuture: isFuture });
        }

        // تحديث تسمية الأسبوع المعروض وزرار "التالي" (ما ينفعش نتخطى الأسبوع الحالي)
        const rangeLabel = document.getElementById('weekRangeLabel');
        const nextBtn = document.getElementById('weekNextBtn');
        if (rangeLabel) {
            const endOfWeek = new Date(startOfWeek);
            endOfWeek.setDate(startOfWeek.getDate() + 6);
            const fmt = (d) => `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}`;
            rangeLabel.innerText = weekOffset === 0 ? `الأسبوع الحالي (${fmt(startOfWeek)} - ${fmt(endOfWeek)})` : `${fmt(startOfWeek)} - ${fmt(endOfWeek)}`;
        }
        if (nextBtn) {
            nextBtn.disabled = (weekOffset >= 0);
            nextBtn.style.opacity = (weekOffset >= 0) ? '0.4' : '1';
            nextBtn.style.cursor = (weekOffset >= 0) ? 'not-allowed' : 'pointer';
        }

        if (weekContainer) {
            const gl = Math.max(1, dailyGoalMinutes || 60);
            weekContainer.innerHTML = weekData.map(item => {
                const pct = Math.min(100, Math.round(item.mins / gl * 100)), hit = item.mins >= gl;
                let cls = 'status-past', txt = '— لا تركيز';
                if (item.isFuture) { cls = 'status-future'; txt = '🔒 قادم'; }
                else if (hit) { cls = 'status-past'; txt = '🏆 حققت الهدف'; }
                else if (item.mins > 0) { cls = 'status-today'; txt = '⏳ ' + pct + '% من الهدف'; }
                else if (item.isToday) { cls = 'status-today'; txt = '📍 ابدأ دلوقتي'; }
                return `<div class="day-card ${item.isToday ? 'active' : ''}"><span class="day-name">${item.day}</span><span class="day-mins">${item.isFuture ? '—' : rpFmt(item.mins)}</span><div class="day-prog ${hit ? 'hit' : ''}"><i style="width:${item.isFuture ? 0 : pct}%"></i></div><span class="day-status ${cls}">${txt}</span></div>`;
            }).join('');
        }

        // رسم بياني: توزيع وقت التركيز (أعمدة أسبوعية زي التصميم المطلوب)
        renderWeeklyBarChart(weekData);
        renderWeeklyComparison();
        renderBadges();
        try { rpRender(); } catch (e) { }
    }

    