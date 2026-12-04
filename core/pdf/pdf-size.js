/* core/pdf/pdf-size.js — مقاس صفحة الـ PDF (مودال 📐 مقاس PDF) */
// ============ مقاس صفحة الـ PDF (مودال 📐 مقاس PDF) ============
    function openPdfSizeModal() {
        const modeDefault = document.getElementById('pdfSizeModeDefault');
        const modeCustom = document.getElementById('pdfSizeModeCustom');
        const widthInput = document.getElementById('pdfSizeWidthInput');
        const heightInput = document.getElementById('pdfSizeHeightInput');

        if (pdfCustomSizeCm) {
            modeCustom.checked = true;
            widthInput.value = pdfCustomSizeCm.width;
            heightInput.value = pdfCustomSizeCm.height;
        } else {
            modeDefault.checked = true;
            widthInput.value = '21';   // عرض A4 تقريبًا بالسم، كقيمة افتراضية مبدئية في الحقل
            heightInput.value = '29.7'; // طول A4 تقريبًا بالسم
        }
        onPdfSizeModeChange();

        const modal = document.getElementById('pdfSizeModal');
        if (modal) modal.style.display = 'flex';
    }

    function closePdfSizeModal() {
        const modal = document.getElementById('pdfSizeModal');
        if (modal) modal.style.display = 'none';
    }

    // بيفعّل أو يعطّل حقول العرض والطول حسب اختيار المستخدم (افتراضي / مخصص)
    function onPdfSizeModeChange() {
        const modeCustom = document.getElementById('pdfSizeModeCustom');
        const fieldsWrap = document.getElementById('pdfCustomSizeFields');
        const isCustom = modeCustom && modeCustom.checked;
        if (fieldsWrap) fieldsWrap.style.opacity = isCustom ? '1' : '0.4';
        const widthInput = document.getElementById('pdfSizeWidthInput');
        const heightInput = document.getElementById('pdfSizeHeightInput');
        if (widthInput) widthInput.disabled = !isCustom;
        if (heightInput) heightInput.disabled = !isCustom;
    }

    function savePdfSizeSettings() {
        const modeCustom = document.getElementById('pdfSizeModeCustom');
        if (!modeCustom || !modeCustom.checked) {
            // رجوع للمقاس الافتراضي A4
            pdfCustomSizeCm = null;
            localStorage.removeItem('app_pdf_custom_size_cm');
            showToast('اتحفظ المقاس الافتراضي (A4)');
            closePdfSizeModal();
            return;
        }

        const width = parseFloat(document.getElementById('pdfSizeWidthInput').value);
        const height = parseFloat(document.getElementById('pdfSizeHeightInput').value);
        if (!width || !height || width <= 0 || height <= 0) {
            showToast('اكتب عرض وطول صحيحين بالسنتيمتر');
            return;
        }

        pdfCustomSizeCm = { width, height };
        localStorage.setItem('app_pdf_custom_size_cm', JSON.stringify(pdfCustomSizeCm));
        showToast(`اتحفظ مقاس PDF: ${width} × ${height} سم`);
        closePdfSizeModal();
    }

    // بيرجّع الـ format المناسب لإنشاء jsPDF: 'a4' الافتراضي، أو [عرض, طول] بالنقطة (pt)
    // لو المستخدم حدد مقاس مخصص. 1 سم = 28.3465 نقطة (pt).
    function getPdfPageFormat() {
        if (!pdfCustomSizeCm) return 'a4';
        const CM_TO_PT = 28.3465;
        return [pdfCustomSizeCm.width * CM_TO_PT, pdfCustomSizeCm.height * CM_TO_PT];
    }

    // مساعد للذكاء الاصطناعي: بيحلل شكل محتوى ملاحظة (طولها بالنسبة لعرضها، عدد الصور
    // واتجاهها أفقي/رأسي، وطول النص تقريبًا) من غير ما يعمل أي تصوير أو تصدير فعلي —
    // بس بيحط نسخة من المحتوى في عنصر مخفي بنفس عرض المحرر الحقيقي ويقيس ارتفاعها الطبيعي.
    // ده اللي بيخلي الذكاء الاصطناعي يقدر "يعرف" شكل الـ PDF هيبقى إيه تقريبًا قبل ما
    // يصدّره فعليًا، عشان يقترح مقاس مناسب (أو يغيّره) بدل ما يخمّن من غير بيانات.
    async function analyzeCurrentNoteShapeForPdf(noteIdentifier) {
        let page = null;
        if (noteIdentifier) {
            const needle = String(noteIdentifier).trim();
            page = notePages.find(p => p.id === needle || (p.title || '').trim() === needle);
        }
        if (!page) page = notePages.find(p => p.id === currentNoteId);
        if (!page) return null;

        const editorRef = document.getElementById('currentNoteContent');
        const refWidth = (editorRef && editorRef.clientWidth) || 600;

        const temp = document.createElement('div');
        temp.style.cssText = `position:fixed; top:0; left:-99999px; width:${refWidth}px; visibility:hidden; padding:16px; box-sizing:border-box;`;
        temp.innerHTML = page.content || '';
        document.body.appendChild(temp);

        const images = Array.from(temp.querySelectorAll('img'));
        // بنستنى كل صورة تخلص تحميل (أو نص ثانية كحد أقصى) عشان أبعادها الحقيقية تبقى
        // متاحة للقياس؛ من غير كده ممكن نقيس صور لسه في طور التحميل ونطلع بأبعاد غلط
        await Promise.all(images.map(img => {
            if (img.complete && img.naturalWidth) return Promise.resolve();
            return new Promise(resolve => {
                const done = () => resolve();
                img.addEventListener('load', done, { once: true });
                img.addEventListener('error', done, { once: true });
                setTimeout(done, 800);
            });
        }));

        const contentHeightPx = temp.scrollHeight || 1;
        const approxTextLength = (temp.innerText || '').trim().length;

        let landscapeImagesCount = 0, portraitImagesCount = 0, squareImagesCount = 0;
        images.forEach(img => {
            const w = img.naturalWidth || img.width || 0;
            const h = img.naturalHeight || img.height || 0;
            if (!w || !h) return;
            if (w > h * 1.1) landscapeImagesCount++;
            else if (h > w * 1.1) portraitImagesCount++;
            else squareImagesCount++;
        });

        document.body.removeChild(temp);

        const currentSize = pdfCustomSizeCm
            ? { widthCm: pdfCustomSizeCm.width, heightCm: pdfCustomSizeCm.height, isDefault: false }
            : { widthCm: 21, heightCm: 29.7, isDefault: true };

        return {
            noteTitle: page.title || 'بدون عنوان',
            contentWidthPx: refWidth,
            contentHeightPx: Math.round(contentHeightPx),
            // كل ما رقم النسبة ده كبر، يبقى المحتوى طويل جدًا بالنسبة لعرضه (هيحتاج صفحات
            // كتير أو مقاس مطاول)؛ لو قريب من 1 يبقى شكله أقرب للمربع
            heightToWidthRatio: +(contentHeightPx / refWidth).toFixed(2),
            imagesCount: images.length,
            landscapeImagesCount,
            portraitImagesCount,
            squareImagesCount,
            approxTextLength,
            currentPdfSize: currentSize
        };
    }

    // بيبني "jsPDF وهمي" بيسجّل كل استدعاء (addPage / setFillColor / rect / addImage) بدل
    // ما ينفذهم فعليًا على ملف PDF حقيقي — الهدف إننا نقدر نستخدم بالظبط نفس دالة التقسيم
    // الحقيقية (addCanvasAsPdfPages) اللي بتستخدم فعليًا وقت التصدير الحقيقي، من غير ما
    // ننسخ منطقها في مكان تاني، عشان "المعاينة" اللي بيشوفها الذكاء الاصطناعي تبقى مطابقة
    // 100% للـ PDF الحقيقي اللي هيتصدّر (بما فيه نفس القرارات في تصغير الصور والقطع بين
    // البلوكات ومنطق ملء الفراغات). الرسم الفعلي بيتأجل لحد ما addCanvasAsPdfPages تخلص
    // (هي sync بالكامل) عشان تحميل صور base64 كـ Image بيحتاج انتظار async.
    function createMockPdfRecorder(pageWidthPt, pageHeightPt) {
        const RENDER_SCALE = 2; // دقة إضافية عشان الصورة الناتجة تبقى واضحة للعين والموديل
        const pageOps = [[]]; // مصفوفة صفحات، كل صفحة فيها قائمة عمليات رسم بالترتيب
        let fillStyle = '#ffffff';

        return {
            internal: { pageSize: { getWidth: () => pageWidthPt, getHeight: () => pageHeightPt } },
            addPage: () => { pageOps.push([]); },
            setFillColor: (r, g, b) => { fillStyle = `rgb(${r},${g},${b})`; },
            rect: (x, y, w, h, style) => {
                if (style === 'F') pageOps[pageOps.length - 1].push({ kind: 'rect', fillStyle, x, y, w, h });
            },
            addImage: (dataUrl, format, x, y, w, h) => {
                pageOps[pageOps.length - 1].push({ kind: 'image', dataUrl, x, y, w, h });
            },
            // بعد ما addCanvasAsPdfPages تخلص تسجيل كل العمليات، الدالة دي بترسمهم فعليًا
            // على كانفاس حقيقي لكل صفحة وترجع أول maxPages صفحة كـ JPEG data URLs
            async renderPagesToDataUrls(maxPages) {
                const total = pageOps.length;
                const limit = Math.min(maxPages || total, total);
                const results = [];
                for (let i = 0; i < limit; i++) {
                    const c = document.createElement('canvas');
                    c.width = Math.max(1, Math.round(pageWidthPt * RENDER_SCALE));
                    c.height = Math.max(1, Math.round(pageHeightPt * RENDER_SCALE));
                    const ctx = c.getContext('2d');
                    for (const op of pageOps[i]) {
                        if (op.kind === 'rect') {
                            ctx.fillStyle = op.fillStyle;
                            ctx.fillRect(op.x * RENDER_SCALE, op.y * RENDER_SCALE, op.w * RENDER_SCALE, op.h * RENDER_SCALE);
                        } else if (op.kind === 'image') {
                            await new Promise(resolve => {
                                const img = new Image();
                                img.onload = () => {
                                    ctx.drawImage(img, op.x * RENDER_SCALE, op.y * RENDER_SCALE, op.w * RENDER_SCALE, op.h * RENDER_SCALE);
                                    resolve();
                                };
                                img.onerror = resolve;
                                img.src = op.dataUrl;
                            });
                        }
                    }
                    results.push(c.toDataURL('image/png')); // بدون ضغط
                }
                return { dataUrls: results, totalPages: total };
            }
        };
    }

    // مساعد للذكاء الاصطناعي: بيولّد صور معاينة حقيقية (زي ما هتظهر بالظبط في ملف الـ PDF
    // النهائي) لأول صفحات ملاحظة معينة، باستخدام نفس دالة التقسيم الحقيقية ونفس مقاس PDF
    // المضبوط حاليًا. ده اللي بيخلي الذكاء الاصطناعي "يشوف" الـ PDF فعليًا بعينه (صورة
    // حقيقية) بدل ما يحلل أرقام بس — فيقدر يلاحظ فراغات أو تكديس أو مشاكل شكل بصرية،
    // بالظبط زي ما المستخدم شايفها، ويقترح تعديل مبني على المعاينة الفعلية.
    async function previewPdfPagesAsImages(noteIdentifier, maxPages) {
        maxPages = Math.max(1, Math.min(maxPages || 2, 4)); // سقف 4 صور عشان الحمل يفضل معقول

        let page = null;
        if (noteIdentifier) {
            const needle = String(noteIdentifier).trim();
            page = notePages.find(p => p.id === needle || (p.title || '').trim() === needle);
        }
        if (!page) page = notePages.find(p => p.id === currentNoteId);
        if (!page) return null;

        const editorRef = document.getElementById('currentNoteContent');
        if (!editorRef) return null;

        const { canvas, breakpointsPx, imageRangesPx } = await captureNoteContentCanvas(page.content || '', editorRef);

        const format = getPdfPageFormat();
        let pageWidthPt, pageHeightPt;
        if (format === 'a4') {
            pageWidthPt = 21 * 28.3465;
            pageHeightPt = 29.7 * 28.3465;
        } else {
            pageWidthPt = format[0];
            pageHeightPt = format[1];
        }

        const mockPdf = createMockPdfRecorder(pageWidthPt, pageHeightPt);
        addCanvasAsPdfPages(mockPdf, canvas, breakpointsPx, true, imageRangesPx);
        const { dataUrls, totalPages } = await mockPdf.renderPagesToDataUrls(maxPages);

        return {
            noteTitle: page.title || 'بدون عنوان',
            totalPages,
            shownPages: dataUrls.length,
            pageSizeCm: format === 'a4'
                ? { width: 21, height: 29.7, isDefault: true }
                : { width: +(pageWidthPt / 28.3465).toFixed(2), height: +(pageHeightPt / 28.3465).toFixed(2), isDefault: false },
            images: dataUrls.map(url => ({ mimeType: 'image/png', data: url.split(',')[1] }))
        };
    }

    // بيحسب لون نص متباين تلقائيًا حسب سطوع لون الخلفية (خلفية غامقة → نص فاتح، والعكس)
    // عشان محتوى الـ PDF يفضل مقروء أيًا كان اللون اللي المستخدم أو الذكاء الاصطناعي اختاره
    function getContrastTextColor(hexColor) {
        let hex = (hexColor || '#ffffff').replace('#', '');
        if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
        const r = parseInt(hex.substr(0, 2), 16) || 0;
        const g = parseInt(hex.substr(2, 2), 16) || 0;
        const b = parseInt(hex.substr(4, 2), 16) || 0;
        const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        return luminance > 0.6 ? '#17110a' : '#f5f7fb';
    }

    // بيحوّل اسم لون (عربي أو إنجليزي) أو كود hex لكود hex صالح، وبيرجع null لو مش قادر يفهمه
    function resolveColorToHex(input) {
        const val = (input || '').trim().toLowerCase();
        if (!val) return null;
        const hexMatch = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(val);
        if (hexMatch) return '#' + (hexMatch[1].length === 3 ? hexMatch[1].split('').map(c => c + c).join('') : hexMatch[1]);
        const names = {
            'white': '#ffffff', 'أبيض': '#ffffff',
            'black': '#000000', 'أسود': '#000000',
            'blue': '#5b8def', 'أزرق': '#5b8def',
            'red': '#e05252', 'أحمر': '#e05252',
            'green': '#2fd18b', 'أخضر': '#2fd18b',
            'yellow': '#ffd166', 'أصفر': '#ffd166',
            'gray': '#c9ced9', 'grey': '#c9ced9', 'رمادي': '#c9ced9', 'رصاصي': '#c9ced9',
            'brown': '#a9754f', 'بني': '#a9754f',
            'pink': '#f4a3c1', 'وردي': '#f4a3c1', 'زهري': '#f4a3c1',
            'orange': '#ffa552', 'برتقالي': '#ffa552',
            'purple': '#b18aef', 'بنفسجي': '#b18aef', 'موف': '#b18aef',
            'cream': '#f7f1e3', 'بيج': '#f7f1e3', 'كريمي': '#f7f1e3',
            'navy': '#1c2a4a', 'كحلي': '#1c2a4a'
        };
        return names[val] || null;
    }

    // بيغيّر لون خلفية تصدير PDF ويحفظه محليًا، ومصدره ممكن يكون المستخدم (من الزرار) أو الذكاء الاصطناعي
    function setPdfBackgroundColor(color) {
        const hex = resolveColorToHex(color);
        if (!hex) return false;
        pdfBackgroundColor = hex;
        localStorage.setItem('app_pdf_bg_color', hex);
        const picker = document.getElementById('pdfBgColorPicker');
        if (picker) picker.value = hex;
        return true;
    }

    // ============ تحويلات hex <-> HSL، عشان الذكاء الاصطناعي يقدر يتحكم بحرية كاملة في
    // درجة اللون (Hue) والتشبع (Saturation) والإضاءة (Lightness) مش بس أسماء ألوان جاهزة ============
    function hexToHsl(hex) {
        const h = hex.replace('#', '');
        const r = parseInt(h.substring(0, 2), 16) / 255;
        const g = parseInt(h.substring(2, 4), 16) / 255;
        const b = parseInt(h.substring(4, 6), 16) / 255;
        const max = Math.max(r, g, b), min = Math.min(r, g, b);
        let hue = 0, sat = 0;
        const light = (max + min) / 2;
        const d = max - min;
        if (d !== 0) {
            sat = light > 0.5 ? d / (2 - max - min) : d / (max + min);
            switch (max) {
                case r: hue = ((g - b) / d + (g < b ? 6 : 0)); break;
                case g: hue = ((b - r) / d + 2); break;
                case b: hue = ((r - g) / d + 4); break;
            }
            hue *= 60;
        }
        return { h: Math.round(hue), s: Math.round(sat * 100), l: Math.round(light * 100) };
    }

    function hslToHex(h, s, l) {
        h = ((h % 360) + 360) % 360;
        s = Math.max(0, Math.min(100, s)) / 100;
        l = Math.max(0, Math.min(100, l)) / 100;
        const c = (1 - Math.abs(2 * l - 1)) * s;
        const x = c * (1 - Math.abs((h / 60) % 2 - 1));
        const m = l - c / 2;
        let r = 0, g = 0, b = 0;
        if (h < 60) { r = c; g = x; b = 0; }
        else if (h < 120) { r = x; g = c; b = 0; }
        else if (h < 180) { r = 0; g = c; b = x; }
        else if (h < 240) { r = 0; g = x; b = c; }
        else if (h < 300) { r = x; g = 0; b = c; }
        else { r = c; g = 0; b = x; }
        const toHex = v => Math.round((v + m) * 255).toString(16).padStart(2, '0');
        return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
    }

    function formatDoc(cmd, value = null) {
        if (value) { document.execCommand(cmd, false, value); } 
        else { document.execCommand(cmd); }
        document.getElementById('currentNoteContent').focus();
        saveCurrentNoteData();
    }

    