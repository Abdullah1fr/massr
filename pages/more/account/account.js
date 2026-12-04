/* pages/more/account/account.js — 6️⃣ حساب المستخدم بالإيميل + مزامنة سحابية تلقائية (Firebase Auth + Firestore) ⚠️ لازم تستبدل القيم دي بالقيم  */
// =============================
// 6️⃣ حساب المستخدم بالإيميل + مزامنة سحابية تلقائية (Firebase Auth + Firestore)
// =============================

// ⚠️ لازم تستبدل القيم دي بالقيم الحقيقية بتاعة "تطبيق ويب" (Web app) من Firebase Console:
// Project Settings > عمومي > انزل لـ "تطبيقاتك" > أضف تطبيق > أيقونة </> (ويب)
// ده مختلف عن إعدادات تطبيق الأندرويد الموجودة في google-services.json.
const firebaseConfig = {
    apiKey: "AIzaSyD3SFYP3phlUW7B9s0hYq260dl3UxR0P_A",
    authDomain: "my-productivity-app-da499.firebaseapp.com",
    projectId: "my-productivity-app-da499",
    storageBucket: "my-productivity-app-da499.firebasestorage.app",
    messagingSenderId: "171431281466",
    appId: "1:171431281466:web:67abf60dec2c51c08dc603"
};

let fbAuth = null;
let fbDb = null;
let cloudAutoSyncTimer = null;
let fbInitError = false;

try {
    if (typeof firebase !== 'undefined' && firebaseConfig.apiKey.indexOf('ضع_') === -1) {
        firebase.initializeApp(firebaseConfig);
        /* App Check: بيثبت إن الطلبات جاية من التطبيق الأصلي مش من سكريبت برة.
           ما بيشتغل غير لما نحط مفتاح reCAPTCHA v3 (العام) في APP_CHECK_SITE_KEY. فاضي = مفيش أي تأثير.
           فاضل إننا ما نفعّلش الإنفاذ (Enforce) على Firestore قبل ما نتأكد إن كل المسارات بتبعت التوكن (الـ Service Worker وتطبيق الأندرويد). */
        try {
            var APP_CHECK_SITE_KEY = '';
            if (APP_CHECK_SITE_KEY && firebase.appCheck) firebase.appCheck().activate(APP_CHECK_SITE_KEY, true);
        } catch (e) { }
        fbAuth = firebase.auth();
        fbDb = firebase.firestore();
        /* شبكات بتحجب اتصال Firestore المستمر (شركة/VPN/أنتي فيروس) كانت بتخلّي القراءة تعلّق: الكشف التلقائي بيحوّل لـ long polling */
        /* (6a-3) Firestore بيتجهّز هنا مرة واحدة بس وبالترتيب الصح (settings ثم enablePersistence) قبل أي قراءة أو كتابة. لو حصل INTERNAL ASSERTION، شاشة البداية بتفعّل fs_nopersist فنشتغل من غير كاش أوفلاين */
        try { fbDb.settings({ experimentalAutoDetectLongPolling: true, merge: true }); } catch (e) { }
        try { if (localStorage.getItem('fs_nopersist') !== '1') fbDb.enablePersistence({ synchronizeTabs: true }).catch(function () { }); } catch (e) { } /* كاش أوفلاين للمنافسة والأصدقاء */
        fbAuth.onAuthStateChanged(function (user) {
            updateEmailAccountUI(user);
            if (user) startCloudAutoSync(); else stopCloudAutoSync();
        });
    } else {
        fbInitError = true;
    }
} catch (e) {
    fbInitError = true;
}

function updateEmailAccountUI(user) {
    const loggedOutBox = document.getElementById('emailAuthLoggedOutBox');
    const loggedInBox = document.getElementById('emailAuthLoggedInBox');
    if (!loggedOutBox || !loggedInBox) return;
    if (user) {
        loggedOutBox.style.display = 'none';
        loggedInBox.style.display = 'block';
        const emailSpan = document.getElementById('emailAuthCurrentEmail');
        if (emailSpan) emailSpan.innerText = user.email || '';
        const lastSync = localStorage.getItem('app_cloud_last_sync');
        const lastSyncSpan = document.getElementById('emailAuthLastSync');
        if (lastSyncSpan) lastSyncSpan.innerText = lastSync ? new Date(lastSync).toLocaleString('ar-EG') : '—';
    } else {
        loggedOutBox.style.display = 'block';
        loggedInBox.style.display = 'none';
    }
}

