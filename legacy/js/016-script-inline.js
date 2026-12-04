
        // سبلاش سأنجزها: جزيئات ضوء بتلف في دوامة وتتجمع على لوجو التطبيق (بتتحسب من الأيقونة نفسها)، ولمعة ضوء، وبعدها الاسم.
        // بيظهر مرة واحدة بس في كل جلسة (أي إعادة تحميل بعد تسجيل الدخول ما بتعيدوش)، واللمس بيخطّاه.
        (function runWebSplash() {
            var el = document.getElementById('webSplashScreen');
            if (!el) return;
            try {
                if (document.documentElement.classList.contains('onb-new') || sessionStorage.getItem('ws_seen') === '1') { el.remove(); return; }
                sessionStorage.setItem('ws_seen', '1');
            } catch (e) { }
            var cv = document.getElementById('webSplashCanvas'), st = document.getElementById('webSplashStars');
            var tx = document.getElementById('webSplashTx'), wl = document.getElementById('webSplashWelcome'), nm = document.getElementById('webSplashTitle');
            var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            var done = false, raf = 0, timers = [];
            function later(f, ms) { timers.push(setTimeout(f, ms)); }
            function finish() {
                if (done) return; done = true;
                cancelAnimationFrame(raf); timers.forEach(clearTimeout);
                el.classList.add('web-splash-hidden');
                setTimeout(function () { if (el && el.parentNode) el.remove(); }, 750);
            }
            el.addEventListener('pointerdown', finish);
            function showText() { wl.classList.add('ws-show'); nm.classList.add('ws-show'); }
            function simple(ms) { el.classList.add('ws-go'); layout(); showText(); later(finish, ms); }

            var dpr = Math.min(2, window.devicePixelRatio || 1), W = 0, H = 0, S = 108;
            var ctx = cv.getContext && cv.getContext('2d'), sx = st.getContext && st.getContext('2d');
            function layout() {
                W = cv.clientWidth; H = cv.clientHeight;
                [cv, st].forEach(function (c) { c.width = W * dpr; c.height = H * dpr; });
                if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
                if (sx) sx.setTransform(dpr, 0, 0, dpr, 0, 0);
                S = Math.max(96, Math.min(156, Math.min(W, H) * 0.28));
                tx.style.top = (H * 0.40 + S / 2 + S * 0.26) + 'px';
                wl.style.fontSize = Math.max(13, S * 0.14) + 'px';
                nm.style.fontSize = (S * 0.34) + 'px';
            }
            layout(); window.addEventListener('resize', layout);
            later(finish, 5200); /* شبكة أمان */
            if (reduce || !ctx) { simple(1100); return; }

            var img = new Image(), P = [], stars = [], i;
            for (i = 0; i < 70; i++) stars.push({ x: Math.random(), y: Math.random(), r: .4 + Math.random() * 1.1, ph: Math.random() * 6.28, sp: .001 + Math.random() * .003, z: .2 + Math.random() * .8 });
            var low = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) || (navigator.deviceMemory && navigator.deviceMemory <= 2);
            var STEP = low ? 3 : 2, SETTLE = 1750, SHOCK = 1700, SWEEP = 2150, T_WL = 2100, T_NM = 2300, END = 3600;
            img.onerror = function () { simple(1500); };
            img.onload = function () {
                try {
                    var o = document.createElement('canvas'); o.width = o.height = 64;
                    var oc = o.getContext('2d'); oc.drawImage(img, 0, 0, 64, 64);
                    var d = oc.getImageData(0, 0, 64, 64).data;
                    for (var y = 0; y < 64; y += STEP) for (var x = 0; x < 64; x += STEP) {
                        var k = (y * 64 + x) * 4; if (d[k + 3] < 60) continue;
                        P.push({ x: x, y: y, c: [(d[k] * .62 + 34) | 0, (d[k + 1] * .62 + 57) | 0, (d[k + 2] * .62 + 97) | 0], a: Math.random() * 6.28, r0: .75 + Math.random() * .5, dl: Math.random() * 700, du: 1000 + Math.random() * 450, sw: 1.8 + Math.random() * 1.6 });
                    }
                } catch (e) { simple(1500); return; }
                el.classList.add('ws-go');
                var t0 = performance.now();
                later(function () { wl.classList.add('ws-show'); }, T_WL);
                later(function () { nm.classList.add('ws-show'); }, T_NM);
                raf = requestAnimationFrame(function f(now) { frame(now - t0); if (!done) raf = requestAnimationFrame(f); });
            };
            img.src = 'icon-192.png';

            function ez(t) { t = Math.max(0, Math.min(1, t)); return 1 - Math.pow(1 - t, 3.4); }
            function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + r, y, r); ctx.closePath(); }
            function frame(t) {
                if (t >= END) { finish(); return; }
                var cx = W / 2, cy = H * .40, k = S / 64, R = Math.max(W, H) * .62, blk = STEP * k;
                var a = Math.max(0, Math.min(1, (t - SETTLE) / 450));
                /* نجوم بتلمع في الخلفية */
                sx.clearRect(0, 0, W, H);
                var fade = Math.min(1, t / 900);
                for (i = 0; i < stars.length; i++) {
                    var s = stars[i], tw = .5 + .5 * Math.sin(t * s.sp * 6 + s.ph);
                    sx.fillStyle = 'rgba(190,215,255,' + (.12 + .5 * tw) * fade * s.z + ')';
                    sx.beginPath(); sx.arc(s.x * W, ((s.y * H) + t * .004 * s.z) % H, s.r, 0, 6.283); sx.fill();
                }
                /* ذيول الجزيئات */
                if (t < SETTLE) { ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(0, 0, W, H); }
                else { ctx.globalCompositeOperation = 'source-over'; ctx.clearRect(0, 0, W, H); }
                ctx.globalCompositeOperation = 'source-over';
                if (t >= SETTLE) {
                    var gl = Math.min(1, t / 1600) * .5 + a * .25;
                    var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, S * 1.5); g.addColorStop(0, 'rgba(59,179,255,' + gl * .55 + ')'); g.addColorStop(1, 'rgba(59,179,255,0)');
                    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, S * 1.5, 0, 6.283); ctx.fill();
                    /* انعكاس ضوء تحت اللوجو */
                    ctx.save(); ctx.translate(cx, cy + S * .64); ctx.scale(1, .16);
                    var fl = ctx.createRadialGradient(0, 0, 0, 0, 0, S * .75); fl.addColorStop(0, 'rgba(59,179,255,' + .3 * a + ')'); fl.addColorStop(1, 'rgba(59,179,255,0)');
                    ctx.fillStyle = fl; ctx.beginPath(); ctx.arc(0, 0, S * .75, 0, 6.283); ctx.fill(); ctx.restore();
                }
                ctx.globalCompositeOperation = 'lighter';
                var pa = 1 - a;
                if (pa > 0) for (i = 0; i < P.length; i++) {
                    var p = P[i], e = ez((t - p.dl) / p.du);
                    var gx = cx - S / 2 + p.x * k + blk / 2, gy = cy - S / 2 + p.y * k + blk / 2;
                    var ang = p.a + (1 - e) * p.sw, rad = (1 - e) * R * p.r0;
                    var x2 = gx + Math.cos(ang) * rad, y2 = gy + Math.sin(ang) * rad, sz = 1.3 + e * (blk * .95 - 1.3);
                    ctx.fillStyle = 'rgba(' + p.c[0] + ',' + p.c[1] + ',' + p.c[2] + ',' + ((.35 + .65 * e) * pa) + ')';
                    ctx.fillRect(x2 - sz / 2, y2 - sz / 2, sz, sz);
                }
                ctx.globalCompositeOperation = 'source-over';
                if (a > 0) {
                    ctx.save(); ctx.globalAlpha = a; rr(cx - S / 2, cy - S / 2, S, S, S * .24); ctx.save(); ctx.clip();
                    ctx.drawImage(img, cx - S / 2, cy - S / 2, S, S);
                    var sp = (t - SWEEP) / 650;
                    if (sp > 0 && sp < 1) { var bx = cx - S + sp * S * 2.2, lg = ctx.createLinearGradient(bx - 34, cy - S / 2, bx + 34, cy + S / 2); lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(.5, 'rgba(255,255,255,.6)'); lg.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = lg; ctx.fillRect(cx - S / 2, cy - S / 2, S, S); }
                    ctx.restore(); ctx.restore();
                    ctx.save(); ctx.globalAlpha = a * .9; ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 1; rr(cx - S / 2, cy - S / 2, S, S, S * .24); ctx.stroke(); ctx.restore();
                    /* خط ضوء أفقي (lens flare) مع اللمعة */
                    var fp = (t - SWEEP) / 750;
                    if (fp > 0 && fp < 1) {
                        var fa = Math.sin(fp * Math.PI), fg = ctx.createLinearGradient(cx - S * 1.1, 0, cx + S * 1.1, 0);
                        fg.addColorStop(0, 'rgba(59,179,255,0)'); fg.addColorStop(.5, 'rgba(160,215,255,' + fa * .9 + ')'); fg.addColorStop(1, 'rgba(255,176,32,0)');
                        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = fg; ctx.fillRect(cx - S * 1.1, cy - 1, S * 2.2, 2); ctx.restore();
                    }
                    /* 3 نقط ضوء بتدور حوالين اللوجو وبتختفي */
                    var oa = Math.max(0, 1 - (t - SETTLE) / 1300);
                    if (oa > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (i = 0; i < 3; i++) { var oang = t * .0036 + i * 2.094, ox = cx + Math.cos(oang) * S * .78, oy = cy + Math.sin(oang) * S * .78; ctx.fillStyle = 'rgba(255,200,90,' + oa * .9 + ')'; ctx.shadowColor = '#ffb020'; ctx.shadowBlur = 10; ctx.beginPath(); ctx.arc(ox, oy, 2.2, 0, 6.283); ctx.fill(); } ctx.restore(); }
                }
                /* موجة صدمة عند اكتمال التجميع */
                var sw = (t - SHOCK) / 900;
                if (sw > 0 && sw < 1) { ctx.save(); ctx.strokeStyle = 'rgba(255,176,32,' + (1 - sw) * .7 + ')'; ctx.lineWidth = 2 * (1 - sw) + .5; ctx.beginPath(); ctx.arc(cx, cy, S * .55 + sw * S * 1.1, 0, 6.283); ctx.stroke(); ctx.restore(); }
            }
        })();
    