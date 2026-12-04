/* pages/alarms/self-notes/self-notes.js — 🗒️ ذكّرني بحاجة — ملاحظة لنفسك بيوم ووقت محددين (مرة واحدة، مش متكررة) بتوصل كإشعار حتى لو التطبيق مقفول عن ط */
// =============================
    // 🗒️ ذكّرني بحاجة — ملاحظة لنفسك بيوم ووقت محددين (مرة واحدة، مش متكررة)
    // بتوصل كإشعار حتى لو التطبيق مقفول عن طريق AndroidNative.scheduleSelfNote/cancelSelfNote
    // (نفس فكرة منبهات "التنبيهات" بالظبط لكن بمساحة أسماء منفصلة، وبدون تكرار)
    // =============================
    function saveSelfNotes() {
        try {
            localStorage.setItem('app_self_notes', JSON.stringify(selfNotes));
        } catch (e) {
            showToast('⚠️ فشل حفظ الملاحظات — المساحة المتاحة في الجهاز خلصت.');
        }
    }

    // بتزامن ملاحظة معينة مع الجدولة الأصلية — نفس فكرة syncAlarmToNative لكن أبسط
    // (مفيش تكرار، فالميعاد إما لسه جاي أو خلاص فات/اتلغى)
    function syncSelfNoteToNative(n) {
        if (!(window.AndroidNative && typeof AndroidNative.scheduleSelfNote === 'function')) return;
        try {
            if (!n.enabled || n.firedAt) {
                if (typeof AndroidNative.cancelSelfNote === 'function') AndroidNative.cancelSelfNote(n.id);
                return;
            }
            const trigger = new Date(n.dateKey + 'T00:00:00');
            trigger.setHours(n.hour, n.minute, 0, 0);
            if (trigger.getTime() > Date.now()) {
                AndroidNative.scheduleSelfNote(n.id, n.text || '', trigger.getTime());
            } else if (typeof AndroidNative.cancelSelfNote === 'function') {
                AndroidNative.cancelSelfNote(n.id);
            }
        } catch (e) {}
    }

    function formatSelfNoteDateTime(n) {
        return `${n.dateKey} — ${pad2(n.hour)}:${pad2(n.minute)}`;
    }

    function renderSelfNotesList() {
        const box = document.getElementById('selfNotesListContainer');
        if (!box) return;
        if (selfNotes.length === 0) {
            box.innerHTML = '<div class="alarm-empty-state">مفيش ملاحظات لسه — دوس "ملاحظة جديدة" عشان تضيف أول واحدة 🗒️</div>';
            return;
        }
        const sorted = [...selfNotes].sort((a, b) => (a.dateKey + pad2(a.hour) + pad2(a.minute)).localeCompare(b.dateKey + pad2(b.hour) + pad2(b.minute)));
        box.innerHTML = sorted.map(n => `
                <div class="alarm-card ${n.enabled ? '' : 'alarm-disabled'}">
                    <div class="alarm-card-time">${pad2(n.hour)}:${pad2(n.minute)}</div>
                    <div class="alarm-card-info">
                        <div class="alarm-card-label">${escapeHtml(n.text || 'ملاحظة بدون نص')}</div>
                        <div class="alarm-card-meta">
                            <span class="alarm-card-badge">📅 ${n.dateKey}</span>
                            ${n.firedAt ? '<span class="alarm-card-badge">✅ اتبعتت</span>' : ''}
                        </div>
                    </div>
                    <div class="alarm-card-actions">
                        <label class="switch">
                            <input type="checkbox" ${n.enabled ? 'checked' : ''} onchange="toggleSelfNoteEnabled(${n.id}, this.checked)">
                            <span class="switch-slider"></span>
                        </label>
                        <div class="alarm-card-icon-btn" onclick="openAddSelfNoteModal(${n.id})">✏️</div>
                        <div class="alarm-card-icon-btn" onclick="deleteSelfNote(${n.id})">🗑️</div>
                    </div>
                </div>
            `).join('');
    }

    function openAddSelfNoteModal(id) {
        const editing = id ? selfNotes.find(n => n.id === id) : null;
        document.getElementById('selfNoteEditIdInput').value = editing ? editing.id : '';
        document.getElementById('selfNoteEditModalTitle').textContent = editing ? '✏️ تعديل الملاحظة' : '🗒️ ملاحظة جديدة';
        document.getElementById('selfNoteTextInput').value = editing ? (editing.text || '') : '';
        const now = new Date();
        const refDate = editing ? new Date(editing.dateKey + 'T00:00:00') : new Date(now.getTime() + 3600000);
        document.getElementById('selfNoteDayInput').value = String(refDate.getDate());
        document.getElementById('selfNoteMonthInput').value = String(refDate.getMonth() + 1);
        document.getElementById('selfNoteYearInput').value = String(refDate.getFullYear());
        document.getElementById('selfNoteHourInput').value = String(editing ? editing.hour : refDate.getHours());
        document.getElementById('selfNoteMinuteInput').value = String(editing ? editing.minute : refDate.getMinutes());
        document.getElementById('selfNoteEditModal').style.display = 'flex';
    }

    function closeSelfNoteEditModal() {
        document.getElementById('selfNoteEditModal').style.display = 'none';
    }

    function saveSelfNoteFromModal() {
        const idVal = document.getElementById('selfNoteEditIdInput').value;
        const text = document.getElementById('selfNoteTextInput').value.trim();
        if (!text) { showToast('اكتب نص الملاحظة الأول 🗒️'); return; }
        const day = parseInt(document.getElementById('selfNoteDayInput').value);
        const month = parseInt(document.getElementById('selfNoteMonthInput').value);
        const year = parseInt(document.getElementById('selfNoteYearInput').value);
        const hh = parseInt(document.getElementById('selfNoteHourInput').value) || 0;
        const mm = parseInt(document.getElementById('selfNoteMinuteInput').value) || 0;
        if (!day || !month || !year || day < 1 || day > 31 || month < 1 || month > 12 || year < 2024) {
            showToast('حدد يوم وشهر وسنة صح 📅');
            return;
        }
        const dateKey = `${year}-${pad2(month)}-${pad2(day)}`;
        const triggerCheck = new Date(dateKey + 'T00:00:00');
        triggerCheck.setHours(hh, mm, 0, 0);
        if (triggerCheck.getTime() <= Date.now()) {
            showToast('المعاد ده فات بالفعل — اختار معاد جاي ⏳');
            return;
        }

        let saved;
        if (idVal) {
            const n = selfNotes.find(x => x.id === parseInt(idVal));
            if (n) {
                n.text = text; n.dateKey = dateKey; n.hour = hh; n.minute = mm;
                n.enabled = true; n.firedAt = null;
                saved = n;
            }
        } else {
            saved = { id: Date.now(), text, dateKey, hour: hh, minute: mm, enabled: true, firedAt: null };
            selfNotes.push(saved);
        }
        saveSelfNotes();
        renderSelfNotesList();
        closeSelfNoteEditModal();
        showToast('✅ اتحفظت الملاحظة');
        ensureExactAlarmPermission('ذكّرني بحاجة');
        if (saved) syncSelfNoteToNative(saved);
    }

    function toggleSelfNoteEnabled(id, enabled) {
        const n = selfNotes.find(x => x.id === id);
        if (!n) return;
        n.enabled = enabled;
        if (enabled) n.firedAt = null;
        saveSelfNotes();
        renderSelfNotesList();
        if (enabled) ensureExactAlarmPermission('ذكّرني بحاجة');
        syncSelfNoteToNative(n);
    }

    function deleteSelfNote(id) {
        const n = selfNotes.find(x => x.id === id);
        if (!n) return;
        if (!confirm('تحذف الملاحظة دي؟')) return;
        selfNotes = selfNotes.filter(x => x.id !== id);
        saveSelfNotes();
        renderSelfNotesList();
        showToast('تم حذف الملاحظة 🗑️');
        if (window.AndroidNative && typeof AndroidNative.cancelSelfNote === 'function') {
            try { AndroidNative.cancelSelfNote(id); } catch (e) {}
        }
    }

    // بتفحص كل ثانية (من نفس الـ tick الرئيسي بتاع المنبهات) لو في ملاحظة وصل معادها أو فاته،
    // ومتفعّلة ولسه ما اتبعتتش — بتاخد شكل إشعار + توست بسيط (مش نافذة رنين كاملة زي المنبه،
    // لأنها تذكير خفيف مش منبه لازم توقفه بإيد)
    function checkAndFireSelfNotes() {
        const now = Date.now();
        let changed = false;
        selfNotes.forEach(n => {
            if (!n.enabled || n.firedAt) return;
            const trigger = new Date(n.dateKey + 'T00:00:00');
            trigger.setHours(n.hour, n.minute, 0, 0);
            if (now >= trigger.getTime()) {
                n.firedAt = now;
                n.enabled = false;
                changed = true;
                fireSelfNote(n);
                // نفس فكرة المنبهات: نلغي أي نسخة مجدولة أصليًا لنفس الملاحظة عشان ميوصلش
                // إشعار مكرر من الخلفية كمان بعد ما اتبعتت جوه التطبيق
                syncSelfNoteToNative(n);
            }
        });
        if (changed) saveSelfNotes();
    }

    function fireSelfNote(n) {
        try {
            if ('Notification' in window && Notification.permission === 'granted') {
                new Notification('🗒️ ذكّرني بـ', { body: n.text || '', icon: 'icon-192.png' });
            }
        } catch (e) {}
        try { if (navigator.vibrate) navigator.vibrate([300, 150, 300]); } catch (e) {}
        showToast('🗒️ ' + (n.text || 'ذكّرني بحاجة'));
        if (document.getElementById('section-alarms')?.classList.contains('active')) renderSelfNotesList();
    }

    // المستخدم بيوقف رنين المنبه — ولو كان مربوط بمهمة وهي لسه مش منجزة، بتتحدد منجزة تلقائيًا
    // (بنفس دالة toggleTask العادية عشان ياخد كل تأثيراتها: صوت الإنجاز، الشارات، السجل...)
    function stopRingingAlarm() {
        stopAlarmSoundLoop();
        try { if (navigator.vibrate) navigator.vibrate(0); } catch (e) {}
        document.getElementById('alarmRingingModal').style.display = 'none';
        const alarm = ringingAlarm;
        ringingAlarm = null;
        if (alarm && alarm.linkedTaskId && alarm.autoCompleteLinkedTask !== false) {
            const task = tasks.find(t => t.id === alarm.linkedTaskId);
            if (task && !task.completed) toggleTask(task.id);
        }
        renderAlarmsList();
    }

    // -------- توليد صوت المنبه بالكامل جوه المتصفح (بدون ملفات صوتية خارجية) وتكراره لغاية ما يوقفه المستخدم --------
    function playAlarmToneOnce(soundId, ctx) {
        const patterns = {
            classic: [{ f: 880, d: 0.18 }, { f: 880, d: 0.18 }],
            soft: [{ f: 523, d: 0.3 }],
            urgent: [{ f: 1046, d: 0.09 }, { f: 1046, d: 0.09 }, { f: 1046, d: 0.09 }, { f: 1046, d: 0.09 }],
            chime: [{ f: 659, d: 0.16 }, { f: 784, d: 0.16 }, { f: 988, d: 0.24 }]
        };
        const seq = patterns[soundId] || patterns.classic;
        let t = 0;
        seq.forEach(note => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.frequency.value = note.f;
            osc.type = soundId === 'soft' ? 'sine' : 'square';
            gain.gain.setValueAtTime(0.0001, ctx.currentTime + t);
            gain.gain.exponentialRampToValueAtTime(0.22, ctx.currentTime + t + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + note.d);
            osc.connect(gain).connect(ctx.destination);
            osc.start(ctx.currentTime + t);
            osc.stop(ctx.currentTime + t + note.d + 0.02);
            t += note.d + 0.06;
        });
        return t * 1000;
    }

    let alarmRingCustomAudio = null;

    