function emailAuthErrorMessage(err) {
    const code = err && err.code;
    switch (code) {
        case 'auth/email-already-in-use': return 'الإيميل ده متسجل بحساب قبل كده، جرب تسجيل الدخول بدل إنشاء حساب.';
        case 'auth/invalid-email': return 'صيغة الإيميل غير صحيحة.';
        case 'auth/weak-password': return 'كلمة المرور لازم تكون 6 خانات على الأقل.';
        case 'auth/user-not-found': return 'مفيش حساب مسجل بالإيميل ده.';
        case 'auth/wrong-password': case 'auth/invalid-credential': return 'كلمة المرور غلط.';
        case 'auth/too-many-requests': return 'محاولات كتير غلط، حاول تاني بعد شوية.';
        case 'auth/network-request-failed': return 'مفيش اتصال بالإنترنت، تحقق من الشبكة وحاول تاني.';
        case 'auth/operation-not-allowed': return 'إرسال الاسترجاع متوقف لأن تسجيل الدخول بالبريد وكلمة المرور غير مفعّل في Firebase.';
        case 'auth/quota-exceeded': return 'تم تجاوز حد إرسال رسائل البريد مؤقتًا. حاول بعد فترة.';
        case 'auth/invalid-api-key': return 'إعدادات خدمة البريد غير صحيحة في التطبيق.';
        case 'auth/user-disabled': return 'الحساب ده متوقف حاليًا.';
        default: return 'حصل خطأ، حاول تاني (' + (code || 'unknown') + ')';
    }
}

function setEmailAuthMsg(text, isError) {
    const el = document.getElementById('emailAuthMsg');
    if (!el) return;
    el.innerText = text;
    el.style.color = isError ? '#c0392b' : '#2e7d32';
}

window.normEmail = function(s) {
    s = String(s == null ? '' : s).replace(/[\s‎‏]/g, '').toLowerCase();
    if (!s) return '';
    if (s.indexOf('@') < 0) return /^[a-z0-9._%+-]+$/.test(s) ? s + '@gmail.com' : s;
    var m = s.match(/^([^@]+)@(gmail|gmail\.|gmail\.c|gmail\.co|gmial\.com|gamil\.com|gmai\.com)$/);
    return m ? m[1] + '@gmail.com' : s;
  };
function handleEmailRegister() {
    if (fbInitError || !fbAuth) { setEmailAuthMsg('خدمة الحساب السحابي غير مفعّلة حاليًا ⚠️', true); return; }
    const email = window.normEmail(document.getElementById('emailAuthEmailInput').value);
    const pass = document.getElementById('emailAuthPassInput').value || '';
    if (!email || !pass) { setEmailAuthMsg('اكتب الإيميل وكلمة المرور الأول', true); return; }
    setEmailAuthMsg('جاري إنشاء الحساب...', false);
    fbAuth.createUserWithEmailAndPassword(email, pass).then(function (cred) {
        return fbDb.collection('users').doc(cred.user.uid).set(
            Object.assign({}, buildDataBundle('cloud'), { updated_at: firebase.firestore.FieldValue.serverTimestamp() }),
            { merge: true }
        );
    }).then(function () {
        localStorage.setItem('app_cloud_last_sync', new Date().toISOString());
        setEmailAuthMsg('تم إنشاء الحساب ورفع بياناتك للسحابة ✅', false);
        showToast('تم إنشاء الحساب بنجاح ✅');
    }).catch(function (err) {
        setEmailAuthMsg(emailAuthErrorMessage(err), true);
    });
}

function handleEmailLogin() {
    if (fbInitError || !fbAuth) { setEmailAuthMsg('خدمة الحساب السحابي غير مفعّلة حاليًا ⚠️', true); return; }
    const email = window.normEmail(document.getElementById('emailAuthEmailInput').value);
    const pass = document.getElementById('emailAuthPassInput').value || '';
    if (!email || !pass) { setEmailAuthMsg('اكتب الإيميل وكلمة المرور الأول', true); return; }
    setEmailAuthMsg('جاري تسجيل الدخول...', false);
    fbAuth.signInWithEmailAndPassword(email, pass).then(function (cred) {
        return afterCloudLogin(cred.user);
    }).catch(function (err) {
        setEmailAuthMsg(emailAuthErrorMessage(err), true);
    });
}

