/* core/navigation/navigation.js — 3. التنقل وتغيير الواجهة الأقسام دي بتتفتح من شبكة "المزيد" كصفحة فرعية، فمفيش داعي يفضل الهيدر وشريط البحث ظا */
// =============================
    // 3. التنقل وتغيير الواجهة
    // =============================
    // الأقسام دي بتتفتح من شبكة "المزيد" كصفحة فرعية، فمفيش داعي يفضل الهيدر وشريط البحث ظاهرين فوقها
    const SUBPAGE_TAB_IDS = ['weekgrid', 'exports', 'alarms', 'matrix', 'ai-assistant', 'quran', 'taskTable'];

    // بتظبط ارتفاع قسم "مدرب الذكاء الاصطناعي" على مقاس الشاشة المتاحة دايمًا (سواء المحادثة فاضية أو فيها رسائل)
    // عشان كارت الكتابة يفضل ثابت تحت الشاشة وميتحركش مع السكرول، والمحتوى اللي فوقه (الترحيب أو الرسائل) ياخد المساحة المتبقية ويسكرول جواه لو زاد
    // الثلاث نقط: على الكمبيوتر بتتنقل جوه كارت الشات نفسه، وعلى الموبايل بتفضل في شريط الرجوع
    function placeAIMenuWrap() {
        const wrap = document.getElementById('subpageMenuWrap');
        const sec = document.getElementById('section-ai-assistant');
        const bar = document.getElementById('subpageBackBar');
        if (!wrap || !sec || !bar) return;
        const inChat = sec.classList.contains('active') && window.__isDesk();
        if (inChat) { if (wrap.parentElement !== sec) sec.insertBefore(wrap, sec.firstChild); wrap.classList.add('in-chat'); }
        else { if (wrap.parentElement !== bar) bar.appendChild(wrap); wrap.classList.remove('in-chat'); }
    }
    window.addEventListener('resize', () => placeAIMenuWrap());

    function fitAIAssistantHeight() {
        const section = document.getElementById('section-ai-assistant');
        if (!section || !section.classList.contains('active')) return;
        // بنستخدم ارتفاع الـ visualViewport مش window.innerHeight، عشان لما الكيبورد يفتح يتقاس صح والكارت يطلع ملزوق فوق الكيبورد على طول من غير فراغ
        const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
        const top = section.getBoundingClientRect().top;
        const navEl = document.querySelector('.bottom-nav');
        const navVisible = navEl && navEl.offsetParent !== null && !window.__isDesk(); // على الشاشات الكبيرة الشريط جانبي مش سفلي
        const navReserved = navVisible ? (window.innerHeight - navEl.getBoundingClientRect().top) + 14 : 14;
        // لازم نطرح ارتفاع الشريط السفلي الثابت (كارت الكتابة) عشان الترحيب يتمركز صح في المساحة المتبقية فوقه، مش يتحسب على طول الشاشة كلها
        const bottomBarEl = document.getElementById('aiChatBottomBar');
        const bottomBarReserved = (bottomBarEl && bottomBarEl.offsetParent !== null && !window.__isDesk()) ? bottomBarEl.getBoundingClientRect().height + 8 : 0;
        const available = vh - top - navReserved - bottomBarReserved;
        section.style.height = Math.max(320, available) + 'px';
    }
    window.addEventListener('resize', () => fitAIAssistantHeight());
    if (window.visualViewport) window.visualViewport.addEventListener('resize', () => fitAIAssistantHeight());

    // منيو الثلاث نقط جنب عنوان "مدرب الذكاء الاصطناعي" في شريط الرجوع: بيفتح فيها "محادثة جديدة" و"السابقة"
    function toggleSubpageBackMenu() {
        if (!window.__isDesk() && window.aiMob) { closeSubpageBackMenu(); window.aiMob.drawer(); return; }
        const menu = document.getElementById('subpageBackBarMenu');
        if (!menu) return;
        menu.style.display = menu.style.display === 'flex' ? 'none' : 'flex';
    }
    function closeSubpageBackMenu() {
        const menu = document.getElementById('subpageBackBarMenu');
        if (menu) menu.style.display = 'none';
    }
    // حماية إضافية لزر «محادثة جديدة»: حتى لو حصلت إعادة رسم للواجهة،
    // يظل الضغط عليه يستدعي نفس المسار مباشرة من غير اعتماد على حالة الرسم الحالية.
    document.addEventListener('click', (e) => {
        const target = e.target && e.target.closest ? e.target.closest('#subpageBackBarMenu button') : null;
        if (!target || !target.textContent.includes('محادثة جديدة')) return;
        // الـ onclick الأصلي موجود بالفعل؛ لو اشتغل لا نكرر التنفيذ.
        // هذا المستمع لا يتدخل إلا إذا كان الزر بدون onclick لأي سبب.
        if (!target.getAttribute('onclick')) startFreshAIChat();
    });
    document.addEventListener('click', (e) => {
        const menu = document.getElementById('subpageBackBarMenu');
        const btn = document.getElementById('subpageBackBarMenuBtn');
        if (!menu || menu.style.display !== 'flex') return;
        if (menu.contains(e.target) || (btn && btn.contains(e.target))) return;
        menu.style.display = 'none';
    });

    function switchTab(tabId, el) {
        stopAllSoundPreviews(); // مايفضلش صوت معاينة شغال لو المستخدم غيّر تاب وهو لسه شغال
        // ملحوظة: صوت القرآن مبقاش بيتوقف تلقائيًا لما نسيب قسم القرآن — بيفضل شغال في الخلفية
        // (زي أي مشغّل صوت عادي)، وشريط التشغيل المصغّر بقى عنصر عام ظاهر فوق كل التابات.
        document.querySelectorAll('.view-section').forEach(sec => sec.classList.remove('active'));
        document.querySelectorAll('.nav-item').forEach(nav => nav.classList.remove('active'));
        
        const targetSection = document.getElementById(`section-${tabId}`);
        if (targetSection) targetSection.classList.add('active');

        // في الصفحات الفرعية: نخفي الهيدر وشريط البحث ونظهر زر الرجوع بدالهم
        const isSubpage = SUBPAGE_TAB_IDS.includes(tabId);
        const topHeaderBar = document.getElementById('topHeaderBar');
        const globalSearchWrap = document.getElementById('globalSearchWrap');
        const subpageBackBar = document.getElementById('subpageBackBar');
        if (topHeaderBar) topHeaderBar.style.display = isSubpage ? 'none' : '';
        if (globalSearchWrap) globalSearchWrap.style.display = isSubpage ? 'none' : '';
        if (subpageBackBar) subpageBackBar.classList.toggle('show', isSubpage);

        // في الصفحات الفرعية: مفيش داعي لشريط التنقل السفلي أصلاً، لأن زرار "رجوع" بيرجعنا لصفحة "المزيد" أصلاً
        const bottomNavEl = document.getElementById('bottomNav');
        if (bottomNavEl) bottomNavEl.style.display = isSubpage ? 'none' : '';
        document.body.classList.toggle('subpage-no-nav', isSubpage);

        // عنوان شريط الرجوع وزرار الثلاث نقط: العنوان بيتغيّر حسب الصفحة الفرعية المفتوحة (بدل ما يتكرر كعنوان كبير جوه المحتوى)،
        // وزرار الثلاث نقط (محادثة جديدة/السابقة) لسه خاص بمدرب الذكاء الاصطناعي بس
        const SUBPAGE_TITLES = {
            'ai-assistant': '<span class="ai-ico-ci ai-ico-title"></span>مدرب الإنتاجية',
            'exports':      '📤 التصديرات',
            'weekgrid':     '🗓️ خطط أسبوعك على مدار السنة',
            'quran':        'القرآن الكريم',
            'alarms':       '⏰ التنبيهات',
            'matrix':       '🧠 البوصلة الذكية',
            'taskTable':    '📊 جدول المهام'
        };
        const subpageBackBarTitle = document.getElementById('subpageBackBarTitle');
        const subpageBackBarMenuBtn = document.getElementById('subpageBackBarMenuBtn');
        if (subpageBackBarTitle) {
            const _title = SUBPAGE_TITLES[tabId] || '';
            subpageBackBarTitle.innerHTML = tabId === 'quran'
                ? `<img class="quran-icon-img" style="margin-inline-end:6px;" src="data:image/png;base64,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" alt="">${_title}`
                : _title;
        }
        if (subpageBackBarMenuBtn) subpageBackBarMenuBtn.style.display = tabId === 'ai-assistant' ? '' : 'none';
        placeAIMenuWrap();
        closeSubpageBackMenu();

        // صفحة مدرب الذكاء الاصطناعي بس: نمنع سكرول الصفحة كلها عشان الكارت والترحيب يفضلوا ثابتين، والسكرول يبقى بس جوه الرسائل نفسها
        document.body.classList.toggle('ai-chat-page-lock', tabId === 'ai-assistant');

        if (tabId === 'ai-assistant') { renderAIAssistantView(); setTimeout(fitAIAssistantHeight, 30); }
        if (tabId === 'quran') initQuranSection();
        if (tabId === 'weekgrid') renderWeeklyCalendar();
        if (tabId === 'alarms') { renderAlarmsList(); renderSelfNotesList(); renderTaskReminderSection(); renderTimerAlarmSoundChips(); refreshBgReliabilityInlineButton(); }
        if (tabId === 'taskTable') { currentTaskTableId = null; document.getElementById('taskTableEditorView').style.display = 'none'; document.getElementById('taskTableListView').style.display = 'block'; renderTaskTableList(); }

        if (el) {
            el.classList.add('active');
        } else {
            const btns = document.querySelectorAll('.nav-item');
            if(tabId === 'tasks') btns[0].classList.add('active');
            if(tabId === 'timer') btns[1].classList.add('active');
            if(tabId === 'more') btns[2].classList.add('active');
            if(tabId === 'notes') btns[3].classList.add('active');
            if(tabId === 'analytics') btns[4].classList.add('active');
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // =============================
    // تنقل ذكي من شبكة "المزيد" لمكان الميزة الفعلي (مش بس فتح التاب)
    // =============================
    function flashHighlight(el) {
        if (!el) return;
        el.classList.remove('nav-highlight-flash');
        void el.offsetWidth; // إعادة تشغيل الأنيميشن لو كانت شغالة قبل كده
        el.classList.add('nav-highlight-flash');
        setTimeout(() => el.classList.remove('nav-highlight-flash'), 1800);
    }

    function goToRepeatSetting() {
        switchTab('tasks');
        setTimeout(() => {
            const row = document.getElementById('taskRepeat')?.closest('.task-options-row');
            if (row) {
                row.scrollIntoView({ behavior: 'smooth', block: 'center' });
                flashHighlight(row);
            }
            document.getElementById('taskRepeat')?.focus();
        }, 120);
    }

    function goToSubtaskExample() {
        switchTab('tasks');
        setTimeout(() => {
            // ندوّر على أول مهمة عندها مهام فرعية بالفعل، ولو مفيش نفتح أول مهمة موجودة كمثال
            const withSubtasks = tasks.find(t => !t.completed && !t.postponed && (t.subtasks || []).length > 0);
            const target = withSubtasks || tasks.find(t => !t.completed && !t.postponed);
            if (!target) {
                showToast('ضيف مهمة الأول عشان تقدر تجرب المهام الفرعية 🧩');
                return;
            }
            openSubtaskIds.add(target.id);
            renderTasks();
            setTimeout(() => {
                const li = document.querySelector(`[data-task-id="${target.id}"]`);
                if (li) {
                    li.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    flashHighlight(li);
                }
            }, 80);
        }, 120);
    }

    function goToWeeklyStats() {
        switchTab('analytics');
        setTimeout(() => {
            const box = document.getElementById('weeklyStatsBox');
            if (box) {
                box.scrollIntoView({ behavior: 'smooth', block: 'center' });
                flashHighlight(box);
            }
        }, 120);
    }

    