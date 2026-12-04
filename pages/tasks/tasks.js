/* pages/tasks/tasks.js — 4. نظام إدارة المهام */
// =============================
    // 4. نظام إدارة المهام
    // =============================
    function renderTasks() {
        const list = document.getElementById('taskList');
        if (!list) return;
        list.innerHTML = '';

        releaseDuePostponedTasks();

        const todayWeekday = new Date().getDay();
        const todayMidnightForFilter = new Date();
        todayMidnightForFilter.setHours(0, 0, 0, 0);
        const filteredTasks = tasks.filter(task => {
            // المهام المؤجلة بتتخفي من القائمة العادية وتتحط في قائمة "المهام المؤجلة" لحد ما يجي معادها
            if (task.postponed && !task.completed) return false;
            if (currentCategoryFilter !== 'all' && task.category !== currentCategoryFilter) return false;
            // المهام "تكرار أسبوعي" بتتخفي طول الأسبوع وتظهر بس في نفس يوم الأسبوع اللي اتعملت فيه
            if (task.repeat === 'weekly') {
                const rDay = (task.repeatDay !== null && task.repeatDay !== undefined) ? task.repeatDay : new Date(task.createdDate).getDay();
                return rDay === todayWeekday;
            }
            // المهام "تكرار مخصص" بتظهر بس في الأيام اللي بتوافق الفاصل الزمني المحدد
            if (task.repeat === 'custom') {
                return isCustomRepeatDueToday(task, todayMidnightForFilter);
            }
            return true;
        });
        updatePostponedBadge();
        if (filteredTasks.length === 0) {
            list.innerHTML = `<li style="text-align:center; padding:25px 10px; color:var(--text-secondary); font-size:0.85rem;">📭 لا توجد مهام هنا حاليًا</li>`;
            return;
        }

        const priorityOrder = { 'pri-highest': 1, 'pri-high': 2, 'pri-medium': 3, 'pri-low': 4 };
        filteredTasks.sort((a, b) => {
            if (a.completed !== b.completed) return a.completed ? 1 : -1;
            return (priorityOrder[a.priority] || 5) - (priorityOrder[b.priority] || 5);
        });

        filteredTasks.forEach(task => {
            const li = document.createElement('li');
            li.className = `task-card ${task.completed ? 'completed' : ''}`;
            li.dataset.taskId = task.id;
            
            let priorityText = '🟡 متوسط الأهمية';
            if (task.priority === 'pri-highest') priorityText = '🔴 مهم جدًا';
            if (task.priority === 'pri-high') priorityText = '🟠 مهم';
            if (task.priority === 'pri-low') priorityText = '🔵 منخفض الأهمية';

            // ليبل التكرار (زي ليبل الأولوية بالظبط) — مش زرار، مجرد وصف لحالة المهمة
            let repeatText = '';
            if (task.repeat === 'daily') repeatText = '🔁 يومي';
            else if (task.repeat === 'weekly') repeatText = '🔁 أسبوعي';
            else if (task.repeat === 'custom') repeatText = `🔁 كل ${task.repeatInterval || 2} يوم (${Math.min((task.repeatDone || 0) + 1, task.repeatCount || 1)}/${task.repeatCount || '∞'})`;
            else repeatText = '⏳ بدون تكرار';

            const subtasks = task.subtasks || [];
            const doneSub = subtasks.filter(s => s.completed).length;
            const isOpen = openSubtaskIds.has(task.id);

            li.innerHTML = `
                <div class="task-main">
                    <div class="task-left">
                        <input type="checkbox" ${task.completed ? 'checked' : ''} onchange="toggleTask(${task.id})">
                        <div>
                            <div class="task-title">${escapeHtml(task.title)}</div>
                            <div class="task-meta">
                                <span class="tag-badge">${aiFlagHtml(escapeHtml(task.category))}</span>
                                <span>⏱️ ${task.durationMinutes || 25} د</span>
                                <span>${priorityText}</span>
                                <span>${repeatText}</span>
                                ${(task.reminderOffset > 0 && task.dueDate) ? `<span>🔔 ${formatReminderOffsetLabel(task.reminderOffset)}</span>` : ''}
                                ${(task.duelRef && typeof window.spDuelChip === 'function') ? window.spDuelChip(task) : ''}
                            </div>
                        </div>
                    </div>
                    <div class="task-actions-row">
                        <button class="icon-btn" title="ابدأ المؤقت" onclick="attachToTimer(${task.id})"><span>⏱️</span><span class="icon-btn-label">مؤقت</span></button>
                        ${!task.completed ? `<button class="icon-btn" title="تأجيل المهمة" onclick="postponeTask(${task.id})"><span>⏰</span><span class="icon-btn-label">تأجيل</span></button>` : ''}
                        <button class="icon-btn" title="تعديل المهمة" onclick="editTask(${task.id})"><span>✏️</span><span class="icon-btn-label">تعديل</span></button>
                        ${task.repeat !== 'none' ? `<button class="icon-btn" title="إيقاف التكرار (تفضل موجودة النهارده بس)" onclick="stopRepeat(${task.id})"><span>🚫🔁</span><span class="icon-btn-label">إيقاف</span></button>` : ''}
                        <button class="icon-btn" style="color:var(--danger);" title="حذف" onclick="deleteTask(${task.id})"><span>🗑️</span><span class="icon-btn-label">حذف</span></button>
                    </div>
                </div>
                ${(!task.completed && (task.postponeCount || 0) >= 3) ? `
                <div class="split-suggestion">
                    <span>💡 اتأجلت ${task.postponeCount} مرات، جرب تقسيمها لمهام أصغر</span>
                    <button onclick="openSubtasksForSplit(${task.id})">قسّمها ✂️</button>
                </div>` : ''}
                <div class="task-extra-actions">
                    <button class="subtasks-toggle-btn" onclick="toggleSubtasksView(${task.id})">📋 مهام فرعية (${doneSub}/${subtasks.length}) ${isOpen ? '▲' : '▼'}</button>
                    <button class="subtasks-toggle-btn" onclick="openTaskNote(${task.id})">📝 ${task.linkedNoteId ? 'فتح الملاحظة' : 'ملاحظة'}</button>
                </div>
                <div class="subtasks-panel" id="subtasks-${task.id}" style="display:${isOpen ? 'flex' : 'none'};">
                    ${subtasks.map(s => `
                        <div class="subtask-item ${s.completed ? 'done' : ''}">
                            <input type="checkbox" ${s.completed ? 'checked' : ''} onchange="toggleSubtask(${task.id}, ${s.id})">
                            <span>${escapeHtml(s.title)}</span>
                            <button class="icon-btn" style="color:var(--danger); font-size:0.7rem;" onclick="deleteSubtask(${task.id}, ${s.id})">🗑️</button>
                        </div>
                    `).join('')}
                    <div class="subtask-add-row">
                        <input type="text" id="subtaskInput-${task.id}" placeholder="مهمة فرعية جديدة..." onkeypress="if(event.key==='Enter'){ addSubtask(${task.id}); }">
                        <button class="btn" onclick="addSubtask(${task.id})">➕</button>
                    </div>
                </div>
            `;
            list.appendChild(li);
        });
        updateStatsUI();
        renderPriorityMatrix();
        renderWeeklyCalendar();
    }

    