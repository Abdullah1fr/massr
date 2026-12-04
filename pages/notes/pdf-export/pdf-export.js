/* pages/notes/pdf-export/pdf-export.js — نافذة تجهيز/حفظ ملف PDF */
// ============ نافذة تجهيز/حفظ ملف PDF ============
    let pdfProgressInterval = null;
    let pendingPdfExport = null; // { pdf, safeName }

    function openPdfProgressModal() {
        const modal = document.getElementById('pdfExportModal');
        const progressView = document.getElementById('pdfExportProgressView');
        const confirmView = document.getElementById('pdfExportConfirmView');
        const bar = document.getElementById('pdfExportProgressBar');
        if (!modal || !progressView || !confirmView || !bar) return;

        progressView.style.display = 'block';
        confirmView.style.display = 'none';
        bar.style.width = '0%';
        modal.style.display = 'flex';

        let progress = 0;
        clearInterval(pdfProgressInterval);
        pdfProgressInterval = setInterval(() => {
            // بيتقدّم تلقائيًا لحد 90% وبيستنى التجهيز الفعلي يخلص قبل ما يوصل 100%
            progress = Math.min(progress + Math.random() * 12 + 3, 90);
            bar.style.width = progress + '%';
        }, 180);
    }

    function finishPdfProgress() {
        clearInterval(pdfProgressInterval);
        const bar = document.getElementById('pdfExportProgressBar');
        const progressView = document.getElementById('pdfExportProgressView');
        const confirmView = document.getElementById('pdfExportConfirmView');
        if (bar) bar.style.width = '100%';
        setTimeout(() => {
            if (progressView) progressView.style.display = 'none';
            if (confirmView) confirmView.style.display = 'block';
        }, 350);
    }

    function closePdfExportModal() {
        clearInterval(pdfProgressInterval);
        const modal = document.getElementById('pdfExportModal');
        if (modal) modal.style.display = 'none';
        pendingPdfExport = null;
    }

    // المستخدم دوس "حفظ الملف": نحاول نفتح نافذة اختيار مكان الحفظ (لو المتصفح بيدعمها)
    // ولو مش مدعومة، بيتم التحميل العادي اللي بيروح لمجلد التحميلات/مدير الملفات بالجهاز
    // المستخدم دوس "حفظ الملف": نحاول نفتح نافذة اختيار مكان الحفظ (لو المتصفح بيدعمها فعليًا)
    // ولو مش مدعومة أو فشلت لأي سبب، بيتم التحميل العادي اللي بيروح لمجلد التحميلات بالجهاز.
    // ملحوظة: بعض المتصفحات المدمجة (زي الويب فيو اللي شغال فيه التطبيق دلوقتي) بترجّع خطأ
    // فورًا من غير ما تعرض أي نافذة فعلية، فمينفعش نعتبر أي فشل هنا "إلغاء من المستخدم"؛
    // الإلغاء الحقيقي الوحيد هو لما يدوس المستخدم زرار "تراجع" بنفسه.
    async function confirmPdfSave() {
        if (!pendingPdfExport) { closePdfExportModal(); return; }
        const { pdf, safeName } = pendingPdfExport;
        const fileName = `${safeName}.pdf`;

        // جوه تطبيق الأندرويد: نحفظ الملف فعليًا في مجلد التنزيلات عن طريق الجسر الأصلي،
        // ونعرض رسالة حقيقية حسب النتيجة الفعلية (مش رسالة نجاح ثابتة زي الأول)
        if (window.AndroidNative && typeof AndroidNative.saveFileBase64 === 'function') {
            let ok = false;
            try {
                const base64 = pdf.output('datauristring').split(',')[1];
                ok = AndroidNative.saveFileBase64(base64, fileName, 'application/pdf');
            } catch (err) {
                ok = false;
            }
            closePdfExportModal();
            showToast(ok ? 'تم حفظ الملف في مجلد التنزيلات ✅' : 'تعذر حفظ الملف على الجهاز ⚠️');
            return;
        }

        // خارج تطبيق الأندرويد (متصفح عادي وقت التطوير): نفس الطريقة القديمة
        let savedViaPicker = false;
        if (typeof window.showSaveFilePicker === 'function') {
            try {
                const blob = pdf.output('blob');
                const handle = await window.showSaveFilePicker({
                    suggestedName: fileName,
                    types: [{ description: 'PDF File', accept: { 'application/pdf': ['.pdf'] } }]
                });
                const writable = await handle.createWritable();
                await writable.write(blob);
                await writable.close();
                savedViaPicker = true;
            } catch (err) {
                savedViaPicker = false;
            }
        }
        if (!savedViaPicker) {
            pdf.save(fileName);
        }
        closePdfExportModal();
        showToast('تم حفظ الملف بنجاح ✅');
    }

    // المستخدم دوس "تراجع": نقفل النافذة من غير أي حفظ، كأنه ملغاش ضغطة زرار PDF
    function cancelPdfSave() {
        closePdfExportModal();
        showToast('تم إلغاء حفظ الملف على الجهاز');
    }

    // مساعد: بيصوّر محتوى ملاحظة (HTML) في نسخة مخفية بعرض المحرر الحقيقي، لكن بارتفاع
    // كامل من غير أي قص، وبشكل "ورقة مطبوعة" ثابت (خلفية بيضاء + نص غامق) بغض النظر عن
    // وضع التطبيق (ليلي/نهاري) — عشان الـ PDF يبقى شكله احترافي وموحّد دايمًا.
    // مش بيلمس المحرر الحقيقي في الشاشة خالص، فمفيش أي تأثير على اللي المستخدم شايفه.
    // مساعد: بيقول لـ html2canvas يتجاهل عناصر معينة تمامًا أثناء التصوير (زي فيديو
    // الكاميرا الخاص بمزامنة الكود بالمسح الضوئي). العنصر ده بيسبب مشكلة معروفة في
    // html2canvas ("Unable to clone video as it is tainted") حتى لو الكاميرا مقفولة
    // ومش شغالة، لأنه بيحاول يستنسخ عنصر الفيديو كجزء من نسخ الصفحة كاملة داخليًا.
    // ولو الـ canvas الناتج اتلوّث بسبب كده، أي استخراج بيانات منه بعد كده
    // (canvas.toDataURL) بيفشل بخطأ أمان (SecurityError)، وده اللي كان بيمنع نجاح
    // تصدير الـ PDF أو بيخلي الصور تختفي منه من غير أي سبب ظاهر. تجاهل العنصر ده
    // تمامًا من الأساس هو الحل الجذري، بدل ما نحاول نتفادى تأثيره بعد ما يحصل.
    function isHtml2CanvasIgnoredElement(el) {
        if (!el || !el.id) return false;
        return el.id === 'syncCameraVideo' || el.id === 'syncCameraWrap' || el.id === 'syncCameraCanvas';
    }

    async function captureNoteContentCanvas(htmlContent, widthRefEl) {
        const clone = document.createElement('div');
        clone.className = 'note-editable-box';
        clone.innerHTML = htmlContent || '';
        clone.style.cssText = `
            position: fixed; top: 0; left: -99999px; z-index: -1;
            width: ${widthRefEl.clientWidth}px;
            max-height: none; overflow: visible;
            background: ${pdfBackgroundColor}; color: ${getContrastTextColor(pdfBackgroundColor)};
        `;
        document.body.appendChild(clone);

        // شيل أي عناصر/أسطر فاضية زيادة في آخر المحتوى (بتحصل كتير من كثرة الإنتر في
        // الكتابة) عشان الصفحة متتقصش بمساحة بيضا فاضية من غير داعي
        trimTrailingEmptyNodes(clone);

        // "تسطيح" المحتوى لبلوكات صغيرة ومستقلة (سطر نص، فقرة، صورة) حتى لو كانت أصلاً
        // ملفوفة مع بعض في عنصر واحد كبير. ده اللي بيدّي نظام التعبئة بعد كده نقاط فصل
        // كتير ودقيقة، بدل ما يكون عنده بس نقطة أو اتنين على مستوى المحرر كله.
        normalizeIntoBlocks(clone);

        void clone.offsetHeight; // فرض إعادة حساب التخطيط قبل التصوير

        // ننتظر فعليًا كل الصور جوه الملاحظة لحد ما تخلص تحميل (decode) قبل ما نصوّر
        // الـ canvas؛ لو صورة لسه مش خلصت تحميل وقت التصوير، html2canvas ممكن يسيبها
        // فاضية/متقطعة في الناتج من غير أي خطأ ظاهر (ده كان بيحصل غالبًا مع صور كبيرة
        // من الكاميرا أبطأ شوية في التحميل)
        const cloneImgs = Array.from(clone.querySelectorAll('img'));
        await Promise.all(cloneImgs.map(imgEl => {
            if (imgEl.complete && imgEl.naturalWidth > 0) return Promise.resolve();
            return new Promise(resolve => {
                const done = () => resolve();
                imgEl.addEventListener('load', done, { once: true });
                imgEl.addEventListener('error', done, { once: true });
                setTimeout(done, 4000); // حماية من الانتظار للأبد لو صورة معطوبة
            });
        }));

        // بنحسب scale التصوير ديناميكيًا بدل ما يكون ثابت 2 دايمًا: التطبيق شغال جوه
        // WebView أندرويد، وده بيحط حد أقصى صارم لأبعاد أي Canvas (غالبًا حوالين
        // 4096-8192 بكسل حسب الجهاز). ملاحظة طويلة (نص كتير + أكتر من صورة) بعد الضرب
        // في scale:2 ثابت كانت بتتخطى الحد ده بسهولة، والمتصفح كان بيسيب أي حاجة بعد
        // الحد ده فاضية بصمت من غير أي خطأ ظاهر — وده اللي كان بيخلي الصور المتأخرة
        // (خصوصًا في ملاحظة فيها أكتر من صورة) تختفي من تصدير الـ PDF. فبنحسب أقصى
        // ارتفاع آمن للـ canvas (14000px هامش أمان تحت أشهر الحدود)، ولو الملاحظة
        // أطول من كده بكتير، بنقلل الـ scale بس بالقد اللي يخلي الناتج يفضل تحت الحد،
        // بدل ما نسيب أي جزء منها يتصور فاضي
        const MAX_SAFE_CANVAS_PX = 14000;
        const cloneHeightPx = clone.offsetHeight || 1;
        let captureScale = 2;
        if (cloneHeightPx * captureScale > MAX_SAFE_CANVAS_PX) {
            // أولوية الأمان (متتقطعش الملاحظة) أهم من جودة الدقة، فمفيش حد أدنى ثابت
            // للـ scale يمنعنا نوصل تحت حد الـ canvas الآمن — بس بنسيب حد أدنى بسيط
            // (0.35) يمنع الدقة إنها تنزل لحد غير مقروء خالص في حالات نادرة جدًا
            captureScale = Math.max(0.35, MAX_SAFE_CANVAS_PX / cloneHeightPx);
        }

        const canvas = await html2canvas(clone, {
            backgroundColor: pdfBackgroundColor,
            scale: captureScale,
            useCORS: true,
            ignoreElements: isHtml2CanvasIgnoredElement
        });

        // نحسب نقاط بداية كل بلوك بوحدة بكسل الكانفاس، عشان التقسيم لاحقًا يعبّي كل صفحة
        // بأكبر عدد بلوكات ممكن من غير ما يقطع في نص أي بلوك. وبنحسب كمان (بداية/نهاية)
        // كل صورة (imageRangesPx) عشان لو صورة أطول من صفحة كاملة، نقدر نصغّرها بدل ما
        // نقطعها إجباريًا (تفاصيل في addCanvasAsPdfPages)
        const ratio = canvas.width / clone.clientWidth;
        const cloneTop = clone.getBoundingClientRect().top;
        const children = Array.from(clone.children);
        const breakpointsPx = children.map(child => {
            const rect = child.getBoundingClientRect();
            return (rect.top - cloneTop) * ratio;
        });
        const imageRangesPx = [];
        children.forEach(child => {
            if (child.tagName === 'IMG') {
                const rect = child.getBoundingClientRect();
                const start = (rect.top - cloneTop) * ratio;
                const end = start + rect.height * ratio;
                imageRangesPx.push({ start, end });
            }
        });
        breakpointsPx.push(canvas.height);

        document.body.removeChild(clone);
        return { canvas, breakpointsPx, imageRangesPx };
    }

    // مساعد: بيشيل العناصر/الأسطر الفاضية من آخر المحتوى (زي <div><br></div> أو فقرات
    // فاضية) اللي بتزوّد ارتفاع المحتوى من غير أي فايدة فعلية
    function trimTrailingEmptyNodes(container) {
        while (container.lastChild) {
            const last = container.lastChild;
            const isEmptyText = last.nodeType === 3 && !last.textContent.trim();
            const isEmptyBlock = last.nodeType === 1 && !last.textContent.trim() && !last.querySelector('img');
            if (isEmptyText || isEmptyBlock) {
                container.removeChild(last);
            } else {
                break;
            }
        }
    }

    // بيفكك محتوى الحاوية لعناصر (بلوكات) مستقلة صغيرة: كل سطر نص لوحده، وكل صورة لوحدها،
    // حتى لو كانوا أصلاً متلفوفين مع بعض جوه عنصر واحد. ده بيدّينا أكبر عدد ممكن من نقاط
    // الفصل الآمنة، فالتعبئة بعد كده تقدر تحط أكتر من بلوك في نفس الصفحة لحد ما تمتلي
    // فعلًا، بدل ما تسيب مسافة فاضية كبيرة أو تقطع في نص المحتوى.
    function flattenIntoBlocks(node) {
        const blockTags = new Set(['DIV', 'P', 'TABLE', 'UL', 'OL', 'BLOCKQUOTE', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'PRE']);
        const results = [];
        let currentLine = null;

        function flushLine() {
            if (currentLine && currentLine.childNodes.length) results.push(currentLine);
            currentLine = null;
        }

        Array.from(node.childNodes).forEach(child => {
            if (child.nodeType === 1 && child.tagName === 'IMG') {
                // الصورة لازم تبقى بلوك مستقل لوحدها عشان متتقصش في نص التقسيم
                flushLine();
                results.push(child.cloneNode(true));
            } else if (child.nodeType === 1 && child.tagName === 'BR') {
                flushLine();
            } else if (child.nodeType === 1 && blockTags.has(child.tagName)) {
                if (child.querySelector('img')) {
                    // عنصر فيه نص وصورة مع بعض (زي لما المستخدم يدرج صورة جوه فقرة):
                    // ننزل جواه ونسطّحه هو كمان بدل ما نسيبه بلوك واحد كبير
                    flushLine();
                    flattenIntoBlocks(child).forEach(b => results.push(b));
                } else {
                    flushLine();
                    results.push(child.cloneNode(true));
                }
            } else {
                // نص أو عنصر تنسيق (span/b/i/u/font) - بيتجمع في سطر واحد لحد أول BR
                if (!currentLine) currentLine = document.createElement('div');
                currentLine.appendChild(child.cloneNode(true));
            }
        });
        flushLine();
        return results;
    }

    function normalizeIntoBlocks(container) {
        const blocks = flattenIntoBlocks(container);
        // ادمج أي بلوك "زخرفي" فاضي (زي خط فاصل <hr> لوحده بدون نص ولا صورة) مع البلوك
        // اللي قبله، بدل ما يفضل بلوك مستقل قائم بذاته. البلوك ده لو فضل مستقل ممكن
        // يقع بالظبط عند حد صفحة، فيتحول لوحده لصفحة كاملة شبه فاضية في التصدير
        // (المشكلة اللي كانت بتظهر كـ "صفحة أخيرة فاضية علشان خط بس")
        const merged = [];
        blocks.forEach(block => {
            const hasText = block.textContent && block.textContent.trim().length > 0;
            // البلوك نفسه ممكن يكون عنصر <img> مستقل (مش لافّ جوه <p>/<div>) — في الحالة
            // دي querySelector('img') بيدوّر جوّه البلوك (عناصر أبناء) مش على البلوك نفسه،
            // فكان بيرجع false غلط ويخلي الصورة تتحسب "بلوك فاضي" وتتشال بصمت من غير أي
            // خطأ ظاهر. لازم نتأكد من نوع البلوك نفسه (tagName) قبل ما ندوّر جواه.
            const hasImg = block.tagName === 'IMG' || !!(block.querySelector && block.querySelector('img'));
            if (!hasText && !hasImg && merged.length > 0) {
                while (block.firstChild) merged[merged.length - 1].appendChild(block.firstChild);
            } else {
                merged.push(block);
            }
        });
        container.innerHTML = '';
        merged.forEach(b => container.appendChild(b));
    }

    // مساعد: بياخد Canvas (محتوى ملاحظة واحدة) ونقاط بداية كل بلوك فيه، ويعبّي بيه صفحات
    // PDF بنظام تدفّق (flow): بيحط أكبر عدد بلوكات ممكن في كل صفحة لحد ما تمتلي (فقرات
    // وصور كاملة، مش مقطوعة)، وبيبدأ صفحة جديدة أول ما بلوك جديد مش هيسع، من غير ما يقطع
    // في نص أي بلوك. لو صورة كانت أطول من صفحة كاملة لوحدها، بنصغّرها (نسبة وتناسب) لحد
    // ما تبقى مساوية لارتفاع الصفحة أو أقل، بدل ما نقطعها — فمفيش أي صورة بتتقطع خالص.
    // ولو فاضل فراغ في آخر الصفحة والبلوك اللي جاي بعد كده مش هيسع كامل، بنحاول نصغّره
    // تصغير معقول (لحد 55% بس من حجمه، مش أقل) عشان يملأ الفراغ ده في نفس الصفحة، بدل ما
    // نسيب فراغ كبير ونرحّله كامل لصفحة جديدة لوحده (ده اللي كان بيدي إحساس "صفحة ناقصة").
    // لو التصغير المطلوب أكتر من كده (هيبقى صغير جدًا ومش مقروء)، بيترحّل عادي لصفحة جديدة.
    // القطع الإجباري بيفضل موجود بس كحل أخير لبلوك نصي عملاق (نادر جدًا) مفيش نقطة فصل جواه
    // أصلًا. لو isFirstPageOfDoc = false بيبدأ بصفحة جديدة قبل أول بلوك، وده اللي بيضمن إن
    // كل ملاحظة تبدأ دايمًا في صفحة مستقلة في التصدير الجماعي.
    // بيحوّل كود hex للون (زي #ffffff) لمصفوفة [r,g,b] أرقام، عشان نقدر نستخدمها مع
    // pdf.setFillColor. بيرجع أبيض افتراضيًا لو الكود مش سليم
    function hexToRgbTuple(hex) {
        let h = (hex || '#ffffff').replace('#', '');
        if (h.length === 3) h = h.split('').map(c => c + c).join('');
        const r = parseInt(h.substr(0, 2), 16);
        const g = parseInt(h.substr(2, 2), 16);
        const b = parseInt(h.substr(4, 2), 16);
        return [isNaN(r) ? 255 : r, isNaN(g) ? 255 : g, isNaN(b) ? 255 : b];
    }

    // بيلوّن الصفحة الحالية بالكامل بلون خلفية تصدير الـ PDF المختار، عشان مفيش أي حافة
    // أو حتة بيضا تبان حوالين المحتوى لو اللون المختار مش أبيض
    function fillPdfPageBackground(pdf, pageWidth, pageHeight) {
        const [r, g, b] = hexToRgbTuple(pdfBackgroundColor);
        pdf.setFillColor(r, g, b);
        pdf.rect(0, 0, pageWidth, pageHeight, 'F');
    }

    function addCanvasAsPdfPages(pdf, canvas, breakpointsPx, isFirstPageOfDoc, imageRangesPx) {
        const pageWidth = pdf.internal.pageSize.getWidth();
        const pageHeight = pdf.internal.pageSize.getHeight();
        const margin = 0;
        const usableWidth = pageWidth - margin * 2;
        const usableHeight = pageHeight - margin * 2;
        const imgWidth = usableWidth;
        const ptPerCanvasPx = imgWidth / canvas.width; // نقطة PDF لكل بكسل كانفاس
        const imgHeightPt = canvas.height * ptPerCanvasPx;

        if (!isFirstPageOfDoc) pdf.addPage();
        fillPdfPageBackground(pdf, pageWidth, pageHeight);

        if (imgHeightPt <= usableHeight) {
            // المحتوى يتسع في صفحة واحدة
            const imgData = canvas.toDataURL('image/png');
            pdf.addImage(imgData, 'PNG', margin, margin, imgWidth, imgHeightPt);
            return;
        }

        const usableHeightPx = usableHeight / ptPerCanvasPx;
        const sortedBreaks = Array.from(new Set((breakpointsPx || []).map(v => Math.round(v))))
            .filter(v => v > 0 && v < canvas.height)
            .sort((a, b) => a - b);
        sortedBreaks.push(canvas.height);
        const imageRanges = imageRangesPx || [];

        // بيدور على صورة بتبدأ عند/قريب من نقطة معينة (بتفرق شوية بسبب التقريب) — لو
        // لقاها، معناه إن البلوك اللي هيتقطع دلوقتي هو صورة، فتقدر تتصغّر بدل ما تتقطع
        function findImageStartingAt(px) {
            return imageRanges.find(r => Math.abs(r.start - px) < 1.5) || null;
        }

        let renderedPx = 0;
        let sliceIndex = 0;

        while (renderedPx < canvas.height) {
            const maxAllowedPx = renderedPx + usableHeightPx;
            const candidates = sortedBreaks.filter(bp => bp > renderedPx && bp <= maxAllowedPx);

            if (!candidates.length) {
                // مفيش نقطة فصل آمنة تدخل في مساحة صفحة واحدة من غير ما تتخطاها —
                // البلوك الحالي (اللي بادئ عند renderedPx) أطول من صفحة كاملة
                const startingImage = findImageStartingAt(renderedPx);

                if (startingImage && startingImage.end > renderedPx) {
                    // صورة أطول من صفحة: ناخدها كاملة (من غير قطع) ونصغّرها عشان تتسع
                    const cutPx = Math.min(startingImage.end, canvas.height);
                    const sliceHeightPx = cutPx - renderedPx;
                    const sliceCanvas = document.createElement('canvas');
                    sliceCanvas.width = canvas.width;
                    sliceCanvas.height = sliceHeightPx;
                    const ctx = sliceCanvas.getContext('2d');
                    ctx.drawImage(canvas, 0, renderedPx, canvas.width, sliceHeightPx, 0, 0, canvas.width, sliceHeightPx);
                    const sliceData = sliceCanvas.toDataURL('image/png');

                    let renderWidthPt = imgWidth;
                    let renderHeightPt = sliceHeightPx * ptPerCanvasPx;
                    let xOffset = margin;
                    if (renderHeightPt > usableHeight) {
                        const shrinkScale = usableHeight / renderHeightPt;
                        renderHeightPt = usableHeight;
                        renderWidthPt = renderWidthPt * shrinkScale;
                        xOffset = margin + (usableWidth - renderWidthPt) / 2; // توسيط أفقي بعد التصغير
                    }

                    if (sliceIndex > 0) { pdf.addPage(); fillPdfPageBackground(pdf, pageWidth, pageHeight); }
                    pdf.addImage(sliceData, 'PNG', xOffset, margin, renderWidthPt, renderHeightPt);

                    renderedPx = cutPx;
                    sliceIndex++;
                    continue;
                }

                // مش صورة (بلوك نصي/جدول عملاق من غير أي نقطة فصل داخلية) — القطع
                // الإجباري هنا حل أخير لعدم وجود بديل تاني
                const cutPx = Math.min(maxAllowedPx, canvas.height);
                const sliceHeightPx = cutPx - renderedPx;
                const sliceCanvas = document.createElement('canvas');
                sliceCanvas.width = canvas.width;
                sliceCanvas.height = sliceHeightPx;
                const ctx = sliceCanvas.getContext('2d');
                ctx.drawImage(canvas, 0, renderedPx, canvas.width, sliceHeightPx, 0, 0, canvas.width, sliceHeightPx);
                const sliceData = sliceCanvas.toDataURL('image/png');
                if (sliceIndex > 0) { pdf.addPage(); fillPdfPageBackground(pdf, pageWidth, pageHeight); }
                pdf.addImage(sliceData, 'PNG', margin, margin, imgWidth, sliceHeightPx * ptPerCanvasPx);

                renderedPx = cutPx;
                sliceIndex++;
                continue;
            }

            // نختار أبعد فاصل آمن بيدخل في مساحة الصفحة، عشان نعبّي أكبر عدد ممكن من
            // الفقرات/الصور كاملة قبل ما نبدأ صفحة جديدة
            const cutPx = candidates[candidates.length - 1];

            const sliceHeightPx = cutPx - renderedPx;
            const sliceCanvas = document.createElement('canvas');
            sliceCanvas.width = canvas.width;
            sliceCanvas.height = sliceHeightPx;
            const ctx = sliceCanvas.getContext('2d');
            ctx.drawImage(canvas, 0, renderedPx, canvas.width, sliceHeightPx, 0, 0, canvas.width, sliceHeightPx);

            const sliceData = sliceCanvas.toDataURL('image/png');
            if (sliceIndex > 0) { pdf.addPage(); fillPdfPageBackground(pdf, pageWidth, pageHeight); }
            pdf.addImage(sliceData, 'PNG', margin, margin, imgWidth, sliceHeightPx * ptPerCanvasPx);
            sliceIndex++;

            // لو لسه فاضل مساحة في آخر الصفحة دي، والبلوك اللي جاي بعد كده مش هيسع كامل
            // بحجمه الطبيعي، بنحاول نضغطه عشان يملأ الفراغ ده بدل ما نسيبه فاضي ونرحّل
            // البلوك كامل لصفحة جديدة. الفرق بقى في نوع البلوك:
            // - لو صورة: بنصغّرها بتناسب (عرض وارتفاع مع بعض، وتوسيط أفقي) عشان تفضل شكلها
            //   سليم من غير تشويه، وده بيسمح بضغط أكبر (لحد نص حجمها تقريبًا) لأن التصغير
            //   المتناسب بيفضل مقروء حتى لو صغّرناه شوية أكتر.
            // - لو نص: بنضغطه رأسيًا بس (بعرض الصفحة الكامل زي ما كان) وبنفضل متحفظين
            //   في نسبة الضغط عشان الأسطر متتلخبطش أو تبقى متشوّهة بصريًا.
            let filledToPx = cutPx;
            const cutIdx = sortedBreaks.indexOf(cutPx);
            if (cutPx < canvas.height && cutIdx !== -1 && cutIdx + 1 < sortedBreaks.length) {
                const nextBlockEnd = sortedBreaks[cutIdx + 1];
                const remainingGapPx = maxAllowedPx - cutPx;
                const nextBlockHeightPx = nextBlockEnd - cutPx;
                if (remainingGapPx > 0 && nextBlockHeightPx > 0) {
                    const nextIsImage = !!findImageStartingAt(cutPx);
                    const shrinkScale = remainingGapPx / nextBlockHeightPx;
                    const minShrinkScale = nextIsImage ? 0.5 : 0.85;
                    if (shrinkScale >= minShrinkScale && shrinkScale < 1) {
                        const extraCanvas = document.createElement('canvas');
                        extraCanvas.width = canvas.width;
                        extraCanvas.height = nextBlockHeightPx;
                        const exCtx = extraCanvas.getContext('2d');
                        exCtx.drawImage(canvas, 0, cutPx, canvas.width, nextBlockHeightPx, 0, 0, canvas.width, nextBlockHeightPx);
                        const extraData = extraCanvas.toDataURL('image/png');

                        let renderWidthPt = imgWidth;
                        let renderHeightPt = remainingGapPx * ptPerCanvasPx;
                        let xOffset = margin;
                        if (nextIsImage) {
                            // تصغير متناسب: العرض بيصغر بنفس نسبة الارتفاع، وتوسيط أفقي
                            // بدل ما نمطّط الصورة رأسيًا بس (اللي كان بيشوّه شكلها)
                            renderWidthPt = imgWidth * shrinkScale;
                            xOffset = margin + (usableWidth - renderWidthPt) / 2;
                        }
                        const yOffset = margin + sliceHeightPx * ptPerCanvasPx; // مباشرة تحت آخر محتوى اتحط في الصفحة

                        pdf.addImage(extraData, 'PNG', xOffset, yOffset, renderWidthPt, renderHeightPt);
                        filledToPx = nextBlockEnd;
                    }
                }
            }

            renderedPx = filledToPx;
        }
    }

    // تصدير صفحة الملاحظة الحالية كملف PDF (محتوى الملاحظة فقط، من غير اسم/عنوان فوق الصفحة)
    function exportNoteToPDF() {
        const editor = document.getElementById('currentNoteContent');
        const titleInput = document.getElementById('currentNoteTitle');
        if (!editor) return;

        if (typeof html2canvas === 'undefined' || typeof window.jspdf === 'undefined') {
            showToast('تعذر تحميل أدوات التصدير، تحقق من الاتصال بالإنترنت');
            return;
        }

        openPdfProgressModal();

        captureNoteContentCanvas(editor.innerHTML, editor).then(({ canvas, breakpointsPx, imageRangesPx }) => {
            const { jsPDF } = window.jspdf;
            const pdf = new jsPDF({
                orientation: 'portrait',
                unit: 'pt',
                format: getPdfPageFormat()
            });

            addCanvasAsPdfPages(pdf, canvas, breakpointsPx, true, imageRangesPx);

            // اسم العنوان بنستخدمه بس كاسم لملف الحفظ، مش كمحتوى جوه صفحة الـ PDF
            const titleText = (titleInput && titleInput.value.trim()) || 'ملاحظة بدون عنوان';
            const safeName = titleText.replace(/[\\/:*?"<>|]/g, '').trim() || 'note';
            pendingPdfExport = { pdf, safeName };
            finishPdfProgress();
        }).catch(() => {
            closePdfExportModal();
            showToast('حدث خطأ أثناء تصدير PDF');
        });
    }

    // ============ تصدير عدة صفحات ملاحظات مع بعض في ملف PDF واحد ============
    let multiExportSelectedOrder = []; // أيدي الصفحات المختارة، بترتيب ضغط المستخدم عليها

    function openMultiExportModal() {
        if (typeof html2canvas === 'undefined' || typeof window.jspdf === 'undefined') {
            showToast('تعذر تحميل أدوات التصدير، تحقق من الاتصال بالإنترنت');
            return;
        }
        if (!notePages.length) {
            showToast('مفيش صفحات ملاحظات لتصديرها');
            return;
        }
        multiExportSelectedOrder = [];
        renderMultiExportList();
        const modal = document.getElementById('multiExportModal');
        if (modal) modal.style.display = 'flex';
    }

    function closeMultiExportModal() {
        const modal = document.getElementById('multiExportModal');
        if (modal) modal.style.display = 'none';
    }

    function renderMultiExportList() {
        const list = document.getElementById('multiExportList');
        if (!list) return;
        list.innerHTML = '';
        notePages.forEach(page => {
            const orderIndex = multiExportSelectedOrder.indexOf(page.id);

            const row = document.createElement('label');
            row.style.cssText = 'display:flex; align-items:center; gap:8px; background:var(--input-bg); border:1px solid var(--card-border); border-radius:8px; padding:8px 10px; cursor:pointer;';

            const cb = document.createElement('input');
            cb.type = 'checkbox';
            cb.checked = orderIndex !== -1;
            cb.onchange = () => toggleMultiExportSelection(page.id);

            const orderBadge = document.createElement('span');
            orderBadge.style.cssText = 'font-size:0.7rem; font-weight:800; color:var(--accent); min-width:16px; text-align:center;';
            orderBadge.innerText = orderIndex !== -1 ? String(orderIndex + 1) : '';

            const label = document.createElement('span');
            label.style.cssText = 'flex:1; font-size:0.82rem;';
            label.innerText = page.title || 'بدون عنوان';

            row.appendChild(cb);
            row.appendChild(orderBadge);
            row.appendChild(label);
            list.appendChild(row);
        });
    }

    function toggleMultiExportSelection(id) {
        const idx = multiExportSelectedOrder.indexOf(id);
        if (idx === -1) {
            multiExportSelectedOrder.push(id); // بيتضاف في آخر ترتيب الاختيار
        } else {
            multiExportSelectedOrder.splice(idx, 1);
        }
        renderMultiExportList();
    }

    // بيدمج كل الصفحات المحددة في ملف PDF واحد: كل صفحة ملاحظة تبدأ دايمًا في صفحة PDF
    // جديدة، وبترتيب اختيار المستخدم لها. محتوى كل صفحة هو محتوى الملاحظة فقط من غير اسمها.
    // مش بيغيّر أي حاجة في المحرر الحقيقي على الشاشة، فمفيش أي فليكر أو خطر إنه يفضل
    // متغيّر لو حصل خطأ في النص.
    async function confirmMultiExport() {
        if (!multiExportSelectedOrder.length) {
            showToast('اختار صفحة واحدة على الأقل');
            return;
        }
        if (typeof html2canvas === 'undefined' || typeof window.jspdf === 'undefined') {
            showToast('تعذر تحميل أدوات التصدير، تحقق من الاتصال بالإنترنت');
            return;
        }

        const editor = document.getElementById('currentNoteContent');
        if (!editor) return;

        const selectedIds = multiExportSelectedOrder.slice();

        closeMultiExportModal();
        openPdfProgressModal();

        try {
            const { jsPDF } = window.jspdf;
            const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: getPdfPageFormat() });

            for (let i = 0; i < selectedIds.length; i++) {
                const page = notePages.find(p => p.id === selectedIds[i]);
                if (!page) continue;
                const { canvas, breakpointsPx, imageRangesPx } = await captureNoteContentCanvas(page.content || '', editor);
                addCanvasAsPdfPages(pdf, canvas, breakpointsPx, i === 0, imageRangesPx);
            }

            const safeName = `ملاحظات_مدمجة_${selectedIds.length}_صفحات`;
            pendingPdfExport = { pdf, safeName };
            finishPdfProgress();
        } catch (err) {
            closePdfExportModal();
            showToast('حدث خطأ أثناء تصدير PDF');
        }
    }

    // بيرجّع اسم ملاحظة مضمون إنه فريد (مش متكرر مع أي ملاحظة موجودة بالفعل): لو
    // الاسم المطلوب مستخدم قبل كده بالظبط، بيضيف رقم في الآخر (اسم 2، اسم 3، ...) لحد
    // ما يلاقي اسم مش مستخدم. ده اللي بيمنع مشكلة وجود ملاحظتين بنفس الاسم بالظبط، اللي
    // كانت بتخلي أي عملية بحث/إضافة صورة بالاسم تروح دايمًا لأول ملاحظة تطابق بالغلط
    function getUniqueNoteTitle(desiredTitle) {
        const base = (desiredTitle || 'ملاحظة جديدة').trim() || 'ملاحظة جديدة';
        const existingTitles = new Set(notePages.map(p => (p.title || '').trim().toLowerCase()));
        if (!existingTitles.has(base.toLowerCase())) return base;
        let n = 2;
        while (existingTitles.has(`${base} ${n}`.toLowerCase())) n++;
        return `${base} ${n}`;
    }

    function addNewNotePage() {
        const newId = Date.now();
        notePages.push({ id: newId, title: getUniqueNoteTitle('صفحة جديدة'), content: '' });
        switchNotePage(newId);
        saveNotesToLocal();
    }

    function renderNotesTabs() {
        const container = document.getElementById('notesTabsContainer');
        if (!container) return;
        container.innerHTML = '';
        notePages.forEach(page => {
            const tab = document.createElement('div');
            tab.className = `note-tab ${page.id === currentNoteId ? 'active' : ''}`;
            tab.innerText = page.title || 'بدون عنوان';
            tab.onclick = () => switchNotePage(page.id);
            container.appendChild(tab);
        });
    }

    function switchNotePage(id) {
        currentNoteId = id;
        const page = notePages.find(p => p.id === id);
        if (page) {
            document.getElementById('currentNoteTitle').value = page.title;
            document.getElementById('currentNoteContent').innerHTML = page.content;
        }
        // إلغاء أي مرساة قديمة تابعة لصفحة الملاحظة السابقة (مبقتش موجودة في الـ DOM)
        stickyAnchor = null;
        lastNoteRange = null;
        lastCaretRange = null;
        hasCurrentSelection = false;
        deselectNoteImage();
        renderNotesTabs();
        renderLinkedTaskBanner(id);
    }

    // =============================
    // ربط الملاحظات بالمهام
    // =============================
    // بيعرض بانر أعلى الملاحظة لو فيه مهمة مرتبطة بالصفحة الحالية، مع زرار رجوع للمهمة
    function renderLinkedTaskBanner(noteId) {
        const banner = document.getElementById('linkedTaskBanner');
        if (!banner) return;
        const linkedTask = tasks.find(t => t.linkedNoteId === noteId);
        if (linkedTask) {
            banner.style.display = 'flex';
            banner.innerHTML = `<span>🔗 مرتبطة بالمهمة: ${escapeHtml(linkedTask.title)}</span><button class="btn btn-secondary" style="font-size:0.68rem; padding:4px 8px;" onclick="goToLinkedTask(${linkedTask.id})">↩️ فتح المهمة</button>`;
        } else {
            banner.style.display = 'none';
            banner.innerHTML = '';
        }
    }

    // زرار 📝 جنب كل مهمة: بيفتح الملاحظة المرتبطة، أو بينشئ وحدة جديدة مرتبطة بالمهمة لو مفيهاش
    function openTaskNote(taskId) {
        const task = tasks.find(t => t.id === taskId);
        if (!task) return;

        let page = task.linkedNoteId ? notePages.find(p => p.id === task.linkedNoteId) : null;
        if (!page) {
            const newId = Date.now();
            page = { id: newId, title: task.title, content: '' };
            notePages.push(page);
            task.linkedNoteId = newId;
            saveNotesToLocal();
            localStorage.setItem('app_tasks', JSON.stringify(tasks));
            showToast('📝 اتعملت ملاحظة جديدة مرتبطة بالمهمة');
        }

        switchTab('notes');
        switchNotePage(page.id);
    }

    // زرار "↩️ فتح المهمة" جوه بانر الملاحظة المرتبطة
    function goToLinkedTask(taskId) {
        switchTab('tasks');
        focusTaskById(taskId);
    }

    // بيروح لقسم المهام، يشيل أي فلتر تصنيف قد يخفي المهمة، ويعمل تمييز مؤقت (فلاش) للمهمة المطلوبة
    function focusTaskById(taskId) {
        if (currentCategoryFilter !== 'all') {
            currentCategoryFilter = 'all';
            renderCategoriesUI();
        }
        renderTasks();
        setTimeout(() => {
            const el = document.querySelector(`[data-task-id="${taskId}"]`);
            if (el) {
                el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                el.classList.add('search-hit-flash');
                setTimeout(() => el.classList.remove('search-hit-flash'), 1700);
            }
        }, 60);
    }

    