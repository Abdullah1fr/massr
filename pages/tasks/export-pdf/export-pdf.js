/* pages/tasks/export-pdf/export-pdf.js — 4️⃣ تصدير قائمة المهام (PDF) — بنفس منطق تصدير تقرير الإنتاجية بالظبط، لكن مطبّق على المهام */
// =============================
    // 4️⃣ تصدير قائمة المهام (PDF) — بنفس منطق تصدير تقرير الإنتاجية بالظبط، لكن مطبّق على المهام
    // =============================
    function exportTasksToPDF(scope) {
        if (typeof html2canvas === 'undefined' || typeof window.jspdf === 'undefined') {
            showToast('تعذر تحميل أدوات التصدير، تحقق من الاتصال بالإنترنت');
            return;
        }

        const priorityIcon = { 'pri-highest': '🔴 مهم جدًا', 'pri-high': '🟠 مهم', 'pri-medium': '🟡 متوسط الأهمية', 'pri-low': '🔵 منخفض الأهمية' };
        const cardBg = getComputedStyle(document.body).getPropertyValue('--card-bg') || '#ffffff';
        const textColor = getComputedStyle(document.body).getPropertyValue('--text-primary') || '#0f172a';
        const subColor = getComputedStyle(document.body).getPropertyValue('--text-secondary') || '#64748b';
        const accent = getComputedStyle(document.body).getPropertyValue('--accent') || '#c9873f';
        const border = getComputedStyle(document.body).getPropertyValue('--card-border') || 'rgba(0,0,0,0.1)';

        // مهام اليوم الحالي: كل المهام الموجودة دلوقتي في القائمة (القائمة أصلاً بتتصفّر كل يوم جديد)
        const currentRows = tasks.map(t => ({
            title: t.title,
            category: t.category || 'بدون تصنيف',
            priority: priorityIcon[t.priority] || '🟡 متوسط الأهمية',
            status: t.completed ? '✅ مكتملة' : '⏳ لسه هتتعمل'
        }));

        let periodLabel = 'اليوم';
        let rangeLabel = getDateKey();
        let weeklyDoneRows = [];

        if (scope === 'week') {
            const dateKeys = buildReportDateKeys(7);
            const keySet = new Set(dateKeys);
            weeklyDoneRows = completedHistory
                .filter(e => keySet.has(getDateKey(new Date(e.date))))
                .sort((a, b) => new Date(b.date) - new Date(a.date))
                .map(e => ({ title: e.title, category: e.category || 'بدون تصنيف', date: getDateKey(new Date(e.date)) }));
            periodLabel = 'الأسبوع الحالي';
            rangeLabel = `من ${dateKeys[0]} إلى ${dateKeys[dateKeys.length - 1]}`;
        }

        const html = `
            <div style="font-family: 'Segoe UI', Tahoma, Arial, sans-serif; direction:rtl; background:${cardBg}; color:${textColor}; padding:22px; width:100%; box-sizing:border-box;">
                <div style="font-size:20px; font-weight:800; color:${accent}; margin-bottom:2px;">📝 قائمة المهام — ${periodLabel}</div>
                <div style="font-size:12px; color:${subColor}; margin-bottom:16px;">${rangeLabel}</div>

                <div style="font-size:14px; font-weight:800; margin-bottom:8px;">📋 المهام الحالية</div>
                <table style="width:100%; border-collapse:collapse; margin-bottom:18px; font-size:11px;">
                    <tr style="background:${border};">
                        <th style="padding:6px; text-align:right;">المهمة</th>
                        <th style="padding:6px; text-align:right;">التصنيف</th>
                        <th style="padding:6px; text-align:right;">الأولوية</th>
                        <th style="padding:6px; text-align:right;">الحالة</th>
                    </tr>
                    ${currentRows.length ? currentRows.map(r => `
                        <tr style="border-bottom:1px solid ${border};">
                            <td style="padding:6px;">${escapeHtml(r.title)}</td>
                            <td style="padding:6px;">${escapeHtml(r.category)}</td>
                            <td style="padding:6px;">${r.priority}</td>
                            <td style="padding:6px;">${r.status}</td>
                        </tr>
                    `).join('') : `<tr><td colspan="4" style="padding:8px; text-align:center; color:${subColor};">لا يوجد مهام حاليًا</td></tr>`}
                </table>

                ${scope === 'week' ? `
                <div style="font-size:14px; font-weight:800; margin-bottom:8px;">✅ المهام المُنجزة هذا الأسبوع</div>
                <table style="width:100%; border-collapse:collapse; font-size:11px;">
                    <tr style="background:${border};">
                        <th style="padding:6px; text-align:right;">المهمة</th>
                        <th style="padding:6px; text-align:right;">التصنيف</th>
                        <th style="padding:6px; text-align:right;">التاريخ</th>
                    </tr>
                    ${weeklyDoneRows.length ? weeklyDoneRows.map(r => `
                        <tr style="border-bottom:1px solid ${border};">
                            <td style="padding:6px;">${escapeHtml(r.title)}</td>
                            <td style="padding:6px;">${escapeHtml(r.category)}</td>
                            <td style="padding:6px;">${r.date}</td>
                        </tr>
                    `).join('') : `<tr><td colspan="3" style="padding:8px; text-align:center; color:${subColor};">لا يوجد مهام مكتملة هذا الأسبوع</td></tr>`}
                </table>
                ` : ''}
            </div>
        `;

        const buildArea = document.getElementById('reportBuildArea');
        if (!buildArea) return;
        buildArea.innerHTML = html;

        openPdfProgressModal();

        html2canvas(buildArea, { backgroundColor: cardBg, scale: 2, useCORS: true, ignoreElements: isHtml2CanvasIgnoredElement }).then(canvas => {
            const { jsPDF } = window.jspdf;
            const imgData = canvas.toDataURL('image/png');
            const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });

            const pageWidth = pdf.internal.pageSize.getWidth();
            const pageHeight = pdf.internal.pageSize.getHeight();
            const margin = 24;
            const usableWidth = pageWidth - margin * 2;
            const imgWidth = usableWidth;
            const imgHeight = (canvas.height * imgWidth) / canvas.width;
            const pageUsableHeight = pageHeight - margin * 2;

            if (imgHeight <= pageUsableHeight) {
                pdf.addImage(imgData, 'PNG', margin, margin, imgWidth, imgHeight);
            } else {
                const pxPerPt = canvas.width / imgWidth;
                let renderedHeightPt = 0;
                let pageIndex = 0;
                while (renderedHeightPt < imgHeight) {
                    const remainingPt = imgHeight - renderedHeightPt;
                    const currentSliceHeightPt = Math.min(pageUsableHeight, remainingPt);

                    const sliceCanvas = document.createElement('canvas');
                    sliceCanvas.width = canvas.width;
                    sliceCanvas.height = currentSliceHeightPt * pxPerPt;
                    const ctx = sliceCanvas.getContext('2d');
                    ctx.drawImage(
                        canvas,
                        0, renderedHeightPt * pxPerPt, canvas.width, currentSliceHeightPt * pxPerPt,
                        0, 0, canvas.width, currentSliceHeightPt * pxPerPt
                    );

                    const sliceData = sliceCanvas.toDataURL('image/png');
                    if (pageIndex > 0) pdf.addPage();
                    pdf.addImage(sliceData, 'PNG', margin, margin, imgWidth, currentSliceHeightPt);

                    renderedHeightPt += currentSliceHeightPt;
                    pageIndex++;
                }
            }

            const safeName = `مهام-${scope === 'week' ? 'الاسبوع-الحالي' : 'اليوم'}-${getDateKey()}`;
            pendingPdfExport = { pdf, safeName };
            buildArea.innerHTML = '';
            finishPdfProgress();
        }).catch(() => {
            buildArea.innerHTML = '';
            closePdfExportModal();
            showToast('حدث خطأ أثناء تصدير المهام');
        });
    }

    function formatDueDateForDisplay(dueDateStr) {
        const d = new Date(dueDateStr);
        if (isNaN(d.getTime())) return '';
        return d.toLocaleString('ar-EG', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
    }

    // لو المستخدم فعّل تنبيه لمهمة ومفيش إذن إشعارات ممنوح بعد، بنطلب الإذن كمكسب إضافي
    // (مش شرط للتنبيه إنه يشتغل، لأن فيه تنبيه داخل التطبيق شغال في كل الأحوال)
    function ensureReminderPermissionIfNeeded(reminderOffset) {
        if (!reminderOffset || reminderOffset <= 0) return;
        if (!('Notification' in window)) return;
        if (Notification.permission === 'default') {
            Notification.requestPermission().then(permission => {
                if (permission === 'granted') { scheduleAllReminders(); }
            });
        }
    }

    // =============================
    // ⏰ التنبيهات (منبّهات بوقت محدد بالساعة/الدقيقة/الثانية، ممكن تتكرر يوميًا، وممكن تتربط
    // بمهمة فتتحدد "منجزة" تلقائيًا لما توقف رنينه). شغالة بالكامل جوه التطبيق نفسه (زي أي صفحة
    // تانية هنا) — يعني لازم التطبيق يكون فاتح (قدامك أو في الخلفية والتاب لسه شغال) عشان يرن،
    // مش بديل عن منبه نظام أندرويد الحقيقي اللي بيرن حتى لو التطبيق مقفول تمامًا.
    // =============================
    const ALARM_SOUNDS = [
        { id: 'classic', label: '🔔 كلاسيكي' },
        { id: 'soft', label: '🎐 هادئ' },
        { id: 'urgent', label: '⚡ حاد' },
        { id: 'chime', label: '🎶 جرس' }
    ];

    let currentAlarmSoundChoice = 'classic';
    let ringingAlarm = null;
    let alarmRingCtx = null;
    let alarmRingLoopId = null;

    