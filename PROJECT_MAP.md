# خريطة المشروع (PROJECT_MAP)

كل ملف JS هنا جزء من التطبيق الأصلي، مقسوم بحسب الميزة وبنفس ترتيب التحميل الأصلي (الترتيب مهم، ما تغيّرهوش من index.html).

لتعديل ميزة: افتح ملفها من الجدول. الملفات بتتحمّل بالترتيب نفسه الموجود في index.html.

| الملف | الحجم (KB) | بيعمل إيه |
|---|---|---|
| core/state/state.js | 9.4 | طبقة توافق المنبهات على الويب — لو التطبيق شغال على متصفح عادي أو PWA مثبّتة (مش جوه تطبيق |
| pages/more/ai-coach/core/ai-core.js | 22.8 | مدرب الذكاء الاصطناعي — إعدادات ومتغيرات عامة |
| core/daily/daily-reset.js | 3.9 | 1.5 فحص وتصفير عداد "اليوم" عند بداية يوم جديد بيطبّق قاعدة التكرار على المهام لما يوم جدي |
| core/boot/boot.js | 8.9 | 2. التهيئة عند التحميل |
| core/reliability/exact-alarms.js | 4.5 | إذن "المنبهات والتذكيرات" الدقيقة (Exact Alarms، أندرويد 12+) بتتنادى من أي فعل مستخدم صري |
| core/shortcuts/home-shortcuts.js | 10.7 | اختصارات الشاشة الرئيسية (الضغط المطوّل على أيقونة التطبيق) زي بالظبط اختصارات يوتيوب (Sho |
| core/navigation/navigation.js | 12.8 | 3. التنقل وتغيير الواجهة الأقسام دي بتتفتح من شبكة "المزيد" كصفحة فرعية، فمفيش داعي يفضل ا |
| pages/tasks/tasks.js | 7.0 | 4. نظام إدارة المهام |
| pages/tasks/smart-priority/smart-priority.js | 19.3 | البوصلة الذكية (Smart Priority Feed) — فلترة وترتيب على بيانات المهام الموجودة (priority + |
| pages/tasks/week-calendar/week-calendar.js | 5.2 | التقويم الأسبوعي (Time-blocking View) — منظر تاني لنفس بيانات المهام (dueDate)، من غير أي  |
| pages/tasks/day-planner/day-planner.js | 19.2 | نافذة "تخطيط اليوم": مصغّر لقسمين بس من التطبيق (المهام + الملاحظات) مربوطين بيوم معيّن |
| pages/tasks/templates/templates.js | 6.6 | 4.3 قوالب المهام (Task Templates) |
| pages/tasks/subtasks/subtasks.js | 13.6 | 4.2 المهام الفرعية |
| pages/tasks/reminders/reminders.js | 10.7 | اختيار التنبيه (بدون تنبيه / مخصص بعدد دقايق) بند 4: الزرار القديم اتشال من فورم المهمة وب |
| pages/tasks/export-pdf/export-pdf.js | 9.3 | 4️⃣ تصدير قائمة المهام (PDF) — بنفس منطق تصدير تقرير الإنتاجية بالظبط، لكن مطبّق على المها |
| pages/alarms/sound-preview/sound-preview.js | 4.7 | 🔊 معاينة الأصوات (نغمات جاهزة + ملف من الجهاز) — إدارة موحّدة عشان: 1) أي معاينة جديدة تو |
| pages/alarms/alarms.js | 25.3 | ربط منبهات "التنبيهات" بالمنبه الأصلي (AndroidNative.scheduleAlarm/cancelAlarm) بيحسب "الم |
| pages/alarms/self-notes/self-notes.js | 10.9 | 🗒️ ذكّرني بحاجة — ملاحظة لنفسك بيوم ووقت محددين (مرة واحدة، مش متكررة) بتوصل كإشعار حتى ل |
| pages/alarms/audio-unlock/audio-unlock.js | 5.1 | فك قفل تشغيل الصوت التلقائي (autoplay unlock) المتصفحات (خصوصًا على الموبايل) بترفض تشغيل  |
| pages/tasks/most-important/most-important.js | 3.4 | 4.3 اقتراح "إيه أهم حاجة دلوقتي؟" — حسب الأولوية + الديدلاين + الوقت المتبقي في اليوم |
| pages/timer/timer.js | 8.9 | 5. نظام إدارة المؤقت |
| pages/timer/end-sound/end-sound.js | 15.5 | 🎵 صوت انتهاء المؤقت (بند 6) — إعداد قابل للاختيار يتحفظ في localStorage تحت مفتاح 'app_ti |
| pages/timer/ambient-sound/ambient-sound.js | 9.0 | 6. نظام الصوت والإشعارات بتلوّن الجزء اللي اتقدّم فيه شريط الـ range (تقديم الصوت / مستوى  |
| pages/reports/badges/badges.js | 6.2 | 14. الشارات والستريكس (نظام تحفيز واستمرارية) |
| core/pdf/pdf-viewer.js | 7.8 | عارض PDF عام: أي جزء في التطبيق يقدر يفتح أي ملف PDF بيه |
| pages/reports/stats/stats.js | 12.8 | 7. دمج تحديث الإحصائيات (الوظيفة المجمعة) |
| pages/reports/quran-reports/quran-reports.js | 55.0 | تطوير قسم التقارير: تبويبات + رؤى + تحليلات إضافية |
| pages/reports/tour/tour.js | 18.7 | جولة تعليمية في التقارير: إيد بتضغط وتشرح (محرك تتبع حيّ: بيمشي مع السكرول والريسايز) |
| pages/reports/chart-toggle/chart-toggle.js | 11.5 | مبدّل الرسم (نقاط / أعمدة) |
| pages/reports/levels/levels.js | 11.9 | نظام الشارات المتدرج |
| core/pdf/pdf-size.js | 16.0 | مقاس صفحة الـ PDF (مودال 📐 مقاس PDF) |
| pages/notes/formatting/formatting.js | 24.3 | تنسيق حجم/لون/نوع الخط عبر DOM Range مباشرة (بديل عن execCommand الذي يستخدم وسم <font> قد |
| pages/notes/pdf-export/pdf-export.js | 34.2 | نافذة تجهيز/حفظ ملف PDF |
| core/search/global-search.js | 6.6 | البحث الموحد (المهام + الملاحظات) |
| pages/tasks/pickers/pickers.js | 14.5 | نافذة اختيار تصنيف المهمة (بحث + شكل شيك) |
| pages/reports/heatmap/heatmap.js | 8.4 | 9. الخريطة الحرارية السنوية (مقسّمة بالأشهر) |
| pages/reports/productivity-report/productivity-report.js | 12.3 | 3️⃣ تقرير الإنتاجية (PDF أسبوعي/شهري) — يعتمد على dailyFocusHistory و completedHistory |
| pages/more/backup/local-backup/local-backup.js | 14.4 | نسخة احتياطية لملفات المحادثات المحفوظة محليًا (ZIP: manifest.json + files/<id>) |
| pages/more/device-sync/device-sync.js | 20.0 | 4️⃣ مزامنة الأجهزة عبر QR (اتصال مباشر Peer-to-Peer بدون رفع البيانات لأي سيرفر) مؤمّنة بر |
| pages/more/app-lock/app-lock.js | 35.0 | 5️⃣ قفل التطبيق بكلمة مرور (يشتغل محليًا بالكامل، كلمة المرور بتتخزن كـ Hash مش نص صريح) |
| pages/more/backup/google-drive/google-drive.js | 13.1 | 6️⃣ النسخ الاحتياطي السحابي عبر حساب جوجل درايف (تصميم واجهة يشبه شاشة نسخ واتساب الاحتياط |
| pages/more/notifications/notifications.js | 9.0 | 12. التذكير اليومي بالإشعارات |
| pages/more/appearance/appearance.js | 34.0 | مولّد ألوان بطابع كامل: كل لون ليه خلفية وكروت وحدود ونصوص ولون ذهبي خاص بيه (مش بس لون ال |
| pages/more/account/account.js | 13.5 | 6️⃣ حساب المستخدم بالإيميل + مزامنة سحابية تلقائية (Firebase Auth + Firestore) ⚠️ لازم تست |
| pages/more/ai-coach/keys/keys.js | 15.2 | مدرب الذكاء الاصطناعي — Gemini API + Function Calling إعدادات المفتاح (صفحة الإعدادات) |
| pages/more/ai-coach/chat/chat.js | 34.2 | عرض الشات |
| pages/more/ai-coach/history/history.js | 15.8 | إدارة المحادثات المحفوظة (أرشيف) بيرجّع كل المحادثات المؤرشفة (كل واحدة فيها نسخة نصية من  |
| pages/more/ai-coach/actions/nav-and-flags.js | 15.3 | سجل الأفعال المركزي (Action Registry) — "تحكم كامل" لمساعد الذكاء الاصطناعي الفكرة: بدل ما |
| pages/more/ai-coach/web-search/web-search.js | 38.9 | البحث في الإنترنت — المهمة 2 ملاحظة: التطبيق لا يحتاج مفتاح API للبحث. نستخدم APIs عامة تد |
| pages/more/ai-coach/media-player/media-player.js | 19.1 | كارت مشغّل الصوت داخل الشات (أنشودة/مقطع من النت) |
| pages/more/ai-coach/actions/app-actions.js | 127.1 |  |
| pages/more/ai-coach/actions/tool-declarations.js | 6.5 | بيولّد تصريحات الأدوات لـ Gemini تلقائيًا من مفاتيح APP_ACTIONS — أي فعل جديد يتضاف جوه AP |
| pages/more/ai-coach/files/files.js | 58.0 | كروت الملفات الاحترافية (حسب نوع الملف) |
| pages/more/ai-coach/image-viewer/image-viewer.js | 26.6 | فقاعة ملف PDF مرفق في المحادثة (مفيش معاينة صورة، بس اسم الملف) عارض الصورة بالحجم الكامل  |
| pages/more/ai-coach/uploads/uploads.js | 20.9 | رفع المرفقات مسبقًا لـ Gemini Files API (صور / PDF / أي ملف بنفس المسار) 1) الرفع بيبدأ فو |
| pages/more/ai-coach/voice-input/voice-input.js | 37.5 | الإدخال الصوتي ملحوظة مهمة: Web Speech API (SpeechRecognition/webkitSpeechRecognition) مش  |
| pages/more/ai-coach/engine/engine.js | 43.4 | إرسال الرسالة ونداء Gemini API |
| pages/more/ai-coach/voice-call/voice-call.js | 35.1 | بدء المكالمة (زرار 📞 جنب الميكروفون) |
| pages/more/task-table/task-table.js | 40.5 | قسم "جدول المهام" — دوال JavaScript |
| pages/more/quran/listen-download/reciters.js | 386.6 | قسم القرآن الكريم — دوال JavaScript (مدمجة) رابط ملف بيانات التجويد بعد ما تستضيفه أونلاين |
| pages/more/quran/listen-download/downloads.js | 24.8 | محرك التنزيل (شريط تقدّم لكل قارئ + يكمّل لو النت وقع) |
| pages/more/quran/bookmarks/bookmarks.js | 1.9 | كارت "علامات التوقف" في الواجهة الرئيسية |
| pages/more/quran/search/search.js | 23.2 | صفحة "عرض الكل" لعلامات التوقف صفحة البحث في القرآن (نصيًا) |
| pages/more/quran/home-and-list/home-and-list.js | 21.8 | كارت "استماع للقراء" في الواجهة الرئيسية |
| pages/more/quran/tajweed/render.js | 84.3 | "مسبحة الأجزاء": ميدالية الجزء — حلقة من ٣٠ خرزة (خرزة لكل جزء) الخرز من ١ لحد رقم الجزء ا |
| pages/more/quran/reader/tools.js | 33.2 | الشريط العلوي في شاشة القراءة: مخفي افتراضيًا، يظهر بالزر المربّع، ويختفي تلقائيًا لو المس |
| pages/more/quran/audio/playback.js | 22.6 | الصوت (أونلاين، وأوفلاين لو الملف محمّل) — آية بآية بيدوّر على نسخة محمّلة من الملف الصوتي |
| pages/more/quran/fonts/fonts.js | 16.0 | كاروسيل اختيار الخط العربي الخطوط دي كلها من إنتاج مجمع الملك فهد لطباعة المصحف الشريف (KF |
| pages/more/quran/tafsir/tafsir.js | 41.8 | الترجمة: ١٢ لغة من أشهر لغات العالم المصدر: Al Quran Cloud — طلب واحد بيجيب ترجمة القرآن ك |
| pages/more/quran/tafsir-audio/tafsir-audio.js | 52.0 | القراءة الصوتية للتفسير والترجمة — صوت Gemini (أصوات رجالي بس) + حفظ كل مقطع في IndexedDB  |
| pages/more/quran/tajweed/settings-and-explain.js | 75.6 | إعدادات التجويد |
| pages/more/quran/audio/player-bar.js | 26.4 | الإعدادات العامة |

## ملفات HTML

ملف index.html بقى بيتبني تلقائيًا من src/index.template.html + ملفات HTML دي (بسكربت tools/build.mjs). عدّل في الملفات دي مش في index.html، وبعدين شغّل: node tools/build.mjs

| الملف | الحجم (KB) |
|---|---|
| core/splash/splash.html | 0.6 |
| pages/more/app-lock/app-lock.html | 1.0 |
| core/shell/header.html | 2.8 |
| pages/tasks/tasks.html | 6.2 |
| pages/timer/timer.html | 6.1 |
| pages/notes/notes.html | 11.9 |
| pages/reports/reports.html | 8.7 |
| pages/more/quran/quran.html | 28.9 |
| pages/more/more.html | 5.2 |
| pages/more/task-table/task-table.html | 7.7 |
| pages/tasks/week-calendar/week-calendar.html | 1.5 |
| pages/more/exports/exports.html | 1.5 |
| pages/alarms/alarms.html | 5.4 |
| pages/more/matrix/matrix.html | 0.9 |
| pages/more/ai-coach/ai-coach.html | 9.9 |
| pages/more/quran/player-bar.html | 2.8 |
| core/shell/bottom-nav.html | 0.9 |
| pages/more/quran/sheets.html | 25.2 |
| pages/more/settings/settings.html | 23.1 |
| pages/more/task-table/new-table-modal.html | 2.8 |
| pages/reports/day-detail/day-detail.html | 0.6 |
| pages/tasks/postpone/postpone.html | 3.1 |
| pages/tasks/day-planner/day-planner.html | 3.4 |
| pages/tasks/smart-priority/smart-priority.html | 1.0 |
| pages/tasks/reminders/reminders.html | 2.4 |
| pages/alarms/alarm-modals/alarm-modals.html | 9.9 |
| pages/reports/daily-goal/daily-goal.html | 0.9 |
| pages/more/account/password-recovery.html | 5.8 |
| pages/tasks/repeat-picker/repeat-picker.html | 1.3 |
| pages/more/ai-coach/name-gate/name-gate.html | 1.2 |
| pages/tasks/templates/templates.html | 0.8 |
| pages/tasks/pickers/pickers.html | 3.0 |
| pages/timer/timer-modal/timer-modal.html | 1.5 |
| pages/tasks/most-important/most-important.html | 0.7 |
| pages/notes/pdf-export/pdf-export.html | 2.3 |
| core/pdf/pdf-size.html | 2.1 |
| pages/more/device-sync/device-sync.html | 2.4 |
| core/downloads/downloads.html | 2.5 |
| pages/more/ai-coach/image-viewer/image-viewer.html | 2.7 |
| core/pdf/pdf-viewer.html | 2.5 |
| pages/more/ai-coach/image-viewer/add-to-note.html | 1.1 |
| pages/more/backup/google-drive/google-drive.html | 3.4 |

## ملفات CSS

بتتحمّل بنفس الترتيب الأصلي (ترتيب الـ CSS مهم، فسيبه زي ما هو في index.html).

| الملف | الحجم (KB) | بيعمل إيه |
|---|---|---|
| core/styles/base.css | 26.3 |  |
| pages/more/ai-coach/chat/chat.css | 37.1 | الشريط السفلي بتاع الكتابة: ثابت فوق الكيبورد على طول، مش تابع لسكرول أو ارتفاع الصفحة |
| pages/tasks/smart-priority/smart-priority.css | 13.7 | مودال أولوية واحدة (في نص الشاشة) |
| pages/tasks/pickers/pickers.css | 9.4 | قائمة الاختيارات جوه نافذة اختيار التصنيف/التكرار |
| pages/notes/audio/audio.css | 5.8 | شريط تقدّم الصوت (السماعة) وشريط مستوى الصوت (الفوليوم) الاتنين بيتلوّنوا من اليمين للشمال |
| pages/notes/image-editor/image-editor.css | 9.6 | لوحة تعديل الصورة داخل الملاحظات — منظمة في صفوف بعناوين واضحة بدل زحمة الأزرار |
| core/splash/splash.css | 3.1 |  |
| pages/reports/reports.css | 6.0 |  |
| pages/reports/tabs/tabs.css | 12.2 |  |
| pages/more/settings/settings.css | 19.6 |  |
| pages/more/quran/assets/quran-vars.css | 188.9 | قسم القرآن الكريم — تنسيقات CSS (مدمجة) |
| pages/more/quran/quran.css | 30.9 | الخلفية الخارجية بتتبع الوضع النهاري كمان (html مش جوه data-theme بتاع body) |
| pages/more/quran/tasmee/tasmee.css | 5.9 | التسميع |
| pages/more/quran/panels.css | 62.8 | نافذة التحميل والنتيجة |

ملفات legacy/css/ الباقية دي ترقيعات وبيانات مضمّنة (خطوط وصور) هتتدمج أو تتنقل في مرحلة التنظيف.
