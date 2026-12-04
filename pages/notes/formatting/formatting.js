/* pages/notes/formatting/formatting.js — تنسيق حجم/لون/نوع الخط عبر DOM Range مباشرة (بديل عن execCommand الذي يستخدم وسم <font> قديم مشترك بين الحجم و */
// ============ تنسيق حجم/لون/نوع الخط عبر DOM Range مباشرة ============
    // (بديل عن execCommand الذي يستخدم وسم <font> قديم مشترك بين الحجم واللون
    //  فيؤدي لمسح أحدهما للآخر؛ هنا كل خاصية تُطبَّق بشكل مستقل عبر span بخصائص CSS)
    let lastNoteRange = null;       // آخر تحديد فعلي (نص متحدد) داخل المحرر
    let lastCaretRange = null;      // آخر موضع لمؤشر الكتابة (سواء فيه تحديد أو لا)
    let hasCurrentSelection = false; // هل فيه نص متحدد فعليًا دلوقتي (وقت آخر فحص)

    // "القلم الثابت": التنسيق اللي هيتطبق تلقائيًا على أي نص جديد يتكتب
    // من غير ما المستخدم يحتاج يحدد نص كل مرة، لحد ما يغيّره تاني بنفسه
    let stickyStyle = { color: null, fontSize: null, fontFamily: null };
    let stickyAnchor = null; // العنصر (span) اللي المؤشر شغال جواه دلوقتي بنفس تنسيق القلم الثابت

    function saveNoteSelection() {
        cleanupEmptyStickyAnchor();

        const sel = window.getSelection();
        if (!sel || sel.rangeCount === 0) return;
        const range = sel.getRangeAt(0);
        const editor = document.getElementById('currentNoteContent');
        if (!editor || !editor.contains(range.commonAncestorContainer)) return;

        lastCaretRange = range.cloneRange();
        hasCurrentSelection = !sel.isCollapsed;
        if (hasCurrentSelection) {
            lastNoteRange = range.cloneRange();
        }
    }

    // بيشيل أي span فاضي كان اتعمل كـ"مرساة" للقلم الثابت لو المؤشر اتحرك منه من غير ما يتكتب فيه حاجة
    function cleanupEmptyStickyAnchor() {
        if (!stickyAnchor || !stickyAnchor.isConnected) { stickyAnchor = null; return; }
        if (stickyAnchor.textContent !== '\u200B') return;

        const sel = window.getSelection();
        let insideAnchor = false;
        if (sel && sel.rangeCount > 0) {
            let node = sel.getRangeAt(0).startContainer;
            while (node) {
                if (node === stickyAnchor) { insideAnchor = true; break; }
                node = node.parentNode;
            }
        }
        if (!insideAnchor) {
            stickyAnchor.remove();
            stickyAnchor = null;
        }
    }

    // بيرجع القيمة بعد ما المتصفح ينسّقها، عشان مقارنتها لاحقًا تكون دقيقة
    function normalizeStyleValue(cssProp, value) {
        const tmp = document.createElement('span');
        tmp.style[cssProp] = value;
        return tmp.style[cssProp];
    }

    function hasStickyStyle() {
        return !!(stickyStyle.color || stickyStyle.fontSize || stickyStyle.fontFamily);
    }

    function spanMatchesSticky(el) {
        if (!el || el.nodeType !== 1) return false;
        if (stickyStyle.color && el.style.color !== stickyStyle.color) return false;
        if (stickyStyle.fontSize && el.style.fontSize !== stickyStyle.fontSize) return false;
        if (stickyStyle.fontFamily && el.style.fontFamily !== stickyStyle.fontFamily) return false;
        return true;
    }

    // بيتأكد إن المؤشر واقف جوه عنصر بنفس تنسيق "القلم الثابت"، وإن ملقاش بيعمل واحد جديد
    function ensureStickyAnchorAtCaret(force) {
        if (!hasStickyStyle()) return;
        const editor = document.getElementById('currentNoteContent');
        const sel = window.getSelection();
        if (!editor || !sel || sel.rangeCount === 0 || !sel.isCollapsed) return;
        const range = sel.getRangeAt(0);
        if (!editor.contains(range.startContainer)) return;

        if (!force) {
            let node = range.startContainer;
            if (node.nodeType === 3) node = node.parentNode;
            if (node && node !== editor && spanMatchesSticky(node)) {
                stickyAnchor = node;
                return;
            }
        }

        const span = document.createElement('span');
        if (stickyStyle.color) span.style.color = stickyStyle.color;
        if (stickyStyle.fontSize) span.style.fontSize = stickyStyle.fontSize;
        if (stickyStyle.fontFamily) span.style.fontFamily = stickyStyle.fontFamily;
        span.appendChild(document.createTextNode('\u200B'));

        try {
            range.insertNode(span);
        } catch (e) {
            return;
        }

        const newRange = document.createRange();
        newRange.setStart(span.firstChild, 1);
        newRange.collapse(true);
        sel.removeAllRanges();
        sel.addRange(newRange);

        lastCaretRange = newRange.cloneRange();
        stickyAnchor = span;
    }

    // بيتنفّذ قبل ما أي حرف يتكتب فعليًا، عشان يجهّز مكان الكتابة بنفس تنسيق القلم الثابت
    function handleNoteBeforeInput(e) {
        if (!hasStickyStyle()) return;
        const type = e.inputType || '';
        if (type.indexOf('insert') === 0 && type !== 'insertFromPaste' && type !== 'insertFromDrop') {
            ensureStickyAnchorAtCaret(false);
        }
    }

    function applyInlineStyle(cssProp, cssValue) {
        const editor = document.getElementById('currentNoteContent');
        if (!editor || !lastNoteRange || lastNoteRange.collapsed) {
            return;
        }

        const range = lastNoteRange.cloneRange();
        const span = document.createElement('span');
        span.style[cssProp] = cssValue;

        try {
            const content = range.extractContents();
            span.appendChild(content);
            range.insertNode(span);
        } catch (e) {
            return;
        }

        // تحديث النطاق المحفوظ ليشير لنفس النص المنسّق حديثًا،
        // فيسمح بتطبيق تنسيق آخر (لون بعد حجم مثلاً) دون الحاجة لإعادة التحديد
        const newRange = document.createRange();
        newRange.selectNodeContents(span);
        lastNoteRange = newRange.cloneRange();

        // المؤشر المرئي نفسه بيتحط في نهاية النص المنسّق (مش هيفضل محدد بالكامل)
        // عشان لو المستخدم كمل كتابة عادي على طول من غير ما يدوس زرار تنسيق تاني
        const caretRange = document.createRange();
        caretRange.selectNodeContents(span);
        caretRange.collapse(false);

        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(caretRange);
        lastCaretRange = caretRange.cloneRange();
        hasCurrentSelection = false;

        saveCurrentNoteData();
    }

    // الدالة الموحّدة اللي بتطبّق أي خاصية تنسيق (لون / حجم / نوع خط)
    // - لو فيه نص متحدد: بتنسّقه هو نفسه
    // - لو مفيش تحديد: بتضبط "القلم الثابت" عشان يتطبق تلقائيًا على أي نص جديد يتكتب بعد كده
    function applyNoteStyle(cssProp, value) {
        if (!value) return;
        const editor = document.getElementById('currentNoteContent');
        if (!editor) return;

        const normalizedValue = normalizeStyleValue(cssProp, value);
        stickyStyle[cssProp] = normalizedValue;
        stickyAnchor = null;

        if (hasCurrentSelection && lastNoteRange && !lastNoteRange.collapsed) {
            applyInlineStyle(cssProp, normalizedValue);
            ensureStickyAnchorAtCaret(true);
        } else {
            const editorHadFocus = document.activeElement === editor;
            editor.focus();
            const sel = window.getSelection();
            let restored = false;
            if (lastCaretRange) {
                try {
                    sel.removeAllRanges();
                    sel.addRange(lastCaretRange.cloneRange());
                    restored = true;
                } catch (e) { restored = false; }
            }
            if (restored) {
                ensureStickyAnchorAtCaret(true);
            }
            showToast('تم ضبط التنسيق، هيتطبق تلقائيًا على أي نص جديد تكتبه ✍️');
        }

        saveCurrentNoteData();
    }

    function setNoteFontFamily(value) {
        if (!value) return;
        applyNoteStyle('fontFamily', value);
    }

    // بيتعامل مع اختيار نوع الخط من القائمة، وبيفتح رافع الملفات لو المستخدم اختار "رفع خط مخصص"
    function handleFontFamilyChange(selectEl) {
        const value = selectEl.value;
        if (value === '__upload__') {
            document.getElementById('customFontFileInput').click();
            selectEl.selectedIndex = 0;
            return;
        }
        setNoteFontFamily(value);
        selectEl.selectedIndex = 0;
    }

    // بيرفع ملف خط (ttf/otf/woff/woff2) من جهاز المستخدم ويضيفه كخط مخصص قابل للاستخدام فورًا
    function uploadCustomFont(inputEl) {
        const file = inputEl.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = async function(e) {
            try {
                const fontName = 'Custom-' + file.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '') || ('CustomFont' + Date.now());
                const fontFace = new FontFace(fontName, e.target.result);
                await fontFace.load();
                document.fonts.add(fontFace);
                applyNoteStyle('fontFamily', fontName);
                const select = document.getElementById('noteFontFamilySelect');
                if (select && !select.querySelector(`option[value="${fontName}"]`)) {
                    const opt = document.createElement('option');
                    opt.value = fontName;
                    opt.textContent = '🔤 ' + file.name;
                    select.insertBefore(opt, select.querySelector('option[value="__upload__"]'));
                }
                showToast('تم رفع الخط وتطبيقه بنجاح 🔤');
            } catch (err) {
                showToast('حصلت مشكلة في تحميل ملف الخط ⚠️');
            }
        };
        reader.readAsArrayBuffer(file);
        inputEl.value = '';
    }

    function setNoteFontSize(px) {
        const sizeValueEl = document.getElementById('noteFontSizeValue');
        if (sizeValueEl) sizeValueEl.textContent = px;
        applyNoteStyle('fontSize', px + 'px');
    }

    function setNoteFontColor(color) {
        applyNoteStyle('color', color);
    }

    // إدراج صورة داخل الملاحظة الحالية (تُحوَّل إلى base64 وتُحفظ مع محتوى الصفحة)
    let selectedNoteImage = null;

    function handleEditorClick(event) {
        if (event.target.tagName === 'IMG') {
            selectNoteImage(event.target);
        } else {
            deselectNoteImage();
        }
    }

    function selectNoteImage(img) {
        if (selectedNoteImage) selectedNoteImage.classList.remove('selected-note-img');
        selectedNoteImage = img;
        selectedNoteImage.classList.add('selected-note-img');

        const control = document.getElementById('imageSizeControl');
        const slider = document.getElementById('imageSizeSlider');
        const valueLabel = document.getElementById('imageSizeValue');
        if (!control || !slider) return;

        // حساب النسبة الحالية للصورة بالنسبة لعرض المحرر
        const editor = document.getElementById('currentNoteContent');
        const editorWidth = editor.clientWidth || 1;
        let currentPercent = Math.round((img.getBoundingClientRect().width / editorWidth) * 100);
        if (!currentPercent || currentPercent > 100) currentPercent = 100;

        slider.value = currentPercent;
        valueLabel.textContent = currentPercent + '%';
        control.style.display = 'flex';

        // نعرض المقاس الحالي بالبكسل (عرض وارتفاع) عشان المستخدم يقدر يعدّله يدويًا
        const wInput = document.getElementById('imageWidthPxInput');
        const hInput = document.getElementById('imageHeightPxInput');
        const imgRect = img.getBoundingClientRect();
        if (wInput) wInput.value = Math.round(imgRect.width) || '';
        if (hInput) hInput.value = Math.round(imgRect.height) || '';

        // نعرض إعدادات البرواز الحالية (لون/سُمك/استدارة) لو موجودة على الصورة أصلًا
        const borderColorInput = document.getElementById('imageBorderColorPicker');
        const borderWidthInput = document.getElementById('imageBorderWidthSlider');
        const borderRadiusInput = document.getElementById('imageBorderRadiusSlider');
        const computed = window.getComputedStyle(img);
        if (borderWidthInput) {
            const bw = parseInt(img.style.borderWidth || computed.borderTopWidth, 10) || 0;
            borderWidthInput.value = Math.min(12, bw);
        }
        if (borderColorInput && img.style.borderColor) {
            const hex = cssColorToHex(img.style.borderColor);
            if (hex) borderColorInput.value = hex;
        }
        if (borderRadiusInput) {
            const br = parseInt(img.style.borderRadius || computed.borderTopLeftRadius, 10);
            borderRadiusInput.value = isNaN(br) ? 8 : Math.min(50, br);
        }
    }

    // بيحوّل أي صيغة لون CSS (rgb()/rgba()/اسم لون) لكود hex — مستخدم عشان نعرض لون
    // برواز الصورة المحفوظ في دايرة اختيار اللون (اللي بتقبل hex بس)
    function cssColorToHex(cssColor) {
        if (!cssColor) return null;
        if (/^#[0-9a-f]{6}$/i.test(cssColor)) return cssColor;
        const m = cssColor.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
        if (!m) return null;
        const toHex = n => Math.max(0, Math.min(255, parseInt(n, 10))).toString(16).padStart(2, '0');
        return '#' + toHex(m[1]) + toHex(m[2]) + toHex(m[3]);
    }

    function deselectNoteImage() {
        if (selectedNoteImage) selectedNoteImage.classList.remove('selected-note-img');
        selectedNoteImage = null;
        const control = document.getElementById('imageSizeControl');
        if (control) control.style.display = 'none';
    }

    function resizeSelectedImage(percent) {
        if (!selectedNoteImage) return;
        selectedNoteImage.style.width = percent + '%';
        selectedNoteImage.style.height = 'auto';
        const valueLabel = document.getElementById('imageSizeValue');
        if (valueLabel) valueLabel.textContent = percent + '%';
        saveCurrentNoteData();
    }

    // بتطبّق مقاس بالبكسل بالظبط (عرض وارتفاع مستقلين عن بعض) بدل النسبة المئوية بس —
    // لو المستخدم حدد قيمة واحدة بس (عرض أو ارتفاع)، بنسيب التانية auto عشان الصورة
    // متتمططش أو تتشوّه
    function applyExactImageSize() {
        if (!selectedNoteImage) return;
        const wInput = document.getElementById('imageWidthPxInput');
        const hInput = document.getElementById('imageHeightPxInput');
        const w = parseInt(wInput && wInput.value, 10);
        const h = parseInt(hInput && hInput.value, 10);
        if (!(w > 0) && !(h > 0)) {
            showToast('اكتب عرض أو ارتفاع صحيح بالبكسل');
            return;
        }
        selectedNoteImage.style.width = (w > 0) ? (w + 'px') : 'auto';
        selectedNoteImage.style.height = (h > 0) ? (h + 'px') : 'auto';

        // نحدّث سلايدر النسبة المئوية كمان عشان يفضل متزامن مع المقاس الجديد
        const slider = document.getElementById('imageSizeSlider');
        const valueLabel = document.getElementById('imageSizeValue');
        const editor = document.getElementById('currentNoteContent');
        if (slider && valueLabel && editor) {
            const editorWidth = editor.clientWidth || 1;
            let currentPercent = Math.round((selectedNoteImage.getBoundingClientRect().width / editorWidth) * 100);
            if (currentPercent) {
                currentPercent = Math.max(10, Math.min(100, currentPercent));
                slider.value = currentPercent;
                valueLabel.textContent = currentPercent + '%';
            }
        }
        saveCurrentNoteData();
    }

    // ============ برواز الصورة (لون/سُمك/استدارة) — يدوي من اللوحة أو بالكامل من الذكاء الاصطناعي ============
    function setSelectedImageBorderColor(color) {
        if (!selectedNoteImage) return;
        const hex = resolveAiRawColorToHex(color) || color;
        if (!/^#[0-9a-f]{6}$/i.test(hex)) return;
        selectedNoteImage.style.borderColor = hex;
        selectedNoteImage.style.borderStyle = 'solid';
        if (!selectedNoteImage.style.borderWidth || selectedNoteImage.style.borderWidth === '0px') {
            selectedNoteImage.style.borderWidth = '3px';
            const widthInput = document.getElementById('imageBorderWidthSlider');
            if (widthInput) widthInput.value = 3;
        }
        const colorInput = document.getElementById('imageBorderColorPicker');
        if (colorInput) colorInput.value = hex;
        saveCurrentNoteData();
    }

    function setSelectedImageBorderWidth(px) {
        if (!selectedNoteImage) return;
        const w = Math.max(0, Math.min(12, parseInt(px, 10) || 0));
        if (w === 0) {
            selectedNoteImage.style.borderWidth = '0';
            selectedNoteImage.style.borderStyle = 'none';
        } else {
            selectedNoteImage.style.borderWidth = w + 'px';
            selectedNoteImage.style.borderStyle = 'solid';
            if (!selectedNoteImage.style.borderColor) {
                const colorInput = document.getElementById('imageBorderColorPicker');
                selectedNoteImage.style.borderColor = (colorInput && colorInput.value) || '#ffb020';
            }
        }
        saveCurrentNoteData();
    }

    function setSelectedImageBorderRadius(px) {
        if (!selectedNoteImage) return;
        const r = Math.max(0, Math.min(50, parseInt(px, 10) || 0));
        selectedNoteImage.style.borderRadius = r + 'px';
        saveCurrentNoteData();
    }

    function removeSelectedImageBorder() {
        if (!selectedNoteImage) return;
        selectedNoteImage.style.borderWidth = '0';
        selectedNoteImage.style.borderStyle = 'none';
        selectedNoteImage.style.borderColor = '';
        const widthInput = document.getElementById('imageBorderWidthSlider');
        if (widthInput) widthInput.value = 0;
        saveCurrentNoteData();
        showToast('تم إزالة البرواز 🚫');
    }
    function deleteSelectedNoteImage() {
        if (!selectedNoteImage) return;
        const img = selectedNoteImage;
        deselectNoteImage();
        if (img.parentNode) img.parentNode.removeChild(img);
        saveCurrentNoteData();
        showToast('تم حذف الصورة 🗑️');
    }

    function alignSelectedImage(align) {
        if (!selectedNoteImage) return;
        const img = selectedNoteImage;
        img.style.float = 'none';
        img.style.marginLeft = '';
        img.style.marginRight = '';
        img.style.display = 'block';

        // لو الصورة مالية عرض الفقرة تقريبًا بالكامل (الحالة الافتراضية لأي صورة
        // متضافة جديدة من غير تصغير يدوي)، زرار "يمين"/"يسار" (float) مش هيبان له أي
        // تأثير بصري لأن عنصر بعرض 100% شكله واحد سواء اتعمله float يمين أو شمال.
        // فبنقلل عرضها تلقائيًا لـ 50% في الحالة دي بس، عشان المحاذاة تبقى محسوسة
        // فعلاً على الشاشة، من غير ما نلمس المقاس لو المستخدم أصلاً صغّرها بنفسه قبل كده
        if (align === 'left' || align === 'right') {
            const editor = document.getElementById('currentNoteContent');
            const editorWidth = (editor && editor.clientWidth) || 0;
            const currentWidthPx = img.getBoundingClientRect().width;
            const currentPercent = editorWidth ? (currentWidthPx / editorWidth) * 100 : 100;
            if (currentPercent >= 90) {
                img.style.width = '50%';
                img.style.height = 'auto';
                const slider = document.getElementById('imageSizeSlider');
                const valueLabel = document.getElementById('imageSizeValue');
                if (slider) slider.value = 50;
                if (valueLabel) valueLabel.textContent = '50%';
            }
        }

        if (align === 'left') {
            img.style.float = 'left';
            img.style.marginLeft = '0';
            img.style.marginRight = '10px';
        } else if (align === 'right') {
            img.style.float = 'right';
            img.style.marginRight = '0';
            img.style.marginLeft = '10px';
        } else {
            img.style.marginLeft = 'auto';
            img.style.marginRight = 'auto';
        }
        saveCurrentNoteData();
    }

    function moveSelectedImage(direction) {
        if (!selectedNoteImage) return;
        const img = selectedNoteImage;
        const editor = document.getElementById('currentNoteContent');
        if (!editor) return;
        const parent = img.parentNode;
        if (!parent) return;

        // مساعد: بيتخطى علامات <br> والعناصر/النصوص الفاضية عشان يلاقي "الجار" الحقيقي
        // اللي عنده محتوى فعلي (سطر نص حقيقي)، مش مجرد علامة فاصل سطر. من غير كده، تبديل
        // مكان الصورة مع <br> بجانبها مباشرة مش بيغيّر أي حاجة مرئية على الشاشة خالص —
        // وده اللي كان بيدي إحساس "الزرار مش شغال" مع ملاحظات مكتوبة كنص متواصل بأسطر
        // مفصولة بـ <br> بس (شائع جدًا في متصفحات الموبايل) بدل عناصر <div> منفصلة لكل سطر
        function isMeaningful(node) {
            if (!node) return false;
            if (node.nodeType === 3) return !!node.textContent.trim();
            if (node.nodeType === 1) {
                if (node.tagName === 'BR') return false;
                if (node.tagName === 'IMG') return true;
                return !!(node.textContent && node.textContent.trim()) || !!node.querySelector('img');
            }
            return false;
        }

        function findMeaningfulSibling(node, dir) {
            let cur = dir === 'up' ? node.previousSibling : node.nextSibling;
            while (cur && !isMeaningful(cur)) {
                cur = dir === 'up' ? cur.previousSibling : cur.nextSibling;
            }
            return cur;
        }

        // أول محاولة: لو جوه نفس الأب فيه "سطر" حقيقي (نص أو عنصر فيه محتوى) قبل أو
        // بعد الصورة مباشرة (حتى لو مفصول عنها بـ <br>)، بنستبدل الصورة معاه بالظبط —
        // ده بيدّي تحريك دقيق سطر بسطر جوه نفس الفقرة، بالظبط زي ما المستخدم متوقع من
        // صورة متكتبة وسط نص عادي
        const target = findMeaningfulSibling(img, direction);
        if (target) {
            if (direction === 'up') {
                parent.insertBefore(img, target);
            } else {
                parent.insertBefore(target, img);
            }
            saveCurrentNoteData();
            return;
        }

        // لو مفيش سطر حقيقي جنبها جوه نفس الأب (يعني هي في أول/آخر فقرتها)، بندوّر على
        // أقرب "بلوك" أب للصورة يكون ابن مباشر للمحرر، ونحرك البلوك ده بالكامل مع اللي
        // جنبه (فقرة تانية كاملة)، عشان الحركة تفضل محسوسة حتى لما تبقى في حافة فقرتها
        let block = img;
        while (block.parentNode && block.parentNode !== editor) block = block.parentNode;
        if (block.parentNode !== editor) { showToast('تعذر تحريك الصورة'); return; }

        const blockTarget = findMeaningfulSibling(block, direction);
        if (!blockTarget) {
            showToast(direction === 'up' ? 'الصورة في أول الملاحظة بالفعل' : 'الصورة في آخر الملاحظة بالفعل');
            return;
        }
        if (direction === 'up') {
            editor.insertBefore(block, blockTarget);
        } else {
            editor.insertBefore(blockTarget, block);
        }
        saveCurrentNoteData();
    }

    function insertNoteImage(input) {
        const file = input.files && input.files[0];
        if (!file) return;

        if (!file.type.startsWith('image/')) {
            showToast('من فضلك اختر ملف صورة صالح');
            input.value = '';
            return;
        }

        // حد أقصى تقريبي 4MB لتفادي تضخم localStorage
        if (file.size > 4 * 1024 * 1024) {
            showToast('حجم الصورة كبير جدًا (الحد الأقصى 4MB)');
            input.value = '';
            return;
        }

        const reader = new FileReader();
        reader.onload = function (e) {
            const editor = document.getElementById('currentNoteContent');
            editor.focus();

            // بندرج الصورة يدويًا عن طريق Range API بدل execCommand('insertImage', ...):
            // execCommand بيفشل بصمت في متصفحات موبايل كتير لما الـ base64 يبقى طويل
            // (زي صور الكاميرا الحقيقية اللي ممكن توصل لميجابايتات)، فكانت الصورة أحيانًا
            // مش بتتحط في الملاحظة أصلًا من غير أي رسالة خطأ ظاهرة للمستخدم
            const img = document.createElement('img');
            img.src = e.target.result;

            let inserted = false;
            const sel = window.getSelection();
            if (sel && sel.rangeCount > 0) {
                const range = sel.getRangeAt(0);
                if (editor.contains(range.commonAncestorContainer)) {
                    range.deleteContents();
                    range.insertNode(img);
                    range.setStartAfter(img);
                    range.setEndAfter(img);
                    sel.removeAllRanges();
                    sel.addRange(range);
                    inserted = true;
                }
            }
            if (!inserted) {
                editor.appendChild(img);
            }

            saveCurrentNoteData();
            input.value = '';
        };
        reader.onerror = function () {
            showToast('تعذر تحميل الصورة');
            input.value = '';
        };
        reader.readAsDataURL(file);
    }

    