/* pages/reports/heatmap/heatmap.js — 9. الخريطة الحرارية السنوية (مقسّمة بالأشهر) */
// =============================
    // 9. الخريطة الحرارية السنوية (مقسّمة بالأشهر)
    // =============================
    const HEATMAP_MONTH_NAMES = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    const HEATMAP_WEEKDAY_LABELS = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];

    // درجات لون واضحة ومتباينة عن بعضها (بغض النظر عن لون التطبيق المختار) بترتيب من الأقل للأعلى تركيزًا
    const HEATMAP_HEAT_SCALE = ['#38bdf8', '#22c55e', '#eab308', '#f97316', '#ef4444'];

    function heatmapColorForIntensity(intensity) {
        if (intensity <= 0) return null;
        const idx = Math.min(HEATMAP_HEAT_SCALE.length - 1, Math.floor(intensity * HEATMAP_HEAT_SCALE.length));
        return HEATMAP_HEAT_SCALE[idx];
    }

    function renderYearHeatmap() {
        const container = document.getElementById('yearHeatmapGrid');
        if (!container) return;
        container.innerHTML = '';

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        // نجمع أقصى مدة تركيز في يوم واحد على مدار آخر 12 شهر عشان نبني مقياس الألوان
        let maxSec = 0;
        Object.keys(dailyFocusHistory).forEach(key => { if (dailyFocusHistory[key] > maxSec) maxSec = dailyFocusHistory[key]; });
        if (todayFocusSeconds > maxSec) maxSec = todayFocusSeconds;

        // أول يوم في الشهر الحالي، ونرجع 11 شهر لورا عشان نعرض آخر سنة كاملة مقسّمة بالأشهر
        const months = [];
        for (let i = 11; i >= 0; i--) {
            const monthDate = new Date(today.getFullYear(), today.getMonth() - i, 1);
            months.push(monthDate);
        }

        months.forEach(monthDate => {
            const year = monthDate.getFullYear();
            const month = monthDate.getMonth();
            const daysInMonth = new Date(year, month + 1, 0).getDate();
            const firstDow = new Date(year, month, 1).getDay();

            const block = document.createElement('div');
            block.className = 'heatmap-month-block';

            const title = document.createElement('div');
            title.className = 'heatmap-month-title';
            title.textContent = `${HEATMAP_MONTH_NAMES[month]} ${year}`;
            block.appendChild(title);

            const grid = document.createElement('div');
            grid.className = 'heatmap-month-grid';

            // بنحدد مكان كل خلية يدويًا (عمود وصف) بدل ما نسيب المتصفح يرتب
            // الأعمدة تلقائيًا حسب اتجاه RTL، لأن بعض نسخ الـ WebView القديمة
            // في التطبيقات المثبّتة بتفشل في عكس ترتيب أعمدة الـ CSS Grid
            // بشكل صحيح، بعكس متصفح كروم العادي. الحاوية اتعملها direction:ltr
            // صراحة، وإحنا هنا بنحسب عمود كل خلية يدويًا عشان تفضل النتيجة
            // ثابتة (أحد=يمين، سبت=شمال) على أي جهاز.
            HEATMAP_WEEKDAY_LABELS.forEach((label, idx) => {
                const wd = document.createElement('div');
                wd.className = 'heatmap-weekday-label';
                wd.textContent = label;
                wd.style.gridColumn = String(7 - idx);
                wd.style.gridRow = '1';
                grid.appendChild(wd);
            });

            for (let i = 0; i < firstDow; i++) {
                const empty = document.createElement('div');
                empty.className = 'heatmap-day-cell empty';
                const col = 7 - ((firstDow + i) % 7);
                const row = Math.floor((firstDow + i) / 7) + 2;
                empty.style.gridColumn = String(col);
                empty.style.gridRow = String(row);
                grid.appendChild(empty);
            }

            for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
                const d = new Date(year, month, dayNum);
                d.setHours(0, 0, 0, 0);
                const key = getDateKey(d);
                const isToday = d.getTime() === today.getTime();
                const isFuture = d.getTime() > today.getTime();
                const sec = isToday ? todayFocusSeconds : (dailyFocusHistory[key] || 0);

                const cellIndex = firstDow + dayNum - 1;
                const col = 7 - (cellIndex % 7);
                const row = Math.floor(cellIndex / 7) + 2;

                const cell = document.createElement('div');
                cell.className = 'heatmap-day-cell' + (isToday ? ' today-cell' : '') + (isFuture ? ' future' : '');
                cell.style.gridColumn = String(col);
                cell.style.gridRow = String(row);
                cell.textContent = dayNum;

                if (isFuture) {
                    cell.style.background = 'transparent';
                    cell.style.color = 'var(--text-secondary)';
                } else {
                    const intensity = maxSec > 0 ? sec / maxSec : 0;
                    const heat = heatmapColorForIntensity(intensity);
                    if (heat) {
                        cell.style.background = heat;
                        cell.style.color = '#08130f';
                    } else {
                        cell.style.background = 'var(--input-bg)';
                    }
                    const mins = Math.round(sec / 60);
                    cell.title = `${dayNum} ${HEATMAP_MONTH_NAMES[month]} ${year}: ${mins} دقيقة تركيز`;
                    cell.style.cursor = 'pointer';
                    cell.onclick = function () { showDayDetail(key, dayNum, month, year, sec); };
                }
                grid.appendChild(cell);
            }

            block.appendChild(grid);
            container.appendChild(block);
        });

        // نمرّر تلقائيًا لآخر شهر (الحالي) عند فتح الصفحة، بغض النظر عن اتجاه RTL
        // نوقف على الشهر الحالي ونوسّط اليوم الحالي (مثلًا 15 أكتوبر) فورًا، حتى لو القسم كان مخفي وقت الرسم
        const focusToday = () => {
            const blocks = container.children, cur = blocks[blocks.length - 1];
            if (!cur || !container.clientWidth) return false;
            const cr = container.getBoundingClientRect(), tr = cur.getBoundingClientRect();
            container.scrollLeft += (tr.left + tr.width / 2) - (cr.left + cr.width / 2);
            return true;
        };
        requestAnimationFrame(focusToday);
        setTimeout(focusToday, 250);
        setTimeout(focusToday, 900);
        try {
            if (window.IntersectionObserver) {
                if (container._hmObs) container._hmObs.disconnect();
                container._hmObs = new IntersectionObserver((es) => { if (es.some(e => e.isIntersecting)) { focusToday(); container._hmObs.disconnect(); } });
                container._hmObs.observe(container);
            }
        } catch (e) { }
    }

    // بيعرض ملخص سريع لأي يوم تدوس عليه في الخريطة الحرارية: دقائق التركيز، عدد الجلسات، والمهام المنجزة
    function showDayDetail(key, dayNum, month, year, sec) {
        const mins = Math.round(sec / 60);
        const sessionsThatDay = historyLogs.filter(log => getDateKey(new Date(log.date)) === key);
        const completedTasksThatDay = tasks.filter(t => t.completedDate && getDateKey(new Date(t.completedDate)) === key);

        const title = document.getElementById('dayDetailTitle');
        const body = document.getElementById('dayDetailBody');
        if (title) title.textContent = `📅 ${dayNum} ${HEATMAP_MONTH_NAMES[month]} ${year}`;

        let html = `<div>⏱️ وقت التركيز: <b>${mins}</b> دقيقة</div>`;
        html += `<div>🔄 عدد الجلسات: <b>${sessionsThatDay.length}</b></div>`;
        if (completedTasksThatDay.length > 0) {
            html += `<div style="margin-top:8px;">✅ مهام أُنجزت (${completedTasksThatDay.length}):</div>`;
            html += '<ul style="padding-right:18px; margin-top:4px;">';
            completedTasksThatDay.forEach(t => { html += `<li>${escapeHtml(t.title)}</li>`; });
            html += '</ul>';
        } else if (mins === 0) {
            html += `<div style="margin-top:8px; color:var(--text-secondary);">مفيش نشاط مسجل في اليوم ده.</div>`;
        } else {
            html += `<div style="margin-top:8px; color:var(--text-secondary);">مفيش مهام منجزة مسجلة كاملة الاسم في اليوم ده.</div>`;
        }
        if (body) body.innerHTML = html;

        const modal = document.getElementById('dayDetailModal');
        if (modal) modal.style.display = 'flex';
    }

    function closeDayDetailModal() {
        const modal = document.getElementById('dayDetailModal');
        if (modal) modal.style.display = 'none';
    }

    