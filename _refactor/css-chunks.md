# CSS files and sections


## 002-style-inline.css: 101.3 KB
| # | lines | KB | rules/at | title | first selectors | name prefixes |
|---|---|---|---|---|---|---|
| 0 | 1-110 | 3.8 | 6/0 |  (+1) | :root ; [data-theme="light"] ; * | ai,app |
| 1 | 110-863 | 22.5 | 89/2 | في الصفحات الفرعية بيتشال شريط التنقل السفلي، فمفيش داعي نسي (+4) | body.subpage-no-nav .app-container ; .top-header ; .top-clock-bar | alarm,ai,subpage |
| 2 | 863-1043 | 5.5 | 28/1 | الشريط السفلي بتاع الكتابة: ثابت فوق الكيبورد على طول، مش تا (+2) | .ai-chat-bottom-bar ; .ai-msg ; .ai-msg-user | ai,has,btn |
| 3 | 1043-1461 | 25.5 | 141/10 | أزرار الرسالة (نسخ / تعديل / قراءة / مشاركة) بتظهر تحت الرسا (+10) | .ai-msg-user, .ai-msg-bot ; .ai-msg-actions ; .ai-msg-actions.for-user | ai,markup,pdf |
| 4 | 1461-1591 | 5.9 | 37/2 | شكل المسجل الجديد: النص فوق، وتحته كبسولة (↑ إرسال، ■ إيقاف، (+1) | .ai-chat-bottom-bar.recording .ai-chat ; .ai-rec-strip ; .ai-rec-strip .ai-rec-top | ai,smart,more |
| 5 | 1591-2069 | 13.6 | 57/4 | مودال أولوية واحدة (في نص الشاشة) (+2) | .smart-priority-modal-content ; .modal.closing .smart-priority-modal-c ; .smart-priority-modal-header | smart,week,is |
| 6 | 2069-2414 | 9.3 | 40/0 | قائمة الاختيارات جوه نافذة اختيار التصنيف/التكرار (+1) | .picker-modal-list ; .picker-option ; .picker-option:active | picker,task,audio |
| 7 | 2414-2510 | 5.6 | 25/0 | شريط تقدّم الصوت (السماعة) وشريط مستوى الصوت (الفوليوم) الات | .audio-seek-row input[type="range"] ; .vol-control input[type="range"] ; .audio-seek-row input[type="range"]::- | editor,audio,note |
| 8 | 2510-2607 | 9.5 | 74/1 | لوحة تعديل الصورة داخل الملاحظات — منظمة في صفوف بعناوين واض | .image-edit-panel ; .image-edit-panel-header ; .image-edit-panel-title | ai,image,session |
- 003-style-inline.css: 3.1 KB (small)
- 004-style-inline.css: 6.0 KB (small)
- 005-style-inline.css: 12.1 KB (small)

## 006-style-inline.css: 307.8 KB
| # | lines | KB | rules/at | title | first selectors | name prefixes |
|---|---|---|---|---|---|---|
| 0 | 1-9 | 0.7 | 6/0 |  | .settings-btn ; .settings-section ; .settings-section-title | settings,btn |
| 1 | 9-208 | 18.9 | 144/1 | قايمة الإعدادات على شكل شاشة إعدادات الأندرويد: كروت مجمّعة، (+15) | .settings-group-label ; .settings-group-label:first-of-type ; .settings-list-group | focus,settings,gdrive |
| 2 | 208-245 | 188.9 | 1/1 | قسم القرآن الكريم — تنسيقات CSS (مدمجة) | :root |  |
| 3 | 245-474 | 12.0 | 68/0 | الخلفية الخارجية بتتبع الوضع النهاري كمان (html مش جوه data- (+1) | html:has(body[data-theme="light"]) ; * ; html | quran,app,btn |
| 4 | 474-578 | 13.7 | 96/1 | نتائج البحث النصي في القرآن (+5) | .quran-search-scope-note ; .quran-search-result-card ; .quran-search-result-card:active | quran,qds,qhtb |
| 5 | 578-616 | 5.1 | 34/3 | صف الأدوات: بيخرج من الزرار السداسي بالعرض، والأزرار بتلف وت | .qfab-menu ; .qfab-menu.open ; .qfab-dock | qfab,open,on |
| 6 | 616-664 | 5.8 | 45/1 | التسميع (+1) | #qfabMicBtn ; #qfabMicBtn .qfab-ic ; #qfabMicBtn[data-engine="offline"] .qf | qtbar,qfab,qtest |
| 7 | 664-1039 | 43.1 | 295/10 | نافذة التحميل والنتيجة (+40) | .qtm ; .qtm-box ; .qtm-ic | quran,tw,qtm |
| 8 | 1039-1255 | 19.6 | 140/1 | هاي لايت مؤقت للسورة اللي شغّالة دلوقتي جوه قايمة سور القارئ (+10) | .quran-surah-item.qsr-highlight ; .qps-progress ; .qds-slider-wrap | tbl,qds,qps |

## 007-tw-mark-fonts.css: 989.0 KB
| # | lines | KB | rules/at | title | first selectors | name prefixes |
|---|---|---|---|---|---|---|
| 0 | 1-13 | 455.4 | 7/4 |  (+1) | .tw-dual ; .tw-dual-b ; .tw-dual-b span | tw |
| 1 | 14-25 | 533.6 | 5/5 | خطوة (أ): تلوين حرف لوحده من جلايف ملزّق (ح في الرحمن، س/د ف | .tw-lay>.tw-dual-b ; .tw-lay.tw-lay-d>.tw-dual-b ; .tw-dual-o.tw-p1 | tw |
- 008-desktop-shell.css: 11.3 KB (small)

## 009-aiCoachIconStyle.css: 147.1 KB
| # | lines | KB | rules/at | title | first selectors | name prefixes |
|---|---|---|---|---|---|---|
| 0 | 1-4 | 142.5 | 2/0 | أيقونة مدرب الإنتاجية — الصور محطوطة مرة واحدة في متغيّرات | :root ; body[data-theme="light"] |  |
| 1 | 5-45 | 4.6 | 37/3 | sq = أيقونة التطبيق (بلاطات/إعدادات) — tr = شفافة للخلفيات ا | .ai-ico-sq,.ai-ico-tr,.ai-ico-ci ; .ai-ico-sq ; .ai-ico-tr | ai,dev,nav |
- 010-desktop-fluid.css: 5.1 KB (small)
- 011-desktop-quran.css: 4.7 KB (small)
- 012-desktop-app.css: 2.8 KB (small)
- 013-desktop-quran2.css: 1.6 KB (small)
- 014-aixCss.css: 3.9 KB (small)
- 015-style-inline.css: 1.5 KB (small)
- 019-aiShellStyle.css: 5.1 KB (small)
- 020-aiShellStyle2.css: 3.2 KB (small)
- 024-aiPolish.css: 1.1 KB (small)
- 025-desktop-ai-narrow.css: 2.0 KB (small)
- 026-desktop-ai-narrow2.css: 1.7 KB (small)
- 028-desktop-ai-titlebar.css: 1.4 KB (small)
- 033-aiInchatCss.css: 2.9 KB (small)
- 036-proStyle.css: 4.5 KB (small)
- 037-amStyle.css: 9.1 KB (small)
- 039-v7Style.css: 4.8 KB (small)
