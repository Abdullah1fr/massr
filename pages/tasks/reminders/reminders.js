/* pages/tasks/reminders/reminders.js — اختيار التنبيه (بدون تنبيه / مخصص بعدد دقايق) بند 4: الزرار القديم اتشال من فورم المهمة وبقى بيتفتح من صفحة "ا */
// =============================
    // اختيار التنبيه (بدون تنبيه / مخصص بعدد دقايق)
    // بند 4: الزرار القديم اتشال من فورم المهمة وبقى بيتفتح من صفحة "التنبيهات" لمهمة بعينها
    // (reminderChoiceTaskId) — لو null بيرجع لسلوكه الأصلي القديم عن طريق حقل الفورم المخفي،
    // محفوظ للتوافق الخلفي لو أي كود تاني لسه بينادي الدالة من غير باراميتر.
    // =============================
    let reminderChoiceTaskId = null;

    function openReminderChoiceModal(taskId) {
        reminderChoiceTaskId = taskId || null;
        document.getElementById('reminderCustomRow').style.display = 'none';
        const current = reminderChoiceTaskId
            ? (tasks.find(t => t.id === reminderChoiceTaskId)?.reminderOffset || 0)
            : (parseInt(document.getElementById('taskReminderOffset').value) || 0);
        document.getElementById('reminderCustomMinutesInput').value = current > 0 ? current : '';
        document.getElementById('reminderChoiceModal').style.display = 'flex';
    }

    function closeReminderChoiceModal() {
        document.getElementById('reminderChoiceModal').style.display = 'none';
    }

    function applyReminderOffsetToContext(mins) {
        if (reminderChoiceTaskId) {
            const task = tasks.find(t => t.id === reminderChoiceTaskId);
            if (task) {
                task.reminderOffset = mins;
                if (mins > 0) task.reminderFired = false;
                localStorage.setItem('app_tasks', JSON.stringify(tasks));
                scheduleAllReminders();
                ensureReminderPermissionIfNeeded(mins);
                renderTaskReminderSection();
            }
        } else {
            document.getElementById('taskReminderOffset').value = String(mins);
            updateReminderBtnLabel();
        }
    }

    function chooseReminderNone() {
        applyReminderOffsetToContext(0);
        closeReminderChoiceModal();
    }

    function chooseReminderCustom() {
        document.getElementById('reminderCustomRow').style.display = 'block';
    }

    function saveReminderCustom() {
        const mins = parseInt(document.getElementById('reminderCustomMinutesInput').value);
        if (!mins || mins <= 0) { showToast('اكتب عدد الدقايق صح ✍️'); return; }
        applyReminderOffsetToContext(mins);
        closeReminderChoiceModal();
    }

    function updateReminderBtnLabel() {
        const btn = document.getElementById('taskReminderBtn');
        if (!btn) return;
        const mins = parseInt(document.getElementById('taskReminderOffset').value) || 0;
        btn.textContent = `🔔 التنبيه عن المهمة المؤجلة (${formatReminderOffsetLabel(mins)})`;
    }

    // بترسم قسم "تنبيهات المهام المؤجلة" في صفحة التنبيهات: كل مهمة غير منجزة وليها موعد (dueDate)
    function renderTaskReminderSection() {
        const box = document.getElementById('taskReminderSectionContainer');
        if (!box) return;
        const withDue = tasks.filter(t => !t.completed && t.dueDate).sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
        if (withDue.length === 0) {
            box.innerHTML = '<div class="alarm-empty-state">مفيش مهام ليها موعد محدد دلوقتي</div>';
            return;
        }
        box.innerHTML = withDue.map(t => {
            const hasReminder = (t.reminderOffset || 0) > 0;
            return `
            <div class="alarm-card alarm-card-clickable" onclick="openReminderChoiceModal(${t.id})">
                <div class="alarm-card-info">
                    <div class="alarm-card-label">${escapeHtml(t.title)}</div>
                    <div class="alarm-card-meta">
                        <span class="alarm-card-badge badge-muted">📅 ${formatDueDateForDisplay(t.dueDate)}</span>
                        <span class="alarm-card-badge ${hasReminder ? '' : 'badge-muted'}">${hasReminder ? '🔔 ' : ''}${formatReminderOffsetLabel(t.reminderOffset || 0)}</span>
                    </div>
                </div>
                <div class="alarm-card-actions">
                    <div class="alarm-card-icon-btn" onclick="event.stopPropagation(); openReminderChoiceModal(${t.id})">🔔</div>
                </div>
            </div>
        `;
        }).join('');
    }

    // بيلغي كل التنبيهات المجدولة بالـ setTimeout ويعيد جدولتها من الصفر (لدقة أعلى وقت ما التطبيق فاتح وشغال قدامك)
    // بيتنادى تلقائيًا بعد أي إضافة/تعديل/حذف/إنجاز لمهمة، وكمان عند بداية يوم جديد
    // ملحوظة: التنبيه الفعلي (صوت + رسالة داخل التطبيق) بيحصل حتى لو المتصفح مش بيدعم إشعارات النظام،
    // عشان كده الاعتماد الأساسي بقى على checkAndFireReminders اللي بتتنادى كل شوية (سطر 1606 تقريبًا) كـ fallback مضمون
    function scheduleAllReminders() {
        Object.values(reminderTimeoutIds).forEach(tid => clearTimeout(tid));
        reminderTimeoutIds = {};

        const now = Date.now();
        const MAX_DELAY = 24 * 24 * 60 * 60 * 1000; // أقصى مدة جدولة آمنة (24 يوم) لتجنّب حدود setTimeout

        tasks.forEach(task => {
            syncTaskReminderToNative(task);
            if (task.completed || task.reminderFired) return;
            if (!task.dueDate || !task.reminderOffset || task.reminderOffset <= 0) return;
            const dueTime = new Date(task.dueDate).getTime();
            if (isNaN(dueTime)) return;
            const alertTime = dueTime - (task.reminderOffset * 60 * 1000);
            const delay = alertTime - now;
            if (delay <= 0 || delay > MAX_DELAY) return;

            reminderTimeoutIds[task.id] = setTimeout(() => {
                checkAndFireReminders();
            }, delay + 200);
        });
    }

    // بتزامن تنبيه مهمة مؤجلة معينة مع الجدولة الأصلية (AlarmManager) عشان يوصل كإشعار
    // حتى لو التطبيق مقفول تمامًا — نفس فكرة syncSelfNoteToNative بالظبط. بتتنادى من
    // جوه scheduleAllReminders لكل مهمة، فمفيش داعي تتنادى لوحدها من مكان تاني.
    function syncTaskReminderToNative(task) {
        if (!(window.AndroidNative && typeof AndroidNative.scheduleTaskReminder === 'function')) return;
        try {
            const hasValidReminder = !task.completed && !task.reminderFired && task.dueDate &&
                task.reminderOffset && task.reminderOffset > 0;
            const dueTime = hasValidReminder ? new Date(task.dueDate).getTime() : NaN;
            const alertTime = hasValidReminder && !isNaN(dueTime) ? dueTime - (task.reminderOffset * 60 * 1000) : NaN;
            if (hasValidReminder && !isNaN(alertTime) && alertTime > Date.now()) {
                AndroidNative.scheduleTaskReminder(task.id, task.title || 'مهمة', alertTime);
            } else if (typeof AndroidNative.cancelTaskReminder === 'function') {
                AndroidNative.cancelTaskReminder(task.id);
            }
        } catch (e) {}
    }

    // بتدور على أي مهمة وصل وقت التنبيه بتاعها ولسه ما ظهرش تنبيهها، وبتطلقه
    // بتتنادى دوريًا (fallback مضمون حتى لو الـ setTimeout اتأخر لأي سبب: تبويب في الخلفية، إلخ)
    function checkAndFireReminders() {
        const now = Date.now();
        let changed = false;
        tasks.forEach(task => {
            if (task.completed || task.reminderFired) return;
            if (!task.dueDate || !task.reminderOffset || task.reminderOffset <= 0) return;
            const dueTime = new Date(task.dueDate).getTime();
            if (isNaN(dueTime)) return;
            const alertTime = dueTime - (task.reminderOffset * 60 * 1000);
            if (now >= alertTime) {
                fireTaskReminder(task);
                task.reminderFired = true;
                changed = true;
                // نلغي المنبه الأصلي المجدول لنفس الميعاد ده عشان مايرنش تاني كإشعار مكرر
                // بعد ما الجافاسكريبت خلاص عرضت التنبيه جوه التطبيق نفسه
                if (window.AndroidNative && typeof AndroidNative.cancelTaskReminder === 'function') {
                    try { AndroidNative.cancelTaskReminder(task.id); } catch (e) {}
                }
            }
        });
        if (changed) localStorage.setItem('app_tasks', JSON.stringify(tasks));
    }

    // بيطلق التنبيه فعليًا: إشعار نظام لو متاح ومسموح بيه (اختياري) + صوت + رسالة واضحة جوه التطبيق (أساسي وشغال دايمًا)
    function fireTaskReminder(task) {
        try {
            if ('Notification' in window && Notification.permission === 'granted') {
                new Notification('⏰ اقترب موعد مهمة', {
                    body: `"${task.title}" — الموعد ${formatDueDateForDisplay(task.dueDate)}`,
                    icon: 'icon-192.png'
                });
            }
        } catch (e) {}
        playReminderBeep();
        showReminderAlertModal(task);
    }

    // صوت تنبيه بسيط متولّد بالكامل جوه المتصفح (مش محتاج ملف صوتي خارجي)
    function playReminderBeep() {
        try {
            const ctx = new (window.AudioContext || window.webkitAudioContext)();
            [0, 0.28, 0.56].forEach(t => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.frequency.value = 880;
                osc.type = 'sine';
                gain.gain.setValueAtTime(0.0001, ctx.currentTime + t);
                gain.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + t + 0.03);
                gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.22);
                osc.connect(gain).connect(ctx.destination);
                osc.start(ctx.currentTime + t);
                osc.stop(ctx.currentTime + t + 0.25);
            });
        } catch (e) {}
        try { if (navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch (e) {}
    }

    // طابور تنبيهات: لو أكتر من مهمة وصل معادها في نفس اللحظة، بتتعرض واحدة ورا التانية
    let reminderAlertQueue = [];
    let reminderAlertShowing = false;

    function showReminderAlertModal(task) {
        reminderAlertQueue.push(task);
        if (!reminderAlertShowing) renderNextReminderAlert();
    }

    function renderNextReminderAlert() {
        if (reminderAlertQueue.length === 0) { reminderAlertShowing = false; return; }
        reminderAlertShowing = true;
        const task = reminderAlertQueue.shift();
        document.getElementById('reminderAlertTaskTitle').textContent = task.title;
        document.getElementById('reminderAlertTaskTime').textContent = formatDueDateForDisplay(task.dueDate);
        document.getElementById('reminderAlertModal').style.display = 'flex';
    }

    function closeReminderAlertModal() {
        document.getElementById('reminderAlertModal').style.display = 'none';
        renderNextReminderAlert();
    }

    // زرار تجربة سريعة يشغّل شكل وصوت التنبيه فورًا (من غير ما نستنى معاد فعلي)، عشان تتأكد إنه شغال عندك
    function testReminderAlert() {
        closeReminderChoiceModal();
        fireTaskReminder({ title: document.getElementById('taskTitle').value || 'مهمة تجريبية', dueDate: new Date().toISOString() });
    }

    