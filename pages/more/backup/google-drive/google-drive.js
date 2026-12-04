/* pages/more/backup/google-drive/google-drive.js — 6️⃣ النسخ الاحتياطي السحابي عبر حساب جوجل درايف (تصميم واجهة يشبه شاشة نسخ واتساب الاحتياطي) ملاحظة مهمة: عشان */
// =============================
    // 6️⃣ النسخ الاحتياطي السحابي عبر حساب جوجل درايف (تصميم واجهة يشبه شاشة نسخ واتساب الاحتياطي)
    // ملاحظة مهمة: عشان الميزة دي تشتغل فعليًا لازم تستبدل GOOGLE_CLIENT_ID تحت بمعرّف OAuth Client ID
    // حقيقي من Google Cloud Console (نوع Web application)، وتضيف دومين استضافة التطبيق (https)
    // في "Authorized JavaScript origins"، وتفعّل Google Drive API في نفس المشروع.
    // =============================
    const GOOGLE_CLIENT_ID = '611998173184-3jsg5tk3v7pf92aailhkuq72m6uumd18.apps.googleusercontent.com';
    const GOOGLE_DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata https://www.googleapis.com/auth/userinfo.email';
    const GDRIVE_BACKUP_FILENAME = 'productivity_app_backup.json';
    let googleTokenClient = null;
    let googleAccessToken = null;
    let googleUserEmail = null;
    let googleStorageInfo = null; // { usage, limit }

    function isGoogleBackupConfigured() {
        return GOOGLE_CLIENT_ID && GOOGLE_CLIENT_ID.indexOf('YOUR_GOOGLE_CLIENT_ID') !== 0;
    }

    function initGoogleBackup() {
        if (!isGoogleBackupConfigured()) return; // لسه محدد غير معدّل من المطوّر
        if (typeof google === 'undefined' || !google.accounts || !google.accounts.oauth2) return; // مكتبة جوجل لسه ما اتحمّلتش
        if (googleTokenClient) return;
        googleTokenClient = google.accounts.oauth2.initTokenClient({
            client_id: GOOGLE_CLIENT_ID,
            scope: GOOGLE_DRIVE_SCOPE,
            callback: async (resp) => {
                if (resp && resp.access_token) {
                    googleAccessToken = resp.access_token;
                    localStorage.setItem('app_gdrive_connected', '1');
                    await Promise.all([fetchGoogleUserInfo(), fetchGoogleStorageInfo()]);
                    renderGdriveModal();
                    showToast('تم ربط حساب جوجل بنجاح ✅');
                    maybeRunAutoBackup();
                } else {
                    showToast('تعذر ربط حساب جوجل ⚠️');
                }
            }
        });
        // لو المستخدم ربط حسابه قبل كده، نحاول نجدد الجلسة بصمت من غير ما نطلب موافقة تانية
        if (localStorage.getItem('app_gdrive_connected') === '1') {
            try { googleTokenClient.requestAccessToken({ prompt: '' }); } catch (e) {}
        }
    }

    function connectGoogleAccount() {
        if (!isGoogleBackupConfigured()) { showToast('ميزة الربط بجوجل درايف لسه محتاجة إعداد Client ID من المطوّر'); return; }
        if (!googleTokenClient) initGoogleBackup();
        if (!googleTokenClient) { showToast('تعذر تحميل خدمة جوجل، تحقق من الاتصال بالإنترنت ⚠️'); return; }
        googleTokenClient.requestAccessToken({ prompt: 'consent' });
    }

    async function fetchGoogleUserInfo() {
        try {
            const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                headers: { Authorization: 'Bearer ' + googleAccessToken }
            });
            const data = await res.json();
            if (data && data.email) { googleUserEmail = data.email; localStorage.setItem('app_gdrive_email', data.email); }
        } catch (e) { /* تجاهل، مش أساسي لعمل النسخ الاحتياطي نفسه */ }
    }

    function formatBytes(bytes) {
        if (!bytes && bytes !== 0) return '—';
        const n = Number(bytes);
        if (n < 1024) return n + ' ب';
        const units = ['ك.ب', 'م.ب', 'ج.ب', 'ت.ب'];
        let val = n / 1024, i = 0;
        while (val >= 1024 && i < units.length - 1) { val /= 1024; i++; }
        return val.toFixed(val >= 10 ? 0 : 1) + ' ' + units[i];
    }

    async function fetchGoogleStorageInfo() {
        try {
            const res = await fetch('https://www.googleapis.com/drive/v3/about?fields=storageQuota', {
                headers: { Authorization: 'Bearer ' + googleAccessToken }
            });
            const data = await res.json();
            if (data && data.storageQuota) googleStorageInfo = data.storageQuota;
        } catch (e) { /* تجاهل */ }
    }

    // بيدوّر على ملف النسخة الاحتياطية الموجود مسبقًا داخل مساحة بيانات التطبيق الخاصة بحساب المستخدم على جوجل درايف
    async function findGDriveBackupFileId() {
        const res = await fetch(
            `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&fields=files(id,name,modifiedTime)&q=name='${GDRIVE_BACKUP_FILENAME}'`,
            { headers: { Authorization: 'Bearer ' + googleAccessToken } }
        );
        const data = await res.json();
        if (data.files && data.files.length > 0) return data.files[0];
        return null;
    }

    async function backupToGoogleDrive(silent) {
        if (!isGoogleBackupConfigured()) { if (!silent) showToast('ميزة الربط بجوجل درايف لسه محتاجة إعداد من المطوّر'); return; }
        if (!googleAccessToken) { if (!silent) { showToast('اربط حسابك في جوجل الأول 🔗'); connectGoogleAccount(); } return; }
        if (!silent) showToast('جاري رفع النسخة الاحتياطية إلى جوجل درايف... ⏳');
        try {
            const bundle = buildDataBundle();
            const existing = await findGDriveBackupFileId();
            const metadata = existing ? { name: GDRIVE_BACKUP_FILENAME } : { name: GDRIVE_BACKUP_FILENAME, parents: ['appDataFolder'] };
            const boundary = 'gdrivebackupboundary';
            const body =
                `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n` +
                `--${boundary}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(bundle)}\r\n--${boundary}--`;
            const url = existing
                ? `https://www.googleapis.com/upload/drive/v3/files/${existing.id}?uploadType=multipart`
                : `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart`;
            const res = await fetch(url, {
                method: existing ? 'PATCH' : 'POST',
                headers: { Authorization: 'Bearer ' + googleAccessToken, 'Content-Type': `multipart/related; boundary=${boundary}` },
                body
            });
            if (!res.ok) throw new Error('upload failed');
            localStorage.setItem('app_gdrive_last_backup', new Date().toISOString());
            if (!silent) showToast('تم رفع النسخة الاحتياطية لجوجل درايف بنجاح ☁️✅');
            renderGdriveModal();
        } catch (e) {
            if (!silent) showToast('فشل رفع النسخة الاحتياطية، حاول تاني ⚠️');
        }
    }

    async function restoreFromGoogleDrive() {
        if (!isGoogleBackupConfigured()) { showToast('ميزة الربط بجوجل درايف لسه محتاجة إعداد من المطوّر'); return; }
        if (!googleAccessToken) { showToast('اربط حسابك في جوجل الأول 🔗'); connectGoogleAccount(); return; }
        if (!confirm('سيتم استبدال كل بياناتك الحالية بالنسخة المحفوظة على جوجل درايف. هل تريد المتابعة؟')) return;
        showToast('جاري استرجاع النسخة الاحتياطية من جوجل درايف... ⏳');
        try {
            const file = await findGDriveBackupFileId();
            if (!file) { showToast('مفيش نسخة احتياطية محفوظة على هذا الحساب ⚠️'); return; }
            const res = await fetch(`https://www.googleapis.com/drive/v3/files/${file.id}?alt=media`, {
                headers: { Authorization: 'Bearer ' + googleAccessToken }
            });
            if (!res.ok) throw new Error('download failed');
            const data = await res.json();
            if (!looksLikeBundle(data)) { showToast('النسخة اللي على درايف مش صالحة ⚠️'); return; }
            if (!replaceGuardOk('drive-restore')) return;
            applyImportedDataBundle(data);
            showToast('تم استرجاع بياناتك بنجاح ✅');
        } catch (e) {
            showToast('فشل استرجاع النسخة الاحتياطية، حاول تاني ⚠️');
        }
    }

    // =============================
    // 6️⃣.1 واجهة نافذة النسخ الاحتياطي (فتح/إغلاق/تحديث العرض)
    // =============================
    function openGdriveBackupModal() {
        document.getElementById('gdriveBackupModal').style.display = 'flex';
        renderGdriveModal();
        if (googleAccessToken) fetchGoogleStorageInfo().then(renderGdriveModal);
    }

    function closeGdriveBackupModal() {
        document.getElementById('gdriveBackupModal').style.display = 'none';
    }

    async function renderGdriveModal() {
        const notConfiguredBanner = document.getElementById('gdriveNotConfiguredBanner');
        const connectArea = document.getElementById('gdriveConnectArea');
        const detailsArea = document.getElementById('gdriveDetailsArea');

        if (!isGoogleBackupConfigured()) {
            notConfiguredBanner.style.display = 'block';
            connectArea.style.display = 'none';
            detailsArea.style.display = 'none';
            return;
        }
        notConfiguredBanner.style.display = 'none';

        if (!googleAccessToken) {
            connectArea.style.display = 'block';
            detailsArea.style.display = 'none';
            return;
        }
        connectArea.style.display = 'none';
        detailsArea.style.display = 'block';

        // النسخ المحلي
        const lastLocal = localStorage.getItem('app_last_local_backup');
        document.getElementById('gdriveLocalBackupInfo').innerText = lastLocal ? new Date(lastLocal).toLocaleString('ar-EG') : 'لم يتم بعد';

        // آخر نسخة احتياطية على جوجل درايف
        const lastCloud = localStorage.getItem('app_gdrive_last_backup');
        document.getElementById('gdriveLastBackupInfo').innerText = lastCloud ? new Date(lastCloud).toLocaleString('ar-EG') : 'أبدًا';

        // الحساب
        const email = googleUserEmail || localStorage.getItem('app_gdrive_email') || '—';
        document.getElementById('gdriveAccountEmail').innerText = email;
        document.getElementById('gdriveAccountIcon').innerText = email && email !== '—' ? email.charAt(0).toUpperCase() : 'G';

        // مساحة التخزين
        const storageEl = document.getElementById('gdriveStorageInfo');
        if (googleStorageInfo && googleStorageInfo.limit) {
            storageEl.innerText = `${formatBytes(googleStorageInfo.usage)} من أصل ${formatBytes(googleStorageInfo.limit)}`;
        } else if (googleStorageInfo) {
            storageEl.innerText = `مستخدم: ${formatBytes(googleStorageInfo.usage)} (مساحة غير محدودة)`;
        } else {
            storageEl.innerText = 'جاري التحميل...';
        }

        // النسخ التلقائي
        const freq = localStorage.getItem('app_gdrive_auto_freq') || 'off';
        const freqSelect = document.getElementById('gdriveAutoFreqSelect');
        if (freqSelect) freqSelect.value = freq;
        const freqLabels = { off: 'متوقف', daily: 'نسخ تلقائي يوميًا', weekly: 'نسخ تلقائي أسبوعيًا', monthly: 'نسخ تلقائي شهريًا' };
        document.getElementById('gdriveAutoBackupSub').innerText = freqLabels[freq] || 'متوقف';
    }

    function onGdriveAutoFreqChange(value) {
        localStorage.setItem('app_gdrive_auto_freq', value);
        renderGdriveModal();
        if (value !== 'off') { showToast('تم تفعيل النسخ الاحتياطي التلقائي ☁️'); maybeRunAutoBackup(); }
        else showToast('تم إيقاف النسخ الاحتياطي التلقائي');
    }

    // بتتنفذ عند تحميل التطبيق (لو متصل بالفعل) عشان تاخد نسخة تلقائية لو الوقت المحدد وصل
    function maybeRunAutoBackup() {
        if (!googleAccessToken) return;
        const freq = localStorage.getItem('app_gdrive_auto_freq') || 'off';
        if (freq === 'off') return;
        const last = localStorage.getItem('app_gdrive_last_backup');
        const lastMs = last ? new Date(last).getTime() : 0;
        const now = Date.now();
        const intervals = { daily: 86400000, weekly: 7 * 86400000, monthly: 30 * 86400000 };
        const dueInterval = intervals[freq];
        if (dueInterval && (now - lastMs) >= dueInterval) {
            backupToGoogleDrive(true);
        }
    }

    // =============================
    // 11. دعم تثبيت التطبيق (PWA)
    // =============================
    function initPwaSupport() {
        if ('serviceWorker' in navigator) {
            const regSW = () => navigator.serviceWorker.register('sw.js').catch(() => {
                // متوقع لو الملف بيتفتح مباشرة (file://) أو sw.js مش موجود بجانب الصفحة
            });
            if (document.readyState === 'complete') regSW();
            else window.addEventListener('load', regSW);
        }
        window.addEventListener('beforeinstallprompt', (e) => {
            e.preventDefault();
            deferredInstallPrompt = e;
            const btn = document.getElementById('installAppBtn');
            const hint = document.getElementById('pwaFallbackHint');
            if (btn) btn.style.display = 'flex';
            if (hint) hint.style.display = 'none';
        });
        window.addEventListener('appinstalled', () => {
            showToast('تم تثبيت التطبيق بنجاح 🎉');
            const btn = document.getElementById('installAppBtn');
            if (btn) btn.style.display = 'none';
        });
    }

    function installApp() {
        if (!deferredInstallPrompt) {
            showToast('التثبيت غير متاح الآن، جرب قائمة المتصفح ⋮ ← إضافة إلى الشاشة الرئيسية');
            return;
        }
        deferredInstallPrompt.prompt();
        deferredInstallPrompt.userChoice.finally(() => { deferredInstallPrompt = null; });
    }