// بعد أي تسجيل دخول (جوجل أو إيميل): استرجاع النسخة السحابية لو موجودة
function afterCloudLogin(user) {
    /* لو شاشة البداية شغّالة (أو لسه بتتحمّل) هي اللي بتقرّر في بيانات الجهاز والسحابة، فما نعرضش confirm هنا */
    if (window.__onbWait && window.__onbWait()) return Promise.resolve();
    return fbDb.collection('users').doc(user.uid).get().then(function (doc) {
        if (doc.exists && doc.data().updated_at) {
            if (confirm('تم العثور على نسخة بيانات محفوظة لحسابك. هل تريد استرجاعها؟ (هيتم استبدال بيانات هذا الجهاز الحالية)')) {
                applyImportedDataBundle(doc.data());
                showToast('تم استرجاع بياناتك من السحابة ✅');
            }
        } else {
            showToast('تم تسجيل الدخول، مفيش نسخة سحابية سابقة فهنرفع بيانات الجهاز ده');
        }
        localStorage.setItem('app_cloud_last_sync', new Date().toISOString());
        updateEmailAccountUI(fbAuth.currentUser);
        setEmailAuthMsg('', false);
        try { closeSettingsModal(); } catch (e) { }
    });
}

function handleGoogleLogin() {
    if (fbInitError || !fbAuth) { setEmailAuthMsg('خدمة الحساب السحابي غير مفعّلة حاليًا ⚠️', true); return; }
    setEmailAuthMsg('جاري فتح حساب جوجل...', false);
    const provider = new firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    fbAuth.signInWithPopup(provider).then(function (cred) {
        return afterCloudLogin(cred.user);
    }).catch(function (err) {
        const c = err && err.code;
        if (c === 'auth/popup-blocked' || c === 'auth/operation-not-supported-in-this-environment') {
            fbAuth.signInWithRedirect(provider);
            return;
        }
        if (c === 'auth/popup-closed-by-user' || c === 'auth/cancelled-popup-request') { setEmailAuthMsg('', false); return; }
        if (c === 'auth/unauthorized-domain') { setEmailAuthMsg('الرابط ده مش معتمد في Firebase (Authorized domains) ⚠️', true); return; }
        if (c === 'auth/operation-not-allowed') { setEmailAuthMsg('تسجيل الدخول بجوجل مش مفعّل في Firebase ⚠️', true); return; }
        setEmailAuthMsg(emailAuthErrorMessage(err), true);
    });
}
try {
    if (fbAuth && fbAuth.getRedirectResult) {
        fbAuth.getRedirectResult().then(function (cred) { if (cred && cred.user) return afterCloudLogin(cred.user); }).catch(function (e) {
            /* فشل الرجوع من جوجل: نحتفظ بالخطأ عشان شاشة البداية تعرضه بدل ما المستخدم يلاقي نفسه راجع للترحيب من غير سبب */
            window.__redirectErr = e;
            try { if (typeof window.__onbRedirectErr === 'function') window.__onbRedirectErr(e); } catch (x) { }
        });
    }
} catch (e) { }

