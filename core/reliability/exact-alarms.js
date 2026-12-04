/* core/reliability/exact-alarms.js — إذن "المنبهات والتذكيرات" الدقيقة (Exact Alarms، أندرويد 12+) بتتنادى من أي فعل مستخدم صريح بيعتمد على منبه دق */
// -------- إذن "المنبهات والتذكيرات" الدقيقة (Exact Alarms، أندرويد 12+) --------
    // بتتنادى من أي فعل مستخدم صريح بيعتمد على منبه دقيق (حفظ منبه، تفعيل تذكير، بدء
    // مؤقت تركيز مرتبط بمهمة، إلخ). لو الإذن مش متاح، بتعرض تنبيه وتوديه لشاشة تفعيله
    // في إعدادات النظام مباشرة. ملحوظة: مانوقفش العملية نفسها — الكود الأصلي أصلاً بيرجع
    // تلقائي لمنبه غير دقيق لو الإذن مرفوض، فده مجرد تنبيه/توجيه مش شرط لإتمام العملية.
    function ensureExactAlarmPermission(actionLabel) {
        if (!(window.AndroidNative && typeof AndroidNative.hasExactAlarmPermission === 'function')) return true;
        try {
            if (AndroidNative.hasExactAlarmPermission()) return true;
        } catch (e) { return true; }
        const ok = confirm(`⏰ عشان "${actionLabel}" يرن بالظبط في وقته المحدد حتى لو التطبيق مقفول:\n\nأندرويد محتاج إذن "المنبهات والتذكيرات" يتفعّل يدويًا من الإعدادات، وإلا التوقيت ممكن يتأخر.\n\nتفتح إعدادات الإذن ده دلوقتي؟`);
        if (ok && typeof AndroidNative.requestExactAlarmPermission === 'function') {
            AndroidNative.requestExactAlarmPermission();
        }
        return false;
    }

    // بيسأل المستخدم مرة واحدة بس (يقدر يفتحها تاني وقت ما يحب من "المزيد" لو دوس "بعدين")
    function maybePromptBatteryOptimizationExemption() {
        if (!(window.AndroidNative && typeof AndroidNative.isIgnoringBatteryOptimizations === 'function')) return;
        try {
            if (AndroidNative.isIgnoringBatteryOptimizations()) return; // خلاص مستثنى، مفيش داعي نزعج
            const asked = localStorage.getItem('app_battery_opt_prompt_shown');
            if (asked) return;
            localStorage.setItem('app_battery_opt_prompt_shown', '1');
            setTimeout(() => showBatteryOptimizationDialog(), 1200);
        } catch (e) { }
    }

    function showBatteryOptimizationDialog() {
        const ok = confirm('🔋 عشان المنبّهات والتذكيرات تشتغل حتى لو التطبيق مقفول:\n\nبعض الأجهزة (خصوصًا شاومي/هواوي/أوبو/فيفو) بتقفل التطبيقات في الخلفية فبتوقف المنبّهات عن الشغل غير لو فتحت التطبيق يدويًا بنفسك كل مرة.\n\nتستثني التطبيق من توفير البطارية دلوقتي؟');
        if (ok && window.AndroidNative && typeof AndroidNative.requestIgnoreBatteryOptimizations === 'function') {
            AndroidNative.requestIgnoreBatteryOptimizations();
        }
    }

    // بتتحكم في ظهور زرار "🔋 تشغيل بالخلفية" الصغير جنب عنوان "التنبيهات": بيظهر بس لو
    // التطبيق لسه مش مستثنى من توفير البطارية (وإلا مفيش داعي نضايق المستخدم بزرار مالوش لازمة)،
    // ومتخفي تلقائيًا لو مش جوه تطبيق الأندرويد أو الميزة مش متاحة على الجهاز
    function refreshBgReliabilityInlineButton() {
        const btn = document.getElementById('bgReliabilityInlineBtn');
        if (!btn) return;
        if (!(window.AndroidNative && typeof AndroidNative.isIgnoringBatteryOptimizations === 'function')) {
            btn.style.display = 'none';
            return;
        }
        try {
            btn.style.display = AndroidNative.isIgnoringBatteryOptimizations() ? 'none' : '';
        } catch (e) {
            btn.style.display = 'none';
        }
    }

    // بتتنادى لما المستخدم يدوس زرار "🔋 تشغيل بالخلفية" الصغير جنب "التنبيهات" (أو كانت
    // قديمًا بتتنادى من تايل "🔋 تشغيل المنبّهات في الخلفية" في تبويب "المزيد") — بتفتح دايلوج
    // استثناء توفير البطارية، وبعدها بثانية بتفتح صفحة "بدء التشغيل التلقائي" الخاصة
    // بالشركة المصنّعة لو متاحة (شاومي/هواوي/أوبو/فيفو) عشان الحماية تبقى كاملة
    function openBackgroundReliabilitySettings() {
        if (!(window.AndroidNative && typeof AndroidNative.requestIgnoreBatteryOptimizations === 'function')) { showToast('الميزة دي شغالة بس جوه تطبيق الأندرويد'); return; }
        if (typeof AndroidNative.requestIgnoreBatteryOptimizations === 'function') {
            AndroidNative.requestIgnoreBatteryOptimizations();
        }
        setTimeout(() => {
            if (typeof AndroidNative.openAutoStartSettings === 'function') {
                AndroidNative.openAutoStartSettings();
            }
        }, 1500);
    }

    // بيقرأ اسم التاب من location.hash (لو موجود وصحيح) ويفتحه عن طريق switchTab() العادية
    function openTabFromShortcutHash() {
        const requestedTab = (location.hash || '').replace('#', '').trim();
        const validTabs = ['tasks', 'timer', 'more', 'notes', 'analytics', 'ai-assistant', 'alarms', 'quran'];
        if (requestedTab && validTabs.includes(requestedTab)) {
            switchTab(requestedTab);
        }
    }

    