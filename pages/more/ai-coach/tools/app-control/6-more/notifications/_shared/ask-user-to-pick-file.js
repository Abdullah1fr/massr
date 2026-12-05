/* pages/more/ai-coach/tools/app-control/6-more/notifications/_shared/ask-user-to-pick-file.js — دالة مشتركة: بتعرض نافذة صغيرة في نص الشاشة فيها زرار «اختار الملف». المتصفح مبيفتحش منتقي الملفات غير بدوسة حقيقية من المستخدم نفسه، فالمدرب مبيقدرش يفتحه لوحده؛ النافذة دي هي اللي بتدّي المستخدم الدوسة. بتظهر فوق أي صفحة (وفوق شاشة المكالمة)، وتتقفل بالإلغاء أو بالدوس بره النافذة أو لوحدها بعد دقيقتين. */
window.aiAskUserToPickFile = function (opts) {
    opts = opts || {};
    const old = document.getElementById('aiPickFilePrompt');
    if (old && typeof old.remove === 'function') old.remove();
    const overlay = document.createElement('div');
    overlay.id = 'aiPickFilePrompt';
    overlay.dir = 'rtl';
    if (overlay.setAttribute) { overlay.setAttribute('role', 'dialog'); overlay.setAttribute('aria-modal', 'true'); }
    overlay.style.cssText = 'position:fixed;top:0;right:0;bottom:0;left:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.5);';
    const card = document.createElement('div');
    card.style.cssText = 'width:100%;max-width:380px;box-sizing:border-box;padding:20px 16px 14px;border-radius:20px;background:#111827;color:#fff;box-shadow:0 14px 40px rgba(0,0,0,.5);font-size:.9rem;line-height:1.7;text-align:center;';
    const msg = document.createElement('div');
    msg.textContent = opts.message || 'اختار الملف من جهازك';
    msg.style.cssText = 'margin-bottom:14px;';
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = opts.accept || 'audio/*';
    input.style.display = 'none';
    const pick = document.createElement('button');
    pick.type = 'button';
    pick.textContent = '📁 اختار الملف';
    pick.style.cssText = 'display:block;width:100%;min-height:48px;padding:12px 16px;border:0;border-radius:14px;background:#16a34a;color:#fff;font-size:1rem;font-weight:800;font-family:inherit;';
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.textContent = 'إلغاء';
    cancel.style.cssText = 'display:block;width:100%;margin-top:8px;padding:10px 16px;border:0;border-radius:12px;background:transparent;color:#9ca3af;font-size:.85rem;font-family:inherit;';
    pick.onclick = function () { input.click(); };
    cancel.onclick = function () { overlay.remove(); };
    overlay.onclick = function (e) { if (e && e.target === overlay) overlay.remove(); };
    input.onchange = function () {
        const file = input.files && input.files[0];
        overlay.remove();
        if (file && typeof opts.onFile === 'function') {
            try { opts.onFile(file); } catch (e) { try { showToast('حصلت مشكلة في معالجة الملف 😕'); } catch (_) {} }
        }
    };
    card.appendChild(msg);
    card.appendChild(pick);
    card.appendChild(cancel);
    card.appendChild(input);
    overlay.appendChild(card);
    document.body.appendChild(overlay);
    // أمان: لو المستخدم نسي النافذة مفتوحة، متفضلش حاجبة التطبيق
    if (typeof setTimeout === 'function') setTimeout(function () { try { overlay.remove(); } catch (e) {} }, 120000);
    return true;
};