function handleForgotPassword() {
    if (fbInitError || !fbAuth) { setEmailAuthMsg('خدمة الحساب السحابي غير مفعّلة حاليًا ⚠️', true); showToast('خدمة الحساب السحابي غير مفعّلة حاليًا ⚠️'); return; }
    const emailInput = document.getElementById('emailAuthEmailInput');
    const email = window.normEmail(emailInput.value);
    if (!email) {
        // من غير الرسالة الصغيرة بس — توست واضح + تركيز وتظليل الخانة نفسها،
        // عشان يبقى مستحيل يحس إن الزرار ماعملش حاجة
        showToast('اكتب بريدك الإلكتروني في الخانة فوق الأول ✏️');
        setEmailAuthMsg('اكتب بريدك الإلكتروني في الخانة فوق الأول ⬆️', true);
        emailInput.focus();
        emailInput.style.transition = 'box-shadow 0.2s';
        emailInput.style.boxShadow = '0 0 0 2px #c0392b';
        setTimeout(() => { emailInput.style.boxShadow = ''; }, 1600);
        return;
    }
    setEmailAuthMsg('جاري إرسال رابط الاسترجاع...', false);
    const actionCodeSettings = {
        url: 'https://my-productivity-app-da499.firebaseapp.com',
        handleCodeInApp: false
    };
    fbAuth.sendPasswordResetEmail(email, actionCodeSettings).then(function () {
        setEmailAuthMsg('بعتنالك رسالة حقيقية لتغيير كلمة المرور على إيميلك 📧. لو مش ظاهرة راجع Spam / البريد غير المرغوب فيه.', false);
        showToast('اتبعت رابط استرجاع كلمة المرور على إيميلك 📧');
    }).catch(function (err) {
        const msg = emailAuthErrorMessage(err);
        setEmailAuthMsg(msg, true);
        showToast(msg);
    });
}

function handleEmailLogout() {
    if (!fbAuth) return;
    stopCloudAutoSync();
    fbAuth.signOut().then(function () {
        showToast('تم تسجيل الخروج');
    });
}

function manualCloudSyncNow() {
    if (!fbAuth || !fbAuth.currentUser) { showToast('لازم تسجل دخول الأول ⚠️'); return; }
    if (cloudPushBlocked()) { showToast('كمّل شاشة البداية أو تأكد من الاتصال الأول، المزامنة متوقفة مؤقتًا ⏳'); return; }
    fbDb.collection('users').doc(fbAuth.currentUser.uid).set(
        Object.assign({}, buildDataBundle('cloud'), { updated_at: firebase.firestore.FieldValue.serverTimestamp() }),
        { merge: true }
    ).then(function () {
        localStorage.setItem('app_cloud_last_sync', new Date().toISOString());
        updateEmailAccountUI(fbAuth.currentUser);
        showToast((window.__bkSkipped && window.__bkSkipped.length) ? 'تمت المزامنة ✅ (فيه بيانات كبيرة زي المحادثات ماترفعتش للسحابة، خدها بنسخة احتياطية بملف)' : 'تمت المزامنة مع السحابة ✅');
    }).catch(function () {
        showToast('تعذرت المزامنة، تحقق من الإنترنت ⚠️');
    });
}

// مزامنة تلقائية دورية بعد تسجيل الدخول (كل دقيقتين) + مزامنة لما المستخدم يسيب التطبيق
/* حارس الرفع للسحابة: ممنوع الرفع طول ما شاشة البداية شغالة (لسه ما اتحسمش بيانات الجهاز ولا السحابة)،
   أو لو قراءة السحابة فشلت ولسه ما اتأكدناش إيه اللي عليها (window.__noCloudPush من onboarding.js) */
function cloudPushBlocked() {
    try { if (window.__onbPending && window.__onbPending()) return true; } catch (e) { }
    return window.__noCloudPush === true;
}
function startCloudAutoSync() {
    stopCloudAutoSync();
    cloudAutoSyncTimer = setInterval(function () {
        if (cloudPushBlocked()) return;
        if (fbAuth && fbAuth.currentUser) {
            fbDb.collection('users').doc(fbAuth.currentUser.uid).set(
                Object.assign({}, buildDataBundle('cloud'), { updated_at: firebase.firestore.FieldValue.serverTimestamp() }),
                { merge: true }
            ).then(function () { localStorage.setItem('app_cloud_last_sync', new Date().toISOString()); });
        }
    }, 120000);
    document.addEventListener('visibilitychange', cloudSyncOnHide);
}

function stopCloudAutoSync() {
    if (cloudAutoSyncTimer) { clearInterval(cloudAutoSyncTimer); cloudAutoSyncTimer = null; }
    document.removeEventListener('visibilitychange', cloudSyncOnHide);
}

function cloudSyncOnHide() {
    if (document.visibilityState === 'hidden' && fbAuth && fbAuth.currentUser && !cloudPushBlocked()) {
        fbDb.collection('users').doc(fbAuth.currentUser.uid).set(
            Object.assign({}, buildDataBundle('cloud'), { updated_at: firebase.firestore.FieldValue.serverTimestamp() }),
            { merge: true }
        );
    }
}

