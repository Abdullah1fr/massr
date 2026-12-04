/* pages/more/notifications/notifications.js — 12. التذكير اليومي بالإشعارات */
// =============================
// 12. التذكير اليومي بالإشعارات
// =============================
let dailyReminderTimeoutId = null;
let dailyReminderIntervalId = null;

// يشتغل عند فتح التطبيق: يرجّع حالة المفتاح والميعاد المحفوظين، ويجدول التذكير
// تلقائيًا فقط لو المستخدم فعّله قبل كده وكان الإذن ممنوح بالفعل (من غير ما يطلب إذن جديد)
function initNotifSettings() {
    const toggle = document.getElementById('notifEnabledToggle');
    const timeInput = document.getElementById('notifTimeInput');
    const enabled = localStorage.getItem('app_notif_enabled') === '1';
    const savedTime = localStorage.getItem('app_notif_time') || '20:00';
    if (toggle) toggle.checked = enabled;
    if (timeInput) timeInput.value = savedTime;

    if (!enabled) return;

    // جوه تطبيق الأندرويد: التذكير نفسه بيشتغل بمنبّه أصلي (AlarmManager) حتى لو التطبيق مقفول،
    // فبنتأكد بس إن إذن الإشعارات لسه ممنوح، من غير ما نعتمد على Web Notification API خالص
    if (window.AndroidNative && typeof AndroidNative.hasNotificationPermission === 'function') {
        if (!AndroidNative.hasNotificationPermission()) {
            if (toggle) toggle.checked = false;
            localStorage.setItem('app_notif_enabled', '0');
        }
        return;
    }

    if ('Notification' in window && Notification.permission === 'granted') {
        scheduleDailyReminder(savedTime);
    }
}

// بيتنفّذ لما المستخدم يفتح/يقفل زرار التفعيل في الإعدادات
function onNotifToggleChange(checked) {
    const toggle = document.getElementById('notifEnabledToggle');
    const timeInput = document.getElementById('notifTimeInput');

    if (!checked) {
        localStorage.setItem('app_notif_enabled', '0');
        if (window.AndroidNative && typeof AndroidNative.disableDailyReminder === 'function') {
            AndroidNative.disableDailyReminder();
        } else {
            clearScheduledReminder();
        }
        showToast('تم إيقاف التذكير اليومي');
        return;
    }

    // داخل تطبيق الأندرويد: نستخدم إذن الإشعارات الحقيقي + منبّه أصلي بدل Web Notification
    if (window.AndroidNative && typeof AndroidNative.hasNotificationPermission === 'function') {
        const activateNative = function () {
            localStorage.setItem('app_notif_enabled', '1');
            const [h, m] = ((timeInput && timeInput.value) || '20:00').split(':').map(Number);
            ensureExactAlarmPermission('التذكير اليومي');
            AndroidNative.enableDailyReminder(h || 0, m || 0);
            showToast('تم تفعيل التذكير اليومي 🔔');
        };
        if (AndroidNative.hasNotificationPermission()) {
            activateNative();
        } else {
            window.onAndroidNotificationPermissionResult = function (granted) {
                if (granted) {
                    activateNative();
                } else {
                    if (toggle) toggle.checked = false;
                    showToast('محتاجين إذن الإشعارات عشان يشتغل التذكير ⚠️');
                }
            };
            AndroidNative.requestNotificationPermission();
        }
        return;
    }

    // خارج تطبيق الأندرويد (متصفح عادي وقت التطوير)
    if (!('Notification' in window)) {
        showToast('متصفحك لا يدعم الإشعارات ⚠️');
        if (toggle) toggle.checked = false;
        return;
    }
    Notification.requestPermission().then(function (permission) {
        if (permission === 'granted') {
            localStorage.setItem('app_notif_enabled', '1');
            scheduleDailyReminder(timeInput ? timeInput.value : '20:00');
            showToast('تم تفعيل التذكير اليومي 🔔');
        } else {
            if (toggle) toggle.checked = false;
            showToast('محتاجين إذن الإشعارات عشان يشتغل التذكير ⚠️');
        }
    });
}

function saveNotifTime() {
    const timeInput = document.getElementById('notifTimeInput');
    if (!timeInput) return;
    localStorage.setItem('app_notif_time', timeInput.value);
    if (localStorage.getItem('app_notif_enabled') !== '1') return;

    if (window.AndroidNative && typeof AndroidNative.enableDailyReminder === 'function') {
        const [h, m] = timeInput.value.split(':').map(Number);
        ensureExactAlarmPermission('التذكير اليومي');
        AndroidNative.enableDailyReminder(h || 0, m || 0);
        showToast('تم تحديث ميعاد التذكير 🔔');
        return;
    }

    scheduleDailyReminder(timeInput.value);
    showToast('تم تحديث ميعاد التذكير 🔔');
}

function clearScheduledReminder() {
    if (dailyReminderTimeoutId) { clearTimeout(dailyReminderTimeoutId); dailyReminderTimeoutId = null; }
    if (dailyReminderIntervalId) { clearInterval(dailyReminderIntervalId); dailyReminderIntervalId = null; }
}

