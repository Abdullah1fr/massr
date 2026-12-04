/* pages/tasks/pickers/pickers.js — نافذة اختيار تصنيف المهمة (بحث + شكل شيك) */
// ============ نافذة اختيار تصنيف المهمة (بحث + شكل شيك) ============
    function openCategoryPickerModal() {
        const searchEl = document.getElementById('categoryPickerSearch');
        if (searchEl) searchEl.value = '';
        renderCategoryPickerList('');
        document.getElementById('taskCategoryPickerModal').style.display = 'flex';
    }

    function closeCategoryPickerModal() {
        document.getElementById('taskCategoryPickerModal').style.display = 'none';
    }

    function renderCategoryPickerList(filterText) {
        const listEl = document.getElementById('categoryPickerList');
        if (!listEl) return;
        const select = document.getElementById('taskCategorySelect');
        const currentValue = select ? select.value : '';
        const needle = (filterText || '').trim().toLowerCase();
        const filtered = categories.filter(c => c.toLowerCase().includes(needle));

        if (filtered.length === 0) {
            listEl.innerHTML = '<div class="picker-option-empty">مفيش تصنيف بالاسم ده 🤔</div>';
            return;
        }

        listEl.innerHTML = filtered.map(category => {
            const parts = category.trim().split(' ');
            const hasEmojiIcon = parts.length > 1 && aiStartsWithEmoji(parts[0]);
            const icon = hasEmojiIcon ? parts[0] : '📁';
            const label = hasEmojiIcon ? parts.slice(1).join(' ') : category;
            const isSelected = category === currentValue;
            return `
                <div class="picker-option ${isSelected ? 'selected' : ''}" onclick="selectTaskCategory('${escapeHtml(category).replace(/'/g, "\\'")}')">
                    <span class="picker-option-icon">${aiFlagHtml(icon)}</span>
                    <span class="picker-btn-text">${escapeHtml(label)}</span>
                    <span class="picker-option-check">✓</span>
                </div>`;
        }).join('');
    }

    function selectTaskCategory(category) {
        const select = document.getElementById('taskCategorySelect');
        if (select) {
            select.value = category;
            select.dispatchEvent(new Event('change'));
        }
        updateCategoryPickerButtonLabel();
        closeCategoryPickerModal();
    }

    function updateCategoryPickerButtonLabel() {
        const select = document.getElementById('taskCategorySelect');
        const btnText = document.getElementById('taskCategoryPickerBtnText');
        if (!select || !btnText) return;
        btnText.innerText = select.value || 'اختار تصنيف';
    }

    // ============ نافذة اختيار الأولوية (كل خيار بأيقونته الخاصة) ============
    const PRIORITY_PICKER_OPTIONS = [
        { value: 'pri-highest', icon: '🔴', label: 'مهم جدًا' },
        { value: 'pri-high', icon: '🟠', label: 'مهم' },
        { value: 'pri-medium', icon: '🟡', label: 'متوسط الأهمية' },
        { value: 'pri-low', icon: '🔵', label: 'منخفض الأهمية' }
    ];

    function openPriorityPickerModal() {
        renderPriorityPickerList();
        document.getElementById('taskPriorityPickerModal').style.display = 'flex';
    }

    function closePriorityPickerModal() {
        document.getElementById('taskPriorityPickerModal').style.display = 'none';
    }

    function renderPriorityPickerList() {
        const listEl = document.getElementById('priorityPickerList');
        if (!listEl) return;
        const select = document.getElementById('taskPriority');
        const currentValue = select ? select.value : 'pri-medium';
        listEl.innerHTML = PRIORITY_PICKER_OPTIONS.map(opt => `
            <div class="picker-option ${opt.value === currentValue ? 'selected' : ''}" onclick="selectTaskPriority('${opt.value}')">
                <span class="picker-option-icon">${opt.icon}</span>
                <span class="picker-btn-text">${opt.label}</span>
                <span class="picker-option-check">✓</span>
            </div>`).join('');
    }

    function selectTaskPriority(value) {
        const select = document.getElementById('taskPriority');
        if (select) {
            select.value = value;
            select.dispatchEvent(new Event('change'));
        }
        updatePriorityPickerButtonLabel();
        closePriorityPickerModal();
    }

    function updatePriorityPickerButtonLabel() {
        const select = document.getElementById('taskPriority');
        const btnText = document.getElementById('taskPriorityPickerBtnText');
        const btnIcon = document.getElementById('taskPriorityPickerBtnIcon');
        if (!select || !btnText) return;
        const opt = PRIORITY_PICKER_OPTIONS.find(o => o.value === select.value) || PRIORITY_PICKER_OPTIONS[2];
        btnText.innerText = opt.label;
        if (btnIcon) btnIcon.innerText = opt.icon;
    }

    // ============ نافذة اختيار نوع التكرار (كل خيار بأيقونته الخاصة) ============
    const REPEAT_PICKER_OPTIONS = [
        { value: 'none', icon: '⏳', label: 'بدون تكرار' },
        { value: 'daily', icon: '📅', label: 'تكرار يومي' },
        { value: 'weekly', icon: '🗓️', label: 'تكرار أسبوعي' },
        { value: 'custom', icon: '⚙️', label: 'تكرار مخصص' }
    ];

    function openRepeatPickerModal() {
        renderRepeatPickerList();
        document.getElementById('taskRepeatPickerModal').style.display = 'flex';
    }

    function closeRepeatPickerModal() {
        document.getElementById('taskRepeatPickerModal').style.display = 'none';
    }

    function renderRepeatPickerList() {
        const listEl = document.getElementById('repeatPickerList');
        if (!listEl) return;
        const select = document.getElementById('taskRepeat');
        const currentValue = select ? select.value : 'none';
        listEl.innerHTML = REPEAT_PICKER_OPTIONS.map(opt => `
            <div class="picker-option ${opt.value === currentValue ? 'selected' : ''}" onclick="selectTaskRepeat('${opt.value}')">
                <span class="picker-option-icon">${opt.icon}</span>
                <span class="picker-btn-text">${opt.label}</span>
                <span class="picker-option-check">✓</span>
            </div>`).join('');
    }

    function selectTaskRepeat(value) {
        const select = document.getElementById('taskRepeat');
        if (select) {
            select.value = value;
            select.dispatchEvent(new Event('change'));
        }
        updateRepeatPickerButtonLabel();
        closeRepeatPickerModal();
    }

    function updateRepeatPickerButtonLabel() {
        const select = document.getElementById('taskRepeat');
        const btnText = document.getElementById('taskRepeatPickerBtnText');
        const btnIcon = document.getElementById('taskRepeatPickerBtnIcon');
        if (!select || !btnText) return;
        const opt = REPEAT_PICKER_OPTIONS.find(o => o.value === select.value) || REPEAT_PICKER_OPTIONS[0];
        btnText.innerText = opt.label;
        if (btnIcon) btnIcon.innerText = opt.icon;
    }
    
    function saveNewCategory() {
        const input = document.getElementById('newCategoryInput');
        const val = input.value.trim();
        if (!val) { showToast('اكتب اسم التصنيف'); return; }
        if (categories.includes(val)) { showToast('موجود بالفعل'); return; }
        categories.push(val);
        localStorage.setItem('app_categories', JSON.stringify(categories));
        input.value = '';
        renderCategoriesUI();
        showToast('تمت إضافة التصنيف');
    }

    function deleteCategory(index) {
        if (categories.length <= 1) { showToast('يجب الاحتفاظ بتصنيف واحد على الأقل ⚠️'); return; }
        const deleted = categories[index];
        categories.splice(index, 1);
        tasks.forEach(t => { if(t.category === deleted) t.category = categories[0]; });
        localStorage.setItem('app_categories', JSON.stringify(categories));
        localStorage.setItem('app_tasks', JSON.stringify(tasks));
        if (currentCategoryFilter === deleted) currentCategoryFilter = 'all';
        renderCategoriesUI();
        renderTasks();
    }

    function editCategory(index) {
        const oldName = categories[index];
        const newName = (prompt('عدّل اسم التصنيف:', oldName) || '').trim();
        if (!newName || newName === oldName) return;
        if (categories.includes(newName)) { showToast('فيه تصنيف بنفس الاسم ده بالفعل ⚠️'); return; }
        categories[index] = newName;
        tasks.forEach(t => { if (t.category === oldName) t.category = newName; });
        localStorage.setItem('app_categories', JSON.stringify(categories));
        localStorage.setItem('app_tasks', JSON.stringify(tasks));
        if (currentCategoryFilter === oldName) currentCategoryFilter = newName;
        renderCategoriesUI();
        renderTasks();
        showToast('تم تعديل التصنيف ✏️');
    }

    function deleteAllCategories() {
        if (!confirm('هتحذف كل التصنيفات وترجع لتصنيف افتراضي واحد بس. متأكد؟')) return;
        const defaultCategory = 'عام';
        categories.length = 0;
        categories.push(defaultCategory);
        tasks.forEach(t => { t.category = defaultCategory; });
        localStorage.setItem('app_categories', JSON.stringify(categories));
        localStorage.setItem('app_tasks', JSON.stringify(tasks));
        currentCategoryFilter = 'all';
        renderCategoriesUI();
        renderTasks();
        showToast('تم حذف كل التصنيفات 🗑️');
    }

    // بتاخدنا من تحليل الإنجاز حسب التصنيف في التقارير مباشرة لصفحة المهام مفلترة على نفس التصنيف
    function goToCategoryTasks(cat) {
        switchTab('tasks');
        currentCategoryFilter = cat;
        document.querySelectorAll('.chip').forEach(c => {
            c.classList.toggle('active', c.textContent.trim() === cat);
        });
        renderTasks();
    }

    function filterCategory(cat, el) {
        currentCategoryFilter = cat;
        document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
        if (el) el.classList.add('active');
        renderTasks();
    }

    function toggleTheme() {
        const body = document.body;
        if(body.getAttribute('data-theme') === 'light'){ body.removeAttribute('data-theme'); }
        else { body.setAttribute('data-theme', 'light'); }
        // بنحفظ اختيار الوضع نفسه (مش الألوان بس) عشان يفضل زي ما هو حتى لو الصفحة اتعمّلها
        // إعادة تحميل كاملة (فتح التطبيق تاني، أو أي تغيير في إعدادات الهاتف بيخلي أندرويد
        // يعيد إنشاء الشاشة) — قبل كده الاختيار ده مكنش بيتحفظ خالص وكان بيرجع للوضع الليلي
        // (الافتراضي) تلقائيًا في أي إعادة تحميل.
        localStorage.setItem('app_theme_mode', body.getAttribute('data-theme') === 'light' ? 'light' : 'dark');
        applySavedThemeColor();
        updateThemeBtnLabel();
    }

    // بيرجّع اختيار الوضع (ليلي/نهاري) المحفوظ من قبل ويظبط data-theme بيه قبل ما نطبّق
    // الألوان — لازم تتنادى قبل applySavedThemeColor() في كل مرة الصفحة بتحمّل من الأول
    function restoreThemeModeAttribute() {
        const savedMode = localStorage.getItem('app_theme_mode');
        if (savedMode === 'light') { document.body.setAttribute('data-theme', 'light'); }
        else if (savedMode === 'dark') { document.body.removeAttribute('data-theme'); }
        else { document.body.setAttribute('data-theme', 'light'); } // أول مرة: الوضع النهاري (الافتراضيين نهاريين)
    }

    // بيحدّث نص وأيقونة وشكل زرار تبديل الوضع حسب الوضع الحالي فعليًا
    // لو إحنا دلوقتي في الوضع الليلي، الزرار يعرض "الوضع النهاري" (يعني هيودّيك للنهاري لو ضغطت)
    // ولازم شكل الزرار نفسه (الخلفية والنص) يبقى بألوان الوضع النهاري نفسها، مش ألوان الوضع الليلي الحالي
    // ولو إحنا دلوقتي في الوضع النهاري، العكس بالظبط
    function updateThemeBtnLabel() {
        const btn = document.getElementById('themeBtn');
        if (!btn) return;
        const isLight = document.body.getAttribute('data-theme') === 'light';
        if (isLight) {
            // إحنا دلوقتي في النهاري: الزرار هيودّي لليلي، فشكله يبقى بألوان الوضع الليلي
            btn.textContent = '🌙 الوضع الليلي';
            btn.style.background = '#0f1626';
            btn.style.color = '#f5f7fb';
            btn.style.border = '1px solid rgba(255, 176, 32, 0.14)';
        } else {
            // إحنا دلوقتي في الليلي: الزرار هيودّي للنهاري، فشكله يبقى بألوان الوضع النهاري
            btn.textContent = '☀️ الوضع النهاري';
            btn.style.background = '#ffffff';
            btn.style.color = '#141a2e';
            btn.style.border = '1px solid rgba(20, 30, 60, 0.10)';
        }
    }

    // =============================
    // 8. هدف التركيز اليومي
    // =============================
    function updateGoalProgressUI() {
        const text = document.getElementById('goalProgressText');
        const fill = document.getElementById('goalProgressFill');
        if (!text || !fill) return;
        const goal = dailyGoalMinutes > 0 ? dailyGoalMinutes : 60;
        const percent = Math.max(0, Math.min(100, Math.round((todayFocusMinutes / goal) * 100)));
        text.innerText = `${todayFocusMinutes} / ${goal} د`;
        fill.style.width = percent + '%';
        fill.style.background = percent >= 100 ? 'var(--success)' : 'linear-gradient(90deg, var(--accent), var(--accent-gold))';
    }

    function promptSetDailyGoal() {
        openDailyGoalModal();
    }

    function openDailyGoalModal() {
    const input = document.getElementById('dailyGoalModalInput');
    if (input) input.value = dailyGoalMinutes;
    const settingsModal = document.getElementById('settingsModal');
    if (settingsModal) settingsModal.style.display = 'none';
    document.getElementById('dailyGoalModal').style.display = 'flex';
}
    function closeDailyGoalModal() {
        document.getElementById('dailyGoalModal').style.display = 'none';
    }

    function saveDailyGoalFromModal() {
        const input = document.getElementById('dailyGoalModalInput');
        const mins = parseInt(input.value);
        if (!mins || mins <= 0) { showToast('اكتب رقم صحيح أكبر من صفر ⚠️'); return; }
        dailyGoalMinutes = mins;
        localStorage.setItem('app_daily_goal_minutes', dailyGoalMinutes);
        const goalInput = document.getElementById('dailyGoalInput');
        if (goalInput) goalInput.value = dailyGoalMinutes;
        updateGoalProgressUI();
        closeDailyGoalModal();
        showToast('تم تحديث هدف التركيز اليومي 🎯');
    }

    function saveDailyGoalFromInput() {
        const goalInput = document.getElementById('dailyGoalInput');
        if (!goalInput) return;
        const mins = parseInt(goalInput.value);
        if (!mins || mins <= 0) { showToast('اكتب رقم صحيح أكبر من صفر ⚠️'); return; }
        dailyGoalMinutes = mins;
        localStorage.setItem('app_daily_goal_minutes', dailyGoalMinutes);
        updateGoalProgressUI();
        showToast('تم حفظ الهدف اليومي 🎯');
    }

    