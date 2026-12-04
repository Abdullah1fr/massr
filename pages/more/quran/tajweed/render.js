/* pages/more/quran/tajweed/render.js — "مسبحة الأجزاء": ميدالية الجزء — حلقة من ٣٠ خرزة (خرزة لكل جزء) الخرز من ١ لحد رقم الجزء الحالي بيتنور بالدهبي */
// ===== "مسبحة الأجزاء": ميدالية الجزء — حلقة من ٣٠ خرزة (خرزة لكل جزء) =====
    // الخرز من ١ لحد رقم الجزء الحالي بيتنور بالدهبي، والخرزة بتاعة الجزء الحالي أكبر وبتلمع، والباقي خافت.
    // يعني الشارة بتقولك "وصلت فين من القرآن" بنظرة. لونها بنفسجي/نيلي ودهبي — مختلفة عن رقم الآية (أخضر بتاج)
    // وعن ربع الحزب (نجمة خضرا بنقط صفرا).
    let quranJuzGoldIdSeq = 0;
    function quranJuzMedallionSvg(numArabic) {
        const juz = Math.max(1, Math.min(30, Number(String(numArabic).replace(/[٠-٩]/g, c => '٠١٢٣٤٥٦٧٨٩'.indexOf(c))) || 1));
        const gid = 'jg' + (quranJuzGoldIdSeq++);
        const cx = 50, cy = 50, R = 44;
        let beads = '';
        for (let i = 1; i <= 30; i++) {
            const ang = (i - 1) * 12 * Math.PI / 180; // ٣٠ خرزة × ١٢° = دايرة كاملة، من فوق مع عقارب الساعة
            const x = (cx + R * Math.sin(ang)).toFixed(2);
            const y = (cy - R * Math.cos(ang)).toFixed(2);
            if (i === juz) {
                beads += `<circle cx="${x}" cy="${y}" r="6.4" fill="#fff0ad" opacity="0.35"/><circle cx="${x}" cy="${y}" r="4.6" fill="#fff6c8" stroke="#c6a04a" stroke-width="1"/>`;
            } else if (i < juz) {
                beads += `<circle cx="${x}" cy="${y}" r="2.9" fill="#e5c36b"/>`;
            } else {
                beads += `<circle cx="${x}" cy="${y}" r="2.3" fill="#8a7bb5" opacity="0.45"/>`;
            }
        }
        const fs = numArabic.length > 1 ? 25 : 30;
        return `
        <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <radialGradient id="${gid}" cx="50%" cy="38%" r="70%">
              <stop offset="0" stop-color="#5b3fa8"/><stop offset="1" stop-color="#1e1650"/>
            </radialGradient>
          </defs>
          <circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#c6a04a" stroke-width="0.6" opacity="0.5"/>
          ${beads}
          <circle cx="${cx}" cy="${cy}" r="35" fill="url(#${gid})" stroke="#e5c36b" stroke-width="1.6"/>
          <circle cx="${cx}" cy="${cy}" r="31" fill="none" stroke="#e5c36b" stroke-width="0.6" stroke-dasharray="1.5 2.2"/>
          <!-- مصحف مفتوح صغير فوق الرقم -->
          <g fill="#f4dc8a" stroke="#c6a04a" stroke-width="0.5" stroke-linejoin="round">
            <path d="M50 31.5 C45 29 39.5 29 35 30.5 L35 40 C39.5 38.6 45 38.8 50 41.2 Z"/>
            <path d="M50 31.5 C55 29 60.5 29 65 30.5 L65 40 C60.5 38.6 55 38.8 50 41.2 Z"/>
          </g>
          <text x="${cx}" y="62" dominant-baseline="central" text-anchor="middle" direction="ltr" font-family="Amiri, Noto Naskh Arabic, serif" font-size="${fs}" font-weight="700" fill="#fff0ad">${numArabic}</text>
        </svg>`;
    }

    // بيبني شارة رقم الآية — ميدالية دائرية (إطار ذهبي + حلقة خضراء غامقة + قلب كريمي) مع تاج زخرفي علوي
    // وزخرفة أوراق متعامدة سفلية بمعينة ذهبية في النص، مطابقة بالميلي للشكل المرفق
    function quranAyahSealSvg(numArabic) {
        const fontSize = numArabic.length > 2 ? 16 : (numArabic.length > 1 ? 21 : 25);
        const GOLD = '#c6a04a';
        const GREEN = '#1c4a3d';
        const CREAM = '#faf3e2';
        return `
        <svg viewBox="0 0 100 100" class="quran-ayah-seal-svg" xmlns="http://www.w3.org/2000/svg">
            <!-- الحلقة الخارجية: ذهبي ثم أخضر غامق ثم ذهبي رفيع ثم القلب الكريمي -->
            <circle cx="50" cy="50" r="47.5" fill="${GOLD}"/>
            <circle cx="50" cy="50" r="44.3" fill="${GREEN}"/>
            <circle cx="50" cy="50" r="40.2" fill="${GOLD}"/>
            <circle cx="50" cy="50" r="38.4" fill="${CREAM}"/>
            <circle cx="50" cy="50" r="34.4" fill="none" stroke="${GOLD}" stroke-width="0.9"/>

            <!-- نقط ذهبية صغيرة يمين ويسار على الحلقة -->
            <circle cx="10.3" cy="63.2" r="2.3" fill="${GOLD}"/>
            <circle cx="89.7" cy="63.2" r="2.3" fill="${GOLD}"/>
            <!-- خطان رفيعان منحنيان يمين ويسار العدد -->
            <path d="M25.5,57 C21,62 21,68 25.5,73" fill="none" stroke="${GOLD}" stroke-width="1"/>
            <path d="M74.5,57 C79,62 79,68 74.5,73" fill="none" stroke="${GOLD}" stroke-width="1"/>

            <!-- التاج الزخرفي العلوي: قوس مدبب بذهبي مع ورقة خضراء صغيرة ونقطتين -->
            <path d="M31,17.5 C34.5,8 41,5 50,-4.5 C59,5 65.5,8 69,17.5" fill="none" stroke="${GOLD}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M50,-2 C46.5,3.5 46.5,10 50,15.5 C53.5,10 53.5,3.5 50,-2 Z" fill="${GREEN}"/>
            <circle cx="38.5" cy="16.5" r="2" fill="${GOLD}"/>
            <circle cx="61.5" cy="16.5" r="2" fill="${GOLD}"/>

            <!-- الزخرفة السفلية: ورقتان خضراوان متقابلتان بحد ذهبي، وورقة ذهبية صغيرة صاعدة، ومعينة ذهبية أسفل المنتصف -->
            <path d="M50,88 C38,86 27,87 15,80 C21,92 33,98.5 49,96.5 C48,93.5 48.5,90.5 50,88 Z" fill="${GREEN}" stroke="${GOLD}" stroke-width="1.1" stroke-linejoin="round"/>
            <path d="M50,88 C62,86 73,87 85,80 C79,92 67,98.5 51,96.5 C52,93.5 51.5,90.5 50,88 Z" fill="${GREEN}" stroke="${GOLD}" stroke-width="1.1" stroke-linejoin="round"/>
            <path d="M50,79.5 C47,84.5 47,89.5 50,94 C53,89.5 53,84.5 50,79.5 Z" fill="${GOLD}"/>
            <path d="M50,97 L53.4,101 L50,105.5 L46.6,101 Z" fill="${GOLD}"/>

            <text x="50" y="52.5" dominant-baseline="central" text-anchor="middle" direction="rtl" font-size="${fontSize}" font-weight="700" fill="${GREEN}" font-family="'Amiri','Noto Naskh Arabic','Traditional Arabic',serif">${numArabic}</text>
        </svg>`;
    }

    // بيحوّل اسم حكم التجويد الجاي من الـ API لواحد من الأحكام الخمسة المعروضة في الشريط
    // (أي حكم تاني مش من الخمسة دي — زي المدود والهمزة وغيرها — بيتعرض عادي من غير لون)
    function quranMapTajweedClass(cls) {
        if (/^qalqalah/i.test(cls)) return 'tw-qalqalah';
        if (/^iqlab/i.test(cls)) return 'tw-iqlab';
        // إدغام بغير غنة: لام/راء (no/wo_ghunnah) + المتقاربين + المتجانسين → برتقالي. باقي الإدغام (بغنة وشفوي) يفضل بلونه
        if (/^idgham_(no|wo)_ghunnah/i.test(cls) || /^idgham_mutaqaribayn/i.test(cls) || /^idgham_mutajanisayn/i.test(cls)) return 'tw-idgham-ng';
        if (/^idgham/i.test(cls)) return 'tw-idgham';
        if (/^ikha?fa/i.test(cls)) return 'tw-ikhfa';
        if (/^ghunnah/i.test(cls)) return 'tw-ghunnah';
        // المدود (أكواد المصدر: n طبيعي، p جائز، o واجب، m لازم) — بتتلوّن بس لو زرار «تلوين المدود» شغّال
        if (/^madda?_normal/i.test(cls)) return 'tw-madd-n';
        if (/^madda?_permissible/i.test(cls)) return 'tw-madd-p';
        if (/^madda?_obligatory/i.test(cls)) return 'tw-madd-o';
        if (/^madda?_necessary/i.test(cls)) return 'tw-madd-m';
        return null;
    }

    // بيحوّل صيغة الأقواس بتاعة بيانات تجويد Al Quran Cloud (edition: quran-tajweed، رواية حفص عن عاصم)
    // زي [h:9421[ٱ] أو [l[ل] لنفس صيغة <tajweed class=...>...</tajweed> اللي quranParseTajweedHtml تحت بتفهمها،
    // عشان نعيد استخدام نفس منطق التلوين والأحكام الخمسة الموجود من غير ما نلمس حاجة تانية في الكود
    function quranConvertBracketTajweedToTag(raw) {
        if (!raw) return raw;
        // بنلفّ بـ <tajweed> بس الأحكام الخمسة اللي فعلاً بتتلوّن في التطبيق (شوف quranMapTajweedClass تحت).
        // أي حكم تاني (مدود، همزة وصل، سكون، لام شمسية...) بنشيل علامات القوس بتاعته ونسيب الحروف الأصلية
        // زي ما هي بالظبط من غير أي عنصر HTML حواليها — عشان مانفصلش الحرف عن علامة زي الألف الصغيرة اللي
        // بتتكتب فوقه، ولو اتفصلت في عنصر منفصل هيرسمها الخط ألف عادية كبيرة بدل ما تتظبط فوق الحرف صح
        const COLORED_CODE_MAP = {
            q: 'qalqalah', c: 'ikhafa_shafawi', f: 'ikhafa', w: 'idgham_shafawi', i: 'iqlab',
            a: 'idgham_ghunnah', u: 'idgham_no_ghunnah', d: 'idgham_mutajanisayn', b: 'idgham_mutaqaribayn',
            g: 'ghunnah',
            n: 'madd_normal', p: 'madd_permissible', o: 'madd_obligatory', m: 'madd_necessary'
        };
        const PLAIN_CODES = ['h', 's', 'l'];
        let out = raw;
        Object.keys(COLORED_CODE_MAP).forEach(code => {
            const re = new RegExp('\\[' + code + '(?::\\d+)?\\[([^\\]]*)\\]', 'g');
            out = out.replace(re, '<tajweed class=' + COLORED_CODE_MAP[code] + '>$1</tajweed>');
        });
        PLAIN_CODES.forEach(code => {
            const re = new RegExp('\\[' + code + '(?::\\d+)?\\[([^\\]]*)\\]', 'g');
            out = out.replace(re, '$1');
        });
        return out;
    }

    // بتلمّ أي علامة تشكيل (حركة/شدة/سكون/ألف خنجرية...) وقعت لوحدها على حدود وسم HTML بعيدة
    // عن الحرف اللي بتتبعه، وبترجّعها تلزق جنب حرفها تاني. ده بيصلّح مشكلة إن الحركة تظهر كنقطة
    // سودا معزولة (بدل الألف الخنجرية مثلًا) لما بيانات التجويد تحط الحرف والحركة اللي فوقه في
    // عنصرين منفصلين (زي <tajweed>ذ</tajweed>ٰ أو العكس <tajweed>ٰ</tajweed>) — المتصفح
    // ساعتها مش بيقدر يربط الحركة بحرفها لأنهم بقوا في "نص منفصل" رغم إنهم متجاورين بصريًا،
    // فبيرسم الحركة معزولة (دايرة سودا) بدل ما تتظبط فوق الحرف صح.
    function quranReattachCombiningMarks(html) {
        const COMBINING = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF]/;
        let out = '';
        let i = 0;
        while (i < html.length) {
            if (html[i] === '<') {
                const close = html.indexOf('>', i);
                const end = close === -1 ? html.length : close + 1;
                const tag = html.slice(i, end);
                i = end;
                // أي علامات تشكيل جاية فورًا بعد الوسم ده أصلها بتتبع الحرف اللي قبل الوسم،
                // فبنقدّمها قبل الوسم عشان تتلزّق بحرفها تاني في نفس النص
                let marks = '';
                while (i < html.length && COMBINING.test(html[i])) { marks += html[i]; i++; }
                out += marks + tag;
                continue;
            }
            out += html[i];
            i++;
        }
        return out;
    }

    // ===== المرحلة 1 من فصل "ألوان التجويد" عن "النص" =====
    // بتاخد نفس نص التجويد الخام (raw) اللي quranParseTajweedHtml تحت بتحوّله لـ HTML بنص بديل،
    // لكن بدل ما تبني نص بديل، بترجع بس: (أ) plainText = النص الصافي من غير أي وسوم HTML،
    // (ب) ranges = قائمة مواقع (بداية/نهاية بالحرف جوه plainText + نوع الحكم) لكل جزء ملوّن.
    // الهدف: المرحلة الجاية (2) هتاخد المواقع دي وتطبّقها فوق a.text (نص الخط المختار) نفسه،
    // بدل ما نستبدل نص الآية بنص جاي من مصدر تاني (وده اللي كان بيبوّظ شكل الخطوط المتقدمة).
    function quranExtractTajweedPositions(raw) {
        if (!raw) return null;
        raw = quranReattachCombiningMarks(raw.replace(/<span class=end>[^<]*<\/span>/g, ''));
        let plainText = '';
        const ranges = [];
        const openStack = []; // كل عنصر: { start, cls } لحد ما تتقفل الوسم
        let i = 0;
        while (i < raw.length) {
            if (raw[i] === '<') {
                const close = raw.indexOf('>', i);
                const end = close === -1 ? raw.length : close + 1;
                const tag = raw.slice(i, end);
                i = end;
                const openMatch = tag.match(/^<tajweed class=([a-zA-Z_]+)>$/);
                if (openMatch) {
                    openStack.push({ start: plainText.length, cls: quranMapTajweedClass(openMatch[1]) });
                } else if (tag === '</tajweed>') {
                    const opened = openStack.pop();
                    if (opened && opened.cls) {
                        ranges.push({ start: opened.start, end: plainText.length, cls: opened.cls });
                    }
                }
                continue;
            }
            plainText += raw[i];
            i++;
        }
        return { plainText, ranges };
    }

    // بيحوّل نص text_uthmani_tajweed (بتاع Quran Foundation) لـ HTML بألوان الأحكام الخمسة
    function quranParseTajweedHtml(raw) {
        if (!raw) return null;
        raw = quranReattachCombiningMarks(raw.replace(/<span class=end>[^<]*<\/span>/g, ''));
        return raw
            .replace(/<tajweed class=([a-zA-Z_]+)>/g, (m, cls) => {
                const mapped = quranMapTajweedClass(cls);
                return (mapped && mapped.indexOf('tw-madd') !== 0) ? `<span class="${mapped}">` : `<span>`;
            })
            .replace(/<\/tajweed>/g, '</span>');
    }

    // بتشيل أول 4 كلمات (كلمات البسملة) من بداية نص/HTML الآية — مستخدمة عشان بيانات الآية الأولى
    // (المحلية والملوّنة بالتجويد من الـ API) بتيجي وفيها البسملة متلزّقة في نص الآية نفسه،
    // وإحنا بقينا بنعرض البسملة بشكل منفصل ومميز فوق نص الآية (شوف renderQuranAyahCardHTML)
    function quranStripLeadingWords(html, wordCount) {
        if (!html) return html;
        let i = 0, words = 0, inWord = false;
        while (i < html.length) {
            const ch = html[i];
            if (ch === '<') {
                const close = html.indexOf('>', i);
                i = (close === -1 ? html.length : close + 1);
                continue;
            }
            if (/\s/.test(ch)) { inWord = false; i++; continue; }
            if (!inWord) {
                inWord = true;
                words++;
                if (words > wordCount) break;
            }
            i++;
        }
        return html.slice(i).replace(/^\s+/, '');
    }

    // بناء شارة "ربع الحزب" على شكل نجمة ثمانية (مربعين متراكبين — رمز ربع الحزب التقليدي بالظبط زي الصورة) مع نقط صفراء بتتراكم على مدار الجزء
    function quranHizbStarSvg(dotCount, label) {
        const cx = 50, cy = 50, W = 66, rWhite = 27, rDot = 35, dotR = 6;
        // ترتيب تعبئة النقط حوالين أطراف النجمة: بادئ من أعلى اليمين ورايح مع اتجاه عقارب الساعة
        const fillOrder = [45, 90, 135, 180, 225, 270, 315, 0];
        const sq = `<rect x="${cx - W/2}" y="${cy - W/2}" width="${W}" height="${W}" fill="#2f8f78"/>`;
        const sqRot = `<rect x="${cx - W/2}" y="${cy - W/2}" width="${W}" height="${W}" fill="#2f8f78" transform="rotate(45 ${cx} ${cy})"/>`;
        let dotsSvg = '';
        for (let i = 0; i < Math.min(dotCount, 8); i++) {
            const ang = fillOrder[i] * Math.PI / 180;
            const x = cx + rDot * Math.sin(ang);
            const y = cy - rDot * Math.cos(ang);
            dotsSvg += `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${dotR}" fill="#f4c400"/>`;
        }
        const words = String(label).split(' ');
        const textSvg = words.length > 1
            ? `<text x="${cx}" y="${cy}" text-anchor="middle" font-size="13" font-weight="900" fill="#241d10"><tspan x="${cx}" dy="-8">${words[0]}</tspan><tspan x="${cx}" dy="15">${words[1]}</tspan></text>`
            : `<text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-size="19" font-weight="900" fill="#241d10">${label}</text>`;
        return `<svg viewBox="0 0 100 100">${sq}${sqRot}<circle cx="${cx}" cy="${cy}" r="${rWhite}" fill="#faf6e8"/>${dotsSvg}${textSvg}</svg>`;
    }

    // ===== المرحلة 2 (نسخة مُحسّنة): تطبيق مواقع التجويد فوق نص الخط المختار بدقة الحرف نفسه =====

    // بيتأكد إن التوكن ده فيه حرف عربي حقيقي واحد على الأقل (مش بس علامة وقف/حركة مفرده).
    // علامات الوقف (ۖ ۗ ۘ ۙ ۚ ۛ ۩ وأمثالها) بتيجي أحيانًا في نص بيانات التجويد كتوكن منفصل بمسافة
    // حواليه (زي كلمة قائمة بذاتها)، بينما نص الخط المختار غالبًا مش بيحطها كتوكن منفصل بنفس الشكل —
    // فلو اتحسبت "كلمة" هتفرق عدد كلمات المصدر عن الهدف بواحد وتوقف تلوين الآية كلها (شوف تقرير التشخيص)
    const QURAN_LETTER_RE = /[\u0621-\u064A\u0671-\u06D3]/;
    function quranTokenHasLetter(tok) {
        return QURAN_LETTER_RE.test(tok);
    }

    // بتقسّم أي نص لتوكنز (كلمات + فواصل مسافات) مع الحفاظ على الفواصل زي ما هي بالظبط،
    // وبترجع كمان قائمة "كلمات" بمواقعها الحرفية (start/end) جوه النص الأصلي — مستخدمة للمطابقة.
    // "كلمة" هنا معناها توكن فيه حرف عربي حقيقي؛ أي توكن بس علامة وقف/رمز (من غير حرف) بيتجاهل من
    // العدّ (تفاصيل السبب فوق في quranTokenHasLetter) عشان عدّ الكلمات يفضل متطابق بين المصدر والهدف
    function quranBuildWordSpans(str) {
        const tokens = str.split(/(\s+)/); // فهارس زوجية = كلمات، فهارس فردية = فواصل مسافات
        let pos = 0;
        const words = [];
        tokens.forEach((tok, idx) => {
            if (idx % 2 === 0 && quranTokenHasLetter(tok)) words.push({ tokenIndex: idx, start: pos, end: pos + tok.length });
            pos += tok.length;
        });
        return { tokens, words };
    }

    // نفس مجموعة علامات التشكيل المستخدمة في quranReattachCombiningMarks — بنستخدمها هنا عشان
    // نجمع كل حرف أساسي مع حركاته (فتحة/ضمة/كسرة/شدة/سكون/ألف خنجرية...) في "كلاستر" واحد،
    // ونلوّن على مستوى الكلاستر ده (يعني الحرف وحركته)، مش الكلمة كلها ولا الحرف من غير حركته
    const QURAN_COMBINING_MARKS_RE = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF]/;

    // بتقسّم نص كلمة واحدة لمصفوفة كلاسترات (كل عنصر = حرف أساسي + أي حركات لاصقة بيه)،
    // مع رجوع مواقعها النسبية (start/end) جوه نص الكلمة نفسه
    function quranSplitIntoLetterClusters(wordText) {
        const clusters = [];
        let current = '', start = 0, pos = 0;
        for (const ch of wordText) {
            if (QURAN_COMBINING_MARKS_RE.test(ch) && current) {
                current += ch;
            } else {
                if (current) clusters.push({ text: current, start, end: pos });
                current = ch;
                start = pos;
            }
            pos += ch.length;
        }
        if (current) clusters.push({ text: current, start, end: pos });
        return clusters;
    }

    // بتاخد مواقع الأحكام (بالحرف جوه plainText بتاع مصدر بيانات التجويد) وبترجع خريطة:
    // رقم الكلمة (0-based) → قائمة الأحكام اللي بتلمسها (كل عنصر start/end نسبي داخل الكلمة + الكلاس)
    function quranMapRangesToWords(plainText, ranges) {
        const { words } = quranBuildWordSpans(plainText);
        const wordRangesMap = {}; // wordIndex -> [{relStart, relEnd, cls}]
        ranges.forEach(r => {
            for (let w = 0; w < words.length; w++) {
                const word = words[w];
                if (r.start < word.end && r.end > word.start) {
                    const relStart = Math.max(0, r.start - word.start);
                    const relEnd = Math.min(word.end - word.start, r.end - word.start);
                    (wordRangesMap[w] = wordRangesMap[w] || []).push({ relStart, relEnd, cls: r.cls });
                }
            }
        });
        return wordRangesMap;
    }

    // خريطة تطبيع لحروف الألف/الياء/الواو بأشكالها المختلفة (همزة فوق/تحت، مدة، ألف وصل، ألف مقصورة...)
    // لصورة واحدة قياسية. بنستخدمها بس عشان "نقارن" حرفين ونعرف هما نفس الحرف ولا لأ (للمحاذاة)،
    // مش بنغيّر بيها شكل الحرف المعروض فعليًا للمستخدم
    const QURAN_BASE_CHAR_NORMALIZE = {
        'ٱ': 'ا', 'أ': 'ا', 'إ': 'ا', 'آ': 'ا',
        'ى': 'ي', 'ئ': 'ي',
        'ؤ': 'و'
    };
    function quranNormalizeBaseChar(ch) {
        return QURAN_BASE_CHAR_NORMALIZE[ch] || ch;
    }

    // بتحاذي (align) مصفوفتين من الكلاسترات (مصدر بيانات التجويد ↔ نص الخط المختار) باستخدام
    // أطول تتابع مشترك (LCS) على الحرف الأساسي لكل كلاستر (من غير حركات، وبعد التطبيع أعلاه).
    // بترجع مصفوفة بطول targetClusters: لكل كلاستر هدف، رقم الكلاستر المصدر المقابل له (أو -1 لو
    // الحرف ده زيادة في نص الخط ومالوش مقابل في المصدر). بيشتغل حتى لو عدد الحروف في الكلمتين مختلف.
    function quranAlignClusters(sourceClusters, targetClusters) {
        const s = sourceClusters.map(c => quranNormalizeBaseChar(c.text[0]));
        const t = targetClusters.map(c => quranNormalizeBaseChar(c.text[0]));
        const n = s.length, m = t.length;
        const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
        for (let i = 1; i <= n; i++) {
            for (let j = 1; j <= m; j++) {
                dp[i][j] = (s[i - 1] === t[j - 1])
                    ? dp[i - 1][j - 1] + 1
                    : Math.max(dp[i - 1][j], dp[i][j - 1]);
            }
        }
        const targetToSource = new Array(m).fill(-1);
        let i = n, j = m;
        while (i > 0 && j > 0) {
            if (s[i - 1] === t[j - 1]) {
                targetToSource[j - 1] = i - 1;
                i--; j--;
            } else if (dp[i - 1][j] >= dp[i][j - 1]) {
                i--;
            } else {
                j--;
            }
        }
        return targetToSource;
    }

    // بتطبّع كلمة كاملة (مش حرف واحد) للمقارنة على مستوى الكلمة: بتشيل كل حركات التشكيل
    // وبتوحّد أشكال الألف/الياء/الواو المختلفة (زي quranNormalizeBaseChar) — مستخدمة في
    // quranAlignWordsLCS تحت عشان "نقارن" كلمتين ونعرف هما نفس الكلمة ولا لأ رغم فروق التشكيل الصغيرة
    function quranNormalizeWordForAlign(w) {
        let out = '';
        for (const ch of w) {
            if (QURAN_COMBINING_MARKS_RE.test(ch)) continue;
            out += quranNormalizeBaseChar(ch);
        }
        return out;
    }

    // بتحاذي (align) مصفوفتين من الكلمات (مصدر بيانات التجويد ↔ نص الخط المختار) لآية كاملة،
    // بنفس فكرة quranAlignClusters بالظبط لكن على مستوى الكلمة كلها مش الحرف الواحد — مستخدمة في
    // quranApplyTajweedToText تحت لما عدد كلمات المصدر والهدف في الآية كلها مش متطابق (حالة نادرة،
    // شوف تقرير "فحص تطابق بيانات التجويد"). بدل ما نوقف تلوين الآية كلها زي الأول، بنحاول نلاقي
    // لكل كلمة هدف مقابلها الصحيح في المصدر (حتى لو فيه كلمة أو اتنين زيادة/ناقصة في النص التاني)
    // ونلوّن كل كلمة اتلاقالها مقابل، ونسيب الباقي بلا لون (أدق من إلغاء التلوين للآية كاملة).
    function quranAlignWordsLCS(sourceWordTexts, targetWordTexts) {
        const s = sourceWordTexts.map(quranNormalizeWordForAlign);
        const t = targetWordTexts.map(quranNormalizeWordForAlign);
        const n = s.length, m = t.length;
        const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
        for (let i = 1; i <= n; i++) {
            for (let j = 1; j <= m; j++) {
                dp[i][j] = (s[i - 1] === t[j - 1])
                    ? dp[i - 1][j - 1] + 1
                    : Math.max(dp[i - 1][j], dp[i][j - 1]);
            }
        }
        const targetToSource = new Array(m).fill(-1);
        let i = n, j = m;
        while (i > 0 && j > 0) {
            if (s[i - 1] === t[j - 1]) {
                targetToSource[j - 1] = i - 1;
                i--; j--;
            } else if (dp[i - 1][j] >= dp[i][j - 1]) {
                i--;
            } else {
                j--;
            }
        }
        return targetToSource;
    }

    // بتلوّن كلمة واحدة بدقة الحرف: بتاخد نص كلمة المصدر (بيانات التجويد) ونص كلمة الهدف (الخط المختار)
    // + الأحكام النسبية جواها، وبتحاول تطابق كلاسترات الاتنين حرف بحرف. لو عدد الكلاسترات (الحروف)
    // في الكلمتين متطابق بيتم التطابق مباشرة موضع بموضع (زي الأول، وأدق). لو مش متطابق (حرف زيادة أو
    // ناقص بين نص بيانات التجويد ونص الخط المختار)، بنعمل محاذاة بأطول تتابع مشترك (LCS) عشان نلاقي
    // كل حرف هو مقابل مين بالظبط ونديله لون حكمه هو بس — بدل ما تتلوّن الكلمة كلها بلون واحد كحل احتياطي.
    // أي حرف زيادة في نص الخط مالوش مقابل في المصدر بيفضل من غير لون (أدق من تخمين لونه غلط).
    function quranColorWordByClusters(sourceWordText, targetWordText, wordRanges) {
        const sourceClusters = quranSplitIntoLetterClusters(sourceWordText);
        const targetClusters = quranSplitIntoLetterClusters(targetWordText);

        const sourceClusterClass = new Array(sourceClusters.length).fill(null);
        wordRanges.forEach(r => {
            sourceClusters.forEach((c, i) => {
                if (r.relStart < c.end && r.relEnd > c.start) {
                    // لو الحرف عليه حكم أصلي (قلقلة/غنة/إخفاء...) والمد جه بعده، الحكم الأصلي هو اللي يفضل
                    if (r.cls.indexOf('tw-madd') === 0 && sourceClusterClass[i]) return;
                    sourceClusterClass[i] = r.cls;
                }
            });
        });

        let clusterClass;
        if (sourceClusters.length === targetClusters.length) {
            clusterClass = sourceClusterClass;
        } else {
            const targetToSource = quranAlignClusters(sourceClusters, targetClusters);
            clusterClass = targetToSource.map(srcIdx => srcIdx >= 0 ? sourceClusterClass[srcIdx] : null);
            // المد على التطويلة (ـٰ — زي الرحمن/هذا): نص المصدر بيكتبها بحرف تطويلة لوحدها، ونص الخط بيحط الألف
            // الخنجرية فوق الحرف اللي قبلها. فبنلوّن الحرف ده (بحركته والألف الخنجرية) بدل ما اللون يضيع
            const matchedSrc = {};
            targetToSource.forEach((si, ti) => { if (si >= 0) matchedSrc[si] = ti; });
            sourceClusterClass.forEach((cls, si) => {
                if (!cls || cls.indexOf('tw-madd') !== 0 || matchedSrc[si] !== undefined) return;
                if (sourceClusters[si].text[0] !== '\u0640') return;
                for (let k = si - 1; k >= 0; k--) {
                    if (matchedSrc[k] !== undefined) { if (!clusterClass[matchedSrc[k]]) clusterClass[matchedSrc[k]] = cls; break; }
                }
            });
        }

        return targetClusters.map((c, i) => ({ text: c.text, cls: clusterClass[i] || null }));
    }

    // ===== تلوين المد على علامة المد نفسها (مش على الحرف اللي تحتها) =====
    // علامات المد: الألف الخنجرية U+0670، المدّة U+0653، الواو الصغيرة U+06E5، الياء الصغيرة U+06E6
    const QURAN_MADD_MARK_RE = /[\u0670\u0653\u06E5\u06E6]/;
    const QURAN_MADD_MARK_G = /[\u0670\u0653\u06E5\u06E6]+/g;
    // حرف المد نفسه: ا و ي ى (وآ المركّبة). لازم يكون من غير حركة حقيقية ومن غير علامة «حرف زايد» (۟ ۠)
    const QURAN_MADD_LETTER_RE = /^[\u0627\u0648\u064A\u0649\u0622]/;
    const QURAN_MADD_REAL_VOWEL_RE = /[\u064B-\u0652\u0656\u0657\u065E\u08F0-\u08F2\u06DF\u06E0\u06E1]/; // فيها السكون كمان: واو/ياء اللين (أَوْ، عَلَيْهِمْ) وألف الوصل الصامتة (كَانُواْ) مش مد
    function quranIsMaddLetterCluster(t) {
        return QURAN_MADD_LETTER_RE.test(t) && !QURAN_MADD_REAL_VOWEL_RE.test(t.slice(1));
    }
    // بتتنفّذ على كلاسترات كلمة واحدة بعد ما اتحدد فيها الحكم، وبتختار اللي يتلوّن فعليًا من المد:
    //  1) كلستر فيه علامة مد (خنجرية/مدّة/واو صغيرة/ياء صغيرة) → العلامة بس هي اللي تتلوّن (maddMarksOnly)
    //  2) كلستر هو حرف المد نفسه (ا و ي ى) → الحرف يتلوّن
    //  3) حرف عادي بحركته (مثلًا قَ في قَالَ) وقع عليه حكم المد من المصدر → ما يتلوّنش، ولو اللي بعده حرف مد من غير لون ياخد اللون
    // تلوين علامة المد (الموجة ٓ والألف الخنجرية ٰ) لوحدها من غير الحرف اللي تحتها:
    // المتصفح بيلوّن بالـ cluster (الحرف + علامته)، فمفيش span يقدر يفصلهم. فالحل إننا بنرسم الكلمة طبقتين فوق بعض
    // بنسختين من نفس خط حفص الافتراضي (نفس الـ GSUB/GPOS فالمواضع بتطلع مطابقة): QHafsBase من غير علامتي ٓ ٰ، و QHafsMarks فيه العلامتين بس.
    // الواو الصغيرة ۥ والياء الصغيرة ۦ حروف مستقلة بتتلوّن بـ span عادي. بيشتغل على الخط الافتراضي بس.
    const QURAN_MADD_OVERLAY_RE = /[\u0670\u0653]/;
    const QURAN_MADD_OVERLAY_G = /[\u0670\u0653]+/g;
    function quranMaddMarkOnlyActive() {
        try { return quranSelectedFontId === 'default' || !!quranFontLayersReady[quranSelectedFontId]; } catch (e) { return false; }
    }
    // كلستر المد بتاعه علامة بس: موجة (ٓ) في أي حامل، أو خنجرية على حرف غير الألف، أو علامة على حرف مش حرف مد
    function quranMaddIsMarkOnly(t) {
        if (!QURAN_MADD_MARK_RE.test(t)) return false;
        if (/\u0653/.test(t)) return true;
        if (/\u0670/.test(t) && !/^[\u0627\u0622]/.test(t)) return true;
        return !quranIsMaddLetterCluster(t.replace(QURAN_MADD_MARK_G, ''));
    }
    function quranResolveMaddClusters(clusters) {
        const decisions = clusters.map(() => null); // null = سيب زي ما هو، 'marks' | 'whole' | 'drop'
        const inherit = {};
        clusters.forEach((c, i) => {
            if (!c.cls || c.cls.indexOf('tw-madd') !== 0) return;
            const hasMark = QURAN_MADD_MARK_RE.test(c.text);
            // الخنجرية فوق واو/ياء (الصلوٰة، الحيوٰة) هي المد نفسه والواو/الياء مجرد حامل لها، فالعلامة بس هي اللي تتلوّن
            const daggerOnCarrier = /\u0670/.test(c.text) && !/^[\u0627\u0622]/.test(c.text);
            if (/\u0653/.test(c.text)) { decisions[i] = 'marks'; return; } // الموجة (المدّة) دايمًا العلامة بس هي اللي تتلوّن، حتى لو الحامل ألف (زي السماء، جاء) — نفس سلوك «الم»
            if (!daggerOnCarrier && quranIsMaddLetterCluster(c.text.replace(QURAN_MADD_MARK_G, ''))) { decisions[i] = 'whole'; return; } // ا/و/ي نفسه (حتى لو عليه مدّة)
            if (hasMark) { decisions[i] = 'marks'; return; } // حرف عادي شايل خنجرية/مدّة
            decisions[i] = 'drop';
            const nx = clusters[i + 1];
            if (nx && !nx.cls && (quranIsMaddLetterCluster(nx.text) || QURAN_MADD_MARK_RE.test(nx.text))) inherit[i + 1] = c.cls;
        });
        // لو الكلمة فيها حرف شايل علامة مد (زي الٓمٓ) فالألف/الواو/الياء السادة اللي في نفس النطاق مش مد، بتتساب من غير لون
        if (decisions.indexOf('marks') !== -1) decisions.forEach((d, i) => { if (d === 'whole' && !QURAN_MADD_MARK_RE.test(clusters[i].text)) decisions[i] = 'drop'; });
        clusters.forEach((c, i) => {
            if (decisions[i] === 'marks' && quranMaddMarkOnlyActive()) c.maddMarksOnly = true;
            else if (decisions[i] === 'drop') c.cls = null;
        });
        Object.keys(inherit).forEach(k => {
            clusters[k].cls = inherit[k];
            if (quranMaddMarkOnlyActive() && quranMaddIsMarkOnly(clusters[k].text)) clusters[k].maddMarksOnly = true;
        });
    }

    // بيرسم span حرف/علامة بحسب طريقة العرض: لون، اسم فوقه، أو الاتنين
    function quranTwSpan(cls, inner, withLabel, isMark) {
        const mode = quranTajweedDisplayMode;
        const useColor = mode !== 'names';
        const showLabel = withLabel && mode !== 'colors' && QURAN_TAJWEED_LABELS[cls];
        const klass = (useColor ? cls : cls.replace(/^tw-/, 'tw-n-')) + (showLabel ? ' tw-lbl' : '') + (isMark && useColor && !/^[\u06E5\u06E6]+$/.test(inner) ? ' tw-mk' : '');
        return `<span class="${klass}"${showLabel ? ` data-lbl="${QURAN_TAJWEED_LABELS[cls]}"` : ''}>${inner}</span>`;
    }
    // الاسم بيتحط مرة واحدة بس لكل حكم: على أول حرف من الحكم، ومش بيتكرر على الحرف اللي بعده لو بنفس الحكم
    // (جوه الكلمة، أو أول حرف في الكلمة اللي بعد تنوين/نون ملوّنة بنفس الحكم). المدود دايمًا كل علامة ليها اسمها
    function quranMarkTajweedLabels(parts) {
        let prevCluster = null;
        parts.forEach(part => {
            part.clusters.forEach(c => {
                if (c.cls) {
                    const isMadd = c.cls.indexOf('tw-madd') === 0;
                    c.lbl = isMadd || !prevCluster || prevCluster.cls !== c.cls;
                }
                prevCluster = c;
            });
        });
    }

    // رسم كلمة فيها علامة مد (ٓ / ٰ) لازم تتلوّن لوحدها: طبقة الحروف (بدون العلامتين) + طبقة العلامات (بالألوان)
    function quranRenderClustersDual(clusters) {
        const mode = quranTajweedDisplayMode;
        const useColor = mode !== 'names';
        let base = '';
        clusters.forEach(c => {
            if (c.pair) { base += quranPairHtml(c); return; }
            if (!c.cls) { base += escapeHtml(c.text); return; }
            if (c.maddMarksOnly) {
                let inner = '', last = 0, m;
                const re = /[\u06E5\u06E6]+/g;
                while ((m = re.exec(c.text)) !== null) {
                    inner += escapeHtml(c.text.slice(last, m.index)) + quranTwSpan(c.cls, escapeHtml(m[0]), false, true);
                    last = m.index + m[0].length;
                }
                inner += escapeHtml(c.text.slice(last));
                const showLabel = c.lbl && mode !== 'colors' && QURAN_TAJWEED_LABELS[c.cls];
                // data-inkw: الكلمة وفيها علامة المد دي بس (باقي علامات المد متشالة) عشان مكان الاسم يتقاس على العلامة نفسها
                const inkw = clusters.map(cc => cc === c ? cc.text : cc.text.replace(QURAN_MADD_OVERLAY_G, '')).join('');
                base += showLabel ? `<span class="${c.cls.replace(/^tw-/, 'tw-n-')} tw-lbl" data-lbl="${QURAN_TAJWEED_LABELS[c.cls]}" data-inkw="${escapeHtml(inkw)}" data-inkf="${quranMarksFamily()}">${inner}</span>` : inner;
            } else {
                base += quranTwSpan(c.cls, escapeHtml(c.text), c.lbl);
            }
        });
        const keyOf = c => c.cls ? (useColor ? c.cls : c.cls.replace(/^tw-/, 'tw-n-')) : '';
        const keys = [];
        clusters.forEach(c => { if (QURAN_MADD_OVERLAY_RE.test(c.text)) { const k = keyOf(c); if (keys.indexOf(k) === -1) keys.push(k); } });
        let overlays = '';
        keys.forEach(k => {
            const stroke = k && k.indexOf('tw-madd') === 0 && clusters.some(c => keyOf(c) === k && c.maddMarksOnly);
            const txt = clusters.map(c => keyOf(c) === k ? c.text : c.text.replace(QURAN_MADD_OVERLAY_G, '')).join('');
            // أماكن الحروف اللي علاماتها ملوّنة في الطبقة دي (للضغط عليها: الطبقة نفسها pointer-events:none)
            let hr = '', op = 0, wp = 0;
            clusters.forEach(c => {
                const inK = keyOf(c) === k, len = inK ? c.text.length : c.text.replace(QURAN_MADD_OVERLAY_G, '').length;
                if (k && inK && QURAN_MADD_OVERLAY_RE.test(c.text)) hr += (hr ? ';' : '') + op + ',' + (op + len) + ',' + wp + ',' + (wp + c.text.length);
                op += len; wp += c.text.length;
            });
            overlays += `<span class="tw-dual-o${k ? ' ' + k : ''}${stroke ? ' tw-mk' : ''}"${hr ? ` data-hr="${hr}"` : ''} aria-hidden="true">${escapeHtml(txt)}</span>`;
        });
        return `<span class="tw-dual"><span class="tw-dual-b">${base}</span>${overlays}</span>`;
    }

    // لام + ألف (لَا): كل حرف بياخد لون حكمه هو بس (المد على الألف، حكم اللام على اللام).
    // مهم: الألف مابتتلفش بكلاس المد العادي (tw-madd-*) لأنه فيه ::before بيقطع اتصال الحروف ويبوّظ شكل اللام-ألف،
    // فبنستخدم span بلون inline بس (من غير ::before) والخط يفضل يرسمهم متصلين
    function quranMergeLamAlif(clusters) {
        const out = [];
        for (let i = 0; i < clusters.length; i++) {
            const c = clusters[i], nx = clusters[i + 1];
            const isPair = nx && c.text && c.text[0] === '\u0644' && nx.text === '\u0627' && !nx.maddMarksOnly && !c.maddMarksOnly && (c.cls || nx.cls);
            if (isPair) { out.push({ text: c.text + nx.text, cls: null, pair: { lamText: c.text, lc: c.cls, ac: nx.cls, ll: c.lbl, al: nx.lbl } }); i++; }
            else out.push(c);
        }
        return out;
    }
    function quranPairPart(txt, cls, withLbl) {
        if (!cls) return escapeHtml(txt);
        const mode = quranTajweedDisplayMode;
        const color = mode !== 'names' ? 'color:var(--' + cls + ');' : '';
        const showLbl = withLbl && mode !== 'colors' && QURAN_TAJWEED_LABELS[cls];
        // «أسماء بس»: مفيش لون، فبنستخدم كلاس tw-n-* (بيحدد لون الاسم بس) بدل style inline —
        // الـ style inline كان بيكسر دمج اللام والألف في المتصفح، فبتبان «لَ» و«ا» منفصلين
        if (mode === 'names') {
            return '<span class="' + cls.replace(/^tw-/, 'tw-n-') + (showLbl ? ' tw-lbl' : '') + '"' + (showLbl ? ' data-lbl="' + QURAN_TAJWEED_LABELS[cls] + '"' : '') + '>' + escapeHtml(txt) + '</span>';
        }
        return '<span' + (showLbl ? ' class="tw-lbl" data-lbl="' + QURAN_TAJWEED_LABELS[cls] + '"' : '') + ' style="' + color + '--tw-lbl:var(--' + cls + ');">' + escapeHtml(txt) + '</span>';
    }
    function quranPairHtml(c) {
        const p = c.pair;
        // نفس الحكم على اللام والألف: عنصر واحد بلون واحد، عشان المتصفح يفضل يرسمهم حرف لام-ألف واحد متصل (زي سبيلا) بدل ما يفك الدمج بين عنصرين
        if (p.lc && p.lc === p.ac) return quranPairPart(p.lamText + '\u0627', p.lc, p.ll || p.al);
        return quranPairPart(p.lamText, p.lc, p.ll) + quranPairPart('\u0627', p.ac, p.al);
    }
    // لام + ألف (لا / لْأٓ): شكل الكلمة يفضل زي ما هو بالظبط، والجزء المائل (اللي الطرف بتاعه ملفوف فوق) بس هو اللي بيتلوّن بلون المد.
    // (خطوط QHafsNoAlef/QHafsAlefOnly اتعدّلت: حرف لا laa01..laa06 اتقسم بحيث الجزء المائل بس في طبقة الألف، والذيل اللي تحت والعمود والهمزة والمدّة فضلوا في الطبقة العادية.)
    // الخط بيدمج اللام والألف في حرف واحد، فمفيش span يقدر يلوّن الألف لوحدها. فبنرسم الكلمة طبقتين فوق بعض:
    // الطبقة اللي تحت بخط QHafsNoAlef (نفس خط حفص من غير الألف) والطبقة اللي فوق بخط QHafsAlefOnly (الألف بس) بلون المد.
    // الهمزة والمدّة وباقي الحروف والعلامات بتفضل بلونها العادي. بيشتغل على الخط الافتراضي، ولو الكلمة فيها ألف تانية بيرجع للطريقة القديمة.
    function quranRenderAlefStroke(clusters) {
        try {
            if (!quranMaddMarkOnlyActive()) return null;
            const ALEF_START = /^[\u0627\u0623\u0625]/; // الإندوباك: طبقة الألف بقت للألف اللي بعد اللام بس، فالهمزة (لْأٓ) بتتعامل زي الافتراضي
            let ti = -1;
            for (let i = 1; i < clusters.length; i++) {
                const c = clusters[i], p = clusters[i - 1];
                if (c.cls && (c.cls.indexOf('tw-madd') === 0 || (p.cls === c.cls && !c.pair && c.text === '\u0627')) && ALEF_START.test(c.text) && p.text && p.text.charAt(0) === '\u0644') { ti = i; break; } // الألف بأي حكم لو نفس حكم اللام (قولًا، قليلًا): نفس مسار «سبيلا» عشان الشكل يفضل صح
            }
            if (ti < 0) return null;
            // الإندوباك: «ألا» و«الآخرة» مفيهمش موجة، فبنشيل علامة المد (U+0653) من كلستر الألف في الطبقتين
            const stripWave = quranSelectedFontId !== 'default';
            const ctext = (c, i) => (stripWave && i === ti) ? c.text.replace(/\u0653/g, '') : c.text;
            const word = clusters.map((c, i) => ctext(c, i)).join('');
            // الخطين: QHafsNoAlef الألف العادية (ا) فيه فاضية (أ/إ/ٱ موجودين) و QHafsAlefOnly بيرسم الألف العادية بس.
            // فالمشكلة بس لو فيه ألف عادية (ا) أو آ تانية غير ألف اللام-ألف نفسها (هتختفي تحت وتتلوّن فوق).
            // الهمزة (أ / إ) في أول الكلمة (إِلَّا، أَلَّا، إِلَا، أَلَا) مفيهاش مشكلة، فمبقاش بنمنعها.
            if (clusters.some((c, i) => i !== ti && /[\u0627\u0622]/.test(c.text) && (quranSelectedFontId === 'default' || (i > 0 && clusters[i - 1].text.charAt(0) === '\u0644')))) return null;
            if (clusters.some((c, i) => i !== ti && c.cls && c.maddMarksOnly && QURAN_MADD_OVERLAY_RE.test(c.text))) return null;
            const mode = quranTajweedDisplayMode, t = clusters[ti];
            let base = '';
            clusters.forEach((c, i) => {
                if (i !== ti) { base += quranRenderClusters([c]); return; }
                const showLbl = c.lbl && mode !== 'colors' && QURAN_TAJWEED_LABELS[c.cls];
                base += showLbl ? `<span class="${c.cls.replace(/^tw-/, 'tw-n-')} tw-lbl" data-lbl="${QURAN_TAJWEED_LABELS[c.cls]}">${escapeHtml(ctext(c, i))}</span>` : escapeHtml(ctext(c, i));
            });
            // «أسماء بس»: الطبقة من غير لون (كلاس tw-n-*)، وبتتلوّن بس لما المستخدم يختار الحكم (ضغطة طويلة / ماوس على الاسم)
            const aocls = mode === 'names' ? t.cls.replace(/^tw-/, 'tw-n-') : t.cls;
            return `<span class="tw-dual tw-aw"><span class="tw-dual-b">${base}</span><span class="tw-dual-o ${aocls}" aria-hidden="true">${escapeHtml(word)}</span></span>`;
        } catch (e) { return null; }
    }
    function quranRenderClustersBase(clusters) {
        const awHtml = quranRenderAlefStroke(clusters);
        if (awHtml !== null) return awHtml;
        clusters = quranMergeLamAlif(clusters);
        if (clusters.some(c => c.pair) && !clusters.some(c => c.cls && c.maddMarksOnly && QURAN_MADD_OVERLAY_RE.test(c.text))) {
            return clusters.map(c => c.pair ? quranPairHtml(c) : quranRenderClusters([c])).join('');
        }
        if (clusters.some(c => c.cls && c.maddMarksOnly && QURAN_MADD_OVERLAY_RE.test(c.text))) return quranRenderClustersDual(clusters);
        let out = '';
        clusters.forEach(c => {
            if (!c.cls) {
                out += escapeHtml(c.text);
            } else if (c.maddMarksOnly) {
                // بنلفّ علامة المد بس بالـ span، والحرف وباقي حركاته برا اللون
                let last = 0, m;
                QURAN_MADD_MARK_G.lastIndex = 0;
                while ((m = QURAN_MADD_MARK_G.exec(c.text)) !== null) {
                    out += escapeHtml(c.text.slice(last, m.index)) + quranTwSpan(c.cls, escapeHtml(m[0]), c.lbl, true);
                    last = m.index + m[0].length;
                }
                out += escapeHtml(c.text.slice(last));
            } else {
                out += quranTwSpan(c.cls, escapeHtml(c.text), c.lbl);
            }
        });
        return out;
    }


    // ===== خطوة (أ): تلوين حرف لوحده من جلايف ملزّق + علامات الوقف اللازقة =====
    // الخط الافتراضي بيدمج حروف في جلايف واحد (حمن في الرحمن، سجد في آيات السجدة، سم في بسم) فالـ span كان بيلوّن الجلايف كله.
    // الحل: خط QHafsFullL/QHafsBaseL (نفس الخط من غير الحرف الملوّن ومن غير علامات الوقف) + طبقة QHafsPart1/2 فيها الحرف بس (بلونه)
    // + طبقة QHafsWaqf فيها علامات الوقف بس (بلونها الأوتوماتيك). كلهم نفس الـ GSUB/GPOS فالمواضع بتطلع مطابقة. بيشتغل على الخط الافتراضي بس.
    const QURAN_SPLIT_WORDS = {"بِسۡمِ": [[2, 1]], "ٱلرَّحۡمَٰنِ": [[5, 1]], "يَسۡجُدُونَۤ": [[2, 1]], "يَسۡجُدُۤ": [[2, 1]], "بِٱلرَّحۡمَٰنِ": [[7, 1]], "لِلرَّحۡمَٰنِ": [[6, 1]], "وَٱسۡجُدُواْۤ": [[3, 1]], "ٱسۡجُدُواْۤ": [[1, 1]], "يَسۡجُدُواْۤ": [[2, 1]], "فَٱسۡجُدُواْۤ": [[3, 1]], "وَٱسۡجُدۡۤ": [[3, 1], [7, 2]]};
    // المطابقة بتتم بعد ترتيب العلامات جوه كل حرف (شدة+فتحة = فتحة+شدة) لأن الخط بيرسمهم نفس الرسم
    const quranCanonMarks = s => s.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]+/g, m => m.split('').sort().join(''));
    const QURAN_SPLIT_CANON = {};
    Object.keys(QURAN_SPLIT_WORDS).forEach(k => { QURAN_SPLIT_CANON[quranCanonMarks(k)] = QURAN_SPLIT_WORDS[k]; });
    const QURAN_WAQF_ATTACHED_RE = /[\u06D6-\u06DC\u06E9]/;
    const QURAN_WAQF_TAIL_RE = /[\u06D6-\u06DC\u06E9]+$/;
    function quranRenderLayers(clusters) {
        try {
            if (!quranMaddMarkOnlyActive()) return null;
            const word = clusters.map(c => c.text).join('');
            const hasWq = QURAN_WAQF_ATTACHED_RE.test(word);
            const trig = quranSelectedFontId === 'default' ? (QURAN_SPLIT_CANON[quranCanonMarks(word.replace(QURAN_WAQF_TAIL_RE, ''))] || null) : null;
            if (!trig && !hasWq) return null;
            // التقسيم بالحرف شغّال في الأوضاع التلاتة (ألوان / أسماء / أسماء+ألوان): الحرف المقسوم بيترسم في طبقته،
            // والاسم (لو الوضع فيه أسماء) بيتحط على الطبقة دي ومتثبّت على الحرف نفسه (شوف quranLayoutTajweedLabels)
            let pos = 0;
            const spans = clusters.map(c => { const a = pos; pos += c.text.length; return [a, pos]; });
            const targets = trig ? trig.map(t => ({ part: t[1], ci: spans.findIndex(sp => t[0] >= sp[0] && t[0] < sp[1]) })) : [];
            const isLive = t => t.ci >= 0 && clusters[t.ci].cls && !clusters[t.ci].maddMarksOnly;
            const live = targets.filter(isLive);
            if (!live.length && !hasWq) return null;
            const liveIdx = new Set(live.map(t => t.ci));
            const baseClusters = clusters.map((c, i) => liveIdx.has(i) ? Object.assign({}, c, { cls: null, lbl: false }) : c);
            const h = quranRenderClustersBase(baseClusters);
            if (h.indexOf('class="tw-dual tw-aw"') === 0) return null;
            const wt = escapeHtml(word);
            let ov = '';
            const lmode = quranTajweedDisplayMode;
            targets.forEach(t => { // كل جزء متشال من الخط الأساسي لازم يتحط تاني، ملوّن أو بلون النص العادي
                const cls = isLive(t) ? clusters[t.ci].cls : '';
                const sp = spans[t.ci];
                const lblTxt = cls && clusters[t.ci].lbl && lmode !== 'colors' ? QURAN_TAJWEED_LABELS[cls] : '';
                // «أسماء بس»: الحرف من غير لون (كلاس tw-n-* مفيهوش لون، بس بيحدد لون الاسم)؛ «ألوان» و«أسماء+ألوان»: الحرف ملوّن
                const ocls = cls ? (lmode === 'names' ? cls.replace(/^tw-/, 'tw-n-') : cls) : '';
                ov += `<span class="tw-dual-o tw-p${t.part}${ocls ? ' ' + ocls : ''}${lblTxt ? ' tw-lbl' : ''}"${cls && sp ? ` data-hr="${sp[0]},${sp[1]},${sp[0]},${sp[1]}"` : ''}${lblTxt ? ` data-lbl="${lblTxt}" data-inkw="${wt}" data-inkf="QHafsPart${t.part}" data-inkt="${escapeHtml(clusters[t.ci].text)}"` : ''} aria-hidden="true">${wt}</span>`;
            });
            if (hasWq) ov += `<span class="tw-dual-o tw-wq" aria-hidden="true">${wt}</span>`;
            const DUAL_OPEN = '<span class="tw-dual">';
            if (h.indexOf(DUAL_OPEN) === 0 && h.slice(-7) === '</span>') {
                return '<span class="tw-dual tw-lay tw-lay-d">' + h.slice(DUAL_OPEN.length, -7) + ov + '</span>';
            }
            return `<span class="tw-dual tw-lay"><span class="tw-dual-b">${h}</span>${ov}</span>`;
        } catch (e) { return null; }
    }
    function quranRenderClusters(clusters) {
        const ly = quranRenderLayers(clusters);
        return ly !== null ? ly : quranRenderClustersBase(clusters);
    }
    // نص عادي (من غير تلوين تجويد) فيه علامات وقف لازقة: نفس الطبقات عشان العلامة تاخد لونها
    function quranRenderPlainWithWaqf(text) {
        const t = quranNormalizeTanweenForFont(String(text));
        if (!quranMaddMarkOnlyActive() || !QURAN_WAQF_ATTACHED_RE.test(t)) return escapeHtml(t);
        return t.split(/(\s+)/).map(tok => {
            if (!tok || /^\s+$/.test(tok) || !QURAN_WAQF_ATTACHED_RE.test(tok) || !/[\u0621-\u064A\u0671-\u06D3]/.test(tok)) return escapeHtml(tok);
            const r = quranRenderLayers([{ text: tok, cls: null }]);
            return r !== null ? r : escapeHtml(tok);
        }).join('');
    }

    // ===== لون علامات الوقف والسجدة: بيتحسب أوتوماتيك من ألوان التطبيق الحالية =====
    // بيفضل واضح على خلفية الكارت، ومختلف عن لون النص ولون التطبيق وألوان التجويد كلها (حتى لو اتغيّرت). نقطة البداية عنابي/وردي.
    function quranUpdateWaqfColor() {
        try {
            const b = document.body, cs = getComputedStyle(b);
            const probe = document.createElement('span');
            b.appendChild(probe);
            const toRgb = v => {
                v = (v || '').trim(); if (!v) return null;
                probe.style.color = ''; probe.style.color = v;
                const m = getComputedStyle(probe).color.match(/[\d.]+/g);
                return m && m.length >= 3 ? [+m[0], +m[1], +m[2]] : null;
            };
            const get = n => toRgb(cs.getPropertyValue(n));
            const bg = get('--card-bg') || get('--bg-main') || [15, 22, 38];
            const light = b.getAttribute('data-theme') === 'light';
            const others = ['--text-primary', '--accent', '--tw-qalqalah', '--tw-iqlab', '--tw-idgham', '--tw-idgham-ng', '--tw-ikhfa', '--tw-ghunnah', '--tw-izhar', '--tw-hams', '--tw-madd-n', '--tw-madd-p', '--tw-madd-o', '--tw-madd-m']
                .map(get).filter(Boolean);
            probe.remove();
            const lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
            const lum = c => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
            const contrast = (a, c) => { const x = lum(a), y = lum(c); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
            const lab = c => {
                const r = lin(c[0]), g = lin(c[1]), bl = lin(c[2]);
                let x = (0.4124 * r + 0.3576 * g + 0.1805 * bl) / 0.95047, y = 0.2126 * r + 0.7152 * g + 0.0722 * bl, z = (0.0193 * r + 0.1192 * g + 0.9505 * bl) / 1.08883;
                const f = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
                x = f(x); y = f(y); z = f(z);
                return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
            };
            const dE = (a, c) => { const p = lab(a), q = lab(c); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
            const hsl = (h, s, l) => { s /= 100; l /= 100; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); return [Math.round(255 * f(0)), Math.round(255 * f(8)), Math.round(255 * f(4))]; };
            const score = c => contrast(c, bg) >= 4.5 ? Math.min.apply(null, others.map(o => dE(c, o))) : -1;
            const lightBg = lum(bg) > 0.35; // بنحدد من لمعان الخلفية الفعلي مش من اسم الثيم
            const seed = lightBg ? [139, 30, 74] : [255, 79, 216];
            let best = seed, bestScore = score(seed);
            if (bestScore < 28) { // البداية بتتعارض مع حاجة: دوّر على لون بعيد عن الكل
                const ls = lightBg ? [24, 30, 36, 42] : [58, 66, 74, 82];
                for (let h = 0; h < 360; h += 10) ls.forEach(l => [90, 65].forEach(sat => {
                    const c = hsl(h, sat, l), sc = score(c);
                    if (sc > bestScore) { bestScore = sc; best = c; }
                }));
            }
            const hex = '#' + best.map(v => v.toString(16).padStart(2, '0')).join('');
            if (b.style.getPropertyValue('--tw-waqf').trim().toLowerCase() !== hex) b.style.setProperty('--tw-waqf', hex);
        } catch (e) {}
    }
    (function quranWaqfColorAutoUpdate() {
        let t = null;
        const run = () => { clearTimeout(t); t = setTimeout(quranUpdateWaqfColor, 60); };
        const start = () => {
            quranUpdateWaqfColor();
            const mo = new MutationObserver(run);
            mo.observe(document.body, { attributes: true, attributeFilter: ['style', 'data-theme', 'class'] });
            mo.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'data-theme', 'class'] });
        };
        if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
    })();

    // لو أول حرف في الكلمة ملوّن بإخفاء/إقلاب/إدغام وآخر الكلمة اللي قبلها تنوين (أو نون ساكنة)،
    // نلوّن حرف التنوين (ومعاه الألف لو تنوين فتح بألف) بنفس اللون — الحكم بيشمل الحرفين
    function quranLinkTanweenAcrossWords(prev, cur) {
        if (!prev || !cur || !prev.length || !cur.length) return;
        const first = cur[0];
        // إقلاب: لو التنوين/النون ملوّن إقلاب والحرف اللي بعده باء (من غير لون)، الباء تاخد لون الإقلاب كمان
        if (!first.cls && prev[prev.length - 1].cls === 'tw-iqlab' && /^\u0628/.test(first.text)) {
            first.cls = 'tw-iqlab';
            return;
        }
        if (!first.cls || QURAN_LINK_CLASSES.indexOf(first.cls) === -1) return;
        const L = prev.length - 1;
        let idxs = null;
        if (QURAN_TANWEEN_RE.test(prev[L].text)) {
            idxs = [L];
        } else if (L >= 1 && /^[\u0627\u0649]/.test(prev[L].text) && QURAN_FATHATAN_RE.test(prev[L - 1].text)) {
            idxs = [L - 1, L]; // مثال: مَرَضًا — الضاد والألف
        } else if (/^[\u0645\u0646]/.test(prev[L].text) && !/[\u064B-\u0651\u0656\u0657\u065E\u0670]/.test(prev[L].text.slice(1))) {
            // نون أو ميم ساكنة آخر الكلمة (النص العثماني بيشيل السكون كتير، فبنعتبرها ساكنة لو من غير حركة):
            // مثال: هُمْ بِ (إخفاء شفوي) — الميم والباء بنفس اللون، ومَن يَقُولُ، ومِنۢ بَعْدِ
            idxs = [L];
        }
        if (!idxs) return;
        // بنلوّن بس الحروف اللي لسه ملهاش لون (مثلاً الألف ممكن تكون ملوّنة من بيانات التجويد والضاد لأ)
        idxs.forEach(i => { if (!prev[i].cls) prev[i].cls = first.cls; });
    }

    // بتشيل أول wordCount كلمة من نص عادي (مش HTML) — نسخة مبسّطة من quranStripLeadingWords
    // مستخدمة هنا لأن a.text نص صافي من غير أي وسوم أصلًا
    function quranStripLeadingPlainWords(text, wordCount) {
        let i = 0, words = 0;
        while (i < text.length && words < wordCount) {
            while (i < text.length && /\s/.test(text[i])) i++;
            while (i < text.length && !/\s/.test(text[i])) i++;
            words++;
        }
        return text.slice(i).replace(/^\s+/, '');
    }

    // الدالة الأساسية: بتاخد نص الآية بتاع الخط المختار (baseText) + مواقع التجويد (tajweedPositions)،
    // وبترجع HTML ملوّن فوق حروف baseText نفسها بالظبط (نفس شكل الخط المختار)، بدقة الحرف+حركته —
    // مش استبدال بنص من مصدر تاني، ومش تلوين الكلمة كاملة. لو عدد كلمات المصدرين مش متطابق في الآية
    // كلها (حالة نادرة بتظهر في تقرير المرحلة 3 — 8 آيات من أصل 6236 وقت كتابة هذا التعليق، زي
    // 2:72 و13:37 و15:7)، بدل ما نوقف تلوين الآية كلها زي الأول، بنحاول نحاذي كلمات المصدر والهدف
    // بأطول تتابع مشترك (LCS، شوف quranAlignWordsLCS فوق) ونلوّن كل كلمة اتلاقالها مقابل واضح،
    // ونسيب الكلمة الزيادة/الناقصة (لو فيه) من غير لون بدل تخمين لونها غلط
    // نص القرآن المحلي بيكتب التنوين زي المصحف المدني بالظبط:
    //  - متراكب (ٌ ً ٍ) قبل حروف الحلق (إظهار)
    //  - متتابع/مفتوح (ٞ ٗ ٖ بعلامات تانزيل القديمة) قبل باقي الحروف (إخفاء/إدغام/إقلاب)
    // الخط الافتراضي بيرسم علامات تانزيل القديمة صح. الخطوط الحديثة (v18/v22/ديجيتال خط) متصممة على علامات
    // يونيكود الرسمية للمتتابع (U+08F0 فتحتين، U+08F1 ضمتين، U+08F2 كسرتين) فبنحوّلها ليها بدل ما نمسح الفرق.
    // الخطوط الهندية/النستعليق ماعندهاش الشكل ده فبنرجّعها لتنوين عادي.
    const QURAN_FONTS_UNICODE_OPEN_TANWEEN = ['hafs18', 'hafssmart8', 'uthmani1', 'uthmani3'];
    function quranNormalizeTanweenForFont(text) {
        let id = 'default';
        try { id = quranSelectedFontId; } catch (e) {}
        if (!text || id === 'default') return text;
        // ديجيتال خط إندوباك مصمم على السكون العادي (U+0652) مش السكون العثماني (U+06E1)؛ الرمز الغريب كان بيترسم من خط احتياطي بحجم/مكان مختلف
        if (id === 'digitalKhattIndoPak') text = text.replace(/\u06E1/g, '\u0652');
        // عثماني (الإصدار الكامل) v18: التنوين المفتوح (U+0656/0657/065E) بيترسم صح بالرمز الأصلي؛ تحويله لـ U+08F0-08F2 كان بيرسمه من خط احتياطي صغير وطالع فوق
        if (id === 'hafs18') return text;
        const useOpen = QURAN_FONTS_UNICODE_OPEN_TANWEEN.indexOf(id) !== -1;
        return text.replace(/[\u0656\u0657\u065E](?=[\u0627\u0649]?[\u06D6-\u06ED]*(?:\s|$))/g, function (m) {
            if (useOpen) return m === '\u065E' ? '\u08F1' : (m === '\u0657' ? '\u08F0' : '\u08F2');
            return m === '\u065E' ? '\u064C' : (m === '\u0657' ? '\u064B' : '\u064D');
        });
    }

    // علامات التنوين (العادي + المفتوح بتاع تانزيل + المفتوح الجديد)
    const QURAN_TANWEEN_RE = /[\u064B-\u064D\u0656\u0657\u065E\u06E2\u08F0-\u08F2]/; // \u06E2 = ميم صغيرة فوق (تنوين الإقلاب: أَلِيمُۢ، مِنۢ)
    const QURAN_FATHATAN_RE = /[\u064B\u0657\u08F0]/;
    const QURAN_LINK_CLASSES = ['tw-ikhfa', 'tw-iqlab', 'tw-idgham', 'tw-idgham-ng'];

    // ===== الإظهار (حلقي + شفوي) — محسوب من النص نفسه وقت العرض، مش من بيانات التجويد (المصدر مفيهوش إظهار) =====
    // تقديري: بيتحسب على حدود الكلمات بس (آخر حرف في الكلمة اللي قبل + أول حرف في الكلمة اللي بعد)،
    // ومش بيتحسب في آخر الآية (مفيش حرف بعده). الزرار في إعدادات التجويد بيشغّله ويوقّفه لوحده.
    // المدود: مطفية افتراضيًا (عشان الشاشة ماتبقاش ملوّنة زيادة)، وبتشتغل بزرار لوحده في إعدادات التجويد
    let quranMaddEnabled = false;
    try { quranMaddEnabled = (localStorage.getItem('quranMaddColoring') === '1'); } catch (e) {}
    // طريقة عرض الأحكام: 'colors' ألوان بس | 'names' اسم الحكم فوقه بس | 'both' الاتنين
    let quranTajweedDisplayMode = 'colors';
    try { const _m = localStorage.getItem('quranTajweedDisplayMode'); if (_m === 'names' || _m === 'both') quranTajweedDisplayMode = _m; } catch (e) {}
    const QURAN_TAJWEED_LABELS = {
        'tw-qalqalah': 'قلقلة', 'tw-iqlab': 'إقلاب', 'tw-idgham': 'إدغام بغنة', 'tw-idgham-ng': 'إدغام بلا غنة',
        'tw-ikhfa': 'إخفاء', 'tw-ghunnah': 'غنة', 'tw-izhar': 'إظهار',
        'tw-madd-n': 'مد طبيعي', 'tw-madd-p': 'مد جائز', 'tw-madd-o': 'مد واجب', 'tw-madd-m': 'مد لازم', 'tw-hams': 'همس'
    };
    function quranTajweedLabelsActive() { return quranTajweedDisplayMode !== 'colors'; }
    let quranIzharEnabled = false;
    try { quranIzharEnabled = (localStorage.getItem('quranIzharColoring') === '1'); } catch (e) {}
    // صفة الهمس: حروف (فحثه شخص سكت) لما تكون ساكنة (سكون U+0652 أو U+06E1) — محسوبة من النص نفسه
    let quranHamsEnabled = false;
    try { quranHamsEnabled = (localStorage.getItem('quranHamsLabel') === '1'); } catch (e) {}
    const QURAN_HAMS_LETTERS = '\u0641\u062D\u062B\u0647\u0634\u062E\u0635\u0633\u0643\u062A';
    function quranApplyHamsToClusters(clusters) {
        if (!quranHamsEnabled) return;
        clusters.forEach(c => {
            if (c.cls || !c.text) return;
            const t = c.text;
            if (QURAN_HAMS_LETTERS.indexOf(t[0]) === -1) return;
            const rest = t.slice(1);
            if (/[\u0652\u06E1]/.test(rest) && !/[\u064B-\u0651\u0653\u0656\u0657\u065E\u0670]/.test(rest)) c.cls = 'tw-hams';
        });
    }
    // حروف الحلق: ء أ إ ؤ ئ (+ آ لأن أولها همزة) ه ع ح غ خ
    const QURAN_IZHAR_THROAT_RE = /^[\u0621\u0622\u0623\u0624\u0625\u0626\u0647\u0639\u062D\u063A\u062E]/;
    // أي حركة حقيقية (فتحة/ضمة/كسرة/تنوين/شدة/تانزيل المفتوح/خنجرية/مدّة...) معناها الحرف مش ساكن.
    // السكون (U+0652 و U+06E1) وعلامات الوقف مش بتتحسب حركة. المدّة (U+0653) بتبعد الحرف عن الحساب (أسماء الحروف زي الٓمٓ)
    const QURAN_IZHAR_VOWEL_RE = /[\u064B-\u0651\u0653\u0656\u0657\u065E\u0670\u0618-\u061A\u08F0-\u08F2]/;
    function quranIzharIsSakin(clusterText, baseCh) {
        return clusterText[0] === baseCh && !QURAN_IZHAR_VOWEL_RE.test(clusterText.slice(1));
    }
    // prev/cur = مصفوفات كلاسترات (حرف + حركته) لكلمتين متجاورتين. بتلوّن في prev بس، ومش بتلمس أي حرف اتلوّن قبل كده
    function quranApplyIzharAcrossWords(prev, cur) {
        if (!quranIzharEnabled) return;
        if (!prev || !cur || !prev.length || !cur.length) return;
        const firstCh = /^\u0627\u0653/.test(cur[0].text) ? '\u0622' : cur[0].text[0]; // آ المركّبة = همزة (مِنْ ءَامَنَ)
        const L = prev.length - 1;
        const last = prev[L].text;
        let idxs = null;
        if (QURAN_TANWEEN_RE.test(last)) {
            // إظهار حلقي: تنوين قبل حرف حلق
            if (QURAN_IZHAR_THROAT_RE.test(firstCh)) idxs = [L];
        } else if (L >= 1 && /^[\u0627\u0649]/.test(last) && QURAN_FATHATAN_RE.test(prev[L - 1].text)) {
            // تنوين فتح بألف أو ألف مقصورة (مَرَضًا، هُدًى): نلوّن الحرف والألف
            if (QURAN_IZHAR_THROAT_RE.test(firstCh)) idxs = [L - 1, L];
        } else if (quranIzharIsSakin(last, '\u0646')) {
            // إظهار حلقي: نون ساكنة (غالبًا من غير سكون في النص) قبل حرف حلق
            if (QURAN_IZHAR_THROAT_RE.test(firstCh)) idxs = [L];
        } else if (quranIzharIsSakin(last, '\u0645')) {
            // إظهار شفوي: ميم ساكنة قبل أي حرف غير الباء والميم
            if (firstCh !== '\u0628' && firstCh !== '\u0645') idxs = [L];
        }
        if (!idxs) return;
        // لو أي حرف منهم اتلوّن قبل كده (من البيانات أو من الربط) نسيبه زي ما هو
        if (idxs.some(i => prev[i].cls)) return;
        idxs.forEach(i => { prev[i].cls = 'tw-izhar'; });
    }

    // ===== تعويض المدود الناقصة من النص نفسه =====
    // لو بيانات التجويد ما علّمتش علامة مد (ألف خنجرية ٰ أو موجة ٓ) في موضع، بنلوّنها من النص:
    // بعدها حرف مشدد/ساكن = لازم | بعدها همزة في نفس الكلمة = واجب | آخر الكلمة وبعدها همزة في الكلمة اللي بعدها = جائز | غير كده = طبيعي
    const QURAN_HAMZA_START_RE = /^[\u0621\u0623\u0625\u0624\u0626\u0622]/;
    function quranSetFallbackMadd(c, cls) {
        if (!cls) return;
        c.cls = cls;
        if (quranMaddMarkOnlyActive() && quranMaddIsMarkOnly(c.text)) c.maddMarksOnly = true;
    }
    // حرف مد عادي من غير علامة عليه: ألف بعد فتحة (فَلَا، أَمَّا، مَا) / واو بعد ضمة (يَقُولُ) / ياء بعد كسرة (فِي) / ألف مقصورة بعد فتحة
    // الحرف لازم يكون لوحده من غير أي حركة أو سكون أو شدة أو علامة «حرف زايد» (۟)، والحرف اللي قبله من غير تنوين
    function quranIsPlainMaddLetter(clusters, i) {
        const c = clusters[i], p = clusters[i - 1];
        if (!p || !c || c.text.length !== 1) return false;
        const b = c.text;
        if (b === '\u0627' || b === '\u0649') return /\u064E/.test(p.text) && !/[\u064B-\u064D\u0652\u0653\u0656\u0657\u065E\u0670\u08F0-\u08F2]/.test(p.text);
        if (b === '\u0648') return /\u064F/.test(p.text) && !/[\u064B-\u064D\u0652\u0653\u0656\u0657\u065E\u0670\u08F0-\u08F2]/.test(p.text);
        if (b === '\u064A') return /\u0650/.test(p.text) && !/[\u064B-\u064D\u0652\u0653\u0656\u0657\u065E\u0670\u08F0-\u08F2]/.test(p.text);
        return false;
    }
    // واو الجماعة وبعدها ألف ساكتة آخر الكلمة (آمَنُواْ، كَفَرُواْ، عَمِلُواْ): النص الفعلي بيكتب الألف دي بسكون عادي (ْ) أو بعلامة ۟ (U+06DF)،
    // وفي الحالتين الألف مش مد ولا بتعطّل حكم الواو (الواو مد طبيعي، أو جائز لو الكلمة اللي بعدها أولها همزة)
    function quranIsSilentAlefTail(clusters, i) {
        const c = clusters[i], nx = clusters[i + 1];
        return !!c && !!nx && i + 1 === clusters.length - 1 && c.text.charAt(0) === '\u0648' && /^\u0627[\u0652\u06DF]/.test(nx.text);
    }
    // لام + (تطويلة/همزة) + ألف (لَلْـَٔاخِرَةُ): لون المد بتاع الألف بس. لو البيانات وقّعته على اللام أو التطويلة/الهمزة بننقله للألف
    function quranFixLamHamzaAlef(clusters) {
        const isM = c => !!(c && c.cls && c.cls.indexOf('tw-madd') === 0);
        for (let i = 2; i < clusters.length; i++) {
            const a = clusters[i], h = clusters[i - 1], l = clusters[i - 2];
            if (!a || !h || !l || a.text !== '\u0627') continue;
            if (!/^[\u0640\u0621\u0623]/.test(h.text) || !/[\u0654\u0621\u0623]/.test(h.text) || l.text.charAt(0) !== '\u0644') continue;
            const src = isM(a) ? a : (isM(h) ? h : (isM(l) ? l : null));
            if (!src) continue;
            a.cls = src.cls; a.maddMarksOnly = false;
            [h, l].forEach(x => { if (isM(x)) { x.cls = null; x.maddMarksOnly = false; } });
        }
    }
    // مراجعة المدود اللي جاية من بيانات المصدر على حروف المد العادية (ا / و / ي من غير علامة): لو الحكم مش مطابق للنص نفسه نمسحه،
    // وبعدها quranApplyMaddFallback يحسبه صح من النص (طبيعي / واجب / جائز / لازم).
    //  - لازم: لازم يكون بعد حرف المد حرف مشدد أو ساكن في نفس الكلمة (الضَّالِّين، الحَاقَّة)
    //  - واجب: لازم يكون بعد حرف المد همزة في نفس الكلمة (جَاءَ، السَّمَاءِ)
    //  - الألف/الواو الساكتة اللي عليها (۟) مش مد أصلًا (آمَنُوا۟: الواو مد طبيعي والألف الساكتة من غير لون)
    function quranAuditMaddClusters(clusters) {
        clusters.forEach((c, i) => {
            if (!c.cls || c.cls.indexOf('tw-madd') !== 0 || !c.text) return;
            if (/\u06DF/.test(c.text)) { c.cls = null; c.maddMarksOnly = false; return; }
            if (c.cls !== 'tw-madd-m' && c.cls !== 'tw-madd-o') return;
            if (!quranIsPlainMaddLetter(clusters, i)) return;
            const nx = clusters[i + 1];
            let ok;
            if (c.cls === 'tw-madd-m') ok = !!nx && !quranIsSilentAlefTail(clusters, i) && /[\u0651\u0652\u06E1]/.test(nx.text);
            else ok = !!nx && QURAN_HAMZA_START_RE.test(nx.text);
            if (!ok) { c.cls = null; c.maddMarksOnly = false; }
        });
    }
    // ===== حساب حكم المد من النص نفسه (بدل ما نعتمد على كود المصدر) =====
    // عشان النتيجة تطلع واحدة على أي جهاز ومهما كانت نسخة بيانات التجويد المخزّنة.
    // المصدر بيحدد بس «فين المد»، والحكم بيتحسب هنا:
    //  بعده حرف مشدد أو ساكن في نفس الكلمة = لازم | بعده همزة في نفس الكلمة = واجب
    //  آخر الكلمة والكلمة اللي بعدها أولها همزة = جائز (منفصل) | غير كده = طبيعي
    //  مد الصلة (هُۥ / بِهِۦ): قبل همزة = جائز، غير كده طبيعي | يَٰٓأَيُّهَا و هَٰٓؤُلَآءِ و هَٰٓأَنتُمْ = جائز (منفصل)
    //  الحرف الساكت (ا۟ بعد واو الجماعة) مش مد | فواتح السور (الٓمٓ: حرف عليه مدّة بس) = لازم
    function quranIsHamzaCluster(c) {
        if (!c || !c.text) return false;
        if (QURAN_HAMZA_START_RE.test(c.text)) return true;
        return /^\u0640/.test(c.text) && /\u0654/.test(c.text); // تطويلة + همزة (ٱلْـَٔاخِرَةِ)
    }
    // همزة قطع في أول الكلمة اللي بعدها (مد منفصل). «ءَا» بتتكتب آ مركّبة (ا + مدّة U+0653) بعد quranMaddifyHamza
    // (عَلَىٰٓ ءَاذَانِهِمْ، رَبَّنَآ ءَاتِنَا) فلازم تتحسب همزة هي كمان. دي لأول الكلمة بس، مش لحروف جوه الكلمة
    function quranWordStartsWithHamza(c) {
        return quranIsHamzaCluster(c) || (!!c && /^\u0627\u0653/.test(c.text || ''));
    }
    function quranMaddClassFromText(clusters, i, nextWord) {
        const c = clusters[i];
        const t = c.text;
        if (/\u06DF/.test(t)) return null; // حرف ساكت
        const base = t.charAt(0);
        const hasDagger = /\u0670/.test(t), hasWave = /\u0653/.test(t) || base === '\u0622';
        const hasSilah = /[\u06E5\u06E6]/.test(t);
        const plain = !hasDagger && !hasWave && !hasSilah && quranIsPlainMaddLetter(clusters, i);
        if (!hasDagger && !hasWave && !hasSilah && !plain) return undefined; // مش مد معروف: سيبه زي ما هو
        let nx = clusters[i + 1];
        // ألف ساكتة (ا۟) آخر الكلمة بعد واو الجماعة: الكلمة عمليًا خلصت عند حرف المد
        if (nx && i + 1 === clusters.length - 1 && /^\u0627/.test(nx.text) && /\u06DF/.test(nx.text)) nx = null;
        if (nx && quranIsSilentAlefTail(clusters, i)) nx = null;
        const nw = nextWord && nextWord.length ? nextWord[0] : null;
        const lastWordOfAyah = !nextWord;
        if (hasSilah && base === '\u0647') {
            if (!nw) return 'tw-madd-n';
            if (/^\u0671/.test(nw.text)) return null;
            return quranWordStartsWithHamza(nw) ? 'tw-madd-p' : 'tw-madd-n';
        }
        // فواتح السور: حرف (مش ا/و/ي) عليه مدّة بس من غير خنجرية
        if (hasWave && !hasDagger && base !== '\u0622' && !/[\u0627\u0648\u064A\u0649\u0621\u0623\u0625\u0624\u0626]/.test(base)) return 'tw-madd-m'; // الهمزة اللي عليها مدّة (ٱلۡأٓخِرَةُ) مش من فواتح السور: دي ألف المد بعد الهمزة، فبتكمّل على الحساب العادي تحت
        // يَٰٓأَيُّهَا / هَٰٓؤُلَآءِ / هَٰٓأَنتُمْ: منفصل
        if (hasDagger && hasWave && /[\u064A\u0647]/.test(base) && i <= 1 && quranIsHamzaCluster(nx)) return 'tw-madd-p';
        if (nx) {
            if (/[\u0651\u0652\u06E1]/.test(nx.text)) return 'tw-madd-m';
            if (quranIsHamzaCluster(nx)) return 'tw-madd-o';
            // مد عارض للسكون: آخر آية (وقف)، وبعد حرف المد حرف واحد بس هو آخر الكلمة (الرَّحِيمِ، تَقْوِيمٍ) = جائز ٢/٤/٦
            if (lastWordOfAyah && i + 2 === clusters.length && !/[\u0651\u0652\u06E1]/.test(nx.text)) return 'tw-madd-p';
            return 'tw-madd-n';
        }
        // آخر الكلمة
        if (plain && nw && /^\u0671/.test(nw.text)) return null; // حرف المد بيتحذف وصلًا قبل همزة الوصل لالتقاء الساكنين (أَمَّا ٱلسَّائِلَ، وَعَمِلُوا ٱلصَّٰلِحَٰتِ): الواو بعد ما الألف الساكتة بتتشال بتبقى آخر الكلمة فبتتحذف برضه
        return quranWordStartsWithHamza(nw) ? 'tw-madd-p' : 'tw-madd-n';
    }
    function quranRecomputeMaddClasses(parts) {
        if (!quranMaddEnabled) return;
        parts.forEach((part, pi) => {
            const next = parts[pi + 1] ? parts[pi + 1].clusters : null;
            part.clusters.forEach((c, i) => {
                if (!c.cls || c.cls.indexOf('tw-madd') !== 0) return;
                const r = quranMaddClassFromText(part.clusters, i, next);
                if (r === undefined) return;
                if (r === null) { c.cls = null; c.maddMarksOnly = false; return; }
                c.cls = r;
            });
        });
    }
    // خطوة هـ: أنواع مد ماكانتش بتتلوّن (أو بتتلوّن ناقص)
    //  - تمكين: ياء مشددة مكسورة وبعدها ياء مدية ساكنة (حُيِّيتُم، ٱلنَّبِيِّـۧنَ) — وصلاً ووقفاً، في أي مكان — بتتلوّن بلون الطبيعي
    //  - عوض: ألف (أو ى) بعد تنوين الفتح آخر كلمة في الآية — وقفاً بس — بتتلوّن بلون الطبيعي
    //  - لين: واو/ياء ساكنة بعد فتحة وبعدها حرف واحد بس آخر كلمة في الآية — وقفاً بس — بتتلوّن بلون الجائز
    // الوقف في الأول على آخر كلمة في كل آية بس (زي ما الخطة بتقول). النوع بيتحدد وقت الضغطة المطولة في quranTxClassify
    function quranApplyMissingMaddTypes(parts) {
        if (!quranMaddEnabled || !parts || !parts.length) return;
        const FATH = /[\u064B\u0657\u08F0]/;
        const VOWEL_OR_SHADDA = /[\u064B-\u0651\u0653-\u065F\u0670]/; // أي حركة/شدة/تنوين/مدّة/خنجرية (السكون \u0652 و\u06E1 مش داخل هنا)
        const isMadd = c => !!c.cls && c.cls.indexOf('tw-madd') === 0;
        const setCls = (c, cls) => { c.cls = cls; c.maddMarksOnly = false; };
        parts.forEach((part, pi) => {
            const cl = part.clusters;
            // تمكين (كل الكلمات)
            for (let j = 0; j + 1 < cl.length; j++) {
                const y = cl[j], k = cl[j + 1];
                if (y.text.charAt(0) !== '\u064A' || y.text.indexOf('\u0651') < 0 || y.text.indexOf('\u0650') < 0) continue;
                const t2 = k.text;
                const madYa = (t2.charAt(0) === '\u064A' && !VOWEL_OR_SHADDA.test(t2.slice(1))) || (t2.charAt(0) === '\u0640' && t2.indexOf('\u06E7') >= 0);
                if (!madYa || k.cls) continue; // لو متلوّن بحكم تاني (زي عارض في آخر الآية) سيبه
                setCls(k, 'tw-madd-n');
            }
            if (pi !== parts.length - 1) return; // وقفاً: آخر كلمة في الآية بس
            const n = cl.length;
            // عوض: [حرف + تنوين فتح][ا أو ى] في آخر الكلمة (من غير التاء المربوطة)
            if (n >= 2) {
                const last = cl[n - 1], prev = cl[n - 2];
                const b = last.text.charAt(0);
                if ((b === '\u0627' || b === '\u0649') && !VOWEL_OR_SHADDA.test(last.text.slice(1)) && last.text.indexOf('\u06DF') < 0 &&
                    FATH.test(prev.text) && prev.text.charAt(0) !== '\u0629' && (!last.cls || isMadd(last))) {
                    setCls(last, 'tw-madd-n');
                }
            }
            // لين: [حرف مفتوح][و/ي ساكنة][آخر حرف]
            if (n >= 3) {
                const y = cl[n - 2], p = cl[n - 3], last = cl[n - 1];
                const b = y.text.charAt(0);
                if ((b === '\u0648' || b === '\u064A') && !VOWEL_OR_SHADDA.test(y.text.slice(1)) &&
                    p.text.indexOf('\u064E') >= 0 && !/[\u064F\u0650\u0652\u06E1]/.test(p.text) &&
                    /[\u0621-\u063F\u0641-\u064A\u0671-\u06D3]/.test(last.text.charAt(0)) && last.text.indexOf('\u06DF') < 0 &&
                    (!y.cls || isMadd(y))) {
                    setCls(y, 'tw-madd-p');
                }
            }
        });
    }
    function quranApplyMaddFallback(clusters) {
        if (!quranMaddEnabled) return;
        clusters.forEach((c, i) => {
            if (c.cls || !c.text) return;
            const nx = clusters[i + 1];
            // مد الصلة الصغرى: هاء الضمير + واو/ياء صغيرة (هُۥ / هِۦ) — المصدر مابيلوّنهاش، فبنحسبها هنا.
            // قبل همزة قطع = جائز، غير كده (وفي آخر الآية) = طبيعي، وقبل همزة الوصل ٱ مفيش صلة. العلامة الصغيرة بس هي اللي بتتلوّن.
            if (!nx && c.text.charAt(0) === '\u0647' && /[\u06E5\u06E6]/.test(c.text) && !/[\u0653\u0670]/.test(c.text)) { c.maddSilah = true; c.maddPending = true; return; }
            if (!/[\u0653\u0670]/.test(c.text)) {
                // مد طبيعي/واجب/لازم على حرف المد العادي (بيتلوّن الحرف نفسه)
                if (!quranIsPlainMaddLetter(clusters, i)) return;
                c.maddPlain = true;
                if (!nx) { c.maddPending = true; return; }
                if (quranIsSilentAlefTail(clusters, i)) { quranSetFallbackMadd(c, 'tw-madd-n'); return; } // واو الجماعة + ألف ساكتة: طبيعي، وquranRecomputeMaddClasses بتحوّله جائز لو الكلمة اللي بعدها أولها همزة
                if (/[\u0651\u0652\u06E1]/.test(nx.text)) quranSetFallbackMadd(c, 'tw-madd-m');
                else if (QURAN_HAMZA_START_RE.test(nx.text)) quranSetFallbackMadd(c, 'tw-madd-o');
                else quranSetFallbackMadd(c, 'tw-madd-n');
                return;
            }
            if (!nx) { c.maddPending = true; return; }
            if (/[\u0651\u0652\u06E1]/.test(nx.text)) quranSetFallbackMadd(c, 'tw-madd-m');
            else if (QURAN_HAMZA_START_RE.test(nx.text)) quranSetFallbackMadd(c, 'tw-madd-o');
            else quranSetFallbackMadd(c, 'tw-madd-n');
        });
    }
    function quranApplyMaddAcrossWords(prev, cur) {
        if (!quranMaddEnabled || !prev || !prev.length) return;
        const last = prev[prev.length - 1];
        if (!last.maddPending) return;
        last.maddPending = false;
        if (last.maddSilah && cur && cur.length && /^\u0671/.test(cur[0].text)) return; // الصلة قبل همزة الوصل بتسقط
        // حرف المد العادي قبل همزة الوصل (ٱ) بيتحذف في الوصل (أَمَّا ٱلسَّائِلَ) فمابيتلوّنش
        if (last.maddPlain && cur && cur.length && /^\u0671/.test(cur[0].text)) return;
        const hamzaNext = cur && cur.length && quranWordStartsWithHamza(cur[0]);
        quranSetFallbackMadd(last, hamzaNext ? 'tw-madd-p' : 'tw-madd-n');
    }
    function quranFinalizeMaddPending(clusters) {
        if (!clusters || !clusters.length) return;
        const last = clusters[clusters.length - 1];
        if (last.maddPending) { last.maddPending = false; quranSetFallbackMadd(last, 'tw-madd-n'); }
    }

    // همزة + فتحة + ألف في أول الكلمة (ءَامَنُوا، ٱلْـَٔاخِرَةِ، وَبِٱلْـَٔاخِرَةِ، وَلَلْـَٔاخِرَةُ، ٱلْـَٔانَ) بنكتبها آ (ألف + مدّة)
    // عشان علامة المد تتلوّن بلون المد الطبيعي. بيتقبل قبلها حروف الجر/العطف (و ف ب ك ل) و«ال» و«لل».
    // الهمزة اللي جوه الكلمة (رَءَا، سَيِّـَٔاتِ) مابنلمسهاش لأن ده مد واجب/غير كده
    const QURAN_MK = '[\\u0610-\\u061A\\u064B-\\u065F\\u0670\\u06D6-\\u06ED]';
    const QURAN_HAMZA_MADDAH_RE = new RegExp('^((?:[\\u0648\\u0641\\u0628\\u0643\\u0644]' + QURAN_MK + '*){0,2}(?:[\\u0671\\u0627]?' + QURAN_MK + '*\\u0644' + QURAN_MK + '*)?)(?:[\\u0621\\u0623]\\u064E|\\u0640(?:\\u064E\\u0654|\\u0654\\u064E))\\u0627(?!' + QURAN_MK + ')');
    function quranMaddifyHamza(text) {
        if (!text) return text;
        return text.split(/(\s+)/).map(function (w) {
            // همزة+ألف بعد لام (الآخرة وأشباهها): الرسم العثماني همزة ثم ألف من غير موجة، فنسيبها زي ما هي
            return QURAN_HAMZA_MADDAH_RE.test(w) ? w.replace(QURAN_HAMZA_MADDAH_RE, function (m, pre) { return new RegExp('\\u0644' + QURAN_MK + '*$').test(pre) ? m : pre + '\u0627\u0653'; }) : w;
        }).join('');
    }

    function quranApplyTajweedToText(baseText, tajweedPositions) {
        baseText = quranNormalizeTanweenForFont(baseText);
        if (quranMaddEnabled) baseText = quranMaddifyHamza(baseText);
        const hasRanges = !!(tajweedPositions && Array.isArray(tajweedPositions.ranges) && tajweedPositions.ranges.length);
        // الإظهار بيتحسب من النص نفسه، فآية من غير أي حكم من البيانات ممكن يكون فيها إظهار برضه (لو التلوين شغال)
        if (!hasRanges && !(tajweedPositions && (quranIzharEnabled || quranHamsEnabled || quranMaddEnabled))) {
            return quranRenderPlainWithWaqf(baseText);
        }
        const plainText = hasRanges ? tajweedPositions.plainText : '';
        const { words: sourceWords } = quranBuildWordSpans(plainText);
        const { tokens: targetTokens, words: targetWords } = quranBuildWordSpans(baseText);
        const wordRangesMap = hasRanges ? quranMapRangesToWords(plainText, tajweedPositions.ranges) : {};

        // لو عدد كلمات المصدر والهدف متطابق، كل كلمة هدف بتقابل نفس رقم كلمة المصدر مباشرة
        // (زي الأول بالظبط، أسرع وأدق). لو مش متطابق، بنحاذي بـ LCS على مستوى الكلمة (شوف فوق)
        let targetWordToSource;
        if (!hasRanges) {
            targetWordToSource = targetWords.map(() => -1); // مفيش بيانات تلوين للآية دي — الإظهار بس هو اللي ممكن يتلوّن
        } else if (sourceWords.length === targetWords.length) {
            targetWordToSource = targetWords.map((_, i) => i);
        } else {
            console.warn('quranApplyTajweedToText: word count mismatch — استخدام محاذاة LCS احتياطية', sourceWords.length, targetWords.length);
            const sourceWordTexts = sourceWords.map(w => plainText.slice(w.start, w.end));
            const targetWordTexts = targetWords.map(w => baseText.slice(w.start, w.end));
            targetWordToSource = quranAlignWordsLCS(sourceWordTexts, targetWordTexts);
        }

        let wordCounter = 0;
        let out = '';
        const parts = [];
        let prevWordPart = null; // آخر كلمة ملوّنة (عشان نربط التنوين بالحرف اللي بعده)
        targetTokens.forEach((tok, idx) => {
            if (idx % 2 === 0) {
                if (tok.length > 0 && quranTokenHasLetter(tok)) {
                    const srcIdx = targetWordToSource[wordCounter];
                    const wordRanges = srcIdx >= 0 ? wordRangesMap[srcIdx] : null;
                    if (wordRanges && wordRanges.length) {
                        const sourceWord = sourceWords[srcIdx];
                        const sourceWordText = plainText.slice(sourceWord.start, sourceWord.end);
                        const clusters = quranColorWordByClusters(sourceWordText, tok, wordRanges);
                        // الأحكام والمدود كل واحد ليه زرار لوحده: اللي مقفول بيتشال لونه (واسمه) من غير ما يأثر على التاني.
                        // الشطب (نوع بنوعه) مش بيتطبق هنا: الحساب بيكمل بكل الأنواع، والشطب بيتطبق في الآخر على النوع النهائي بس
                        clusters.forEach(c => {
                            if (!c.cls) return;
                            const isMadd = c.cls.indexOf('tw-madd') === 0;
                            if (isMadd ? !quranMaddEnabled : !quranTajweedColoringEnabled) c.cls = null;
                        });
                        if (quranMaddEnabled) quranResolveMaddClusters(clusters);
                        quranApplyHamsToClusters(clusters);
                        quranFixLamHamzaAlef(clusters);
                        if (quranMaddEnabled) quranAuditMaddClusters(clusters);
                        quranApplyMaddFallback(clusters);
                        const part = { clusters };
                        quranApplyMaddAcrossWords(prevWordPart && prevWordPart.clusters, clusters);
                        quranLinkTanweenAcrossWords(prevWordPart && prevWordPart.clusters, clusters);
                        quranApplyIzharAcrossWords(prevWordPart && prevWordPart.clusters, clusters);
                        out += '\u0001' + (parts.push(part) - 1) + '\u0002';
                        prevWordPart = part;
                    } else {
                        // كلمة من غير تلوين — لسه ممكن يتلوّن تنوين اللي قبلها لو أول حرفها ملوّن (مش هنا)
                        const plain = quranSplitIntoLetterClusters(tok).map(c => ({ text: c.text, cls: null }));
                        quranApplyHamsToClusters(plain);
                        quranApplyMaddFallback(plain);
                        const part = { clusters: plain };
                        quranApplyMaddAcrossWords(prevWordPart && prevWordPart.clusters, plain);
                        quranLinkTanweenAcrossWords(prevWordPart && prevWordPart.clusters, plain); // لازم برضه عشان الباء بعد الإقلاب
                        quranApplyIzharAcrossWords(prevWordPart && prevWordPart.clusters, plain);
                        out += '\u0001' + (parts.push(part) - 1) + '\u0002';
                        prevWordPart = part;
                    }
                    wordCounter++;
                } else if (tok.length > 0) {
                    // توكن بدون حرف عربي حقيقي (زي علامة وقف قائمة بذاتها) — يتطبع زي ما هو
                    // من غير ما ياخد رقم كلمة (مالوش لون أصلًا وماينفعش يلخبط عدّاد الكلمات)
                    out += escapeHtml(tok);
                }
            } else {
                out += escapeHtml(tok);
            }
        });
        if (prevWordPart) quranFinalizeMaddPending(prevWordPart.clusters);
        quranRecomputeMaddClasses(parts);
        quranApplyMissingMaddTypes(parts); // خطوة هـ: تمكين / عوض / لين
        // الشطب: فلتر عرض أخير على النوع النهائي بعد ما الحساب كله خلص، فكل شطب بيخفي نوعه بس ومايأثرش على نوع تاني
        parts.forEach(p => p.clusters.forEach(c => {
            if (c.cls && quranTajweedStruck.has(c.cls)) { c.cls = null; c.maddMarksOnly = false; }
        }));
        // الرسم بيتم بعد الربط عشان تنوين الكلمة اللي فاتت يتلوّن لو لازم
        quranMarkTajweedLabels(parts);
        return out.replace(/\u0001(\d+)\u0002/g, (m, i) => quranRenderClusters(parts[Number(i)].clusters));
    }

    function renderQuranAyahCardInner(a) {
        const isBookmarked = quranBookmarks.some(b => b.surah === quranCurrentSurah.number && b.ayah === a.numberInSurah);
        const note = quranNotes[`${quranCurrentSurah.number}:${a.numberInSurah}`];
        const isLastRead = !!(quranLastRead && quranLastRead.surah === quranCurrentSurah.number && quranLastRead.ayahNumberInSurah === a.numberInSurah);
        // البسملة بتتكتب فوق نص الآية الأولى، جوه نفس الكارت، لكل سور القرآن ما عدا الفاتحة (البسملة فيها هي الآية 1 نفسها) والتوبة (مالهاش بسملة أصلًا)
        const showInlineBismillah = a.numberInSurah === 1 && quranCurrentSurah.number !== 1 && quranCurrentSurah.number !== 9;
        let bodyHtml;
        if (a.tajweedPositions) {
            // المرحلة 2: التلوين بيتحط فوق نص الخط المختار (a.text) نفسه — مش نص بديل من مصدر تاني —
            // عشان شكل الحروف يفضل مطابق تمامًا لأي خط الشخص مختاره (زي الديجيتال خط أو غيره)
            let baseText = a.text;
            if (showInlineBismillah) baseText = quranStripLeadingPlainWords(baseText, 4);
            bodyHtml = quranApplyTajweedToText(baseText, a.tajweedPositions);
        } else if (a.tajweedHtml) {
            // احتياطي فقط لو مفيش tajweedPositions محسوبة (بيانات قديمة مخزّنة من قبل التحديث ده) —
            // بيستخدم الطريقة القديمة (نص بديل من alquran.cloud) لحد ما يعاد تحميل بيانات التجويد
            bodyHtml = a.tajweedHtml;
        } else {
            bodyHtml = showInlineBismillah ? escapeHtml(quranNormalizeTanweenForFont(a.text)) : quranRenderPlainWithWaqf(a.text);
            if (showInlineBismillah) bodyHtml = quranStripLeadingWords(bodyHtml, 4);
        }
        // سورة التين (٩٥): آخر السورة اللي قبلها (الشرح) "فَٱرْغَب" بتنتهي بباء، فالباء الأولى في البسملة مكتوبة مشدّدة (بِّسْمِ) زي ما هو ظاهر في المصحف المطبوع
        // علامات الوقف اللي واقفة لوحدها (بعد مسافة) بتتلوّن بلون موحد؛ اللي لازقة في حرف سايبينها عشان ماتتفصلش عن حرفها
        bodyHtml = String(bodyHtml).replace(/(^|\s)([\u06D6-\u06DC\u06E9]+)/g, '$1<span class="tw-waqf">$2</span>');
        const bismillahWord = quranCurrentSurah.number === 95 ? 'بِّسْمِ' : 'بِسْمِ';
        const bismillahHtml = showInlineBismillah ? `<div class="quran-ayah-bismillah-inline">${bismillahWord} اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</div>` : '';

        // شارة بداية الجزء — بتتكتب فوق الآية اللي هي أول آية في الجزء
        const juzNumber = QURAN_JUZ_START_MAP[`${quranCurrentSurah.number}:${a.numberInSurah}`];
        const juzMarkerHtml = juzNumber
            ? `<div class="quran-juz-side" title="بداية الجزء ${quranToArabicNum(juzNumber)}"><span class="qjm-icon">${quranJuzMedallionSvg(quranToArabicNum(juzNumber))}</span><span class="qjm-label">الجزء ${quranToArabicNum(juzNumber)}</span></div>`
            : '';

        // شارة ربع الحزب — بتتكتب تحت رقم الآية (أول آية في كل ربع من أرباع الحزب)
        const quarterNumber = QURAN_HIZB_QUARTER_MAP[`${quranCurrentSurah.number}:${a.numberInSurah}`];
        let hizbMarkerHtml = '';
        if (quarterNumber) {
            const hizbNum = Math.ceil(quarterNumber / 4);
            const posInHizb = ((quarterNumber - 1) % 4) + 1;
            if (!(hizbNum === 1 && posInHizb === 1)) {
                // posInHizb=1 معناها إن الآية دي بداية حزب جديد، وده هو نفسه لحظة اكتمال الربع الرابع من الحزب اللي فات
                const quarterInHizb = posInHizb === 1 ? 4 : posInHizb - 1; // 1=ربع، 2=نص, 3=ثلاثة أرباع، 4=اكتمل الحزب
                const completedHizb = posInHizb === 1 ? hizbNum - 1 : hizbNum;
                const hizbInJuz = ((completedHizb - 1) % 2) + 1; // 1 أو 2: ترتيب الحزب ده جوه جزئه
                const dotCount = (hizbInJuz - 1) * 4 + quarterInHizb; // بيتراكم من ١ لحد ٧ على مدار الجزء
                // لما يوصل ٨ (يعني الجزء اكتمل) معناها الآية دي بداية جزء جديد أصلًا، فبتتعرض ميدالية الجزء فوق الآية بدل النجمة الثمانية تحتها
                if (dotCount < 8) {
                    const label = quarterInHizb === 4 ? quranToArabicNum(hizbNum) : (quarterInHizb === 1 ? '1/4' : quarterInHizb === 2 ? '1/2' : '3/4');
                    const title = quarterInHizb === 4 ? `بداية الحزب ${quranToArabicNum(hizbNum)}` : `${quarterInHizb === 1 ? 'الربع الأول' : quarterInHizb === 2 ? 'النص' : 'ثلاثة الأرباع'} من الحزب ${quranToArabicNum(hizbNum)}`;
                    hizbMarkerHtml = `<div class="quran-hizb-marker" title="${title}">${quranHizbStarSvg(dotCount, label)}</div>`;
                }
            }
        }

        return `
                <div class="quran-ayah-card${isBookmarked ? ' quran-ayah-bookmarked' : ''}${isLastRead ? ' quran-ayah-active' : ''}" id="quranAyah-${a.numberInSurah}" onclick="quranCardTap(${a.numberInSurah})">
                    <div class="quran-ayah-toprow">
                        <div class="quran-ayah-badge">
                            <div class="qab-flags">${isBookmarked ? '🔖' : ''}${note ? '📝' : ''}</div>
                        </div>
                        <div class="quran-ayah-actions">
                            <button class="icon-btn" onclick="openQuranAyahMenu(event, ${a.numberInSurah})">⋮</button>
                        </div>
                    </div>
                    ${quranComposeAyahBodyHtml(quranCurrentSurah.number, a.numberInSurah, bismillahHtml, bodyHtml)}
                    ${note ? `<div class="quran-ayah-note">📝 ${escapeHtml(note)}</div>` : ''}
                    ${isLastRead ? `<div class="quran-last-read-badge" title="آخر آية قرأتها">👁️</div>` : ''}
                </div>
                <div class="quran-ayah-numcol">
                    <div class="quran-ayah-seal">${quranAyahSealSvg(quranToArabicNum(a.numberInSurah))}</div>
                    ${juzMarkerHtml}
                    ${hizbMarkerHtml}
                </div>
        `;
    }
    function renderQuranAyahCardHTML(a) {
        return `<div class="quran-ayah-row" data-n="${a.numberInSurah}" data-m="1">${renderQuranAyahCardInner(a)}</div>`;
    }

    function quranBackToList() {
        try { quranVTeardown(); } catch (e) {}
        quranStopAudio();
        quranTeardownReadingHeaderToggle();
        quranHideOn = false; qHide.surah = 0; qHide.shown.clear(); qHide.marks.clear(); qHide.next = null;
        document.getElementById('quranReadingView').style.display = 'none';
        document.getElementById('quranListView').style.display = 'block';
        document.getElementById('quranTajweedLegend').classList.remove('open');
        renderQuranHomeProgress();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    