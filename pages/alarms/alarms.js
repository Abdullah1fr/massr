/* pages/alarms/alarms.js — ربط منبهات "التنبيهات" بالمنبه الأصلي (AndroidNative.scheduleAlarm/cancelAlarm) بيحسب "الميعاد الجاي" (كـ time */
// -------- ربط منبهات "التنبيهات" بالمنبه الأصلي (AndroidNative.scheduleAlarm/cancelAlarm) --------
    // بيحسب "الميعاد الجاي" (كـ timestamp بالميلي ثانية) لمنبه معين بعد لحظة معينة، حسب نوع
    // تكراره — بيدور للقدام يوم بيوم (لغاية سنة قدام كحد أقصى أمان) بدل ما يفحص يوم واحد بس،
    // عشان AlarmManager الحقيقي محتاج ميعاد محدد بالظبط (مش وصف تكرار). المنبه المتكرر بيتجدد
    // كل مرة يرن فيها (من fireAlarm) أو لما نظام أندرويد يفتح الصفحة بعد الرنين في الخلفية
    // (nativeAction=rescheduleAlarm) عشان يجدول الميعاد الجاي.
    function computeNextAlarmTriggerMillis(a, afterDate) {
        if (!a.enabled) return null;
        for (let i = 0; i <= 366; i++) {
            const d = new Date(afterDate);
            d.setDate(d.getDate() + i);
            d.setHours(a.hour, a.minute, a.second || 0, 0);
            if (d <= afterDate) continue;
            const dKey = getDateKey(d);
            if (!isAlarmDueToday(a, d, dKey)) continue;
            return d.getTime();
        }
        return null;
    }

    // بترجع soundKey (Uri حقيقي دائم) عشان يتبعت لـ AndroidNative.scheduleAlarm. لو صوت
    // المنبه مخصص ولسه ما اتحفظش كملف حقيقي (customSoundUri)، بتحفظه دلوقتي أول مرة عن
    // طريق AndroidNative.saveAlarmSoundBase64 (مرة واحدة بس)، وتخزن الـ Uri الراجع جوه
    // بيانات المنبه نفسه في localStorage عشان ماتحتاجش تتحفظ تاني كل مرة. لو الحفظ فشل أو
    // AndroidNative مش متاح، بترجع '' والمنبه الأصلي هيرن بالنغمة الافتراضية بدل المخصصة.
    function getAlarmSoundKeyForNative(a) {
        if (a.sound !== 'custom') return '';
        if (a.customSoundUri) return a.customSoundUri;
        if (!a.customSoundDataUrl) return '';
        if (!(window.AndroidNative && typeof AndroidNative.saveAlarmSoundBase64 === 'function')) return '';
        try {
            const mimeMatch = /^data:([^;,]+)/.exec(a.customSoundDataUrl);
            const mimeType = mimeMatch ? mimeMatch[1] : 'audio/mpeg';
            const ext = (mimeType.split('/')[1] || 'mp3').replace(/[^a-zA-Z0-9]/g, '') || 'mp3';
            const uri = AndroidNative.saveAlarmSoundBase64(a.customSoundDataUrl, `alarm_${a.id}.${ext}`, mimeType);
            if (uri) {
                a.customSoundUri = uri;
                saveAlarms();
            }
            return uri || '';
        } catch (e) {
            return '';
        }
    }

    // بتزامن حالة منبه معين مع الجدولة الأصلية (AlarmManager) — بتتنادى بعد أي حفظ/تفعيل/تعطيل.
    // لو معندناش AndroidNative (مثلاً بيتفتح في متصفح عادي مش جوه تطبيق أندرويد)، بترجع من غير أي حاجة.
    function syncAlarmToNative(a) {
        if (!(window.AndroidNative && typeof AndroidNative.scheduleAlarm === 'function')) return;
        try {
            if (!a.enabled) {
                if (typeof AndroidNative.cancelAlarm === 'function') AndroidNative.cancelAlarm(a.id);
                return;
            }
            const next = computeNextAlarmTriggerMillis(a, new Date());
            if (next) {
                AndroidNative.scheduleAlarm(a.id, a.label || 'منبه', next, getAlarmSoundKeyForNative(a));
            } else if (typeof AndroidNative.cancelAlarm === 'function') {
                AndroidNative.cancelAlarm(a.id);
            }
        } catch (e) {}
    }
    function pad2(n) { return String(n).padStart(2, '0'); }

    // بتتأكد إن القيمة المكتوبة في صندوق الساعة/الدقيقة/الثانية جوه المدى الصح (0-23 أو 0-59)
    // وبتحذف أي رقم زيادة عن رقمين وهو بيكتب، عشان الصندوق يفضل قابل للكتابة المباشرة
    function clampAlarmTimeField(el, min, max) {
        let v = el.value.replace(/[^0-9]/g, '').slice(0, 2);
        el.value = v;
        if (v !== '' && parseInt(v) > max) el.value = String(max);
    }

    // بتمسح حقول التاريخ المحدد التلاتة (يوم/شهر/سنة) عشان يرجع المنبه يرن حسب التكرار العادي بس
    function clearAlarmDateFields() {
        document.getElementById('alarmDayInput').value = '';
        document.getElementById('alarmMonthInput').value = '';
        document.getElementById('alarmYearInput').value = '';
    }

    // بتحول قيم صناديق يوم/شهر/سنة لصيغة YYYY-MM-DD (dateKey) المستخدمة في باقي الكود —
    // لو أي صندوق منهم فاضي أو الرقم مش منطقي (شهر أكبر من 12 مثلاً) بترجع null، يعني
    // المستخدم سايب حقل التاريخ فاضي عن قصد أو عن غلط، وفي الحالتين الأنسب نتجاهله
    function readAlarmDateFieldsAsKey() {
        const dayVal = document.getElementById('alarmDayInput').value.trim();
        const monthVal = document.getElementById('alarmMonthInput').value.trim();
        const yearVal = document.getElementById('alarmYearInput').value.trim();
        if (!dayVal && !monthVal && !yearVal) return null;
        const day = parseInt(dayVal), month = parseInt(monthVal), year = parseInt(yearVal);
        if (!day || !month || !year || day < 1 || day > 31 || month < 1 || month > 12 || year < 2024) {
            showToast('التاريخ المحدد ناقص أو غلط — اكتب يوم وشهر وسنة صح، أو امسحهم كلهم 📅');
            return 'invalid';
        }
        return `${year}-${pad2(month)}-${pad2(day)}`;
    }

    // بتعبي صناديق يوم/شهر/سنة من dateKey (YYYY-MM-DD) وقت فتح منبه محفوظ فيه تاريخ محدد
    function writeAlarmDateKeyToFields(dateKey) {
        if (!dateKey) { clearAlarmDateFields(); return; }
        const [y, m, d] = dateKey.split('-');
        document.getElementById('alarmYearInput').value = y || '';
        document.getElementById('alarmMonthInput').value = m ? String(parseInt(m)) : '';
        document.getElementById('alarmDayInput').value = d ? String(parseInt(d)) : '';
    }

    function formatAlarmTime(a) { return `${pad2(a.hour)}:${pad2(a.minute)}:${pad2(a.second || 0)}`; }

    // بيرجع نص وصفي مختصر لنوع تكرار المنبه (يستخدم في الكارت وفي رد شات الذكاء الاصطناعي)
    function formatAlarmRepeatLabel(a) {
        switch (a.repeatMode) {
            case 'daily': return '🔁 يومي';
            case 'interval': return `📆 كل ${a.repeatIntervalDays || 1} يوم`;
            case 'weekdays':
                if (!a.repeatWeekdays || a.repeatWeekdays.length === 0) return '🗓️ أيام محددة';
                return '🗓️ ' + a.repeatWeekdays.slice().sort().map(d => ALARM_WEEKDAY_LABELS[d]).join('، ');
            default: return '1️⃣ مرة واحدة';
        }
    }

    function renderAlarmsList() {
        const box = document.getElementById('alarmsListContainer');
        if (!box) return;
        if (alarms.length === 0) {
            box.innerHTML = '<div class="alarm-empty-state">مفيش منبّهات لسه — دوس "منبه جديد" عشان تضيف أول واحد ⏰</div>';
            return;
        }
        const sorted = [...alarms].sort((a, b) => (a.hour * 3600 + a.minute * 60 + (a.second || 0)) - (b.hour * 3600 + b.minute * 60 + (b.second || 0)));
        box.innerHTML = sorted.map(a => {
            const linkedTask = a.linkedTaskId ? tasks.find(t => t.id === a.linkedTaskId) : null;
            const soundLabel = a.sound === 'custom' ? '📁 ملف مخصص' : (ALARM_SOUNDS.find(s => s.id === a.sound) || ALARM_SOUNDS[0]).label;
            return `
                <div class="alarm-card ${a.enabled ? '' : 'alarm-disabled'}">
                    <div class="alarm-card-time">${formatAlarmTime(a)}</div>
                    <div class="alarm-card-info">
                        <div class="alarm-card-label">${escapeHtml(a.label || 'منبه بدون اسم')}</div>
                        <div class="alarm-card-meta">
                            ${a.dateKey ? `<span class="alarm-card-badge">📅 ${a.dateKey}</span>` : ''}
                            <span class="alarm-card-badge">${formatAlarmRepeatLabel(a)}</span>
                            <span class="alarm-card-badge">${soundLabel}</span>
                            ${linkedTask ? `<span class="alarm-card-badge">🔗 ${escapeHtml(linkedTask.title)}</span>` : ''}
                        </div>
                    </div>
                    <div class="alarm-card-actions">
                        <label class="switch">
                            <input type="checkbox" ${a.enabled ? 'checked' : ''} onchange="toggleAlarmEnabled(${a.id}, this.checked)">
                            <span class="switch-slider"></span>
                        </label>
                        <div class="alarm-card-icon-btn" onclick="openAddAlarmModal(${a.id})">✏️</div>
                        <div class="alarm-card-icon-btn" onclick="deleteAlarm(${a.id})">🗑️</div>
                    </div>
                </div>
            `;
        }).join('');
    }

    // حالة مؤقتة لمودال إضافة/تعديل المنبه (تتصفر في كل فتحة)
    let currentAlarmRepeatMode = 'daily';
    let currentAlarmRepeatSubMode = 'interval';
    let currentAlarmRepeatWeekdays = [];
    let currentAlarmCustomSoundDataUrl = null;

    function openAddAlarmModal(id) {
        stopAllSoundPreviews();
        const editing = id ? alarms.find(a => a.id === id) : null;
        document.getElementById('alarmEditIdInput').value = editing ? editing.id : '';
        document.getElementById('alarmEditModalTitle').textContent = editing ? '✏️ تعديل المنبه' : '⏰ منبه جديد';
        document.getElementById('alarmLabelInput').value = editing ? (editing.label || '') : '';
        const now = new Date();
        const h = editing ? editing.hour : now.getHours();
        const m = editing ? editing.minute : now.getMinutes();
        const s = editing ? (editing.second || 0) : 0;
        document.getElementById('alarmHourInput').value = String(h);
        document.getElementById('alarmMinuteInput').value = String(m);
        document.getElementById('alarmSecondInput').value = String(s);
        writeAlarmDateKeyToFields(editing ? (editing.dateKey || null) : null);

        currentAlarmRepeatMode = editing ? (editing.repeatMode || 'once') : 'daily';
        currentAlarmRepeatSubMode = editing && editing.repeatMode === 'weekdays' ? 'weekdays' : 'interval';
        currentAlarmRepeatWeekdays = editing && editing.repeatWeekdays ? [...editing.repeatWeekdays] : [];
        document.getElementById('alarmRepeatIntervalInput').value = editing ? (editing.repeatIntervalDays || 2) : 2;
        renderAlarmRepeatModeUI();

        clearAlarmLinkedTask(editing ? editing.linkedTaskId : null);
        document.getElementById('alarmAutoCompleteTaskInput').checked = editing ? (editing.autoCompleteLinkedTask !== false) : true;
        currentAlarmSoundChoice = editing ? (editing.sound || 'classic') : 'classic';
        currentAlarmCustomSoundDataUrl = editing ? (editing.customSoundDataUrl || null) : null;
        renderAlarmSoundChips();
        document.getElementById('alarmEditModal').style.display = 'flex';
    }

    function closeAlarmEditModal() {
        stopAllSoundPreviews();
        document.getElementById('alarmEditModal').style.display = 'none';
    }

    // -------- تكرار المنبه (بند 1): يومي / مرة واحدة / مخصص (كل X يوم أو أيام أسبوع محددة) --------
    function chooseAlarmRepeatMode(mode) {
        currentAlarmRepeatMode = mode;
        renderAlarmRepeatModeUI();
    }

    function chooseAlarmRepeatSubMode(sub) {
        currentAlarmRepeatSubMode = sub;
        renderAlarmRepeatModeUI();
    }

    function toggleAlarmRepeatWeekday(dayIdx) {
        const i = currentAlarmRepeatWeekdays.indexOf(dayIdx);
        if (i >= 0) currentAlarmRepeatWeekdays.splice(i, 1);
        else currentAlarmRepeatWeekdays.push(dayIdx);
        renderAlarmRepeatModeUI();
    }

    function renderAlarmRepeatModeUI() {
        document.querySelectorAll('#alarmRepeatModeRow .alarm-sound-chip').forEach(el => {
            el.classList.toggle('active', el.dataset.mode === currentAlarmRepeatMode);
        });
        const customBox = document.getElementById('alarmRepeatCustomBox');
        customBox.style.display = currentAlarmRepeatMode === 'custom' ? 'block' : 'none';

        document.querySelectorAll('#alarmRepeatSubModeRow .alarm-sound-chip').forEach(el => {
            el.classList.toggle('active', el.dataset.submode === currentAlarmRepeatSubMode);
        });
        document.getElementById('alarmRepeatIntervalBox').style.display = currentAlarmRepeatSubMode === 'interval' ? 'block' : 'none';
        document.getElementById('alarmRepeatWeekdaysBox').style.display = currentAlarmRepeatSubMode === 'weekdays' ? 'block' : 'none';

        const chipsBox = document.getElementById('alarmRepeatWeekdaysChips');
        if (chipsBox) {
            chipsBox.innerHTML = ALARM_WEEKDAY_LABELS.map((label, idx) => `
                <div class="alarm-sound-chip ${currentAlarmRepeatWeekdays.includes(idx) ? 'active' : ''}" onclick="toggleAlarmRepeatWeekday(${idx})">${label}</div>
            `).join('');
        }
    }

    // -------- ربط بمهمة عن طريق بحث/autocomplete (بند 3) بدل قائمة select ثابتة --------
    function onAlarmTaskSearchInput() {
        const box = document.getElementById('alarmTaskSearchResults');
        const query = document.getElementById('alarmTaskSearchInput').value.trim().toLowerCase();
        const pending = tasks.filter(t => !t.completed);
        const matches = (query ? pending.filter(t => t.title.toLowerCase().includes(query)) : pending).slice(0, 8);
        if (matches.length === 0) { box.style.display = 'none'; box.innerHTML = ''; return; }
        box.innerHTML = matches.map(t => `
            <div class="alarm-task-search-result-item" onclick="selectAlarmLinkedTask(${t.id})">${escapeHtml(t.title)}</div>
        `).join('');
        box.style.display = 'block';
    }

    function selectAlarmLinkedTask(taskId) {
        const task = tasks.find(t => t.id === taskId);
        document.getElementById('alarmLinkedTaskId').value = task ? task.id : '';
        document.getElementById('alarmTaskSearchInput').value = task ? task.title : '';
        document.getElementById('alarmTaskSearchResults').style.display = 'none';
    }

    // بتتنادى برضه من openAddAlarmModal (بباراميتر selectedId) عشان تظبط الحقل الأول ما المودال يفتح
    function clearAlarmLinkedTask(selectedId) {
        if (selectedId) {
            const task = tasks.find(t => t.id === selectedId);
            document.getElementById('alarmLinkedTaskId').value = task ? task.id : '';
            document.getElementById('alarmTaskSearchInput').value = task ? task.title : '';
        } else {
            document.getElementById('alarmLinkedTaskId').value = '';
            document.getElementById('alarmTaskSearchInput').value = '';
        }
        document.getElementById('alarmTaskSearchResults').style.display = 'none';
    }

    // -------- النغمات: 4 نغمات مولّدة بالكود + نغمة خامسة من ملف صوت على الجهاز (بند 5) --------
    function renderAlarmSoundChips() {
        const box = document.getElementById('alarmSoundChipsRow');
        if (!box) return;
        const builtIn = ALARM_SOUNDS.map(s => `
            <div class="alarm-sound-chip ${s.id === currentAlarmSoundChoice ? 'active' : ''}" onclick="chooseAlarmSound('${s.id}')">${s.label}</div>
        `).join('');
        const customLabel = currentAlarmCustomSoundDataUrl ? '📁 من الجهاز ✓' : '📁 من الجهاز';
        const customChip = `<div class="alarm-sound-chip ${currentAlarmSoundChoice === 'custom' ? 'active' : ''}" onclick="chooseCustomAlarmSoundChip()">${customLabel}</div>`;
        box.innerHTML = builtIn + customChip;
    }

    function chooseAlarmSound(soundId) {
        currentAlarmSoundChoice = soundId;
        renderAlarmSoundChips();
        previewAlarmSound(soundId);
    }

    // لو الملف المخزّن ده مش مختار حاليًا، دوسة تختاره كنغمة وتسمعه؛ لو هو أصلاً المختار، دوسة
    // تانية عليه معناها "عايز أغيّره" فبتفتح منتقي الملفات مباشرة لاختيار ملف بديل؛ ولو مفيش
    // ملف متخزن أصلاً، بتفتح منتقي الملفات على طول
    function chooseCustomAlarmSoundChip() {
        if (currentAlarmSoundChoice === 'custom' && currentAlarmCustomSoundDataUrl) {
            document.getElementById('alarmCustomSoundFileInput').click();
            return;
        }
        if (currentAlarmCustomSoundDataUrl) {
            currentAlarmSoundChoice = 'custom';
            renderAlarmSoundChips();
            previewCustomAlarmSound();
        } else {
            document.getElementById('alarmCustomSoundFileInput').click();
        }
    }

    function handleAlarmCustomSoundFile(event) {
        const file = event.target.files && event.target.files[0];
        if (!file) return;
        const MAX_BYTES = 1.5 * 1024 * 1024; // ~1.5MB — عشان نفضل جوه حد localStorage الإجمالي (~5-10MB)
        if (file.size > MAX_BYTES) {
            showToast('الملف كبير أوي (الحد الأقصى 1.5MB) — اختار ملف أصغر 🔊');
            event.target.value = '';
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            currentAlarmCustomSoundDataUrl = reader.result;
            currentAlarmSoundChoice = 'custom';
            renderAlarmSoundChips();
            previewCustomAlarmSound();
            showToast('✅ اتحفظ الملف الصوتي');
        };
        reader.onerror = () => showToast('حصلت مشكلة في قراءة الملف 😕');
        reader.readAsDataURL(file);
        event.target.value = '';
    }

    function previewCustomAlarmSound() {
        if (!currentAlarmCustomSoundDataUrl) return;
        playPreviewCustomAudio(currentAlarmCustomSoundDataUrl);
    }

    function saveAlarmFromModal() {
        const idVal = document.getElementById('alarmEditIdInput').value;
        const hh = parseInt(document.getElementById('alarmHourInput').value) || 0;
        const mm = parseInt(document.getElementById('alarmMinuteInput').value) || 0;
        const ss = parseInt(document.getElementById('alarmSecondInput').value) || 0;
        const label = document.getElementById('alarmLabelInput').value.trim() || 'منبه';
        const dateKeyResult = readAlarmDateFieldsAsKey();
        if (dateKeyResult === 'invalid') return; // فيه رسالة اتعرضت للمستخدم بالفعل جوه الدالة
        const dateKey = dateKeyResult;
        const linkedTaskRaw = document.getElementById('alarmLinkedTaskId').value;
        const linkedTaskId = linkedTaskRaw ? parseInt(linkedTaskRaw) : null;
        const autoCompleteLinkedTask = document.getElementById('alarmAutoCompleteTaskInput').checked;

        if (currentAlarmSoundChoice === 'custom' && !currentAlarmCustomSoundDataUrl) {
            showToast('اختار ملف صوت أول (📁 من الجهاز) أو غيّر النغمة 🔊');
            return;
        }

        const repeatMode = currentAlarmRepeatMode === 'custom' ? currentAlarmRepeatSubMode : currentAlarmRepeatMode; // 'daily' | 'once' | 'interval' | 'weekdays'
        if (repeatMode === 'weekdays' && currentAlarmRepeatWeekdays.length === 0) {
            showToast('اختار يوم واحد على الأقل 🗓️');
            return;
        }
        const repeatIntervalDays = Math.max(1, parseInt(document.getElementById('alarmRepeatIntervalInput').value) || 2);
        const repeatWeekdays = [...currentAlarmRepeatWeekdays];

        if (idVal) {
            const a = alarms.find(x => x.id === parseInt(idVal));
            if (a) {
                a.label = label; a.hour = hh; a.minute = mm; a.second = ss; a.dateKey = dateKey;
                a.repeatMode = repeatMode; a.repeatIntervalDays = repeatIntervalDays; a.repeatWeekdays = repeatWeekdays;
                if (!a.repeatAnchorDateKey) a.repeatAnchorDateKey = getDateKey(new Date());
                a.repeatDaily = repeatMode === 'daily'; // توافق خلفي
                a.linkedTaskId = linkedTaskId; a.autoCompleteLinkedTask = autoCompleteLinkedTask; a.sound = currentAlarmSoundChoice;
                // لو المستخدم اختار ملف صوت جديد مختلف عن اللي كان محفوظ قبل كده، لازم نلغي
                // customSoundUri القديم عشان getAlarmSoundKeyForNative يحفظ الملف الجديد فعليًا
                // بدل ما يفضل يبعت Uri الصوت القديم للمنبه الأصلي
                if (currentAlarmSoundChoice === 'custom' && currentAlarmCustomSoundDataUrl !== a.customSoundDataUrl) {
                    a.customSoundUri = null;
                }
                a.customSoundDataUrl = currentAlarmSoundChoice === 'custom' ? currentAlarmCustomSoundDataUrl : (a.customSoundDataUrl || null);
                a.enabled = true; a.lastFiredKey = null;
            }
        } else {
            alarms.push({
                id: Date.now(),
                label, hour: hh, minute: mm, second: ss, dateKey,
                repeatMode, repeatIntervalDays, repeatWeekdays,
                repeatAnchorDateKey: getDateKey(new Date()),
                repeatDaily: repeatMode === 'daily', // توافق خلفي
                linkedTaskId, autoCompleteLinkedTask, sound: currentAlarmSoundChoice,
                customSoundDataUrl: currentAlarmSoundChoice === 'custom' ? currentAlarmCustomSoundDataUrl : null,
                enabled: true, lastFiredKey: null
            });
        }
        saveAlarms();
        renderAlarmsList();
        closeAlarmEditModal();
        showToast('✅ اتحفظ المنبه');
        ensureExactAlarmPermission('المنبه');
        const savedAlarm = alarms.find(x => x.id === (idVal ? parseInt(idVal) : alarms[alarms.length - 1].id));
        if (savedAlarm) syncAlarmToNative(savedAlarm);
    }

    function toggleAlarmEnabled(id, enabled) {
        const a = alarms.find(x => x.id === id);
        if (!a) return;
        a.enabled = enabled;
        if (enabled) a.lastFiredKey = null;
        saveAlarms();
        renderAlarmsList();
        if (enabled) ensureExactAlarmPermission('المنبه');
        syncAlarmToNative(a);
    }

    function deleteAlarm(id) {
        const a = alarms.find(x => x.id === id);
        if (!a) return;
        if (!confirm(`تحذف منبه "${a.label}"؟`)) return;
        alarms = alarms.filter(x => x.id !== id);
        saveAlarms();
        renderAlarmsList();
        showToast('تم حذف المنبه 🗑️');
        if (window.AndroidNative && typeof AndroidNative.cancelAlarm === 'function') {
            try { AndroidNative.cancelAlarm(id); } catch (e) {}
        }
    }

    // بيتفحص هل المنبه المفروض يرن النهارده حسب نوع تكراره (بند 1) + شرط التاريخ المحدد لو موجود (بند 2)
    function isAlarmDueToday(a, now, nowKey) {
        if (a.dateKey && a.dateKey !== nowKey) return false; // منبه بتاريخ محدد ومش النهارده
        switch (a.repeatMode) {
            case 'daily': return true;
            case 'weekdays': return Array.isArray(a.repeatWeekdays) && a.repeatWeekdays.includes(now.getDay());
            case 'interval': {
                const anchor = a.repeatAnchorDateKey ? new Date(a.repeatAnchorDateKey + 'T00:00:00') : now;
                const today = new Date(nowKey + 'T00:00:00');
                const diffDays = Math.round((today - anchor) / 86400000);
                const n = Math.max(1, a.repeatIntervalDays || 1);
                return diffDays >= 0 && diffDays % n === 0;
            }
            default: return true; // 'once' — الشرط الوحيد هو الوقت (وdateKey لو محدد)، بيتوقف بعدها في الأسفل
        }
    }

    // بتفحص كل ثانية (من نفس الـ tick الرئيسي) لو في منبه وصل معاده أو فاته (ساعة+دقيقة+ثانية)
    // ومتفعّل ولسه ما رنّش النهارده — كانت بتقارن بالتساوي بالظبط (===) وده كان معناه إن أي تأخيرة
    // ولو بسيطة (تاب في الخلفية شوية، أو الجهاز بطّأ لحظة) بتخلي المنبه يفوت الثانية المطلوبة
    // ومايرنش خالص طول اليوم ده. دلوقتي بنستخدم ">=" عشان أي منبه فاته وقته يرن أول ما نقدر نفحصه
    // (مثلاً أول ما ترجع للتطبيق بعد ما كانت الشاشة مقفولة)، وده اللي بيخلي منطق "اللحاق" في
    // visibilitychange/focus شغال فعليًا بدل ما يبقى بلا فايدة.
    function checkAndFireAlarms() {
        if (ringingAlarm) return; // منبه شغال بالفعل، ماتفتحش تاني فوقه
        const now = new Date();
        const nowKey = getDateKey(now);
        let changed = false;
        alarms.forEach(a => {
            if (!a.enabled) return;
            if (a.lastFiredKey === nowKey) return;
            const scheduledToday = new Date(now);
            scheduledToday.setHours(a.hour, a.minute, a.second || 0, 0);
            if (now >= scheduledToday && isAlarmDueToday(a, now, nowKey)) {
                a.lastFiredKey = nowKey;
                if (a.repeatMode === 'once' || !a.repeatMode) a.enabled = false;
                changed = true;
                fireAlarm(a);
                // المنبه رن جوه التطبيق (والتطبيق فاتح)، فلازم نعيد مزامنة الجدولة الأصلية —
                // نلغي أي نسخة كانت مجدولة في AlarmManager لنفس الوقت ده (عشان ميرنش تاني في
                // الخلفية بعد شوية بلا داعي)، ولو المنبه متكرر نجدول الميعاد الجاي بدالها
                syncAlarmToNative(a);
            }
        });
        if (changed) saveAlarms();
    }

    // بيطلق المنبه فعليًا: إشعار نظام لو متاح (اختياري) + صوت متكرر لغاية ما يوقفه المستخدم +
    // نافذة رنين تظهر فوق أي حاجة جوه التطبيق وفيها اسم المنبه
    function fireAlarm(alarm) {
        ringingAlarm = alarm;
        try {
            if ('Notification' in window && Notification.permission === 'granted') {
                new Notification('⏰ ' + (alarm.label || 'منبه'), { icon: 'icon-192.png' });
            }
        } catch (e) {}
        startAlarmSoundLoop(alarm.sound, alarm.customSoundDataUrl);
        try { if (navigator.vibrate) navigator.vibrate([500, 200, 500, 200, 500]); } catch (e) {}

        document.getElementById('alarmRingingLabel').textContent = alarm.label || 'منبه';
        document.getElementById('alarmRingingTime').textContent = formatAlarmTime(alarm);
        const linkedTask = alarm.linkedTaskId ? tasks.find(t => t.id === alarm.linkedTaskId) : null;
        document.getElementById('alarmRingingTaskLine').textContent = linkedTask ? (alarm.autoCompleteLinkedTask !== false ? `🔗 هتتحدد "${linkedTask.title}" منجزة لما توقف المنبه` : `🔗 مرتبط بمهمة "${linkedTask.title}" (مش هتتحدد منجزة تلقائيًا)`) : '';
        document.getElementById('alarmRingingModal').style.display = 'flex';
        if (document.getElementById('section-alarms')?.classList.contains('active')) renderAlarmsList();
    }

    