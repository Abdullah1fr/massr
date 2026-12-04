/* pages/tasks/subtasks/subtasks.js — 4.2 المهام الفرعية */
// =============================
    // 4.2 المهام الفرعية
    // =============================
    function toggleSubtasksView(taskId) {
        if (openSubtaskIds.has(taskId)) openSubtaskIds.delete(taskId);
        else openSubtaskIds.add(taskId);
        renderTasks();
    }

    function addSubtask(taskId) {
        const input = document.getElementById(`subtaskInput-${taskId}`);
        if (!input) return;
        const title = input.value.trim();
        if (!title) return;
        const task = tasks.find(t => t.id === taskId);
        if (!task) return;
        if (!task.subtasks) task.subtasks = [];
        task.subtasks.push({ id: Date.now(), title: title, completed: false });
        openSubtaskIds.add(taskId);
        localStorage.setItem('app_tasks', JSON.stringify(tasks));
        renderTasks();
        setTimeout(() => {
            const newInput = document.getElementById(`subtaskInput-${taskId}`);
            if (newInput) newInput.focus();
        }, 0);
    }

    function toggleSubtask(taskId, subId) {
        const task = tasks.find(t => t.id === taskId);
        if (!task) return;
        const sub = (task.subtasks || []).find(s => s.id === subId);
        if (!sub) return;
        sub.completed = !sub.completed;
        if (sub.completed) playJoyfulSound();
        openSubtaskIds.add(taskId);
        localStorage.setItem('app_tasks', JSON.stringify(tasks));
        renderTasks();
    }

    function deleteSubtask(taskId, subId) {
        const task = tasks.find(t => t.id === taskId);
        if (!task) return;
        task.subtasks = (task.subtasks || []).filter(s => s.id !== subId);
        openSubtaskIds.add(taskId);
        localStorage.setItem('app_tasks', JSON.stringify(tasks));
        renderTasks();
    }

    // بيسجّل تأجيل المهمة لموعد جديد، وبعد 3 تأجيلات بيقترح تقسيمها لمهام أصغر
    let postponingTaskId = null;
    let postponeReturnToList = false;

    function postponeTask(id) {
        const task = tasks.find(t => t.id === id);
        if (!task) return;
        postponingTaskId = id;

        const base = task.dueDate ? new Date(task.dueDate) : new Date();
        if (isNaN(base.getTime())) base.setTime(Date.now());
        const suggested = new Date(base.getTime() + 24 * 60 * 60 * 1000);

        document.getElementById('postponeDayInput').value = suggested.getDate();
        document.getElementById('postponeMonthInput').value = suggested.getMonth() + 1;
        document.getElementById('postponeYearInput').value = suggested.getFullYear();
        const suggestedHours24 = suggested.getHours();
        const suggestedAmPm = suggestedHours24 >= 12 ? 'PM' : 'AM';
        let suggestedHours12 = suggestedHours24 % 12;
        if (suggestedHours12 === 0) suggestedHours12 = 12;
        document.getElementById('postponeHourInput').value = suggestedHours12;
        document.getElementById('postponeAmPmInput').value = suggestedAmPm;
        document.getElementById('postponeMinuteInput').value = suggested.getMinutes();

        document.getElementById('postponeModal').style.display = 'flex';
    }

    function closePostponeModal() {
        document.getElementById('postponeModal').style.display = 'none';
        postponingTaskId = null;
        if (postponeReturnToList) { postponeReturnToList = false; openPostponedTasksModal(); }
    }

    function savePostponeModal() {
        const task = tasks.find(t => t.id === postponingTaskId);
        if (!task) { closePostponeModal(); return; }

        const day = parseInt(document.getElementById('postponeDayInput').value);
        const month = parseInt(document.getElementById('postponeMonthInput').value);
        const year = parseInt(document.getElementById('postponeYearInput').value);
        let hour12 = parseInt(document.getElementById('postponeHourInput').value);
        if (!hour12 || hour12 < 1 || hour12 > 12) hour12 = 12;
        const amPm = document.getElementById('postponeAmPmInput').value;
        const minute = parseInt(document.getElementById('postponeMinuteInput').value) || 0;

        if (!day || !month || !year) { showToast('اكتب اليوم والشهر والسنة كاملين ✍️'); return; }

        let hour = hour12 % 12;
        if (amPm === 'PM') hour += 12;

        const pad = n => String(n).padStart(2, '0');
        const newVal = `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}`;
        const testDate = new Date(newVal);
        if (isNaN(testDate.getTime())) { showToast('التاريخ المدخل مش صحيح ⚠️'); return; }

        task.dueDate = newVal;
        task.postponeCount = (task.postponeCount || 0) + 1;
        task.postponed = true;
        task.reminderFired = false;
        saveAndRenderTasks();
        closePostponeModal();

        if (task.postponeCount >= 3) {
            showToast(`اتأجلت المهمة دي ${task.postponeCount} مرات 💡 جرب تقسيمها لمهام أصغر`);
        } else {
            showToast('تم تأجيل المهمة ⏰ وهتظهر تاني في معادها الجديد');
        }
    }

    // بتشيل علامة "مؤجلة" عن أي مهمة وصل معادها، عشان ترجع تظهر في القائمة العادية تلقائيًا
    function releaseDuePostponedTasks() {
        const now = Date.now();
        let changed = false;
        tasks.forEach(task => {
            if (task.postponed && task.dueDate) {
                const due = new Date(task.dueDate).getTime();
                if (!isNaN(due) && due <= now) {
                    task.postponed = false;
                    changed = true;
                }
            }
        });
        if (changed) {
            localStorage.setItem('app_tasks', JSON.stringify(tasks));
        }
        return changed;
    }

    function updatePostponedBadge() {
        const badge = document.getElementById('postponedCountBadge');
        if (!badge) return;
        const count = tasks.filter(t => t.postponed && !t.completed).length;
        badge.textContent = count > 0 ? ` (${count})` : '';
    }

    function openPostponedTasksModal() {
        renderPostponedTasksList();
        document.getElementById('postponedTasksModal').style.display = 'flex';
    }

    function closePostponedTasksModal() {
        document.getElementById('postponedTasksModal').style.display = 'none';
    }

    function renderPostponedTasksList() {
        const container = document.getElementById('postponedTasksList');
        if (!container) return;
        const postponed = tasks.filter(t => t.postponed && !t.completed);
        if (postponed.length === 0) {
            container.innerHTML = `<div style="text-align:center; padding:15px 5px; color:var(--text-secondary); font-size:0.85rem;">📭 مفيش مهام مؤجلة دلوقتي</div>`;
            return;
        }
        postponed.sort((a, b) => new Date(a.dueDate || 0) - new Date(b.dueDate || 0));
        container.innerHTML = postponed.map(task => {
            const d = task.dueDate ? new Date(task.dueDate) : null;
            const dateLabel = (d && !isNaN(d.getTime())) ? d.toLocaleString('ar-EG', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'بدون معاد';
            return `
                <div class="task-card" style="margin:0;">
                    <div class="task-title">${escapeHtml(task.title)}</div>
                    <div class="task-meta" style="margin-bottom:8px;">
                        <span class="tag-badge">${aiFlagHtml(escapeHtml(task.category))}</span>
                        <span>⏰ هتظهر تاني في: ${dateLabel}</span>
                    </div>
                    <div style="display:flex; gap:5px; flex-wrap:wrap;">
                        <button class="icon-btn" title="غيّر معاد التأجيل" onclick="editPostponeDate(${task.id})"><span>✏️</span><span class="icon-btn-label">غيّر المعاد</span></button>
                        <button class="icon-btn" title="رجّعها نشطة" onclick="cancelPostpone(${task.id})"><span>↩️</span><span class="icon-btn-label">رجّعها نشطة</span></button>
                        <button class="icon-btn" style="color:var(--danger);" title="حذف" onclick="deleteTask(${task.id})"><span>🗑️</span><span class="icon-btn-label">حذف</span></button>
                    </div>
                </div>`;
        }).join('');
    }

    function editPostponeDate(id) {
        closePostponedTasksModal();
        postponeReturnToList = true;
        postponeTask(id);
    }

    function cancelPostpone(id) {
        const task = tasks.find(t => t.id === id);
        if (!task) return;
        task.postponed = false;
        saveAndRenderTasks();
        renderPostponedTasksList();
        showToast('اتلغى تأجيل المهمة، رجعت للقائمة العادية 👍');
    }

    function openSubtasksForSplit(id) {
        openSubtaskIds.add(id);
        renderTasks();
        setTimeout(() => {
            const input = document.getElementById(`subtaskInput-${id}`);
            if (input) input.focus();
            const el = document.getElementById(`subtasks-${id}`);
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 0);
    }

    // رسائل تشجيعية وحماسية متنوعة بتظهر عشوائيًا كل ما المستخدم يخلّص مهمة
    const smartCompletionCheerMessages = [
        'أحسنت! تم إنجاز المهمة 🎉',
        'كده كده! خطوة كمان لقدام 🚀',
        'ممتاز! استمر بنفس الحماس 🔥',
        'برافو عليك! إنجاز جديد يتضاف 🏆',
        'تحفة! مافيش حاجة توقفك 💪',
        'جامد! يوم منتج فعلًا 🌟',
        'ياه! كده بتقرب من هدفك أكتر 🎯',
        'عاش! كده احنا ماشيين صح ✅',
        'رائع! خليك كده مستمر 🌈',
        'حلو أوي! خطوة بخطوة لحد ما تخلص كله 🙌'
    ];
    function pickCompletionCheerMessage() {
        return smartCompletionCheerMessages[Math.floor(Math.random() * smartCompletionCheerMessages.length)];
    }

    // بتحدد حالة "مكتملة/غير مكتملة" لمهمة مباشرة (من غير toggle، ومن غير أي لمس للـ DOM) —
    // آمنة تُستخدم من صفحة headless (لما كود الأندرويد الأصلي يفتح الصفحة في الخلفية).
    // مستخدمة من: 1) المؤقت لما يخلص وفيه مهمة مربوطة بيه، 2) أمر "completeFocusTask" /
    // "undoFocusTask" الجايين من FocusTimerReceiver / FocusTimerUndoReceiver.
    function nativeSetTaskCompletion(id, completed) {
        const task = tasks.find(item => item.id === id);
        if (!task) return false;
        task.completed = completed;
        task.completedDate = completed ? new Date().toISOString() : null;
        if (completed) {
            const allTime = parseInt(localStorage.getItem('app_tasks_completed_alltime') || '0') + 1;
            localStorage.setItem('app_tasks_completed_alltime', allTime);
            completedHistory.push({ id: Date.now(), taskId: task.id, title: task.title, category: task.category, date: task.completedDate });
            localStorage.setItem('app_completed_history', JSON.stringify(completedHistory));
        }
        localStorage.setItem('app_tasks', JSON.stringify(tasks));
        if (completed) { try { if (!new URLSearchParams(location.search).get('nativeAction') && typeof window.spTaskEvent === 'function') window.spTaskEvent(task); } catch (e) {} }
        return true;
    }

    function toggleTask(id) {
        const task = tasks.find(item => item.id === id);
        if (!task) return;
        task.completed = !task.completed;
        if (task.completed) {
            playJoyfulSound();
            task.completedDate = new Date().toISOString();
            showToast(pickCompletionCheerMessage());
            const allTime = parseInt(localStorage.getItem('app_tasks_completed_alltime') || '0') + 1;
            localStorage.setItem('app_tasks_completed_alltime', allTime);
            checkAndAwardBadges();
            // نسجّل الإنجاز في السجل الداخلي (باسم المهمة وتصنيفها وتاريخها) حتى لو اتمسحت المهمة بعدين
            completedHistory.push({ id: Date.now(), taskId: task.id, title: task.title, category: task.category, date: task.completedDate });
            localStorage.setItem('app_completed_history', JSON.stringify(completedHistory));
        } else {
            task.completedDate = null;
        }
        saveAndRenderTasks();
        // الخطوة 7: إنجاز المهمة يوصل فورًا للـXP والأوسمة والمنافسة والتحديات
        if (task.completed) { try { if (typeof window.spTaskEvent === 'function') window.spTaskEvent(task); } catch (e) {} }
    }

    // بتحوّل مهمة متكررة (يومي/أسبوعي) إلى "بدون تكرار" — تفضل موجودة النهارده بس وتتمسح تلقائيًا بكرة ومش هتظهر تاني
    function stopRepeat(id) {
        const task = tasks.find(item => item.id === id);
        if (!task) return;
        task.repeat = 'none';
        task.repeatDay = null;
        saveAndRenderTasks();
        showToast('تم إيقاف التكرار ⏳ (المهمة هتفضل موجودة النهارده بس)');
    }

    function deleteTask(id) {
        const task = tasks.find(item => item.id === id);
        if (!task || !confirm(`هل تريد حذف المهمة "${task.title}"؟`)) return;
        tasks = tasks.filter(item => item.id !== id);
        if (activeTaskId === id) detachActiveTask();
        if (editingTaskId === id) cancelEditTask();
        openSubtaskIds.delete(id);
        saveAndRenderTasks();
        if (document.getElementById('postponedTasksModal').style.display === 'flex') renderPostponedTasksList();
        showToast('تم حذف المهمة 🗑️');
    }

    function saveAndRenderTasks() {
        localStorage.setItem('app_tasks', JSON.stringify(tasks));
        renderTasks();
        scheduleAllReminders();
    }

    // =============================
    // الديدلاين والتنبيهات: جدولة/إلغاء تنبيهات المهام
    // =============================
    // بيحسب نص وصف مدة التنبيه لعرضها كبادچ جنب المهمة
    function formatReminderOffsetLabel(mins) {
        if (!mins || mins <= 0) return 'بدون تنبيه';
        if (mins >= 1440 && mins % 1440 === 0) { const d = mins / 1440; return `قبلها بـ ${d} ${d === 1 ? 'يوم' : 'يوم'}`; }
        if (mins >= 60 && mins % 60 === 0) { const h = mins / 60; return h === 1 ? 'قبلها بساعة' : `قبلها بـ ${h} ساعات`; }
        return `قبلها بـ ${mins} دقيقة`;
    }

    