// بيحسب الوقت المتبقي لأقرب موعد، وبعدين يكرر كل 24 ساعة طول ما التطبيق/التبويب فاضل شغال
function scheduleDailyReminder(timeStr) {
    clearScheduledReminder();
    const parts = (timeStr || '20:00').split(':').map(Number);
    const h = parts[0] || 0, m = parts[1] || 0;
    const now = new Date();
    let target = new Date();
    target.setHours(h, m, 0, 0);
    if (target <= now) target.setDate(target.getDate() + 1);
    const delay = target.getTime() - now.getTime();
    dailyReminderTimeoutId = setTimeout(function () {
        fireDailyReminder();
        dailyReminderIntervalId = setInterval(fireDailyReminder, 24 * 60 * 60 * 1000);
    }, delay);
}

// يبني نص الإشعار حسب مهامك المتبقية وتقدمك في هدف التركيز اليومي
function fireDailyReminder() {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const remaining = tasks.filter(function (t) { return !t.completed; }).length;
    const goal = dailyGoalMinutes > 0 ? dailyGoalMinutes : 60;
    const doneMin = Math.round(todayFocusSeconds / 60);
    const percent = Math.min(100, Math.round((doneMin / goal) * 100));
    let body;
    if (remaining > 0 && percent < 100) {
        body = `عندك ${remaining} مهمة لسه، وركزت ${doneMin} من ${goal} دقيقة (${percent}%). كمّل يومك 💪`;
    } else if (remaining > 0) {
        body = `خلصت هدف التركيز اليومي 🎯، وباقيلك ${remaining} مهمة تخلصها.`;
    } else if (percent < 100) {
        body = `كل مهامك خلصانة ✅، باقيلك ${Math.max(0, goal - doneMin)} دقيقة تركيز عشان توصل هدفك.`;
    } else {
        body = 'يوم ممتاز! خلصت مهامك وهدف التركيز 🎉 افتح التطبيق وشوف إحصائياتك.';
    }
    try { new Notification('سأنجزها 🔔', { body: body, icon: 'icon-192.png' }); } catch (e) {}
}

// =============================
// 13. لون التطبيق (4 تابات: كلاسيك / عصري / احترافي / مخصص — كل لون بيغيّر الباليت بالكامل ليلي/نهاري)
// =============================
function hexToRgba(hex, alpha) {
    const clean = hex.replace('#', '');
    const r = parseInt(clean.substring(0, 2), 16);
    const g = parseInt(clean.substring(2, 4), 16);
    const b = parseInt(clean.substring(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function hexToHsl(hex) {
    const clean = hex.replace('#', '');
    let r = parseInt(clean.substring(0, 2), 16) / 255;
    let g = parseInt(clean.substring(2, 4), 16) / 255;
    let b = parseInt(clean.substring(4, 6), 16) / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h, s, l = (max + min) / 2;
    if (max === min) { h = s = 0; }
    else {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        switch (max) {
            case r: h = (g - b) / d + (g < b ? 6 : 0); break;
            case g: h = (b - r) / d + 2; break;
            default: h = (r - g) / d + 4;
        }
        h /= 6;
    }
    return { h: h * 360, s: s * 100, l: l * 100 };
}

function hslToHex(h, s, l) {
    h /= 360; s /= 100; l /= 100;
    let r, g, b;
    if (s === 0) { r = g = b = l; }
    else {
        const hue2rgb = (p, q, t) => {
            if (t < 0) t += 1;
            if (t > 1) t -= 1;
            if (t < 1 / 6) return p + (q - p) * 6 * t;
            if (t < 1 / 2) return q;
            if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
            return p;
        };
        const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
        const p = 2 * l - q;
        r = hue2rgb(p, q, h + 1 / 3);
        g = hue2rgb(p, q, h);
        b = hue2rgb(p, q, h - 1 / 3);
    }
    const toHex = (v) => Math.round(v * 255).toString(16).padStart(2, '0');
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

// من لون واحد (accent) بيولّد باليت كاملة (خلفية/كروت/صناديق إدخال) للوضعين الليلي والنهاري
function derivePaletteFromAccent(accentHex) {
    const { h, s } = hexToHsl(accentHex);
    const sat = Math.max(20, Math.min(s, 70));
    return {
        accentDark: accentHex,
        accentLight: hslToHex(h, Math.min(sat + 10, 85), 40),
        dark: {
            bgMain: hslToHex(h, sat * 0.55, 7),
            cardBg: hslToHex(h, sat * 0.5, 12),
            inputBg: hslToHex(h, sat * 0.55, 4)
        },
        light: {
            bgMain: hslToHex(h, sat * 0.35, 96),
            cardBg: '#ffffff',
            inputBg: hslToHex(h, sat * 0.25, 98)
        }
    };
}

function buildPreset(key, name, hex) {
    const p = derivePaletteFromAccent(hex);
    return { key, name, accent: p.accentDark, accentLight: p.accentLight, dark: p.dark, light: p.light };
}

