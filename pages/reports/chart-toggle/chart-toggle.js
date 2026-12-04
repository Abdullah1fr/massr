/* pages/reports/chart-toggle/chart-toggle.js — مبدّل الرسم (نقاط / أعمدة) */
// ===== مبدّل الرسم (نقاط / أعمدة) =====
    function rpMode(id) { try { return localStorage.getItem('rp_mode_' + id) === 'bars' ? 'bars' : 'dots'; } catch (e) { return 'dots'; } }
    function rpToggleMode(id, m) {
        try { localStorage.setItem('rp_mode_' + id, m); } catch (e) { }
        if (id === 'focus' && window.__rpWeek) renderWeeklyBarChart(window.__rpWeek); else if (id === 'tasks') rpRenderTasks(); else rpRenderQuran();
        rpSyncToggles();
    }
    function rpSyncToggles() {
        document.querySelectorAll('.rp-seg-slot').forEach(el => {
            const id = el.getAttribute('data-chart'), m = rpMode(id);
            el.innerHTML = `<span class="rp-seg"><button class="${m === 'dots' ? 'on' : ''}" onclick="rpToggleMode('${id}','dots')">● نقاط</button><button class="${m === 'bars' ? 'on' : ''}" onclick="rpToggleMode('${id}','bars')">▮ أعمدة</button></span>`;
        });
    }
    function rpFmtSec(min) {
        const t = Math.round((min || 0) * 60), h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60;
        return (h ? h + 'س ' : '') + (m ? m + 'د ' : '') + ((s || (!h && !m)) ? s + 'ث' : '');
    }
    function rpScale(items, o) {
        const need = Math.max.apply(null, items.map(i => i.v).concat([o.goal, 1])) / 4, last = o.steps[o.steps.length - 1];
        const step = o.steps.find(x => x >= need) || Math.ceil(need / last) * last;
        return { step: step, max: step * 4 };
    }
    function rpBarParts(items, o) {
        const sc = rpScale(items, o); let g = '';
        for (let i = 0; i <= 4; i++) { const b = i * 25; g += `<div class="bar-chart-grid-line" style="bottom:${b}%;"></div><div class="bar-chart-grid-label" style="bottom:${b}%;">${o.lbl(sc.step * i)}</div>`; }
        g += `<div class="rp-goal-line" style="bottom:${Math.min(100, o.goal / sc.max * 100)}%;"><span>الهدف ${o.goalTxt}</span></div>`;
        const bars = items.map(d => `<div class="bar-chart-col" title="${d.tip}">${d.v > 0 && !d.future ? `<div class="rp-bar-val">${d.s}</div>` : ''}<div class="bar-chart-bar ${d.today ? 'today' : ''} ${d.hit ? 'hit' : ''}" style="height:${Math.min(d.v / sc.max * 100, 100)}%;"></div><span class="bar-chart-day-label">${d.l}</span></div>`).join('');
        return { grid: g, bars: bars };
    }
    function rpDotSVG(items, o) {
        const sc = rpScale(items, o), W = 340, H = 205, pr = 36, pt = 24, pb = 26, ih = H - pt - pb, n = items.length, span = W - pr - 24;
        const X = i => W - pr - 10 - (n === 1 ? span / 2 : i * (span - 10) / (n - 1)), Y = v => pt + ih - Math.min(v, sc.max) / sc.max * ih;
        let h = `<svg class="rp-dots" viewBox="0 0 ${W} ${H}" role="img">`;
        for (let i = 0; i <= 4; i++) { const y = Y(sc.step * i); h += `<line class="rpd-grid" x1="6" x2="${W - pr}" y1="${y}" y2="${y}"/><text class="rpd-lbl" x="${W - pr + 5}" y="${y + 3}">${o.lbl(sc.step * i)}</text>`; }
        const gy = Y(o.goal); h += `<line class="rpd-goal" x1="6" x2="${W - pr}" y1="${gy}" y2="${gy}"/><text class="rpd-lbl" x="8" y="${gy - 4}" style="fill:var(--warning)">الهدف ${o.goalTxt}</text>`;
        const pts = items.map((d, i) => d.future ? null : X(i) + ',' + Y(d.v)).filter(Boolean);
        if (pts.length > 1) h += `<polyline class="rpd-line" points="${pts.join(' ')}"/>`;
        items.forEach((d, i) => {
            const x = X(i), y = Y(d.v);
            h += `<g><title>${d.tip}</title>`;
            if (d.future) h += `<circle class="rpd-future" cx="${x}" cy="${Y(0)}" r="3.5"/>`;
            else if (d.v <= 0) h += `<circle class="rpd-zero" cx="${x}" cy="${y}" r="3.5"/>`;
            else { if (d.today) h += `<circle class="rpd-ring" cx="${x}" cy="${y}" r="9"/>`; h += `<circle class="${d.hit ? 'rpd-hit' : 'rpd-pt'}" cx="${x}" cy="${y}" r="5.5"/><text class="rpd-val" x="${x}" y="${y - 11}" text-anchor="middle">${d.s}</text>`; }
            h += `<text class="rpd-lbl" x="${x}" y="${H - 8}" text-anchor="middle">${d.l}</text></g>`;
        });
        return h + '</svg>';
    }

    function rpRenderQuran() {
        const box = document.getElementById('rpQuranMain'), tr = document.getElementById('rpQuranTrend'); if (!box) return; try { RP_AYAH_GOAL = rpGoalNow(); } catch (e) { }
        const q = rpQuranStats(), pct = Math.round(q.total / 6236 * 10000) / 100, wpct = Math.round(q.words / RP_QURAN_WORDS * 10000) / 100, sk = rpSpeedKey();
        const l = q.last && q.last.surah ? `${rpSurahName(q.last.surah)} · آية ${q.last.ayahNumberInSurah || q.last.ayah || ''}` : '—';
        const has = !!(q.last && q.last.surah); let ct = null;
        const menuRows = Object.keys(RP_SPEEDS).map(k => `<button onclick="rpSetSpeed('${k}')" style="display:flex;justify-content:space-between;align-items:center;width:100%;gap:10px;padding:10px 12px;border:0;border-radius:8px;background:${k === sk ? 'var(--input-bg)' : 'transparent'};color:var(--text-primary);font-size:.78rem;font-weight:${k === sk ? 900 : 700};text-align:right;cursor:pointer;"><span>${RP_SPEEDS[k][0]} · ${RP_SPEEDS[k][1]} كلمة/ثانية</span><span style="color:var(--accent)">${k === sk ? '✓' : ''}</span></button>`).join('');
        const calAvg = rpCalAvg(), calRow = calAvg ? `<button onclick="rpSetSpeed('cal');rpQMenuClose()" style="display:flex;justify-content:space-between;align-items:center;width:100%;gap:10px;padding:10px 12px;border:0;border-radius:8px;background:${sk === 'cal' ? 'var(--input-bg)' : 'transparent'};color:var(--text-primary);font-size:.78rem;font-weight:${sk === 'cal' ? 900 : 700};text-align:right;cursor:pointer;"><span>📏 سرعتك المقاسة · ${calAvg.toFixed(2)} كلمة/ثانية</span><span style="color:var(--accent)">${sk === 'cal' ? '✓' : ''}</span></button>` : '';
        const itemCss = 'display:block;width:100%;padding:10px 12px;border:0;border-radius:8px;background:transparent;color:var(--text-primary);font-size:.78rem;font-weight:800;text-align:right;cursor:pointer;';
        const extraRows = `<button onclick="rpCalOpen()" style="${itemCss}">⏱️ حساب متوسط سرعتي (4 آيات)</button>` + (quranLastRead ? `<button onclick="rpQMenuClose();rpBaseEditToggle2()" style="${itemCss}">👁️ احسب تقدمي من علامة العين</button>` : '');
        const menuHtml = `<div id="rpQuranMenuWrap" style="position:relative;z-index:5;display:flex;align-items:center;gap:8px;margin-bottom:12px;"><button id="rpCalBtnMain" class="btn btn-secondary" onclick="rpCalOpen()" style="padding:8px 12px;font-size:.74rem;font-weight:900;border-radius:10px;">⏱️ حساب متوسط سرعة قراءتي</button><span style="font-size:.66rem;color:var(--text-secondary);font-weight:800;">${calAvg ? 'سرعتك: ' + ((parseFloat(localStorage.getItem('rp_read_calw')) || 0).toFixed(2)) + ' كلمة/ث' : 'لسه ما اتقاسش'}</span><button id="rpQuranMenuBtn" onclick="rpQMenuToggle(event)" aria-label="خيارات القراءة" style="margin-inline-start:auto;width:34px;height:34px;border-radius:10px;border:1px solid var(--card-border);background:var(--input-bg);color:var(--text-primary);font-size:1.25rem;font-weight:900;line-height:1;cursor:pointer;">⋮</button><div id="rpQMenu" style="display:none;position:absolute;top:40px;left:0;min-width:235px;background:var(--card-bg);border:1px solid var(--card-border);border-radius:12px;padding:6px;box-shadow:0 10px 30px rgba(0,0,0,.35);"><div style="font-size:.66rem;color:var(--text-secondary);font-weight:800;padding:6px 12px 4px;">خيارات القراءة</div>${extraRows}<button onclick="rpQMenuClose();rpSetAyahGoal()" style="${itemCss}">🎯 هدفي اليومي (${RP_AYAH_GOAL} آية)</button></div></div>`;
        box.style.position = 'relative';
        box.innerHTML = menuHtml + (calAvg ? '' : '<div style="background:var(--accent-glow);border:1px solid var(--accent);border-radius:12px;padding:12px;margin:0 0 12px;font-size:.78rem;line-height:1.9;">⏱️ <b>احسب سرعة قراءتك</b> (دقيقة واحدة) عشان تقدمك يتحسب أوتوماتيك.<button class="btn" style="width:100%;margin-top:8px;font-size:.78rem;" onclick="rpCalOpen()">▶ ابدأ</button></div>') + rpBaseBanner(q) + `<div class="rp-goal"><div class="rp-ring" style="--p:${Math.min(100, pct)}"><span>${pct.toFixed(2)}%</span></div><div><div class="rp-goal-title">📖 تقدمك في المصحف</div><div class="rp-goal-sub">قرأت <b>${q.total}</b> آية مختلفة من 6236<br>بالكلمات: <b>${q.words.toLocaleString('en-US')}</b> من ≈${RP_QURAN_WORDS.toLocaleString('en-US')} (${wpct.toFixed(2)}%)<br>فتحت <b>${q.surahs}</b> سورة من 114${q.full !== null ? ' · أكملت <b>' + q.full + '</b>' : ''}<br>آخر قراءة: <b>${escapeHtml(l)}</b></div></div></div>
            <div class="rp-facts" style="margin-top:14px;grid-template-columns:repeat(2,1fr)"><div class="rp-fact"><b>${q.today}</b><small>آيات النهاردة · ${q.wToday} كلمة</small></div><div class="rp-fact"><b>${rpFmtSec(q.secToday / 60)}</b><small>وقت القراءة الفعلي النهاردة</small></div><div class="rp-fact"><b>${q.w7}</b><small>آيات آخر 7 أيام · ${rpFmtSec(q.sec7 / 60)}</small></div><div class="rp-fact"><b>${q.marks}</b><small>علامات وملاحظات (${q.bm}+${q.nt})</small></div></div>
            <div style="display:flex;gap:8px;"><button class="btn" style="flex:1" onclick="rpGoQuran('continue')">${has ? '▶️ أكمل القراءة' + ((ct = rpContTarget()) ? ' · ' + escapeHtml(rpSurahName(ct.s)) + ' ' + ct.a : '') : '📖 ابدأ القراءة'}</button><button class="btn btn-secondary" style="flex:1" onclick="rpGoQuran('mushaf')">📖 فتح المصحف</button></div>
            <details style="margin-top:12px;font-size:.66rem;color:var(--text-secondary);line-height:1.8;"><summary style="cursor:pointer;font-weight:800;">إزاي بيتحسب التقدم؟</summary>
            <div style="margin-top:6px;">• <b>سرعتك:</b> بتقرأ 4 آيات مختلفة مرة واحدة، والتتبع بيتظبط على سرعتك. من غير القياس ده العدّ مش بيشتغل، وتقدر تعيده من ⋮.<br>• الآية بتتحسب مقروءة لما تبان على الشاشة وتقعد عليها 75% من وقت قراءتها تقريبًا (على سرعتك)، ووقت كل آية بيتحسب من حروفها والمدود فيها مش من عدد كلماتها بس، وكل الآيات الظاهرة بتتحسب <b>واحدة ورا واحدة من فوق لتحت</b>.<br>• لو عدّيت على آية وقعدت عليها وقت معقول وكملت لللي بعدها، بتتحسب برضه.<br>• الآية اللي مغطيها حاجة (قايمة، نافذة، تفسير مفتوح) أو التطبيق في الخلفية أو الشاشة مقفولة مش بتتحسب، ولو سبت الشاشة 75 ثانية من غير لمس العدّ بيقف.<br>• <b>آخر قراءة</b> (علامة العين 👁️) بتتحرك لوحدها لآخر آية خلصتها، و"أكمل القراءة" بتفتح على الآية اللي بعدها.<br>• النسبة بخانتين عشريتين، والآيات المختلفة بس هي اللي بتزود التقدم الكلي، أما "آيات النهاردة" فبتعد أي آية قرأتها النهاردة.<br>• "وقت القراءة الفعلي" هو الوقت اللي اتحسب فعلًا على آيات لسه ما اتقرتش النهاردة.<br><button class="btn btn-secondary" style="width:100%;margin-top:10px;font-size:.68rem;" onclick="rpResetQuranLog()">🗑️ إعادة ضبط سجل القراءة </button></div></details>`;
        try { rpRenderQuranExtra(q); } catch (e) { }
        if (!tr) return;
        const days = [], tk = getDateKey(new Date());
        for (let i = 13; i >= 0; i--) { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i); days.push({ d: d, k: getDateKey(d) }); }
        const items = days.map(x => { const v = q.days[x.k] || 0; return { l: x.d.getDate(), v: v, hit: v >= RP_AYAH_GOAL, today: x.k === tk, future: false, s: String(v), tip: `${x.d.getDate()}/${x.d.getMonth() + 1}: ${v} آية` }; });
        const o = { goal: RP_AYAH_GOAL, steps: [5, 10, 20, 40, 80, 160, 320, 640], lbl: v => String(v), goalTxt: RP_AYAH_GOAL + ' آية' };
        if (items.every(i => !i.v)) { tr.innerHTML = '<div class="rp-empty">لسه مفيش قراءة مسجلة في آخر أسبوعين</div>'; rpSyncToggles(); return; }
        if (rpMode('quran') === 'dots') tr.innerHTML = rpDotSVG(items, o);
        else { const pp = rpBarParts(items, o); tr.innerHTML = `<div class="bar-chart-wrap"><div class="bar-chart-grid">${pp.grid}</div><div class="bar-chart-bars">${pp.bars}</div></div>`; }
        rpSyncToggles();
    }

    