/* core/search/global-search.js — البحث الموحد (المهام + الملاحظات) */
// =============================
    // البحث الموحد (المهام + الملاحظات)
    // =============================
    let globalSearchDebounce = null;
    function handleGlobalSearchInput(value) {
        clearTimeout(globalSearchDebounce);
        globalSearchDebounce = setTimeout(() => runGlobalSearch(value), 120);
    }

    function stripHtmlToText(html) {
        const tmp = document.createElement('div');
        tmp.innerHTML = html || '';
        return (tmp.textContent || tmp.innerText || '').replace(/\s+/g, ' ').trim();
    }

    function runGlobalSearch(rawQuery) {
        const box = document.getElementById('globalSearchResults');
        if (!box) return;
        const query = (rawQuery || '').trim().toLowerCase();
        if (!query) { box.classList.remove('open'); box.innerHTML = ''; return; }

        const results = [];

        tasks.forEach(t => {
            if (t.title.toLowerCase().includes(query)) {
                results.push({ type: 'task', id: t.id, title: t.title, meta: `📝 مهمة · ${t.category || ''}` });
            }
        });

        notePages.forEach(p => {
            const titleMatch = (p.title || '').toLowerCase().includes(query);
            const plainText = stripHtmlToText(p.content);
            const contentMatch = plainText.toLowerCase().includes(query);
            if (titleMatch || contentMatch) {
                let snippet = '';
                if (contentMatch) {
                    const idx = plainText.toLowerCase().indexOf(query);
                    const start = Math.max(0, idx - 25);
                    snippet = (start > 0 ? '…' : '') + plainText.substring(start, idx + query.length + 25) + '…';
                }
                results.push({ type: 'note', id: p.id, title: p.title || 'بدون عنوان', meta: `📖 ملاحظة${snippet ? ' · ' + snippet : ''}` });
            }
        });

        if (results.length === 0) {
            box.innerHTML = `<div class="global-search-empty">مفيش نتائج مطابقة 🔍</div>`;
            box.classList.add('open');
            return;
        }

        box.innerHTML = results.slice(0, 15).map(r => `
            <div class="global-search-item" onclick="goToGlobalSearchResult('${r.type}', ${r.id})">
                <span class="gs-title">${escapeHtml(r.title)}</span>
                <span class="gs-meta">${escapeHtml(r.meta)}</span>
            </div>
        `).join('');
        box.classList.add('open');
    }

    function goToGlobalSearchResult(type, id) {
        const box = document.getElementById('globalSearchResults');
        if (box) { box.classList.remove('open'); box.innerHTML = ''; }
        const input = document.getElementById('globalSearchInput');
        if (input) input.blur();

        if (type === 'task') {
            switchTab('tasks');
            focusTaskById(id);
        } else if (type === 'note') {
            switchTab('notes');
            switchNotePage(id);
        }
    }

    // قفل نتائج البحث لو المستخدم ضغط في أي حتة تانية بالصفحة
    document.addEventListener('click', function (e) {
        const wrap = document.querySelector('.global-search-wrap');
        if (wrap && !wrap.contains(e.target)) {
            const box = document.getElementById('globalSearchResults');
            if (box) box.classList.remove('open');
        }
    });

    function deleteCurrentNotePage() {
        if (notePages.length <= 1) { alert("يجب أن تحتوي الملاحظات على صفحة واحدة على الأقل!"); return; }
        if (confirm("هل أنت متأكد من حذف هذه الملاحظة؟")) {
            notePages = notePages.filter(p => p.id !== currentNoteId);
            saveNotesToLocal();
            switchNotePage(notePages[0].id);
        }
    }

    function saveCurrentNoteData() {
        if (currentNoteId) {
            const page = notePages.find(p => p.id === currentNoteId);
            if (page) {
                page.title = document.getElementById('currentNoteTitle').value;
                page.content = document.getElementById('currentNoteContent').innerHTML;
                saveNotesToLocal();
                renderNotesTabs();
            }
        }
    }

    function saveNotesToLocal() { localStorage.setItem('app_note_pages', JSON.stringify(notePages)); }

    function searchTasks(searchValue) {
        let filter = (searchValue || '').toLowerCase().trim();
        let taskItems = document.querySelectorAll('#taskList li'); 
        taskItems.forEach(item => {
            let text = item.innerText.toLowerCase();
            if (text.includes(filter)) { item.style.display = ''; } 
            else { item.style.display = 'none'; }
        });
    }

    function renderCategoriesUI() {
        const select = document.getElementById('taskCategorySelect');
        const chips = document.getElementById('categoryChips');
        const manageList = document.getElementById('categoryManageList');
        if (!select || !chips) return;

        select.innerHTML = '';
        chips.innerHTML = `<div class="chip ${currentCategoryFilter === 'all' ? 'active' : ''}" onclick="filterCategory('all', this)">الكل</div>`;

        categories.forEach((category, index) => {
            select.innerHTML += `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`;
            chips.innerHTML += `<div class="chip ${currentCategoryFilter === category ? 'active' : ''}" onclick="filterCategory('${escapeHtml(category)}', this)">${aiFlagHtml(escapeHtml(category))}</div>`;
        });

        if (manageList) {
            manageList.innerHTML = '';
            categories.forEach((category, index) => {
                manageList.innerHTML += `
                    <div style="display:flex; justify-content:space-between; align-items:center; background:var(--input-bg); padding:7px 10px; border-radius:8px; border:1px solid var(--card-border); margin-bottom:6px;">
                        <span style="font-size:0.8rem; font-weight:600;">${aiFlagHtml(escapeHtml(category))}</span>
                        <div style="display:flex; gap:6px;">
                            <button class="icon-btn" style="color:var(--accent); font-size:0.75rem;" onclick="editCategory(${index})">✏️ تعديل</button>
                            <button class="icon-btn" style="color:var(--danger); font-size:0.75rem;" onclick="deleteCategory(${index})">🗑️ حذف</button>
                        </div>
                    </div>`;
            });
        }
        updateCategoryPickerButtonLabel();
    }

    function openCategoryModal() { renderCategoriesUI(); document.getElementById('categoryModal').style.display = 'flex'; }
    function closeCategoryModal() { document.getElementById('categoryModal').style.display = 'none'; }

    