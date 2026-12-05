/* pages/more/ai-coach/tools/alarms-page/_shared/ask-user-to-pick-file.js — دالة مشتركة: بتعرض كارت صغير فيه زرار «اختار الملف». المتصفح مبيفتحش منتقي الملفات غير بدوسة حقيقية من المستخدم نفسه، فالمدرب مبيقدرش يفتحه لوحده؛ الكارت ده هو اللي بيدّي المستخدم الدوسة. */
window.aiAskUserToPickFile = function (opts) {
    opts = opts || {};
    const old = document.getElementById('aiPickFilePrompt');
    if (old && typeof old.remove === 'function') old.remove();
    const box = document.createElement('div');
    box.id = 'aiPickFilePrompt';
    box.dir = 'rtl';
    box.style.cssText = 'position:fixed;left:12px;right:12px;bottom:110px;z-index:99999;max-width:420px;margin:0 auto;padding:12px 14px;border-radius:14px;background:#111827;color:#fff;box-shadow:0 8px 24px rgba(0,0,0,.35);font-size:.85rem;line-height:1.6;text-align:right;';
    const msg = document.createElement('div');
    msg.textContent = opts.message || 'اختار الملف من جهازك';
    msg.style.cssText = 'margin-bottom:10px;';
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:8px;';
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = opts.accept || 'audio/*';
    input.style.display = 'none';
    const pick = document.createElement('button');
    pick.type = 'button';
    pick.textContent = '📁 اختار الملف';
    pick.style.cssText = 'flex:1;padding:9px 12px;border:0;border-radius:10px;background:#16a34a;color:#fff;font-size:.85rem;font-weight:700;';
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.textContent = 'إلغاء';
    cancel.style.cssText = 'padding:9px 14px;border:0;border-radius:10px;background:#374151;color:#fff;font-size:.85rem;';
    pick.onclick = function () { input.click(); };
    cancel.onclick = function () { box.remove(); };
    input.onchange = function () {
        const file = input.files && input.files[0];
        box.remove();
        if (file && typeof opts.onFile === 'function') {
            try { opts.onFile(file); } catch (e) { try { showToast('حصلت مشكلة في معالجة الملف 😕'); } catch (_) {} }
        }
    };
    row.appendChild(pick);
    row.appendChild(cancel);
    box.appendChild(msg);
    box.appendChild(row);
    box.appendChild(input);
    document.body.appendChild(box);
    return true;
};
