/* pages/tasks/week-calendar/week-calendar.js — التقويم الأسبوعي (Time-blocking View) — منظر تاني لنفس بيانات المهام (dueDate)، من غير أي حقل جديد أو منطق bac */
// =============================
    // التقويم الأسبوعي (Time-blocking View)
    // — منظر تاني لنفس بيانات المهام (dueDate)، من غير أي حقل جديد أو منطق backend
    // =============================
    function formatTimeOnly(dueDateStr) {
        const d = new Date(dueDateStr);
        if (isNaN(d.getTime())) return '';
        return d.toLocaleString('ar-EG', { hour: '2-digit', minute: '2-digit' });
    }

    function isSameDay(d1, d2) {
        return d1.getFullYear() === d2.getFullYear() && d1.getMonth() === d2.getMonth() && d1.getDate() === d2.getDate();
    }

    function renderWeeklyCalendar() {
        const container = document.getElementById('weekGridContainer');
        if (!container) return; // القسم لسه ملوش وجود في الصفحة (احتياط)

        const dayNamesShort = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
        const monthsShort = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

        const today = new Date();
        today.setHours(0, 0, 0, 0);
        // بداية الأسبوع = السبت (الأسبوع عندنا سبت لجمعة)، بعدها بنزيح حسب الأسبوع المختار (weekPlannerOffset)
        const startOffset = (today.getDay() + 1) % 7;
        const weekStart = new Date(today);
        weekStart.setDate(weekStart.getDate() - startOffset + (weekPlannerOffset * 7));

        let html = '';
        for (let i = 0; i < 7; i++) {
            const colDate = new Date(weekStart);
            colDate.setDate(colDate.getDate() + i);
            const isToday = isSameDay(colDate, today);
            const isPast = colDate < today && !isToday;
            const key = getDateKey(colDate);
            const dayPlan = plannedDays[key] || { tasks: [], notes: [] };
            const taskCount = (dayPlan.tasks || []).length;
            const noteCount = (dayPlan.notes || []).length;
            const summaryParts = [];
            if (taskCount) summaryParts.push(`${taskCount} مهمة`);
            if (noteCount) summaryParts.push(`${noteCount} ملاحظة`);
            const summaryText = summaryParts.length ? summaryParts.join('، ') : '';
            const hasPlan = (taskCount + noteCount) > 0;

            html += `
                <div class="week-day-card ${isToday ? 'is-today' : ''} ${hasPlan ? 'has-plan' : ''} ${isPast ? 'is-past' : ''}">
                    ${isToday ? `<div class="week-day-card-today-tag">اليوم</div>` : ''}
                    <div class="week-day-card-name">${dayNamesShort[colDate.getDay()]}</div>
                    <div class="week-day-card-date-row">
                        <span class="week-day-card-date">${colDate.getDate()} ${monthsShort[colDate.getMonth()]}</span>
                    </div>
                    <div class="week-day-card-summary">${summaryText}</div>
                    <button class="week-day-card-action ${hasPlan ? 'is-filled' : 'is-empty'}" onclick="openDayPlanner('${key}', '${hasPlan ? 'view' : 'edit'}')">
                        ${hasPlan ? '📋 شوف التخطيط' : '🗓️ خطط يومك'}
                    </button>
                </div>
            `;
        }
        container.innerHTML = html;

        const label = document.getElementById('plannerWeekLabel');
        if (label) {
            const endDate = new Date(weekStart);
            endDate.setDate(endDate.getDate() + 6);
            const fmt = d => `${d.getDate()} ${monthsShort[d.getMonth()]}`;
            label.textContent = weekPlannerOffset === 0 ? `الأسبوع الحالي (${fmt(weekStart)} - ${fmt(endDate)})` : `${fmt(weekStart)} - ${fmt(endDate)}`;
        }
    }

    // بيغيّر الأسبوع المعروض في التقويم الأسبوعي — تقدر تروح لأي أسبوع في المستقبل عشان تختار
    // أي مناسبة ليوم معيّن (مثلاً أي يوم حد في السنة) وتخطط له، أو ترجع للأسابيع السابقة لو خططت فيها
    function changePlannerWeek(delta) {
        weekPlannerOffset += delta;
        renderWeeklyCalendar();
    }

    // =============================
    // الروح لتاريخ معيّن مباشرة من 3 خانات (يوم/شهر/سنة) فوق الشبكة — بتفتح نافذة تخطيط اليوم على طول بالتاريخ المكتوب
    // لو السنة فاضية، بتفترض السنة الحالية
    // =============================
    function jumpToPlannedDate() {
        const dayInput = document.getElementById('jumpDayInput');
        const monthInput = document.getElementById('jumpMonthInput');
        const yearInput = document.getElementById('jumpYearInput');
        const day = parseInt(dayInput.value);
        const month = parseInt(monthInput.value);
        const year = parseInt(yearInput.value) || new Date().getFullYear();
        if (!day || !month) { showToast('اكتب اليوم والشهر الأول ✍️'); return; }
        const pad = n => String(n).padStart(2, '0');
        const newKey = `${year}-${pad(month)}-${pad(day)}`;
        const testDate = new Date(newKey + 'T00:00:00');
        if (isNaN(testDate.getTime()) || testDate.getMonth() + 1 !== month || testDate.getDate() !== day) {
            showToast('التاريخ ده مش صحيح ⚠️'); return;
        }
        dayInput.value = '';
        monthInput.value = '';
        yearInput.value = '';
        openDayPlanner(newKey, 'edit');
    }

    