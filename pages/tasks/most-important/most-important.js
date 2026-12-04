/* pages/tasks/most-important/most-important.js — 4.3 اقتراح "إيه أهم حاجة دلوقتي؟" — حسب الأولوية + الديدلاين + الوقت المتبقي في اليوم */
// =============================
    // 4.3 اقتراح "إيه أهم حاجة دلوقتي؟" — حسب الأولوية + الديدلاين + الوقت المتبقي في اليوم
    // =============================
    let suggestedTaskId = null;
    function suggestMostImportantTask() {
        const incomplete = tasks.filter(t => !t.completed);
        const startBtn = document.getElementById('mostImportantStartBtn');
        if (incomplete.length === 0) {
            document.getElementById('mostImportantBody').innerHTML = 'مفيش مهام غير مكتملة دلوقتي 🎉 استمتع بوقتك أو خطط ليومك الجاي.';
            if (startBtn) startBtn.style.display = 'none';
            document.getElementById('mostImportantModal').style.display = 'flex';
            return;
        }

        const now = new Date();
        const endOfDay = new Date(now);
        endOfDay.setHours(23, 59, 59, 999);
        const hoursLeftToday = Math.max(0.5, (endOfDay - now) / 3600000);
        const priorityWeight = { 'pri-highest': 40, 'pri-high': 30, 'pri-medium': 20, 'pri-low': 10 };

        let best = null, bestScore = -Infinity, bestReason = [];
        incomplete.forEach(t => {
            let score = priorityWeight[t.priority] || 20;
            let reason = [];
            if (t.priority === 'pri-highest') reason.push('أهميتها عالية جدًا');
            else if (t.priority === 'pri-high') reason.push('أهميتها عالية');

            if (t.dueDate) {
                const due = new Date(t.dueDate);
                if (!isNaN(due.getTime())) {
                    const hoursToDue = (due - now) / 3600000;
                    if (hoursToDue < 0) { score += 60; reason.push('فات ميعادها ⚠️'); }
                    else if (hoursToDue <= hoursLeftToday) { score += 45; reason.push('ديدلاينها النهارده'); }
                    else if (hoursToDue <= 24) { score += 25; reason.push('ديدلاينها قريب'); }
                    else if (hoursToDue <= 72) { score += 10; reason.push('ديدلاينها خلال كام يوم'); }
                }
            }
            if ((t.postponeCount || 0) >= 3) { score += 15; reason.push('اتأجلت كتير'); }
            const durationHours = (t.durationMinutes || 25) / 60;
            if (durationHours <= hoursLeftToday) score += 5;

            if (score > bestScore) { bestScore = score; best = t; bestReason = reason; }
        });

        suggestedTaskId = best.id;
        const reasonText = bestReason.length ? bestReason.join(' + ') : 'أنسب مهمة متاحة دلوقتي';
        document.getElementById('mostImportantBody').innerHTML = `
            <div style="font-weight:800; font-size:0.95rem; margin-bottom:6px;">📌 ${escapeHtml(best.title)}</div>
            <div style="color:var(--text-secondary); font-size:0.78rem;">السبب: ${reasonText}</div>
            <div style="color:var(--text-secondary); font-size:0.78rem; margin-top:4px;">⏱️ المدة المقترحة: ${best.durationMinutes || 25} دقيقة — باقيلك تقريبًا ${Math.round(hoursLeftToday)} ساعة في يومك</div>
        `;
        if (startBtn) startBtn.style.display = 'flex';
        document.getElementById('mostImportantModal').style.display = 'flex';
    }

    function startMostImportantTask() {
        if (suggestedTaskId !== null) {
            closeMostImportantModal();
            attachToTimer(suggestedTaskId);
        }
    }

    function closeMostImportantModal() {
        document.getElementById('mostImportantModal').style.display = 'none';
    }

    