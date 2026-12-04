/* pages/more/ai-coach/keys/keys.js — مدرب الذكاء الاصطناعي — Gemini API + Function Calling إعدادات المفتاح (صفحة الإعدادات) */
// ============================================================
// مدرب الذكاء الاصطناعي — Gemini API + Function Calling
// ============================================================

// -------- إعدادات المفتاح (صفحة الإعدادات) --------
function renderAIKeySettingsUI() {
    const box = document.getElementById('aiKeysList');
    const status = document.getElementById('aiApiKeyStatus');
    const usageLabel = document.getElementById('aiUsageCountLabel');
    const activeKeyLabel = document.getElementById('aiActiveKeyLabel');
    const logged = !!(typeof fbAuth !== 'undefined' && fbAuth && fbAuth.currentUser);
    const meta = aiUserKeyMeta();
    const legacy = localStorage.getItem('app_gemini_api_key');
    const ctx = peekActiveAIKeyContext();
    if (box) {
        box.textContent = '';
        const mkBtn = (txt, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn-secondary'; b.style.cssText = 'padding:5px 10px;font-size:0.72rem;'; b.textContent = txt; b.addEventListener('click', fn); return b; };
        meta.forEach((k, i) => {
            let used = 0, exhausted = false;
            if (aiUserPoolOn) { try { ensureDailyResetForKey(i); used = getDefaultAIKeyUsage(i); exhausted = isDefaultKeyExhaustedToday(i); } catch (e) {} }
            const row = document.createElement('div');
            row.style.cssText = 'display:flex;align-items:center;gap:8px;padding:9px 10px;margin-top:6px;border:1px solid var(--card-border);border-radius:12px;flex-wrap:wrap;';
            const info = document.createElement('div'); info.style.cssText = 'flex:1;min-width:140px;';
            const t1 = document.createElement('div'); t1.style.cssText = 'font-size:0.82rem;font-weight:700;';
            t1.textContent = '🔑 ' + (k.label || ('مفتاح ' + (i + 1))) + '  ••••' + (k.last4 || '');
            const t2 = document.createElement('div'); t2.style.cssText = 'font-size:0.72rem;opacity:.75;margin-top:2px;';
            t2.textContent = (exhausted ? '⛔ خلص حصته النهاردة' : '✅ شغال') + ' — النهاردة: ' + used + ' / ' + AI_REQUEST_LIMIT;
            info.appendChild(t1); info.appendChild(t2); row.appendChild(info);
            row.appendChild(mkBtn('تجربة', () => aiUkTestKey(k.id)));
            row.appendChild(mkBtn('🗑️', () => aiUkRemoveKey(k.id)));
            box.appendChild(row);
        });
        if (legacy && !meta.length) {
            const row = document.createElement('div');
            row.style.cssText = 'display:flex;align-items:center;gap:8px;padding:9px 10px;margin-top:6px;border:1px dashed var(--card-border);border-radius:12px;flex-wrap:wrap;';
            const info = document.createElement('div'); info.style.cssText = 'flex:1;min-width:140px;font-size:0.78rem;';
            info.textContent = '🔑 مفتاح قديم على الجهاز ده — هيتنقل لحسابك تلقائيًا أول ما تسجل دخول';
            row.appendChild(info); row.appendChild(mkBtn('🗑️', clearAIApiKey)); box.appendChild(row);
        }
    }
    if (status) {
        if (meta.length) status.textContent = '✅ عندك ' + meta.length + ' مفتاح شخصي على حسابك. المساعد بيدور عليهم طلب طلب، وبيتخطّى أي مفتاح يخلص حصته. المفاتيح مخزّنة على السيرفر مشفّرة ومربوطة بحسابك، ومش بتتكتب على الجهاز ولا في النسخ الاحتياطية.';
        else if (!logged) status.textContent = '🔒 سجّل دخول بحسابك الأول عشان تقدر تضيف مفاتيحك. لحد وقتها المساعد شغال بالمفاتيح الافتراضية.';
        else status.textContent = 'مفيش مفاتيح شخصية على حسابك. المساعد شغال دلوقتي بالمفاتيح الافتراضية (' + AI_GW_DEFAULT_COUNT + ' مفاتيح بالدور). ضيف مفتاحك أو أكتر من فوق.';
    }
    if (usageLabel) usageLabel.textContent = ctx.storageKey ? (parseInt(localStorage.getItem(ctx.storageKey)) || 0) : AI_REQUEST_LIMIT;
    if (activeKeyLabel) {
        if (!ctx.key) activeKeyLabel.textContent = '⚠️ كل المفاتيح المتاحة استهلكت حدها الأقصى النهاردة.';
        else if (aiUserPoolOn) activeKeyLabel.textContent = 'بيشتغل دلوقتي على مفتاحك رقم ' + (ctx.index + 1) + ' من ' + meta.length + '.';
        else if (ctx.isDefault) activeKeyLabel.textContent = 'بيشتغل دلوقتي على المفتاح الافتراضي رقم ' + (ctx.index + 1) + ' من ' + AI_GW_DEFAULT_COUNT + '.';
        else activeKeyLabel.textContent = 'بيشتغل دلوقتي على مفتاحك القديم المسجّل على الجهاز.';
    }
}

// -------- مفاتيح المستخدم الشخصية: بتتخزن مشفّرة على السيرفر مربوطة بالحساب، والتطبيق بيجيبها مرة في الجلسة ويحطها في الذاكرة بس --------
const AI_UK_FORMAT = /^(AIza[0-9A-Za-z_-]{35}|AQ\.[0-9A-Za-z_-]{20,120})$/;
async function aiUkApi(method, path, body) {
    const gw = window.__aiUKW || ''; if (!gw) throw { code: 'nogw' };
    const tok = window.__aiIdToken ? await window.__aiIdToken() : '';
    if (!tok) throw { code: 'noauth' };
    const headers = { Authorization: 'Bearer ' + tok }; if (body) headers['Content-Type'] = 'application/json';
    const ctl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    const tm = ctl ? setTimeout(function () { try { ctl.abort(); } catch (e) {} }, 25000) : 0;
    let res;
    try { res = await fetch(gw + path, { method, headers, body: body ? JSON.stringify(body) : undefined, signal: ctl ? ctl.signal : undefined }); }
    catch (e) { if (e && e.name === 'AbortError') throw { code: 'timeout', message: 'الطلب اتأخر أكتر من 25 ثانية ومارد' }; throw e; }
    finally { if (tm) clearTimeout(tm); }
    let data = {}; try { data = await res.json(); } catch (e) {}
    return { status: res.status, data };
}
function aiUkSetMeta(list) {
    try { if (list && list.length) localStorage.setItem('sp_ai_uk_meta', JSON.stringify(list)); else localStorage.removeItem('sp_ai_uk_meta'); } catch (e) {}
    aiApplyKeyPool();
    try { renderAIKeySettingsUI(); } catch (e) {}
    try { if (document.getElementById('section-ai-assistant')?.classList.contains('active')) renderAIAssistantView(); } catch (e) {}
}
async function aiUkMigrateLegacy() {
    const old = localStorage.getItem('app_gemini_api_key'); if (!old || !AI_UK_FORMAT.test(old)) return;
    try {
        let r = await aiUkApi('POST', '/user-keys', { key: old });
        if (r.status === 422 && r.data.error === 'unverified') r = await aiUkApi('POST', '/user-keys', { key: old, force: true });
        if ((r.status === 200 && r.data.ok) || (r.status === 409 && r.data.error === 'duplicate')) {
            localStorage.removeItem('app_gemini_api_key');
            try { if (window.__aiUkLoad) await window.__aiUkLoad(); } catch (e) {}
            renderAIKeySettingsUI();
            showToast('🔐 نقلنا مفتاحك لحسابك على السيرفر');
        }
    } catch (e) {}
}
async function aiUkRefresh() {
    if (!(typeof fbAuth !== 'undefined' && fbAuth && fbAuth.currentUser)) return false;
    try {
        const r = window.__aiUkLoad ? await window.__aiUkLoad() : { ok: false };
        if (r && r.ok) { await aiUkMigrateLegacy(); return true; }
    } catch (e) {}
    return false;
}
function aiUkDlg(msg, ask) {
    return new Promise(function (resolve) {
        try {
            var o = document.createElement('div');
            o.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:18px;direction:rtl;';
            var b = document.createElement('div');
            b.style.cssText = 'background:#fff;color:#111;border-radius:16px;max-width:420px;width:100%;padding:18px;font:600 15px/1.8 Tajawal,sans-serif;white-space:pre-wrap;max-height:80vh;overflow:auto;box-shadow:0 10px 40px rgba(0,0,0,.4);';
            b.textContent = msg;
            var r = document.createElement('div'); r.style.cssText = 'display:flex;gap:10px;margin-top:14px;';
            function done(v) { try { o.remove(); } catch (e) {} resolve(v); }
            function btn(t, v, main) { var x = document.createElement('button'); x.type = 'button'; x.textContent = t; x.style.cssText = 'flex:1;padding:11px;border:0;border-radius:12px;font:700 15px Tajawal,sans-serif;background:' + (main ? '#0f8a6c' : '#e5e7eb') + ';color:' + (main ? '#fff' : '#111') + ';'; x.onclick = function () { done(v); }; return x; }
            if (ask) { r.appendChild(btn('أيوه، احفظه', true, true)); r.appendChild(btn('لأ', false, false)); } else r.appendChild(btn('تمام', true, true));
            b.appendChild(r); o.appendChild(b); document.body.appendChild(o);
        } catch (e) { resolve(ask ? false : true); }
    });
}
function aiUkWhy(d) {
    return d.reason === 'API_KEY_HTTP_REFERRER_BLOCKED' ? 'المفتاح مقيّد بمواقع أو تطبيق معيّن.'
         : d.reason === 'API_KEY_IP_ADDRESS_BLOCKED' ? 'المفتاح مقيّد بعناوين معيّنة.'
         : d.reason === 'SERVICE_DISABLED' ? 'خدمة Gemini مش مفعّلة على مشروع المفتاح ده.'
         : 'جوجل رفض فحص المفتاح (' + (d.status || '?') + ').';
}
async function saveAIApiKey() {
    const input = document.getElementById('aiApiKeyInput');
    const raw = ((input && input.value) || '').replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF\u00AD"'`“”‘’«»]/g, '');
    const keys = Array.from(new Set(raw.split(/[\s,;،]+/).map(x => x.trim()).filter(Boolean)));
    if (!keys.length) { showToast('الصق المفتاح الأول ✍️'); return; }
    if (!(typeof fbAuth !== 'undefined' && fbAuth && fbAuth.currentUser)) { aiUkDlg('سجّل دخول بحسابك الأول من الإعدادات، وبعدين ضيف مفاتيحك. كده بتتحفظ مربوطة بحسابك وبأمان.', false); return; }
    const good = keys.filter(k => AI_UK_FORMAT.test(k)), badFmt = keys.length - good.length;
    if (!good.length) { aiUkDlg('⚠️ اللي لصقته مش شكل مفتاح Gemini API صحيح.\n\nالمفتاح بيبدأ بـ AIza (39 حرف) أو AQ. — انسخه كامل من Google AI Studio.', false); return; }
    const btn = document.getElementById('aiApiKeyAddBtn'); if (btn) btn.disabled = true;
    showToast('بيتأكد من المفاتيح مع جوجل... ⏳');
    let added = 0, dup = 0, invalid = 0, skipped = 0, other = 0, limit = false, down = false, lastKeys = null, why = '', authProblem = false;
    try {
        for (const k of good) {
            try {
                let r = await aiUkApi('POST', '/user-keys', { key: k });
                if (r.status === 422 && r.data.error === 'unverified') {
                    if (await aiUkDlg('⚠️ ' + aiUkWhy(r.data) + '\n\nده مش معناه إن المفتاح غلط. تحب تحفظه برضو وتجرّبه في المساعد؟', true)) r = await aiUkApi('POST', '/user-keys', { key: k, force: true });
                    else { skipped++; continue; }
                }
                if (r.status === 200 && r.data.ok) { added++; if (r.data.keys) lastKeys = r.data.keys; }
                else if (r.data.error === 'duplicate') dup++;
                else if (r.data.error === 'invalid') invalid++;
                else if (r.data.error === 'limit') { limit = true; break; }
                else if (r.status === 401) { authProblem = true; why = 'HTTP 401 ' + (r.data.error || ''); break; }
                else if (r.status === 404 || r.status === 503) { down = true; why = 'HTTP ' + r.status + ' ' + (r.data.error || ''); break; }
                else { other++; why = 'HTTP ' + r.status + (r.data.error ? ' ' + r.data.error : '') + (r.data.message ? ' ' + String(r.data.message).slice(0, 80) : ''); }
            } catch (e) { if (e && e.code === 'timeout') { other++; why = e.message; } else if (e && e.code === 'noauth') { authProblem = true; why = 'noauth (مفيش توكن دخول)'; break; } if (e && e.code === 'nogw') { down = true; why = 'nogw'; break; } other++; why = 'اتصال: ' + ((e && (e.name + ': ' + e.message)) || 'خطأ شبكة') + (navigator.onLine === false ? ' (أوفلاين)' : ''); }
        }
    } finally { if (btn) btn.disabled = false; }
    if (added) { /* نعيد تحميل المفاتيح مرة واحدة (الذاكرة + القايمة بيتظبطوا مع بعض) */
        let lr = null; try { lr = window.__aiUkLoad ? await window.__aiUkLoad() : null; } catch (e) {}
        if (!(lr && lr.ok) && lastKeys) { try { window.__aiUk && window.__aiUk.clear(); } catch (e) {} aiUkSetMeta(lastKeys); }
    }
    const parts = [];
    if (added) parts.push('✅ اتضاف ' + added + ' مفتاح');
    if (dup) parts.push(dup + ' كان مضاف قبل كده');
    if (invalid) parts.push('❌ ' + invalid + ' جوجل قال إنه مش صالح');
    if (badFmt) parts.push(badFmt + ' شكله غلط');
    if (skipped) parts.push(skipped + ' اتسابوا من غير حفظ');
    if (limit) parts.push('وصلت للحد الأقصى (10 مفاتيح)');
    if (other) parts.push(other + ' فشلوا، جرّب تاني');
    if (authProblem) parts.push('⚠️ جلسة الدخول مش سليمة — اعمل تسجيل خروج وادخل تاني وجرّب');
    if (down) parts.push('⚠️ خدمة حفظ المفاتيح مش شغالة دلوقتي، جرّب بعد شوية');
    if (why && (other || down || authProblem)) { parts.push('🔍 السبب: ' + why); try { console.warn('[UK add fail]', why); } catch (e) {} }
    if (input && (added || dup)) input.value = '';
    const total = aiUserKeyMeta().length;
    if (added && total) parts.push('عندك دلوقتي ' + total + ' مفتاح');
    if (added && !invalid && !limit && !down && !other && !badFmt && !authProblem) showToast(parts.join(' — '));
    else await aiUkDlg(parts.join('\n'), false);
}
async function aiUkRemoveKey(id) {
    if (!confirm('تمسح المفتاح ده من حسابك؟')) return;
    try {
        const r = await aiUkApi('DELETE', '/user-keys/' + encodeURIComponent(id));
        if (r.status === 200 && r.data.ok) {
            let lr = null; try { lr = window.__aiUkLoad ? await window.__aiUkLoad() : null; } catch (e) {}
            if (!(lr && lr.ok)) { try { window.__aiUk && window.__aiUk.clear(); } catch (e) {} aiUkSetMeta(r.data.keys || []); }
            showToast('تم مسح المفتاح'); return;
        }
        showToast('⚠️ تعذّر مسح المفتاح، جرّب تاني');
    } catch (e) { showToast('⚠️ تعذّر مسح المفتاح، تأكد من الإنترنت'); }
}
async function aiUkTestKey(id) {
    showToast('بيجرّب المفتاح... ⏳');
    try {
        const r = await aiUkApi('POST', '/user-keys/' + encodeURIComponent(id) + '/test');
        if (r.status === 200 && r.data.ok) showToast('✅ المفتاح شغال');
        else if (r.status === 200) showToast('⚠️ جوجل رفض المفتاح (' + (r.data.status || '?') + ')');
        else showToast('⚠️ تعذّرت التجربة، جرّب تاني');
    } catch (e) { showToast('⚠️ تعذّرت التجربة، تأكد من الإنترنت'); }
}
// مسح مفتاح قديم متسجّل على الجهاز نفسه (قبل النقل للحساب)
function clearAIApiKey() {
    if (!confirm('تمسح المفتاح القديم المسجّل على الجهاز؟')) return;
    localStorage.removeItem('app_gemini_api_key');
    renderAIKeySettingsUI();
    showToast('تم مسح المفتاح');
}

function resetAIUsageCounter() {
    if (!confirm('تصفير عداد الطلبات؟ (استخدمه بس لو ضفت مفتاح جديد فعلاً)')) return;
    const legacy = !aiUserPoolOn && localStorage.getItem('app_gemini_api_key');
    if (legacy) {
        localStorage.setItem('app_ai_usage_count', '0');
    } else {
        // بنصفّر كل مفاتيح الدوران الحالية (الافتراضية أو الشخصية) مع بعض، ونشيل علامة "خلص حصته"، ونرجّع الدور لأول مفتاح
        const today = new Date().toISOString().slice(0, 10);
        for (let i = 0; i < AI_DEFAULT_KEYS_B64.length; i++) {
            localStorage.setItem(aiUsageKeyName(i), '0');
            localStorage.removeItem('app_ai_key_exhausted_' + aiUkSfx() + i);
            localStorage.setItem('app_ai_usage_reset_date_' + aiUkSfx() + i, today);
        }
        localStorage.setItem('app_ai_default_key_pointer' + (aiUserPoolOn ? '_uk' : ''), '0');
    }
    aiUsageCount = loadAIUsageCount();
    renderAIKeySettingsUI();
    if (document.getElementById('section-ai-assistant')?.classList.contains('active')) renderAIAssistantView();
    showToast('تم تصفير العداد');
}

function closeSectionOpenSettings() {
    openSettingsModal();
}

