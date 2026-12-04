/* pages/more/ai-coach/actions/app-actions.js */
const APP_ACTIONS = {
    // ---------------- القرآن الكريم — المهمة 1 ----------------
    quran_navigate: {
        description: 'التنقل المباشر داخل قسم القرآن الكريم إلى سورة محددة، ويمكن تحديد رقم آية داخل السورة. استخدمها للفتح والقراءة فقط ("افتح سورة..." / "وديني للآية..." / "كمّل من حيث وقفت") — هي ما بتشغّلش أي صوت. لو المستخدم عايز يسمع الآية بصوت قارئ استخدم quran_play_ayah، ولو عايز السورة كاملة استخدم quran_play_surah. تعتمد على بيانات المصحف المحلية الفعلية، ولا تخمّن رقم السورة.',
        parameters: {
            type: 'object',
            properties: {
                surah: { type: 'string', description: 'اسم السورة بالعربي أو رقمها من 1 إلى 114' },
                ayah: { type: 'number', description: 'رقم الآية داخل السورة، اختياري. لو لم يذكر المستخدم آية افتح السورة فقط.' },
                last_read: { type: 'boolean', description: 'اجعلها true لو المستخدم قال "وديني على آخر آية قرأتها" أو "كمّل من حيث وقفت". تفتح مباشرة موضع التقدم في القراءة المحفوظ (علامة العين) بدون أي سؤال، ولا تحتاج surah أو ayah.' }
            },
            required: []
        },
        handler: async (args) => {
            // فتح سورة بيبدّل بيانات السورة المحمّلة، فلو سورة كاملة شغّالة من كارت الاستماع بنوقفها بدل ما تكمّل بآيات سورة تانية بالغلط
            if (quranActiveSheetContext === 'listen' && quranPlayingAyah != null) { try { quranStopAudio(); } catch (e) {} }
            if (args.last_read === true || args.last_read === 'true') {
                if (!quranLastRead) return { status: 'error', message: 'لسه مفيش موضع قراءة محفوظ. علّم على آية بعلامة العين الأول.' };
                const lrData = QURAN_OFFLINE_DATA[String(quranLastRead.surah)];
                switchTab('quran');
                quranContinueReading();
                const lrLabel = `سورة ${lrData?.name || quranLastRead.surah} — آية ${quranToArabicNum(quranLastRead.ayahNumberInSurah)}`;
                appendAIBubble('action', `📖 رجّعتك لآخر موضع قراءة: ${lrLabel}`);
                return { status: 'ok', message: `تم الانتقال إلى آخر موضع قراءة: ${lrLabel}`, surahNumber: quranLastRead.surah, ayahNumber: quranLastRead.ayahNumberInSurah };
            }
            if (!args.surah) return { status: 'error', message: 'لازم اسم سورة أو last_read=true' };
            const surahNum = quranResolveSurahNumber(args.surah);
            if (!surahNum) return { status: 'error', message: `مش لاقي سورة باسم "${args.surah || ''}" في المصحف` };
            const surahData = QURAN_OFFLINE_DATA[String(surahNum)];
            const requestedAyah = (args.ayah === undefined || args.ayah === null || args.ayah === '') ? null : Math.round(Number(args.ayah));
            if (requestedAyah !== null) {
                if (!Number.isFinite(requestedAyah) || requestedAyah < 1 || requestedAyah > (surahData?.count || 0)) {
                    return { status: 'error', message: `رقم الآية غير صحيح. سورة ${surahData?.name || surahNum} فيها ${surahData?.count || 0} آية` };
                }
            }
            switchTab('quran');
            await openSurah(surahNum, requestedAyah || undefined, false);
            const label = requestedAyah ? `سورة ${surahData.name} — آية ${quranToArabicNum(requestedAyah)}` : `سورة ${surahData.name}`;
            appendAIBubble('action', `📖 اتنقلنا لـ ${label}`);
            return { status: 'ok', message: `تم الانتقال إلى ${label}`, surahNumber: surahNum, ayahNumber: requestedAyah };
        }
    },

    quran_search: {
        description: 'بحث نصي فعلي داخل نص القرآن المحلي باستخدام نفس محرك البحث الموجود في قسم القرآن (للآيات فقط — مش للأناشيد ولا الأغاني ولا الصور؛ دي بتروح لـ youtube_search أو web_search، ولسماع آية quran_play_ayah). البحث يزيل التشكيل ويوحّد صور الألف، ويعيد الآيات المطابقة وأسماء السور. استخدمه للأسئلة عن كلمة أو عبارة موجودة في نص القرآن. لا تدّعي أنه بحث دلالي/بالمعنى؛ هذه الأداة بحث نصي.',
        parameters: {
            type: 'object',
            properties: {
                query: { type: 'string', description: 'الكلمة أو العبارة المطلوب البحث عنها في القرآن' },
                surah: { type: 'string', description: 'اسم سورة أو رقمها لتقييد البحث داخل سورة واحدة فقط، اختياري' }
            },
            required: ['query']
        },
        handler: (args) => {
            const raw = String(args.query || '').trim();
            if (!raw) return { status: 'error', message: 'محتاج كلمة أو عبارة للبحث' };
            const { normalized } = quranNormalizeForSearch(raw);
            if (!normalized) return { status: 'error', message: 'عبارة البحث مش فيها حروف قابلة للبحث' };
            let surahFilter = null;
            if (args.surah !== undefined && args.surah !== null && String(args.surah).trim()) {
                surahFilter = quranResolveSurahNumber(args.surah);
                if (!surahFilter) return { status: 'error', message: `مش لاقي سورة باسم "${args.surah}" لتقييد البحث` };
            }
            const { results, truncated } = quranFindSearchMatches(normalized, surahFilter);
            // نفتح شاشة البحث نفسها ونضع نفس الاستعلام، حتى تكون النتائج قابلة للنقر داخل التطبيق.
            switchTab('quran');
            quranOpenSearchPage();
            const input = document.getElementById('quranFullSearchInput');
            if (input) input.value = raw;
            quranSearchSurahFilter = surahFilter;
            quranUpdateSearchScopeUI();
            quranExecuteFullSearch();
            const preview = results.slice(0, 20).map(r => `- سورة ${r.surahName} — آية ${quranToArabicNum(r.ayahNumInSurah)}`).join('\n');
            const scope = surahFilter ? `داخل سورة ${QURAN_OFFLINE_DATA[String(surahFilter)]?.name || surahFilter}` : 'في القرآن كامل';
            return {
                status: 'ok',
                message: results.length ? `لقيت ${results.length}${truncated ? '+' : ''} نتيجة ${scope}.\n${preview}` : `مفيش نتائج مطابقة للبحث "${raw}" ${scope}.`,
                query: raw,
                resultCount: results.length,
                truncated,
                results: results.slice(0, 50).map(r => ({ surahNumber: r.surahNum, surahName: r.surahName, ayahNumber: r.ayahNumInSurah, text: QURAN_OFFLINE_DATA[String(r.surahNum)]?.verses?.[r.ayahNumInSurah - 1] || '' }))
            };
        }
    },

    quran_play_surah: {
        description: 'تشغيل السورة كاملة (من أولها لآخرها) من كارت "استماع وتنزيل" بصوت قارئ محدد. استخدمها فقط لما المستخدم يطلب سورة كاملة. لو طلب آية معينة أو من آية لآية ("شغّل آية الكرسي"، "الآيات من 5 لـ 10") لا تستخدمها أبدًا؛ استخدم quran_play_ayah. لازم تتحقق أولًا من إتاحة السورة لذلك القارئ باستخدام نفس خريطة الإتاحة الموجودة في التطبيق. لو غير متاحة، لا تشغّلها بهذا القارئ؛ أعد أسماء بدائل متاحة بدلًا منه. القارئ والسورة يجب أن يكونا موجودين فعليًا في قوائم التطبيق.',
        parameters: {
            type: 'object',
            properties: {
                surah: { type: 'string', description: 'اسم السورة بالعربي أو رقمها من 1 إلى 114' },
                reciter: { type: 'string', description: 'اسم القارئ بالعربي أو معرفه، مثل ماهر المعيقلي أو mahermuaiqly' }
            },
            required: ['surah', 'reciter']
        },
        handler: (args) => {
            const surahNum = quranResolveSurahNumber(args.surah);
            if (!surahNum) return { status: 'error', message: `مش لاقي سورة باسم "${args.surah || ''}" في المصحف` };
            const reciter = quranResolveListenReciter(args.reciter);
            if (!reciter) return { status: 'error', message: `مش لاقي القارئ "${args.reciter || ''}" في قائمة الاستماع والتنزيل` };
            if (!quranIsSurahAvailableForReciter(reciter.id, surahNum)) {
                const alternatives = QURAN_LISTEN_RECITERS
                    .filter(r => String(r.id) !== String(reciter.id) && quranIsSurahAvailableForReciter(r.id, surahNum) && (quranBuildSurahAudioUrl(r.id, surahNum) || quranBuildAudioUrl(r.id, surahNum, 1)))
                    .slice(0, 8)
                    .map(r => r.name);
                return {
                    status: 'unavailable',
                    message: `سورة ${QURAN_OFFLINE_DATA[String(surahNum)]?.name || surahNum} مش موجودة عند القارئ ${reciter.name}.`,
                    surahNumber: surahNum,
                    reciterName: reciter.name,
                    alternatives
                };
            }
            const audioUrl = quranBuildSurahAudioUrl(reciter.id, surahNum) || quranBuildAudioUrl(reciter.id, surahNum, 1);
            if (!audioUrl) return { status: 'error', message: `مفيش مصدر صوت معروف للسورة عند القارئ ${reciter.name}` };
            quranReciterDownloadTarget = reciter;
            quranReciter = reciter.id;
            try { localStorage.setItem('app_quran_reciter', String(reciter.id)); } catch (e) {}
            quranStartSurahAudioOnly(surahNum);
            const surahName = QURAN_OFFLINE_DATA[String(surahNum)]?.name || String(surahNum);
            appendAIBubble('action', `▶️ شغّلت سورة ${surahName} بصوت ${reciter.name}`);
            return { status: 'ok', message: `تم تشغيل سورة ${surahName} بصوت ${reciter.name}`, surahNumber: surahNum, reciterId: reciter.id, reciterName: reciter.name };
        }
    },
    quran_ayah_web_audio: {
        description: 'يدوّر على النت (يوتيوب) على مقطع قصير للآية المحددة بالظبط (مش السورة كاملة) بصوت قارئ معيّن ويشغّله كارت صوت جوه الشات بتحكّم كامل وتنزيل. استخدمها لما المستخدم يطلب آية بصوت قارئ مالوش صوت آية بآية (زي الدوسري) أو يقول "شغّلها من النت" أو "هاتها من يوتيوب". بتفلتر مقاطع السور الكاملة وبتفضّل الشورتس/المقاطع القصيرة اللي عنوانها فيه رقم الآية. القارئ بيتكتب بالاسم زي ما المستخدم قاله.',
        parameters: { type: 'object', properties: { surah: { type: 'string', description: 'اسم السورة بالعربي أو رقمها' }, ayah: { type: 'number', description: 'رقم الآية (أو أول آية في المدى)' }, to_ayah: { type: 'number', description: 'آخر آية لو مدى (اختياري)' }, reciter: { type: 'string', description: 'اسم القارئ زي ما قاله المستخدم (اختياري)' } }, required: ['surah', 'ayah'] },
        handler: async (args) => {
            const surahNum = quranResolveSurahNumber(args.surah);
            if (!surahNum) return { status: 'error', message: `مش لاقي سورة باسم "${args.surah || ''}"` };
            const sd = QURAN_OFFLINE_DATA[String(surahNum)]; const count = sd?.count || 0;
            let from = Math.round(Number(args.ayah)), to = (args.to_ayah == null || args.to_ayah === '') ? from : Math.round(Number(args.to_ayah));
            if (!Number.isFinite(from) || from < 1 || from > count) return { status: 'error', message: `رقم الآية غير صحيح. سورة ${sd.name} فيها ${count} آية` };
            if (!Number.isFinite(to) || to < from) to = from; if (to > count) to = count;
            const reciterName = String(args.reciter || '').trim();
            const r = await aiFindAyahClip(surahNum, from, to, reciterName);
            const label = (to > from ? `الآيات ${from}–${to}` : `الآية ${from}`) + ` من سورة ${sd.name}` + (reciterName ? ` بصوت ${reciterName}` : '');
            const pick = r.exact || r.plausible;
            const inCall = (typeof aiLiveCallActive !== 'undefined') && aiLiveCallActive;
            if (pick) {
                const it = Object.assign({}, pick); delete it._m;
                appendAIMediaPlayerCard(it, { autoplay: true });
                const sure = !!r.exact;
                return { status: 'ok', playingInChat: true, exactConfirmedByTitle: sure, message: `شغّلت مقطع "${it.title}" (${it.channel}${it.duration ? '، ' + Math.round(it.duration) + ' ثانية' : ''}) لـ ${label} في كارت جوه الشات.` + (sure ? '' : ' العنوان ما بيذكرش رقم الآية صراحة، فقول للمستخدم إنك مش متأكد 100% إنها الآية بالظبط.') + (inCall ? ' إنت في مكالمة صوتية: اسكت تمامًا ولا تعلّق عشان صوتك ما يختلطش بالمقطع.' : ' رد بجملة قصيرة جدًا.') };
            }
            if (r.all.length) {
                const top = r.all.filter(x => x._m.sc > 0 && !(x.duration && x.duration > r.exp.maxDur)).slice(0, 4).map(x => { const y = Object.assign({}, x, { _audio: true }); delete y._m; return y; });
                if (top.length) {
                    appendAIYouTubeResults(top);
                    return { status: 'ok', playingInChat: false, lowConfidence: true, message: `ملقتش مقطع مؤكد لـ ${label} بصوت القارئ ده. عرضت ${top.length} نتايج قريبة كبطاقات، قول للمستخدم إنها مش مضمونة تكون الآية بالظبط ويختار واحدة.` };
                }
            }
            appendAIBubble('action', `⚠️ مالقيتش مقطع للآية دي: ${(r.diag || []).join(' — ') || 'مفيش نتايج مناسبة (كله سور كاملة أو آيات تانية)'}`);
            return { status: 'error', message: `معرفتش ألاقي مقطع قصير لـ ${label} على النت. ${(r.diag || []).length ? 'السبب: السيرفرات مش بترد. ' : 'النتايج كانت سور كاملة أو آيات تانية. '}ما عرضتش أي لينك. قول للمستخدم السبب بجملة واحدة، وممكن يختار قارئ تاني من اللي عندهم آية بآية.` };
        }
    },
    quran_play_ayah: {
        description: 'تشغيل آية واحدة أو مجموعة آيات متتالية (من آية لآية) داخل نفس سورة بصوت قارئ، من شاشة قراءة المصحف مع تظليل الآية، من غير ما تفتح كارت "استماع وتنزيل" ومن غير ما تشغّل باقي السورة. استخدمها لأي طلب فيه آية محددة: "شغّل آية الكرسي"، "شغّل الآية 5 من البقرة بصوت العفاسي"، "الآيات من 1 لـ 7". هي مختلفة عن quran_play_surah اللي بتشغّل السورة كاملة بس. آية الكرسي = البقرة آية 255. القارئ اختياري: لو مااتذكرش بتستخدم القارئ المختار حاليًا. صوت الآية الواحدة متاح لقراء محددين بس؛ لو القارئ المطلوب مالوش صوت آيات بترجع status=unavailable: اعرض على المستخدم 3 اختيارات (قارئ تاني من القايمة / السورة كاملة بصوته بـ quran_play_surah / تدوّر على يوتيوب بـ youtube_search باستخدام suggestedYoutubeQuery) وانتظر اختياره قبل أي تنفيذ، ولو اختار يوتيوب نبّهه إن النتيجة مش مضمونة تكون الآية بالظبط. لو رجّعت playing=false قول للمستخدم يدوس تشغيل على الشريط.',
        parameters: {
            type: 'object',
            properties: {
                surah: { type: 'string', description: 'اسم السورة بالعربي أو رقمها من 1 إلى 114' },
                ayah: { type: 'number', description: 'رقم الآية (أو أول آية في المدى) داخل السورة' },
                to_ayah: { type: 'number', description: 'رقم آخر آية لو المطلوب مجموعة آيات من ayah لحد to_ayah. اتركه فاضي لو آية واحدة.' },
                reciter: { type: 'string', description: 'اسم القارئ بالعربي أو معرفه (اختياري). لو مااتذكرش يتشغّل بالقارئ المختار حاليًا.' }
            },
            required: ['surah', 'ayah']
        },
        handler: async (args) => {
            const surahNum = quranResolveSurahNumber(args.surah);
            if (!surahNum) return { status: 'error', message: `مش لاقي سورة باسم "${args.surah || ''}" في المصحف` };
            const sd = QURAN_OFFLINE_DATA[String(surahNum)];
            const count = sd?.count || 0;
            const toInt = v => (v === undefined || v === null || v === '') ? null : Math.round(Number(v));
            let from = toInt(args.ayah);
            let to = toInt(args.to_ayah);
            if (from === null) from = 1;
            if (!Number.isFinite(from) || from < 1 || from > count) return { status: 'error', message: `رقم الآية غير صحيح. سورة ${sd?.name || surahNum} فيها ${count} آية` };
            if (to === null || !Number.isFinite(to)) to = from;
            if (to < from) { const t = from; from = to; to = t; }
            if (to > count) to = count;
            const perAyah = QURAN_RECITERS.map(r => r.name);
            let reciter, fallbackNote = null;
            if (args.reciter && String(args.reciter).trim()) {
                reciter = quranResolveListenReciter(args.reciter);
                if (!reciter) return { status: 'error', message: `مش لاقي القارئ "${args.reciter}" في القرّاء المتاحين`, alternatives: perAyah };
                if (!reciter.folder) {
                    return { status: 'unavailable', message: `القارئ ${reciter.name} متاح عندنا بالسورة كاملة بس، مفيش صوت آية-آية. اعرض على المستخدم 3 اختيارات واستنى رده (ما تنفذش أي واحد من نفسك): (1) قارئ تاني من alternatives بصوت آية بآية، (2) السورة كاملة بصوت ${reciter.name} عن طريق quran_play_surah، (3) تدوّر على النت عن مقطع الآية دي بصوت ${reciter.name} بالأداة quran_ayah_web_audio (surah, ayah, reciter="${reciter.name}") وتشغّله له كارت جوه الشات، وماتوعدهوش إنك هتلاقيها بالظبط. ولو المستخدم قال قبل كده "شغّلها من النت" نفّذ الخيار ده على طول من غير ما تسأله.`, surahNumber: surahNum, ayahNumber: from, reciterName: reciter.name, alternatives: perAyah, suggestedYoutubeQuery: `سورة ${sd.name} آية ${from} ${reciter.name}` };
                }
            } else {
                reciter = QURAN_RECITERS.find(r => String(r.id) === String(quranReciter));
                if (!reciter) {
                    reciter = QURAN_RECITERS.find(r => r.id === 'alafasy') || QURAN_RECITERS[0];
                    fallbackNote = `القارئ المختار حاليًا مالوش صوت آيات، فاستخدمت ${reciter.name}`;
                }
            }
            if (!reciter || !quranBuildAudioUrl(reciter.id, surahNum, from)) return { status: 'error', message: 'مفيش مصدر صوت للآية دي' };
            const prevReciter = quranReciter;
            quranStopAudio();
            quranReciter = reciter.id;
            try { localStorage.setItem('app_quran_reciter', String(reciter.id)); } catch (e) {}
            switchTab('quran');
            const rv = document.getElementById('quranReadingView');
            const reuse = quranCurrentSurah && quranCurrentSurah.number === surahNum && !quranCurrentSurah.isContinuousAudio
                && String(prevReciter) === String(reciter.id) && rv && rv.style.display === 'block'
                && Array.isArray(quranCurrentSurah.ayahs) && quranCurrentSurah.ayahs.length === count;
            if (!reuse) await openSurah(surahNum, from, false);
            if (!quranCurrentSurah || quranCurrentSurah.number !== surahNum) return { status: 'error', message: 'تعذّر فتح السورة للتشغيل' };
            const target = quranCurrentSurah.ayahs.find(a => a.numberInSurah === from);
            if (!target || !target.audio) return { status: 'error', message: 'الصوت مش متاح للآية دي' };
            quranActiveSheetContext = 'reading';
            quranRangeSpec = { surah: surahNum, from, to };
            quranPlayAyah(from);
            try { const el = quranVGetCard(from); if (el) quranScrollToAyahCard(el); } catch (e) {}
            await new Promise(r => setTimeout(r, 600));
            const playing = !!(quranAudioEl && !quranAudioEl.paused);
            const rangeLabel = to > from ? `الآيات ${quranToArabicNum(from)}–${quranToArabicNum(to)}` : `آية ${quranToArabicNum(from)}`;
            appendAIBubble('action', `▶️ شغّلت ${rangeLabel} من سورة ${sd.name} بصوت ${reciter.name}`);
            return { status: 'ok', message: `تم تشغيل ${rangeLabel} من سورة ${sd.name} بصوت ${reciter.name}` + (fallbackNote ? ` (${fallbackNote})` : ''), playing, surahNumber: surahNum, fromAyah: from, toAyah: to, reciterId: reciter.id, reciterName: reciter.name };
        }
    },
    // ---------------- YouTube — البحث والعرض داخل الشات ----------------
    youtube_search: {
        description: 'البحث عن أي فيديو أو أنشودة أو أغنية أو مقطع صوتي أو كليب على YouTube وتشغيله جوه الشات: الأنشودة/الأغنية/الصوت بيتشغّل ككارت صوت بتحكّم كامل وتنزيل، والفيديو بس لو المستخدم طلبه صراحة (video=true). ده المسار الأول والأفضل لأي طلب "هات/شغّل أنشودة/أغنية/مقطع/فيديو كذا". بيطابق العنوان مع الطلب وبيرفض الملفات الطويلة جدًا لما المطلوب أنشودة أو أغنية، فلو النتايج رجعت lowConfidence=true اعرض الاختيارات واسأل المستخدم أنهي واحد يقصده بدل ما تقول إنك لقيت المطلوب. لو الأداة رجّعت أسباب فشل اشرحها للمستخدم. ما تستخدمهاش للقرآن (quran_play_surah / quran_play_ayah)، ولا لآية محددة بصوت قارئ مالوش آية بآية (quran_ayah_web_audio)، ولا لصور (web_search contentType=image).',
        parameters: { type: 'object', properties: { query: { type: 'string', description: 'عبارة البحث بالظبط زي ما قالها المستخدم (اسم الأنشودة/الأغنية/الفنان) من غير كلمات زيادة زي "هات" و"شغل"' }, limit: { type: 'number', description: 'عدد النتائج من 1 إلى 6 (الافتراضي 4)' }, video: { type: 'boolean', description: 'true بس لو المستخدم طلب فيديو صراحة. الافتراضي (أنشودة/أغنية/صوت/مقطع) بيتشغّل ككارت صوت جوه الشات بتحكّم كامل وتنزيل' } }, required: ['query'] },
        handler: async (args) => {
            const query = String(args.query || '').trim();
            if (!query) return { status: 'error', message: 'محتاج عبارة أبحث بيها في YouTube' };
            const n = Math.max(1, Math.min(6, Number(args.limit) || 4));
            appendAIBubble('action', `▶️ بدوّر في YouTube عن "${query}"...`);
            const asVideo = args.video === true || args.video === 'true';
            const r = await aiSmartYouTube(query, n, { forAudio: !asVideo });
            if (!r.items.length) {
                appendAIBubble('action', `⚠️ البحث فشل: ${(r.diag || []).join(' — ') || 'مفيش نتايج'}`);
                return { status: 'error', message: `معرفتش أجيب نتايج مطابقة لـ "${query}" دلوقتي.${aiSearchFailText(r.diag)} ما عرضتش أي لينك. قول للمستخدم السبب بصراحة وبجملة واحدة.`, results: [] };
            }
            if (!asVideo) {
                r.items.forEach(x => { x._audio = true; });
                if (r.lowConfidence) appendAIYouTubeResults(r.items); else appendAIMediaPlayerCard(r.items[0], { autoplay: true });
                const inCall = (typeof aiLiveCallActive !== 'undefined') && aiLiveCallActive;
                const musicNote = (r.pref && r.pref.wantNoMusic && !r.pref.topMatchesPref) ? ' المستخدم طلب "بدون موسيقى" بس عنوان النتيجة ما بيأكدش إنها كده، قوله بصراحة.' : '';
                const quietNote = inCall ? ' إنت في مكالمة صوتية: اسكت تمامًا ولا تعلّق ولا تذكر العنوان عشان صوتك ما يختلطش بالصوت المشغّل.' : ' رد بجملة قصيرة جدًا.';
                return { status: 'ok', playingInChat: !r.lowConfidence, lowConfidence: r.lowConfidence, message: r.lowConfidence ? `لقيت ${r.items.length} نتايج قريبة بس مش مؤكد إنها بالظبط المطلوب. اعرض عناوينها للمستخدم واسأله أنهي واحدة يقصد.` : `شغّلت "${r.items[0].title}" (${r.items[0].channel}) كصوت في كارت جوه الشات (تشغيل/تقديم/صوت/تنزيل).${musicNote}${quietNote}`, results: r.items.map(x => ({ title: x.title, channel: x.channel })) };
            }
            appendAIYouTubeResults(r.items);
            return { status: 'ok', lowConfidence: r.lowConfidence, message: r.lowConfidence ? `لقيت ${r.items.length} نتايج قريبة بس مش مؤكد إنها بالظبط المطلوب. اعرض عناوينها للمستخدم واسأله أنهي واحدة يقصد.` : `لقيت ${r.items.length} فيديوهات مطابقة وعرضتهم كبطاقات تشغيل داخل الشات.`, results: r.items.map(x => ({ title: x.title, channel: x.channel, url: x.url })) };
        }
    },
    // ---------------- البحث في الإنترنت — المهمة 2 ----------------
    web_search: {
        description: 'بحث في الإنترنت لما المحتوى أو المعلومة مش جوه التطبيق. اختار contentType بدقة: image = صور حقيقية من النت (مش توليد) من مصادر متعددة، بيعرض معرض صغير من أعلى النتايج صلة؛ page = معلومة أو خبر أو موقع أو شرح، بيرجّع ملخص بحث حي من جوجل + روابط مصادر (استخدم الملخص في ردك واذكر المصدر)؛ audio = أنشودة/أغنية/ملف صوتي: بيدوّر في يوتيوب الأول ويشغّل أحسن نتيجة ككارت صوت جوه الشات، وبعدين أرشيف الإنترنت كاحتياطي بفلتر صلة ومدة (بيرفض الملفات الطويلة). لطلب أنشودة/أغنية/كليب/فيديو يفضّل تستخدم youtube_search مباشرة. لا تستخدمها للبحث في نص القرآن (quran_search) ولا لتوليد صور (generate_image). لو النتايج مش مطابقة تمامًا اعرضها واسأل المستخدم يختار، وماتقولش "لقيت" على حاجة مش مطابقة. لو الأداة رجّعت أسباب فشل قولها للمستخدم بصراحة بدل "ملقتش" وخلاص.',
        parameters: {
            type: 'object',
            properties: {
                query: { type: 'string', description: 'عبارة البحث على الإنترنت' },
                contentType: { type: 'string', enum: ['image', 'audio', 'page'], description: 'نوع المحتوى المطلوب: صورة أو ملف صوتي/أنشودة أو صفحة/معلومة' },
                saveToNote: { type: 'boolean', description: 'للصور فقط: true إذا طلب المستخدم حفظ الصورة في ملاحظة' },
                noteTitle: { type: 'string', description: 'للصور فقط: عنوان الملاحظة عند الحفظ، اختياري' },
                limit: { type: 'number', description: 'عدد النتائج المطلوب، افتراضي 4 للصور و5 للباقي' }
            },
            required: ['query', 'contentType']
        },
        handler: async (args) => {
            const query = String(args.query || '').trim();
            const type = String(args.contentType || '').trim().toLowerCase();
            if (!query) return { status: 'error', message: 'محتاج عبارة أبحث بيها على الإنترنت' };
            if (!['image', 'audio', 'page'].includes(type)) return { status: 'error', message: 'نوع البحث لازم يكون image أو audio أو page' };
            const requestedLimit = Number.parseInt(args.limit, 10);
            const limit = type === 'image'
                ? Math.max(1, Math.min(6, Number.isFinite(requestedLimit) && requestedLimit > 0 ? requestedLimit : 4))
                : Math.max(1, Math.min(8, Number.isFinite(requestedLimit) && requestedLimit > 0 ? requestedLimit : 5));
            try {
                if (type === 'image') {
                    appendAIBubble('action', `🌐 بدوّر على صور لـ "${query}"...`);
                    const imgRes = await aiSearchImagesMulti(query, limit);
                    const results = imgRes.items;
                    if (!results.length) return { status: 'error', message: `معرفتش ألاقي صور مناسبة لـ "${query}".${aiSearchFailText(imgRes.diag)} جرّب صيغة تانية (اسم أدق أو بالإنجليزي) أو اطلب توليد صورة.` };

                    // تنزيل الصور بالتوازي
                    const fetchedResults = await Promise.all(results.map(async item => {
                        try {
                            const dataUrl = await aiFetchImageAsDataUrl(item.url || item.thumbUrl);
                            return dataUrl ? { ...item, dataUrl } : null;
                        } catch (e) {
                            try {
                                const dataUrl = await aiFetchImageAsDataUrl(item.thumbUrl);
                                return dataUrl ? { ...item, dataUrl } : null;
                            } catch (e2) { return null; }
                        }
                    }));
                    const fetched = fetchedResults.filter(Boolean);
                    if (!fetched.length) return { status: 'error', message: 'لقيت نتائج صور لكن تعذر جلب الصور نفسها (غالبًا النت ضعيف أو المصدر بيمنع التحميل). جرّب تاني.' };

                    appendAIImageSearchGallery(fetched);
                    const inlineImages = fetched.map(item => {
                        const match = /^data:([^;]+);base64,(.+)$/.exec(item.dataUrl);
                        return { mimeType: match ? match[1] : 'image/jpeg', data: match ? match[2] : '' };
                    }).filter(x => x.data);

                    if (args.saveToNote === true) {
                        const selected = fetched[0];
                        const title = saveImageAsNote(selected.dataUrl, query, args.noteTitle, 'center', 60);
                        appendAIBubble('action', `✅ اتحفظت أول نتيجة في ملاحظة: "${title}"`);
                    }

                    return {
                        status: 'ok',
                        message: `لقيت ${fetched.length} صور وعرضتهم مع بعض في الشات. دي نتائج بحث من الإنترنت وليست صورًا مولّدة. لو واحدة منهم مش مطابقة قول للمستخدم بصراحة.`,
                        results: fetched.map(item => ({ title: item.title, source: item.source, sourceUrl: item.url })),
                        __imageInlineDataList: inlineImages
                    };
                }
                if (type === 'audio') {
                    appendAIBubble('action', `🌐 بدوّر على "${query}"...`);
                    // 1) يوتيوب أولًا (التشغيل داخل التطبيق عبر iframe)
                    const yt = await aiSmartYouTube(query, Math.min(limit, 4), { forAudio: true });
                    if (yt.items.length) {
                        yt.items.forEach(x => { x._audio = true; });
                        if (yt.lowConfidence) appendAIYouTubeResults(yt.items); else appendAIMediaPlayerCard(yt.items[0], { autoplay: true });
                        const inCall = (typeof aiLiveCallActive !== 'undefined') && aiLiveCallActive;
                        const musicNote = (yt.pref && yt.pref.wantNoMusic && !yt.pref.topMatchesPref) ? ` المستخدم طلب "بدون موسيقى" بس عنوان النتيجة ما بيأكدش إنها كده، قوله بصراحة إنك مش متأكد.` : '';
                        const quietNote = inCall ? ' إنت في مكالمة صوتية: اسكت تمامًا ولا تعلّق ولا تذكر العنوان عشان صوتك ما يختلطش بالصوت المشغّل.' : ' رد بجملة قصيرة جدًا.';
                        return { status: 'ok', source: 'YouTube', playingInChat: !yt.lowConfidence, preference: yt.pref, lowConfidence: yt.lowConfidence, message: yt.lowConfidence ? `لقيت ${yt.items.length} نتايج قريبة من YouTube بس مش مؤكد إنها المطلوبة بالظبط. اعرض العناوين واسأل المستخدم أنهي واحدة يقصد.` : `شغّلت "${yt.items[0].title}" (${yt.items[0].channel}) في كارت تشغيل داخل الشات بتحكّم كامل (تشغيل/تقديم/صوت/تنزيل).${musicNote}${quietNote}`, results: yt.items.map(x => ({ title: x.title, channel: x.channel, url: x.url })) };
                    }
                    // 2) احتياطي: أرشيف الإنترنت بفلتر صلة ومدة
                    let arch = [];
                    try { arch = await aiWithTimeout(aiSearchInternetAudio(query, limit), 25000); } catch (e) { yt.diag.push('أرشيف الإنترنت مش بيرد'); }
                    if (arch.length) {
                        appendAIWebAudioBubble(arch[0]);
                        return { status: 'ok', source: 'Internet Archive', message: `مالقيتش على يوتيوب، ولقيت من أرشيف الإنترنت: "${arch[0].title}". اتأكد مع المستخدم إنه المطلوب.`, title: arch[0].title, creator: arch[0].creator || '', sourceUrl: arch[0].url, alternatives: arch.slice(1).map(x => ({ title: x.title, url: x.url })) };
                    }
                    appendAIBubble('action', `⚠️ البحث فشل: ${(yt.diag || []).join(' — ') || 'مفيش نتايج'}`);
                    return { status: 'error', message: `معرفتش ألاقي ملف صوتي مطابق لـ "${query}".${aiSearchFailText(yt.diag)} ما عرضتش أي لينك. قول للمستخدم السبب بصراحة وبجملة واحدة، ومتعتذرش كتير.` };
                }
                // البحث القديم (Gemini + وسطاء جوجل) اتلغى: أي بحث عن صفحات ومعلومات بيروح للبحث الشامل (universalsearch.js) على طول
                const uni = (typeof APP_ACTIONS !== 'undefined') ? APP_ACTIONS.massr_universal_search : null;
                if (!uni || typeof uni.handler !== 'function') {
                    const dg = 'ملف البحث: ' + (window.__universalSearchFailed ? 'ماتحمّلش' : 'اتحمّل') + ' | ويب تولز: ' + (window.__webtoolsFailed ? 'ماتحمّلش' : 'اتحمّل') + ' | المحرك: ' + (window.MASSR_SEARCH ? 'موجود' : 'مش موجود') + ' | الجسر: ' + (window.__massrWT ? 'موجود' : 'مش موجود');
                    appendAIBubble('action', '⚠️ أداة البحث الشامل مش متسجلة. ' + dg);
                    return { status: 'error', message: 'أداة البحث الشامل مش متسجلة (' + dg + '). قول للمستخدم الحالة دي بالظبط.' };
                }
                let ur;
                try { ur = await uni.handler({ query, max_results: limit }); }
                catch (e) { ur = { status: 'error', message: 'البحث الشامل وقع بخطأ: ' + ((e && e.message) || e) }; }
                // لو فشل: السبب يظهر للمستخدم نفسه في الشات (مش بس للمساعد)، وبعده المساعد يشرحه بجملة
                if (!ur || ur.status !== 'ok') {
                    const why = String((ur && ur.message) || 'السبب مش واضح').slice(0, 600);
                    appendAIBubble('action', `⚠️ البحث فشل: ${why}`);
                    return { status: 'error', message: why + ' قول للمستخدم السبب ده بصراحة وبجملة واحدة، ومتعتذرش كتير.' };
                }
                return ur;
            } catch (e) {
                return { status: 'error', message: 'حصل خطأ غير متوقع أثناء البحث: ' + ((e && e.message) || e) + '. جرّب تاني بعد شوية.' };
            }
        }
    },

    // ---------------- المهام ----------------
    create_task: {
        description: 'إضافة مهمة جديدة لقائمة مهام المستخدم',
        parameters: {
            type: 'object',
            properties: {
                title: { type: 'string', description: 'اسم المهمة' },
                category: { type: 'string', description: 'اسم التصنيف، لازم يكون واحد من التصنيفات الموجودة بالفعل عند المستخدم' },
                priority: { type: 'string', enum: ['pri-high', 'pri-medium', 'pri-low'], description: 'أهمية المهمة' },
                dueDate: { type: 'string', description: 'تاريخ ووقت الاستحقاق بصيغة ISO 8601 (اختياري)' },
                emoji: { type: 'string', description: 'إيموجي يتحط في بداية عنوان المهمة. ما تستخدمهوش من نفسك: حطه بس لو المستخدم طلب صراحة إيموجي أو علم. يقبل أي إيموجي (تركيبات وألوان بشرة وأعلام). للعلم ابعت الرمز نفسه 🇺🇸 أو اسم الدولة ("أمريكا") أو كودها ISO ("US") وهيتحوّل لعلم تلقائيًا.' }

            },
            required: ['title']
        },
        handler: (args) => {
            const newTask = {
                id: Date.now(),
                title: aiTaskTitleWithEmoji((args.title || 'مهمة بدون اسم').trim(), args.emoji),
                priority: args.priority || 'pri-medium',
                category: aiResolveCategory(args.category) || categories[0],
                repeat: 'none', repeatDay: null, repeatInterval: null, repeatCount: null, repeatDone: 0, repeatAnchorDate: null,
                dueDate: args.dueDate || '',
                durationMinutes: 25,
                reminderOffset: 0,
                reminderFired: false,
                linkedNoteId: null,
                completed: false,
                createdDate: new Date().toISOString(),
                completedDate: null,
                subtasks: [],
                postponeCount: 0
            };
            tasks.push(newTask);
            saveAndRenderTasks();
            appendAIBubble('action', `✅ اتضافت مهمة: "${newTask.title}"`);
            aiOfferGoto('المهمة', () => switchTab('tasks'), { t: 'tab', tab: 'tasks' });
            return { status: 'ok', message: `تم إنشاء المهمة "${newTask.title}" بنجاح` };
        }
    },
    complete_task: {
        description: 'وضع علامة إنجاز على مهمة موجودة بالاسم',
        parameters: { type: 'object', properties: { title: { type: 'string', description: 'اسم المهمة (أو جزء مميز منه) المراد إنجازها' } }, required: ['title'] },
        handler: (args) => {
            const task = findTaskByTitle(args.title);
            if (!task) return { status: 'error', message: 'مفيش مهمة بالاسم ده' };
            if (task.completed) return { status: 'ok', message: `المهمة "${task.title}" منجزة بالفعل` };
            toggleTask(task.id);
            appendAIBubble('action', `✅ اتحددت "${task.title}" كمهمة منجزة`);
            return { status: 'ok', message: `تم إنجاز المهمة "${task.title}"` };
        }
    },
    delete_task: {
        description: 'حذف مهمة موجودة بالاسم — بينفذ على طول من غير تأكيد',
        parameters: { type: 'object', properties: { title: { type: 'string', description: 'اسم المهمة (أو جزء مميز منه) المراد حذفها' } }, required: ['title'] },
        handler: (args) => {
            const task = findTaskByTitle(args.title);
            if (!task) return { status: 'error', message: 'مفيش مهمة بالاسم ده' };
            tasks = tasks.filter(t => t.id !== task.id);
            saveAndRenderTasks();
            appendAIBubble('action', `🗑️ اتحذفت مهمة: "${task.title}"`);
            return { status: 'ok', message: `تم حذف المهمة "${task.title}"` };
        }
    },
    list_tasks: {
        description: 'استرجاع قائمة بمهام المستخدم الحالية (لغير المكتملة افتراضيًا) عشان ترد على أسئلة عنها',
        parameters: { type: 'object', properties: { onlyPending: { type: 'boolean', description: 'true لعرض المهام الغير مكتملة بس' } } },
        handler: (args) => {
            const list = (args.onlyPending === false) ? tasks : tasks.filter(t => !t.completed);
            const summary = list.slice(0, 30).map(t => `- ${t.title} (${t.completed ? 'منجزة' : 'مش منجزة'})`).join('\n');
            return { status: 'ok', tasks: summary || 'مفيش مهام حاليًا' };
        }
    },
    search_tasks: {
        description: 'بحث فعلي في المهام بكلمة أو جملة (في العنوان أو التصنيف)، بيرجع كل المهام المطابقة',
        parameters: { type: 'object', properties: { query: { type: 'string', description: 'كلمة أو جملة البحث' } }, required: ['query'] },
        handler: (args) => {
            const q = (args.query || '').trim().toLowerCase();
            if (!q) return { status: 'error', message: 'محتاج كلمة بحث' };
            const found = tasks.filter(t => t.title.toLowerCase().includes(q) || (t.category || '').toLowerCase().includes(q));
            const summary = found.slice(0, 30).map(t => `- ${t.title} (${t.completed ? 'منجزة' : 'مش منجزة'}${t.postponed ? '، مؤجلة' : ''})`).join('\n');
            return { status: 'ok', tasks: summary || 'مفيش مهام مطابقة للبحث ده' };
        }
    },
    update_task: {
        description: 'تعديل بيانات مهمة موجودة بالاسم (الأولوية، الموعد، التصنيف)',
        parameters: {
            type: 'object',
            properties: {
                title: { type: 'string', description: 'اسم المهمة (أو جزء مميز منه) المراد تعديلها' },
                priority: { type: 'string', enum: ['pri-high', 'pri-medium', 'pri-low'], description: 'الأولوية الجديدة (اختياري)' },
                dueDate: { type: 'string', description: 'تاريخ ووقت استحقاق جديد بصيغة ISO 8601 (اختياري)' },
                category: { type: 'string', description: 'تصنيف جديد، لازم يكون من التصنيفات الموجودة (اختياري)' },
                emoji: { type: 'string', description: 'إيموجي يتحط في بداية عنوان المهمة. ما تستخدمهوش من نفسك: حطه بس لو المستخدم طلب صراحة إيموجي أو علم. يقبل أي إيموجي (تركيبات وألوان بشرة وأعلام). للعلم ابعت الرمز نفسه 🇺🇸 أو اسم الدولة ("أمريكا") أو كود ISO ("US") وهيتحوّل لعلم تلقائيًا. لو عايز تشيل الإيموجي ابعت "none".' }
            },
            required: ['title']
        },
        handler: (args) => {
            const task = findTaskByTitle(args.title);
            if (!task) return { status: 'error', message: 'مفيش مهمة بالاسم ده' };
            const changed = [];
            if (args.priority) { task.priority = args.priority; changed.push('الأولوية'); }
            if (args.dueDate) { task.dueDate = args.dueDate; changed.push('الموعد'); }
            if (args.category && aiResolveCategory(args.category)) { task.category = aiResolveCategory(args.category); changed.push('التصنيف'); }
            if (args.emoji !== undefined && args.emoji !== null && String(args.emoji).trim()) {
                if (String(args.emoji).trim().toLowerCase() === 'none') { task.title = aiStripLeadingEmoji(task.title); changed.push('الإيموجي'); }
                else { const em = aiNormalizeEmoji(args.emoji); if (em) { task.title = aiTaskTitleWithEmoji(task.title, em); changed.push('الإيموجي'); } }
            }
            saveAndRenderTasks();
            appendAIBubble('action', `✏️ اتعدلت مهمة "${task.title}"${changed.length ? ' (' + changed.join('، ') + ')' : ''}`);
            return { status: 'ok', message: `تم تعديل المهمة "${task.title}"` };
        }
    },
    postpone_task: {
        description: 'تأجيل مهمة موجودة لموعد جديد',
        parameters: {
            type: 'object',
            properties: {
                title: { type: 'string', description: 'اسم المهمة المراد تأجيلها' },
                newDate: { type: 'string', description: 'الموعد الجديد بصيغة ISO 8601' }
            },
            required: ['title', 'newDate']
        },
        handler: (args) => {
            const task = findTaskByTitle(args.title);
            if (!task) return { status: 'error', message: 'مفيش مهمة بالاسم ده' };
            const testDate = new Date(args.newDate);
            if (isNaN(testDate.getTime())) return { status: 'error', message: 'التاريخ المرسل مش صحيح' };
            task.dueDate = args.newDate;
            task.postponeCount = (task.postponeCount || 0) + 1;
            task.postponed = true;
            task.reminderFired = false;
            saveAndRenderTasks();
            appendAIBubble('action', `⏰ اتأجلت مهمة "${task.title}"`);
            return { status: 'ok', message: `تم تأجيل المهمة "${task.title}"` };
        }
    },
    restore_postponed_task: {
        description: 'إرجاع مهمة مؤجلة لتبقى نشطة تاني (إلغاء التأجيل)',
        parameters: { type: 'object', properties: { title: { type: 'string', description: 'اسم المهمة المؤجلة' } }, required: ['title'] },
        handler: (args) => {
            const task = findTaskByTitle(args.title);
            if (!task) return { status: 'error', message: 'مفيش مهمة بالاسم ده' };
            task.postponed = false;
            saveAndRenderTasks();
            appendAIBubble('action', `↩️ اترجعت مهمة "${task.title}" نشطة تاني`);
            return { status: 'ok', message: `تم إرجاع المهمة "${task.title}" نشطة` };
        }
    },
    add_subtask: {
        description: 'إضافة مهمة فرعية جوه مهمة موجودة',
        parameters: {
            type: 'object',
            properties: {
                title: { type: 'string', description: 'اسم المهمة الأساسية' },
                subtaskTitle: { type: 'string', description: 'اسم المهمة الفرعية الجديدة' }
            },
            required: ['title', 'subtaskTitle']
        },
        handler: (args) => {
            const task = findTaskByTitle(args.title);
            if (!task) return { status: 'error', message: 'مفيش مهمة بالاسم ده' };
            if (!args.subtaskTitle || !args.subtaskTitle.trim()) return { status: 'error', message: 'محتاج اسم للمهمة الفرعية' };
            if (!task.subtasks) task.subtasks = [];
            task.subtasks.push({ id: Date.now(), title: args.subtaskTitle.trim(), completed: false });
            openSubtaskIds.add(task.id);
            localStorage.setItem('app_tasks', JSON.stringify(tasks));
            renderTasks();
            appendAIBubble('action', `🧩 اتضافت مهمة فرعية "${args.subtaskTitle}" لـ "${task.title}"`);
            return { status: 'ok', message: `تم إضافة المهمة الفرعية لـ "${task.title}"` };
        }
    },
    toggle_subtask: {
        description: 'تحديد مهمة فرعية كمنجزة أو التراجع عن ذلك، بالبحث بالاسم جوه مهمة أساسية',
        parameters: {
            type: 'object',
            properties: {
                title: { type: 'string', description: 'اسم المهمة الأساسية' },
                subtaskTitle: { type: 'string', description: 'اسم أو جزء من اسم المهمة الفرعية' }
            },
            required: ['title', 'subtaskTitle']
        },
        handler: (args) => {
            const task = findTaskByTitle(args.title);
            if (!task) return { status: 'error', message: 'مفيش مهمة بالاسم ده' };
            const needle = (args.subtaskTitle || '').trim().toLowerCase();
            const sub = (task.subtasks || []).find(s => s.title.toLowerCase().includes(needle));
            if (!sub) return { status: 'error', message: 'مفيش مهمة فرعية بالاسم ده' };
            sub.completed = !sub.completed;
            if (sub.completed) playJoyfulSound();
            openSubtaskIds.add(task.id);
            localStorage.setItem('app_tasks', JSON.stringify(tasks));
            renderTasks();
            appendAIBubble('action', `${sub.completed ? '✅' : '↩️'} مهمة فرعية "${sub.title}" ${sub.completed ? 'اتحددت منجزة' : 'رجعت مش منجزة'}`);
            return { status: 'ok', message: `تم تحديث حالة المهمة الفرعية "${sub.title}"` };
        }
    },

    // ---------------- المؤقت ----------------
    start_timer: {
        description: 'بدء أو استكمال جلسة المؤقت الحالية',
        parameters: { type: 'object', properties: {} },
        handler: () => {
            if (isTimerRunning) return { status: 'ok', message: 'المؤقت شغال بالفعل' };
            toggleTimer();
            appendAIBubble('action', '▶️ بدأ المؤقت');
            return { status: 'ok', message: 'تم بدء جلسة المؤقت' };
        }
    },
    pause_timer: {
        description: 'إيقاف جلسة المؤقت الحالية مؤقتًا',
        parameters: { type: 'object', properties: {} },
        handler: () => {
            if (!isTimerRunning) return { status: 'ok', message: 'المؤقت مش شغال أصلًا' };
            toggleTimer();
            appendAIBubble('action', '⏸️ اتوقف المؤقت مؤقتًا');
            return { status: 'ok', message: 'تم إيقاف المؤقت مؤقتًا' };
        }
    },
    reset_timer: {
        description: 'إعادة ضبط المؤقت',
        parameters: { type: 'object', properties: {} },
        handler: () => {
            resetTimer();
            appendAIBubble('action', '🔄 اتعمل reset للمؤقت');
            return { status: 'ok', message: 'تم إعادة ضبط المؤقت' };
        }
    },
    set_timer_duration: {
        description: 'ضبط مدة المؤقت بالدقايق قبل ما يبدأ',
        parameters: { type: 'object', properties: { minutes: { type: 'number', description: 'المدة بالدقايق' } }, required: ['minutes'] },
        handler: (args) => {
            const mins = parseInt(args.minutes);
            if (!mins || mins <= 0) return { status: 'error', message: 'محتاج رقم دقايق صحيح' };
            if (isTimerRunning || isTimerPaused) resetTimer();
            document.getElementById('inputH').value = 0;
            document.getElementById('inputM').value = mins;
            document.getElementById('inputS').value = 0;
            syncTimerInputs();
            appendAIBubble('action', `⏱️ اتضبطت مدة المؤقت على ${mins} دقيقة`);
            return { status: 'ok', message: `تم ضبط مدة المؤقت على ${mins} دقيقة` };
        }
    },
    // بيرجّع الحالة الحقيقية للمؤقت دلوقتي (شغال/متوقف/واقف)، الوقت الباقي بالثواني والصيغة
    // المقروءة، هل واقف على نافذة "انتهت الجلسة"، والمهمة المرتبطة لو موجودة — لازم يتنادى
    // قبل أي رد على سؤال زي "فاضلي كام" أو "المؤقت شغال؟" بدل ما الموديل يخمن
    get_timer_status: {
        description: 'قراءة الحالة الحقيقية للمؤقت دلوقتي فعليًا من الشاشة: شغال ولا متوقف مؤقتًا ولا واقف، الوقت الباقي، المدة الكلية، هل ظاهرة نافذة "انتهت الجلسة"، واسم المهمة المرتبطة به لو فيه. استخدمها إجباريًا قبل أي رد على سؤال عن الوقت الباقي أو حالة المؤقت بدل ما تخمن أو تفترض.',
        parameters: { type: 'object', properties: {} },
        handler: () => {
            const h = Math.floor(totalSecondsRemaining / 3600);
            const m = Math.floor((totalSecondsRemaining % 3600) / 60);
            const s = totalSecondsRemaining % 60;
            const remainingFormatted = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
            const modal = document.getElementById('timerModal');
            const sessionEndedModalOpen = !!(modal && modal.style.display === 'flex');
            let attachedTaskTitle = null;
            if (activeTaskId) {
                const task = tasks.find(t => t.id === activeTaskId);
                if (task) attachedTaskTitle = task.title;
            }
            return {
                status: 'ok',
                running: !!isTimerRunning,
                pausedMidSession: !!isTimerPaused,
                sessionEndedModalOpen,
                remainingSeconds: totalSecondsRemaining,
                remainingFormatted,
                totalDurationSeconds: initialTotalSeconds,
                attachedTaskTitle,
                focusModeActive: !!focusModeActive
            };
        }
    },
    // بديل أشمل لـ set_timer_duration: بيقبل ساعات/دقايق/ثواني مع بعض (مش دقايق بس)، وبيبدأ
    // الجلسة على طول (مش بس بيضبط المدة وسايبها واقفة) — وده كمان اللي بيستخدمه لتمديد جلسة
    // خلصت (نفس زرار "تمديد بالمدة دي" في نافذة انتهاء المؤقت، وبيقفلها لو كانت ظاهرة)
    start_custom_duration_session: {
        description: 'بدء جلسة مؤقت جديدة بمدة محددة بالساعات/الدقايق/الثواني مع بعض وتشغيلها فورًا — استخدمها لو المستخدم طلب مدة فيها ساعات أو ثواني (مش بس دقايق) أو لو نافذة "انتهت الجلسة" ظاهرة وطلب يمدد بمدة معينة',
        parameters: {
            type: 'object',
            properties: {
                hours: { type: 'number', description: 'عدد الساعات (اختياري، افتراضي 0)' },
                minutes: { type: 'number', description: 'عدد الدقايق (اختياري، افتراضي 0)' },
                seconds: { type: 'number', description: 'عدد الثواني (اختياري، افتراضي 0)' }
            }
        },
        handler: (args) => {
            const h = Math.max(0, parseInt(args.hours) || 0);
            const m = Math.max(0, parseInt(args.minutes) || 0);
            const s = Math.max(0, parseInt(args.seconds) || 0);
            if (h <= 0 && m <= 0 && s <= 0) return { status: 'error', message: 'محتاج مدة أكبر من صفر' };
            stopTimerEndSound();
            const modal = document.getElementById('timerModal');
            if (modal) modal.style.display = 'none';
            if (isTimerRunning || isTimerPaused) resetTimer();
            document.getElementById('inputH').value = h;
            document.getElementById('inputM').value = m;
            document.getElementById('inputS').value = s;
            syncTimerInputs();
            toggleTimer();
            const label = [h ? h + ' س' : '', m ? m + ' د' : '', s ? s + ' ث' : ''].filter(Boolean).join(' ');
            appendAIBubble('action', `⏱️ اتبدأت جلسة بمدة ${label}`);
            return { status: 'ok', message: `تم بدء الجلسة بمدة ${label}` };
        }
    },
    set_pomo_mode: {
        description: 'ضبط المؤقت على أحد أوضاع بومودورو الجاهزة',
        parameters: { type: 'object', properties: { mode: { type: 'string', enum: ['25', '50', '5', '15'], description: 'مدة الوضع بالدقايق' } }, required: ['mode'] },
        handler: (args) => {
            const mode = parseInt(args.mode);
            if (![25, 50, 5, 15].includes(mode)) return { status: 'error', message: 'الوضع لازم يكون 25 أو 50 أو 5 أو 15 دقيقة' };
            switchTab('timer');
            setPomoMode(mode, null);
            appendAIBubble('action', `🍅 اتضبط المؤقت على وضع ${mode} دقيقة`);
            return { status: 'ok', message: `تم ضبط المؤقت على وضع ${mode} دقيقة` };
        }
    },
    attach_task_to_timer: {
        description: 'ربط مهمة موجودة بالمؤقت الحالي',
        parameters: { type: 'object', properties: { title: { type: 'string', description: 'اسم المهمة المراد ربطها بالمؤقت' } }, required: ['title'] },
        handler: (args) => {
            const task = findTaskByTitle(args.title);
            if (!task) return { status: 'error', message: 'مفيش مهمة بالاسم ده' };
            attachToTimer(task.id);
            appendAIBubble('action', `🔗 اترسبطت مهمة "${task.title}" بالمؤقت`);
            return { status: 'ok', message: `تم ربط المهمة "${task.title}" بالمؤقت` };
        }
    },
    toggle_focus_mode: {
        description: 'تفعيل أو إلغاء وضع التركيز',
        parameters: { type: 'object', properties: {} },
        handler: () => {
            toggleFocusMode();
            return { status: 'ok', message: focusModeActive ? 'تم تفعيل وضع التركيز' : 'تم إلغاء وضع التركيز' };
        }
    },
    set_daily_focus_goal: {
        description: 'ضبط هدف التركيز اليومي بالدقايق',
        parameters: { type: 'object', properties: { minutes: { type: 'number', description: 'الهدف اليومي بالدقايق' } }, required: ['minutes'] },
        handler: (args) => {
            const mins = parseInt(args.minutes);
            if (!mins || mins <= 0) return { status: 'error', message: 'محتاج رقم دقايق صحيح' };
            dailyGoalMinutes = mins;
            localStorage.setItem('app_daily_goal_minutes', dailyGoalMinutes);
            const goalInput = document.getElementById('dailyGoalInput');
            if (goalInput) goalInput.value = dailyGoalMinutes;
            updateGoalProgressUI();
            appendAIBubble('action', `🎯 اتضبط الهدف اليومي على ${mins} دقيقة`);
            return { status: 'ok', message: `تم ضبط الهدف اليومي على ${mins} دقيقة` };
        }
    },

    // ---------------- الملاحظات ----------------
    create_note: {
        description: 'إنشاء صفحة ملاحظة جديدة للمستخدم بمحتوى HTML منسّق فعليًا (زي ملصق/بوستر احترافي) — مش نص عادي طويل ورا بعضه. ' +
            'اتبع القواعد دي حرفيًا: (1) استخدم <p>...</p> لكل فقرة أو سطر مستقل — ممنوع الاعتماد على \\n وحده لأنه بيتجاهل في الـ HTML. ' +
            '(2) استخدم <br> بس جوه نفس الـ <p> لو محتاج سطر جديد داخل نفس الفقرة. ' +
            '(3) استخدم <h2> أو <h3> لعنوان رئيسي/فرعي داخل المحتوى لو الملاحظة طويلة أو فيها أقسام. ' +
            '(4) نوّع التنسيق فعليًا بدل ما تسيب كل حاجة نفس الشكل: استخدم <span style="color:#hex"> لتلوين كلمة أو جملة مهمة، ' +
            'و<span style="font-size:22px"> أو 28px/16px لتكبير/تصغير جزء معين، و<span style="font-family:Tahoma"> (أو Arial/Courier New) لو مناسب، ' +
            'و<b> أو <strong> للتشديد، و<ul><li> لو المحتوى قائمة نقاط. اختار الألوان والأحجام بما يناسب موضوع الملاحظة نفسه (عنوان أكبر وبلون مميز، تحذيرات بلون تحذيري، إلخ) — منتج نهائي احترافي شكله متناسق، مش نص واحد رتيب. ' +
            '(5) لو المستخدم طلب صورة جوه نفس الملاحظة، حط علامة {{IMAGE}} بالظبط (مرة واحدة) في المكان اللي عايز الصورة تظهر فيه جوه الـ HTML بتاعك — مش في الآخر إلا لو المكان المناسب فعلاً هو الآخر. بعد كده استدعي generate_image بنفس الـ title هنا (saveToNote: true, noteTitle: نفس العنوان)، والتطبيق هيحط الصورة تلقائيًا مكان العلامة دي جوه الملاحظة، بالظبط زي لو المستخدم نفسه دوس زرار "إدراج صورة" في النقطة دي — مش هتتضاف كبلوك منفصل في آخر الملاحظة.',
        parameters: {
            type: 'object',
            properties: {
                title: { type: 'string', description: 'عنوان الملاحظة' },
                content: { type: 'string', description: 'محتوى الملاحظة كـ HTML منسّق فعليًا (فقرات <p>، عناوين، ألوان وأحجام خطوط عبر <span style="...">) — راجع التعليمات في وصف الدالة بالتفصيل.' }
            },
            required: ['title', 'content']
        },
        handler: (args) => {
            const newId = Date.now();
            const uniqueTitle = getUniqueNoteTitle(args.title || 'ملاحظة جديدة');
            notePages.push({ id: newId, title: uniqueTitle, content: normalizeAINoteContent(args.content) });
            saveNotesToLocal();
            if (currentNoteId !== null && document.getElementById('section-notes')) { /* لا تغيّر الصفحة المفتوحة تلقائيًا */ }
            appendAIBubble('action', `✅ اتضافت ملاحظة: "${uniqueTitle}"`);
            aiOfferGoto('الملاحظة', () => { switchTab('notes'); switchNotePage(newId); }, { t: 'note', id: newId });
            return { status: 'ok', message: `تم إنشاء الملاحظة "${uniqueTitle}" بنجاح` };
        }
    },
    close_project: {
        description: 'بيقفل أي مشروع أو مخرج (صفحة/تطبيق/معاينة HTML) شغّال دلوقتي في عارض المشاريع والمخرجات، وبيوقف تشغيله فعلًا. استخدمه لما المستخدم يقول: اقفل المشروع / وقّف التشغيل / اقفل المعاينة.',
        parameters: { type: 'object', properties: {} },
        handler: () => { const n = (window.aiCloseProjects ? window.aiCloseProjects() : 0); return { status: 'ok', message: n ? 'اتقفل المشروع الشغّال' : 'مفيش مشروع شغّال دلوقتي' }; }
    },
    list_notes: {
        description: 'استرجاع قائمة بعناوين صفحات الملاحظات الحالية عند المستخدم',
        parameters: { type: 'object', properties: {} },
        handler: () => {
            const summary = notePages.slice(0, 30).map(p => `- ${p.title || 'بدون عنوان'}`).join('\n');
            return { status: 'ok', notes: summary || 'مفيش ملاحظات حاليًا' };
        }
    },
    search_notes: {
        description: 'بحث في عناوين ومحتوى الملاحظات بكلمة أو جملة',
        parameters: { type: 'object', properties: { query: { type: 'string', description: 'كلمة أو جملة البحث' } }, required: ['query'] },
        handler: (args) => {
            const q = (args.query || '').trim().toLowerCase();
            if (!q) return { status: 'error', message: 'محتاج كلمة بحث' };
            const found = notePages.filter(p => (p.title || '').toLowerCase().includes(q) || stripHtmlToText(p.content || '').toLowerCase().includes(q));
            const summary = found.slice(0, 20).map(p => `- ${p.title || 'بدون عنوان'}`).join('\n');
            return { status: 'ok', notes: summary || 'مفيش ملاحظات مطابقة للبحث ده' };
        }
    },
    open_note: {
        description: 'فتح صفحة ملاحظة موجودة بالعنوان في قسم الملاحظات',
        parameters: { type: 'object', properties: { title: { type: 'string', description: 'عنوان الملاحظة (أو جزء مميز منه)' } }, required: ['title'] },
        handler: (args) => {
            const needle = (args.title || '').trim().toLowerCase();
            const page = notePages.find(p => (p.title || '').toLowerCase().includes(needle));
            if (!page) return { status: 'error', message: 'مفيش ملاحظة بالعنوان ده' };
            switchTab('notes');
            switchNotePage(page.id);
            appendAIBubble('action', `📖 اتفتحت ملاحظة "${page.title}"`);
            return { status: 'ok', message: `تم فتح الملاحظة "${page.title}"` };
        }
    },
    edit_note: {
        description: 'استبدال محتوى ملاحظة موجودة بالعنوان بمحتوى جديد. المحتوى الجديد لازم يكون HTML منسّق فعليًا زي بالظبط قواعد create_note ' +
            '(فقرات <p>، عناوين <h2>/<h3> لو محتاج، ألوان وأحجام خطوط عبر <span style="color:...; font-size:...">, تشديد <b>, قوائم <ul><li> لو مناسب) — ممنوع محتوى نص عادي طويل من غير أي وسوم HTML. ' +
            'لو المستخدم عايز يضيف صورة جوه الملاحظة، حط علامة {{IMAGE}} في مكانها المناسب واستدعي بعدها generate_image بنفس الـ title (نفس آلية create_note بالظبط).',
        parameters: {
            type: 'object',
            properties: {
                title: { type: 'string', description: 'عنوان الملاحظة المراد تعديلها' },
                newContent: { type: 'string', description: 'المحتوى الجديد للملاحظة كـ HTML منسّق (نفس قواعد create_note بالظبط)' }
            },
            required: ['title', 'newContent']
        },
        handler: (args) => {
            const needle = (args.title || '').trim().toLowerCase();
            const page = notePages.find(p => (p.title || '').toLowerCase().includes(needle));
            if (!page) return { status: 'error', message: 'مفيش ملاحظة بالعنوان ده' };
            page.content = normalizeAINoteContent(args.newContent);
            saveNotesToLocal();
            if (currentNoteId === page.id) {
                const contentEl = document.getElementById('currentNoteContent');
                if (contentEl) contentEl.innerHTML = page.content;
            }
            appendAIBubble('action', `✏️ اتعدل محتوى ملاحظة "${page.title}"`);
            return { status: 'ok', message: `تم تعديل محتوى الملاحظة "${page.title}"` };
        }
    },
    delete_note: {
        description: 'حذف صفحة ملاحظة موجودة بالعنوان — بينفذ على طول من غير تأكيد',
        parameters: { type: 'object', properties: { title: { type: 'string', description: 'عنوان الملاحظة (أو جزء مميز منه) المراد حذفها' } }, required: ['title'] },
        handler: (args) => {
            if (notePages.length <= 1) return { status: 'error', message: 'لازم يفضل صفحة ملاحظة واحدة على الأقل' };
            const needle = (args.title || '').trim().toLowerCase();
            const page = notePages.find(p => (p.title || '').toLowerCase().includes(needle));
            if (!page) return { status: 'error', message: 'مفيش ملاحظة بالعنوان ده' };
            notePages = notePages.filter(p => p.id !== page.id);
            saveNotesToLocal();
            if (currentNoteId === page.id) switchNotePage(notePages[0].id);
            appendAIBubble('action', `🗑️ اتحذفت ملاحظة "${page.title}"`);
            return { status: 'ok', message: `تم حذف الملاحظة "${page.title}"` };
        }
    },

    // ---------------- التصنيفات ----------------
    add_category: {
        description: 'إضافة تصنيف جديد للمهام. المساعد بيختار إيموجي مناسب للتصنيف بنفسه (حقل emoji) إلا لو المستخدم قال "من غير إيموجي" (no_emoji=true). لو المستخدم حدد إيموجي أو علم استخدمه بالظبط. يقبل أي إيموجي: عادي، تركيبات، ألوان بشرة، وأعلام (ابعت الرمز 🇺🇸 أو اسم الدولة أو كودها ISO).',
        parameters: {
            type: 'object',
            properties: {
                name: { type: 'string', description: 'اسم التصنيف الجديد من غير الإيموجي' },
                emoji: { type: 'string', description: 'إيموجي مناسب للتصنيف (اختياري، بيتحط قبل الاسم). لو مااتبعتش بيتختار تلقائيًا. للعلم ابعت الرمز أو اسم الدولة أو كود ISO.' },
                no_emoji: { type: 'boolean', description: 'true لو المستخدم قال "من غير إيموجي"' }
            },
            required: ['name']
        },
        handler: (args) => {
            let val = (args.name || '').trim();
            if (!val) return { status: 'error', message: 'محتاج اسم للتصنيف' };
            const noEmoji = args.no_emoji === true || args.no_emoji === 'true';
            if (!noEmoji) {
                let em = aiNormalizeEmoji(args.emoji);
                if (em) val = em + ' ' + aiStripLeadingEmoji(val);
                else if (!aiStartsWithEmoji(val)) val = aiPickCategoryEmoji(val) + ' ' + val;
            }
            if (categories.includes(val) || categories.some(c => aiNormAr(aiStripLeadingEmoji(c)) === aiNormAr(aiStripLeadingEmoji(val)))) return { status: 'error', message: 'التصنيف ده موجود بالفعل' };
            categories.push(val);
            localStorage.setItem('app_categories', JSON.stringify(categories));
            renderCategoriesUI();
            appendAIBubble('action', `🏷️ اتضاف تصنيف "${val}"`);
            return { status: 'ok', message: `تم إضافة التصنيف "${val}"`, category: val };
        }
    },
    update_category: {
        description: 'تعديل تصنيف موجود: تغيير اسمه (new_name) و/أو إضافة أو تغيير أو إزالة الإيموجي بتاعه (emoji، أو remove_emoji=true). بتلاقي التصنيف بالاسم حتى لو من غير الإيموجي. كل المهام اللي فيه بتتحدّث لنفس الاسم الجديد. يقبل أي إيموجي أو علم (رمز أو اسم دولة أو كود ISO).',
        parameters: {
            type: 'object',
            properties: {
                name: { type: 'string', description: 'اسم التصنيف الحالي (بالإيموجي أو من غيره)' },
                new_name: { type: 'string', description: 'الاسم الجديد من غير إيموجي (اختياري)' },
                emoji: { type: 'string', description: 'الإيموجي الجديد أو العلم (اختياري)' },
                remove_emoji: { type: 'boolean', description: 'true لإزالة الإيموجي' }
            },
            required: ['name']
        },
        handler: (args) => {
            const oldName = aiResolveCategory(args.name);
            if (!oldName) return { status: 'error', message: 'مفيش تصنيف بالاسم ده. التصنيفات الموجودة: ' + categories.join('، ') };
            const baseOld = aiStripLeadingEmoji(oldName);
            const base = (args.new_name && String(args.new_name).trim()) ? aiStripLeadingEmoji(String(args.new_name).trim()) : baseOld;
            let em = aiStartsWithEmoji(oldName) ? aiGraphemes(oldName.trim())[0] : '';
            if (args.remove_emoji === true || args.remove_emoji === 'true') em = '';
            else if (args.emoji) { const e2 = aiNormalizeEmoji(args.emoji); if (e2) em = e2; }
            const newName = (em ? em + ' ' : '') + base;
            if (newName === oldName) return { status: 'ok', message: 'مفيش تغيير: التصنيف زي ما هو' };
            if (categories.some(c => c !== oldName && aiNormAr(aiStripLeadingEmoji(c)) === aiNormAr(base))) return { status: 'error', message: 'فيه تصنيف تاني بنفس الاسم ده' };
            categories[categories.indexOf(oldName)] = newName;
            tasks.forEach(t => { if (t.category === oldName) t.category = newName; });
            if (currentCategoryFilter === oldName) currentCategoryFilter = newName;
            localStorage.setItem('app_categories', JSON.stringify(categories));
            localStorage.setItem('app_tasks', JSON.stringify(tasks));
            renderCategoriesUI();
            renderTasks();
            appendAIBubble('action', `✏️ اتعدّل تصنيف "${oldName}" إلى "${newName}"`);
            return { status: 'ok', message: `تم تعديل التصنيف "${oldName}" إلى "${newName}"`, category: newName };
        }
    },
    delete_category: {
        description: 'حذف تصنيف موجود بالاسم — بينفذ على طول من غير تأكيد، والمهام اللي فيه بترجع للتصنيف الأول',
        parameters: { type: 'object', properties: { name: { type: 'string', description: 'اسم التصنيف المراد حذفه' } }, required: ['name'] },
        handler: (args) => {
            if (categories.length <= 1) return { status: 'error', message: 'يجب الاحتفاظ بتصنيف واحد على الأقل' };
            const found = aiResolveCategory(args.name);
            const idx = found ? categories.indexOf(found) : -1;
            if (idx === -1) return { status: 'error', message: 'مفيش تصنيف بالاسم ده. التصنيفات الموجودة: ' + categories.join('، ') };
            const deleted = categories[idx];
            categories.splice(idx, 1);
            tasks.forEach(t => { if (t.category === deleted) t.category = categories[0]; });
            localStorage.setItem('app_categories', JSON.stringify(categories));
            localStorage.setItem('app_tasks', JSON.stringify(tasks));
            if (currentCategoryFilter === deleted) currentCategoryFilter = 'all';
            renderCategoriesUI();
            renderTasks();
            appendAIBubble('action', `🗑️ اتحذف تصنيف "${deleted}"`);
            return { status: 'ok', message: `تم حذف التصنيف "${deleted}"` };
        }
    },

    // ---------------- التقارير (قراءة/تحليل بس) ----------------
    get_productivity_summary: {
        description: 'استرجاع بيانات إنتاجية فعلية (دقايق تركيز، جلسات، ستريك، مهام منجزة) على مدار عدد أيام معين، عشان ترد على أسئلة زي "أنا أحسن ولا أوحش من الأسبوع اللي فات؟"',
        parameters: { type: 'object', properties: { days: { type: 'number', description: 'عدد الأيام المطلوب تحليلها (افتراضي 7)' } } },
        handler: (args) => {
            const days = parseInt(args.days) || 7;
            const keys = buildReportDateKeys(days);
            let totalSeconds = 0;
            const perDay = keys.map(k => {
                const sec = dailyFocusHistory[k] || 0;
                totalSeconds += sec;
                return `${k}: ${Math.round(sec / 60)} د`;
            });
            const badgeStats = getBadgeStats();
            const completedInRange = tasks.filter(t => t.completed && t.completedDate && keys.includes(getDateKey(new Date(t.completedDate)))).length;
            const summary = `آخر ${days} يوم:\n` + perDay.join('\n') +
                `\nإجمالي دقايق التركيز: ${Math.round(totalSeconds / 60)} د` +
                `\nمهام اتنجزت في الفترة دي: ${completedInRange}` +
                `\nالستريك الحالي: ${badgeStats.streak} يوم` +
                `\nإجمالي جلسات التركيز (كل الوقت): ${badgeStats.sessions}` +
                `\nإجمالي مهام منجزة (كل الوقت): ${badgeStats.tasksCompleted}`;
            return { status: 'ok', summary };
        }
    },
    export_report: {
        description: 'تصدير تقرير إنتاجية PDF لعدد أيام معين',
        parameters: { type: 'object', properties: { days: { type: 'number', description: 'عدد الأيام المطلوب تصديرها (افتراضي 7)' } } },
        handler: (args) => {
            const days = parseInt(args.days) || 7;
            exportProductivityReport(days);
            appendAIBubble('action', `📄 بيتصدر تقرير آخر ${days} يوم`);
            return { status: 'ok', message: `جاري تصدير تقرير آخر ${days} يوم` };
        }
    },

    // ---------------- الصور ----------------
    generate_image: {
        description: 'توليد صورة جديدة فعلية بالذكاء الاصطناعي (رسم/تصميم) من الصفر بناءً على وصف نصي، وعرضها في الشات فقط. دي ليست أداة بحث عن صور موجودة على الإنترنت؛ لا تستخدمها عندما يطلب المستخدم صورة موجودة أو صورة من الإنترنت.  الافتراضي إنها ما تتحفظش في الملاحظات — متحفظش الصورة في ملاحظة إلا لو المستخدم طلب صراحةً كده (زي "انشئ صورة واحفظها" أو "خليها في الملاحظات") في نفس طلب التوليد. ' +
            'مهم: لو الطلب كان "اعمل ملاحظة عن كذا وضيفلها صورة" — اعمل create_note الأول بمحتواها النصي المنسّق، وحط علامة {{IMAGE}} جوه الـ HTML في مكان الصورة المناسب، وبعدين استدعي الدالة دي بـ noteTitle مطابق تمامًا لعنوان الملاحظة اللي عملتها؛ الصورة هتتحط تلقائيًا مكان العلامة جوه نفس الملاحظة (مش هتتضاف كبلوك منفصل في الآخر، ومش هتعمل ملاحظة جديدة فاضية).',
        parameters: {
            type: 'object',
            properties: {
                prompt: { type: 'string', description: 'وصف تفصيلي (يفضّل بالإنجليزي) للصورة المطلوب توليدها' },
                aspect: { type: 'string', enum: ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3'], description: 'نسبة أبعاد الصورة حسب الغرض: 16:9 لليوتيوب/الغلاف/البانر/المناظر العرضية، 9:16 للستوري/الريلز/خلفية الموبايل، 3:4 أو 2:3 للبوستر والصور الطولية، 4:3 أو 3:2 للصور العادية العرضية، 1:1 للّوجو والأيقونات والبروفايل. سيبها فاضية لو مش واضح (والتطبيق يخمّن من كلام المستخدم).' },
                saveToNote: { type: 'boolean', description: 'خليها true فقط لو المستخدم طلب صراحةً حفظ/إضافة الصورة كملاحظة في نفس رسالة طلب التوليد. غير كده سيبها false أو متبعتهاش.' },
                noteTitle: { type: 'string', description: 'عنوان الملاحظة لو saveToNote كانت true. لو فيه ملاحظة موجودة بالفعل بنفس العنوان ده (زي واحدة عملتها لسه بـ create_note)، الصورة هتتضاف جواها بدل ما تعمل ملاحظة جديدة.' },
                align: { type: 'string', enum: ['right', 'center', 'left'], description: 'محاذاة الصورة جوه الملاحظة لو saveToNote كانت true (افتراضي: center)' },
                sizePercent: { type: 'number', description: 'حجم الصورة كنسبة من عرض الملاحظة، من 10 لـ 100 (افتراضي 60) — بس لو saveToNote كانت true' }
            },
            required: ['prompt']
        },
        handler: async (args) => {
            appendAIBubble('action', '🎨 بيولّد الصورة دلوقتي... ممكن ياخد كام ثانية');
            try {
                const imageDataUrl = await callPollinationsImageGeneration(args.prompt || '', args.aspect);
                if (!imageDataUrl) return { status: 'error', message: 'الموديل مرجعش صورة، جرب توصيف مختلف أو أوضح' };

                appendAIImageBubble(imageDataUrl);

                const dataUrlMatch = /^data:([^;]+);base64,(.+)$/.exec(imageDataUrl);
                const imgMimeType = dataUrlMatch ? dataUrlMatch[1] : 'image/jpeg';
                const imgBase64 = dataUrlMatch ? dataUrlMatch[2] : '';

                // نسجّل الصورة كرسالة "بوت" في تاريخ الشات نفسه — ده اللي بيخليها تفضل ظاهرة
                // في الشات (تتبني تاني صح لو رجعت لتاب المساعد أو قفلت التطبيق وفتحته تاني)
                // بدل ما تكون مجرد عنصر بصري مؤقت بيختفي أول ما الصفحة تتحدّث
                aiChatHistory.push({ role: 'model', parts: [{ inlineData: { mimeType: imgMimeType, data: imgBase64 } }] });

                lastGeneratedImage = { dataUrl: imageDataUrl, mimeType: imgMimeType, base64: imgBase64, prompt: args.prompt || '' };

                let message;
                if (args.saveToNote === true) {
                    const title = saveImageAsNote(imageDataUrl, args.prompt || '', args.noteTitle, args.align, args.sizePercent);
                    appendAIBubble('action', `✅ اتحفظت الصورة في ملاحظة: "${title}"`);
                    message = `تم توليد الصورة بنجاح وحفظها في ملاحظة باسم "${title}". دي الصورة اللي اتولدت، اعتبرها إنك انت اللي رسمتها وتعامل معاها بناءً على أي طلب جاي.`;
                } else {
                    message = 'تم توليد الصورة بنجاح وعرضها في الشات (من غير حفظها في الملاحظات). دي الصورة اللي اتولدت، اعتبرها إنك انت اللي رسمتها وتعامل معاها بناءً على أي طلب جاي. لو المستخدم طلب حفظها بعدين، استخدم save_last_image_to_note.';
                }

                return { status: 'ok', message, __imageInlineData: { mimeType: imgMimeType, data: imgBase64 } };
            } catch (e) {
                appendAIBubble('error', 'تعذر توليد الصورة ⚠️\n' + (e?.message || 'خطأ غير معروف'));
                return { status: 'error', message: 'فشل توليد الصورة: ' + (e?.message || 'خطأ غير معروف') };
            }
        }
    },
    save_last_image_to_note: {
        description: 'بيحفظ آخر صورة مولّدة بالذكاء الاصطناعي من generate_image فقط في ملاحظة. لا تستخدم الأداة لحفظ صورة تم العثور عليها عبر web_search؛ صور البحث لها مسارها الخاص داخل web_search.  استخدمها لما المستخدم يطلب حفظ/إضافة الصورة اللي اتولدت قبل كده في رسالة سابقة، من غير ما يطلب توليد صورة جديدة. ' +
            'لو المستخدم عاوز يضيفها لملاحظة موجودة بالفعل، ابعت noteTitle مطابق تمامًا لعنوان الملاحظة دي عشان تتضاف جواها بدل ما تعمل ملاحظة جديدة منفصلة.',
        parameters: {
            type: 'object',
            properties: {
                noteTitle: { type: 'string', description: 'عنوان الملاحظة (اختياري) — لو مطابق لملاحظة موجودة، الصورة هتتضاف جواها' },
                align: { type: 'string', enum: ['right', 'center', 'left'], description: 'محاذاة الصورة جوه الملاحظة (افتراضي: center)' },
                sizePercent: { type: 'number', description: 'حجم الصورة كنسبة من عرض الملاحظة، من 10 لـ 100 (افتراضي 60)' }
            }
        },
        handler: (args) => {
            if (!lastGeneratedImage) return { status: 'error', message: 'مفيش صورة اتولدت في المحادثة دي لسه عشان تتحفظ' };
            const title = saveImageAsNote(lastGeneratedImage.dataUrl, lastGeneratedImage.prompt, args.noteTitle, args.align, args.sizePercent);
            appendAIBubble('action', `✅ اتحفظت الصورة في ملاحظة: "${title}"`);
            return { status: 'ok', message: `تم حفظ الصورة في ملاحظة باسم "${title}"` };
        }
    },
    manage_note_image: {
        description: 'يتحكم بالكامل في صورة موجودة بالفعل جوه ملاحظة معينة: محاذاة (يمين/وسط/يسار)، تغيير الحجم بنسبة مئوية أو بمقاس بكسل مضبوط، نقل لفوق/تحت، حذف، أو التحكم في برواز الصورة (لون البرواز وسُمكه واستدارة زواياه) أو إزالته. استخدمها لما المستخدم يطلب تعديل صورة موجودة في ملاحظة من غير ما يطلب توليد صورة جديدة (زي "خلي الصورة اللي في ملاحظة كذا يمين" أو "كبّر الصورة التانية في الملاحظة" أو "امسح الصورة من الملاحظة" أو "حط حولها برواز أحمر" أو "خلي مقاسها 300 في 200 بكسل بالظبط").',
        parameters: {
            type: 'object',
            properties: {
                title: { type: 'string', description: 'عنوان الملاحظة اللي فيها الصورة المطلوب التحكم فيها' },
                imageIndex: { type: 'number', description: 'ترتيب الصورة جوه الملاحظة (0 = أول صورة، 1 = التانية...). لو متبعتش، بيستخدم آخر صورة في الملاحظة' },
                operation: { type: 'string', enum: ['align_right', 'align_center', 'align_left', 'resize', 'resize_exact', 'move_up', 'move_down', 'delete', 'set_border', 'remove_border'], description: 'العملية المطلوب تنفيذها على الصورة' },
                sizePercent: { type: 'number', description: 'الحجم الجديد كنسبة من عرض الملاحظة (10-100) — مطلوبة بس لو operation كانت resize' },
                widthPx: { type: 'number', description: 'العرض بالبكسل بالظبط — لو operation كانت resize_exact (تقدر تبعت عرض أو ارتفاع أو الاتنين)' },
                heightPx: { type: 'number', description: 'الارتفاع بالبكسل بالظبط — لو operation كانت resize_exact (تقدر تبعت عرض أو ارتفاع أو الاتنين)' },
                borderColor: { type: 'string', description: 'اسم اللون بالعربي/الإنجليزي أو كود hex دقيق لبرواز الصورة — مطلوب لو operation كانت set_border' },
                borderWidthPx: { type: 'number', description: 'سُمك البرواز بالبكسل من 1 إلى 12 — اختياري مع set_border، الافتراضي 3' },
                borderRadiusPx: { type: 'number', description: 'استدارة زوايا الصورة/البرواز بالبكسل من 0 إلى 50 — اختياري مع set_border' }
            },
            required: ['title', 'operation']
        },
        handler: (args) => {
            const needle = (args.title || '').trim().toLowerCase();
            if (!needle) return { status: 'error', message: 'محتاج عنوان الملاحظة اللي فيها الصورة' };
            const page = notePages.find(p => (p.title || '').toLowerCase() === needle) ||
                notePages.find(p => (p.title || '').toLowerCase().includes(needle));
            if (!page) return { status: 'error', message: 'مفيش ملاحظة بالعنوان ده' };

            const container = document.createElement('div');
            container.innerHTML = page.content || '';
            const imgs = Array.from(container.querySelectorAll('img'));
            if (!imgs.length) return { status: 'error', message: 'مفيش صور في الملاحظة دي' };

            let idx = (typeof args.imageIndex === 'number') ? Math.round(args.imageIndex) : (imgs.length - 1);
            if (idx < 0 || idx >= imgs.length) idx = imgs.length - 1;
            const img = imgs[idx];

            switch (args.operation) {
                case 'align_right':
                    img.style.float = 'right'; img.style.marginRight = '0'; img.style.marginLeft = '10px'; img.style.display = 'block';
                    break;
                case 'align_left':
                    img.style.float = 'left'; img.style.marginLeft = '0'; img.style.marginRight = '10px'; img.style.display = 'block';
                    break;
                case 'align_center':
                    img.style.float = 'none'; img.style.marginLeft = 'auto'; img.style.marginRight = 'auto'; img.style.display = 'block';
                    break;
                case 'resize': {
                    let percent = parseInt(args.sizePercent, 10);
                    if (!percent || isNaN(percent)) return { status: 'error', message: 'محتاج sizePercent صحيح بين 10 و100 عشان تعمل resize' };
                    percent = Math.max(10, Math.min(100, percent));
                    img.style.width = percent + '%';
                    img.style.height = 'auto';
                    break;
                }
                case 'resize_exact': {
                    const w = parseInt(args.widthPx, 10);
                    const h = parseInt(args.heightPx, 10);
                    if (!(w > 0) && !(h > 0)) return { status: 'error', message: 'محتاج widthPx أو heightPx صحيح عشان تعمل resize_exact' };
                    if (w > 0) img.style.width = w + 'px'; else img.style.width = 'auto';
                    if (h > 0) img.style.height = h + 'px'; else img.style.height = 'auto';
                    break;
                }
                case 'move_up': {
                    const prev = img.previousSibling;
                    if (prev && img.parentNode) img.parentNode.insertBefore(img, prev);
                    break;
                }
                case 'move_down': {
                    const next = img.nextSibling;
                    if (next && img.parentNode) img.parentNode.insertBefore(next, img);
                    break;
                }
                case 'delete': {
                    if (img.parentNode) img.parentNode.removeChild(img);
                    break;
                }
                case 'set_border': {
                    const hex = resolveAiRawColorToHex(args.borderColor);
                    if (!hex) return { status: 'error', message: 'لون البرواز مش مفهوم، جرب اسم لون معروف أو كود hex زي #ffb020' };
                    const bw = Math.max(1, Math.min(12, parseInt(args.borderWidthPx, 10) || 3));
                    img.style.borderStyle = 'solid';
                    img.style.borderColor = hex;
                    img.style.borderWidth = bw + 'px';
                    if (typeof args.borderRadiusPx === 'number') {
                        img.style.borderRadius = Math.max(0, Math.min(50, args.borderRadiusPx)) + 'px';
                    }
                    break;
                }
                case 'remove_border': {
                    img.style.borderWidth = '0';
                    img.style.borderStyle = 'none';
                    img.style.borderColor = '';
                    break;
                }
                default:
                    return { status: 'error', message: 'عملية غير معروفة' };
            }

            page.content = container.innerHTML;
            saveNotesToLocal();
            if (currentNoteId === page.id) {
                const contentEl = document.getElementById('currentNoteContent');
                if (contentEl) contentEl.innerHTML = page.content;
                if (selectedNoteImage) deselectNoteImage();
            }
            appendAIBubble('action', `🖼️ اتنفذت العملية (${args.operation}) على صورة في ملاحظة "${page.title}"`);
            return { status: 'ok', message: `تم تنفيذ العملية على الصورة في ملاحظة "${page.title}"` };
        }
    },
    set_pdf_background: {
        description: 'بيغيّر لون خلفية الملاحظات عند تصديرها كملف PDF (كل الصفحات اللي هتتصدّر بعد كده) — ده مش لون التطبيق نفسه، بس خلفية ملف الـ PDF الناتج. مش لازم تتقيد بأسماء ألوان جاهزة، تقدر تبعت أي كود hex بالظبط زي ما المستخدم عايز (مثلاً "أزرق فاتح جدًا وباهت" ممكن يبقى #dbe6f7) — استخدمها لما المستخدم يطلب تغيير/تخصيص خلفية الـ PDF أو لونها بشكل عام أو مباشر بلون معين.',
        parameters: {
            type: 'object',
            properties: { color: { type: 'string', description: 'اسم اللون بالعربي أو الإنجليزي (زي أزرق/blue) أو أفضل كود hex دقيق يعبّر عن اللي طلبه المستخدم بالظبط زي #dbe6f7 — من غير ما تتقيد بالأسماء الجاهزة لو المستخدم وصف لون أدق' } },
            required: ['color']
        },
        handler: (args) => {
            const ok = setPdfBackgroundColor(args.color);
            if (!ok) return { status: 'error', message: 'لون مش مفهوم، جرب اسم لون معروف أو كود hex زي #ffffff' };
            appendAIBubble('action', `🖨️ اتغيّرت خلفية تصدير الـ PDF إلى ${pdfBackgroundColor}`);
            return { status: 'ok', message: `تم تغيير خلفية تصدير الـ PDF إلى ${pdfBackgroundColor}` };
        }
    },
    set_pdf_background_hsl: {
        description: 'بيدّيك تحكم حر بالكامل في خلفية تصدير الـ PDF عن طريق درجة اللون (Hue) والتشبع (Saturation) والإضاءة (Lightness) بدل ما تخمّن كود hex — استخدمها لما المستخدم يوصف اللي عايزه بالإحساس مش باسم لون محدد، زي "لون هادي جدًا وباهت" (تشبع واطي) أو "لون صارخ وقوي" (تشبع عالي) أو "درجة بين الأزرق والبنفسجي" (هيو معين) أو "فاتح جدًا يريّح العين" (إضاءة عالية) أو "غامق شوية عشان القراءة بالليل" (إضاءة واطية). مفيش أي قيود على القيم غير النطاقات نفسها — اختار أي تركيبة تعبّر عن طلب المستخدم بالظبط.',
        parameters: {
            type: 'object',
            properties: {
                hue: { type: 'number', description: 'درجة اللون من 0 إلى 360 (0/360 أحمر، 60 أصفر، 120 أخضر، 180 سماوي، 240 أزرق، 300 بنفسجي)' },
                saturation: { type: 'number', description: 'نسبة التشبع من 0 إلى 100 (0 = رمادي تمامًا، 100 = أقوى تشبع ممكن)' },
                lightness: { type: 'number', description: 'نسبة الإضاءة من 0 إلى 100 (0 = أسود، 50 = اللون الأساسي بوضوح، 100 = أبيض)' }
            },
            required: ['hue', 'saturation', 'lightness']
        },
        handler: (args) => {
            const hex = hslToHex(Number(args.hue) || 0, Number(args.saturation) || 0, Number(args.lightness) || 0);
            setPdfBackgroundColor(hex);
            appendAIBubble('action', `🎨 اتغيّرت خلفية تصدير الـ PDF إلى ${pdfBackgroundColor} (Hue:${Math.round(args.hue)} Sat:${Math.round(args.saturation)}% Light:${Math.round(args.lightness)}%)`);
            return { status: 'ok', message: `تم ضبط خلفية تصدير الـ PDF بالظبط على القيم المطلوبة: ${pdfBackgroundColor}` };
        }
    },
    adjust_pdf_background: {
        description: 'بيعدّل خلفية تصدير الـ PDF الحالية نسبيًا من غير ما تحتاج تحدد لون جديد بالكامل — استخدمها لما المستخدم يطلب تعديل بسيط على اللي موجود بالفعل زي "خليه أفتح شوية" أو "غمّقه لحد ما" أو "زوّد التشبع" أو "خليه أهدى/أباهت" أو "لفّه ناحية الأزرق شوية". ابعت بس القيم اللي اتطلبت، والباقي هيفضل زي ما هو.',
        parameters: {
            type: 'object',
            properties: {
                hueShift: { type: 'number', description: 'مقدار الإزاحة في درجة اللون (موجب أو سالب، بالدرجات من -360 إلى 360) — اختياري' },
                saturationDelta: { type: 'number', description: 'مقدار زيادة/نقصان التشبع (موجب أو سالب، من -100 إلى 100) — اختياري' },
                lightnessDelta: { type: 'number', description: 'مقدار زيادة/نقصان الإضاءة (موجب = أفتح، سالب = أغمق، من -100 إلى 100) — اختياري' }
            }
        },
        handler: (args) => {
            const current = hexToHsl(pdfBackgroundColor);
            const newHue = current.h + (Number(args.hueShift) || 0);
            const newSat = current.s + (Number(args.saturationDelta) || 0);
            const newLight = current.l + (Number(args.lightnessDelta) || 0);
            const hex = hslToHex(newHue, newSat, newLight);
            setPdfBackgroundColor(hex);
            appendAIBubble('action', `🎨 اتعدّلت خلفية تصدير الـ PDF إلى ${pdfBackgroundColor}`);
            return { status: 'ok', message: `تم تعديل خلفية تصدير الـ PDF إلى ${pdfBackgroundColor}` };
        }
    },
    set_app_color: {
        description: 'بيغيّر أي عنصر لوني في التطبيق نفسه (مش خلفية الـ PDF) بلون مباشر — زي الخلفية الرئيسية، خلفية الكروت، الحدود، خلفية حقول الإدخال، النص الأساسي والثانوي، اللون المميز (accent) والغامق بتاعه وتوهجه، اللون الذهبي، وألوان النجاح/التحذير/المعلومات/الخطر ونص الأزرار. مفيش أي قيود على الألوان، تقدر تبعت أي كود hex دقيق يعبّر عن طلب المستخدم بالظبط. بيتطبّق على الوضع (ليلي/نهاري) اللي التطبيق شغال بيه دلوقتي، وبيتحفظ تلقائيًا. استخدمها لما المستخدم يطلب تغيير لون أي جزء من شكل التطبيق نفسه.',
        parameters: {
            type: 'object',
            properties: {
                target: { type: 'string', enum: ['background', 'card', 'border', 'input', 'text', 'secondary_text', 'accent', 'accent_dark', 'glow', 'gold', 'success', 'warning', 'info', 'danger', 'button_text'], description: 'العنصر اللوني المطلوب تغييره' },
                color: { type: 'string', description: 'اسم اللون بالعربي أو الإنجليزي أو كود hex دقيق زي #1e293b' }
            },
            required: ['target', 'color']
        },
        handler: (args) => {
            const hex = resolveAiRawColorToHex(args.color);
            if (!hex) return { status: 'error', message: 'لون مش مفهوم، جرب اسم لون معروف أو كود hex زي #1e293b' };
            const label = setAppCustomColor(args.target, hex);
            if (!label) return { status: 'error', message: 'عنصر لوني غير معروف' };
            appendAIBubble('action', `🎨 اتغيّر لون "${label}" إلى ${hex}`);
            return { status: 'ok', message: `تم تغيير لون "${label}" إلى ${hex}` };
        }
    },
    set_app_color_hsl: {
        description: 'بيدّيك تحكم حر بالكامل في أي عنصر لوني في التطبيق (نفس عناصر set_app_color) عن طريق درجة اللون (Hue) والتشبع (Saturation) والإضاءة (Lightness) بدل كود hex — استخدمها لما المستخدم يوصف اللي عايزه بالإحساس مش باسم لون محدد، زي "لون هادي وباهت" أو "لون صارخ وقوي" أو "درجة بين الأزرق والبنفسجي" أو "فاتح جدًا" أو "غامق شوية".',
        parameters: {
            type: 'object',
            properties: {
                target: { type: 'string', enum: ['background', 'card', 'border', 'input', 'text', 'secondary_text', 'accent', 'accent_dark', 'glow', 'gold', 'success', 'warning', 'info', 'danger', 'button_text'], description: 'العنصر اللوني المطلوب تغييره' },
                hue: { type: 'number', description: 'درجة اللون من 0 إلى 360' },
                saturation: { type: 'number', description: 'نسبة التشبع من 0 إلى 100' },
                lightness: { type: 'number', description: 'نسبة الإضاءة من 0 إلى 100' }
            },
            required: ['target', 'hue', 'saturation', 'lightness']
        },
        handler: (args) => {
            const hex = hslToHex(Number(args.hue) || 0, Number(args.saturation) || 0, Number(args.lightness) || 0);
            const label = setAppCustomColor(args.target, hex);
            if (!label) return { status: 'error', message: 'عنصر لوني غير معروف' };
            appendAIBubble('action', `🎨 اتضبط لون "${label}" بالظبط على ${hex} (Hue:${Math.round(args.hue)} Sat:${Math.round(args.saturation)}% Light:${Math.round(args.lightness)}%)`);
            return { status: 'ok', message: `تم ضبط لون "${label}" بالظبط على ${hex}` };
        }
    },
    adjust_app_color: {
        description: 'بيعدّل عنصر لوني موجود بالفعل في التطبيق نسبيًا من غير ما تحدد لون جديد بالكامل — زي "خلي الخلفية أغمق شوية" أو "زوّد تشبع اللون المميز" أو "خلي لون النجاح أهدى". ابعت بس القيم اللي اتطلبت.',
        parameters: {
            type: 'object',
            properties: {
                target: { type: 'string', enum: ['background', 'card', 'border', 'input', 'text', 'secondary_text', 'accent', 'accent_dark', 'glow', 'gold', 'success', 'warning', 'info', 'danger', 'button_text'], description: 'العنصر اللوني المطلوب تعديله' },
                hueShift: { type: 'number', description: 'إزاحة درجة اللون (-360 إلى 360) — اختياري' },
                saturationDelta: { type: 'number', description: 'زيادة/نقصان التشبع (-100 إلى 100) — اختياري' },
                lightnessDelta: { type: 'number', description: 'زيادة/نقصان الإضاءة (-100 إلى 100، موجب = أفتح) — اختياري' }
            },
            required: ['target']
        },
        handler: (args) => {
            const currentHex = getAppCustomColorHex(args.target);
            if (!currentHex) return { status: 'error', message: 'عنصر لوني غير معروف' };
            const current = hexToHsl(currentHex);
            const newHue = current.h + (Number(args.hueShift) || 0);
            const newSat = current.s + (Number(args.saturationDelta) || 0);
            const newLight = current.l + (Number(args.lightnessDelta) || 0);
            const hex = hslToHex(newHue, newSat, newLight);
            const label = setAppCustomColor(args.target, hex);
            appendAIBubble('action', `🎨 اتعدّل لون "${label}" إلى ${hex}`);
            return { status: 'ok', message: `تم تعديل لون "${label}" إلى ${hex}` };
        }
    },
    analyze_pdf_shape: {
        description: 'بيحلل شكل محتوى ملاحظة (طول محتواها بالنسبة لعرضها، عدد الصور واتجاهها أفقي/رأسي/مربع، وطول النص تقريبًا، والمقاس المستخدم حاليًا) — عشان "تعرف" شكل ملف الـ PDF هيبقى إيه تقريبًا لو اتصدّر، قبل ما تقترح أو تغيّر المقاس. استخدمها أول ما المستخدم يسأل "لو صدّرت PDF شكله هيبقى إيه؟" أو يطلب منك تقترح مقاس مناسب، وابني اقتراحك (بالرد النصي، ثم set_pdf_page_size لو المستخدم وافق) على الأرقام اللي هترجعلك — مثلًا: heightToWidthRatio كبير يعني محتوى طويل هيحتاج صفحة مطاولة أو صفحات كتير بمقاس عادي، وlandscapeImagesCount عالي يعني الأنسب مقاس عريض (landscape) بدل الطولي المعتاد.',
        parameters: {
            type: 'object',
            properties: { note_title: { type: 'string', description: 'اسم الملاحظة المطلوب تحليل شكلها (اختياري، لو مذكورش بيحلل الملاحظة المفتوحة حاليًا في المحرر)' } }
        },
        handler: async (args) => {
            const data = await analyzeCurrentNoteShapeForPdf(args && args.note_title);
            if (!data) return { status: 'error', message: 'الملاحظة دي مش موجودة، أو مفيش ملاحظة مفتوحة حاليًا' };
            return { status: 'ok', ...data };
        }
    },
    preview_pdf_pages: {
        description: 'بيولّد لك صور حقيقية (مش وصف نصي) لأول صفحة أو صفحتين من ملف الـ PDF بالظبط زي ما هيطلع لو المستخدم صدّره دلوقتي بالمقاس الحالي — يعني بتقدر "تشوف" الـ PDF بعينك زي المستخدم بالظبط: الفراغات، توزيع الصور، هل النص مزدحم، إلخ. استخدمها لما المستخدم يطلب منك "تشوف" شكل الـ PDF أو تقيّمه بصريًا أو يقولك "عدّل الشكل" أو "الفراغ ده مش شكله حلو" — بعد ما تشوف الصور دي، وصف اللي شايفه فعليًا بالتحديد (مكان الفراغ، أي عنصر مزدحم) قبل ما تقترح حل، وممكن تستخدم set_pdf_page_size أو set_pdf_background بعدها بناءً على اللي شفته فعلًا، ثم تنده الأداة دي تاني للتأكد إن التعديل حل المشكلة فعليًا.',
        parameters: {
            type: 'object',
            properties: {
                note_title: { type: 'string', description: 'اسم الملاحظة المطلوب معاينتها (اختياري، لو مذكورش بيعاين الملاحظة المفتوحة حاليًا)' },
                pages_count: { type: 'number', description: 'عدد الصفحات المطلوب معاينتها كصور (1 إلى 4، افتراضي 2)' }
            }
        },
        handler: async (args) => {
            const data = await previewPdfPagesAsImages(args && args.note_title, args && args.pages_count);
            if (!data) return { status: 'error', message: 'الملاحظة دي مش موجودة، أو مفيش ملاحظة مفتوحة حاليًا' };
            const { images, ...meta } = data;
            return { status: 'ok', ...meta, note: 'الصور المرفقة دي معاينة حقيقية للصفحات بالترتيب، افحصها بصريًا قبل ما ترد', __imageInlineDataList: images };
        }
    },
    set_pdf_page_size: {
        description: 'بيغيّر مقاس صفحة الـ PDF (عرض × طول) اللي بيتستخدم عند تصدير الملاحظة الحالية أو دمج عدة صفحات. استخدمها بعد تحليل الشكل بـ analyze_pdf_shape لما تقترح مقاس والمستخدم يوافق، أو لما المستخدم يطلب صراحة مقاس معيّن أو يرجع للمقاس الافتراضي.',
        parameters: {
            type: 'object',
            properties: {
                preset: { type: 'string', enum: ['default', 'a4', 'a5', 'a3', 'letter', 'square', 'custom'], description: '"default" أو "a4" للمقاس الافتراضي (21×29.7 سم)، أو مقاس جاهز تاني، أو "custom" لو هتحدد width_cm و height_cm بنفسك حسب تحليلك' },
                width_cm: { type: 'number', description: 'العرض بالسنتيمتر (مطلوب بس لو preset = custom)' },
                height_cm: { type: 'number', description: 'الطول بالسنتيمتر (مطلوب بس لو preset = custom)' }
            },
            required: ['preset']
        },
        handler: (args) => {
            const PRESETS_CM = {
                a4: { width: 21, height: 29.7 },
                a5: { width: 14.8, height: 21 },
                a3: { width: 29.7, height: 42 },
                letter: { width: 21.59, height: 27.94 },
                square: { width: 20, height: 20 }
            };
            const preset = (args && args.preset) || 'default';

            if (preset === 'default' || preset === 'a4') {
                pdfCustomSizeCm = null;
                localStorage.removeItem('app_pdf_custom_size_cm');
                appendAIBubble('action', '📐 اترجع مقاس تصدير الـ PDF للافتراضي (A4 — 21×29.7 سم)');
                return { status: 'ok', message: 'تم ضبط مقاس PDF على الافتراضي A4 (21×29.7 سم)' };
            }

            let size = null;
            if (preset === 'custom') {
                const w = Number(args && args.width_cm);
                const h = Number(args && args.height_cm);
                if (!w || !h || w <= 0 || h <= 0) {
                    return { status: 'error', message: 'محتاج عرض وطول صحيحين بالسنتيمتر لمقاس مخصص' };
                }
                size = { width: w, height: h };
            } else if (PRESETS_CM[preset]) {
                size = PRESETS_CM[preset];
            } else {
                return { status: 'error', message: 'مقاس غير معروف' };
            }

            pdfCustomSizeCm = size;
            localStorage.setItem('app_pdf_custom_size_cm', JSON.stringify(pdfCustomSizeCm));
            appendAIBubble('action', `📐 اتغيّر مقاس تصدير الـ PDF إلى ${size.width} × ${size.height} سم`);
            return { status: 'ok', message: `تم ضبط مقاس PDF على ${size.width} × ${size.height} سم` };
        }
    },

    // ---------------- البوصلة الذكية ----------------
    refresh_smart_compass: {
        description: 'تشغيل تحليل الذكاء الاصطناعي على البوصلة الذكية (قسم الأولويات): بيحسب سبب لكل مهمة نشطة، بريفنج يومي، واقتراحات أولوية، وبيحدّث شاشة البوصلة. استخدمها بس لو المستخدم طلب صراحةً إنه يحدّث/يحلل البوصلة الذكية بالذكاء الاصطناعي.',
        parameters: { type: 'object', properties: {} },
        handler: async () => {
            appendAIBubble('action', '🧠 بيحلل البوصلة الذكية دلوقتي...');
            await refreshSmartCompassAI();
            if (smartAIData && smartAIData.briefing) {
                return { status: 'ok', message: 'تم تحديث البوصلة الذكية بنجاح. البريفنج: ' + smartAIData.briefing };
            }
            return { status: 'error', message: 'تعذر تحديث البوصلة الذكية دلوقتي (ممكن يكون في مشكلة اتصال أو حد استخدام)' };
        }
    },

    // ---------------- التنقل ----------------
    navigate_to: {
        description: 'ينقل المستخدم لأي قسم أو تاب أو مودال في التطبيق ("خدني لكذا"، "روح على كذا"). لو الوجهة إعداد شديد الحساسية (كلمة مرور القفل، حساب الإيميل، النسخ الاحتياطي المحلي أو السحابي)، الدالة دي بس بتوديك هناك وتعمل هايلايت وترجع تعليمات نصية تشرح للمستخدم يعمل التغيير بنفسه إزاي — من غير أي تنفيذ فعلي على الإعداد ده.',
        parameters: {
            type: 'object',
            properties: { target: { type: 'string', enum: Object.keys(NAV_TARGETS), description: 'الوجهة المطلوب التنقل ليها' } },
            required: ['target']
        },
        handler: (args) => {
            const t = NAV_TARGETS[args.target];
            if (!t) return { status: 'error', message: 'وجهة غير معروفة' };
            t.run();
            if (t.sensitive) {
                appendAIBubble('action', `🧭 وديتك لـ ${t.label} (إعداد حساس — التعديل الفعلي منك إنت بس)`);
                return { status: 'ok', message: t.instructions, sensitive: true };
            }
            appendAIBubble('action', `🧭 اتنقلنا لـ ${t.label}`);
            return { status: 'ok', message: `تم الانتقال إلى ${t.label}` };
        }
    },

    // ---------------- الشكل والألوان ----------------
    change_theme_color: {
        description: 'تغيير لون/ثيم واجهة التطبيق فورًا بناءً على طلب المستخدم ("خلي التطبيق أزرق"، "غيّر اللون لبنفسجي"، "عايز لون تاني"). تقدر تحدد اسم لون عام (عربي أو إنجليزي، زي أزرق/أخضر/بنفسجي/بترولي/ذهبي)، أو اسم أحد الألوان الجاهزة في التطبيق بالظبط، أو كود hex لو المستخدم حدده بنفسه.',
        parameters: {
            type: 'object',
            properties: {
                color: { type: 'string', description: 'اسم اللون المطلوب (عربي أو إنجليزي) أو كود hex' }
            },
            required: ['color']
        },
        handler: (args) => {
            const result = resolveAndApplyAiThemeColor(args.color);
            if (!result) {
                return { status: 'error', message: 'معرفتش أميز اللون ده — جرب اسم لون تاني زي أزرق/أخضر/بنفسجي/بترولي/ذهبي أو كود hex' };
            }
            appendAIBubble('action', `🎨 اتغير لون التطبيق لـ "${result.name}"`);
            return { status: 'ok', message: `تم تغيير لون التطبيق إلى ${result.name} بنجاح` };
        }
    },

    // بيغيّر عنصر أو أكتر من عناصر الثيم "مخصص" لوحدهم (نفس شاشة "مخصص" في الإعدادات:
    // خلفية/كروت/مميز/نصوص/حدود)، من غير ما يمس أي عنصر تاني ما اتطلبش
    set_custom_theme_colors: {
        description: 'يغيّر ألوان الثيم "مخصص" في التطبيق كل عنصر لوحده — الخلفية، الكروت، اللون المميز، النصوص، أو الحدود — بناءً على طلب المستخدم ("غيّر الخلفية للأبيض"، "خلي الكروت أخضر والنصوص رمادي"، "غيّر لون الحدود لأزرق"). التغيير بيتطبّق على الوضع (ليلي/نهاري) اللي التطبيق شغال فيه فعليًا دلوقتي بس — لو حابب يغيّر الوضع التاني، لازم يبدّل له أولًا. استخدم الدالة دي بدل change_theme_color لما المستخدم يطلب يغيّر عنصر واحد أو أكتر من عناصر الثيم المخصص بالتحديد، مش الثيم كله. أي عنصر متبعتوش بيفضل زي ما هو من غير تغيير. تقدر تحدد اسم لون عام (عربي أو إنجليزي) أو كود hex.',
        parameters: {
            type: 'object',
            properties: {
                background: { type: 'string', description: 'لون الخلفية (اختياري)' },
                cards: { type: 'string', description: 'لون الكروت (اختياري)' },
                accent: { type: 'string', description: 'اللون المميز (اختياري)' },
                text: { type: 'string', description: 'لون النصوص (اختياري)' },
                border: { type: 'string', description: 'لون الحدود (اختياري)' }
            }
        },
        handler: (args) => {
            const variant = getActiveCustomVariantKey();
            const sets = loadCustomThemeSets();
            const current = sets[variant];
            const fieldMap = { background: 'bg', cards: 'card', accent: 'accent', text: 'text', border: 'border' };
            const labelMap = { background: 'الخلفية', cards: 'الكروت', accent: 'اللون المميز', text: 'النصوص', border: 'الحدود' };
            const applied = [];
            const failed = [];
            Object.keys(fieldMap).forEach(argKey => {
                if (!args[argKey]) return;
                const hex = resolveAiRawColorToHex(args[argKey]);
                if (hex) { current[fieldMap[argKey]] = hex; applied.push(labelMap[argKey]); }
                else { failed.push(labelMap[argKey]); }
            });
            if (applied.length === 0) {
                return { status: 'error', message: 'معرفتش أميز أي لون من اللي طلبتهم — جرب اسم لون تاني زي أبيض/أسود/أخضر/أزرق أو كود hex' };
            }
            sets[variant] = current;
            localStorage.setItem('app_custom_theme', JSON.stringify(sets));
            localStorage.setItem('app_theme_custom_active', '1');
            applyCustomTheme(current);
            customEditingVariant = variant;
            updateCustomVariantToggleUI();
            loadCustomThemeInputs();
            renderColorSwatches();
            const variantLabel = variant === 'dark' ? 'الوضع الليلي' : 'الوضع النهاري';
            const msg = `تم تغيير (${variantLabel}): ${applied.join('، ')}` + (failed.length ? ` (مش عارف أميز: ${failed.join('، ')})` : '');
            appendAIBubble('action', `🎨 ${msg}`);
            return { status: 'ok', message: msg };
        }
    },

    // ---------------- صوت خلفية التركيز ----------------
    // ملحوظة مهمة: منقدرش نختار أو نرفع ملف صوت جديد بالذكاء الاصطناعي (فتح منتقي الملفات
    // محتاج فعل مباشر من المستخدم بنفسه لأسباب أمان المتصفح) — الدالة دي بتتحكم بس في ملف
    // اتحمّل بالفعل (تشغيل/إيقاف/فوليوم/تقديم وترجيع)
    control_focus_audio: {
        description: 'التحكم في صوت خلفية التركيز اللي المستخدم رفعه بنفسه من جهازه: تشغيل، إيقاف مؤقت، تبديل تشغيل/إيقاف، تقديم أو ترجيع بالثواني، أو تغيير مستوى الصوت. لو مفيش ملف محمّل أصلًا، بترجع خطأ توضح إن المستخدم لازم يختار ملف بنفسه الأول.',
        parameters: {
            type: 'object',
            properties: {
                action: { type: 'string', enum: ['play', 'pause', 'toggle', 'skip', 'set_volume'], description: 'الفعل المطلوب تنفيذه' },
                skipSeconds: { type: 'number', description: 'عدد الثواني للتقديم (رقم موجب) أو الترجيع (رقم سالب) — مطلوب لو action=skip' },
                volume: { type: 'number', description: 'مستوى الصوت من 0 إلى 1 — مطلوب لو action=set_volume' }
            },
            required: ['action']
        },
        handler: (args) => {
            const audio = document.getElementById('customBgAudio');
            if (!audio || !audio.src) return { status: 'error', message: 'مفيش صوت خلفية محمّل أصلًا — المستخدم لازم يختار ملف من جهازه بنفسه الأول' };
            switch (args.action) {
                case 'play': playCustomBgAudio(); break;
                case 'pause': pauseCustomBgAudio(); break;
                case 'toggle': toggleCustomBgAudioPlayback(); break;
                case 'skip': {
                    const secs = parseFloat(args.skipSeconds);
                    if (isNaN(secs)) return { status: 'error', message: 'محتاج قيمة skipSeconds صحيحة' };
                    skipCustomBgAudio(secs);
                    break;
                }
                case 'set_volume': {
                    const vol = parseFloat(args.volume);
                    if (isNaN(vol) || vol < 0 || vol > 1) return { status: 'error', message: 'مستوى الصوت لازم يكون رقم بين 0 و 1' };
                    setAmbientVolume(vol);
                    const volSlider = document.getElementById('ambientVol');
                    if (volSlider) { volSlider.value = vol; updateRangeFill(volSlider); }
                    break;
                }
                default: return { status: 'error', message: 'فعل غير معروف' };
            }
            appendAIBubble('action', '🎧 اتحكمنا في صوت خلفية التركيز');
            return { status: 'ok', message: 'تم تنفيذ الأمر على صوت الخلفية' };
        }
    },

    // ---------------- الوضع الليلي/النهاري ----------------
    set_dark_light_mode: {
        description: 'تبديل وضع عرض التطبيق بين الليلي والنهاري (فاتح/غامق فقط — مش نفس لون الثيم)',
        parameters: { type: 'object', properties: { mode: { type: 'string', enum: ['dark', 'light'], description: 'الوضع المطلوب' } }, required: ['mode'] },
        handler: (args) => {
            const wantsLight = args.mode === 'light';
            const isLightNow = document.body.getAttribute('data-theme') === 'light';
            if (wantsLight !== isLightNow) toggleTheme();
            appendAIBubble('action', wantsLight ? '☀️ اتحول التطبيق للوضع النهاري' : '🌙 اتحول التطبيق للوضع الليلي');
            return { status: 'ok', message: wantsLight ? 'تم التحويل للوضع النهاري' : 'تم التحويل للوضع الليلي' };
        }
    },

    // ---------------- المكالمة الصوتية الحقيقية ----------------
    start_voice_call: {
        description: 'بدء مكالمة صوتية حقيقية مع المساعد (زي ما لو المستخدم دوس على زرار المكالمة 📞 بنفسه) — استخدمها بس لو المستخدم طلب صراحةً إنه يتكلم بالصوت أو يعمل مكالمة',
        parameters: { type: 'object', properties: {} },
        handler: () => {
            if (typeof aiLiveCallActive !== 'undefined' && aiLiveCallActive) return { status: 'ok', message: 'فيه مكالمة صوتية شغالة بالفعل' };
            startAIVoiceCall();
            return { status: 'ok', message: 'جاري بدء المكالمة الصوتية' };
        }
    },
    end_voice_call: {
        description: 'إنهاء المكالمة الصوتية الحالية لو شغالة دلوقتي',
        parameters: { type: 'object', properties: {} },
        handler: () => {
            if (typeof aiLiveCallActive === 'undefined' || !aiLiveCallActive) return { status: 'ok', message: 'مفيش مكالمة صوتية شغالة أصلًا' };
            endAIVoiceCall();
            return { status: 'ok', message: 'تم إنهاء المكالمة' };
        }
    },

    // بترجع التاريخ والوقت الحقيقيين دلوقتي من ساعة الجهاز — التاريخ/الوقت أصلًا متبعتين
    // جوه تعليمات النظام مع كل رسالة، فمحتاجش تستخدم الدالة دي إلا لو فارق وقت طويل عدّى
    // من بداية مكالمة صوتية طويلة وحابب تتأكد من الوقت الحالي بدل القيمة اللي أخدها أول المكالمة
    get_current_datetime: {
        description: 'إعادة قراءة التاريخ والوقت الحاليين فعليًا من ساعة جهاز المستخدم — استخدمها بس لو محتاج تتأكد وسط مكالمة صوتية طويلة، غير كده القيمة موجودة أصلًا جوه تعليماتك',
        parameters: { type: 'object', properties: {} },
        handler: () => {
            const now = new Date();
            return {
                status: 'ok',
                iso: now.toISOString(),
                formatted: now.toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) +
                    ' — الساعة ' + now.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })
            };
        }
    },

    // ---------------- التنبيهات (منبّهات) ----------------
    create_alarm: {
        description: 'إنشاء منبه جديد بوقت محدد (ساعة/دقيقة/ثانية اختيارية)، ممكن يتكرر بطرق مختلفة (يومي/كل عدد أيام/أيام أسبوع محددة/مرة واحدة)، وممكن يترتبط بمهمة موجودة بالاسم فتتحدد "منجزة" تلقائيًا لما المستخدم يوقف رنين المنبه',
        parameters: {
            type: 'object',
            properties: {
                label: { type: 'string', description: 'اسم/عنوان المنبه اللي هيتكتب لما يرن' },
                hour: { type: 'number', description: 'الساعة بنظام 24 ساعة (0-23)' },
                minute: { type: 'number', description: 'الدقيقة (0-59)' },
                second: { type: 'number', description: 'الثانية (0-59)، اختياري وافتراضيًا 0' },
                dateKey: { type: 'string', description: 'تاريخ محدد بصيغة YYYY-MM-DD يرن فيه المنبه بس (اختياري) — سيبه فاضي عشان يرن أول ما يوصل الوقت أي يوم' },
                repeatMode: { type: 'string', enum: ['once', 'daily', 'interval', 'weekdays'], description: 'نوع التكرار: once (مرة واحدة)، daily (يومي)، interval (كل عدد أيام)، weekdays (أيام أسبوع محددة). الافتراضي daily' },
                repeatIntervalDays: { type: 'number', description: 'مطلوب لو repeatMode=interval — يتكرر كل كام يوم' },
                repeatWeekdays: { type: 'array', items: { type: 'number' }, description: 'مطلوب لو repeatMode=weekdays — أرقام أيام الأسبوع (0=الأحد ... 6=السبت)' },
                sound: { type: 'string', enum: ['classic', 'soft', 'urgent', 'chime'], description: 'نغمة المنبه (اختياري)' },
                taskTitle: { type: 'string', description: 'اسم مهمة موجودة عشان تترتبط بالمنبه (اختياري) — لما المستخدم يوقف رنين المنبه هتتحدد المهمة دي منجزة تلقائيًا' }
            },
            required: ['hour', 'minute']
        },
        handler: (args) => {
            const hour = Math.max(0, Math.min(23, parseInt(args.hour) || 0));
            const minute = Math.max(0, Math.min(59, parseInt(args.minute) || 0));
            const second = Math.max(0, Math.min(59, parseInt(args.second) || 0));
            let linkedTaskId = null;
            if (args.taskTitle) {
                const task = findTaskByTitle(args.taskTitle);
                if (task) linkedTaskId = task.id;
            }
            const validModes = ['once', 'daily', 'interval', 'weekdays'];
            let repeatMode = validModes.includes(args.repeatMode) ? args.repeatMode
                : (typeof args.repeatDaily === 'boolean' ? (args.repeatDaily ? 'daily' : 'once') : 'daily'); // توافق خلفي
            const repeatIntervalDays = Math.max(1, parseInt(args.repeatIntervalDays) || 2);
            let repeatWeekdays = Array.isArray(args.repeatWeekdays) ? args.repeatWeekdays.filter(d => d >= 0 && d <= 6) : [];
            if (repeatMode === 'weekdays' && repeatWeekdays.length === 0) repeatMode = 'daily'; // fallback آمن لو مفيش أيام محددة
            const newAlarm = {
                id: Date.now(),
                label: (args.label || 'منبه').trim(),
                hour, minute, second,
                dateKey: /^\d{4}-\d{2}-\d{2}$/.test(args.dateKey || '') ? args.dateKey : null,
                repeatMode, repeatIntervalDays, repeatWeekdays,
                repeatAnchorDateKey: getDateKey(new Date()),
                repeatDaily: repeatMode === 'daily', // توافق خلفي
                linkedTaskId,
                sound: ALARM_SOUNDS.some(s => s.id === args.sound) ? args.sound : 'classic',
                customSoundDataUrl: null,
                enabled: true,
                lastFiredKey: null
            };
            alarms.push(newAlarm);
            saveAlarms();
            if (document.getElementById('section-alarms')?.classList.contains('active')) renderAlarmsList();
            ensureExactAlarmPermission('المنبه');
            syncAlarmToNative(newAlarm);
            appendAIBubble('action', `⏰ اتضاف منبه "${newAlarm.label}" الساعة ${formatAlarmTime(newAlarm)}${linkedTaskId ? ' ومربوط بمهمة' : ''}`);
            return { status: 'ok', message: `تم إنشاء المنبه "${newAlarm.label}" الساعة ${formatAlarmTime(newAlarm)}` + (args.taskTitle && !linkedTaskId ? ' (تنبيه: مفيش مهمة بالاسم ده اترابطت)' : '') };
        }
    },
    list_alarms: {
        description: 'استرجاع قائمة بكل منبّهات المستخدم الحالية',
        parameters: { type: 'object', properties: {} },
        handler: () => {
            if (alarms.length === 0) return { status: 'ok', alarms: 'مفيش منبّهات حاليًا' };
            const summary = alarms.map(a => {
                const t = a.linkedTaskId ? tasks.find(x => x.id === a.linkedTaskId) : null;
                return `- ${a.label} — ${formatAlarmTime(a)} (${formatAlarmRepeatLabel(a)})${a.dateKey ? ' — بتاريخ ' + a.dateKey : ''}${a.enabled ? '' : ' [متوقف]'}${t ? ' — مربوط بمهمة: ' + t.title : ''}`;
            }).join('\n');
            return { status: 'ok', alarms: summary };
        }
    },
    delete_alarm: {
        description: 'حذف منبه موجود بالاسم',
        parameters: { type: 'object', properties: { label: { type: 'string', description: 'اسم المنبه (أو جزء مميز منه)' } }, required: ['label'] },
        handler: (args) => {
            const needle = (args.label || '').trim().toLowerCase();
            const alarm = alarms.find(a => (a.label || '').toLowerCase().includes(needle));
            if (!alarm) return { status: 'error', message: 'مفيش منبه بالاسم ده' };
            alarms = alarms.filter(a => a.id !== alarm.id);
            saveAlarms();
            if (document.getElementById('section-alarms')?.classList.contains('active')) renderAlarmsList();
            if (window.AndroidNative && typeof AndroidNative.cancelAlarm === 'function') {
                try { AndroidNative.cancelAlarm(alarm.id); } catch (e) {}
            }
            appendAIBubble('action', `🗑️ اتحذف منبه "${alarm.label}"`);
            return { status: 'ok', message: `تم حذف المنبه "${alarm.label}"` };
        }
    },
    link_alarm_to_task: {
        description: 'ربط منبه موجود بمهمة موجودة بالاسم — لما المنبه يرن ويوقفه المستخدم، هتتحدد المهمة منجزة تلقائيًا',
        parameters: {
            type: 'object',
            properties: {
                alarmLabel: { type: 'string', description: 'اسم المنبه (أو جزء مميز منه)' },
                taskTitle: { type: 'string', description: 'اسم المهمة المراد ربطها' }
            },
            required: ['alarmLabel', 'taskTitle']
        },
        handler: (args) => {
            const needle = (args.alarmLabel || '').trim().toLowerCase();
            const alarm = alarms.find(a => (a.label || '').toLowerCase().includes(needle));
            if (!alarm) return { status: 'error', message: 'مفيش منبه بالاسم ده' };
            const task = findTaskByTitle(args.taskTitle);
            if (!task) return { status: 'error', message: 'مفيش مهمة بالاسم ده' };
            alarm.linkedTaskId = task.id;
            saveAlarms();
            if (document.getElementById('section-alarms')?.classList.contains('active')) renderAlarmsList();
            appendAIBubble('action', `🔗 اترابط منبه "${alarm.label}" بمهمة "${task.title}"`);
            return { status: 'ok', message: `تم ربط المنبه "${alarm.label}" بمهمة "${task.title}"` };
        }
    },

    // ---------------- جدول المهام ----------------
    create_task_table: {
        description: 'إنشاء جدول جديد في "جدول المهام"، ويقدر يملأه ببيانات مباشرة في نفس الاستدعاء (اختياري). لو اتبعت headers، الصف الأول بيبقى صف عناوين.',
        parameters: {
            type: 'object',
            properties: {
                name: { type: 'string', description: 'اسم الجدول' },
                headers: { type: 'array', items: { type: 'string' }, description: 'عناوين الأعمدة (صف أول)، اختياري' },
                rows: { type: 'array', items: { type: 'array', items: { type: 'string' } }, description: 'صفوف بيانات إضافية، كل صف مصفوفة نصوص بنفس عدد الأعمدة، اختياري' },
                columnCount: { type: 'number', description: 'عدد الأعمدة لو مفيش headers ولا rows (افتراضي 3)' },
                theme: { type: 'string', enum: ['heritage', 'modern', 'notebook'], description: 'الطابع البصري للجدول، اختياري (افتراضي عصري)' },
                headerColor: { type: 'string', description: 'لون صف العناوين hex، اختياري' },
                bgColor: { type: 'string', description: 'لون خلفية الجدول hex، اختياري' },
                borderColor: { type: 'string', description: 'لون الحدود hex، اختياري' },
                pillStyle: { type: 'boolean', description: 'كل الخانات بشكل كبسولة، اختياري' },
                columnWidths: { type: 'array', items: { type: 'number' }, description: 'عرض كل عمود بالبكسل (40 إلى 600)، اختياري' },
                merges: { type: 'array', description: 'خانات مدموجة. الأرقام من صفر وتحسب صف العناوين كصف 0. الخانة الأساسية بتحمل النص، والباقي بيتسيب فاضي.', items: { type: 'object', properties: { row: { type: 'number' }, col: { type: 'number' }, rowSpan: { type: 'number' }, colSpan: { type: 'number' } }, required: ['row', 'col'] } },
                cellShapes: { type: 'array', description: 'شكل خانات معينة بشكل مستقل', items: { type: 'object', properties: { row: { type: 'number' }, col: { type: 'number' }, shape: { type: 'string', enum: ['pill', 'square', 'rect'], description: 'pill بيضاوي/فقاعة، square مربع، rect مستطيل' } }, required: ['row', 'col', 'shape'] } },
                cellColors: { type: 'array', description: 'لون خلفية خانات معينة', items: { type: 'object', properties: { row: { type: 'number' }, col: { type: 'number' }, color: { type: 'string', description: 'hex مثل #ffcc00' } }, required: ['row', 'col', 'color'] } }
            },
            required: ['name']
        },
        handler: (args) => {
            const table = buildAndInsertTaskTable(args.name, args.headers, args.rows, args.columnCount);
            if (args.theme && ['heritage', 'modern', 'notebook'].includes(args.theme)) { table.theme = args.theme; saveTaskTables(); }
            const warns = ttApplyAdvancedProps(table, args);
            saveTaskTables();
            if (document.getElementById('section-taskTable')?.classList.contains('active')) renderTaskTableList();
            appendAIBubble('action', `📊 اتعمل جدول جديد: "${table.name}" (${table.rows.length} × ${table.cols})`);
            aiOfferGoto('الجدول', () => { switchTab('taskTable'); setTimeout(() => openTaskTableEditor(table.id), 60); }, { t: 'table', id: table.id });
            return { status: 'ok', message: `تم إنشاء جدول "${table.name}" بنجاح` + (warns.length ? ' — تنبيهات: ' + warns.join('، ') : '') };
        }
    },
    merge_task_table_cells: {
        description: 'دمج مجموعة خانات متجاورة في جدول موجود (مستطيل من الخانات). الأرقام من صفر، وصف العناوين هو صف 0.',
        parameters: { type: 'object', properties: { tableName: { type: 'string' }, row: { type: 'number', description: 'صف أول خانة' }, col: { type: 'number', description: 'عمود أول خانة' }, rowSpan: { type: 'number', description: 'عدد الصفوف (افتراضي 1)' }, colSpan: { type: 'number', description: 'عدد الأعمدة (افتراضي 1)' }, unmerge: { type: 'boolean', description: 'true لفك دمج الخانة دي بدل الدمج' } }, required: ['tableName', 'row', 'col'] },
        handler: (args) => {
            const t = findTaskTableByName(args.tableName);
            if (!t) return { status: 'error', message: 'مفيش جدول بالاسم ده' };
            normalizeTaskTable(t);
            if (args.unmerge) {
                if (!ttUnmergeAt(t, args.row, args.col)) return { status: 'error', message: 'الخانة دي مش مدموجة' };
            } else {
                const r2 = args.row + Math.max(1, args.rowSpan || 1) - 1, c2 = args.col + Math.max(1, args.colSpan || 1) - 1;
                if (!ttMergeRange(t, args.row, args.col, r2, c2)) return { status: 'error', message: 'الخانات خارج حدود الجدول' };
            }
            saveTaskTables();
            refreshTaskTableUIIfActive(t);
            appendAIBubble('action', args.unmerge ? `✂️ اتفك الدمج في جدول "${t.name}"` : `🔗 اتدمجت خانات في جدول "${t.name}"`);
            return { status: 'ok', message: args.unmerge ? 'تم فك الدمج' : 'تم الدمج' };
        }
    },
    set_task_table_cell_shape: {
        description: 'تغيير شكل خانة واحدة في جدول موجود: pill بيضاوي/فقاعة، square مربع، rect مستطيل، none رجوع للشكل العادي. الأرقام من صفر.',
        parameters: { type: 'object', properties: { tableName: { type: 'string' }, row: { type: 'number' }, col: { type: 'number' }, shape: { type: 'string', enum: ['pill', 'square', 'rect', 'none'] } }, required: ['tableName', 'row', 'col', 'shape'] },
        handler: (args) => {
            const t = findTaskTableByName(args.tableName);
            if (!t) return { status: 'error', message: 'مفيش جدول بالاسم ده' };
            normalizeTaskTable(t);
            if (args.row < 0 || args.col < 0 || args.row >= t.rows.length || args.col >= t.cols) return { status: 'error', message: 'الخانة خارج حدود الجدول' };
            const key = ttCellKey(t, args.row, args.col);
            if (args.shape === 'none') delete t.cellShapes[key]; else t.cellShapes[key] = args.shape;
            saveTaskTables();
            refreshTaskTableUIIfActive(t);
            appendAIBubble('action', `🔷 اتغيّر شكل خانة في جدول "${t.name}"`);
            return { status: 'ok', message: 'تم تغيير شكل الخانة' };
        }
    },
    list_task_tables: {
        description: 'استرجاع قائمة بكل جداول المهام الموجودة عند المستخدم مع أسمائها وأبعادها',
        parameters: { type: 'object', properties: {} },
        handler: () => {
            if (!taskTables.length) return { status: 'ok', tables: 'مفيش جداول محفوظة حاليًا' };
            const summary = taskTables.map(t => `- ${t.name} (${t.rows.length} صف × ${t.cols} عمود)`).join('\n');
            return { status: 'ok', tables: summary };
        }
    },
    set_task_table_cell: {
        description: 'كتابة قيمة في خلية معينة من جدول موجود بالاسم (الصف والعمود بيبدأوا من رقم 1)',
        parameters: {
            type: 'object',
            properties: {
                tableName: { type: 'string', description: 'اسم الجدول (أو جزء مميز منه)' },
                row: { type: 'number', description: 'رقم الصف بادئ من 1' },
                col: { type: 'number', description: 'رقم العمود بادئ من 1' },
                value: { type: 'string', description: 'النص المطلوب كتابته في الخلية' }
            },
            required: ['tableName', 'row', 'col', 'value']
        },
        handler: (args) => {
            const t = findTaskTableByName(args.tableName);
            if (!t) return { status: 'error', message: 'مفيش جدول بالاسم ده' };
            const r = Math.round(args.row) - 1, c = Math.round(args.col) - 1;
            if (r < 0 || r >= t.rows.length || c < 0 || c >= t.cols) return { status: 'error', message: 'رقم الصف أو العمود خارج نطاق الجدول' };
            t.rows[r][c] = String(args.value ?? '');
            saveTaskTables();
            refreshTaskTableUIIfActive(t);
            appendAIBubble('action', `✏️ اتكتب "${args.value}" في جدول "${t.name}" (صف ${args.row}، عمود ${args.col})`);
            return { status: 'ok', message: `تم تعديل الخلية في جدول "${t.name}"` };
        }
    },
    add_task_table_row: {
        description: 'إضافة صف جديد فاضي في آخر جدول موجود بالاسم',
        parameters: { type: 'object', properties: { tableName: { type: 'string', description: 'اسم الجدول (أو جزء مميز منه)' } }, required: ['tableName'] },
        handler: (args) => {
            const t = findTaskTableByName(args.tableName);
            if (!t) return { status: 'error', message: 'مفيش جدول بالاسم ده' };
            t.rows.push(Array(t.cols).fill(''));
            saveTaskTables();
            refreshTaskTableUIIfActive(t);
            appendAIBubble('action', `➕ اتضاف صف لجدول "${t.name}"`);
            return { status: 'ok', message: `تم إضافة صف لجدول "${t.name}"` };
        }
    },
    remove_task_table_row: {
        description: 'حذف آخر صف من جدول موجود بالاسم',
        parameters: { type: 'object', properties: { tableName: { type: 'string', description: 'اسم الجدول (أو جزء مميز منه)' } }, required: ['tableName'] },
        handler: (args) => {
            const t = findTaskTableByName(args.tableName);
            if (!t) return { status: 'error', message: 'مفيش جدول بالاسم ده' };
            if (t.rows.length <= 1) return { status: 'error', message: 'الجدول لازم يفضل فيه صف واحد على الأقل' };
            t.rows.pop();
            saveTaskTables();
            refreshTaskTableUIIfActive(t);
            appendAIBubble('action', `➖ اتحذف صف من جدول "${t.name}"`);
            return { status: 'ok', message: `تم حذف آخر صف من جدول "${t.name}"` };
        }
    },
    add_task_table_column: {
        description: 'إضافة عمود جديد فاضي في آخر جدول موجود بالاسم',
        parameters: { type: 'object', properties: { tableName: { type: 'string', description: 'اسم الجدول (أو جزء مميز منه)' } }, required: ['tableName'] },
        handler: (args) => {
            const t = findTaskTableByName(args.tableName);
            if (!t) return { status: 'error', message: 'مفيش جدول بالاسم ده' };
            if (t.cols >= 12) return { status: 'error', message: 'وصلت للحد الأقصى لعدد الأعمدة (12)' };
            t.cols++;
            t.colWidths.push(110);
            t.rows.forEach(r => r.push(''));
            saveTaskTables();
            refreshTaskTableUIIfActive(t, true);
            appendAIBubble('action', `➕ اتضاف عمود لجدول "${t.name}"`);
            return { status: 'ok', message: `تم إضافة عمود لجدول "${t.name}"` };
        }
    },
    remove_task_table_column: {
        description: 'حذف آخر عمود من جدول موجود بالاسم',
        parameters: { type: 'object', properties: { tableName: { type: 'string', description: 'اسم الجدول (أو جزء مميز منه)' } }, required: ['tableName'] },
        handler: (args) => {
            const t = findTaskTableByName(args.tableName);
            if (!t) return { status: 'error', message: 'مفيش جدول بالاسم ده' };
            if (t.cols <= 1) return { status: 'error', message: 'الجدول لازم يفضل فيه عمود واحد على الأقل' };
            t.cols--;
            t.colWidths.pop();
            t.rows.forEach(r => r.pop());
            saveTaskTables();
            refreshTaskTableUIIfActive(t, true);
            appendAIBubble('action', `➖ اتحذف عمود من جدول "${t.name}"`);
            return { status: 'ok', message: `تم حذف آخر عمود من جدول "${t.name}"` };
        }
    },
    set_task_table_color: {
        description: 'تغيير لون جزء من جدول موجود بالاسم (خلفية الجدول، أو لون رأس الجدول، أو لون الخطوط)',
        parameters: {
            type: 'object',
            properties: {
                tableName: { type: 'string', description: 'اسم الجدول (أو جزء مميز منه)' },
                target: { type: 'string', enum: ['background', 'header', 'border'], description: 'الجزء المطلوب تلوينه' },
                color: { type: 'string', description: 'كود اللون بصيغة hex، زي #ffcc00' }
            },
            required: ['tableName', 'target', 'color']
        },
        handler: (args) => {
            const t = findTaskTableByName(args.tableName);
            if (!t) return { status: 'error', message: 'مفيش جدول بالاسم ده' };
            const color = /^#[0-9a-fA-F]{6}$/.test(args.color) ? args.color : null;
            if (!color) return { status: 'error', message: 'كود اللون لازم يكون بصيغة hex صحيحة زي #ffcc00' };
            if (args.target === 'background') t.bgColor = color;
            else if (args.target === 'header') t.headerColor = color;
            else if (args.target === 'border') t.borderColor = color;
            else return { status: 'error', message: 'target لازم يكون background أو header أو border' };
            saveTaskTables();
            refreshTaskTableUIIfActive(t);
            appendAIBubble('action', `🎨 اتغيّر لون (${args.target}) لجدول "${t.name}"`);
            return { status: 'ok', message: `تم تغيير اللون في جدول "${t.name}"` };
        }
    },
    delete_task_table: {
        description: 'حذف جدول مهام موجود بالاسم نهائيًا — بينفذ على طول من غير تأكيد',
        parameters: { type: 'object', properties: { tableName: { type: 'string', description: 'اسم الجدول (أو جزء مميز منه) المراد حذفه' } }, required: ['tableName'] },
        handler: (args) => {
            const t = findTaskTableByName(args.tableName);
            if (!t) return { status: 'error', message: 'مفيش جدول بالاسم ده' };
            taskTables = taskTables.filter(x => x.id !== t.id);
            saveTaskTables();
            if (currentTaskTableId === t.id) closeTaskTableEditor();
            else if (document.getElementById('section-taskTable')?.classList.contains('active')) renderTaskTableList();
            appendAIBubble('action', `🗑️ اتحذف جدول "${t.name}"`);
            return { status: 'ok', message: `تم حذف جدول "${t.name}"` };
        }
    },
    open_task_table: {
        description: 'فتح جدول مهام موجود بالاسم وتوديه له في الشاشة مباشرة',
        parameters: { type: 'object', properties: { tableName: { type: 'string', description: 'اسم الجدول (أو جزء مميز منه)' } }, required: ['tableName'] },
        handler: (args) => {
            const t = findTaskTableByName(args.tableName);
            if (!t) return { status: 'error', message: 'مفيش جدول بالاسم ده' };
            switchTab('taskTable');
            setTimeout(() => openTaskTableEditor(t.id), 60);
            appendAIBubble('action', `📂 اتفتح جدول "${t.name}"`);
            return { status: 'ok', message: `تم فتح جدول "${t.name}"` };
        }
    }
};

