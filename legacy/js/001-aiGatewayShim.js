
/* بوابة Gemini: المفاتيح الافتراضية بقت على السيرفر (Cloudflare). التطبيق بيحط "proxy.N" مكان المفتاح،
   وهنا بنحوّل أي طلب فيه proxy.N (fetch أو WebSocket) لرابط البوابة. مفتاح المستخدم الشخصي بيروح لـ Google مباشرة زي ما هو. */
(function () {
    var GW = 'https://sanjiz-gemini.abdo-k99999.workers.dev'; /* ← غيّر السطر ده لرابط الـ Worker بعد ما ترفعه (من غير / في الآخر) */
    var UKW = 'https://sanjiz-userkeys.abdo-k22222222.workers.dev'; /* ← رابط Worker المفاتيح الشخصية (الحساب الجديد على Cloudflare) — من غير / في الآخر */
    var ukReady = UKW.indexOf('REPLACE') < 0 && /^https:\/\/[a-z0-9.-]+$/i.test(UKW);
    var G = 'generativelanguage.googleapis.com', PH = /^proxy\.(\d{1,2})$/, PM = /^mine\.(\d{1,2})$/; /* mine.N = مفتاح شخصي رقم N مخزّن على السيرفر مربوط بحساب المستخدم */
    var ready = GW.indexOf('REPLACE') < 0 && /^https:\/\/[a-z0-9.-]+$/i.test(GW);
    var warned = false;
    function warn() { if (warned) return; warned = true; try { console.error('AI gateway URL not set in index.html (aiGatewayShim)'); } catch (e) {} try { if (typeof showToast === 'function') showToast('⚠️ بوابة الذكاء الاصطناعي لسه ما اتضبطتش'); } catch (e) {} }
    /* توكن تسجيل الدخول (لو المستخدم داخل) بيتبعت للبوابة: تحسب الحدود على حسابه، وتقدر تشترط الدخول. الضيف بيكمّل عادي من غير توكن.
       بنحتفظ بآخر توكن في cachedTok عشان الـ WebSocket (الصوت) ما يقدرش يستنى. onIdTokenChanged بيجدده تلقائي كل ساعة. */
    var cachedTok = '', hooked = false, uk = [], ukLoading = null; /* uk = المفاتيح الشخصية في الذاكرة بس (مش في أي تخزين) */
    function hookAuth() {
        if (hooked) return true;
        try {
            var a = window.firebase && window.firebase.auth && window.firebase.auth();
            if (!a) return false;
            hooked = true;
            a.onIdTokenChanged(function (u) { if (!u) { cachedTok = ''; uk = []; return; } u.getIdToken().then(function (t) { cachedTok = t || ''; }, function () { }); });
            return true;
        } catch (e) { return false; }
    }
    (function wait(n) { if (!hookAuth() && n < 60) setTimeout(function () { wait(n + 1); }, 1000); })(0);
    function idToken() {
        try {
            hookAuth();
            var u = window.firebase && window.firebase.auth && window.firebase.auth().currentUser;
            return u ? u.getIdToken().then(function (t) { cachedTok = t || ''; return cachedTok; }, function () { return cachedTok; }) : (cachedTok = '', Promise.resolve(''));
        } catch (e) { return Promise.resolve(''); }
    }
    window.__aiGW = ready ? GW : ''; window.__aiUKW = ukReady ? UKW : ''; window.__aiIdToken = idToken;
    var _fetch = window.fetch;
    /* بنجيب المفاتيح الشخصية كاملة من Worker المفاتيح مرة واحدة في الجلسة، ونحطها في الذاكرة بس، وبعدها كل طلب بيروح لجوجل مباشرة
       (من غير ما يعدّي على Cloudflare). بتتمسح من الذاكرة لما المستخدم يسجّل خروج أو يقفل التطبيق. */
    function loadUk() {
        if (!ukReady) return Promise.resolve({ ok: false, code: 'nogw' });
        if (ukLoading) return ukLoading;
        ukLoading = idToken().then(function (t) {
            if (!t) return { ok: false, code: 'noauth' };
            return _fetch.call(window, UKW + '/user-keys/reveal', { headers: { Authorization: 'Bearer ' + t }, cache: 'no-store' }).then(function (res) {
                return res.json().then(function (d) {
                    if (res.status !== 200 || !d || !Array.isArray(d.keys)) return { ok: false, status: res.status };
                    uk = d.keys.map(function (k) { return String(k.key || ''); });
                    var meta = d.keys.map(function (k, i) { return { id: k.id, label: k.label || '', last4: k.last4, at: k.at, n: i }; });
                    try { if (typeof window.aiUkSetMeta === 'function') window.aiUkSetMeta(meta); } catch (e) {}
                    return { ok: true, count: uk.length };
                });
            });
        }).catch(function () { return { ok: false, code: 'net' }; }).then(function (r) { ukLoading = null; return r; });
        return ukLoading;
    }
    window.__aiUkLoad = loadUk; window.__aiUk = { clear: function () { uk = []; } };
    /* ردود البوابة (gw-3): لو البوابة نفسها رفضت الطلب (X-Gateway-Error) أو كل المفاتيح فشلت (X-Gateway-Tried >= 2 مع رد فاشل) بنحط res.__gw،
       وباقي التطبيق بيوقف دوران المفاتيح ويعرض رسالة مناسبة. وبنحفظ آخر عدّاد حصة (X-Quota-*) في window.__aiQuota ونطلق حدث ai-quota. */
    function gwNote(res) {
        try {
            var H = res.headers, err = H.get('x-gateway-error') || '', tried = parseInt(H.get('x-gateway-tried') || '0', 10) || 0;
            var lim = H.get('x-quota-limit'), used = H.get('x-quota-used'), rem = H.get('x-quota-remaining'), rst = H.get('x-quota-reset');
            var q = (lim !== null && lim !== '' && isFinite(+lim)) ? { limit: +lim, used: +used || 0, remaining: rem === null ? null : (+rem || 0), resetAt: +rst || 0, at: Date.now() } : null;
            if (q) window.__aiQuota = q;
            if (!res.ok && (err || tried >= 2)) {
                res.__gw = { error: err, tried: tried, status: res.status, limit: q ? q.limit : null, used: q ? q.used : null, resetAt: q ? q.resetAt : 0, retryAfter: parseInt(H.get('retry-after') || '0', 10) || 0 };
                window.__aiGwLast = res.__gw;
            }
            if (q || res.__gw) { try { window.dispatchEvent(new CustomEvent('ai-quota', { detail: { quota: q, gateway: res.__gw || null } })); } catch (e) { } }
        } catch (e) { }
        return res;
    }
    window.aiGwStop = function (res) { return !!(res && res.__gw); };
    window.aiGwMessage = function (res) {
        var g = (res && res.__gw) || {}, e = g.error || '';
        if (e === 'daily_limit') {
            var ms = (g.resetAt || 0) - Date.now(), tt = '';
            if (ms > 0) { var mn = Math.ceil(ms / 60000), hh = Math.floor(mn / 60), mm2 = mn % 60; tt = ' هيتجدد بعد ' + (hh ? hh + ' ساعة و' : '') + mm2 + ' دقيقة.'; }
            return 'وصلت حدك اليومي في المساعد الذكي' + (g.limit ? ' (' + g.limit + ' طلب)' : '') + '.' + tt;
        }
        if (e === 'rate_limit') return 'الطلبات كتير في وقت قصير. استنى دقيقة وحاول تاني.';
        if (e === 'banned' || e === 'blocked') return 'تم إيقاف وصولك للمساعد الذكي. لو شايف إن ده بالغلط تواصل مع الدعم.';
        if (e === 'kill') return 'المساعد الذكي متوقف مؤقتًا. حاول بعد شوية.';
        if (e === 'signin') return 'سجّل الدخول الأول عشان تستخدم المساعد الذكي.';
        if (e === 'verify') return 'أكّد الإيميل بتاعك الأول عشان تستخدم المساعد الذكي.';
        if (e === 'nokeys') return 'المساعد الذكي مش متاح دلوقتي. حاول بعد شوية.';
        return 'كل مفاتيح المساعد مشغولة أو خلصت حصتها دلوقتي. حاول بعد شوية، أو أضف مفتاح شخصي من إعدادات المساعد.';
    };
    window.fetch = function (input, init) {
        try {
            if (typeof input === 'string' && input.indexOf('https://' + G + '/') === 0) {
                var u = new URL(input), h = init && init.headers, hk = '';
                if (h) { if (typeof h.get === 'function') hk = h.get('x-goog-api-key') || ''; else { for (var k in h) { if (String(k).toLowerCase() === 'x-goog-api-key') hk = String(h[k]); } } }
                var kv0 = u.searchParams.get('key') || hk, m = PH.exec(kv0), um = m ? null : PM.exec(kv0);
                if (um) {
                    var uidx = parseInt(um[1], 10), viaQ = u.searchParams.has('key'), selfM = this;
                    var sendMine = function (secret) {
                        var uu = new URL(input), hh = new Headers(h || {});
                        if (viaQ) uu.searchParams.set('key', secret); else hh.set('x-goog-api-key', secret);
                        var nj = {}; for (var q in init) nj[q] = init[q]; nj.headers = hh;
                        return _fetch.call(selfM, uu.toString(), nj);
                    };
                    if (uk[uidx]) return sendMine(uk[uidx]);
                    return loadUk().then(function () { return uk[uidx] ? sendMine(uk[uidx]) : Promise.reject(new TypeError('personal key not available')); });
                }
                if (m) {
                    if (!ready) { warn(); return Promise.reject(new TypeError('AI gateway not configured')); }
                    u.searchParams.delete('key');
                    var nh = new Headers(h || {}); nh.delete('x-goog-api-key'); nh.set('X-Key-Index', m[1]);
                    var ni = {}; for (var p in init) ni[p] = init[p]; ni.headers = nh;
                    var self = this, gwUrl = GW + u.pathname + u.search;
                    return idToken().then(function (t) { if (t) nh.set('Authorization', 'Bearer ' + t); return _fetch.call(self, gwUrl, ni).then(gwNote); });
                }
            }
        } catch (e) {}
        return _fetch.apply(this, arguments);
    };
    var _WS = window.WebSocket;
    if (_WS) {
        var PW = function (url, protocols) {
            try {
                if (typeof url === 'string' && url.indexOf('wss://' + G + '/') === 0) {
                    var u = new URL(url), kv1 = u.searchParams.get('key') || '', m = PH.exec(kv1), mm = m ? null : PM.exec(kv1);
                    if (mm) {
                        var sk = uk[parseInt(mm[1], 10)];
                        if (!sk) { loadUk(); throw new TypeError('personal key not loaded yet'); }
                        u.searchParams.set('key', sk); url = u.toString();
                    } else if (m) {
                        if (!ready) { warn(); throw new TypeError('AI gateway not configured'); }
                        u.searchParams.delete('key'); u.searchParams.set('k', m[1]);
                        if (cachedTok) u.searchParams.set('t', cachedTok);
                        url = 'wss://' + GW.slice(8) + u.pathname + u.search;
                    }
                }
            } catch (e) { if (e instanceof TypeError && /gateway|personal key/.test(String(e.message))) throw e; }
            return protocols === undefined ? new _WS(url) : new _WS(url, protocols);
        };
        PW.prototype = _WS.prototype;
        ['CONNECTING', 'OPEN', 'CLOSING', 'CLOSED'].forEach(function (n) { PW[n] = _WS[n]; });
        window.WebSocket = PW;
    }
})();
    