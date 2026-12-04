/* pages/reports/tour/tour.js — جولة تعليمية في التقارير: إيد بتضغط وتشرح (محرك تتبع حيّ: بيمشي مع السكرول والريسايز) */
// ===== جولة تعليمية في التقارير: إيد بتضغط وتشرح (محرك تتبع حيّ: بيمشي مع السكرول والريسايز) =====
    const RP_TOUR = [
        { sel: '#rpTabs [data-rp="overview"]', act: () => rpSwitchTab('overview'), msg: '🏠 <b>نظرة عامة</b><br>كل حاجة مهمة في مكان واحد: حلقات يومك وتحليل أسبوعك.' },
        { sel: '#rpGoalCard', pre: () => rpSwitchTab('overview'), msg: '🎯 <b>حلقات اليوم</b><br>التركيز والمهام والقرآن. كل حلقة بتتملي لما توصل لهدفك النهاردة.' },
        { sel: '#rpTabs [data-rp="focus"]', act: () => rpSwitchTab('focus'), msg: '⏱️ <b>التركيز</b><br>توزيع وقتك، ومسار أسبوعك، وأنهي يوم بتركز فيه أكتر.' },
        { sel: '#section-analytics [data-rp-pane="focus"] .rp-seg-slot', pre: () => rpSwitchTab('focus'), msg: '● <b>نقاط / ▮ أعمدة</b><br>من هنا بتبدّل شكل الرسم. النقاط هي الأدق وهي الافتراضية.' },
        { sel: '#rpTabs [data-rp="tasks"]', act: () => rpSwitchTab('tasks'), msg: '✅ <b>المهام</b><br>اللي أنجزته، والتصنيفات، ومعدل إنجازك.' },
        { sel: '#rpTabs [data-rp="quran"]', act: () => rpSwitchTab('quran'), msg: '📖 <b>القرآن</b><br>تقدمك في المصحف بيتحسب لوحده وإنت بتقرأ: آيات، كلمات، ووقت قراءة فعلي.' },
        { sel: '#rpQSub', pre: () => { rpSwitchTab('quran'); rpQSub('progress'); }, msg: '🕌 <b>أقسام القرآن</b><br>من كلمة القرآن بتطلع 4 أسهم لـ4 أقسام: تقدمك، الهدف والختمة، التقارير، الأجزاء والسور. القسم الشغال ملوّن والباقي خافت، وكل زرار بيفتح قسمه.' },
        { sel: '#rpCalBtnMain', pre: () => { rpSwitchTab('quran'); rpQSub('progress'); }, msg: '⏱️ <b>حساب متوسط سرعة قراءتك</b><br>بتقرا 4 آيات مختلفة (قصيرة وطويلة وفيها مد) وبيطلع متوسط سرعتك الحقيقية، وعلى أساسه بيتحدد وقت كل آية. لازم تحسبها مرة قبل ما التتبع يشتغل، وتقدر تعيدها في أي وقت من ⋮.' },
        { sel: '#rpTabs [data-rp="achv"]', act: () => rpSwitchTab('achv'), msg: '🏅 <b>الإنجازات</b><br>شارات متدرجة (برونزي لحد أسطوري) ومستوى عام بيترقى كل ما تنجز أكتر.' },
        { msg: '🚀 <b>كده عرفت كل حاجة!</b><br>تقدر تعيد الجولة أي وقت من زرار 🧭 جولة فوق.' }
    ];
    const rpT = { ov: null, tok: 0, i: 0, raf: 0, sel: null, el: null, r: null, cur: null, from: null, t0: 0, dur: 1, hCur: null, hFrom: null, hT0: 0, hDur: 1, tip: null, rad: 12, safe: { t: 12, b: 12 }, key: '', bubOn: false, scrollId: 0, sb: null };
    const rptVW = () => (window.visualViewport ? visualViewport.width : document.documentElement.clientWidth);
    const rptOX = () => (window.visualViewport ? visualViewport.offsetLeft : 0);
    const rptVH = () => (window.visualViewport ? visualViewport.height : window.innerHeight);
    const rpSleep = ms => new Promise(r => setTimeout(r, ms));
    const rptClamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const rptEase = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    const rptVis = el => !!(el && el.isConnected && el.getClientRects().length);
    function rpTourDone() { try { return localStorage.getItem('rp_tour_done2') === '1'; } catch (e) { return true; } }
    function rpTourMaybe() {
        if (rpTourDone() || rpT.ov) return;
        if (window.__onbPending && window.__onbPending()) return;
        setTimeout(() => { const s = document.getElementById('section-analytics'); if (s && s.classList.contains('active') && !rpT.ov && !rpTourDone()) rpTourStart(); }, 700);
    }
    // مساحة الشاشة الآمنة (بعيد عن أي شريط ثابت فوق أو تحت)
    function rptInsets() {
        const vw = rptVW(), vh = rptVH(); let t = 12, b = 12;
        const probe = y => {
            let best = null;
            try {
                document.elementsFromPoint(vw / 2, y).forEach(n => {
                    if (rpT.ov && rpT.ov.contains(n)) return;
                    for (let p = n; p && p !== document.documentElement && p !== document.body; p = p.parentElement) {
                        const cs = getComputedStyle(p);
                        if (cs.position === 'fixed' || cs.position === 'sticky') { const r = p.getBoundingClientRect(); if (r.width > vw * .5 && r.height < vh * .4) best = r; break; }
                    }
                });
            } catch (e) { }
            return best;
        };
        const top = probe(2), bot = probe(vh - 2);
        if (top && top.top <= 2) t = Math.max(t, top.bottom + 8);
        if (bot && bot.bottom >= vh - 2) b = Math.max(b, vh - bot.top + 8);
        return { t: t, b: b };
    }
    function rptScrollParent(el, axis) {
        for (let p = el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
            const cs = getComputedStyle(p), ov = axis === 'y' ? cs.overflowY : cs.overflowX;
            if (/(auto|scroll)/.test(ov) && (axis === 'y' ? p.scrollHeight > p.clientHeight + 1 : p.scrollWidth > p.clientWidth + 1)) return p;
        }
        return axis === 'y' ? (document.scrollingElement || document.documentElement) : null;
    }
    function rptInFixed(el) { for (let p = el; p && p !== document.documentElement; p = p.parentElement) { if (getComputedStyle(p).position === 'fixed') return true; } return false; }
    function rptAnimScroll(sy, dy, sx, dx, dur) {
        const T = rpT, id = ++T.scrollId;
        return new Promise(res => {
            const t0 = performance.now(), y0 = sy ? sy.scrollTop : 0, x0 = sx ? sx.scrollLeft : 0;
            (function f(now) {
                if (id !== T.scrollId || !T.ov) return res();
                const p = Math.min(1, (now - t0) / dur), e = rptEase(p);
                if (sy && dy) sy.scrollTop = y0 + dy * e;
                if (sx && dx) sx.scrollLeft = x0 + dx * e;
                if (p < 1) requestAnimationFrame(f); else res();
            })(t0);
        });
    }
    // يحرّك الصفحة لحد ما العنصر + الفقاعة يبقوا ظاهرين كاملين
    function rptReveal(el, bub) {
        const T = rpT; T.safe = rptInsets();
        const vh = rptVH(), st = T.safe.t, sb = vh - T.safe.b, uh = sb - st, gap = 16, bh = bub.offsetHeight;
        const r = el.getBoundingClientRect(); let dy = 0, dx = 0;
        if (!rptInFixed(el)) {
            const total = r.height + gap + bh;
            if (total <= uh - 8) {
                const below = r.top >= st + 4 && r.bottom + gap + bh <= sb - 4, above = r.top - gap - bh >= st + 4 && r.bottom <= sb - 4;
                if (!below && !above) dy = r.top - (st + (uh - total) / 2);
            } else if (Math.abs(r.top - (st + 8)) > 6) dy = r.top - (st + 8);
        }
        const sx = rptScrollParent(el, 'x');
        if (sx) { const pr = sx.getBoundingClientRect(); if (r.left < pr.left + 8 || r.right > pr.right - 8) dx = (r.left + r.width / 2) - (pr.left + pr.width / 2); }
        const sy = dy ? rptScrollParent(el, 'y') : null;
        if (!dy && !dx) return Promise.resolve();
        return rptAnimScroll(sy, dy, sx, dx, Math.min(380, 160 + Math.abs(dy) * .25));
    }
    function rptFocus(sel, dur, hdur) {
        const T = rpT, now = performance.now();
        T.sel = sel || null; T.el = sel ? document.querySelector(sel) : null; if (!sel) T.r = null;
        T.rad = T.el ? (parseFloat(getComputedStyle(T.el).borderTopLeftRadius) || 0) : 0;
        T.from = T.cur ? { x: T.cur.x, y: T.cur.y, w: T.cur.w, h: T.cur.h } : null; T.t0 = now; T.dur = dur;
        T.hFrom = T.hCur ? { x: T.hCur.x, y: T.hCur.y } : null; T.hT0 = now; T.hDur = hdur;
        T.ov.querySelector('.rpt-spot').classList.toggle('empty', !sel);
    }
    // مكان الفقاعة: تحت العنصر، أو فوقه، أو فوق/تحت الشاشة لو العنصر كبير
    function rptPlace(r, force) {
        const T = rpT; if (!T.ov) return;
        const bub = T.ov.querySelector('.rpt-bub'), arr = bub.querySelector('.rpt-arr'), vw = rptVW(), vh = rptVH();
        const bw = Math.min(400, vw - 24), bh = bub.offsetHeight;
        const key = [r ? Math.round(r.left) + ',' + Math.round(r.top) + ',' + Math.round(r.width) + ',' + Math.round(r.height) : 'x', vw, vh, bh, T.safe.t, T.safe.b].join('|');
        if (!force && key === T.key) return; T.key = key;
        const gap = 16, st = T.safe.t, sb = vh - T.safe.b; let top, left, mode = '', ax = 0;
        bub.style.width = bw + 'px';
        if (!r) { top = Math.max(st, (vh - bh) / 2); left = rptOX() + (vw - bw) / 2; }
        else {
            const ox = rptOX(), cx = r.left + r.width / 2; left = rptClamp(cx - bw / 2, ox + 12, ox + vw - bw - 12); ax = rptClamp(cx - left, 26, bw - 26);
            if (r.bottom + gap + bh <= sb) { top = r.bottom + gap; mode = 'top'; }
            else if (r.top - gap - bh >= st) { top = r.top - gap - bh; mode = 'bot'; }
            else top = (r.top + r.height / 2 < vh / 2) ? sb - bh - 8 : st + 8;
        }
        bub.style.left = Math.round(left) + 'px'; bub.style.top = Math.round(top) + 'px';
        arr.className = 'rpt-arr' + (mode ? ' ' + mode : ''); arr.style.left = Math.round(ax) + 'px';
    }
    function rptShow() {
        const T = rpT; if (!T.ov) return;
        T.bubOn = true; T.key = '';
        rptPlace(T.sel && rptVis(T.el) ? T.el.getBoundingClientRect() : null, true);
        T.ov.querySelector('.rpt-bub').classList.add('on');
    }
    function rptBuild(i, s) {
        const T = rpT, bub = T.ov.querySelector('.rpt-bub'), n = RP_TOUR.length, last = i === n - 1;
        bub.style.width = Math.min(400, rptVW() - 24) + 'px';
        bub.innerHTML = '<i class="rpt-arr"></i><div class="rpt-in"><div class="rpt-top"><span class="rpt-cnt" dir="ltr">' + (i + 1) + ' / ' + n + '</span><div class="rpt-dots">' +
            RP_TOUR.map((_, k) => '<i class="' + (k === i ? 'on' : k < i ? 'done' : '') + '"></i>').join('') + '</div></div><div class="rpt-msg">' + s.msg + '</div><div class="rpt-btns">' +
            (last ? '' : '<button class="btn btn-secondary rpt-skip" data-rpt="skip">تخطي</button>') +
            (i > 0 ? '<button class="btn btn-secondary rpt-prev" data-rpt="prev" aria-label="السابق">▶</button>' : '') +
            '<button class="btn rpt-next" data-rpt="next">' + (last ? 'يلا نبدأ 🚀' : 'التالي ◀') + '</button></div></div>';
        T.key = '';
    }
    // الحلقة الرئيسية: كل فريم بنقرا مكان العنصر الحقيقي ونحرّك العلامة واليد والفقاعة عليه
    function rptTick(now) {
        const T = rpT, ov = T.ov; if (!ov) return;
        T.raf = requestAnimationFrame(rptTick);
        const vw = rptVW(), vh = rptVH(), sp = ov.querySelector('.rpt-spot'), dim = ov.querySelector('.rpt-dim path'), hd = ov.querySelector('.rpt-hand');
        if (T.sel && (!T.el || !T.el.isConnected)) T.el = document.querySelector(T.sel);
        let r = null;
        if (T.sel) {
            if (T.el && T.el.getClientRects().length) { const b = T.el.getBoundingClientRect(); r = T.r = { left: b.left, top: b.top, right: b.right, bottom: b.bottom, width: b.width, height: b.height }; }
            else r = T.r;
        }
        const pd = 4; let g;
        if (r) { const ox = rptOX(), x0 = Math.max(ox + 4, r.left - pd), y0 = Math.max(4, r.top - pd), x1 = Math.min(ox + vw - 4, r.right + pd), y1 = Math.min(vh - 4, r.bottom + pd); g = { x: x0, y: y0, w: Math.max(0, x1 - x0), h: Math.max(0, y1 - y0) }; }
        else g = { x: rptOX() + vw / 2, y: vh * .42, w: 0, h: 0 };
        if (!T.cur) { T.cur = { x: g.x, y: g.y, w: g.w, h: g.h }; T.from = { x: g.x, y: g.y, w: g.w, h: g.h }; }
        const c = T.cur, f = T.from || g, e = rptEase(Math.min(1, (now - T.t0) / T.dur));
        c.x = f.x + (g.x - f.x) * e; c.y = f.y + (g.y - f.y) * e; c.w = f.w + (g.w - f.w) * e; c.h = f.h + (g.h - f.h) * e;
        const sk = c.x.toFixed(1) + ',' + c.y.toFixed(1) + ',' + c.w.toFixed(1) + ',' + c.h.toFixed(1) + ',' + ov.clientWidth + ',' + ov.clientHeight;
        if (sk !== T.sk) {
            T.sk = sk;
            const W = ov.clientWidth, H = ov.clientHeight, rr = Math.max(0, Math.min(T.rad + pd, c.h / 2, c.w / 2)), x = c.x, y = c.y, w = c.w, h = c.h;
            const hole = 'M' + (x + rr) + ' ' + y + 'H' + (x + w - rr) + 'A' + rr + ' ' + rr + ' 0 0 1 ' + (x + w) + ' ' + (y + rr) + 'V' + (y + h - rr) + 'A' + rr + ' ' + rr + ' 0 0 1 ' + (x + w - rr) + ' ' + (y + h) + 'H' + (x + rr) + 'A' + rr + ' ' + rr + ' 0 0 1 ' + x + ' ' + (y + h - rr) + 'V' + (y + rr) + 'A' + rr + ' ' + rr + ' 0 0 1 ' + (x + rr) + ' ' + y + 'Z';
            dim.setAttribute('d', 'M0 0H' + W + 'V' + H + 'H0Z' + hole);
            sp.style.left = (x - 3) + 'px'; sp.style.top = (y - 3) + 'px'; sp.style.width = (w + 6) + 'px'; sp.style.height = (h + 6) + 'px'; sp.style.borderRadius = (rr + 3) + 'px';
        }
        // اليد
        let hx = vw / 2, hy = vh + 70;
        if (r) {
            hx = rptClamp(r.left + r.width / 2, rptOX() + 20, rptOX() + vw - 20);
            hy = r.height <= 90 ? r.top + r.height * .72 : r.top + Math.min(r.height * .5, 70);
            hy = rptClamp(hy, T.safe.t, vh - 44);
        }
        if (!T.hCur) { T.hCur = { x: vw / 2, y: vh + 70 }; T.hFrom = { x: T.hCur.x, y: T.hCur.y }; }
        const hf = T.hFrom || T.hCur, he = rptEase(Math.min(1, (now - T.hT0) / T.hDur));
        T.hCur.x = hf.x + (hx - hf.x) * he; T.hCur.y = hf.y + (hy - hf.y) * he; T.tip = { x: hx, y: hy };
        hd.style.transform = 'translate3d(' + (T.hCur.x - 14).toFixed(1) + 'px,' + (T.hCur.y - 4).toFixed(1) + 'px,0)';
        if (T.bubOn) rptPlace(r, false);
    }
    function rptRipple(x, y) { const T = rpT; if (!T.ov) return; const d = document.createElement('div'); d.className = 'rpt-rip'; d.style.left = x + 'px'; d.style.top = y + 'px'; T.ov.appendChild(d); setTimeout(() => d.remove(), 650); }
    function rptBlock(e) { if (!e.target.closest || !e.target.closest('.rpt-in')) e.preventDefault(); }
    function rptClick(e) {
        const b = e.target.closest && e.target.closest('[data-rpt]'); if (!b) return;
        const a = b.getAttribute('data-rpt');
        if (a === 'next') rpTourGo(rpT.i + 1, 1); else if (a === 'prev') rpTourGo(rpT.i - 1, -1); else rpTourEnd(true);
    }
    function rptKey(e) {
        if (!rpT.ov) return;
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); rpTourEnd(true); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); rpTourGo(rpT.i + 1, 1); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); rpTourGo(rpT.i - 1, -1); }
    }
    function rpTourStart() {
        const T = rpT; if (T.ov) return;
        try { const ci = document.getElementById('rpCalIntro'); if (ci) ci.remove(); const cc = document.getElementById('rpCal'); if (cc) rpCalClose(); } catch (e) { }
        const ov = document.createElement('div'); ov.id = 'rpTour';
        ov.innerHTML = '<svg class="rpt-dim"><path d=""></path></svg><div class="rpt-spot empty"></div><div class="rpt-hand"><span class="rpt-hand-i">👆</span></div><div class="rpt-bub" role="dialog" aria-live="polite"></div>';
        document.body.appendChild(ov);
        T.ov = ov; T.tok++; T.sel = T.el = T.r = T.cur = T.from = T.hCur = T.hFrom = null; T.bubOn = false; T.key = ''; T.sk = null; T.t0 = T.hT0 = performance.now(); T.dur = T.hDur = 1;
        T.sb = [document.documentElement.style.scrollBehavior, document.body.style.scrollBehavior];
        document.documentElement.style.scrollBehavior = 'auto'; document.body.style.scrollBehavior = 'auto';
        ov.addEventListener('click', rptClick);
        ov.addEventListener('wheel', rptBlock, { passive: false });
        ov.addEventListener('touchmove', rptBlock, { passive: false });
        document.addEventListener('keydown', rptKey, true);
        T.raf = requestAnimationFrame(rptTick);
        rpTourGo(0, 1);
    }
    function rpTourEnd(done) {
        const T = rpT; T.tok++; T.scrollId++; cancelAnimationFrame(T.raf);
        if (T.ov) { T.ov.remove(); T.ov = null; }
        document.removeEventListener('keydown', rptKey, true);
        if (T.sb) { document.documentElement.style.scrollBehavior = T.sb[0]; document.body.style.scrollBehavior = T.sb[1]; T.sb = null; }
        T.sel = T.el = T.r = T.cur = T.from = T.hCur = T.hFrom = null; T.bubOn = false;
        try { rpQMenuClose(); } catch (e) { }
        if (done) { try { localStorage.setItem('rp_tour_done2', '1'); } catch (e) { } const b = document.getElementById('rpTourBtn'); if (b) b.classList.remove('new'); }
        try { rpSwitchTab('overview'); window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { }
        if (done) window.__rpCalAsked = false;   // النافذة هتظهر لما يفتح تبويب القرآن بنفسه، من غير ما نسحبه ليه غصب
    }
    async function rpTourGo(i, dir) {
        const T = rpT, ov = T.ov; if (!ov) return;
        dir = dir || 1; const tok = ++T.tok;
        if (i < 0) i = 0;
        const s = RP_TOUR[i]; if (!s) return rpTourEnd(true);
        T.i = i; T.bubOn = false;
        const bub = ov.querySelector('.rpt-bub'), hi = ov.querySelector('.rpt-hand-i');
        bub.classList.remove('on'); hi.classList.remove('tap'); try { rpQMenuClose(); } catch (e) { }
        if (s.pre) { try { s.pre(); } catch (e) { } await rpSleep(60); if (tok !== T.tok) return; }
        rptBuild(i, s);
        if (!s.sel) { rptFocus(null, 450, 450); await rpSleep(150); if (tok !== T.tok) return; rptShow(); return; }
        const el = document.querySelector(s.sel);
        if (!rptVis(el)) { if (i + dir < 0) return rpTourGo(i + 1, 1); return rpTourGo(i + dir, dir); }
        rptFocus(s.sel, 430, 560);
        await Promise.all([rptReveal(el, bub), rpSleep(580)]); if (tok !== T.tok) return;
        hi.classList.add('tap'); if (T.tip) rptRipple(T.tip.x, T.tip.y);
        await rpSleep(240); if (tok !== T.tok) return; hi.classList.remove('tap');
        if (s.act) { try { s.act(); } catch (e) { } await rpSleep(260); if (tok !== T.tok) return; }
        if (s.sel2) { rptFocus(s.sel2, 380, 380); await rpSleep(120); if (tok !== T.tok) return; }
        rptShow();
    }
    (function () { const f = () => { try { const b = document.getElementById('rpTourBtn'); if (b && !rpTourDone()) b.classList.add('new'); } catch (e) { } }; if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', f); else f(); })();
    // أول ما يفتح قسم التقارير لأول مرة، الجولة تبدأ لوحدها
    (function () { const __o = switchTab; switchTab = function (tabId) { const r = __o.apply(this, arguments); try { if (tabId === 'analytics') rpTourMaybe(); } catch (e) { } return r; }; })();

    // بعد التحديث: أول ما التطبيق يفتح يوديه على التقارير والجولة تبدأ لوحدها (وفيها تخطي)
    // (مستني شاشة التسجيل/البداية تخلص الأول: window.__onbPending من onboarding.js، ولو الملف مش موجود بيشتغل زي الأول)
    (function () {
        const go = () => {
            const t = setInterval(() => {
                try {
                    if (window.__onbPending && window.__onbPending()) return;
                    clearInterval(t);
                    setTimeout(() => { try { if (!rpTourDone() && !(window.__onbPending && window.__onbPending())) switchTab('analytics'); } catch (e) { } }, 1200);
                } catch (e) { clearInterval(t); }
            }, 500);
            setTimeout(() => clearInterval(t), 600000);
        };
        if (document.readyState === 'complete') go(); else window.addEventListener('load', go);
    })();

    