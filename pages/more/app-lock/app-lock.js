/* pages/more/app-lock/app-lock.js — 5️⃣ قفل التطبيق بكلمة مرور (يشتغل محليًا بالكامل، كلمة المرور بتتخزن كـ Hash مش نص صريح) */
// =============================
    // 5️⃣ قفل التطبيق بكلمة مرور (يشتغل محليًا بالكامل، كلمة المرور بتتخزن كـ Hash مش نص صريح)
    // =============================
    async function sha256Hex(str) {
        const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
        return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    }

    function randomSalt() {
        const arr = new Uint8Array(16);
        crypto.getRandomValues(arr);
        return Array.from(arr).map(b => b.toString(16).padStart(2, '0')).join('');
    }

    function isAppLockEnabled() { return !!localStorage.getItem('app_lock_hash'); }

    // بيتنفذ فورًا عند تحميل السكربت، قبل ما نستنى حدث onload، عشان نغطي الشاشة بسرعة لو القفل مفعل.
    // مهم: WebAuthn لا يعمل من content:// أو file://؛ لذلك لو الملف مفتوح محليًا
    // هنمنع القفل من إنه يعلق، ونظهر كلمة المرور/زر البصمة فقط لما تكون البصمة مدعومة فعلًا.
    async function checkAppLock() {
        const passwordEnabled = isAppLockEnabled();
        const bioEnabled = isBiometricLockEnabled();
        if (!(passwordEnabled || bioEnabled) || sessionStorage.getItem('app_unlocked')) return;

        const screenEl = document.getElementById('appLockScreen');
        if (screenEl) screenEl.classList.add('show');

        const bioBtn = document.getElementById('appLockBiometricBtn');
        const passArea = document.getElementById('appLockPasswordArea');
        const errorEl = document.getElementById('appLockError');
        if (bioBtn) bioBtn.style.display = bioEnabled ? 'block' : 'none';
        if (passArea) passArea.style.display = passwordEnabled ? 'block' : 'none';

        if (bioEnabled) {
            // Android WebView الأصلي: يطلب البصمة من النظام مباشرة.
            if (window.AndroidNative && typeof AndroidNative.authenticateWithBiometric === 'function') {
                triggerBiometricUnlock(true);
                return;
            }

            // المتصفح: لازم HTTPS/PWA. content://download وfile:// لا يمكنهما استخدام WebAuthn.
            if (!isWebAuthnSupported() || !isSecureBiometricContext()) {
                if (bioBtn) bioBtn.style.display = 'none';
                if (passwordEnabled) {
                    if (errorEl) errorEl.innerText = 'الفتح بالبصمة يحتاج تشغيل التطبيق من رابط HTTPS، استخدم كلمة المرور هنا 🔐';
                    setTimeout(() => { const inp = document.getElementById('appLockInput'); if (inp) inp.focus(); }, 250);
                } else {
                    // لا نقفل المستخدم داخل شاشة لا يمكن فتحها.
                    _disableBiometricAfterUnavailable();
                }
                return;
            }

            await checkWebAuthnPlatformAvailable();
            if (!isBiometricHardwareAvailable()) {
                if (passwordEnabled) {
                    if (bioBtn) bioBtn.style.display = 'none';
                    if (errorEl) errorEl.innerText = 'البصمة غير متاحة على هذا الجهاز، استخدم كلمة المرور 🔐';
                    setTimeout(() => { const inp = document.getElementById('appLockInput'); if (inp) inp.focus(); }, 250);
                } else {
                    _disableBiometricAfterUnavailable();
                }
                return;
            }

            // نحاول تلقائيًا، لكن بعض المتصفحات تشترط ضغطة من المستخدم.
            // لذلك زر البصمة يظل ظاهرًا، وأول ضغطة عليه تعيد المحاولة بشكل موثوق.
            triggerBiometricUnlock(true);
        } else if (passwordEnabled) {
            setTimeout(() => { const inp = document.getElementById('appLockInput'); if (inp) inp.focus(); }, 250);
        }
    }

    // =============================
    // قفل ببصمة الإصبع
    // جوه تطبيق الأندرويد: بيتحقق فعليًا من نظام الأندرويد نفسه عن طريق AndroidNative.
    // على الويب (متصفح عادي أو PWA مثبّت): بنستخدم WebAuthn، اللي بيفتح نفس بروبمت
    // البصمة/الوجه/القفل الحقيقي بتاع نظام الجهاز (أندرويد كروم، ويندوز هيلو، تتش آي دي).
    // في الحالتين مفيش أي بيانات بصمة بتتخزن أو تتشاف من جوه التطبيق خالص — التحقق كله
    // بيتم جوه نظام التشغيل، وإحنا بس بنستلم "نجح" أو "فشل".
    // =============================

    function _b64urlToBuffer(b64url) {
        const pad = '='.repeat((4 - b64url.length % 4) % 4);
        const b64 = (b64url + pad).replace(/-/g, '+').replace(/_/g, '/');
        const raw = atob(b64);
        const arr = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
        return arr.buffer;
    }
    function _bufferToB64url(buf) {
        const bytes = new Uint8Array(buf);
        let str = '';
        for (let i = 0; i < bytes.length; i++) str += String.fromCharCode(bytes[i]);
        return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }

    // WebAuthn يحتاج Secure Context (HTTPS أو localhost). فتح HTML من content:// أو file://
    // لا يسمح بمصادق الجهاز حتى لو الجهاز نفسه فيه بصمة.
    function isSecureBiometricContext() {
        try {
            const proto = String(location.protocol || '').toLowerCase();
            return window.isSecureContext === true && (proto === 'https:' || proto === 'http:' && location.hostname === 'localhost');
        } catch (e) { return false; }
    }

    // متاح بس لو المتصفح بيدعم WebAuthn أصلًا
    function isWebAuthnSupported() {
        return !!(window.PublicKeyCredential && navigator.credentials &&
            navigator.credentials.create && navigator.credentials.get);
    }

    // null = لسه معملناش الفحص، true/false = نتيجة آخر فحص فعلي للجهاز (async)
    let _webAuthnHwAvailable = null;
    async function checkWebAuthnPlatformAvailable() {
        if (!isWebAuthnSupported()) { _webAuthnHwAvailable = false; return false; }
        try {
            _webAuthnHwAvailable = !!(await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
        } catch (e) { _webAuthnHwAvailable = false; }
        return _webAuthnHwAvailable;
    }

    function isBiometricHardwareAvailable() {
        try {
            if (window.AndroidNative && typeof AndroidNative.isBiometricAvailable === 'function') {
                return !!AndroidNative.isBiometricAvailable();
            }
        } catch (e) { /* تجاهل */ }
        return _webAuthnHwAvailable === true;
    }

    function isBiometricLockEnabled() { return localStorage.getItem('app_lock_biometric_enabled') === '1'; }

    // بيرجع true لو فيه أي طريقة بصمة متاحة أصلًا (AndroidNative جوه التطبيق، أو WebAuthn
    // على المتصفح) — بغض النظر عن وجود مستشعر فعلي على الجهاز من عدمه، ده بس بيتأكد إن
    // الميزة نفسها متاحة قبل ما نوري المستخدم أي حاجة عنها
    function isBiometricBridgeImplemented() {
        try {
            if (window.AndroidNative &&
                typeof AndroidNative.isBiometricAvailable === 'function' &&
                typeof AndroidNative.authenticateWithBiometric === 'function') return true;
        } catch (e) { /* تجاهل */ }
        return isWebAuthnSupported();
    }

    // بيتنفذ كل ما نفتح الإعدادات — لو مفيش أي طريقة بصمة متاحة أصلًا، بنخفي القسم كله
    // بدل ما نوري توجل هيفشل دايمًا ويدي رسالة مضللة
    async function initBiometricLockSettingsUI() {
        const section = document.getElementById('biometricLockSettingsSection');
        const toggle = document.getElementById('biometricLockToggle');
        if (!section || !toggle) return;
        if (!isBiometricBridgeImplemented()) {
            section.style.display = 'none';
            if (isBiometricLockEnabled()) localStorage.removeItem('app_lock_biometric_enabled');
            return;
        }
        section.style.display = '';
        toggle.checked = isBiometricLockEnabled();
        if (!window.AndroidNative) {
            // فحص الجهاز على الويب async — أول ما يخلص، بنحدّث الحالة فعليًا
            await checkWebAuthnPlatformAvailable();
            if (!isBiometricHardwareAvailable() && isBiometricLockEnabled()) {
                localStorage.removeItem('app_lock_biometric_enabled');
                toggle.checked = false;
            }
        } else if (!isBiometricHardwareAvailable() && isBiometricLockEnabled()) {
            localStorage.removeItem('app_lock_biometric_enabled');
            toggle.checked = false;
        }
    }

    async function onBiometricLockToggleChange(checked) {
        const toggle = document.getElementById('biometricLockToggle');
        if (!checked) {
            localStorage.removeItem('app_lock_biometric_enabled');
            localStorage.removeItem('webauthn_cred_id');
            showToast('اتلغى الفتح بالبصمة');
            return;
        }

        if (window.AndroidNative && typeof AndroidNative.authenticateWithBiometric === 'function') {
            if (!isBiometricHardwareAvailable()) {
                showToast('جهازك لا يحتوي على مستشعر بصمة ⚠️');
                if (toggle) toggle.checked = false;
                return;
            }
            // بنتأكد فعليًا إن المستخدم قادر يتحقق ببصمته قبل ما نفعّل القفل
            window.onAndroidBiometricSetupResult = function (success, unavailable) {
                if (success) {
                    localStorage.setItem('app_lock_biometric_enabled', '1');
                    showToast('اتفعّل الفتح بالبصمة 🔓');
                } else {
                    if (toggle) toggle.checked = false;
                    showToast(unavailable ? 'جهازك لا يحتوي على مستشعر بصمة ⚠️' : 'محصلش تحقق من البصمة ❌');
                }
            };
            AndroidNative.authenticateWithBiometric('setup');
            return;
        }

        // مسار الويب: WebAuthn يعمل فقط من HTTPS/PWA أو localhost.
        if (!isWebAuthnSupported() || !isSecureBiometricContext()) {
            showToast('البصمة تحتاج تشغيل التطبيق من رابط HTTPS أو كتطبيق PWA مثبت ⚠️');
            if (toggle) toggle.checked = false;
            return;
        }
        if (!isWebAuthnSupported()) {
            showToast('البصمة مش مدعومة على المتصفح ده ⚠️');
            if (toggle) toggle.checked = false;
            return;
        }
        const hwOk = await checkWebAuthnPlatformAvailable();
        if (!hwOk) {
            showToast('جهازك لا يحتوي على مستشعر بصمة ⚠️');
            if (toggle) toggle.checked = false;
            return;
        }
        try {
            const userId = new Uint8Array(16);
            crypto.getRandomValues(userId);
            const challenge = new Uint8Array(32);
            crypto.getRandomValues(challenge);
            const cred = await navigator.credentials.create({
                publicKey: {
                    challenge,
                    rp: { name: 'منصة الإنتاجية المتقدمة' },
                    user: { id: userId, name: 'app-lock', displayName: 'قفل التطبيق' },
                    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
                    authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' },
                    timeout: 60000,
                    attestation: 'none'
                }
            });
            localStorage.setItem('webauthn_cred_id', _bufferToB64url(cred.rawId));
            localStorage.setItem('app_lock_biometric_enabled', '1');
            showToast('اتفعّل الفتح بالبصمة 🔓');
        } catch (e) {
            if (toggle) toggle.checked = false;
            showToast(e && e.name === 'NotAllowedError' ? 'محصلش تحقق من البصمة ❌' : 'تعذّر تفعيل البصمة ⚠️');
        }
    }

    // auto = true يعني الاستدعاء بقى تلقائي لحظة ظهور شاشة القفل (مش المستخدم دوس زرار بنفسه)
    async function triggerBiometricUnlock(auto) {
        if (window.AndroidNative && typeof AndroidNative.authenticateWithBiometric === 'function') {
            window.onAndroidBiometricResult = function (success, unavailable) {
                if (success) {
                    sessionStorage.setItem('app_unlocked', '1');
                    const s = document.getElementById('appLockScreen');
                    if (s) s.classList.remove('show');
                    return;
                }
                if (unavailable) {
                    _disableBiometricAfterUnavailable();
                    return;
                }
                if (!auto) {
                    const errorEl = document.getElementById('appLockError');
                    if (errorEl) errorEl.innerText = 'محصلش تحقق من البصمة ❌';
                }
                // في المحاولة التلقائية لو المستخدم لغى الـ prompt، بنسيبه في شاشة القفل يجرب
                // تاني بالزرار أو يستخدم كلمة المرور لو مفعّلة
            };
            AndroidNative.authenticateWithBiometric('unlock');
            return;
        }

        // مسار الويب (WebAuthn)
        if (!isWebAuthnSupported() || !isSecureBiometricContext()) {
            if (auto) {
                const errorEl = document.getElementById('appLockError');
                if (errorEl) errorEl.innerText = 'الفتح بالبصمة يحتاج تشغيل التطبيق من HTTPS، استخدم كلمة المرور 🔐';
            }
            if (isAppLockEnabled()) {
                const passArea = document.getElementById('appLockPasswordArea');
                if (passArea) passArea.style.display = 'block';
            } else {
                _disableBiometricAfterUnavailable();
            }
            return;
        }
        const credId = localStorage.getItem('webauthn_cred_id');
        if (!credId) { _disableBiometricAfterUnavailable(); return; }
        try {
            const challenge = new Uint8Array(32);
            crypto.getRandomValues(challenge);
            const assertion = await navigator.credentials.get({
                publicKey: {
                    challenge,
                    allowCredentials: [{ id: _b64urlToBuffer(credId), type: 'public-key' }],
                    userVerification: 'required',
                    timeout: 60000
                }
            });
            if (assertion) {
                sessionStorage.setItem('app_unlocked', '1');
                const s = document.getElementById('appLockScreen');
                if (s) s.classList.remove('show');
            }
        } catch (e) {
            if (e && (e.name === 'InvalidStateError' || e.name === 'NotSupportedError' || e.name === 'SecurityError')) {
                if (isAppLockEnabled()) {
                    localStorage.removeItem('app_lock_biometric_enabled');
                    localStorage.removeItem('webauthn_cred_id');
                    const b = document.getElementById('appLockBiometricBtn');
                    if (b) b.style.display = 'none';
                    const p = document.getElementById('appLockPasswordArea');
                    if (p) p.style.display = 'block';
                    const er = document.getElementById('appLockError');
                    if (er) er.innerText = 'تعذر تشغيل البصمة هنا، استخدم كلمة المرور 🔐';
                } else {
                    _disableBiometricAfterUnavailable();
                }
                return;
            }
            if (!auto) {
                const errorEl = document.getElementById('appLockError');
                if (errorEl) errorEl.innerText = 'محصلش تحقق من البصمة ❌';
            }
            // لو المستخدم لغى الـ prompt (NotAllowedError) في محاولة تلقائية، بنسيبه يجرب
            // تاني بالزرار أو يستخدم كلمة المرور لو مفعّلة
        }
    }

    // بعض المتصفحات لا تسمح بفتح نافذة WebAuthn تلقائيًا عند تحميل الصفحة.
    // أول لمسة على شاشة القفل تعيد طلب البصمة من خلال user gesture حقيقي.
    let _biometricGestureArmed = false;
    function armBiometricGestureFallback() {
        if (_biometricGestureArmed) return;
        _biometricGestureArmed = true;
        const screen = document.getElementById('appLockScreen');
        if (!screen) return;
        const retry = (ev) => {
            if (ev && ev.target && ev.target.closest && ev.target.closest('#appLockBiometricBtn')) return;
            if (isBiometricLockEnabled() && !sessionStorage.getItem('app_unlocked')) triggerBiometricUnlock(false);
        };
        screen.addEventListener('pointerdown', retry, { passive: true });
        screen.addEventListener('touchstart', retry, { passive: true });
    }
    setTimeout(armBiometricGestureFallback, 0);

    // البصمة بقت مش متاحة (مثلاً المستخدم مسحها من إعدادات الجهاز، أو مسح بيانات المتصفح) —
    // نلغي الخيار ونسيب المستخدم يفتح بكلمة المرور لو مفعّلة، أو نفتح التطبيق عادي لو مفيش قفل تاني
    function _disableBiometricAfterUnavailable() {
        localStorage.removeItem('app_lock_biometric_enabled');
        localStorage.removeItem('webauthn_cred_id');
        const bioBtn = document.getElementById('appLockBiometricBtn');
        if (bioBtn) bioBtn.style.display = 'none';
        if (isAppLockEnabled()) {
            const passArea = document.getElementById('appLockPasswordArea');
            if (passArea) passArea.style.display = 'block';
            const errorEl = document.getElementById('appLockError');
            if (errorEl) errorEl.innerText = 'البصمة بقت مش متاحة، استخدم كلمة المرور ⚠️';
        } else {
            sessionStorage.setItem('app_unlocked', '1');
            const s = document.getElementById('appLockScreen');
            if (s) s.classList.remove('show');
        }
    }

    async function tryUnlockApp() {
        const input = document.getElementById('appLockInput');
        const errorEl = document.getElementById('appLockError');
        if (!input) return;
        const val = input.value || '';
        const salt = localStorage.getItem('app_lock_salt') || '';
        const storedHash = localStorage.getItem('app_lock_hash') || '';
        const hash = await sha256Hex(salt + val);
        if (hash === storedHash) {
            sessionStorage.setItem('app_unlocked', '1');
            document.getElementById('appLockScreen').classList.remove('show');
            input.value = '';
            if (errorEl) errorEl.innerText = '';
        } else {
            if (errorEl) errorEl.innerText = 'كلمة المرور غير صحيحة ❌';
            input.value = '';
            input.focus();
        }
    }

    // بيتنفذ كل ما نفتح نافذة الإعدادات، عشان يعكس الحالة الحالية للقفل
    function initAppLockSettingsUI() {
        const toggle = document.getElementById('appLockToggle');
        const setupRow = document.getElementById('appLockSetupRow');
        const changeRow = document.getElementById('appLockChangeRow');
        if (!toggle || !setupRow || !changeRow) return;
        const enabled = isAppLockEnabled();
        toggle.checked = enabled;
        setupRow.style.display = 'none';
        changeRow.style.display = enabled ? 'block' : 'none';
        document.getElementById('appLockEmailInput').value = localStorage.getItem('app_lock_email') || ((typeof fbAuth !== 'undefined' && fbAuth && fbAuth.currentUser && fbAuth.currentUser.email) || '');
        document.getElementById('appLockNewPass').value = '';
        document.getElementById('appLockConfirmPass').value = '';
    }

    function onAppLockToggleChange(checked) {
        const setupRow = document.getElementById('appLockSetupRow');
        const changeRow = document.getElementById('appLockChangeRow');
        if (checked) {
            if (isAppLockEnabled()) return; // مفعل بالفعل
            setupRow.style.display = 'flex';
            changeRow.style.display = 'none';
        } else {
            if (isAppLockEnabled()) {
                localStorage.removeItem('app_lock_hash');
                localStorage.removeItem('app_lock_salt');
                localStorage.removeItem('app_lock_recovery_hash');
                localStorage.removeItem('app_lock_recovery_salt');
                localStorage.removeItem('app_lock_email');
                sessionStorage.removeItem('app_unlocked');
                showToast('تم إلغاء قفل التطبيق 🔓');
            }
            setupRow.style.display = 'none';
            changeRow.style.display = 'none';
        }
    }

    // بيتأكد إن كلمة المرور 6 خانات على الأقل وفيها حرف ورقم ورمز، وبيرجع رسالة الخطأ لو ناقصة حاجة
    function passwordStrengthError(pw) {
        if (!pw || pw.length < 6) return 'كلمة المرور لازم تكون 6 خانات على الأقل ⚠️';
        if (!/[A-Za-z\u0600-\u06FF]/.test(pw)) return 'لازم تحتوي على حرف واحد على الأقل ⚠️';
        if (!/[0-9]/.test(pw)) return 'لازم تحتوي على رقم واحد على الأقل ⚠️';
        if (!/[^A-Za-z0-9\u0600-\u06FF]/.test(pw)) return 'لازم تحتوي على رمز واحد على الأقل (مثل !@#$) ⚠️';
        return null;
    }

    // بيولّد كلمة مرور عشوائية قوية (32 خانة) — مستخدمة داخليًا بس لربط حساب Firebase
    // بالإيميل عشان استرجاع القفل بعدين، والمستخدم عمره ما هيشوفها أو يحتاجها
    function randomInternalPassword() {
        const bytes = new Uint8Array(24);
        crypto.getRandomValues(bytes);
        return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('') + 'Aa1!';
    }

    // بيربط إيميل قفل التطبيق بحساب Firebase في الخلفية (من غير ما المستخدم يحس)،
    // عشان نقدر نبعتله رابط استرجاع حقيقي بعدين لو نسي كلمة مرور القفل.
    // لو الإيميل مرتبط بالفعل بحساب (زي حساب النسخ الاحتياطي السحابي)، بيتجاهل الخطأ ويكمل عادي.
    // التحقق بقى بحساب جوجل (من غير ما نعمل حساب Firebase تاني ولا نقفل جلسة المستخدم)
    async function linkAppLockEmailToFirebase(email) { return { ok: true }; }

    async function saveNewAppLockPassword() {
        const email = window.normEmail(document.getElementById('appLockEmailInput').value);
        const p1 = document.getElementById('appLockNewPass').value || '';
        const p2 = document.getElementById('appLockConfirmPass').value || '';
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { showToast('اكتب بريد إلكتروني صحيح ⚠️'); return; }
        const strengthErr = passwordStrengthError(p1);
        if (strengthErr) { showToast(strengthErr); return; }
        if (p1 !== p2) { showToast('كلمتا المرور غير متطابقتين ⚠️'); return; }

        showToast('جاري الحفظ...');
        const linkResult = await linkAppLockEmailToFirebase(email);

        const salt = randomSalt();
        const hash = await sha256Hex(salt + p1);
        localStorage.setItem('app_lock_salt', salt);
        localStorage.setItem('app_lock_hash', hash);
        localStorage.setItem('app_lock_email', email);
        sessionStorage.setItem('app_unlocked', '1');
        document.getElementById('appLockNewPass').value = '';
        document.getElementById('appLockConfirmPass').value = '';
        document.getElementById('appLockSetupRow').style.display = 'none';
        document.getElementById('appLockChangeRow').style.display = 'block';
        document.getElementById('appLockToggle').checked = true;

        if (linkResult.ok) {
            showToast('تم تفعيل قفل التطبيق بنجاح 🔒 (استرجاع الكلمة هيبقى عن طريق الإيميل)');
        } else {
            // فولباك: لو مفيش إنترنت وقت التفعيل، نولّد كود استرجاع بردو عشان مايتقفلش المستخدم برا التطبيق
            showToast('اتفعّل القفل، بس محتاج إنترنت عشان نربط الإيميل — هنديك كود استرجاع احتياطي كمان');
            await generateAndShowRecoveryCode();
        }
    }

    // =============================
    // كود استرجاع كلمة المرور (بديل عن الإيميل، لأن التطبيق شغال بالكامل على الجهاز من غير سيرفر)
    // =============================
    function generateRecoveryCode() {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // من غير حروف/أرقام ملتبسة زي O و 0 و I و 1
        const groups = [];
        for (let g = 0; g < 3; g++) {
            let group = '';
            for (let i = 0; i < 4; i++) group += chars[Math.floor(Math.random() * chars.length)];
            groups.push(group);
        }
        return groups.join('-');
    }

    async function generateAndShowRecoveryCode() {
        const code = generateRecoveryCode();
        const salt = randomSalt();
        const hash = await sha256Hex(salt + code);
        localStorage.setItem('app_lock_recovery_salt', salt);
        localStorage.setItem('app_lock_recovery_hash', hash);
        const textEl = document.getElementById('recoveryCodeText');
        if (textEl) textEl.innerText = code;
        const modal = document.getElementById('recoveryCodeModal');
        if (modal) modal.style.display = 'flex';
    }

    function closeRecoveryCodeModal() {
        const modal = document.getElementById('recoveryCodeModal');
        if (modal) modal.style.display = 'none';
    }

    function copyRecoveryCode() {
        const code = document.getElementById('recoveryCodeText').innerText;
        if (navigator.clipboard) {
            navigator.clipboard.writeText(code).then(() => showToast('اتنسخ الكود 📋')).catch(() => {});
        }
    }

    // بيفتح مودال استرجاع كلمة المرور. لو عندنا اتصال بخدمة السحابة، نبدأ بمرحلة الإيميل
    // (الطريقة الأساسية دلوقتي). لو مفيش (مثلًا مفيش إنترنت وقتها)، نستخدم كود الاسترجاع كفولباك.
    function openForgotPasswordModal() {
        document.getElementById('recoveryEmailInput').value = localStorage.getItem('app_lock_email') || '';
        document.getElementById('recoveryEmailError').innerText = '';
        document.getElementById('recoveryTempPassInput').value = '';
        document.getElementById('recoveryConfirmError').innerText = '';
        document.getElementById('recoveryNewPass').value = '';
        document.getElementById('recoveryConfirmPass').value = '';
        document.getElementById('recoveryError').innerText = '';
        document.getElementById('recoveryInputCode').value = '';
        document.getElementById('recoveryFallbackNewPass').value = '';
        document.getElementById('recoveryFallbackConfirmPass').value = '';
        document.getElementById('recoveryFallbackError').innerText = '';

        const hasEmailLinked = !!localStorage.getItem('app_lock_email');
        const canUseEmailFlow = !fbInitError && !!fbAuth && typeof firebase !== 'undefined';

        document.getElementById('recoveryStageEmail').style.display = canUseEmailFlow ? 'block' : 'none';
        document.getElementById('recoveryStageConfirm').style.display = 'none';
        document.getElementById('recoveryStageNewPass').style.display = 'none';
        document.getElementById('recoveryStageFallback').style.display = canUseEmailFlow ? 'none' : 'block';

        document.getElementById('forgotPasswordModal').style.display = 'flex';
    }

    function closeForgotPasswordModal() {
        document.getElementById('forgotPasswordModal').style.display = 'none';
    }

    // المرحلة 1 → بتبعت رابط تحقق حقيقي من Firebase على الإيميل اللي كتبه
    // التحقق بحساب جوجل عن طريق تطبيق Firebase ثانوي (عشان جلسة الحساب الأساسي متتأثرش)
    async function startAppLockGoogleRecovery() {
        const errorEl = document.getElementById('recoveryEmailError');
        errorEl.innerText = '';
        if (fbInitError || typeof firebase === 'undefined') { errorEl.innerText = 'خدمة التحقق مش متاحة دلوقتي (تأكد من الإنترنت) ⚠️'; return; }
        let vauth;
        try {
            let vapp; try { vapp = firebase.app('verify'); } catch (e) { vapp = firebase.initializeApp(firebaseConfig, 'verify'); }
            vauth = vapp.auth();
        } catch (e) { errorEl.innerText = 'تعذّر بدء التحقق ⚠️'; return; }
        const provider = new firebase.auth.GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
        try {
            const cred = await vauth.signInWithPopup(provider);
            const gmail = ((cred.user && cred.user.email) || '').toLowerCase();
            try { await vauth.signOut(); } catch (e) { }
            const saved = (localStorage.getItem('app_lock_email') || '').toLowerCase();
            const mainEmail = ((fbAuth && fbAuth.currentUser && fbAuth.currentUser.email) || '').toLowerCase();
            if (!gmail || !((saved && gmail === saved) || (mainEmail && gmail === mainEmail))) {
                errorEl.innerText = 'حساب جوجل ده مش نفس حساب التطبيق ❌ جرّب الحساب الصحيح.';
                return;
            }
            document.getElementById('recoveryStageEmail').style.display = 'none';
            document.getElementById('recoveryStageNewPass').style.display = 'block';
        } catch (err) {
            const c = err && err.code;
            if (c === 'auth/popup-closed-by-user' || c === 'auth/cancelled-popup-request') return;
            if (c === 'auth/unauthorized-domain') errorEl.innerText = 'الرابط ده مش معتمد في Firebase ⚠️';
            else if (c === 'auth/operation-not-allowed') errorEl.innerText = 'تسجيل الدخول بجوجل مش مفعّل في Firebase ⚠️';
            else errorEl.innerText = 'تعذّر التحقق بجوجل ⚠️ (' + (c || 'خطأ') + ')';
        }
    }

    // بعد التحقق: تجاهل تحديد كلمة جديدة = إلغاء القفل
    function skipAppLockAfterRecovery() {
        if (!confirm('هتلغي قفل التطبيق بكلمة المرور. متأكد؟')) return;
        ['app_lock_hash', 'app_lock_salt', 'app_lock_email', 'app_lock_biometric_enabled'].forEach(function (k) { try { localStorage.removeItem(k); } catch (e) { } });
        sessionStorage.setItem('app_unlocked', '1');
        closeForgotPasswordModal();
        const lockScreen = document.getElementById('appLockScreen');
        if (lockScreen) lockScreen.classList.remove('show');
        try { initAppLockSettingsUI(); } catch (e) { }
        showToast('تم إلغاء قفل التطبيق 🔓');
    }

    async function startAppLockEmailRecovery() {
        const email = window.normEmail(document.getElementById('recoveryEmailInput').value);
        const errorEl = document.getElementById('recoveryEmailError');
        errorEl.innerText = '';

        const savedEmail = localStorage.getItem('app_lock_email') || '';
        if (!email) { errorEl.innerText = 'اكتب بريدك الإلكتروني ⚠️'; return; }
        if (savedEmail && email.toLowerCase() !== savedEmail.toLowerCase()) {
            errorEl.innerText = 'ده مش نفس الإيميل اللي سجّلته وقت ما فعّلت القفل ❌';
            return;
        }
        if (fbInitError || !fbAuth) { errorEl.innerText = 'خدمة التحقق مش متاحة دلوقتي (تأكد من الإنترنت) ⚠️'; return; }

        showToast('جاري إرسال رسالة الاسترجاع...');
        try {
            // مهم جدًا مع تشغيل ملف HTML محليًا (content://): لا نعتمد على عنوان الصفحة الحالية.
            // نحدد عنوان Firebase الموثوق الذي سيُستخدم داخل رسالة الاسترجاع.
            const actionCodeSettings = {
                url: 'https://my-productivity-app-da499.firebaseapp.com',
                handleCodeInApp: false
            };
            await fbAuth.sendPasswordResetEmail(email, actionCodeSettings);
            document.getElementById('recoveryConfirmEmailLabel').innerText = email;
            document.getElementById('recoveryStageEmail').style.display = 'none';
            document.getElementById('recoveryStageConfirm').style.display = 'block';
            showToast('تم إرسال رسالة استرجاع حقيقية إلى بريدك 📧');
        } catch (err) {
            console.error('Password recovery email error:', err);
            errorEl.innerText = emailAuthErrorMessage(err);
            showToast(emailAuthErrorMessage(err));
        }
    }

    async function resendAppLockRecoveryEmail() {
        const email = document.getElementById('recoveryConfirmEmailLabel').innerText;
        if (!email || fbInitError || !fbAuth) return;
        try {
            const actionCodeSettings = {
                url: 'https://my-productivity-app-da499.firebaseapp.com',
                handleCodeInApp: false
            };
            await fbAuth.sendPasswordResetEmail(email, actionCodeSettings);
            showToast('تمت إعادة إرسال رسالة الاسترجاع 📧');
        } catch (err) {
            console.error('Password recovery resend error:', err);
            const msg = emailAuthErrorMessage(err);
            document.getElementById('recoveryConfirmError').innerText = msg;
            showToast(msg);
        }
    }

    // المرحلة 2 → بيتأكد إن اللي كتبها فعلاً فتح الرابط من جوه إيميله الحقيقي، عن طريق تسجيل
    // دخول حقيقي بالإيميل + كلمة المرور المؤقتة اللي حددها هو بنفسه من صفحة Firebase
    async function confirmAppLockEmailRecovery() {
        const email = document.getElementById('recoveryConfirmEmailLabel').innerText;
        const tempPass = document.getElementById('recoveryTempPassInput').value || '';
        const errorEl = document.getElementById('recoveryConfirmError');
        errorEl.innerText = '';
        if (!tempPass) { errorEl.innerText = 'اكتب كلمة المرور المؤقتة اللي حددتها من الإيميل ⚠️'; return; }

        try {
            await fbAuth.signInWithEmailAndPassword(email, tempPass);
            await fbAuth.signOut();
            document.getElementById('recoveryStageConfirm').style.display = 'none';
            document.getElementById('recoveryStageNewPass').style.display = 'block';
        } catch (err) {
            errorEl.innerText = 'كلمة المرور المؤقتة غلط، أو لسه ما فتحتش الرابط من إيميلك ❌';
        }
    }

    // المرحلة 3 → اتأكدنا إنه صاحب الإيميل فعلاً، يحدد كلمة مرور جديدة لقفل التطبيق
    async function verifyRecoveryAndReset() {
        const p1 = document.getElementById('recoveryNewPass').value || '';
        const p2 = document.getElementById('recoveryConfirmPass').value || '';
        const errorEl = document.getElementById('recoveryError');
        errorEl.innerText = '';

        const strengthErr = passwordStrengthError(p1);
        if (strengthErr) { errorEl.innerText = strengthErr; return; }
        if (p1 !== p2) { errorEl.innerText = 'كلمتا المرور غير متطابقتين ⚠️'; return; }

        const newSalt = randomSalt();
        const newHash = await sha256Hex(newSalt + p1);
        localStorage.setItem('app_lock_salt', newSalt);
        localStorage.setItem('app_lock_hash', newHash);
        sessionStorage.setItem('app_unlocked', '1');

        closeForgotPasswordModal();
        const lockScreen = document.getElementById('appLockScreen');
        if (lockScreen) lockScreen.classList.remove('show');
        showToast('تم تغيير كلمة المرور 🔐');
    }

    // فولباك: نفس منطق الاسترجاع القديم بكود، بيتفعل بس لو خدمة السحابة مش متاحة
    async function verifyRecoveryAndResetFallback() {
        const code = (document.getElementById('recoveryInputCode').value || '').trim().toUpperCase();
        const p1 = document.getElementById('recoveryFallbackNewPass').value || '';
        const p2 = document.getElementById('recoveryFallbackConfirmPass').value || '';
        const errorEl = document.getElementById('recoveryFallbackError');
        errorEl.innerText = '';

        const storedSalt = localStorage.getItem('app_lock_recovery_salt') || '';
        const storedHash = localStorage.getItem('app_lock_recovery_hash') || '';
        if (!storedHash) { errorEl.innerText = 'مفيش كود استرجاع محفوظ على الجهاز ده ⚠️'; return; }

        const hash = await sha256Hex(storedSalt + code);
        if (hash !== storedHash) { errorEl.innerText = 'كود الاسترجاع غلط ❌'; return; }

        const strengthErr = passwordStrengthError(p1);
        if (strengthErr) { errorEl.innerText = strengthErr; return; }
        if (p1 !== p2) { errorEl.innerText = 'كلمتا المرور غير متطابقتين ⚠️'; return; }

        const newSalt = randomSalt();
        const newHash = await sha256Hex(newSalt + p1);
        localStorage.setItem('app_lock_salt', newSalt);
        localStorage.setItem('app_lock_hash', newHash);
        sessionStorage.setItem('app_unlocked', '1');

        closeForgotPasswordModal();
        const lockScreen = document.getElementById('appLockScreen');
        if (lockScreen) lockScreen.classList.remove('show');
        showToast('تم تغيير كلمة المرور 🔐');
        await generateAndShowRecoveryCode();
    }

    function showChangeAppLockForm() {
        document.getElementById('appLockSetupRow').style.display = 'flex';
    }

    