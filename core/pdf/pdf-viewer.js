/* core/pdf/pdf-viewer.js — عارض PDF عام: أي جزء في التطبيق يقدر يفتح أي ملف PDF بيه */
// -------- عارض PDF عام: أي جزء في التطبيق يقدر يفتح أي ملف PDF بيه --------
    let pdfViewerCurrentBase64 = null;
    let pdfViewerCurrentBlobUrl = null;
    let pdfViewerCurrentFileName = 'ملف.pdf';

    function base64ToBlob(base64, mimeType) {
        const byteChars = atob(base64);
        const byteNumbers = new Array(byteChars.length);
        for (let i = 0; i < byteChars.length; i++) byteNumbers[i] = byteChars.charCodeAt(i);
        return new Blob([new Uint8Array(byteNumbers)], { type: mimeType });
    }

    // pdfSource: يقبل data URL كامل (data:application/pdf;base64,...) أو base64 مجرد بدون البادئة
    function openPdfViewer(pdfSource, fileName) {
        if (!pdfSource) { showToast('تعذر فتح ملف الـ PDF'); return; }
        const base64 = pdfSource.startsWith('data:') ? (pdfSource.split(',')[1] || '') : pdfSource;
        if (!base64) { showToast('تعذر فتح ملف الـ PDF'); return; }

        if (pdfViewerCurrentBlobUrl) { URL.revokeObjectURL(pdfViewerCurrentBlobUrl); pdfViewerCurrentBlobUrl = null; }
        let blobUrl;
        try {
            blobUrl = URL.createObjectURL(base64ToBlob(base64, 'application/pdf'));
        } catch (e) {
            showToast('تعذر تجهيز الملف للعرض');
            return;
        }
        pdfViewerCurrentBase64 = base64;
        pdfViewerCurrentBlobUrl = blobUrl;
        pdfViewerCurrentFileName = fileName || 'ملف.pdf';

        const modal = document.getElementById('pdfViewerModal');
        const frame = document.getElementById('pdfViewerFrame');
        const nameEl = document.getElementById('pdfViewerFileName');
        if (frame) frame.src = blobUrl;
        if (nameEl) nameEl.textContent = pdfViewerCurrentFileName;
        if (modal) { modal.style.display = 'flex'; modal.style.alignItems = 'stretch'; modal.style.justifyContent = 'stretch'; }
    }

    function closePdfViewer() {
        const modal = document.getElementById('pdfViewerModal');
        if (modal) modal.style.display = 'none';
        const frame = document.getElementById('pdfViewerFrame');
        if (frame) frame.src = 'about:blank';
        if (pdfViewerCurrentBlobUrl) { URL.revokeObjectURL(pdfViewerCurrentBlobUrl); pdfViewerCurrentBlobUrl = null; }
    }

    // بيحفظ ملف الـ PDF المفتوح حاليًا في العارض على الجهاز (نفس منطق حفظ ملفات الـ PDF التصديرية بالظبط)
    async function savePdfViewerFile() {
        if (!pdfViewerCurrentBase64) return;
        let fileName = pdfViewerCurrentFileName || 'ملف.pdf';
        if (!fileName.toLowerCase().endsWith('.pdf')) fileName += '.pdf';

        if (window.AndroidNative && typeof AndroidNative.saveFileBase64 === 'function') {
            let ok = false;
            try { ok = AndroidNative.saveFileBase64(pdfViewerCurrentBase64, fileName, 'application/pdf'); } catch (e) { ok = false; }
            showToast(ok ? 'تم حفظ الملف في مجلد التنزيلات ✅' : 'تعذر حفظ الملف على الجهاز ⚠️');
            return;
        }
        try {
            const blob = base64ToBlob(pdfViewerCurrentBase64, 'application/pdf');
            if (typeof window.showSaveFilePicker === 'function') {
                try {
                    const handle = await window.showSaveFilePicker({ suggestedName: fileName, types: [{ description: 'PDF File', accept: { 'application/pdf': ['.pdf'] } }] });
                    const writable = await handle.createWritable();
                    await writable.write(blob);
                    await writable.close();
                    showToast('تم حفظ الملف ✅');
                    return;
                } catch (pickerErr) { /* المستخدم قفل النافذة أو مش مدعومة فعليًا: كمّل على التحميل العادي تحت */ }
            }
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url; a.download = fileName;
            document.body.appendChild(a); a.click(); document.body.removeChild(a);
            setTimeout(() => URL.revokeObjectURL(url), 4000);
            showToast('جاري تحميل الملف...');
        } catch (e) {
            showToast('تعذر حفظ الملف');
        }
    }

    // -------- فتح ملف PDF موجود على الجهاز --------
    function triggerDevicePdfPick() {
        closePdfFeatureModal();
        const input = document.getElementById('devicePdfPickInput');
        if (input) input.click();
    }
    function handleDevicePdfSelected(event) {
        const file = event.target.files && event.target.files[0];
        event.target.value = '';
        if (!file) return;
        const looksLikePdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
        if (!looksLikePdf) { showToast('من فضلك اختر ملف PDF صالح'); return; }
        if (file.size > 30 * 1024 * 1024) { showToast('حجم الملف كبير جدًا (الحد الأقصى 30MB)'); return; }
        const reader = new FileReader();
        reader.onload = (e) => openPdfViewer(String(e.target.result), file.name || 'ملف.pdf');
        reader.onerror = () => showToast('تعذر فتح الملف');
        reader.readAsDataURL(file);
    }

    // -------- تحويل صورة أو أكتر لملف PDF واحد --------
    function triggerImagesToPdfPick() {
        closePdfFeatureModal();
        const input = document.getElementById('imagesToPdfPickInput');
        if (input) input.click();
    }
    function readFileAsDataUrlPromise(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = e => resolve(String(e.target.result));
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }
    function getImageDimensionsPromise(dataUrl) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
            img.onerror = reject;
            img.src = dataUrl;
        });
    }
    async function handleImagesToPdfSelected(event) {
        const files = Array.from(event.target.files || []).filter(f => f.type.startsWith('image/'));
        event.target.value = '';
        if (!files.length) { showToast('من فضلك اختر صورة واحدة على الأقل'); return; }
        if (files.length > 30) { showToast('الحد الأقصى 30 صورة في المرة الواحدة'); return; }
        if (typeof html2canvas === 'undefined' && false) {} // (لا حاجة لـ html2canvas هنا، بنستخدم jsPDF مباشرة)
        if (typeof window.jspdf === 'undefined') { showToast('تعذر تجهيز أداة الـ PDF'); return; }

        showToast('⏳ جاري تحويل الصور لملف PDF...');
        try {
            const { jsPDF } = window.jspdf;
            const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
            const pageWidth = pdf.internal.pageSize.getWidth();
            const pageHeight = pdf.internal.pageSize.getHeight();
            const margin = 20;

            for (let i = 0; i < files.length; i++) {
                const dataUrl = await readFileAsDataUrlPromise(files[i]);
                const dims = await getImageDimensionsPromise(dataUrl);
                const maxW = pageWidth - margin * 2;
                const maxH = pageHeight - margin * 2;
                let drawW = maxW, drawH = (dims.height / dims.width) * drawW;
                if (drawH > maxH) { drawH = maxH; drawW = (dims.width / dims.height) * drawH; }
                const x = (pageWidth - drawW) / 2;
                const y = (pageHeight - drawH) / 2;
                if (i > 0) pdf.addPage();
                const fmt = dataUrl.indexOf('image/png') !== -1 ? 'PNG' : 'JPEG';
                pdf.addImage(dataUrl, fmt, x, y, drawW, drawH);
            }

            const base64 = pdf.output('datauristring').split(',')[1];
            const fileName = `صور_الى_PDF_${Date.now()}.pdf`;
            openPdfViewer(base64, fileName);
        } catch (e) {
            showToast('حصل خطأ أثناء تحويل الصور لـ PDF');
        }
    }

    