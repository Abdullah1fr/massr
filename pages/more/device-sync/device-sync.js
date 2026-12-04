/* pages/more/device-sync/device-sync.js — 4️⃣ مزامنة الأجهزة عبر QR (اتصال مباشر Peer-to-Peer بدون رفع البيانات لأي سيرفر) مؤمّنة برمز سري (PIN) عشوائي  */
// =============================
    // 4️⃣ مزامنة الأجهزة عبر QR (اتصال مباشر Peer-to-Peer بدون رفع البيانات لأي سيرفر)
    // مؤمّنة برمز سري (PIN) عشوائي + صلاحية محدودة بالوقت + تشفير AES-GCM من طرف لطرف
    // =============================
    let syncPeer = null;
    let syncConnection = null;
    let syncIsHost = true;
    let syncPin = null;
    let syncPeerCode = null;
    let syncAuthenticated = false;
    let syncExpiryTimer = null;
    const SYNC_CODE_TTL_MS = 120000; // الكود صالح لمدة دقيقتين بس، وبعدها بيتجدد تلقائيًا

    function generateSyncPin() {
        const arr = new Uint32Array(1);
        crypto.getRandomValues(arr);
        return String(arr[0] % 1000000).padStart(6, '0');
    }

    // اشتقاق مفتاح تشفير من الكود + الرمز السري (معروفين للطرفين بس، ومش بيتبعتوا لأي سيرفر)
    async function deriveSyncKey(secretStr) {
        if (!window.crypto || !crypto.subtle) return null;
        const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secretStr));
        return crypto.subtle.importKey('raw', hash, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
    }
    async function encryptSyncPayload(key, obj) {
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const data = new TextEncoder().encode(JSON.stringify(obj));
        const cipherBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, data);
        return { iv: Array.from(iv), data: Array.from(new Uint8Array(cipherBuf)) };
    }
    async function decryptSyncPayload(key, packet) {
        const iv = new Uint8Array(packet.iv);
        const cipherBuf = new Uint8Array(packet.data).buffer;
        const plainBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipherBuf);
        return JSON.parse(new TextDecoder().decode(plainBuf));
    }

    function openSyncModal() {
        const modal = document.getElementById('syncModal');
        if (!modal) return;
        modal.style.display = 'flex';
        switchSyncTab('show');
        startSyncHost();
    }

    function closeSyncModal() {
        syncWatchdog(false); syncProg('off'); syncDone = false; syncGot = false;
        const modal = document.getElementById('syncModal');
        if (modal) modal.style.display = 'none';
        stopSyncCamera();
        teardownSyncPeer();
    }

    function switchSyncTab(which) {
        document.getElementById('syncTabBtn-show').classList.toggle('active', which === 'show');
        document.getElementById('syncTabBtn-scan').classList.toggle('active', which === 'scan');
        document.getElementById('syncPanel-show').classList.toggle('active', which === 'show');
        document.getElementById('syncPanel-scan').classList.toggle('active', which === 'scan');
        if (which !== 'scan') stopSyncCamera();
    }

    function teardownSyncPeer() {
        if (syncExpiryTimer) { clearTimeout(syncExpiryTimer); syncExpiryTimer = null; }
        if (syncConnection) { try { syncConnection.close(); } catch (e) {} syncConnection = null; }
        if (syncPeer) { try { syncPeer.destroy(); } catch (e) {} syncPeer = null; }
        syncAuthenticated = false;
        syncPin = null;
        syncPeerCode = null;
    }

    // الجهاز اللي بيعرض الكود: بينشئ Peer جديد + رمز سري عشوائي، يعرضهم كـ QR ونص، ويستنى اتصال من الجهاز التاني
    // الكود صالح لمدة محدودة بس، وأي محاولة اتصال بالرمز السري الغلط بترفض فورًا
    function startSyncHost() {
        if (typeof Peer === 'undefined') {
            document.getElementById('syncQrBox').innerHTML = `<span style="color:#900; font-size:0.78rem; padding:10px;">تعذر تحميل مكتبة الاتصال، تحقق من الاتصال بالإنترنت</span>`;
            return;
        }
        teardownSyncPeer();
        syncIsHost = true;
        syncPin = generateSyncPin();
        document.getElementById('syncShowStatus').innerText = 'جاري إنشاء كود الاتصال...';
        document.getElementById('syncCodeText').innerText = '—';

        syncPeer = new Peer();
        syncPeer.on('open', (id) => {
            syncPeerCode = id;
            const combined = id + '~' + syncPin;
            document.getElementById('syncCodeText').innerText = combined;
            const qrBox = document.getElementById('syncQrBox');
            qrBox.innerHTML = '';
            if (typeof QRCode !== 'undefined') {
                new QRCode(qrBox, { text: combined, width: 180, height: 180 });
            } else {
                qrBox.innerHTML = `<span style="color:#333; font-size:0.75rem;">مكتبة QR غير متاحة، استخدم الكود النصي تحت</span>`;
            }
            document.getElementById('syncShowStatus').innerText = 'في انتظار اتصال الجهاز التاني... (الكود صالح لمدة دقيقتين)';
            syncExpiryTimer = setTimeout(() => {
                if (!syncAuthenticated) {
                    showToast('انتهت صلاحية الكود، جاري إنشاء كود جديد 🔄');
                    startSyncHost();
                }
            }, SYNC_CODE_TTL_MS);
        });

        syncPeer.on('connection', (conn) => {
            syncConnection = conn;
            document.getElementById('syncShowStatus').innerText = '🔗 جهاز اتصل! في انتظار تأكيد الرمز السري...';
            wireSyncConnection(conn);
        });

        syncPeer.on('error', () => {
            document.getElementById('syncShowStatus').innerText = 'حدث خطأ في الاتصال، حاول مرة أخرى ⚠️';
        });
    }

    // الجهاز اللي بيدخل الكود (يدويًا أو عبر مسح الكاميرا): بيتصل بمعرّف الجهاز الأول ثم يثبت الرمز السري
    function startSyncConnection() {
        const codeInput = document.getElementById('syncManualCode');
        const raw = (codeInput.value || '').trim();
        if (!raw) { showToast('اكتب الكود الأول ✍️'); return; }
        const parts = raw.split('~');
        const code = (parts[0] || '').trim();
        const pin = (parts[1] || '').trim();
        if (!code || !pin) {
            document.getElementById('syncScanStatus').innerText = 'الكود ناقص، امسحه بالكاميرا أو انسخه كامل بالرمز السري ⚠️';
            return;
        }
        if (typeof Peer === 'undefined') {
            document.getElementById('syncScanStatus').innerText = 'تعذر تحميل مكتبة الاتصال ⚠️';
            return;
        }
        teardownSyncPeer();
        syncIsHost = false;
        syncPin = pin;
        syncPeerCode = code;
        syncProg('busy', 'جاري الاتصال بالجهاز التاني...'); syncWatchdog(true);

        syncPeer = new Peer();
        syncPeer.on('open', () => {
            const conn = syncPeer.connect(code, { reliable: true });
            syncConnection = conn;
            wireSyncConnection(conn);
        });

        syncPeer.on('error', () => {
            syncFail('تعذر الاتصال، تأكد من الكود وحاول تاني ⚠️');
        });
    }

    /* شريط تقدّم النقل (تحت رسالة الحالة): busy = شريط متحرك، done = ممتلئ أخضر، off = مخفي */
    function syncProg(state, text) {
        if (!document.getElementById('syncProgCss')) {
            const st = document.createElement('style'); st.id = 'syncProgCss';
            st.textContent = '.sync-prog{height:6px;border-radius:4px;background:var(--card-border,#d9deea);overflow:hidden;margin:10px auto 0;max-width:260px;position:relative}.sync-prog i{position:absolute;top:0;bottom:0;width:40%;border-radius:4px;background:var(--accent,#1b8a5a);animation:syncPrg 1.1s ease-in-out infinite}.sync-prog.done i{width:100%;animation:none;left:0}@keyframes syncPrg{0%{left:-40%}100%{left:100%}}@media (prefers-reduced-motion:reduce){.sync-prog i{animation:none;width:100%;opacity:.6}}';
            document.head.appendChild(st);
        }
        ['syncShowStatus', 'syncScanStatus'].forEach(id => {
            const el = document.getElementById(id); if (!el) return;
            let pr = document.getElementById(id + 'Prog');
            if (!pr) { if (state === 'off') return; pr = document.createElement('div'); pr.id = id + 'Prog'; pr.innerHTML = '<i></i>'; el.parentNode.insertBefore(pr, el); }
            pr.className = 'sync-prog ' + state; pr.style.display = state === 'off' ? 'none' : 'block';
        });
        if (text) setSyncStatusText(text);
    }
    let syncWatch = null;
    function syncWatchdog(on) {
        if (syncWatch) { clearTimeout(syncWatch); syncWatch = null; }
        if (on) syncWatch = setTimeout(() => { syncProg('off'); stopSyncCamera(); setSyncStatusText('النقل واخد وقت طويل ومفيش بيانات وصلت ⚠️ تأكد إن الجهازين على نت وإن التطبيق مفتوح على الاتنين، وجرّب كود جديد'); }, 120000);
    }
    function syncFail(text) { syncWatchdog(false); syncProg('off'); stopSyncCamera(); setSyncStatusText(text); }
    function setSyncStatusText(text) {
        const el = syncIsHost ? document.getElementById('syncShowStatus') : document.getElementById('syncScanStatus');
        if (el) el.innerText = text;
    }

    // بيربط أحداث الاستقبال/الإرسال على أي اتصال (سواء إحنا اللي عرضنا الكود أو اللي دخّلناه)
    function wireSyncConnection(conn) {
        conn.on('open', () => {
            if (syncExpiryTimer) { clearTimeout(syncExpiryTimer); syncExpiryTimer = null; }
            if (!syncIsHost) {
                // الجهاز اللي دخّل الكود هو اللي بيبدأ بإثبات الرمز السري للمضيف
                conn.send({ type: 'auth', pin: syncPin });
                syncProg('busy', '🔐 اتصلنا، جاري التحقق من الرمز السري...');
            }
        });
        conn.on('data', (msg) => { handleSyncMessage(conn, msg); });
        conn.on('error', () => { syncFail('حدث خطأ أثناء نقل البيانات ⚠️'); });
        conn.on('close', () => { const md = document.getElementById('syncModal'); if (!syncDone && !syncGot && md && md.style.display !== 'none') syncFail('الاتصال اتقطع قبل ما النقل يخلص ⚠️ جرّب تاني بكود جديد'); });
    }

    async function sendSyncData(conn) {
      try {
        const bundle = buildDataBundle();
        try { bundle.__acct = await acctFpGlobal(); } catch (e) { bundle.__acct = ''; } /* (39) بصمة حساب المرسل: الطرف التاني يقارنها بحسابه */
        const key = await deriveSyncKey(syncPeerCode + '::' + syncPin);
        if (key) {
            const payload = await encryptSyncPayload(key, bundle);
            conn.send({ type: 'sync-data', payload, encrypted: true });
        } else {
            conn.send({ type: 'sync-data', payload: bundle, encrypted: false });
        }
        syncProg('busy', '📤 اتبعتت بياناتك، مستنيين بيانات الجهاز التاني...');
      } catch (e) { syncFail('تعذّر إرسال البيانات ⚠️ (ممكن حجم البيانات كبير). جرّب تاني'); }
    }

    async function handleSyncMessage(conn, msg) {
        if (!msg || !msg.type) return;
        if (msg.type === 'auth') {
            // إحنا المضيف: بنتحقق إن الرمز السري اللي بعته الجهاز التاني مطابق
            if (msg.pin === syncPin) {
                syncAuthenticated = true;
                conn.send({ type: 'auth-ok' });
                syncProg('busy', '✅ تم التحقق من الهوية، جاري تجهيز وإرسال بياناتك...'); syncWatchdog(true);
                await sendSyncData(conn);
            } else {
                conn.send({ type: 'auth-fail' });
                syncFail('⚠️ محاولة اتصال برمز سري خاطئ تم رفضها');
                setTimeout(() => { try { conn.close(); } catch (e) {} }, 300);
            }
            return;
        }
        if (msg.type === 'auth-ok') {
            syncAuthenticated = true;
            syncProg('busy', '✅ تم التحقق من الهوية، جاري تجهيز وإرسال بياناتك...'); syncWatchdog(true);
            await sendSyncData(conn);
            return;
        }
        if (msg.type === 'auth-fail') {
            syncFail('❌ الرمز السري غير صحيح، تأكد من الكود وحاول تاني');
            return;
        }
        if (msg.type === 'sync-data') {
            if (!syncAuthenticated) return; // تجاهل أي بيانات وصلت قبل إثبات الهوية
            syncGot = true;
            syncProg('busy', '📥 وصلت بيانات الجهاز التاني، جاري فك التشفير...'); syncWatchdog(true);
            try {
                let payload = msg.payload;
                if (msg.encrypted) {
                    const key = await deriveSyncKey(syncPeerCode + '::' + syncPin);
                    payload = await decryptSyncPayload(key, payload);
                }
                handleIncomingSyncData(payload);
            } catch (e) {
                syncFail('تعذر فك تشفير البيانات المستلمة ⚠️');
            }
            return;
        }
    }

    let syncApplied = false, syncDone = false, syncGot = false;
    async function handleIncomingSyncData(data) {
        if (syncApplied) return; // نطبّق مرة واحدة فقط لكل جلسة اتصال
        syncApplied = true;
        try {
            if (!looksLikeBundle(data)) { showToast('البيانات المستلمة مش صالحة ⚠️'); closeSyncModal(); return; }
            /* (39) نقل بين حسابين: مسموح مع تحذير صريح (النقل هو الطريقة المقصودة بين حسابين مختلفين). نفس الحساب بيتزامن لوحده */
            const mine = await acctFpGlobal();
            const theirs = (typeof data.__acct === 'string') ? data.__acct : '';
            let note = '';
            if (mine && theirs && theirs !== mine) note = '\n\n⚠️ الجهاز التاني مسجّل بحساب مختلف عن حسابك. بياناتك الحالية هتتبدّل ببياناته.';
            else if (mine && !theirs) note = '\n\n⚠️ مش قادرين نتأكد الجهاز التاني على أنهي حساب (غالبًا مش مسجّل دخول أو نسخته قديمة).';
            const proceed = confirm('استلمنا بيانات من الجهاز التاني. سيتم استبدال بياناتك الحالية (المهام، الملاحظات، الإحصائيات) بها. هنحفظ نسخة احتياطية من بياناتك الحالية الأول، وتقدر ترجعلها من الإعدادات.' + note + '\n\nهل تريد المتابعة؟');
            if (!proceed) {
                showToast('تم إلغاء النقل');
                closeSyncModal();
                return;
            }
            if (!replaceGuardOk('qr-transfer')) { showToast('تم إلغاء النقل'); closeSyncModal(); return; }
            syncProg('busy', '⏳ جاري تبديل البيانات على الجهاز...');
            await new Promise(r => setTimeout(r, 60));
            applyImportedDataBundle(data);
            syncDone = true; syncWatchdog(false); syncProg('done', '✅ تم نقل البيانات بنجاح');
            showToast('تم نقل البيانات بنجاح ✅');
            setTimeout(closeSyncModal, 1400);
        } catch (e) {
            try { showToast('تعذّر تطبيق البيانات المستلمة ⚠️'); closeSyncModal(); } catch (x) { }
        } finally {
            syncApplied = false;
        }
    }

    // =============================
    // 4️⃣.1 مسح كود المزامنة بالكاميرا (jsQR)
    // =============================
    let syncCameraStream = null;
    let syncCameraRAF = null;

    // لو jsQR اتحمّلت من الـ <script> tag العادي في أول الصفحة، هتبقى موجودة على طول.
    // الدالة دي بتتعامل مع حالة إن المصدر الأساسي فشل (مشكلة شبكة/CDN محجوب)، فبتجرب
    // مصادر بديلة واحد ورا التاني قبل ما تستسلم فعلًا وتوريّ رسالة خطأ للمستخدم.
    let jsQRLoadingPromise = null;
    function ensureJsQRLoaded() {
        if (typeof jsQR !== 'undefined') return Promise.resolve(true);
        if (jsQRLoadingPromise) return jsQRLoadingPromise;

        const fallbackSources = [
            'jsQR.min.js',
            'lib/jsQR.min.js',
            'https://cdnjs.cloudflare.com/ajax/libs/jsqr/1.4.0/jsQR.js',
            'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js',
            'https://unpkg.com/jsqr@1.4.0/dist/jsQR.js'
        ];

        const tryLoad = (index) => new Promise((resolve) => {
            if (index >= fallbackSources.length) { resolve(false); return; }
            const script = document.createElement('script');
            script.src = fallbackSources[index];
            const timeoutId = setTimeout(() => { script.remove(); tryLoad(index + 1).then(resolve); }, 8000);
            script.onload = () => {
                clearTimeout(timeoutId);
                if (typeof jsQR !== 'undefined') resolve(true);
                else tryLoad(index + 1).then(resolve);
            };
            script.onerror = () => {
                clearTimeout(timeoutId);
                script.remove();
                tryLoad(index + 1).then(resolve);
            };
            document.head.appendChild(script);
        });

        jsQRLoadingPromise = tryLoad(0).finally(() => { jsQRLoadingPromise = null; });
        return jsQRLoadingPromise;
    }

    async function toggleSyncCamera() {
        const wrap = document.getElementById('syncCameraWrap');
        if (wrap.classList.contains('active')) { stopSyncCamera(); return; }
        if (typeof jsQR === 'undefined') {
            showToast('بنحاول نحمّل مكتبة قراءة الكود... ⏳');
            const loaded = await ensureJsQRLoaded();
            if (!loaded) {
                showToast('تعذر تحميل مكتبة قراءة الكود، تأكد من اتصالك بالإنترنت وحاول تاني ⚠️');
                return;
            }
        }
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            showToast('الكاميرا غير مدعومة على هذا المتصفح ⚠️');
            return;
        }

        // جوه تطبيق الأندرويد، لازم إذن الكاميرا الحقيقي من النظام قبل ما نجرب نفتحها،
        // وإلا الطلب هيترفض تلقائيًا من غير ما تظهر أي نافذة أصلًا
        if (window.AndroidNative && typeof AndroidNative.hasCameraPermission === 'function') {
            if (!AndroidNative.hasCameraPermission()) {
                window.onAndroidCameraPermissionResult = function (granted) {
                    if (granted) {
                        showToast('تم منح إذن الكاميرا، دوس تاني على "فتح الكاميرا" 📷');
                    } else {
                        showToast('محتاجين إذن الكاميرا عشان تقدر تمسح الكود 📷⚠️');
                    }
                };
                AndroidNative.requestCameraPermission();
                return;
            }
        }

        try {
            syncCameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        } catch (e) {
            showToast('تعذر الوصول للكاميرا، تحقق من إذن الكاميرا 📷⚠️');
            return;
        }
        const video = document.getElementById('syncCameraVideo');
        video.srcObject = syncCameraStream;
        wrap.classList.add('active');
        const btn = document.getElementById('syncCameraToggleBtn');
        if (btn) btn.innerText = '⏹️ إيقاف الكاميرا';
        video.onloadedmetadata = () => { video.play(); scanSyncCameraFrame(); };
    }

    function stopSyncCamera() {
        if (syncCameraRAF) cancelAnimationFrame(syncCameraRAF);
        syncCameraRAF = null;
        if (syncCameraStream) { try { syncCameraStream.getTracks().forEach(t => t.stop()); } catch (e) {} syncCameraStream = null; }
        const wrap = document.getElementById('syncCameraWrap');
        if (wrap) wrap.classList.remove('active');
        // بنمسح srcObject نفسه (مش بس بنوقف الـ tracks) عشان عنصر الفيديو ميفضلش شايل
        // مرجع لستريم كاميرا سابق حتى بعد إيقافه — ده اللي كان بيخلي html2canvas يعتبره
        // "ملوّث" أمنيًا (tainted) في أي محاولة تصوير/تصدير بعد كده لحد ما تعمل Refresh كامل
        const video = document.getElementById('syncCameraVideo');
        if (video) { try { video.pause(); } catch (e) {} video.srcObject = null; }
        const btn = document.getElementById('syncCameraToggleBtn');
        if (btn) btn.innerText = '📷 فتح الكاميرا ومسح الكود';
    }

    function scanSyncCameraFrame() {
        const video = document.getElementById('syncCameraVideo');
        const canvas = document.getElementById('syncCameraCanvas');
        if (!video || !syncCameraStream) return;
        if (video.readyState !== video.HAVE_ENOUGH_DATA) {
            syncCameraRAF = requestAnimationFrame(scanSyncCameraFrame);
            return;
        }
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height);
        if (code && code.data) {
            document.getElementById('syncManualCode').value = code.data;
            /* الكاميرا بتفضل مفتوحة (زي واتساب) لحد ما النقل يخلص أو يفشل، بنوقف قراءة الكود بس */
            if (syncCameraRAF) cancelAnimationFrame(syncCameraRAF); syncCameraRAF = null;
            syncDone = false;
            showToast('تم مسح الكود ✅');
            startSyncConnection();
            return;
        }
        syncCameraRAF = requestAnimationFrame(scanSyncCameraFrame);
    }

    