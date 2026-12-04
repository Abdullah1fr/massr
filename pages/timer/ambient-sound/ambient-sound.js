/* pages/timer/ambient-sound/ambient-sound.js — 6. نظام الصوت والإشعارات بتلوّن الجزء اللي اتقدّم فيه شريط الـ range (تقديم الصوت / مستوى الصوت) بلون مختلف عن */
// =============================
    // 6. نظام الصوت والإشعارات
    // =============================
    // بتلوّن الجزء اللي اتقدّم فيه شريط الـ range (تقديم الصوت / مستوى الصوت) بلون مختلف عن الجزء الباقي
    function updateRangeFill(el) {
        if (!el) return;
        const min = parseFloat(el.min) || 0;
        const max = parseFloat(el.max) || 100;
        const val = parseFloat(el.value) || 0;
        const pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
        el.style.setProperty('--range-fill', pct + '%');
    }
    function loadCustomBgAudio(event) {
        const file = event.target.files[0];
        if (!file) return;
        const audio = document.getElementById('customBgAudio');
        if (!audio) return;
        if (audio.src && audio.src.startsWith('blob:')) URL.revokeObjectURL(audio.src);
        audio.src = URL.createObjectURL(file);
        const nameElement = document.getElementById('bgAudioName');
        if (nameElement) nameElement.innerText = file.name;
        const savedVolume = localStorage.getItem('app_ambient_volume');
        if (savedVolume !== null) audio.volume = parseFloat(savedVolume);
        const volSliderEl = document.getElementById('ambientVol');
        if (volSliderEl) { volSliderEl.value = audio.volume; updateRangeFill(volSliderEl); }
        // بنظهر شريط التقديم/الترجيع وأزرار التحكم بس بعد ما يبقى فيه ملف فعلي محمّل
        const seekRow = document.getElementById('audioSeekRow');
        const transportRow = document.getElementById('audioTransportRow');
        if (seekRow) seekRow.style.display = 'flex';
        if (transportRow) transportRow.style.display = 'flex';
        updateAudioSeekUI();
        showToast('تم تحميل صوت الخلفية بنجاح 🎧');
    }
    function playCustomBgAudio() {
        const audio = document.getElementById('customBgAudio');
        if (audio && audio.src && audio.src.length > 5) audio.play().catch(() => {});
    }
    function pauseCustomBgAudio() {
        const audio = document.getElementById('customBgAudio');
        if (audio) audio.pause();
    }
    // بيبدّل بين تشغيل وإيقاف صوت الخلفية مؤقتًا (زرار التشغيل/الإيقاف جنب شريط التقديم)
    function toggleCustomBgAudioPlayback() {
        const audio = document.getElementById('customBgAudio');
        if (!audio || !audio.src) return;
        if (audio.paused) playCustomBgAudio(); else pauseCustomBgAudio();
    }
    // بينقل موضع التشغيل الحالي بعدد ثواني (سالب = رجوع، موجب = تقديم) مع مراعاة حدود الملف
    function skipCustomBgAudio(deltaSeconds) {
        const audio = document.getElementById('customBgAudio');
        if (!audio || !isFinite(audio.duration) || !audio.duration) return;
        audio.currentTime = Math.min(Math.max(audio.currentTime + deltaSeconds, 0), audio.duration);
        updateAudioSeekUI();
    }
    // بينقل موضع التشغيل لنسبة مئوية معينة من مدة الملف (بيتنادى من شريط التقديم نفسه لما المستخدم يسحبه)
    function seekCustomBgAudio(percentValue) {
        const audio = document.getElementById('customBgAudio');
        if (!audio || !isFinite(audio.duration) || !audio.duration) return;
        audio.currentTime = (parseFloat(percentValue) / 100) * audio.duration;
    }
    function formatAudioTime(totalSeconds) {
        if (!isFinite(totalSeconds) || totalSeconds < 0) totalSeconds = 0;
        const m = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
        const s = String(Math.floor(totalSeconds % 60)).padStart(2, '0');
        return m + ':' + s;
    }
    // بتحدّث شريط التقديم والوقت الحالي/الإجمالي وأيقونة زرار التشغيل — بتتنادى تلقائيًا من
    // أحداث عنصر الـ audio نفسه (timeupdate/loadedmetadata/play/pause) عشان تفضل متزامنة دايمًا
    function updateAudioSeekUI() {
        const audio = document.getElementById('customBgAudio');
        const seekBar = document.getElementById('audioSeekBar');
        const curEl = document.getElementById('audioCurrentTime');
        const durEl = document.getElementById('audioDurationLabel');
        const playBtn = document.getElementById('audioPlayPauseBtn');
        if (!audio) return;
        if (seekBar && isFinite(audio.duration) && audio.duration > 0) {
            seekBar.value = (audio.currentTime / audio.duration) * 100;
            updateRangeFill(seekBar);
        }
        if (curEl) curEl.textContent = formatAudioTime(audio.currentTime);
        if (durEl) durEl.textContent = formatAudioTime(audio.duration);
        if (playBtn) playBtn.textContent = audio.paused ? '▶️' : '⏸️';
    }
    function setAmbientVolume(value) {
        const audio = document.getElementById('customBgAudio');
        if (audio) audio.volume = parseFloat(value);
        localStorage.setItem('app_ambient_volume', value);
    }
    function playJoyfulSound() {
        try {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            if (!AudioContextClass) return;
            const ctx = new AudioContextClass();
            const now = ctx.currentTime;
            const notes = [[523.25, 0.00, 0.16], [659.25, 0.10, 0.16], [783.99, 0.20, 0.28]];
            notes.forEach(note => {
                const oscillator = ctx.createOscillator();
                const gain = ctx.createGain();
                oscillator.type = 'sine';
                oscillator.frequency.setValueAtTime(note[0], now + note[1]);
                gain.gain.setValueAtTime(0.0001, now + note[1]);
                gain.gain.exponentialRampToValueAtTime(0.18, now + note[1] + 0.02);
                gain.gain.exponentialRampToValueAtTime(0.0001, now + note[1] + note[2]);
                oscillator.connect(gain);
                gain.connect(ctx.destination);
                oscillator.start(now + note[1]);
                oscillator.stop(now + note[1] + note[2] + 0.03);
            });
            setTimeout(() => { if (ctx.state !== 'closed') ctx.close(); }, 1000);
        } catch (e) { console.log('Sound error', e); }
    }
    function showNotification() {
        if ('Notification' in window && Notification.permission === 'granted') {
            try { new Notification('انتهت جلسة التركيز! 🎉', { body: 'أحسنت العمل، حان وقت أخذ استراحة.', icon: '⏱️' }); } catch (e) {}
        }
    }
    function getDateKey(date) {
        const d = date || new Date();
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    }

    function recordDailyFocus(seconds) {
        const key = getDateKey();
        dailyFocusHistory[key] = (dailyFocusHistory[key] || 0) + seconds;
        localStorage.setItem('app_daily_history', JSON.stringify(dailyFocusHistory));
    }

    // بتتنادى تلقائيًا كل ما تعدي دقيقة (60 ثانية) فعلية من العد التنازلي وهو شغال —
    // بتزود "دقائق التركيز" ومؤشر الهدف اليومي أول بأول، من غير ما تستنى الجلسة تخلص خالص
    function bumpFocusMinuteLive() {
        todayFocusSeconds += 60;
        todayFocusMinutes = Math.round(todayFocusSeconds / 60);
        sessionLiveLoggedSec += 60;
        localStorage.setItem('app_today_focus_seconds', todayFocusSeconds);
        localStorage.setItem('app_today_focus', todayFocusMinutes);
        recordDailyFocus(60);
        updateStatsUI();
    }

    // بتتنادى كل تكة (كل ثانية) من مؤقت العد التنازلي وهو شغال فعليًا — بتجمّع الثواني
    // وأول ما توصل لدقيقة كاملة بتنده على bumpFocusMinuteLive() وترجع تبدأ تجميع تاني
    function tickFocusSecond() {
        sessionTickAccumSec++;
        if (sessionTickAccumSec >= 60) {
            sessionTickAccumSec -= 60;
            bumpFocusMinuteLive();
        }
    }

    function logSession(seconds) {
        seconds = Math.max(0, Math.round(seconds));
        sessionCount++;
        // الثواني اللي اتسجلت أول بأول أثناء الجلسة (bumpFocusMinuteLive) متتحسبش تاني هنا —
        // بنسجل بس الباقي اللي لسه ما اتحسبش (أقل من دقيقة عادةً)
        const remainingSeconds = Math.max(0, seconds - sessionLiveLoggedSec);
        todayFocusSeconds += remainingSeconds;
        todayFocusMinutes = Math.round(todayFocusSeconds / 60); // للعرض فقط، التراكم الفعلي محسوب بالثواني
        currentStreak = currentStreak === 0 ? 1 : currentStreak;
        localStorage.setItem('app_today_sessions', sessionCount);
        localStorage.setItem('app_today_focus_seconds', todayFocusSeconds);
        localStorage.setItem('app_today_focus', todayFocusMinutes);
        localStorage.setItem('app_streak', currentStreak);
        recordDailyFocus(remainingSeconds);
        sessionTickAccumSec = 0;
        sessionLiveLoggedSec = 0;
        historyLogs.push({ id: Date.now(), taskId: activeTaskId, durationSeconds: seconds, durationMinutes: +(seconds / 60).toFixed(2), date: new Date().toISOString() });
        localStorage.setItem('app_history_logs', JSON.stringify(historyLogs));
        const sessionsAllTime = parseInt(localStorage.getItem('app_sessions_alltime') || '0') + 1;
        localStorage.setItem('app_sessions_alltime', sessionsAllTime);
    }

    