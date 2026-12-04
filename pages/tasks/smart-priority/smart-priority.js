/* pages/tasks/smart-priority/smart-priority.js — البوصلة الذكية (Smart Priority Feed) — فلترة وترتيب على بيانات المهام الموجودة (priority + dueDate)، من غير أي */
// =============================
    // البوصلة الذكية (Smart Priority Feed)
    // — فلترة وترتيب على بيانات المهام الموجودة (priority + dueDate)، من غير أي حقل جديد
    // بتحسب "نقطة أهمية لحظية" لكل مهمة (وزن الأهمية + قرب الموعد) وترتبها في مجموعات ذكية
    // الترتيب نفسه دايمًا محلي وفوري (شغال حتى من غير نت) — طبقة الذكاء الاصطناعي (Gemini)
    // بتضيف بس فوقه: سبب لكل مهمة، بريفنج يومي، واقتراح أولوية — لما المستخدم يطلبها
    // (زرار "تحديث بالذكاء الاصطناعي" هنا، أو لما يطلب من مدرب الذكاء الاصطناعي في الشات)
    // =============================
    // ترتيب المستخدم اليدوي (سحب وإفلات) جوه كل مودال أولوية — بيتحفظ محليًا ويفضل بعد قفل التطبيق
    let smartFabOrder = JSON.parse(localStorage.getItem('app_smart_task_order')) || {};
    // مفتاح الأولوية اللي مودالها مفتوح دلوقتي (أو null لو مفيش مودال مفتوح)
    let smartActiveModalPriority = null;
    // آي دي المهمة اللي فاتح جواها "اختيار الأولوية" دلوقتي (أو null)
    let smartExpandedPriorityRowId = null;

    const smartPriorityFabsDef = [
        { key: 'pri-highest', icon: '🔴', label: 'مهم جدًا' },
        { key: 'pri-high', icon: '🟠', label: 'مهم' },
        { key: 'pri-medium', icon: '🟡', label: 'متوسط الأهمية' },
        { key: 'pri-low', icon: '🔵', label: 'منخفض الأهمية' }
    ];

    // نتيجة آخر تحليل ناجح من Gemini: { briefing, tasksById: {taskId: {reason, suggestedPriority}}, generatedAt }
    // بيفضل null لحد ما المستخدم يطلب التحديث بالذكاء الاصطناعي مرة، وده طبيعي وبنتعامل معاه كحالة "وضع محلي بس"
    let smartAIData = null;

    const smartPriorityMeta = {
        'pri-highest': { icon: '🔴', label: 'مهم جدًا', color: '#ef4444', weight: 40 },
        'pri-high': { icon: '🟠', label: 'مهم', color: '#f97316', weight: 30 },
        'pri-medium': { icon: '🟡', label: 'متوسط الأهمية', color: '#eab308', weight: 20 },
        'pri-low': { icon: '🔵', label: 'منخفض الأهمية', color: '#38bdf8', weight: 10 }
    };

    // بترجع ليبل بسيط لقرب الموعد (للعرض بس — مفيش سكور ولا ترتيب بيتبني عليها،
    // ترتيب المهام في البوصلة الذكية بقى حسب الأولوية بس)
    function getDueUrgencyLabel(t, now, endOfToday) {
        if (!t.dueDate) return '';
        const due = new Date(t.dueDate);
        if (isNaN(due.getTime())) return '';
        const dueEndOfDay = new Date(due); dueEndOfDay.setHours(23, 59, 59, 999);
        const daysDiff = Math.floor((dueEndOfDay - endOfToday) / 86400000);
        if (due.getTime() < now.getTime() && daysDiff < 0) return 'متأخرة ⏰';
        if (daysDiff === 0) return 'معادها النهاردة';
        if (daysDiff === 1) return 'معادها بكرة';
        if (daysDiff <= 3) return 'خلال ' + daysDiff + ' أيام';
        if (daysDiff <= 7) return 'خلال الأسبوع';
        return '';
    }

    // بيكشف لو فيه يوم زحمة مهام (4 مهام أو أكتر ليها نفس الموعد) — حساب محلي بحت،
    // شغال دايمًا حتى من غير نت أو مفتاح Gemini، عشان التحذير ده يوصل بسرعة وموثوق
    function computeSmartOverloadWarning(activeTasks) {
        const counts = {};
        activeTasks.forEach(t => {
            if (!t.dueDate) return;
            const d = new Date(t.dueDate);
            if (isNaN(d.getTime())) return;
            const key = d.toDateString();
            counts[key] = (counts[key] || 0) + 1;
        });
        let worstKey = null, worstCount = 0;
        Object.keys(counts).forEach(k => { if (counts[k] > worstCount) { worstCount = counts[k]; worstKey = k; } });
        if (worstCount >= 4) {
            const d = new Date(worstKey);
            const label = d.toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' });
            return `🔶 عندك ${worstCount} مهام معادها يوم ${label} — يمكن تحتاج تأجل أو توزع شوية منهم`;
        }
        return null;
    }

    function renderPriorityMatrix() {
        const fabsWrap = document.getElementById('smartFabsWrap');
        if (!fabsWrap) return; // القسم لسه ملوش وجود في الصفحة (احتياط)

        const activeTasks = tasks.filter(t => !t.completed && !(t.postponed));

        // ---- تحذير الازدحام (محلي دايمًا) ----
        const overloadBox = document.getElementById('smartOverloadBox');
        if (overloadBox) {
            const warning = computeSmartOverloadWarning(activeTasks);
            if (warning) {
                overloadBox.style.display = 'block';
                overloadBox.innerHTML = `<div class="chart-box" style="border-color:#f97316; margin-bottom:12px;">${escapeHtml(warning)}</div>`;
            } else {
                overloadBox.style.display = 'none';
                overloadBox.innerHTML = '';
            }
        }

        // ---- بريفنج الذكاء الاصطناعي: نصيحة مباشرة وحاسمة (بيظهر بس لو فيه تحليل ناجح سابق) ----
        const briefingBox = document.getElementById('smartAIBriefingBox');
        if (briefingBox) {
            if (smartAIData && smartAIData.briefing) {
                const timeLabel = smartAIData.generatedAt ? smartAIData.generatedAt.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }) : '';
                briefingBox.style.display = 'block';
                briefingBox.innerHTML = `
                    <div class="chart-box" style="border-color:var(--accent); margin-bottom:12px;">
                        <div style="font-weight:700; margin-bottom:4px;">🧠 توجيه الذكاء الاصطناعي</div>
                        <div style="font-size:0.82rem;">${escapeHtml(smartAIData.briefing)}</div>
                        ${timeLabel ? `<div style="font-size:0.65rem; color:var(--text-secondary); margin-top:6px;">آخر تحديث: ${timeLabel}</div>` : ''}
                    </div>
                `;
            } else {
                briefingBox.style.display = 'none';
                briefingBox.innerHTML = '';
            }
        }

        // ---- الأزرار العائمة الخمسة ----
        const counts = { 'pri-highest': 0, 'pri-high': 0, 'pri-medium': 0, 'pri-low': 0 };
        activeTasks.forEach(t => {
            if (counts.hasOwnProperty(t.priority)) counts[t.priority]++;
            else counts['pri-medium']++;
        });
        const postponedCount = tasks.filter(t => t.postponed && !t.completed).length;

        fabsWrap.innerHTML = `
            <div class="smart-fabs-grid">
                ${smartPriorityFabsDef.map(f => `
                    <button type="button" class="smart-fab-btn" style="--fab-color:${smartPriorityMeta[f.key].color};" onclick="openSmartPriorityModal('${f.key}')">
                        <span class="smart-fab-icon">${f.icon}</span>
                        <span class="smart-fab-label">${f.label}</span>
                        <span class="smart-fab-count">${counts[f.key]}</span>
                    </button>
                `).join('')}
            </div>
            <button type="button" class="smart-fab-btn smart-fab-postponed" onclick="openPostponedTasksModal()">
                <span class="smart-fab-icon">⏸️</span>
                <span class="smart-fab-label">المهام المؤجلة</span>
                <span class="smart-fab-count">${postponedCount}</span>
            </button>
        `;

        // لو فيه مودال أولوية مفتوح دلوقتي، حدّث محتواه فورًا (بعد حذف/تعديل أولوية مثلًا)
        if (smartActiveModalPriority) renderSmartPriorityModalList();
    }

    // بترجع مهام أولوية معينة، مرتبة حسب ترتيب المستخدم اليدوي المحفوظ (لو موجود)
    function getSmartOrderedTasksForPriority(priorityKey) {
        const list = tasks.filter(t => !t.completed && !t.postponed && t.priority === priorityKey);
        const order = smartFabOrder[priorityKey];
        if (!order || !order.length) return list;
        const orderIndex = {};
        order.forEach((id, i) => { orderIndex[id] = i; });
        return list.slice().sort((a, b) => {
            const ai = orderIndex.hasOwnProperty(a.id) ? orderIndex[a.id] : Infinity;
            const bi = orderIndex.hasOwnProperty(b.id) ? orderIndex[b.id] : Infinity;
            return ai - bi;
        });
    }

    function openSmartPriorityModal(priorityKey) {
        smartActiveModalPriority = priorityKey;
        smartExpandedPriorityRowId = null;
        renderSmartPriorityModalList();
        const modal = document.getElementById('smartPriorityModal');
        modal.classList.remove('closing');
        modal.style.display = 'flex';
    }

    function closeSmartPriorityModal() {
        const modal = document.getElementById('smartPriorityModal');
        modal.classList.add('closing');
        setTimeout(() => {
            modal.style.display = 'none';
            modal.classList.remove('closing');
            smartActiveModalPriority = null;
            smartExpandedPriorityRowId = null;
        }, 170);
    }

    function renderSmartPriorityModalList() {
        const key = smartActiveModalPriority;
        if (!key) return;
        const meta = smartPriorityMeta[key];
        const titleEl = document.getElementById('smartPriorityModalTitle');
        const listEl = document.getElementById('smartPriorityModalList');
        if (!titleEl || !listEl || !meta) return;
        titleEl.textContent = `${meta.icon} ${meta.label}`;

        const now = new Date();
        const endOfToday = new Date(now); endOfToday.setHours(23, 59, 59, 999);
        const items = getSmartOrderedTasksForPriority(key);

        if (items.length === 0) {
            listEl.innerHTML = `<div class="smart-group-empty">مفيش مهام في القسم ده حاليًا</div>`;
            return;
        }

        const otherPriorities = Object.keys(smartPriorityMeta).filter(k => k !== key);
        listEl.innerHTML = items.map(t => {
            const urgencyLabel = getDueUrgencyLabel(t, now, endOfToday);
            const aiEntry = smartAIData ? smartAIData.tasksById[t.id] : null;
            const isExpanded = smartExpandedPriorityRowId === t.id;
            return `
                <div class="smart-modal-task-row" data-task-id="${t.id}">
                    <div class="smart-modal-task-main">
                        <span class="smart-drag-handle" title="اسحب لإعادة الترتيب">⠿</span>
                        <div class="smart-modal-task-info" onclick="editTask(${t.id})">
                            <div class="smart-modal-task-title">${escapeHtml(t.title)}</div>
                            <div class="smart-modal-task-meta">
                                ${urgencyLabel ? `<span>⏱️ ${urgencyLabel}</span>` : (t.dueDate ? `<span>📅 ${formatDueDateForDisplay(t.dueDate)}</span>` : '<span>بدون موعد</span>')}
                                ${t.category ? `<span>${escapeHtml(t.category)}</span>` : ''}
                            </div>
                            ${aiEntry && aiEntry.reason ? `<div class="smart-task-ai-reason">🧠 ${escapeHtml(aiEntry.reason)}</div>` : ''}
                            ${renderSmartPrioritySuggestionChip(t, aiEntry)}
                        </div>
                    </div>
                    <div class="smart-modal-task-actions">
                        <button type="button" class="smart-modal-action-btn" onclick="event.stopPropagation(); toggleSmartPriorityPicker(${t.id})">🔄 عدّل الأولوية</button>
                        <button type="button" class="smart-modal-action-btn smart-modal-action-danger" onclick="event.stopPropagation(); deleteTask(${t.id})">🗑️ حذف</button>
                    </div>
                    <div class="smart-modal-priority-picker" style="display:${isExpanded ? 'flex' : 'none'};">
                        ${otherPriorities.map(pk => `<button type="button" onclick="event.stopPropagation(); applySmartPriorityChange(${t.id}, '${pk}')" style="--chip-color:${smartPriorityMeta[pk].color};">${smartPriorityMeta[pk].icon} ${smartPriorityMeta[pk].label}</button>`).join('')}
                    </div>
                </div>
            `;
        }).join('');

        attachSmartDragHandlers(listEl);
    }

    function toggleSmartPriorityPicker(taskId) {
        smartExpandedPriorityRowId = (smartExpandedPriorityRowId === taskId) ? null : taskId;
        renderSmartPriorityModalList();
    }

    function applySmartPriorityChange(taskId, newPriority) {
        const task = tasks.find(t => t.id === taskId);
        if (!task) return;
        task.priority = newPriority;
        smartExpandedPriorityRowId = null;
        saveAndRenderTasks(); // بينادي renderTasks اللي بينادي renderPriorityMatrix اللي بيحدث المودال المفتوح تلقائيًا
        showToast('اتغيرت أولوية المهمة ✅');
    }

    // زرار "+" أعلى مودال الأولوية: يودّي المستخدم لفورم إضافة مهمة، بنفس الأولوية متظبطة مسبقًا
    function addTaskAtSmartPriority() {
        const key = smartActiveModalPriority;
        closeSmartPriorityModal();
        switchTab('tasks');
        setTimeout(() => {
            const prioritySelect = document.getElementById('taskPriority');
            if (prioritySelect && key) prioritySelect.value = key;
            const input = document.getElementById('taskTitle');
            if (input) {
                input.scrollIntoView({ behavior: 'smooth', block: 'center' });
                input.focus();
            }
        }, 200);
    }

    // ---- سحب وإفلات لإعادة ترتيب المهام جوه مودال الأولوية (Pointer Events — بيشتغل باللمس والماوس) ----
    function attachSmartDragHandlers(listEl) {
        listEl.querySelectorAll('.smart-drag-handle').forEach(handle => {
            handle.addEventListener('pointerdown', (e) => {
                e.preventDefault();
                const row = handle.closest('.smart-modal-task-row');
                if (!row) return;
                row.classList.add('dragging');
                try { handle.setPointerCapture(e.pointerId); } catch (err) {}

                const onMove = (ev) => {
                    const afterEl = getSmartDragAfterElement(listEl, ev.clientY);
                    if (afterEl == null) listEl.appendChild(row);
                    else listEl.insertBefore(row, afterEl);
                };
                const onUp = () => {
                    document.removeEventListener('pointermove', onMove);
                    document.removeEventListener('pointerup', onUp);
                    row.classList.remove('dragging');
                    finalizeSmartOrderFromDOM(listEl);
                };
                document.addEventListener('pointermove', onMove);
                document.addEventListener('pointerup', onUp);
            });
        });
    }

    function getSmartDragAfterElement(container, y) {
        const rows = [...container.querySelectorAll('.smart-modal-task-row:not(.dragging)')];
        return rows.reduce((closest, row) => {
            const box = row.getBoundingClientRect();
            const offset = y - box.top - box.height / 2;
            if (offset < 0 && offset > closest.offset) return { offset, element: row };
            return closest;
        }, { offset: -Infinity, element: null }).element;
    }

    function finalizeSmartOrderFromDOM(listEl) {
        const key = smartActiveModalPriority;
        if (!key) return;
        const ids = [...listEl.querySelectorAll('.smart-modal-task-row')].map(row => parseInt(row.dataset.taskId));
        smartFabOrder[key] = ids;
        localStorage.setItem('app_smart_task_order', JSON.stringify(smartFabOrder));
    }

    // بيرسم شيبسة اقتراح الأولوية لو Gemini اقترح تغييرها (وبس لو المستخدم لسه ما طبّقهاش) —
    // الاقتراح بيبان بس، محدش بيغيّر أولوية المهمة إلا لما المستخدم يضغط يطبّقه بنفسه
    function renderSmartPrioritySuggestionChip(task, aiEntry) {
        if (!aiEntry || !aiEntry.suggestedPriority || aiEntry.suggestedPriority === task.priority) return '';
        const meta = smartPriorityMeta[aiEntry.suggestedPriority];
        if (!meta) return '';
        return `<button type="button" class="smart-ai-suggest-chip" onclick="event.stopPropagation(); applySmartAISuggestedPriority(${task.id})">💡 الذكاء الاصطناعي يقترح: ${meta.icon} ${meta.label} — طبّق</button>`;
    }

    // بيطبّق أولوية اقترحها Gemini على مهمة فعليًا (بعد ما المستخدم يضغط الشيبسة بنفسه)
    function applySmartAISuggestedPriority(taskId) {
        const entry = smartAIData && smartAIData.tasksById[taskId];
        if (!entry || !entry.suggestedPriority) return;
        const task = tasks.find(t => t.id === taskId);
        if (!task) return;
        task.priority = entry.suggestedPriority;
        delete entry.suggestedPriority; // اتطبّقت، مش هتتكرر تاني في نفس التحليل
        saveAndRenderTasks();
        showToast('تم تطبيق الأولوية المقترحة ✅');
    }

    // بينادي Gemini يحلل مهامك النشطة دلوقتي ويرجّع: بريفنج يومي، سبب لكل مهمة،
    // واقتراح أولوية للمهام اللي أولويتها لسه على الوضع الافتراضي (متوسط). لو مفيش
    // نت أو مفيش مفتاح Gemini مسجل، بترجع البوصلة تلقائي لترتيبها المحلي العادي —
    // نفس الشكل بالظبط، بس من غير بريفنج ولا أسباب.
    async function refreshSmartCompassAI() {
        const btn = document.getElementById('smartAIRefreshBtn');
        if (!navigator.onLine) { showToast('محتاج نت عشان البوصلة تشتغل بالذكاء الاصطناعي 📶'); return; }
        if (!getEffectiveAIApiKey()) { showToast('سجّل مفتاح Gemini API الأول من الإعدادات 🔑'); return; }
        const activeTasks = tasks.filter(t => !t.completed && !(t.postponed));
        if (activeTasks.length === 0) { showToast('مفيش مهام نشطة عشان نحللها دلوقتي 🎉'); return; }

        if (btn) { btn.disabled = true; btn.textContent = '⏳ بيحلل دلوقتي...'; }
        try {
            const payload = activeTasks.map(t => ({
                id: t.id, title: t.title, category: t.category || '',
                priority: t.priority, dueDate: t.dueDate || null, postponeCount: t.postponeCount || 0
            }));
            const systemInstructionText =
                'إنت محلل إنتاجية شخصي جوه تطبيق مهام عربي. رد بنص عبارة عن JSON خام بس، بالظبط بالشكل ده، من غير أي نص إضافي ولا Markdown code fences: ' +
                '{"briefing":"...","tasks":[{"id":123,"reason":"...","suggestedPriority":"pri-high"}]}. ' +
                '"briefing": جملة أو جملتين بالعامية المصرية، بس مهم جدًا يبقى شكلها "توجيه مباشر وحاسم" مش وصف عام للموقف — يعني مثلًا "اعمل [مهمة] دلوقتي" أو "أجّل [مهمة] وركّز على [مهمة تانية] الأول" أو "خلّص [مهمة] قبل ما تفوت معادها"، مش جملة عامة زي "عندك يوم مزدحم". ادّي أمر فعلي واضح المستخدم يقدر ينفذه على طول. ' +
                '"tasks": مصفوفة فيها عنصر لكل مهمة من المهام المبعوتة، بـ id المهمة، و"reason" (سبب قصير جدًا من 3 لـ 6 كلمات ليه المهمة دي في مرتبتها). ' +
                '"suggestedPriority" اختياري بالكامل — ابعته بس للمهام اللي priority الحالية بتاعتها هي pri-medium وانت شايف فعلًا إنها المفروض تبقى pri-highest أو pri-high أو pri-low، وسيب باقي المهام من غير الحقل ده خالص.';
            const userText = 'التاريخ والوقت دلوقتي: ' + new Date().toISOString() + '\nمهام المستخدم النشطة (JSON): ' + JSON.stringify(payload);
            const turnInput = [{ type: 'user_input', content: [{ type: 'text', text: userText }] }];

            const response = await callGeminiAPI(turnInput, [], systemInstructionText);
            const cleaned = (response.text || '').replace(/```json|```/g, '').trim();
            const parsed = JSON.parse(cleaned);

            const tasksById = {};
            (parsed.tasks || []).forEach(x => { if (x && x.id != null) tasksById[x.id] = x; });
            smartAIData = { briefing: (parsed.briefing || '').trim(), tasksById, generatedAt: new Date() };
            showToast('البوصلة اتحدثت بالذكاء الاصطناعي 🧠');
        } catch (e) {
            console.error('Smart compass AI error:', e);
            showToast('تعذر تحديث البوصلة بالذكاء الاصطناعي ⚠️');
        } finally {
            if (btn) { btn.disabled = false; btn.textContent = '🧠 تحديث بالذكاء الاصطناعي'; }
            renderPriorityMatrix();
        }
    }

    