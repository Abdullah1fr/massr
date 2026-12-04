/* pages/reports/badges/badges.js — 14. الشارات والستريكس (نظام تحفيز واستمرارية) */
// =============================
    // 14. الشارات والستريكس (نظام تحفيز واستمرارية)
    // =============================
    const BADGE_DEFS = [
        { key: 'first-task', icon: '🥇', name: 'أول مهمة', desc: 'أنجزت أول مهمة ليك', check: (s) => s.tasksCompleted >= 1 },
        { key: 'streak-7', icon: '🔥', name: '7 أيام متتالية', desc: 'التزمت بالتركيز 7 أيام على التوالي', check: (s) => s.streak >= 7 },
        { key: 'streak-30', icon: '🌟', name: '30 يوم متتالي', desc: 'شهر كامل من الالتزام والاستمرارية', check: (s) => s.streak >= 30 },
        { key: 'focus-10h', icon: '⏱️', name: '10 ساعات تركيز', desc: 'جمعت 10 ساعات تركيز فعلي', check: (s) => s.focusHours >= 10 },
        { key: 'focus-100h', icon: '🏆', name: '100 ساعة تركيز', desc: 'إنجاز ضخم: 100 ساعة تركيز متراكمة', check: (s) => s.focusHours >= 100 },
        { key: 'tasks-50', icon: '✅', name: '50 مهمة منجزة', desc: 'أنجزت 50 مهمة على مدار استخدامك', check: (s) => s.tasksCompleted >= 50 },
        { key: 'sessions-20', icon: '🍅', name: '20 جلسة تركيز', desc: 'خضت 20 جلسة تركيز كاملة', check: (s) => s.sessions >= 20 }
    ];

    function getBadgeStats() {
        let totalSeconds = 0;
        Object.keys(dailyFocusHistory).forEach(k => { totalSeconds += dailyFocusHistory[k] || 0; });
        const tasksCompleted = parseInt(localStorage.getItem('app_tasks_completed_alltime') || '0');
        const sessions = parseInt(localStorage.getItem('app_sessions_alltime') || '0');
        return { streak: currentStreak, focusHours: totalSeconds / 3600, tasksCompleted, sessions };
    }

    function checkAndAwardBadges() {
        const earned = JSON.parse(localStorage.getItem('app_badges') || '[]');
        const stats = getBadgeStats();
        let newlyEarned = [];
        BADGE_DEFS.forEach(b => {
            if (!earned.includes(b.key) && b.check(stats)) {
                earned.push(b.key);
                newlyEarned.push(b);
            }
        });
        if (newlyEarned.length > 0) {
            localStorage.setItem('app_badges', JSON.stringify(earned));
            // الأوسمة الجديدة (social.js) بتبلّغ بنفس الإنجاز، فمنكررش الإشعار لو ليه مقابل عندها
            const OLD_TO_NEW_BADGE = { 'first-task': 'first', 'streak-7': 'streak7', 'streak-30': 's30', 'focus-10h': 'focus600', 'focus-100h': 'f6000', 'tasks-50': 'fifty' };
            newlyEarned.forEach(b => {
                let dup = false;
                try { dup = !!(OLD_TO_NEW_BADGE[b.key] && typeof window.spHasBadge === 'function' && window.spHasBadge(OLD_TO_NEW_BADGE[b.key])); } catch (e) {}
                if (!dup) showToast(`🎉 شارة جديدة: ${b.name} ${b.icon}`);
            });
        }
        renderBadges();
    }

    function renderBadges() {
        try { if (rpRenderBadgesV2()) return; } catch (e) { }
        const wrap = document.getElementById('badgesGrid');
        if (!wrap) return;
        const earned = JSON.parse(localStorage.getItem('app_badges') || '[]');
        wrap.innerHTML = '';
        BADGE_DEFS.forEach(b => {
            const isEarned = earned.includes(b.key);
            wrap.innerHTML += `
                <div class="badge-item ${isEarned ? '' : 'locked'}">
                    <div class="badge-icon">${b.icon}</div>
                    <div class="badge-name">${escapeHtml(b.name)}</div>
                    <div class="badge-desc">${escapeHtml(b.desc)}</div>
                </div>
            `;
        });
    }

    // مقارنة أداء الأسبوع الحالي بالأسبوع اللي فات
    function renderWeeklyComparison() {
        const box = document.getElementById('weekCompareBox');
        if (!box) return;
        const todayMidnight = new Date();
        todayMidnight.setHours(0, 0, 0, 0);
        const currentDayIndex = todayMidnight.getDay();
        const startOfThisWeek = new Date(todayMidnight);
        startOfThisWeek.setDate(todayMidnight.getDate() - currentDayIndex);
        const startOfLastWeek = new Date(startOfThisWeek);
        startOfLastWeek.setDate(startOfThisWeek.getDate() - 7);

        function sumRange(start) {
            let total = 0;
            for (let i = 0; i < 7; i++) {
                const d = new Date(start);
                d.setDate(start.getDate() + i);
                if (d.getTime() > todayMidnight.getTime()) continue;
                const key = getDateKey(d);
                const sec = (d.getTime() === todayMidnight.getTime()) ? todayFocusSeconds : (dailyFocusHistory[key] || 0);
                total += sec;
            }
            return total;
        }

        const thisWeekMin = Math.round(sumRange(startOfThisWeek) / 60);
        const lastWeekMin = Math.round(sumRange(startOfLastWeek) / 60);

        let text, icon, color;
        if (lastWeekMin === 0 && thisWeekMin === 0) {
            icon = '📊'; color = 'var(--text-secondary)';
            text = 'لسه معندكش بيانات كافية للمقارنة الأسبوعية';
        } else if (lastWeekMin === 0) {
            icon = '🆕'; color = 'var(--info)';
            text = `ركزت ${thisWeekMin} دقيقة الأسبوع ده — مفيش بيانات كفاية للأسبوع اللي فات للمقارنة`;
        } else {
            const diffPercent = Math.round(((thisWeekMin - lastWeekMin) / lastWeekMin) * 100);
            if (diffPercent >= 0) {
                icon = '📈'; color = 'var(--success)';
                text = `ركزت الأسبوع ده ${diffPercent}% أكتر من اللي فات (${thisWeekMin} د مقابل ${lastWeekMin} د)`;
            } else {
                icon = '📉'; color = 'var(--warning)';
                text = `ركزت الأسبوع ده ${Math.abs(diffPercent)}% أقل من اللي فات (${thisWeekMin} د مقابل ${lastWeekMin} د)`;
            }
        }
        box.style.color = color;
        box.innerHTML = `<span style="font-size:1.1rem;">${icon}</span><span>${text}</span>`;
    }

    // =========================================================
    // فتح PDF: تحويل صور لـ PDF / فتح ملف PDF من الجهاز / فتح PDF مرفق في شات الذكاء الاصطناعي
    // =========================================================
    function openPdfViewerFeature() {
        const modal = document.getElementById('pdfFeatureModal');
        if (modal) modal.style.display = 'flex';
    }
    function closePdfFeatureModal() {
        const modal = document.getElementById('pdfFeatureModal');
        if (modal) modal.style.display = 'none';
    }

    