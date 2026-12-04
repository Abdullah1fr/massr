/* pages/more/backup/local-backup/local-backup.js — نسخة احتياطية لملفات المحادثات المحفوظة محليًا (ZIP: manifest.json + files/<id>) */
// ===== نسخة احتياطية لملفات المحادثات المحفوظة محليًا (ZIP: manifest.json + files/<id>) =====
    async function exportChatFilesZip() {
        try {
            if (!window.spLocalFiles) { showToast('ميزة المحادثات لسه ماتحمّلتش ⚠️'); return; }
            const list = await window.spLocalFiles.list();
            if (!list.length) { showToast('مفيش ملفات محادثات محفوظة على الجهاز'); return; }
            showToast('جاري تجهيز الملف... ⏳');
            const JSZ = await aiLib('JSZip'), z = new JSZ(), man = {};
            list.forEach(f => { man[f.id] = { name: f.name || 'file', size: f.size || 0, at: f.at || 0 }; z.file('files/' + f.id, f.blob, { binary: true }); });
            z.file('manifest.json', JSON.stringify({ app: 'sanjzha-chat-files', version: 1, files: man }));
            const blob = await z.generateAsync({ type: 'blob', compression: 'STORE' });
            const fileName = `ملفات-المحادثات-${getDateKey()}.zip`;
            if (window.AndroidNative && typeof AndroidNative.saveFileBase64 === 'function') {
                const b64 = await new Promise((ok, no) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result).split(',')[1] || ''); fr.onerror = no; fr.readAsDataURL(blob); });
                const ok = AndroidNative.saveFileBase64(b64, fileName, 'application/zip');
                showToast(ok ? 'تم حفظ ملفات المحادثات في مجلد التنزيلات 💾' : 'تعذر حفظ الملف على الجهاز ⚠️');
                return;
            }
            const url = URL.createObjectURL(blob), a = document.createElement('a');
            a.href = url; a.download = fileName; document.body.appendChild(a); a.click(); document.body.removeChild(a);
            setTimeout(() => URL.revokeObjectURL(url), 30000);
            showToast('تم تصدير ' + list.length + ' ملف 💾');
        } catch (e) { showToast('تعذر تصدير ملفات المحادثات ⚠️'); }
    }

    async function importChatFilesZip(event) {
        const file = event.target.files[0]; event.target.value = '';
        if (!file) return;
        try {
            if (!window.spLocalFiles) { showToast('ميزة المحادثات لسه ماتحمّلتش ⚠️'); return; }
            showToast('جاري استيراد الملفات... ⏳');
            const z = await (await aiLib('JSZip')).loadAsync(file), mf = z.file('manifest.json');
            if (!mf) throw new Error('bad');
            const man = (JSON.parse(await mf.async('string')) || {}).files || {};
            let n = 0;
            for (const id of Object.keys(man)) {
                if (!/^[A-Za-z0-9_-]{1,40}$/.test(id)) continue;
                const e = z.file('files/' + id); if (!e) continue;
                if (await window.spLocalFiles.put(id, await e.async('blob'), man[id].name)) n++;
            }
            showToast(n ? 'تم استيراد ' + n + ' ملف ✅' : 'مفيش ملفات صالحة في الأرشيف ⚠️');
        } catch (e) { showToast('ملف ZIP غير صالح ⚠️'); }
    }

    /* ============ حماية الاستبدال (38/39/40) ============
       أي مسار بيستبدل بيانات الجهاز (استيراد ملف، نقل QR، استرجاع درايف): نسخة احتياطية الأول + فحص الحساب.
       النسخة بتتحفظ في app_pre_replace_backup (خارج المزامنة والربط)، وبترجع من الإعدادات. */
    function backupBeforeReplace(why) {
        var K = 'app_pre_replace_backup', M = 'app_pre_replace_at', json;
        try { json = JSON.stringify({ at: Date.now(), why: why || '', data: buildDataBundle('file') }); } catch (e) { return false; }
        try { localStorage.setItem(K, json); localStorage.setItem(M, String(Date.now())); return true; } catch (e) { }
        try { localStorage.removeItem(K); localStorage.setItem(K, json); localStorage.setItem(M, String(Date.now())); return true; } catch (e) { }
        try { localStorage.removeItem(K); localStorage.removeItem(M); } catch (e) { }
        try { /* التخزين مليان: ننزّل النسخة كملف بدل ما نكمّل من غير حماية */
            var name = 'نسخة-قبل-الاستبدال-' + Date.now() + '.json';
            if (window.AndroidNative && typeof AndroidNative.saveFileBase64 === 'function') return !!AndroidNative.saveFileBase64(btoa(unescape(encodeURIComponent(json))), name, 'application/json');
            var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' })); a.download = name;
            document.body.appendChild(a); a.click(); setTimeout(function () { try { URL.revokeObjectURL(a.href); a.remove(); } catch (e) { } }, 2000);
            return true;
        } catch (e) { return false; }
    }
    /* لو النسخة الاحتياطية فشلت خالص: ما نكمّلش بالصمت */
    function replaceGuardOk(why) {
        if (backupBeforeReplace(why)) return true;
        try { return confirm('تعذّر حفظ نسخة احتياطية من بياناتك الحالية قبل الاستبدال. تكمّل من غير نسخة احتياطية؟'); } catch (e) { return false; }
    }
    /* بصمة الحساب (نفس خوارزمية الربط): أول 16 حرف من SHA-256 لـ dl-acct:uid. فاضية لو مفيش تسجيل دخول */
    async function acctFpGlobal() {
        var u = null; try { u = (typeof fbAuth !== 'undefined' && fbAuth) ? fbAuth.currentUser : null; } catch (e) { }
        if (!u || !u.uid) return '';
        try {
            var b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('dl-acct:' + u.uid));
            return Array.prototype.map.call(new Uint8Array(b), function (x) { return x.toString(16).padStart(2, '0'); }).join('').slice(0, 16);
        } catch (e) { return ''; }
    }
    /* هل الكائن ده شكله نسخة بيانات للتطبيق؟ (عشان ملف غلط أو JSON فاضي ما يستبدلش حاجة) */
    function looksLikeBundle(d) {
        if (!d || typeof d !== 'object' || Array.isArray(d)) return false;
        return ['app_tasks', 'app_categories', 'app_history_logs', 'app_daily_history', 'app_completed_history', 'app_note_pages', 'app_extra', 'app_streak', 'app_today_sessions']
            .some(function (k) { return d[k] !== undefined && d[k] !== null; });
    }
    function updatePreReplaceBtn() {
        var row = document.getElementById('preReplaceRow'); if (!row) return;
        var at = 0, has = false;
        try { at = parseInt(localStorage.getItem('app_pre_replace_at') || '0', 10) || 0; has = localStorage.getItem('app_pre_replace_backup') !== null; } catch (e) { }
        if (!has || !at) { row.style.display = 'none'; return; }
        var btn = row.querySelector('button');
        if (btn) { var when = ''; try { when = new Date(at).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' }); } catch (e) { when = new Date(at).toLocaleString(); } btn.textContent = '↩️ ارجع لبياناتك قبل آخر استبدال (' + when + ')'; }
        row.style.display = '';
    }
    function restorePreReplaceBackup() {
        var b = null; try { b = JSON.parse(localStorage.getItem('app_pre_replace_backup') || 'null'); } catch (e) { }
        if (!b || !looksLikeBundle(b.data)) { showToast('مفيش نسخة قبل الاستبدال محفوظة على الجهاز ده ⚠️'); updatePreReplaceBtn(); return; }
        var when = ''; try { when = new Date(b.at).toLocaleString('ar-EG'); } catch (e) { }
        if (!confirm('هترجّع بيانات الجهاز زي ما كانت وقت ' + when + ' (قبل آخر استبدال). بياناتك الحالية هتتحفظ كنسخة احتياطية بداله، فتقدر ترجع تاني. نكمّل؟')) return;
        var data = b.data;
        if (!replaceGuardOk('restore-pre-replace')) return;
        try { applyImportedDataBundle(data); closeSettingsModal(); showToast('رجّعنا بياناتك لحالتها قبل الاستبدال ✅'); }
        catch (e) { showToast('تعذّر الاسترجاع ⚠️'); }
        updatePreReplaceBtn();
    }

    function importBackupFile(event) {
        const file = event.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const parsed = JSON.parse(e.target.result);
                const data = parsed.data || parsed; // دعم استيراد ملف بالصيغة الجديدة أو أي JSON قديم مباشر
                if (!looksLikeBundle(data)) { showToast('الملف ده مش نسخة احتياطية من التطبيق ⚠️'); event.target.value = ''; return; }
                /* (40) الملف من حساب تاني؟ بنقارن إيميل الملف بإيميل الحساب الداخل دلوقتي */
                let warn = '';
                try {
                    const fileEm = String(data.app_account_email || '').trim().toLowerCase();
                    const curEm = String((typeof fbAuth !== 'undefined' && fbAuth && fbAuth.currentUser && fbAuth.currentUser.email) || '').trim().toLowerCase();
                    if (fileEm && curEm && fileEm !== curEm) warn = '\n\n⚠️ الملف ده من حساب (' + data.app_account_email + ') وإنت دلوقتي داخل بحساب (' + curEm + '). لو كمّلت، بيانات الحساب التاني هتتحط على الجهاز، وبعدها هتتزامن مع حسابك الحالي.';
                } catch (x) { }
                if (!confirm('سيتم استبدال كل بياناتك الحالية (المهام، الملاحظات، الإحصائيات) بالنسخة المستوردة. هنحفظ نسخة احتياطية من بياناتك الحالية الأول، وتقدر ترجعلها من الإعدادات.' + warn + '\n\nهل تريد المتابعة؟')) {
                    event.target.value = '';
                    return;
                }
                if (!replaceGuardOk('file-import')) { event.target.value = ''; return; }
                applyImportedDataBundle(data);
                closeSettingsModal();
                showToast('تم استيراد النسخة الاحتياطية بنجاح ✅');
            } catch (err) {
                showToast('ملف النسخة الاحتياطية غير صالح ⚠️');
            }
            event.target.value = '';
        };
        reader.readAsText(file);
    }

    // منطق تطبيق حزمة بيانات مستوردة (يُستخدم مع استيراد ملف JSON وكمان مع استقبال بيانات عبر مزامنة QR)
    function applyImportedDataBundle(data) {
        if (Array.isArray(data.app_tasks)) { tasks = data.app_tasks; localStorage.setItem('app_tasks', JSON.stringify(tasks)); }
        if (Array.isArray(data.app_categories)) { categories = data.app_categories; localStorage.setItem('app_categories', JSON.stringify(categories)); }
        if (Array.isArray(data.app_history_logs)) { historyLogs = data.app_history_logs; localStorage.setItem('app_history_logs', JSON.stringify(historyLogs)); }
        if (data.app_daily_history && typeof data.app_daily_history === 'object') { dailyFocusHistory = data.app_daily_history; localStorage.setItem('app_daily_history', JSON.stringify(dailyFocusHistory)); }
        if (Array.isArray(data.app_completed_history)) { completedHistory = data.app_completed_history; localStorage.setItem('app_completed_history', JSON.stringify(completedHistory)); }
        if (Array.isArray(data.app_note_pages)) { notePages = data.app_note_pages; localStorage.setItem('app_note_pages', JSON.stringify(notePages)); }
        if (data.app_today_sessions !== undefined) { sessionCount = parseInt(data.app_today_sessions) || 0; localStorage.setItem('app_today_sessions', sessionCount); }
        if (data.app_today_focus !== undefined) { todayFocusMinutes = parseInt(data.app_today_focus) || 0; localStorage.setItem('app_today_focus', todayFocusMinutes); }
        if (data.app_today_focus_seconds !== undefined) { todayFocusSeconds = parseInt(data.app_today_focus_seconds) || 0; localStorage.setItem('app_today_focus_seconds', todayFocusSeconds); }
        if (data.app_streak !== undefined) { currentStreak = parseInt(data.app_streak) || 0; localStorage.setItem('app_streak', currentStreak); }
        if (data.app_last_active_date) { localStorage.setItem('app_last_active_date', data.app_last_active_date); }
        if (data.app_daily_goal_minutes !== undefined) { dailyGoalMinutes = parseInt(data.app_daily_goal_minutes) || 60; localStorage.setItem('app_daily_goal_minutes', dailyGoalMinutes); }
        if (data.app_theme_color) { localStorage.setItem('app_theme_color', data.app_theme_color); }
        if (data.app_custom_theme) { localStorage.setItem('app_custom_theme', JSON.stringify(data.app_custom_theme)); }
        if (data.app_theme_custom_active !== undefined && data.app_theme_custom_active !== null) { localStorage.setItem('app_theme_custom_active', data.app_theme_custom_active); }
        if (Array.isArray(data.app_badges)) { localStorage.setItem('app_badges', JSON.stringify(data.app_badges)); }
        applySavedThemeColor();
        if (data.app_notif_enabled !== undefined) { localStorage.setItem('app_notif_enabled', data.app_notif_enabled); }
        if (data.app_notif_time) { localStorage.setItem('app_notif_time', data.app_notif_time); }
        initNotifSettings();
        renderBadges();

        openSubtaskIds = new Set();
        editingTaskId = null;
        renderCategoriesUI();
        renderTasks();
        updateStatsUI();
        scheduleAllReminders();
        if (typeof initNotes === 'function') initNotes();
        const goalInput = document.getElementById('dailyGoalInput');
        if (goalInput) goalInput.value = dailyGoalMinutes;
    }

    // بيبني نفس حزمة بيانات النسخة الاحتياطية، لاستخدامها في التصدير العادي وكمان في إرسالها عبر مزامنة QR
    function buildDataBundle() {
        return {
            app_tasks: tasks,
            app_categories: categories,
            app_history_logs: historyLogs,
            app_daily_history: dailyFocusHistory,
            app_completed_history: completedHistory,
            app_note_pages: notePages,
            app_today_sessions: sessionCount,
            app_today_focus: todayFocusMinutes,
            app_today_focus_seconds: todayFocusSeconds,
            app_streak: currentStreak,
            app_last_active_date: localStorage.getItem('app_last_active_date'),
            app_daily_goal_minutes: dailyGoalMinutes,
            app_theme_color: localStorage.getItem('app_theme_color'),
            app_custom_theme: JSON.parse(localStorage.getItem('app_custom_theme') || 'null'),
            app_theme_custom_active: localStorage.getItem('app_theme_custom_active'),
            app_notif_enabled: localStorage.getItem('app_notif_enabled'),
            app_notif_time: localStorage.getItem('app_notif_time'),
            app_badges: JSON.parse(localStorage.getItem('app_badges') || '[]')
        };
    }

    function openSettingsModal() {
        const goalInput = document.getElementById('dailyGoalInput');
        if (goalInput) goalInput.value = dailyGoalMinutes;
        initNotifSettings();
        renderColorSwatches();
        initAppLockSettingsUI();
        initBiometricLockSettingsUI();
        renderTemplatesList();
        renderAIKeySettingsUI();
        try { aiUkRefresh(); } catch (e) { }
        renderHomeShortcutsSettings();
        try { updatePreReplaceBtn(); } catch (e) { }
        document.getElementById('settingsModal').style.display = 'flex';
    }
    function closeSettingsModal() { document.getElementById('settingsModal').style.display = 'none'; }

    