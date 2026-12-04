/* pages/more/task-table/task-table.js — قسم "جدول المهام" — دوال JavaScript */
// ===== قسم "جدول المهام" — دوال JavaScript =====
    let taskTables = JSON.parse(localStorage.getItem('app_task_tables')) || [];
    taskTables.forEach(normalizeTaskTable); // توافق مع الجداول القديمة المحفوظة قبل إضافة الطوابع/الكبسولة/ألوان الخلايا
    let currentTaskTableId = null;
    let taskTableCellMenuContext = null; // { r, c } للخانة اللي فاتح عليها قائمة السياق دلوقتي
    let taskTableCellPressTimer = null;

    // بتضمن إن كل حقول الجدول الجديدة (الطابع/الكبسولة/ألوان الخلايا) موجودة، حتى لو الجدول اتعمل بنسخة قديمة من الكود
    function normalizeTaskTable(t) {
        if (!t) return t;
        t.theme = t.theme || 'modern';
        t.pillStyle = !!t.pillStyle;
        t.cellColors = t.cellColors || {};
        t.cellShapes = t.cellShapes || {};
        t.merges = Array.isArray(t.merges) ? t.merges : [];
        return t;
    }

    function saveTaskTables() {
        localStorage.setItem('app_task_tables', JSON.stringify(taskTables));
    }

    function getCurrentTaskTable() {
        return taskTables.find(t => t.id === currentTaskTableId) || null;
    }

    // بيدور على جدول بالاسم (أو جزء مميز منه) — بيستخدمه مساعد الذكاء الاصطناعي عشان يلاقي الجدول اللي المستخدم قصده
    function findTaskTableByName(name) {
        const needle = (name || '').trim().toLowerCase();
        if (!needle) return null;
        return taskTables.find(t => (t.name || '').toLowerCase().includes(needle))
            || taskTables.find(t => needle.includes((t.name || '').toLowerCase()));
    }

    // بتترسم أول ما يتفتح تاب "جدول المهام" — بتظهر قائمة الجداول المحفوظة
    function renderTaskTableList() {
        const container = document.getElementById('taskTableListContainer');
        if (!container) return;
        if (!taskTables.length) {
            container.innerHTML = `<div style="text-align:center; padding:30px 10px; color:var(--text-secondary);">📊<br><br>لسه معملتش أي جدول. دوس "جدول جديد" عشان تبدأ.</div>`;
            return;
        }
        const themeEmoji = { heritage: '📜', modern: '▫️', notebook: '📓' };
        container.innerHTML = taskTables.map(t => `
            <div class="chart-box" style="cursor:pointer; margin-bottom:10px;" onclick="openTaskTableEditor('${t.id}')">
                <div style="display:flex; align-items:center; justify-content:space-between;">
                    <div style="font-weight:800;">📊 ${escapeHtml(t.name || 'جدول بدون اسم')}</div>
                    <div style="font-size:0.75rem; color:var(--text-secondary);">${themeEmoji[t.theme] || ''} ${t.rows.length} × ${t.cols}</div>
                </div>
            </div>
        `).join('');
    }

    // -------- مودال إنشاء جدول جديد: تبديل بين وضع الذكاء الاصطناعي والوضع اليدوي --------
    function setNewTaskTableMode(mode) {
        const aiMode = document.getElementById('newTaskTableAIMode');
        const manualMode = document.getElementById('newTaskTableManualMode');
        const aiBtn = document.getElementById('newTaskTableModeAIBtn');
        const manualBtn = document.getElementById('newTaskTableModeManualBtn');
        if (aiMode) aiMode.style.display = mode === 'ai' ? 'block' : 'none';
        if (manualMode) manualMode.style.display = mode === 'manual' ? 'block' : 'none';
        if (aiBtn) aiBtn.className = mode === 'ai' ? 'btn' : 'btn btn-secondary';
        if (manualBtn) manualBtn.className = mode === 'manual' ? 'btn' : 'btn btn-secondary';
    }

    function openNewTaskTableModal() {
        const nameInput = document.getElementById('newTaskTableNameInput');
        const rowsInput = document.getElementById('newTaskTableRowsInput');
        const colsInput = document.getElementById('newTaskTableColsInput');
        const descInput = document.getElementById('newTaskTableAIDescInput');
        if (nameInput) nameInput.value = '';
        if (rowsInput) rowsInput.value = 4;
        if (colsInput) colsInput.value = 3;
        if (descInput) descInput.value = '';
        setNewTaskTableMode('ai');
        const modal = document.getElementById('newTaskTableModal');
        if (modal) modal.style.display = 'flex';
    }
    function closeNewTaskTableModal() {
        const modal = document.getElementById('newTaskTableModal');
        if (modal) modal.style.display = 'none';
    }

    // بتبني الجدول فعليًا وتضيفه للقائمة (بيستخدمها كل من الإنشاء اليدوي والتوليد بالذكاء الاصطناعي)
    function buildAndInsertTaskTable(name, headers, dataRows, columnCountFallback) {
        headers = Array.isArray(headers) ? headers : [];
        dataRows = Array.isArray(dataRows) ? dataRows : [];
        let cols = headers.length || (dataRows[0] ? dataRows[0].length : 0) || columnCountFallback || 3;
        cols = Math.max(cols, 1);

        const allRows = [];
        if (headers.length) allRows.push(headers.slice(0, cols).concat(Array(Math.max(0, cols - headers.length)).fill('')));
        dataRows.forEach(r => allRows.push((r || []).slice(0, cols).concat(Array(Math.max(0, cols - (r || []).length)).fill(''))));
        if (!allRows.length) allRows.push(Array(cols).fill(''), Array(cols).fill(''), Array(cols).fill(''));

        const table = normalizeTaskTable({
            id: 'tt_' + Date.now(),
            name: (name || 'جدول بدون اسم').trim() || 'جدول بدون اسم',
            cols: cols,
            colWidths: Array(cols).fill(110),
            bgColor: '#ffffff',
            headerColor: '#c9873f',
            borderColor: '#c9873f',
            rows: allRows
        });
        taskTables.unshift(table);
        saveTaskTables();
        return table;
    }

    function createNewTaskTable() {
        const name = (document.getElementById('newTaskTableNameInput')?.value || '').trim();
        let rows = parseInt(document.getElementById('newTaskTableRowsInput')?.value) || 4;
        let cols = parseInt(document.getElementById('newTaskTableColsInput')?.value) || 3;
        rows = Math.max(rows, 1);
        cols = Math.max(cols, 1);

        const dataRows = Array.from({ length: rows }, () => Array(cols).fill(''));
        const table = buildAndInsertTaskTable(name, [], dataRows, cols);
        closeNewTaskTableModal();
        renderTaskTableList();
        openTaskTableEditor(table.id);
    }

    // -------- توليد جدول بالذكاء الاصطناعي من وصف نصي --------
    async function generateTaskTableWithAI() {
        const descInput = document.getElementById('newTaskTableAIDescInput');
        const desc = (descInput?.value || '').trim();
        if (!desc) { showToast('اكتب وصف الجدول اللي عايزه الأول'); return; }
        if (!navigator.onLine) { showToast('محتاج نت عشان التوليد بالذكاء الاصطناعي 📶'); return; }
        if (!getEffectiveAIApiKey()) { showToast('سجّل مفتاح Gemini API الأول من الإعدادات 🔑'); return; }

        const btn = document.getElementById('newTaskTableAIGenerateBtn');
        if (btn) { btn.disabled = true; btn.textContent = '⏳ بيولّد دلوقتي...'; }

        try {
            const systemInstructionText =
                'إنت مولّد جداول جوه تطبيق مهام عربي. رد بنص عبارة عن JSON خام بس، بالظبط بالشكل ده، من غير أي نص إضافي ولا Markdown code fences: ' +
                '{"name":"اسم الجدول","headers":["عمود 1","عمود 2"],"rows":[["قيمة","قيمة"],["قيمة","قيمة"]]}. ' +
                'اعمل عدد أعمدة وصفوف مناسب لوصف المستخدم بالكامل، مهما كان العدد كبير — لازم الجدول يطلع كامل من أوله لآخره من غير أي حذف أو اختصار أو الاكتفاء بجزء منه، وممنوع تسيب أي خانة فاضية أو تكرر نفس القيمة في خانات مختلفة إلا لو كانت القيمة الصحيحة فعلاً متطابقة. لو الوصف مش واضح، اجتهد وحط بيانات منطقية توضيحية دقيقة لكل خانة على حدة.';
            const userText = 'وصف الجدول المطلوب: ' + desc;
            const turnInput = [{ type: 'user_input', content: [{ type: 'text', text: userText }] }];

            const response = await callGeminiAPI(turnInput, [], systemInstructionText);
            const cleaned = (response.text || '').replace(/```json|```/g, '').trim();
            const parsed = JSON.parse(cleaned);

            const table = buildAndInsertTaskTable(parsed.name, parsed.headers, parsed.rows);
            closeNewTaskTableModal();
            renderTaskTableList();
            openTaskTableEditor(table.id);
            showToast('اتولّد الجدول بالذكاء الاصطناعي ✅');
        } catch (e) {
            console.error('Task table AI generation error:', e);
            showToast('تعذر توليد الجدول، جرب تاني أو استخدم الوضع اليدوي ⚠️');
        } finally {
            if (btn) { btn.disabled = false; btn.textContent = '✨ توليد الجدول'; }
        }
    }

    function deleteCurrentTaskTable() {
        const t = getCurrentTaskTable();
        if (!t) return;
        if (!confirm(`تأكيد حذف جدول "${t.name}"؟`)) return;
        taskTables = taskTables.filter(x => x.id !== t.id);
        saveTaskTables();
        closeTaskTableEditor();
    }

    function openTaskTableEditor(id) {
        currentTaskTableId = id;
        const t = getCurrentTaskTable();
        if (!t) return;
        normalizeTaskTable(t);

        document.getElementById('taskTableListView').style.display = 'none';
        document.getElementById('taskTableEditorView').style.display = 'block';

        document.getElementById('taskTableNameInput').value = t.name;
        document.getElementById('taskTableBgColor').value = t.bgColor;
        document.getElementById('taskTableHeaderColor').value = t.headerColor;
        document.getElementById('taskTableBorderColor').value = t.borderColor;
        document.getElementById('taskTablePillToggle').checked = t.pillStyle;
        updateTaskTableThemePickerUI(t.theme);

        renderTaskTableColSelect();
        renderTaskTableGrid();
    }

    function closeTaskTableEditor() {
        currentTaskTableId = null;
        taskTableMergeMode = null;
        closeTaskTableCellMenu();
        document.getElementById('taskTableEditorView').style.display = 'none';
        document.getElementById('taskTableListView').style.display = 'block';
        renderTaskTableList();
    }

    function renameCurrentTaskTable(value) {
        const t = getCurrentTaskTable();
        if (!t) return;
        t.name = value.trim() || 'جدول بدون اسم';
        saveTaskTables();
    }

    function setTaskTableBgColor(value) {
        const t = getCurrentTaskTable();
        if (!t) return;
        t.bgColor = value;
        saveTaskTables();
        renderTaskTableGrid();
    }
    function setTaskTableHeaderColor(value) {
        const t = getCurrentTaskTable();
        if (!t) return;
        t.headerColor = value;
        saveTaskTables();
        renderTaskTableGrid();
    }
    function setTaskTableBorderColor(value) {
        const t = getCurrentTaskTable();
        if (!t) return;
        t.borderColor = value;
        saveTaskTables();
        renderTaskTableGrid();
    }

    // -------- الطابع البصري وشكل الكبسولة --------
    function updateTaskTableThemePickerUI(theme) {
        document.querySelectorAll('#taskTableThemePicker .tbl-theme-opt').forEach(el => {
            el.classList.toggle('active', el.getAttribute('data-theme-name') === theme);
        });
    }
    function setTaskTableTheme(theme) {
        const t = getCurrentTaskTable();
        if (!t) return;
        t.theme = theme;
        saveTaskTables();
        updateTaskTableThemePickerUI(theme);
        renderTaskTableGrid();
    }
    function setTaskTablePillStyle(checked) {
        const t = getCurrentTaskTable();
        if (!t) return;
        t.pillStyle = !!checked;
        saveTaskTables();
        renderTaskTableGrid();
    }

    // -------- إضافة/حذف صفوف وأعمدة (أزرار شريط الأدوات: دايمًا آخر الجدول) --------
    function addTaskTableRow() {
        const t = getCurrentTaskTable();
        if (!t) return;
        t.rows.push(Array.from({ length: t.cols }, () => ''));
        saveTaskTables();
        renderTaskTableGrid();
    }
    function removeTaskTableRow() {
        const t = getCurrentTaskTable();
        if (!t || t.rows.length <= 1) return;
        const removedIdx = t.rows.length - 1;
        t.rows.pop();
        purgeTaskTableCellColorsForRow(t, removedIdx);
        saveTaskTables();
        renderTaskTableGrid();
    }
    function addTaskTableCol() {
        const t = getCurrentTaskTable();
        if (!t || t.cols >= 12) return;
        t.cols++;
        t.colWidths.push(110);
        t.rows.forEach(r => r.push(''));
        saveTaskTables();
        renderTaskTableColSelect();
        renderTaskTableGrid();
    }
    function removeTaskTableCol() {
        const t = getCurrentTaskTable();
        if (!t || t.cols <= 1) return;
        const removedIdx = t.cols - 1;
        t.cols--;
        t.colWidths.pop();
        t.rows.forEach(r => r.pop());
        purgeTaskTableCellColorsForCol(t, removedIdx);
        saveTaskTables();
        renderTaskTableColSelect();
        renderTaskTableGrid();
    }

    // -------- إضافة/حذف صف أو عمود في مكان محدد (من قائمة سياق الخانة) --------
    function insertTaskTableRowAfter(t, afterIdx) {
        t.rows.splice(afterIdx + 1, 0, Array(t.cols).fill(''));
        remapTaskTableCellColorsAfterRowInsert(t, afterIdx + 1);
    }
    function deleteTaskTableRowAt(t, idx) {
        if (t.rows.length <= 1) { showToast('لازم يفضل صف واحد على الأقل'); return false; }
        ttRelocateAnchorBeforeRowDelete(t, idx);
        t.rows.splice(idx, 1);
        remapTaskTableCellColorsAfterRowDelete(t, idx);
        return true;
    }
    function insertTaskTableColAfter(t, afterIdx) {
        if (t.cols >= 12) { showToast('وصلت للحد الأقصى لعدد الأعمدة (12)'); return false; }
        t.cols++;
        t.colWidths.splice(afterIdx + 1, 0, 110);
        t.rows.forEach(r => r.splice(afterIdx + 1, 0, ''));
        remapTaskTableCellColorsAfterColInsert(t, afterIdx + 1);
        return true;
    }
    function deleteTaskTableColAt(t, idx) {
        if (t.cols <= 1) { showToast('لازم يفضل عمود واحد على الأقل'); return false; }
        ttRelocateAnchorBeforeColDelete(t, idx);
        t.cols--;
        t.colWidths.splice(idx, 1);
        t.rows.forEach(r => r.splice(idx, 1));
        remapTaskTableCellColorsAfterColDelete(t, idx);
        return true;
    }

    // -------- إعادة ترقيم ألوان الخلايا المخصصة بعد أي إضافة/حذف صف أو عمود --------
    const TT_KEYED_MAPS = ['cellColors', 'cellShapes'];
    function ttRemapKeyed(t, fn) {
        TT_KEYED_MAPS.forEach(name => {
            const old = t[name] || {}, out = {};
            Object.keys(old).forEach(k => {
                const [r, c] = k.split('_').map(Number);
                const res = fn(r, c);
                if (res) out[`${res[0]}_${res[1]}`] = old[k];
            });
            t[name] = out;
        });
    }
    function ttCleanMerges(t) { t.merges = (t.merges || []).filter(m => m.rs > 1 || m.cs > 1); }
    function ttFindMerge(t, r, c) { return (t.merges || []).find(m => r >= m.r && r < m.r + m.rs && c >= m.c && c < m.c + m.cs) || null; }

    // لو الخانة الأساسية في دمج اتحذف صفها/عمودها، بننقل نصها ولونها وشكلها للخانة اللي بعدها قبل الحذف
    function ttRelocateAnchorBeforeRowDelete(t, idx) {
        (t.merges || []).forEach(m => {
            if (m.r === idx && m.rs > 1) {
                const from = `${idx}_${m.c}`, to = `${idx + 1}_${m.c}`;
                if (t.rows[idx + 1]) t.rows[idx + 1][m.c] = t.rows[idx][m.c] || t.rows[idx + 1][m.c];
                TT_KEYED_MAPS.forEach(n => { if (t[n][from] && !t[n][to]) t[n][to] = t[n][from]; });
            }
        });
    }
    function ttRelocateAnchorBeforeColDelete(t, idx) {
        (t.merges || []).forEach(m => {
            if (m.c === idx && m.cs > 1) {
                const from = `${m.r}_${idx}`, to = `${m.r}_${idx + 1}`;
                if (t.rows[m.r] && idx + 1 < t.cols) t.rows[m.r][idx + 1] = t.rows[m.r][idx] || t.rows[m.r][idx + 1];
                TT_KEYED_MAPS.forEach(n => { if (t[n][from] && !t[n][to]) t[n][to] = t[n][from]; });
            }
        });
    }

    function remapTaskTableCellColorsAfterRowInsert(t, ins) {
        ttRemapKeyed(t, (r, c) => [r >= ins ? r + 1 : r, c]);
        (t.merges || []).forEach(m => { const end = m.r + m.rs - 1; if (m.r <= ins - 1 && end >= ins) m.rs++; else if (m.r >= ins) m.r++; });
    }
    function remapTaskTableCellColorsAfterRowDelete(t, del) {
        ttRemapKeyed(t, (r, c) => r === del ? null : [r > del ? r - 1 : r, c]);
        (t.merges || []).forEach(m => { const end = m.r + m.rs - 1; if (del < m.r) m.r--; else if (del <= end) m.rs--; });
        ttCleanMerges(t);
    }
    function remapTaskTableCellColorsAfterColInsert(t, ins) {
        ttRemapKeyed(t, (r, c) => [r, c >= ins ? c + 1 : c]);
        (t.merges || []).forEach(m => { const end = m.c + m.cs - 1; if (m.c <= ins - 1 && end >= ins) m.cs++; else if (m.c >= ins) m.c++; });
    }
    function remapTaskTableCellColorsAfterColDelete(t, del) {
        ttRemapKeyed(t, (r, c) => c === del ? null : [r, c > del ? c - 1 : c]);
        (t.merges || []).forEach(m => { const end = m.c + m.cs - 1; if (del < m.c) m.c--; else if (del <= end) m.cs--; });
        ttCleanMerges(t);
    }
    // حذف آخر صف/عمود من أزرار الشريط: نفس منطق الحذف العادي
    function purgeTaskTableCellColorsForRow(t, rowIdx) { remapTaskTableCellColorsAfterRowDelete(t, rowIdx); }
    function purgeTaskTableCellColorsForCol(t, colIdx) { remapTaskTableCellColorsAfterColDelete(t, colIdx); }

    function renderTaskTableColSelect() {
        const t = getCurrentTaskTable();
        const sel = document.getElementById('taskTableColSelect');
        if (!t || !sel) return;
        sel.innerHTML = t.colWidths.map((w, i) => `<option value="${i}">عمود ${i + 1}</option>`).join('');
        loadTaskTableColWidth();
    }
    function loadTaskTableColWidth() {
        const t = getCurrentTaskTable();
        const sel = document.getElementById('taskTableColSelect');
        const input = document.getElementById('taskTableColWidthInput');
        if (!t || !sel || !input) return;
        const idx = parseInt(sel.value) || 0;
        input.value = t.colWidths[idx] || 110;
    }
    function setTaskTableColWidth(value) {
        const t = getCurrentTaskTable();
        const sel = document.getElementById('taskTableColSelect');
        if (!t || !sel) return;
        const idx = parseInt(sel.value) || 0;
        let w = parseInt(value) || 110;
        w = Math.min(Math.max(w, 40), 600);
        t.colWidths[idx] = w;
        saveTaskTables();
        renderTaskTableGrid();
    }

    // بتحدّث قيمة خلية معينة من الجدول
    function updateTaskTableCell(r, c, value) {
        const t = getCurrentTaskTable();
        if (!t) return;
        t.rows[r][c] = value;
        saveTaskTables();
    }

    // -------- قائمة سياق الخانة (ضغطة مطوّلة) --------
    function taskTableCellPressStart(ev, r, c) {
        clearTimeout(taskTableCellPressTimer);
        const point = ev.touches ? ev.touches[0] : ev;
        const x = point.clientX, y = point.clientY;
        taskTableCellPressTimer = setTimeout(() => {
            if (navigator.vibrate) navigator.vibrate(15);
            openTaskTableCellMenu(x, y, r, c);
        }, 480);
    }
    function taskTableCellPressCancel() {
        clearTimeout(taskTableCellPressTimer);
    }

    function openTaskTableCellMenu(x, y, r, c) {
        const t = getCurrentTaskTable();
        taskTableCellMenuContext = { r, c };
        const menu = document.getElementById('taskTableCellMenu');
        const backdrop = document.getElementById('taskTableCellMenuBackdrop');
        if (!menu || !backdrop) return;
        // آخر لون اخترته: زرار تطبيق سريع
        const last = localStorage.getItem('app_tbl_last_cell_color');
        const lastBtn = document.getElementById('taskTableApplyLastColorBtn');
        if (lastBtn) {
            lastBtn.style.display = last ? 'flex' : 'none';
            const sw = document.getElementById('taskTableLastColorSwatch');
            if (sw && last) sw.style.background = last;
        }
        const unBtn = document.getElementById('taskTableUnmergeBtn');
        if (unBtn) unBtn.style.display = (t && ttFindMerge(t, r, c)) ? 'flex' : 'none';
        menu.classList.add('tbl-open');
        backdrop.classList.add('tbl-open');
        const menuWidth = 220, menuHeight = Math.min(menu.scrollHeight || 440, window.innerHeight * 0.8);
        const left = Math.min(Math.max(8, x - menuWidth / 2), window.innerWidth - menuWidth - 8);
        const top = Math.min(Math.max(8, y - 20), window.innerHeight - menuHeight - 8);
        menu.style.left = left + 'px';
        menu.style.top = Math.max(8, top) + 'px';
    }
    function closeTaskTableCellMenu() {
        taskTableCellMenuContext = null;
        const menu = document.getElementById('taskTableCellMenu');
        const backdrop = document.getElementById('taskTableCellMenuBackdrop');
        if (menu) menu.classList.remove('tbl-open');
        if (backdrop) backdrop.classList.remove('tbl-open');
    }
    // مفتاح الخانة الفعلي: لو الخانة جزء من دمج، التنسيق بيتحفظ على الخانة الأساسية
    function ttCellKey(t, r, c) {
        const m = ttFindMerge(t, r, c);
        return m ? `${m.r}_${m.c}` : `${r}_${c}`;
    }
    function setTaskTableCellColor(color) {
        const t = getCurrentTaskTable();
        if (!t || !taskTableCellMenuContext) return;
        const { r, c } = taskTableCellMenuContext;
        const key = ttCellKey(t, r, c);
        if (color) {
            t.cellColors[key] = color;
            localStorage.setItem('app_tbl_last_cell_color', color); // يتحفظ كآخر لون
        } else {
            delete t.cellColors[key];
        }
        saveTaskTables();
        closeTaskTableCellMenu();
        renderTaskTableGrid();
    }
    function applyLastTaskTableCellColor() {
        const last = localStorage.getItem('app_tbl_last_cell_color');
        if (!last) { showToast('لسه ما اخترتش لون مخصص'); return; }
        setTaskTableCellColor(last);
    }
    function setTaskTableCellShape(shape) {
        const t = getCurrentTaskTable();
        if (!t || !taskTableCellMenuContext) return;
        const { r, c } = taskTableCellMenuContext;
        const key = ttCellKey(t, r, c);
        if (shape === 'none') delete t.cellShapes[key]; else t.cellShapes[key] = shape;
        saveTaskTables();
        closeTaskTableCellMenu();
        renderTaskTableGrid();
    }

    // -------- دمج الخانات --------
    let taskTableMergeMode = null; // { r, c } الخانة اللي بدأنا منها الدمج
    function ttMergeRange(t, r1, c1, r2, c2) {
        if (r1 < 0 || c1 < 0 || r2 >= t.rows.length || c2 >= t.cols) return false;
        t.merges = (t.merges || []).filter(m => !(m.r >= r1 && m.r + m.rs - 1 <= r2 && m.c >= c1 && m.c + m.cs - 1 <= c2));
        const texts = []; let color = null, shape = null;
        for (let i = r1; i <= r2; i++) for (let j = c1; j <= c2; j++) {
            const v = (t.rows[i][j] || '').trim();
            if (v) texts.push(v);
            const k = `${i}_${j}`;
            if (!color && t.cellColors[k]) color = t.cellColors[k];
            if (!shape && t.cellShapes[k]) shape = t.cellShapes[k];
        }
        for (let i = r1; i <= r2; i++) for (let j = c1; j <= c2; j++) {
            t.rows[i][j] = '';
            delete t.cellColors[`${i}_${j}`]; delete t.cellShapes[`${i}_${j}`];
        }
        t.rows[r1][c1] = texts.join(' ');
        if (color) t.cellColors[`${r1}_${c1}`] = color;
        if (shape) t.cellShapes[`${r1}_${c1}`] = shape;
        t.merges.push({ r: r1, c: c1, rs: r2 - r1 + 1, cs: c2 - c1 + 1 });
        return true;
    }
    function startTaskTableMerge(r, c) {
        taskTableMergeMode = { r, c };
        renderTaskTableGrid();
        showToast('اضغط على آخر خانة عايز تدمجها 🔗');
    }
    function cancelTaskTableMerge() {
        taskTableMergeMode = null;
        renderTaskTableGrid();
    }
    function taskTableMergePick(r, c) {
        const t = getCurrentTaskTable();
        const a = taskTableMergeMode;
        if (!t || !a) return;
        let r1 = Math.min(a.r, r), r2 = Math.max(a.r, r), c1 = Math.min(a.c, c), c2 = Math.max(a.c, c);
        // لو المستطيل بيقطع دمج موجود بنوسّعه عشان يشمله بالكامل
        let changed = true, guard = 0;
        while (changed && guard++ < 50) {
            changed = false;
            (t.merges || []).forEach(m => {
                const mr2 = m.r + m.rs - 1, mc2 = m.c + m.cs - 1;
                const overlap = !(m.r > r2 || mr2 < r1 || m.c > c2 || mc2 < c1);
                if (overlap && (m.r < r1 || mr2 > r2 || m.c < c1 || mc2 > c2)) {
                    r1 = Math.min(r1, m.r); r2 = Math.max(r2, mr2); c1 = Math.min(c1, m.c); c2 = Math.max(c2, mc2); changed = true;
                }
            });
        }
        taskTableMergeMode = null;
        if (r1 === r2 && c1 === c2) { renderTaskTableGrid(); showToast('اخترت نفس الخانة، مفيش دمج'); return; }
        ttMergeRange(t, r1, c1, r2, c2);
        saveTaskTables();
        renderTaskTableGrid();
        const count = t.rows.reduce((n, row, i) => n + row.filter((_, j) => !ttIsCovered(t, i, j)).length, 0);
        showToast(`اتدمجت الخانات ✅ (الجدول بقى ${count} خانة)`);
    }
    function ttIsCovered(t, r, c) {
        const m = ttFindMerge(t, r, c);
        return !!m && !(m.r === r && m.c === c);
    }
    function ttUnmergeAt(t, r, c) {
        const m = ttFindMerge(t, r, c);
        if (!m) return false;
        t.merges = t.merges.filter(x => x !== m);
        return true;
    }

    function taskTableCellMenuAction(action) {
        const t = getCurrentTaskTable();
        if (!t || !taskTableCellMenuContext) return;
        const { r, c } = taskTableCellMenuContext;
        if (action === 'merge') { closeTaskTableCellMenu(); startTaskTableMerge(ttFindMerge(t, r, c) ? ttFindMerge(t, r, c).r : r, ttFindMerge(t, r, c) ? ttFindMerge(t, r, c).c : c); return; }
        if (action === 'unmerge') { ttUnmergeAt(t, r, c); saveTaskTables(); closeTaskTableCellMenu(); renderTaskTableGrid(); showToast('اتفك الدمج ✅'); return; }
        if (action === 'addRowAfter') insertTaskTableRowAfter(t, r);
        else if (action === 'addColAfter') insertTaskTableColAfter(t, c);
        else if (action === 'delRow') deleteTaskTableRowAt(t, r);
        else if (action === 'delCol') deleteTaskTableColAt(t, c);
        saveTaskTables();
        closeTaskTableCellMenu();
        renderTaskTableColSelect();
        renderTaskTableGrid();
    }

    // لون نص مقروء فوق أي خلفية
    function ttReadableText(hex) {
        const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
        if (!m) return '';
        const n = parseInt(m[1], 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
        return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? '#141a2e' : '#ffffff';
    }

    function renderTaskTableGrid() {
        const t = getCurrentTaskTable();
        const wrap = document.getElementById('taskTableGridWrap');
        if (!t || !wrap) return;
        normalizeTaskTable(t);

        const totalWidth = t.colWidths.reduce((a, b) => a + b, 0);
        const pillClass = t.pillStyle ? ' tbl-pill-style' : '';
        const merging = !!taskTableMergeMode;
        let html = '';
        if (merging) html += `<div class="tbl-merge-banner"><span>🔗 اختار آخر خانة تدمجها مع الخانة المميزة</span><button onclick="cancelTaskTableMerge()">إلغاء</button></div>`;
        html += `<div class="tbl-wrap tbl-theme-${t.theme}${merging ? ' tbl-merge-mode' : ''}" style="background:${t.bgColor && t.theme === 'modern' ? t.bgColor : ''};">`;
        html += `<div class="tbl-title-banner">${escapeHtml(t.name)}</div>`;
        html += `<table class="tbl-table${pillClass}" style="min-width:${totalWidth}px;"><colgroup>${t.colWidths.map(w => `<col style="width:${w}px">`).join('')}</colgroup>`;

        t.rows.forEach((row, r) => {
            html += `<tr>`;
            row.forEach((cell, c) => {
                if (ttIsCovered(t, r, c)) return; // خانة داخل دمج: مخفية
                const m = ttFindMerge(t, r, c);
                const rs = m ? m.rs : 1, cs = m ? m.cs : 1;
                let w = 0; for (let k = c; k < c + cs; k++) w += (t.colWidths[k] || 110);
                const isHeaderRow = r === 0;
                const cellColor = t.cellColors[`${r}_${c}`];
                const shape = t.cellShapes[`${r}_${c}`];
                const tag = isHeaderRow ? 'th' : 'td';
                const baseClass = isHeaderRow ? 'tbl-th' : 'tbl-td';
                const span = (rs > 1 ? ` rowspan="${rs}"` : '') + (cs > 1 ? ` colspan="${cs}"` : '');
                const isAnchor = merging && taskTableMergeMode.r === r && taskTableMergeMode.c === c;
                const pressHandlers = merging
                    ? `onclick="taskTableMergePick(${r}, ${c})"`
                    : `onmousedown="taskTableCellPressStart(event, ${r}, ${c})" onmouseup="taskTableCellPressCancel()" onmouseleave="taskTableCellPressCancel()" ontouchstart="taskTableCellPressStart(event, ${r}, ${c})" ontouchend="taskTableCellPressCancel()" ontouchmove="taskTableCellPressCancel()" oncontextmenu="return false;"`;
                const editable = merging ? 'false' : 'true';
                const len = (cell || '').length;
                const fit = shape ? (len > 60 ? ' tbl-fs-xs' : len > 32 ? ' tbl-fs-sm' : '') : '';
                if (shape) {
                    const bg = cellColor || (isHeaderRow ? (t.headerColor || 'var(--accent-dark)') : 'var(--input-bg)');
                    const fg = cellColor ? ttReadableText(cellColor) : (isHeaderRow ? '#fff' : '');
                    html += `<${tag} class="${baseClass} tbl-has-shape${isAnchor ? ' tbl-merge-anchor' : ''}"${span} style="width:${w}px;min-width:${w}px" ${pressHandlers}>` +
                        `<div class="tbl-shape tbl-shape-${shape}${fit}" style="background:${bg};border-color:${t.borderColor};${fg ? 'color:' + fg + ';' : ''}">` +
                        `<div class="tbl-shape-txt" contenteditable="${editable}" oninput="updateTaskTableCell(${r}, ${c}, this.innerText)" onblur="renderTaskTableList()">${escapeHtml(cell)}</div></div></${tag}>`;
                } else {
                    let styleParts = [`width:${w}px`, `min-width:${w}px`, `border-color:${t.borderColor}`];
                    if (isHeaderRow && t.headerColor) styleParts.push(`background:${t.headerColor}`, `color:#fff`);
                    if (cellColor) styleParts.push(`background:${cellColor}`, `color:${ttReadableText(cellColor)}`);
                    html += `<${tag} class="${baseClass}${isAnchor ? ' tbl-merge-anchor' : ''}"${span} style="${styleParts.join(';')}" contenteditable="${editable}"
                        oninput="updateTaskTableCell(${r}, ${c}, this.innerText)"
                        onblur="renderTaskTableList()" ${pressHandlers}>${escapeHtml(cell)}</${tag}>`;
                }
            });
            html += `</tr>`;
        });
        html += `</table></div>`;
        wrap.innerHTML = html;
    }

    // تصدير الجدول الحالي كملف PDF — بيستخدم نفس آلية html2canvas + jsPDF المستخدمة في باقي التطبيق، وبنفس الطابع البصري المعروض
    // تصدير الجدول الحالي كملف PDF — بيعتمد على اكتشاف ذكي لحدود الجدول الحقيقية وحدود كل صف
    // (مش مجرد تصوير عشوائي)، فبيختار اتجاه الصفحة الأنسب لشكل الجدول تلقائيًا، وبيقصّ أي مساحة
    // فاضية زيادة حوليه، ولو الجدول أطول من صفحة واحدة بيقسمه على حدود الصفوف بالظبط (من غير ما
    // يقطع أي صف في نصه)، وبيكرر صف العنوان أعلى كل صفحة تالية عشان الجدول يفضل مفهوم.
    function exportTaskTableToPDF() {
        exportTaskTableViaCanvas((canvas, rowBoundaries) => {
            const { jsPDF } = window.jspdf;
            // اختيار الاتجاه (طولي/عرضي) حسب أبعاد الجدول الحقيقية المُكتشَفة، مش قيمة ثابتة
            const orientation = canvas.width >= canvas.height ? 'landscape' : 'portrait';
            const pdf = new jsPDF({ orientation, unit: 'pt', format: 'a4' });

            const pageWidth = pdf.internal.pageSize.getWidth();
            const pageHeight = pdf.internal.pageSize.getHeight();
            const margin = 24;
            const usableWidth = pageWidth - margin * 2;
            const pageUsableHeight = pageHeight - margin * 2;

            const scaleToPt = usableWidth / canvas.width;
            const totalHeightPt = canvas.height * scaleToPt;

            if (totalHeightPt <= pageUsableHeight) {
                // الجدول كامل بيتظبط في صفحة واحدة براحته، من غير أي تقسيم
                const imgData = canvas.toDataURL('image/png');
                pdf.addImage(imgData, 'PNG', margin, margin, usableWidth, totalHeightPt);
            } else {
                const pxPerPt = canvas.width / usableWidth;
                const usableHeightPx = pageUsableHeight * pxPerPt;
                const headerRowBottomPx = (rowBoundaries && rowBoundaries.length > 0) ? rowBoundaries[0].bottom : 0;

                let sliceStartPx = 0;
                let pageIndex = 0;
                while (sliceStartPx < canvas.height - 1 && pageIndex < 60) {
                    const repeatHeaderPx = (pageIndex > 0 && headerRowBottomPx > 0) ? headerRowBottomPx : 0;
                    const availableForBodyPx = Math.max(1, usableHeightPx - repeatHeaderPx);
                    let sliceEndPx = Math.min(canvas.height, sliceStartPx + availableForBodyPx);

                    // نبحث عن أقرب حد صف حقيقي يقع جوه المساحة المتاحة، عشان نقطع عنده بالظبط
                    // ومنقطعش أي صف من النص. لو مفيش حد صف مناسب (صف واحد أطول من الصفحة)، بنسيبها
                    // زي ما هي كحل احتياطي بدل ما نوقف التصدير.
                    if (rowBoundaries && rowBoundaries.length) {
                        let bestBoundary = null;
                        for (const rb of rowBoundaries) {
                            if (rb.bottom > sliceStartPx && rb.bottom <= sliceEndPx) bestBoundary = rb.bottom;
                        }
                        if (bestBoundary && bestBoundary > sliceStartPx) sliceEndPx = bestBoundary;
                    }

                    const sliceCanvas = document.createElement('canvas');
                    sliceCanvas.width = canvas.width;
                    sliceCanvas.height = repeatHeaderPx + (sliceEndPx - sliceStartPx);
                    const ctx = sliceCanvas.getContext('2d');
                    if (repeatHeaderPx > 0) {
                        ctx.drawImage(canvas, 0, 0, canvas.width, repeatHeaderPx, 0, 0, canvas.width, repeatHeaderPx);
                    }
                    ctx.drawImage(
                        canvas,
                        0, sliceStartPx, canvas.width, sliceEndPx - sliceStartPx,
                        0, repeatHeaderPx, canvas.width, sliceEndPx - sliceStartPx
                    );

                    const sliceHeightPt = sliceCanvas.height * scaleToPt;
                    const sliceData = sliceCanvas.toDataURL('image/png');
                    if (pageIndex > 0) pdf.addPage();
                    pdf.addImage(sliceData, 'PNG', margin, margin, usableWidth, sliceHeightPt);

                    sliceStartPx = sliceEndPx;
                    pageIndex++;
                }
            }

            const t = getCurrentTaskTable();
            const safeName = (t?.name || 'جدول').replace(/[\\/:*?"<>|]/g, '').trim() || 'جدول';
            pendingPdfExport = { pdf, safeName };
            finishPdfProgress();
        }, true);
    }

    // تصدير الجدول الحالي كصورة PNG مباشرة (بدل PDF) — مقصوصة بالظبط على حدود الجدول الحقيقية
    function exportTaskTableToImage() {
        exportTaskTableViaCanvas((canvas) => {
            const t = getCurrentTaskTable();
            const safeName = (t?.name || 'جدول').replace(/[\\/:*?"<>|]/g, '').trim() || 'جدول';
            const a = document.createElement('a');
            a.href = canvas.toDataURL('image/png');
            a.download = safeName + '_' + Date.now() + '.png';
            document.body.appendChild(a);
            a.click();
            a.remove();
            showToast('تم حفظ صورة الجدول ✅');
        }, false);
    }

    // منطق مشترك: بيرسم الجدول الحالي (بنفس شكله وطابعه الحاليين) في منطقة مخفية، وقبل ما يصوّره
    // بيقيس فعليًا حدود الجدول الحقيقية وحدود كل صف فيه (من غير تخمين)، وبعد التصوير بيقصّ الصورة
    // بالظبط على حدود الجدول (بلا أي مساحة فاضية زيادة) ويمرر حدود الصفوف بوحدة بكسل الصورة النهائية
    // لـ onReady عشان تُستخدم في تقسيم صفحات الـ PDF بذكاء (تفصيل في exportTaskTableToPDF فوق).
    function exportTaskTableViaCanvas(onReady, showProgressModal) {
        const t = getCurrentTaskTable();
        if (!t) return;
        if (typeof html2canvas === 'undefined' || (showProgressModal && typeof window.jspdf === 'undefined')) {
            showToast('تعذر تحميل أدوات التصدير، تحقق من الاتصال بالإنترنت');
            return;
        }

        const buildArea = document.getElementById('reportBuildArea');
        if (!buildArea) return;

        const liveWrap = document.getElementById('taskTableGridWrap');
        if (!liveWrap) return;
        buildArea.innerHTML = `<div style="padding:16px; direction:rtl; font-family:'Tajawal','Cairo',sans-serif;">${liveWrap.innerHTML}</div>`;
        // نشيل الـ contenteditable من نسخة التصدير عشان الطباعة تبقى نظيفة من مؤشرات التحرير
        buildArea.querySelectorAll('[contenteditable]').forEach(el => el.removeAttribute('contenteditable'));

        // مهم: #reportBuildArea عرضه الافتراضي ثابت (560px) عشان أماكن تانية بتستخدمه (تقارير الإنتاجية... إلخ).
        // لو الجدول أعرض من كده (أعمدة كتير)، بيتقصّ بصريًا جوه tbl-outer-wrap (overflow-x:auto) وقت التصوير
        // لأن html2canvas بيصوّر بعرض الحاوية الفعلي مش بعرض المحتوى اللي بيتلف. الحل: نوسّع الحاوية مؤقتًا
        // بعرض الجدول الحقيقي (مجموع colWidths + هوامش) قبل التصوير، وبعد كده نرجّعها لعرضها الافتراضي.
        const originalBuildAreaWidth = buildArea.style.width;
        const totalTableWidth = (t.colWidths || []).reduce((a, b) => a + b, 0);
        // الحشوة الحقيقية حوالين الجدول: 16px×2 (الصندوق الخارجي) + 22px×2 (صندوق tbl-wrap) = 76px،
        // بالإضافة لهامش أمان سخي (64px) يغطي فروق الحدود/الظلال ويمنع أي قصّ للجدول عند التصوير.
        // بنطبّقها دايمًا (مش بس لو أكبر من 560) عشان نضمن إن الحاوية أوسع من المحتوى في كل الحالات.
        const neededWidth = totalTableWidth + 140;
        buildArea.style.width = Math.max(neededWidth, 560) + 'px';

        // === اكتشاف ذكي لأبعاد الجدول الحقيقية قبل التصوير ===
        // بدل ما نصوّر الحاوية كلها ونمشي، بنقيس فعليًا (getBoundingClientRect) حدود صندوق الجدول
        // نفسه (.tbl-wrap) وحدود كل صف (tr) جواه، عشان بعد التصوير نقدر: (1) نقصّ الصورة بالظبط على
        // حواف الجدول الحقيقية من غير أي هامش فاضي زيادة، و(2) نقسّم صفحات الـ PDF على حدود الصفوف
        // بالظبط بدل ما نقطع صف في نصه.
        const outerBox = buildArea.querySelector('.tbl-wrap') || buildArea.firstElementChild;
        const rowEls = Array.from(buildArea.querySelectorAll('.tbl-table tr'));
        const containerRect = buildArea.getBoundingClientRect();
        const rowBoundariesCss = rowEls.map(tr => {
            const r = tr.getBoundingClientRect();
            return { top: r.top - containerRect.top, bottom: r.bottom - containerRect.top };
        });
        const contentRect = outerBox ? outerBox.getBoundingClientRect() : containerRect;
        const contentTopOffset = contentRect.top - containerRect.top;
        const contentBottomOffset = contentRect.bottom - containerRect.top;
        const contentLeftOffset = contentRect.left - containerRect.left;
        const contentWidthCss = contentRect.width;

        if (showProgressModal) openPdfProgressModal();

        html2canvas(buildArea, { backgroundColor: t.theme === 'modern' ? (t.bgColor || null) : null, scale: 2, useCORS: true, ignoreElements: isHtml2CanvasIgnoredElement }).then(canvas => {
            buildArea.innerHTML = '';
            buildArea.style.width = originalBuildAreaWidth;

            // معامل التحويل الفعلي من بكسل CSS لبكسل الصورة الناتجة (بنحسبه ديناميكيًا بدل افتراض
            // ثابت، عشان يفضل صح أيًا كان الـ scale الداخلي اللي استخدمه html2canvas)
            const pxScale = canvas.width / containerRect.width;

            const cropX = Math.max(0, Math.floor(contentLeftOffset * pxScale));
            const cropY = Math.max(0, Math.floor(contentTopOffset * pxScale));
            const cropW = Math.max(1, Math.min(canvas.width - cropX, Math.ceil(contentWidthCss * pxScale)));
            const cropH = Math.max(1, Math.min(canvas.height - cropY, Math.ceil((contentBottomOffset - contentTopOffset) * pxScale)));

            const croppedCanvas = document.createElement('canvas');
            croppedCanvas.width = cropW;
            croppedCanvas.height = cropH;
            croppedCanvas.getContext('2d').drawImage(canvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);

            // حدود كل صف بالنسبة لأعلى الصورة المقصوصة نفسها (مش أعلى الحاوية الأصلية)، بوحدة بكسل الصورة
            const rowBoundariesPx = rowBoundariesCss.map(rb => ({
                top: Math.round((rb.top - contentTopOffset) * pxScale),
                bottom: Math.round((rb.bottom - contentTopOffset) * pxScale)
            }));

            onReady(croppedCanvas, rowBoundariesPx);
        }).catch(() => {
            buildArea.innerHTML = '';
            buildArea.style.width = originalBuildAreaWidth;
            if (showProgressModal) closePdfExportModal();
            showToast('حدث خطأ أثناء تصدير الجدول');
        });
    }



