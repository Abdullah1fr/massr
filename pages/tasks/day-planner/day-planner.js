/* pages/tasks/day-planner/day-planner.js — نافذة "تخطيط اليوم": مصغّر لقسمين بس من التطبيق (المهام + الملاحظات) مربوطين بيوم معيّن */
// =============================
    // نافذة "تخطيط اليوم": مصغّر لقسمين بس من التطبيق (المهام + الملاحظات) مربوطين بيوم معيّن
    // =============================
    function savePlannedDays() {
        localStorage.setItem('app_planned_days', JSON.stringify(plannedDays));
    }

    // بتتأكد إن يوم معيّن عنده هيكل { tasks: [], notes: [] } (بتحوّل الشكل القديم لو كان مصفوفة مباشرة)
    function ensurePlannedDayShape(dateKey) {
        const existing = plannedDays[dateKey];
        if (!existing) { plannedDays[dateKey] = { tasks: [], notes: [] }; }
        else if (Array.isArray(existing)) { plannedDays[dateKey] = { tasks: existing, notes: [] }; }
        else {
            if (!Array.isArray(existing.tasks)) existing.tasks = [];
            if (!Array.isArray(existing.notes)) existing.notes = [];
        }
        return plannedDays[dateKey];
    }

    function populatePlannerCategorySelect() {
        const sel = document.getElementById('plannerTaskCategory');
        if (!sel) return;
        sel.innerHTML = categories.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    }

    let plannerActiveTab = 'tasks';
    let editingPlannedNoteId = null;

    function switchPlannerTab(tab) {
        plannerActiveTab = tab;
        const tasksPane = document.getElementById('plannerTasksPane');
        const notesPane = document.getElementById('plannerNotesPane');
        const tasksBtn = document.getElementById('plannerTabTasksBtn');
        const notesBtn = document.getElementById('plannerTabNotesBtn');
        if (tab === 'notes') {
            tasksPane.style.display = 'none';
            notesPane.style.display = 'block';
            tasksBtn.className = 'btn btn-secondary';
            notesBtn.className = 'btn';
        } else {
            tasksPane.style.display = 'block';
            notesPane.style.display = 'none';
            tasksBtn.className = 'btn';
            notesBtn.className = 'btn btn-secondary';
        }
    }

    function openDayPlanner(dateKey, mode) {
        currentPlannerDateKey = dateKey;
        ensurePlannedDayShape(dateKey);
        const dayNamesFull = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
        const monthsShort = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
        const d = new Date(dateKey + 'T00:00:00');
        const title = document.getElementById('dayPlannerTitle');
        if (title) title.textContent = `🗓️ خطة يوم ${dayNamesFull[d.getDay()]} - ${d.getDate()} ${monthsShort[d.getMonth()]} ${d.getFullYear()}`;
        populatePlannerCategorySelect();
        const titleInput = document.getElementById('plannerTaskTitle');
        if (titleInput) titleInput.value = '';
        editingPlannedNoteId = null;
        document.getElementById('plannerNoteTitle').value = '';
        document.getElementById('plannerNoteContent').value = '';
        document.getElementById('plannerNoteSubmitBtn').textContent = '➕ إضافة ملاحظة للخطة';
        switchPlannerTab('tasks');
        renderDayPlannerList();
        renderDayPlannerNotesList();
        document.getElementById('dayPlannerModal').style.display = 'flex';
    }

    function closeDayPlanner() {
        document.getElementById('dayPlannerModal').style.display = 'none';
        currentPlannerDateKey = null;
        editingPlannedNoteId = null;
    }

    function saveDayPlannerAndClose() {
        savePlannedDays();
        // لو الخطة كانت ليوم النهاردة نفسه (أو يوم فات)، تتحول فورًا لمهام وملاحظات حقيقية من غير ما ننتظر تغيير اليوم
        const released = releaseDuePlannedDays();
        renderWeeklyCalendar();
        if (released) renderTasks();
        closeDayPlanner();
        showToast('اتحفظت خطة اليوم ✅');
    }

    // -------- المهام المخططة --------
    function addPlannedTask() {
        if (!currentPlannerDateKey) return;
        const titleInput = document.getElementById('plannerTaskTitle');
        const title = titleInput.value.trim();
        if (!title) { showToast('اكتب اسم المهمة أولًا ✍️'); titleInput.focus(); return; }
        const category = document.getElementById('plannerTaskCategory').value || categories[0];
        const priority = document.getElementById('plannerTaskPriority').value || 'pri-medium';

        const dayPlan = ensurePlannedDayShape(currentPlannerDateKey);
        dayPlan.tasks.push({
            id: Date.now() + Math.floor(Math.random() * 100000),
            title, category, priority,
            durationMinutes: 25
        });
        savePlannedDays();
        titleInput.value = '';
        renderDayPlannerList();
        renderWeeklyCalendar();
        titleInput.focus();
    }

    function deletePlannedTask(dateKey, id) {
        const dayPlan = plannedDays[dateKey];
        if (!dayPlan) return;
        dayPlan.tasks = (dayPlan.tasks || []).filter(t => t.id !== id);
        if (dayPlan.tasks.length === 0 && dayPlan.notes.length === 0) delete plannedDays[dateKey];
        savePlannedDays();
        renderDayPlannerList();
        renderWeeklyCalendar();
    }

    function renderDayPlannerList() {
        const container = document.getElementById('dayPlannerList');
        if (!container || !currentPlannerDateKey) return;
        const items = (plannedDays[currentPlannerDateKey] || {}).tasks || [];
        if (items.length === 0) {
            container.innerHTML = `<div style="text-align:center; padding:12px 5px; color:var(--text-secondary); font-size:0.85rem;">📭 لسه معملتش مهام لليوم ده</div>`;
            return;
        }
        const priorityText = { 'pri-highest': '🔴 مهم جدًا', 'pri-high': '🟠 مهم', 'pri-medium': '🟡 متوسط', 'pri-low': '🔵 منخفض' };
        container.innerHTML = items.map(t => `
            <div class="task-card" style="margin:0;">
                <div class="task-title">${escapeHtml(t.title)}</div>
                <div class="task-meta" style="margin-bottom:6px;">
                    <span class="tag-badge">${aiFlagHtml(escapeHtml(t.category))}</span>
                    <span>${priorityText[t.priority] || ''}</span>
                </div>
                <div style="display:flex; gap:5px;">
                    <button class="icon-btn" style="color:var(--danger);" title="حذف" onclick="deletePlannedTask('${currentPlannerDateKey}', ${t.id})"><span>🗑️</span><span class="icon-btn-label">حذف</span></button>
                </div>
            </div>
        `).join('');
    }

    // -------- الملاحظات المخططة --------
    function addOrUpdatePlannedNote() {
        if (!currentPlannerDateKey) return;
        const titleInput = document.getElementById('plannerNoteTitle');
        const contentInput = document.getElementById('plannerNoteContent');
        const title = titleInput.value.trim() || 'ملاحظة بدون عنوان';
        const content = contentInput.value.trim();
        if (!content) { showToast('اكتب محتوى الملاحظة أولًا ✍️'); contentInput.focus(); return; }

        const dayPlan = ensurePlannedDayShape(currentPlannerDateKey);
        if (editingPlannedNoteId !== null) {
            const note = dayPlan.notes.find(n => n.id === editingPlannedNoteId);
            if (note) { note.title = title; note.content = content; }
            editingPlannedNoteId = null;
            document.getElementById('plannerNoteSubmitBtn').textContent = '➕ إضافة ملاحظة للخطة';
        } else {
            dayPlan.notes.push({ id: Date.now() + Math.floor(Math.random() * 100000), title, content });
        }
        savePlannedDays();
        titleInput.value = '';
        contentInput.value = '';
        renderDayPlannerNotesList();
        renderWeeklyCalendar();
    }

    function editPlannedNote(dateKey, id) {
        const dayPlan = plannedDays[dateKey];
        if (!dayPlan) return;
        const note = (dayPlan.notes || []).find(n => n.id === id);
        if (!note) return;
        editingPlannedNoteId = id;
        document.getElementById('plannerNoteTitle').value = note.title;
        document.getElementById('plannerNoteContent').value = note.content;
        document.getElementById('plannerNoteSubmitBtn').textContent = '💾 حفظ التعديل';
        document.getElementById('plannerNoteContent').focus();
    }

    function deletePlannedNote(dateKey, id) {
        const dayPlan = plannedDays[dateKey];
        if (!dayPlan) return;
        dayPlan.notes = (dayPlan.notes || []).filter(n => n.id !== id);
        if (editingPlannedNoteId === id) {
            editingPlannedNoteId = null;
            document.getElementById('plannerNoteTitle').value = '';
            document.getElementById('plannerNoteContent').value = '';
            document.getElementById('plannerNoteSubmitBtn').textContent = '➕ إضافة ملاحظة للخطة';
        }
        if ((dayPlan.tasks || []).length === 0 && dayPlan.notes.length === 0) delete plannedDays[dateKey];
        savePlannedDays();
        renderDayPlannerNotesList();
        renderWeeklyCalendar();
    }

    function renderDayPlannerNotesList() {
        const container = document.getElementById('dayPlannerNotesList');
        if (!container || !currentPlannerDateKey) return;
        const items = (plannedDays[currentPlannerDateKey] || {}).notes || [];
        if (items.length === 0) {
            container.innerHTML = `<div style="text-align:center; padding:12px 5px; color:var(--text-secondary); font-size:0.85rem;">📭 لسه معملتش ملاحظات لليوم ده</div>`;
            return;
        }
        container.innerHTML = items.map(n => `
            <div class="task-card" style="margin:0;">
                <div class="task-title">${escapeHtml(n.title)}</div>
                <div class="task-meta" style="margin-bottom:6px; white-space:pre-wrap; color:var(--text-secondary); font-size:0.72rem;">${escapeHtml(n.content)}</div>
                <div style="display:flex; gap:5px;">
                    <button class="icon-btn" title="تعديل" onclick="editPlannedNote('${currentPlannerDateKey}', ${n.id})"><span>✏️</span><span class="icon-btn-label">تعديل</span></button>
                    <button class="icon-btn" style="color:var(--danger);" title="حذف" onclick="deletePlannedNote('${currentPlannerDateKey}', ${n.id})"><span>🗑️</span><span class="icon-btn-label">حذف</span></button>
                </div>
            </div>
        `).join('');
    }

    // بتحوّل خطط الأيام اللي وصل معادها (يوم النهاردة أو قبل كده احتياطًا لو التطبيق كان مقفول) إلى مهام وملاحظات
    // حقيقية في الأقسام العادية، وتشيلها من التقويم الأسبوعي — من غير ما تلمس أي مهمة أو ميزة تانية
    function releaseDuePlannedDays() {
        const todayKey = getDateKey();
        let changed = false;
        Object.keys(plannedDays).forEach(key => {
            if (key <= todayKey) {
                const dayPlan = ensurePlannedDayShape(key);
                (dayPlan.tasks || []).forEach((item, idx) => {
                    tasks.push({
                        id: Date.now() + idx + Math.floor(Math.random() * 100000),
                        title: item.title,
                        priority: item.priority || 'pri-medium',
                        category: item.category || categories[0],
                        repeat: 'none',
                        repeatDay: null,
                        repeatInterval: null,
                        repeatCount: null,
                        repeatDone: 0,
                        repeatAnchorDate: null,
                        dueDate: '',
                        durationMinutes: item.durationMinutes || 25,
                        reminderOffset: 0,
                        reminderFired: false,
                        linkedNoteId: null,
                        completed: false,
                        createdDate: new Date().toISOString(),
                        completedDate: null,
                        subtasks: [],
                        postponeCount: 0,
                        postponed: false
                    });
                });
                (dayPlan.notes || []).forEach(item => {
                    notePages.push({
                        id: Date.now() + Math.floor(Math.random() * 100000),
                        title: getUniqueNoteTitle(item.title || 'ملاحظة بدون عنوان'),
                        content: escapeHtml(item.content || '').replace(/\n/g, '<br>')
                    });
                });
                if ((dayPlan.tasks || []).length || (dayPlan.notes || []).length) changed = true;
                delete plannedDays[key];
            }
        });
        if (changed) {
            localStorage.setItem('app_tasks', JSON.stringify(tasks));
            saveNotesToLocal();
            savePlannedDays();
        }
        return changed;
    }

    function addTask() {
        const titleInput = document.getElementById('taskTitle');
        const title = titleInput.value.trim();
        if (!title) { showToast('اكتب اسم المهمة أولًا ✍️'); titleInput.focus(); return; }

        const repeatValue = document.getElementById('taskRepeat').value || 'none';
        const repeatInterval = repeatValue === 'custom' ? (parseInt(document.getElementById('taskRepeatInterval').value) || 2) : null;
        const repeatCount = repeatValue === 'custom' ? (parseInt(document.getElementById('taskRepeatCount').value) || 5) : null;

        // وضع التعديل: نحدّث المهمة الموجودة بدل إضافة مهمة جديدة
        if (editingTaskId !== null) {
            const task = tasks.find(t => t.id === editingTaskId);
            if (task) {
                task.title = title;
                task.priority = document.getElementById('taskPriority').value || 'pri-medium';
                task.category = document.getElementById('taskCategorySelect').value || categories[0];
                const oldRepeat = task.repeat;
                task.repeat = repeatValue;
                task.repeatDay = repeatValue === 'weekly' ? (task.repeatDay !== null && task.repeatDay !== undefined && oldRepeat === 'weekly' ? task.repeatDay : new Date().getDay()) : null;
                if (repeatValue === 'custom') {
                    task.repeatInterval = repeatInterval;
                    task.repeatCount = repeatCount;
                    if (oldRepeat !== 'custom' || !task.repeatAnchorDate) task.repeatAnchorDate = new Date().toISOString();
                    if (oldRepeat !== 'custom') task.repeatDone = 0;
                } else {
                    task.repeatInterval = null;
                    task.repeatCount = null;
                    task.repeatDone = 0;
                    task.repeatAnchorDate = null;
                }
                // الموعد مبقاش بيتحرر من فورم إضافة/تعديل المهمة — بيتغيّر بس من زرار "تأجيل" ⏰،
                // فمبنلمسوش هنا عشان موعد التأجيل (لو موجود) يفضل زي ما هو
                task.durationMinutes = parseInt(document.getElementById('taskDuration').value) || 25;
                task.reminderOffset = parseInt(document.getElementById('taskReminderOffset').value) || 0;
                task.reminderFired = false;
                saveAndRenderTasks();
                ensureReminderPermissionIfNeeded(task.reminderOffset);
                showToast('تم حفظ تعديلات المهمة ✅');
            }
            cancelEditTask();
            return;
        }

        const reminderOffsetVal = parseInt(document.getElementById('taskReminderOffset').value) || 0;
        const newTask = {
            id: Date.now(),
            title: title,
            priority: document.getElementById('taskPriority').value || 'pri-medium',
            category: document.getElementById('taskCategorySelect').value || categories[0],
            repeat: repeatValue,
            // ليوم تكرار المهمة الأسبوعية: نفس يوم الأسبوع اللي اتعملت فيه (0=أحد ... 6=سبت)
            repeatDay: repeatValue === 'weekly' ? new Date().getDay() : null,
            // لتكرار المهمة المخصص: كل كام يوم، وعدد مرات التكرار المطلوبة، وتاريخ البداية اللي بيتحسب منه الفاصل
            repeatInterval: repeatInterval,
            repeatCount: repeatCount,
            repeatDone: 0,
            repeatAnchorDate: repeatValue === 'custom' ? new Date().toISOString() : null,
            // الموعد فاضي لحد ما تأجّل المهمة من زرار "تأجيل" ⏰ (مش بيتحدد من فورم الإضافة)
            dueDate: '',
            durationMinutes: parseInt(document.getElementById('taskDuration').value) || 25,
            // بالدقايق قبل الموعد اللي هيتبعت فيها تنبيه، 0 = بدون تنبيه
            reminderOffset: reminderOffsetVal,
            reminderFired: false,
            // معرّف صفحة الملاحظة المرتبطة بالمهمة (لو اتعملت من زرار 📝 ملاحظة)
            linkedNoteId: null,
            completed: false,
            createdDate: new Date().toISOString(),
            completedDate: null,
            subtasks: [],
            postponeCount: 0
        };

        tasks.push(newTask);
        saveAndRenderTasks();
        ensureReminderPermissionIfNeeded(reminderOffsetVal);
        titleInput.value = '';
        document.getElementById('taskReminderOffset').value = '0';
        updateReminderBtnLabel();
        showToast('تمت إضافة المهمة بنجاح ✅');
    }

    // =============================
    // 4.1 تعديل المهام
    // =============================
    function editTask(id) {
        const task = tasks.find(t => t.id === id);
        if (!task) return;
        editingTaskId = id;

        document.getElementById('taskTitle').value = task.title;
        document.getElementById('taskPriority').value = task.priority || 'pri-medium';
        document.getElementById('taskCategorySelect').value = task.category || categories[0];
        document.getElementById('taskRepeat').value = task.repeat || 'none';
        updateCategoryPickerButtonLabel();
        updateRepeatPickerButtonLabel();
        updatePriorityPickerButtonLabel();
        if (task.repeat === 'custom') {
            document.getElementById('taskRepeatInterval').value = task.repeatInterval || 2;
            document.getElementById('taskRepeatCount').value = task.repeatCount || 5;
        }
        toggleCustomRepeatInput();
        document.getElementById('taskDuration').value = task.durationMinutes || 25;
        document.getElementById('taskReminderOffset').value = String(task.reminderOffset || 0);
        updateReminderBtnLabel();

        const submitBtn = document.getElementById('taskSubmitBtn');
        if (submitBtn) submitBtn.innerText = '💾 حفظ التعديل';
        const cancelRow = document.getElementById('editCancelRow');
        if (cancelRow) cancelRow.style.display = 'block';

        switchTab('tasks');
        document.getElementById('taskTitle').focus();
        showToast('عدّل بيانات المهمة ثم اضغط "حفظ التعديل" ✏️');
    }

    function cancelEditTask() {
        editingTaskId = null;
        document.getElementById('taskTitle').value = '';
        document.getElementById('taskPriority').value = 'pri-medium';
        document.getElementById('taskRepeat').value = 'none';
        updateRepeatPickerButtonLabel();
        updatePriorityPickerButtonLabel();
        document.getElementById('taskRepeatInterval').value = 2;
        document.getElementById('taskRepeatCount').value = 5;
        toggleCustomRepeatInput();
        document.getElementById('taskDuration').value = 25;
        document.getElementById('taskReminderOffset').value = '0';
        updateReminderBtnLabel();
        const submitBtn = document.getElementById('taskSubmitBtn');
        if (submitBtn) submitBtn.innerText = 'إضافة ➕';
        const cancelRow = document.getElementById('editCancelRow');
        if (cancelRow) cancelRow.style.display = 'none';
    }

    