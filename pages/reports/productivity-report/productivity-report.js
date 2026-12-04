/* pages/reports/productivity-report/productivity-report.js — 3️⃣ تقرير الإنتاجية (PDF أسبوعي/شهري) — يعتمد على dailyFocusHistory و completedHistory */
// =============================
    // 3️⃣ تقرير الإنتاجية (PDF أسبوعي/شهري) — يعتمد على dailyFocusHistory و completedHistory
    // =============================
    function buildReportDateKeys(days) {
        const keys = [];
        const d = new Date();
        d.setHours(0, 0, 0, 0);
        for (let i = days - 1; i >= 0; i--) {
            const day = new Date(d);
            day.setDate(day.getDate() - i);
            keys.push(getDateKey(day));
        }
        return keys;
    }

    function exportProductivityReport(days) {
        if (typeof html2canvas === 'undefined' || typeof window.jspdf === 'undefined') {
            showToast('تعذر تحميل أدوات التصدير، تحقق من الاتصال بالإنترنت');
            return;
        }

        const dateKeys = buildReportDateKeys(days);
        const keySet = new Set(dateKeys);

        // إجمالي وقت التركيز في المدة (بالثواني من dailyFocusHistory اللي بيتسجل يوم بيوم)
        let totalFocusSeconds = 0;
        dateKeys.forEach(k => { totalFocusSeconds += (dailyFocusHistory[k] || 0); });
        const totalFocusMinutes = Math.round(totalFocusSeconds / 60);
        const totalFocusHours = (totalFocusMinutes / 60).toFixed(1);

        // المهام المُنجزة في المدة (من السجل الداخلي completedHistory، يفضل دقيق حتى لو المهمة اتمسحت)
        const completedInRange = completedHistory.filter(e => keySet.has(getDateKey(new Date(e.date))));
        completedInRange.sort((a, b) => new Date(b.date) - new Date(a.date));

        // ملخص يومي: دقايق تركيز + عدد مهام منجزة لكل يوم
        const dailyRows = dateKeys.map(k => {
            const focusMin = Math.round((dailyFocusHistory[k] || 0) / 60);
            const doneCount = completedInRange.filter(e => getDateKey(new Date(e.date)) === k).length;
            return { key: k, focusMin, doneCount };
        }).reverse(); // الأحدث الأول في العرض

        // توزيع المهام المنجزة حسب التصنيف
        const categoryCounts = {};
        completedInRange.forEach(e => {
            const cat = e.category || 'بدون تصنيف';
            categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
        });
        const categoryRows = Object.entries(categoryCounts).sort((a, b) => b[1] - a[1]);

        const periodLabel = days === 7 ? 'آخر 7 أيام' : 'آخر 30 يوم';
        const rangeLabel = `من ${dateKeys[0]} إلى ${dateKeys[dateKeys.length - 1]}`;

        const cardBg = getComputedStyle(document.body).getPropertyValue('--card-bg') || '#ffffff';
        const textColor = getComputedStyle(document.body).getPropertyValue('--text-primary') || '#0f172a';
        const subColor = getComputedStyle(document.body).getPropertyValue('--text-secondary') || '#64748b';
        const accent = getComputedStyle(document.body).getPropertyValue('--accent') || '#c9873f';
        const border = getComputedStyle(document.body).getPropertyValue('--card-border') || 'rgba(0,0,0,0.1)';

        const html = `
            <div style="font-family: 'Segoe UI', Tahoma, Arial, sans-serif; direction:rtl; background:${cardBg}; color:${textColor}; padding:22px; width:100%; box-sizing:border-box;">
                <div style="font-size:20px; font-weight:800; color:${accent}; margin-bottom:2px;">📊 تقرير الإنتاجية — ${periodLabel}</div>
                <div style="font-size:12px; color:${subColor}; margin-bottom:16px;">${rangeLabel}</div>

                <div style="display:flex; gap:10px; margin-bottom:18px; flex-wrap:wrap;">
                    <div style="flex:1; min-width:110px; border:1px solid ${border}; border-radius:10px; padding:10px; text-align:center;">
                        <div style="font-size:18px; font-weight:800; color:${accent};">${totalFocusHours}</div>
                        <div style="font-size:10px; color:${subColor};">ساعة تركيز</div>
                    </div>
                    <div style="flex:1; min-width:110px; border:1px solid ${border}; border-radius:10px; padding:10px; text-align:center;">
                        <div style="font-size:18px; font-weight:800; color:${accent};">${completedInRange.length}</div>
                        <div style="font-size:10px; color:${subColor};">مهمة مكتملة</div>
                    </div>
                    <div style="flex:1; min-width:110px; border:1px solid ${border}; border-radius:10px; padding:10px; text-align:center;">
                        <div style="font-size:18px; font-weight:800; color:${accent};">${totalFocusMinutes}</div>
                        <div style="font-size:10px; color:${subColor};">دقيقة تركيز</div>
                    </div>
                </div>

                <div style="font-size:14px; font-weight:800; margin-bottom:8px;">🗓️ الملخص اليومي</div>
                <table style="width:100%; border-collapse:collapse; margin-bottom:18px; font-size:11px;">
                    <tr style="background:${border};">
                        <th style="padding:6px; text-align:right;">اليوم</th>
                        <th style="padding:6px; text-align:right;">دقايق التركيز</th>
                        <th style="padding:6px; text-align:right;">مهام مكتملة</th>
                    </tr>
                    ${dailyRows.map(r => `
                        <tr style="border-bottom:1px solid ${border};">
                            <td style="padding:6px;">${r.key}</td>
                            <td style="padding:6px;">${r.focusMin}</td>
                            <td style="padding:6px;">${r.doneCount}</td>
                        </tr>
                    `).join('')}
                </table>

                <div style="font-size:14px; font-weight:800; margin-bottom:8px;">📋 توزيع المهام حسب التصنيف</div>
                <table style="width:100%; border-collapse:collapse; margin-bottom:18px; font-size:11px;">
                    <tr style="background:${border};">
                        <th style="padding:6px; text-align:right;">التصنيف</th>
                        <th style="padding:6px; text-align:right;">عدد المهام المنجزة</th>
                    </tr>
                    ${categoryRows.length ? categoryRows.map(([cat, count]) => `
                        <tr style="border-bottom:1px solid ${border};">
                            <td style="padding:6px;">${escapeHtml(cat)}</td>
                            <td style="padding:6px;">${count}</td>
                        </tr>
                    `).join('') : `<tr><td colspan="2" style="padding:8px; text-align:center; color:${subColor};">لا يوجد مهام مكتملة في هذه المدة</td></tr>`}
                </table>

                <div style="font-size:14px; font-weight:800; margin-bottom:8px;">✅ المهام المُنجزة</div>
                <table style="width:100%; border-collapse:collapse; font-size:11px;">
                    <tr style="background:${border};">
                        <th style="padding:6px; text-align:right;">المهمة</th>
                        <th style="padding:6px; text-align:right;">التصنيف</th>
                        <th style="padding:6px; text-align:right;">التاريخ</th>
                    </tr>
                    ${completedInRange.length ? completedInRange.map(e => `
                        <tr style="border-bottom:1px solid ${border};">
                            <td style="padding:6px;">${escapeHtml(e.title)}</td>
                            <td style="padding:6px;">${escapeHtml(e.category || '')}</td>
                            <td style="padding:6px;">${getDateKey(new Date(e.date))}</td>
                        </tr>
                    `).join('') : `<tr><td colspan="3" style="padding:8px; text-align:center; color:${subColor};">لا يوجد مهام مكتملة في هذه المدة</td></tr>`}
                </table>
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

            const safeName = `تقرير-الإنتاجية-${periodLabel === 'آخر 7 أيام' ? '7ايام' : '30يوم'}-${getDateKey()}`;
            pendingPdfExport = { pdf, safeName };
            buildArea.innerHTML = '';
            finishPdfProgress();
        }).catch(() => {
            buildArea.innerHTML = '';
            closePdfExportModal();
            showToast('حدث خطأ أثناء تصدير التقرير');
        });
    }

    // =============================
    // 10. النسخ الاحتياطي (تصدير / استيراد)
    // =============================
    function exportBackup() {
        try {
            const backup = { app: 'منصة الإنتاجية المتقدمة', version: 2, exportDate: new Date().toISOString(), data: buildDataBundle('file') };
            try {
                /* إيميل الحساب بيتحط في الملف عشان الاستيراد يقارنه بالحساب الحالي (40). قفل التطبيق محلي لكل جهاز ومش بيتصدّر */
                if (typeof fbAuth !== 'undefined' && fbAuth && fbAuth.currentUser && fbAuth.currentUser.email) backup.data.app_account_email = fbAuth.currentUser.email;
            } catch (e) { }
            const jsonText = JSON.stringify(backup, null, 2);
            const fileName = `نسخة-احتياطية-${getDateKey()}.json`;

            if (window.AndroidNative && typeof AndroidNative.saveFileBase64 === 'function') {
                // ترميز base64 آمن للنص العربي (UTF-8) قبل ما نبعته للجسر الأصلي
                const base64 = btoa(unescape(encodeURIComponent(jsonText)));
                const ok = AndroidNative.saveFileBase64(base64, fileName, 'application/json');
                if (ok) localStorage.setItem('app_last_local_backup', new Date().toISOString());
                showToast(ok ? 'تم حفظ النسخة الاحتياطية في مجلد التنزيلات 💾' : 'تعذر حفظ النسخة الاحتياطية على الجهاز ⚠️');
                return;
            }

            const blob = new Blob([jsonText], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = fileName;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(() => URL.revokeObjectURL(url), 2000);
            localStorage.setItem('app_last_local_backup', new Date().toISOString());
            showToast('تم تصدير النسخة الاحتياطية 💾');
        } catch (e) {
            showToast('حدث خطأ أثناء التصدير ⚠️');
        }
    }

    