// بتطبّق الدمج والأشكال والألوان اللي المساعد طلبها وهو بينشئ جدول (بتتجاهل أي قيمة غلط وترجّع تنبيهات)
function ttApplyAdvancedProps(table, a) {
    const warns = [];
    const R = table.rows.length, C = table.cols;
    const okHex = v => /^#[0-9a-f]{6}$/i.test(v || '');
    if (okHex(a.headerColor)) table.headerColor = a.headerColor;
    if (okHex(a.bgColor)) table.bgColor = a.bgColor;
    if (okHex(a.borderColor)) table.borderColor = a.borderColor;
    if (typeof a.pillStyle === 'boolean') table.pillStyle = a.pillStyle;
    if (Array.isArray(a.columnWidths)) a.columnWidths.forEach((w, i) => { if (i < C && +w > 0) table.colWidths[i] = Math.min(600, Math.max(40, Math.round(+w))); });
    const inRange = (r, c) => Number.isInteger(r) && Number.isInteger(c) && r >= 0 && c >= 0 && r < R && c < C;
    (a.cellColors || []).forEach(x => { if (x && inRange(x.row, x.col) && okHex(x.color)) table.cellColors[`${x.row}_${x.col}`] = x.color; else warns.push('لون خانة مرفوض'); });
    (a.cellShapes || []).forEach(x => { if (x && inRange(x.row, x.col) && ['pill', 'square', 'rect'].includes(x.shape)) table.cellShapes[`${x.row}_${x.col}`] = x.shape; else warns.push('شكل خانة مرفوض'); });
    (a.merges || []).forEach(x => {
        if (!x || !inRange(x.row, x.col)) { warns.push('دمج خارج الحدود'); return; }
        const r2 = x.row + Math.max(1, x.rowSpan || 1) - 1, c2 = x.col + Math.max(1, x.colSpan || 1) - 1;
        if (!inRange(r2, c2)) { warns.push('دمج خارج الحدود'); return; }
        const clash = (table.merges || []).some(m => !(m.r > r2 || m.r + m.rs - 1 < x.row || m.c > c2 || m.c + m.cs - 1 < x.col));
        if (clash) { warns.push('دمج متداخل مع دمج تاني'); return; }
        ttMergeRange(table, x.row, x.col, r2, c2);
    });
    return warns;
}

// بترجّع واجهة جدول المهام لو مفتوحة دلوقتي بعد أي تعديل بييجي من الذكاء الاصطناعي —
// عشان المستخدم يشوف التغيير على طول من غير ما يحتاج يعمل رفريش يدوي
function refreshTaskTableUIIfActive(table, alsoColSelect) {
    if (!document.getElementById('section-taskTable')?.classList.contains('active')) return;
    if (currentTaskTableId === table.id) {
        if (alsoColSelect) renderTaskTableColSelect();
        renderTaskTableGrid();
    } else {
        renderTaskTableList();
    }
}

