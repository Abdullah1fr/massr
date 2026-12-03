
(function () {
    'use strict';
    /* استرجاع بيانات الحساب على جهاز جديد:
       1) المحادثات (نصوصها) بتتحفظ على الحساب مقسّمة أجزاء، فمتتخطّاش مهما كبرت (لحد حد أقصى)
       2) قايمة التفسيرات والترجمات والخطوط اللي كانت محمّلة بتتحفظ على الحساب (الأسماء بس، مش الملفات)
       3) أول ما تسجل دخول على جهاز جديد: بيسألك مرة واحدة تحمّلهم تاني ولا لأ */
    var LS = window.localStorage;
    var CHAT_KEYS = ['app_ai_conversations', 'app_ai_artifacts', 'app_ai_projects', 'app_ai_chat_history'];
    var MERGE_KEYS = { app_ai_conversations: 1 };
    var PART = 150000, MAXP = 20, MAX_CONV = 30;
    var ST_KEY = 'sp_acct_state_v1'; // sp_ = خاص بالجهاز ومش بيتزامن
    var MISSING_TXT = '[📎 المرفق ده مش متاح]';
    var timer = null, ready = false, warned = {}, rl = null, session = 0;

    function toast(m) { try { if (typeof showToast === 'function') showToast(m); } catch (e) { } }
    function hash(s) { var h = 5381, i; for (i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return s.length + ':' + h; }
    function loadState(uid) {
        try { var o = JSON.parse(LS.getItem(ST_KEY) || 'null'); if (o && o.uid === uid) { o.h = o.h || {}; o.seen = o.seen || []; o.declined = o.declined || []; return o; } } catch (e) { }
        return { uid: uid, h: {}, seen: [], declined: [], rh: '', ln: '' };
    }
    function saveState(s) { try { LS.setItem(ST_KEY, JSON.stringify(s)); } catch (e) { } }
    function fb() {
        try { if (typeof fbAuth !== 'undefined' && fbAuth && typeof fbDb !== 'undefined' && fbDb) return { auth: fbAuth, db: fbDb }; } catch (e) { }
        return null;
    }
    function chatsCol(db, uid) { return db.collection('users').doc(uid).collection('chats'); }

    // تقسيم النص بدون ما نقطع في نص زوج surrogate (إيموجي) عشان Firestore ما يبوّظهوش
    function split(v) {
        var out = [], i = 0, end;
        while (i < v.length) {
            end = Math.min(i + PART, v.length);
            if (end < v.length) { var c = v.charCodeAt(end - 1); if (c >= 0xD800 && c <= 0xDBFF) end--; }
            out.push(v.slice(i, end)); i = end;
        }
        return out.length ? out : [''];
    }
    function isEmptyVal(v) { return !v || v === '[]' || v === 'null' || v === '{}'; }

    // دمج قايمة المحادثات: اتحاد بالـ id، ولو نفس المحادثة في الاتنين ناخد الأحدث
    function mergeConvs(localStr, remoteStr) {
        var L = [], R = [], map = {}, added = 0;
        try { L = JSON.parse(localStr || '[]'); if (!Array.isArray(L)) L = []; } catch (e) { L = []; }
        try { R = JSON.parse(remoteStr || '[]'); if (!Array.isArray(R)) return null; } catch (e) { return null; }
        L.forEach(function (c) { if (c && c.id != null) map[c.id] = c; });
        R.forEach(function (c) {
            if (!c || c.id == null) return;
            var cur = map[c.id];
            if (!cur) { map[c.id] = c; added++; }
            else if ((Date.parse(c.savedAt) || 0) > (Date.parse(cur.savedAt) || 0)) map[c.id] = c;
        });
        var arr = Object.keys(map).map(function (k) { return map[k]; });
        arr.sort(function (a, b) { return (Date.parse(b.savedAt) || 0) - (Date.parse(a.savedAt) || 0); });
        return { json: JSON.stringify(arr.slice(0, MAX_CONV)), added: added };
    }

    /* ---------- المحادثات ---------- */
    async function pushChats(f, uid) {
        var st = loadState(uid), changed = false, col = chatsCol(f.db, uid), ci, k, v, h, parts, b, i;
        for (ci = 0; ci < CHAT_KEYS.length; ci++) {
            k = CHAT_KEYS[ci]; v = LS.getItem(k);
            if (isEmptyVal(v)) continue; // مبنمسحش حاجة من الحساب لو الجهاز فاضي
            h = hash(v); if (st.h[k] === h) continue;
            parts = split(v);
            if (parts.length > MAXP) { if (!warned[k]) { warned[k] = 1; toast('المحادثات كبيرة جدًا، ماترفعتش كلها للحساب ⚠️'); } continue; }
            b = f.db.batch();
            for (i = 0; i < parts.length; i++) b.set(col.doc(k + '__' + i), { k: k, i: i, n: parts.length, js: parts[i], t: Date.now() });
            for (i = parts.length; i < MAXP; i++) b.delete(col.doc(k + '__' + i));
            await b.commit();
            st.h[k] = h; changed = true;
        }
        if (changed) saveState(st);
    }
    async function pullChats(f, uid) {
        var snap = await chatsCol(f.db, uid).get(), by = {}, st = loadState(uid), needReload = false, addedConvs = 0, restored = 0;
        snap.forEach(function (d) {
            var o = d.data();
            if (!o || typeof o.k !== 'string' || typeof o.js !== 'string' || typeof o.i !== 'number') return;
            var g = by[o.k] || (by[o.k] = { n: o.n, p: {} }); g.p[o.i] = o.js;
        });
        CHAT_KEYS.forEach(function (k) {
            var g = by[k]; if (!g || !(g.n > 0)) return;
            var parts = [], i; for (i = 0; i < g.n; i++) { if (typeof g.p[i] !== 'string') return; parts.push(g.p[i]); }
            var remote = parts.join(''); try { JSON.parse(remote); } catch (e) { return; }
            var local = LS.getItem(k);
            try {
                if (MERGE_KEYS[k]) {
                    var m = mergeConvs(local, remote); if (!m) return;
                    if (m.json !== local) { LS.setItem(k, m.json); addedConvs += m.added; }
                } else if (isEmptyVal(local)) { LS.setItem(k, remote); needReload = true; restored++; }
            } catch (e) { return; } // مساحة الجهاز ناقصة
            if (LS.getItem(k) === remote) st.h[k] = hash(remote);
        });
        saveState(st);
        if (addedConvs) toast('رجّعنا ' + addedConvs + ' محادثة من حسابك 💬');
        else if (restored) toast('رجّعنا محادثاتك من حسابك 💬');
        if (needReload) reloadSoon();
    }
    function reloadSoon() {
        if (rl) return;
        rl = setInterval(function () {
            var last = 0; try { last = parseInt(sessionStorage.getItem('sp_acct_rl') || '0'); } catch (e) { }
            if (Date.now() - last < 30000) return;
            try { if (typeof cloudPushBlocked === 'function' && cloudPushBlocked()) return; } catch (e) { }
            var a = document.activeElement;
            if (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)) return;
            try { if (typeof isTimerRunning !== 'undefined' && isTimerRunning) return; } catch (e) { }
            try { if (typeof aiRequestInProgress !== 'undefined' && aiRequestInProgress) return; } catch (e) { }
            try { sessionStorage.setItem('sp_acct_rl', String(Date.now())); } catch (e) { }
            location.reload();
        }, 2500);
    }

    /* ---------- قايمة التحميلات (تفسير / ترجمة / خط) ---------- */
    var RES_RE = /^quran(Font|Tafsir|Translation)Downloaded:(.+)$/;
    var RES_T = { Font: 'font', Tafsir: 'tafsir', Translation: 'trans' };
    function localRes() {
        var out = [], i, k, m;
        for (i = 0; i < LS.length; i++) { k = LS.key(i); m = RES_RE.exec(k || ''); if (m && LS.getItem(k) === '1') out.push(RES_T[m[1]] + ':' + m[2]); }
        return out.sort();
    }
    function resDef(x) {
        var t = x.split(':')[0], id = x.slice(t.length + 1), arr;
        try {
            arr = t === 'font' ? QDS_FONTS : t === 'tafsir' ? QDS_TAFSIRS : t === 'trans' ? QDS_TRANSLATIONS : null;
            if (!arr) return null;
            var d = arr.find(function (z) { return z.id === id; });
            return (d && !d.builtIn) ? { t: t, id: id, name: d.name } : null;
        } catch (e) { return null; }
    }
    async function syncRes(f, uid) {
        var st = loadState(uid), now = localRes(), nowKey = now.join('|');
        if (st.ln === nowKey && st.rh) return; // مفيش تغيير من آخر مرة
        var ref = f.db.collection('users').doc(uid), doc = await ref.get(), remote = [];
        try { remote = (doc.exists && doc.data().app_resources && doc.data().app_resources.items) || []; } catch (e) { }
        var nowSet = {}, rm = {}, out = {};
        now.forEach(function (x) { nowSet[x] = 1; });
        (st.seen || []).forEach(function (x) { if (!nowSet[x]) rm[x] = 1; }); // اتمسح من الجهاز ده عمدًا
        remote.concat(now).forEach(function (x) { if (typeof x === 'string' && !rm[x]) out[x] = 1; });
        var list = Object.keys(out).sort(), h = hash(list.join('|'));
        if (h !== hash(remote.slice().sort().join('|'))) await ref.set({ app_resources: { items: list, at: Date.now() } }, { merge: true });
        st.seen = now; st.ln = nowKey; st.rh = h; saveState(st);
    }
    async function offerRes(f, uid) {
        var doc = await f.db.collection('users').doc(uid).get(), remote = [];
        try { remote = (doc.exists && doc.data().app_resources && doc.data().app_resources.items) || []; } catch (e) { }
        var st = loadState(uid), have = {}, dec = {};
        localRes().forEach(function (x) { have[x] = 1; });
        st.declined.forEach(function (x) { dec[x] = 1; });
        var miss = [];
        remote.forEach(function (x) { if (typeof x === 'string' && !have[x] && !dec[x]) { var d = resDef(x); if (d) miss.push(d); } });
        if (!miss.length) return;
        var names = miss.map(function (d) { return (d.t === 'font' ? 'خط ' : d.t === 'trans' ? 'ترجمة ' : '') + d.name; });
        setTimeout(async function () {
            var ok = false;
            try { ok = confirm('كنت محمّل على حسابك:\n• ' + names.join('\n• ') + '\n\nتحمّلهم تاني على الجهاز ده دلوقتي؟ (محتاج نت، وممكن ياخد شوية وقت)'); } catch (e) { }
            var st2 = loadState(uid);
            if (!ok) { st2.declined = st2.declined.concat(miss.map(function (d) { return d.t + ':' + d.id; })); saveState(st2); return; }
            toast('بدأ التحميل، سيب التطبيق مفتوح ⏳');
            for (var i = 0; i < miss.length; i++) {
                var d = miss[i];
                try {
                    if (d.t === 'font') await quranDownloadFont(d.id);
                    else if (d.t === 'tafsir') await quranDownloadTafsirFull(d.id);
                    else await quranDownloadTranslation(d.id);
                } catch (e) { }
            }
            toast('خلّصنا محاولة تحميل اللي كان عندك ✅');
        }, 4000);
    }

    /* ---------- التشغيل ---------- */
    async function tick(f, uid, my) {
        if (!ready || my !== session) return;
        try { await pushChats(f, uid); } catch (e) { try { console.warn('acct chats push', e && e.code); } catch (x) { } }
        try { await syncRes(f, uid); } catch (e) { try { console.warn('acct res sync', e && e.code); } catch (x) { } }
    }
    async function runSession(f, uid) {
        var my = ++session;
        ready = false;
        try { await pullChats(f, uid); ready = true; } catch (e) { try { console.warn('acct chats pull', e && e.code); } catch (x) { } }
        try { await offerRes(f, uid); } catch (e) { }
        if (my !== session) return;
        await tick(f, uid, my);
        if (timer) clearInterval(timer);
        timer = setInterval(function () { tick(f, uid, my); }, 120000);
        document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') tick(f, uid, my); });
    }
    function start(tries) {
        var f = fb();
        if (!f || typeof f.auth.onAuthStateChanged !== 'function') { if ((tries || 0) < 20) setTimeout(function () { start((tries || 0) + 1); }, 1000); return; }
        f.auth.onAuthStateChanged(function (u) {
            if (timer) { clearInterval(timer); timer = null; }
            ready = false; session++;
            if (u) runSession(f, u.uid);
        });
    }
    window.__acctTest = { split: split, mergeConvs: mergeConvs, hash: hash, pushChats: pushChats, pullChats: pullChats, syncRes: syncRes, localRes: localRes, resDef: resDef, PART: PART };
    setTimeout(function () { start(0); }, 2500);
})();
