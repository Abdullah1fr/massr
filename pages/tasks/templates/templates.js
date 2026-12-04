/* pages/tasks/templates/templates.js — 4.3 قوالب المهام (Task Templates) */
// =============================
    // 4.3 قوالب المهام (Task Templates)
    // =============================
    let taskTemplates = JSON.parse(localStorage.getItem('app_task_templates')) || [];

    function saveTaskTemplates() {
        localStorage.setItem('app_task_templates', JSON.stringify(taskTemplates));
    }

    // بيفتح مودال تسمية القالب، مبني على بيانات فورم المهمة الحالي (الاسم + التصنيف + الأهمية، من غير موعد)
    function openSaveAsTemplateModal() {
        const title = document.getElementById('taskTitle').value.trim();
        if (!title) { showToast('اكتب اسم المهمة الأول عشان تقدر تحفظها كقالب ✍️'); return; }
        document.getElementById('templateNameInput').value = title;
        document.getElementById('templateNameModal').style.display = 'flex';
    }

    function closeTemplateNameModal() {
        document.getElementById('templateNameModal').style.display = 'none';
    }

    function saveTemplateWithName() {
        const title = document.getElementById('taskTitle').value.trim();
        if (!title) { closeTemplateNameModal(); return; }
        const nameInput = document.getElementById('templateNameInput').value.trim();
        const name = nameInput || title;

        const template = {
            id: Date.now(),
            name: name,
            title: title,
            category: document.getElementById('taskCategorySelect').value || categories[0],
            priority: document.getElementById('taskPriority').value || 'pri-medium'
        };
        taskTemplates.push(template);
        saveTaskTemplates();
        renderTemplatesList();
        closeTemplateNameModal();
        showToast('اتحفظ القالب ✅');
    }

    function deleteTemplate(id) {
        taskTemplates = taskTemplates.filter(t => t.id !== id);
        saveTaskTemplates();
        renderTemplatesList();
        showToast('اتحذف القالب 🗑️');
    }

    // بيفتح فورم إضافة مهمة جديدة معبّى تلقائيًا ببيانات القالب (الاسم، التصنيف، الأهمية)
    function useTemplate(id) {
        const template = taskTemplates.find(t => t.id === id);
        if (!template) return;
        closeSettingsModal();
        cancelEditTask();
        switchTab('tasks');
        document.getElementById('taskTitle').value = template.title;
        document.getElementById('taskPriority').value = template.priority || 'pri-medium';
        document.getElementById('taskCategorySelect').value = categories.includes(template.category) ? template.category : categories[0];
        updateCategoryPickerButtonLabel();
        updatePriorityPickerButtonLabel();
        setTimeout(() => {
            const titleField = document.getElementById('taskTitle');
            if (titleField) {
                titleField.scrollIntoView({ behavior: 'smooth', block: 'center' });
                flashHighlight(titleField.closest('.input-row'));
            }
        }, 120);
        showToast('اتعبّت بيانات القالب، دوس "إضافة" لو تمام ✅');
    }

    function renderTemplatesList() {
        const container = document.getElementById('templatesListContainer');
        if (!container) return;
        if (taskTemplates.length === 0) {
            container.innerHTML = `<div class="settings-section-desc" style="text-align:center;">مفيش قوالب محفوظة لسه. من فورم إضافة المهمة، دوس "💾 احفظ كقالب".</div>`;
            return;
        }
        let priorityIcon = { 'pri-highest': '🔴', 'pri-high': '🟠', 'pri-medium': '🟡', 'pri-low': '🔵' };
        container.innerHTML = taskTemplates.map(t => `
            <div class="template-row">
                <div style="font-size:0.75rem; overflow:hidden;">
                    <div style="font-weight:700; margin-bottom:2px;">${escapeHtml(t.name)}</div>
                    <div style="color:var(--text-secondary); font-size:0.65rem;">${escapeHtml(t.category)} · ${priorityIcon[t.priority] || '🟡'}</div>
                </div>
                <div style="display:flex; gap:6px; flex-shrink:0;">
                    <button class="btn" style="padding:6px 10px; font-size:0.7rem;" onclick="useTemplate(${t.id})">استخدم</button>
                    <button class="icon-btn" style="color:var(--danger);" title="حذف القالب" onclick="deleteTemplate(${t.id})"><span>🗑️</span></button>
                </div>
            </div>
        `).join('');
    }

    // بيظهر/يخفي ملخص "كل كام يوم / كام مرة" حسب نوع التكرار المختار
    function toggleCustomRepeatInput() {
        const repeatSelect = document.getElementById('taskRepeat');
        const row = document.getElementById('taskRepeatIntervalRow');
        if (!repeatSelect || !row) return;
        row.classList.toggle('show', repeatSelect.value === 'custom');
        if (repeatSelect.value === 'custom') updateCustomRepeatSummary();
    }

    // بيتنفذ لما المستخدم يغيّر اختيار التكرار بنفسه؛ لو اختار "مخصص" يفتحله رسالة يحدد فيها كل قد إيه وعدد المرات
    function onRepeatSelectChange() {
        toggleCustomRepeatInput();
        const repeatSelect = document.getElementById('taskRepeat');
        if (repeatSelect && repeatSelect.value === 'custom') openCustomRepeatModal();
    }

    // بيحدّث نص الملخص الظاهر تحت السيلكت (مثلاً "🔁 كل 2 يوم — 5 مرات")
    function updateCustomRepeatSummary() {
        const interval = document.getElementById('taskRepeatInterval').value || 2;
        const count = document.getElementById('taskRepeatCount').value || 5;
        const summary = document.getElementById('customRepeatSummary');
        if (summary) summary.innerText = `🔁 كل ${interval} يوم — ${count} مرات`;
    }

    // بيفتح رسالة "تكرار مخصص" ويحمّلها بالقيم الحالية
    function openCustomRepeatModal() {
        document.getElementById('customRepeatIntervalInput').value = document.getElementById('taskRepeatInterval').value || 2;
        document.getElementById('customRepeatCountInput').value = document.getElementById('taskRepeatCount').value || 5;
        document.getElementById('customRepeatModal').style.display = 'flex';
    }

    function closeCustomRepeatModal() {
        document.getElementById('customRepeatModal').style.display = 'none';
    }

    // بيحفظ القيم اللي المستخدم كتبها في رسالة "تكرار مخصص" (كل قد إيه + كام مرة)
    function saveCustomRepeatModal() {
        const interval = Math.max(1, parseInt(document.getElementById('customRepeatIntervalInput').value) || 2);
        const count = Math.max(1, parseInt(document.getElementById('customRepeatCountInput').value) || 5);
        document.getElementById('taskRepeatInterval').value = interval;
        document.getElementById('taskRepeatCount').value = count;
        updateCustomRepeatSummary();
        closeCustomRepeatModal();
        showToast('تم ضبط التكرار المخصص 🔁');
    }

    