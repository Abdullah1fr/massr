/* coach/quiz.js — الاختبار التفاعلي: كل سؤال في كارت لوحده، والحل والتصحيح في نفس المكان (من غير ما الشات يتحرك).
   فوق كل سؤال: زرار يقرا السؤال بصوت، وزرار «ساعدني» (مكالمة مع المدرب جوه الكارت).
   صورة السؤال: رابط جاهز، أو بحث صور (image_query)، أو رسمة SVG، والمدرب يقدر يضيفها بأداة quiz_visual. */
(function () {
'use strict';
if (window.CoachQuiz) return;

const $ = id => document.getElementById(id);
const KEY = 'app_quiz_state_v1';
const LET = ['أ', 'ب', 'ج', 'د', 'هـ', 'و'];
const SPOKEN = ['الأول', 'التاني', 'التالت', 'الرابع', 'الخامس', 'السادس'];
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const toast = m => { try { showToast(m); } catch (e) {} };
const clip = (s, n) => { s = String(s || ''); return s.length > n ? s.slice(0, n) + '…' : s; };
const httpUrl = u => (typeof u === 'string' && /^https?:\/\/[^\s"'<>]+$/i.test(u)) ? u : '';
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
const plain = s => String(s || '').replace(/\$+/g, ' ').replace(/\\[a-zA-Z]+/g, ' ').replace(/[*_`#{}\\]/g, '').replace(/\s+/g, ' ').trim();
const chatBox = () => $('aiChatMessages');
const callOn = () => typeof aiLiveCallActive !== 'undefined' && aiLiveCallActive;

const svgI = (d, w) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (w || 2) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
const IC = {
    speak: svgI('<path d="M11 5L6.5 9H3v6h3.5L11 19z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.5 6.2a8.2 8.2 0 0 1 0 11.6"/>'),
    stop: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2.5"/></svg>',
    help: svgI('<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="13.5" width="4.2" height="6" rx="1.8"/><rect x="16.8" y="13.5" width="4.2" height="6" rx="1.8"/><path d="M19 19.5c-.8 1.2-2.6 1.8-5 1.8"/>'),
    mic: svgI('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
    micOff: svgI('<path d="M9 9v2a3 3 0 0 0 5.1 2.1M15 9.4V6a3 3 0 0 0-5.7-1.3"/><path d="M5 11a7 7 0 0 0 11 5.7M19 11a7 7 0 0 1-.7 3M12 18v3M4 4l16 16"/>'),
    x: svgI('<path d="M6 6l12 12M18 6L6 18"/>', 2.4),
    ok: svgI('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 3),
    bad: svgI('<path d="M7 7l10 10M17 7L7 17"/>', 3),
    send: svgI('<path d="M20 4L4 11l7 2 2 7z"/>'),
    bulb: svgI('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z"/>')
};

(function css() {
    const st = el('style'); st.id = 'coachQuizCss';
    st.textContent = `
.ai-msg-bot.cq-host{background:transparent!important;border:0!important;box-shadow:none!important;padding-left:0!important;padding-right:0!important;width:100%;max-width:100%!important}
.ai-msg-wrap.cq-wrap{align-self:stretch!important;width:100%!important;max-width:100%!important}
.cq{width:100%;max-width:520px;direction:rtl;text-align:right;color:var(--text-primary,#f5f7fb);display:flex;flex-direction:column;gap:12px;white-space:normal;line-height:1.5;flex-shrink:0;font-family:inherit}
.aix .cq{margin:.6em 0}
.cq button{font-family:inherit;-webkit-tap-highlight-color:transparent}
.cq button:focus-visible{outline:2px solid var(--accent,#14b8a6);outline-offset:2px}
.cq svg{display:block}
.cq-head{display:flex;flex-direction:column;gap:7px;padding:2px 4px}
.cq-title{display:flex;align-items:baseline;justify-content:space-between;gap:10px}
.cq-title b{font-size:.95rem;font-weight:900}
.cq-title span{font-size:.7rem;color:var(--text-secondary,#8b96b3);font-weight:700;white-space:nowrap}
.cq-prog{display:flex;gap:4px;height:5px}
.cq-prog i{flex:1;border-radius:9px;background:var(--card-border,rgba(127,127,127,.25));transition:background .35s}
.cq-prog i.ok{background:#22c55e}.cq-prog i.bad{background:#ef4444}.cq-prog i.done{background:var(--accent,#14b8a6)}
.cq-card{position:relative;border-radius:20px;background:var(--card-bg,#101a2b);border:1px solid var(--card-border,rgba(127,127,127,.22));padding:12px 13px 14px;box-shadow:0 12px 30px -24px rgba(0,0,0,.65);overflow:hidden;transition:border-color .35s}
.cq-card::before{content:'';position:absolute;top:0;bottom:0;right:0;width:3px;background:var(--accent,#14b8a6);opacity:0;transition:opacity .3s,background .3s}
.cq-card.helping{border-color:color-mix(in srgb,var(--accent,#14b8a6) 60%,transparent)}
.cq-card.helping::before{opacity:1}
.cq-card.good{border-color:color-mix(in srgb,#22c55e 50%,transparent)}
.cq-card.good::before{opacity:1;background:#22c55e}
.cq-card.wrong{border-color:color-mix(in srgb,#ef4444 45%,transparent)}
.cq-card.wrong::before{opacity:1;background:#ef4444}
.cq-top{display:flex;align-items:center;gap:8px;margin-bottom:10px}
.cq-num{display:flex;align-items:center;gap:7px;font-size:.68rem;font-weight:800;color:var(--text-secondary,#8b96b3);min-width:0}
.cq-num b{display:flex;align-items:center;justify-content:center;min-width:26px;height:26px;padding:0 6px;border-radius:9px;font-size:.78rem;color:var(--accent,#14b8a6);background:color-mix(in srgb,var(--accent,#14b8a6) 15%,transparent)}
.cq-num span{white-space:nowrap}
.cq-sp{flex:1}
.cq-read{flex:0 0 36px;width:36px;height:36px;padding:0;border-radius:50%;border:1px solid var(--card-border,rgba(127,127,127,.25));background:var(--input-bg,rgba(127,127,127,.12));color:var(--text-primary,#fff);display:flex;align-items:center;justify-content:center;cursor:pointer;position:relative;transition:transform .12s,background .2s,color .2s}
.cq-read svg{width:18px;height:18px}
.cq-read:active,.cq-help:active,.cq-opt:active{transform:scale(.97)}
.cq-read[data-s=loading]::after{content:'';position:absolute;inset:-2px;border-radius:50%;border:2px solid transparent;border-top-color:var(--accent,#14b8a6);animation:cqSpin .8s linear infinite}
.cq-read[data-s=playing]{background:var(--accent,#14b8a6);border-color:transparent;color:#fff;animation:cqBeat 1.2s ease-in-out infinite}
.cq-help{flex:0 0 auto;height:36px;padding:0 13px;border-radius:99px;border:0;cursor:pointer;display:flex;align-items:center;gap:6px;font-size:.76rem;font-weight:800;color:#fff;background:linear-gradient(135deg,var(--accent,#14b8a6),color-mix(in srgb,var(--accent,#14b8a6) 55%,#2563eb));box-shadow:0 6px 16px -9px var(--accent,#14b8a6);transition:transform .12s,opacity .2s}
.cq-help svg{width:17px;height:17px}
.cq-card.helping .cq-help{background:var(--input-bg,rgba(127,127,127,.14));color:var(--text-primary,#fff);box-shadow:none}
.cq-q{font-size:.94rem;font-weight:800;line-height:1.8;margin:0 0 11px;unicode-bidi:plaintext;text-align:right;overflow-wrap:anywhere}
.cq-q p{margin:0}
.cq-fig{margin:0 0 12px;position:relative;border-radius:15px;overflow:hidden;background:linear-gradient(145deg,color-mix(in srgb,var(--accent,#14b8a6) 9%,var(--input-bg,rgba(127,127,127,.1))),var(--input-bg,rgba(127,127,127,.1)));border:1px solid var(--card-border,rgba(127,127,127,.18))}
.cq-fig:empty:not(.wait){display:none}
.cq-fig.photo{aspect-ratio:16/10}
.cq-fig.photo img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;opacity:0;transition:opacity .35s;cursor:zoom-in}
.cq-fig.photo img.on{opacity:1}
.cq-fig.draw{padding:10px}
.cq-fig.draw img{display:block;width:100%;height:auto;max-height:300px;object-fit:contain;cursor:zoom-in}
.cq-fig.wait::after{content:attr(data-wait);position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:.72rem;font-weight:700;color:var(--text-secondary,#8b96b3);background:linear-gradient(100deg,transparent 30%,color-mix(in srgb,var(--accent,#14b8a6) 13%,transparent) 50%,transparent 70%);background-size:250% 100%;animation:cqShine 1.5s linear infinite}
.cq-cap{position:absolute;left:8px;bottom:7px;max-width:80%;padding:2px 9px;border-radius:99px;font-size:.58rem;font-weight:700;color:#fff;background:rgba(0,0,0,.55);text-decoration:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;direction:ltr}
.cq-fig.draw .cq-cap{position:static;display:block;max-width:100%;text-align:center;background:none;color:var(--text-secondary,#8b96b3);direction:rtl;white-space:normal}
.cq-fig.draw.paper{background:#f8fafc;border-color:rgba(100,116,139,.22);padding:6px;animation:cqFade .3s ease}
.cq-fig.draw.paper img{max-height:340px}
.cq-fig.draw.paper .cq-cap{color:#64748b;font-size:.66rem;padding:3px 0 0}
.cq-fig.miss{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:4px 10px;padding:14px 12px;text-align:center;border-style:dashed}
.cq-fig.miss b{width:100%;font-size:.78rem;color:var(--text-primary,#e8eefc)}
.cq-fig.miss span{font-size:.7rem;color:var(--text-secondary,#8b96b3)}
.cq-fig.miss .cq-figretry{border:1px solid var(--accent,#14b8a6);background:transparent;color:var(--accent,#14b8a6);border-radius:999px;padding:4px 14px;font-weight:800;font-size:.72rem;font-family:inherit;cursor:pointer}
.cq-opts{display:flex;flex-direction:column;gap:8px}
.cq-opt{display:flex;align-items:center;gap:11px;width:100%;min-height:48px;padding:9px 11px;border-radius:14px;border:1.5px solid var(--card-border,rgba(127,127,127,.25));background:var(--input-bg,rgba(127,127,127,.1));color:var(--text-primary,#fff);text-align:right;font-size:.83rem;font-weight:600;cursor:pointer;transition:border-color .2s,background .2s,opacity .25s,transform .12s}
.cq-opt i{flex:0 0 28px;height:28px;border-radius:9px;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:.74rem;font-weight:900;background:var(--card-border,rgba(127,127,127,.22));transition:background .2s,color .2s}
.cq-opt i svg{width:15px;height:15px}
.cq-opt span{flex:1;min-width:0;line-height:1.6;unicode-bidi:plaintext;text-align:right;overflow-wrap:anywhere}
.cq-opt span p{margin:0}
.cq-opt[aria-checked=true]{border-color:var(--accent,#14b8a6);background:color-mix(in srgb,var(--accent,#14b8a6) 13%,transparent)}
.cq-opt[aria-checked=true] i{background:var(--accent,#14b8a6);color:#fff}
.cq-card.graded .cq-opt{cursor:default;transform:none}
.cq-card.graded .cq-opt:not(.ok):not(.bad):not([aria-checked=true]){opacity:.5}
.cq-opt.ok{border-color:#22c55e!important;background:color-mix(in srgb,#22c55e 15%,transparent)!important;opacity:1!important}
.cq-opt.ok i{background:#22c55e!important;color:#fff!important;animation:cqPop .4s cubic-bezier(.2,1.7,.4,1)}
.cq-opt.bad{border-color:#ef4444!important;background:color-mix(in srgb,#ef4444 13%,transparent)!important;animation:cqShake .38s ease}
.cq-opt.bad i{background:#ef4444!important;color:#fff!important}
.cq-multi{font-size:.66rem;color:var(--text-secondary,#8b96b3);font-weight:700;margin:-4px 0 8px}
.cq-foot{display:flex;align-items:center;gap:8px;margin-top:11px}
.cq-check{flex:1;height:42px;border:0;border-radius:13px;font-size:.82rem;font-weight:900;color:#fff;background:var(--accent,#14b8a6);cursor:pointer;transition:opacity .2s,transform .12s}
.cq-check:disabled{background:var(--input-bg,rgba(127,127,127,.14));color:var(--text-secondary,#8b96b3);cursor:default}
.cq-hintbtn{flex:0 0 auto;height:42px;padding:0 13px;border-radius:13px;border:1px solid var(--card-border,rgba(127,127,127,.25));background:transparent;color:var(--text-primary,#fff);font-size:.74rem;font-weight:800;display:flex;align-items:center;gap:5px;cursor:pointer}
.cq-hintbtn svg{width:16px;height:16px;color:#f59e0b}
.cq-card.graded .cq-foot{display:none}
.cq-note{margin-top:10px;padding:10px 12px;border-radius:13px;font-size:.76rem;line-height:1.85;background:var(--input-bg,rgba(127,127,127,.1));border-right:3px solid var(--nc,var(--accent,#14b8a6));animation:cqIn .3s ease both;unicode-bidi:plaintext;text-align:right;overflow-wrap:anywhere}
.cq-note b{display:block;color:var(--nc,var(--accent,#14b8a6));font-size:.72rem;margin-bottom:2px}
.cq-note p{margin:0}
.cq-note.hint{--nc:#f59e0b}.cq-note.good{--nc:#22c55e}.cq-note.wrong{--nc:#ef4444}
.cq-end{display:flex;align-items:center;gap:14px;border-radius:20px;padding:15px;background:linear-gradient(135deg,color-mix(in srgb,var(--accent,#14b8a6) 16%,var(--card-bg,#101a2b)),var(--card-bg,#101a2b) 70%);border:1px solid var(--card-border,rgba(127,127,127,.22));animation:cqIn .4s ease both;flex-wrap:wrap}
.cq-ring{--p:0;flex:0 0 72px;width:72px;height:72px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:conic-gradient(var(--rc,#22c55e) calc(var(--p)*1%),var(--card-border,rgba(127,127,127,.25)) 0)}
.cq-ring b{width:58px;height:58px;border-radius:50%;background:var(--card-bg,#101a2b);display:flex;align-items:center;justify-content:center;font-size:.95rem;font-weight:900;direction:ltr}
.cq-end-t{flex:1;min-width:150px}
.cq-end-t b{display:block;font-size:.92rem;font-weight:900}
.cq-end-t span{display:block;font-size:.72rem;color:var(--text-secondary,#8b96b3);line-height:1.7}
.cq-end-a{display:flex;gap:8px;width:100%}
.cq-end-a button{flex:1;height:40px;border-radius:12px;font-size:.76rem;font-weight:800;cursor:pointer;border:1px solid var(--card-border,rgba(127,127,127,.25));background:var(--input-bg,rgba(127,127,127,.12));color:var(--text-primary,#fff)}
.cq-end-a button.main{border:0;background:var(--accent,#14b8a6);color:#fff}
/* لوحة المساعدة الصوتية جوه الكارت */
.cq-voice{display:grid;grid-template-rows:0fr;transition:grid-template-rows .34s cubic-bezier(.3,.8,.3,1),margin .34s;margin:0}
.cq-voice.on{grid-template-rows:1fr;margin:0 0 12px}
.cq-voice>div{overflow:hidden;min-height:0}
.cq-v-box{border-radius:16px;padding:10px;background:linear-gradient(140deg,color-mix(in srgb,var(--accent,#14b8a6) 17%,transparent),color-mix(in srgb,var(--accent,#14b8a6) 5%,transparent));border:1px solid color-mix(in srgb,var(--accent,#14b8a6) 32%,transparent)}
.cq-v-row{display:flex;align-items:center;gap:10px}
.cq-v-orb{flex:0 0 46px;width:46px;height:46px;display:flex;align-items:center;justify-content:center}
.cq-v-orb .co-orb{width:44px;height:44px;flex:0 0 44px;--s:44px}
.cq-v-m{flex:1;min-width:0}
.cq-v-m b{display:block;font-size:.78rem;font-weight:900}
.cq-v-m small{display:block;font-size:.66rem;color:var(--text-secondary,#8b96b3);line-height:1.6}
.cq-v-btn{flex:0 0 36px;width:36px;height:36px;padding:0;border-radius:50%;border:0;display:flex;align-items:center;justify-content:center;background:var(--card-bg,#101a2b);color:var(--text-primary,#fff);cursor:pointer;transition:transform .12s,background .2s}
.cq-v-btn:active{transform:scale(.92)}
.cq-v-btn svg{width:17px;height:17px}
.cq-v-btn.off{background:#f59e0b;color:#1a1200}
.cq-v-btn.end{background:#ef4444;color:#fff}
.cq-v-btn[hidden]{display:none}
.cq-v-cap{margin-top:8px;max-height:5.4em;overflow-y:auto;overscroll-behavior:contain;font-size:.78rem;line-height:1.8;unicode-bidi:plaintext;text-align:right}
.cq-v-cap:empty{display:none}
.cq-v-cap.me{color:var(--text-secondary,#8b96b3)}
.cq-v-type{display:flex;gap:7px;margin-top:8px}
.cq-v-type input{flex:1;min-width:0;height:38px;border-radius:12px;border:1px solid var(--card-border,rgba(127,127,127,.3));background:var(--card-bg,#101a2b);color:var(--text-primary,#fff);padding:0 12px;font:inherit;font-size:.8rem}
.cq-v-type button{flex:0 0 38px;height:38px;border-radius:12px;border:0;background:var(--accent,#14b8a6);color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0}
.cq-v-type svg{width:17px;height:17px;transform:scaleX(-1)}
.cq-v-retry{display:none;margin-top:8px;width:100%;height:36px;border-radius:12px;border:0;background:var(--accent,#14b8a6);color:#fff;font-size:.76rem;font-weight:800;cursor:pointer}
.cq-voice[data-state=idle] .cq-v-retry{display:block}
.cq-lb{position:fixed;inset:0;z-index:100001;background:rgba(2,6,14,.92);display:flex;align-items:center;justify-content:center;padding:16px;cursor:zoom-out;animation:cqFade .2s ease}
.cq-lb img{max-width:100%;max-height:86vh;border-radius:14px;object-fit:contain}
.cq-lb.draw img{width:min(94vw,820px);background:var(--card-bg,#101a2b);padding:14px}
.cq-lb.paper img{width:min(96vw,900px);max-height:90vh;background:#f8fafc;padding:6px}
@keyframes cqSpin{to{transform:rotate(360deg)}}
@keyframes cqBeat{50%{box-shadow:0 0 0 6px color-mix(in srgb,var(--accent,#14b8a6) 22%,transparent)}}
@keyframes cqShine{from{background-position:140% 0}to{background-position:-140% 0}}
@keyframes cqPop{from{transform:scale(.4)}to{transform:none}}
@keyframes cqShake{25%{transform:translateX(-5px)}55%{transform:translateX(4px)}80%{transform:translateX(-2px)}}
@keyframes cqIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
@keyframes cqFade{from{opacity:0}to{opacity:1}}
@media (prefers-reduced-motion:reduce){.cq *,.cq *::before,.cq *::after{animation:none!important;transition:none!important}}`;
    document.head.appendChild(st);
})();

/* ---------- حفظ الإجابات والصور ---------- */
let store = {};
try { store = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { store = {}; }
function save() {
    const keys = Object.keys(store);
    if (keys.length > 40) keys.sort((a, b) => (store[a].t || 0) - (store[b].t || 0)).slice(0, keys.length - 40).forEach(k => delete store[k]);
    try { localStorage.setItem(KEY, JSON.stringify(store)); }
    catch (e) { try { Object.keys(store).forEach(k => { delete store[k].svg; }); localStorage.setItem(KEY, JSON.stringify(store)); } catch (x) {} }
}
function hashOf(x) {
    const s = (x.title || '') + '|' + x.questions.map(q => q.q + '~' + q.options.join('~')).join('|');
    let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return 'q' + (h >>> 0).toString(36);
}
function stateOf(h) { const s = store[h] || (store[h] = {}); s.t = s.t || Date.now(); s.a = s.a || {}; s.v = s.v || {}; return s; }
const ansSet = q => q.answer == null ? null : (Array.isArray(q.answer) ? q.answer : [q.answer]);
function isRight(q, sel) { const set = ansSet(q); return !!set && set.length === sel.length && set.every(k => sel.indexOf(k) >= 0); }

// نص فيه معادلات أو تنسيق بيترسم بنفس محرك ردود المدرب
function rich(node, text) {
    const t = String(text || '');
    if (/[$`*\\]/.test(t) && typeof aixRender === 'function') {
        try { node.innerHTML = aixRender(t).replace(/^<p>([\s\S]*)<\/p>$/, '$1'); return node; } catch (e) {}
    }
    node.textContent = t; return node;
}

/* ---------- الصور والرسومات ---------- */
function lightbox(src, kind) {
    const lb = el('div', 'cq-lb' + (kind ? ' ' + kind : '')), i = el('img'); i.referrerPolicy = 'no-referrer'; i.src = src; i.alt = ''; lb.append(i);
    const close = () => { lb.remove(); document.removeEventListener('keydown', onKey, true); };
    const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    lb.addEventListener('click', close); document.addEventListener('keydown', onKey, true);
    document.body.appendChild(lb);
}
// رسمة SVG: بتتنضف وبتتعرض كصورة معزولة (مفيش سكربتات ولا تأثير على باقي التطبيق)
function svgUrl(code) {
    try {
        if (typeof aixSvg !== 'function') return '';
        const doc = new DOMParser().parseFromString(aixSvg(String(code).trim()), 'text/html');
        const s = doc.querySelector('svg'); if (!s) return '';
        const vb = String(s.getAttribute('viewBox') || '0 0 320 200').split(/[\s,]+/).map(Number);
        const w = vb[2] > 0 ? vb[2] : 320, h = vb[3] > 0 ? vb[3] : 200, k = 640 / w;
        s.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        s.setAttribute('width', '640'); s.setAttribute('height', String(Math.round(h * k))); s.removeAttribute('style');
        let ink = '#e8eefc';
        try { ink = getComputedStyle(document.body).getPropertyValue('--text-primary').trim() || ink; } catch (e) {}
        s.setAttribute('color', ink);
        if (!s.getAttribute('font-family')) s.setAttribute('font-family', 'Cairo, Tajawal, system-ui, sans-serif');
        return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(s));
    } catch (e) { return ''; }
}
// كل ما رسمة الكارت تتغير، أي تحميل قديم لسه شغال ماينفعش يغطي على الجديدة
let figSeq = 0;
function claim(fig) { fig.__load = null; fig.removeAttribute('data-wait'); return (fig.__v = ++figSeq); }
function showDrawing(fig, code, caption) {
    const u = svgUrl(code); if (!u) return false;
    claim(fig); fig.className = 'cq-fig draw'; fig.textContent = '';
    const i = el('img'); i.alt = caption || 'رسم توضيحي للسؤال'; i.src = u; i.addEventListener('click', () => lightbox(u, 'draw'));
    fig.append(i); if (caption) fig.append(el('span', 'cq-cap', caption));
    return true;
}
// الرسمة الدقيقة أو المقصوصة من الكتاب: على «ورقة» فاتحة زي الكتاب في الوضعين
function showPaper(fig, url, caption) {
    claim(fig); fig.className = 'cq-fig draw paper'; fig.textContent = '';
    const i = el('img'); i.alt = caption || 'رسمة السؤال'; i.src = url; i.addEventListener('click', () => lightbox(url, 'paper'));
    fig.append(i); if (caption) fig.append(el('span', 'cq-cap', caption));
}
function showEngine(fig, spec, caption) {
    const r = spec && window.CoachFigure ? window.CoachFigure.render(spec) : null;
    if (!r) return false;
    showPaper(fig, r.url, caption); return true;
}
function tryImage(url) {
    return new Promise(ok => {
        const i = new Image(); i.referrerPolicy = 'no-referrer';
        const t = setTimeout(() => ok(null), 12000);
        i.onload = () => { clearTimeout(t); ok(i.naturalWidth > 60 ? url : null); };
        i.onerror = () => { clearTimeout(t); ok(null); };
        i.src = url;
    });
}
async function firstLoadable(urls) {
    for (const u of urls) { const ok = await tryImage(u); if (ok) return ok; }
    for (const u of urls.slice(0, 2)) { const ok = await tryImage('https://images.weserv.nl/?url=' + encodeURIComponent(u) + '&w=900&output=webp&q=85'); if (ok) return ok; }
    return null;
}
let searchChain = Promise.resolve();
function searchImage(query) {
    const job = searchChain.then(async () => {
        if (typeof aiSearchImagesMulti !== 'function' || navigator.onLine === false) return null;
        const r = await aiSearchImagesMulti(query, 5);
        for (const it of (r && r.items) || []) {
            const src = await firstLoadable([it.thumbUrl, it.url].filter(httpUrl).filter((v, i, a) => a.indexOf(v) === i));
            if (src) return { src, page: httpUrl(it.url) || src, by: String(it.source || '').slice(0, 40), title: String(it.title || '').slice(0, 70) };
        }
        return null;
    });
    searchChain = job.catch(() => null);
    return job.catch(() => null);
}
function showPhoto(fig, info, caption) {
    claim(fig); fig.className = 'cq-fig photo'; fig.textContent = '';
    const i = el('img'); i.alt = caption || info.title || 'صورة السؤال'; i.referrerPolicy = 'no-referrer'; i.decoding = 'async';
    i.onload = () => i.classList.add('on'); i.onerror = () => { fig.className = 'cq-fig'; fig.textContent = ''; };
    i.addEventListener('click', () => lightbox(i.src));
    i.src = info.src; fig.append(i);
    // من غير اسم الملف: ممكن يكشف الإجابة. المصدر بس.
    if (info.page) { const a = el('a', 'cq-cap', info.by || host(info.page)); a.href = info.page; a.target = '_blank'; a.rel = 'noopener noreferrer'; fig.append(a); }
}
const lazy = typeof IntersectionObserver === 'function' ? new IntersectionObserver(list => {
    list.forEach(en => { if (en.isIntersecting && en.target.__load) { lazy.unobserve(en.target); const f = en.target.__load; en.target.__load = null; f(); } });
}, { rootMargin: '350px' }) : null;
const found = new Map(); // نتايج البحث في الجلسة دي (عشان إعادة الرسم ماتدوّرش تاني)
// ترتيب رسمة السؤال: من الكتاب نفسه ← رسم دقيق ← رسمة SVG ← صورة من النت
function figureFor(h, i, q) {
    const fig = el('figure', 'cq-fig'), v = stateOf(h).v[i];
    if (v) { // اللي المدرب حطه أو اللي ظهر قبل كده
        if (v.fig && showEngine(fig, v.fig, v.cap)) return fig;
        if (v.svg && showDrawing(fig, v.svg, v.cap)) return fig;
        if (v.src) { showPhoto(fig, v, v.cap); return fig; }
        if (v.book && window.CoachBook) { bookFigure(fig, h, i, q, v.book, v.cap); return fig; }
    }
    if (q.book && window.CoachBook) bookFigure(fig, h, i, q, q.book);
    else drawnFigure(fig, h, i, q);
    return fig;
}
function bookFigure(fig, h, i, q, spec, cap) {
    const my = claim(fig);
    fig.className = 'cq-fig photo wait'; fig.textContent = ''; fig.setAttribute('data-wait', 'بجيب الرسمة من الكتاب…');
    window.CoachBook.get(spec).then(r => {
        if (fig.__v !== my) return;
        if (!r || !r.url) { drawnFigure(fig, h, i, q, true); return; }
        showPaper(fig, r.url, cap || 'من الكتاب — صفحة ' + r.page);
        const cur = stateOf(h).v[i];
        // بنحفظ المكان بس (مش الصورة): المرة الجاية بتتقص على طول
        if (!cur || cur.book) { stateOf(h).v[i] = { book: { file: r.file, page: r.page, box: r.box, about: spec.about || '', exact: 1 }, cap: cap || '' }; save(); }
    });
}
function drawnFigure(fig, h, i, q, fromBook) {
    if (q.figure && showEngine(fig, q.figure)) return;
    if (q.svg && showDrawing(fig, q.svg)) return;
    if (q.image || q.image_query) photoFigure(fig, h, i, q); else noFigure(fig, q, fromBook);
}
// السؤال محتاج رسمة ومعرفناش نجيبها: نقول بدل ما نسيب الطالب يدوّر عليها
function noFigure(fig, q, fromBook) {
    claim(fig); fig.textContent = '';
    const book = !!(fromBook || q.book);
    if (!book && !q.figure) { fig.className = 'cq-fig'; return; }
    fig.className = 'cq-fig miss';
    fig.append(el('b', '', book ? 'رسمة السؤال من الكتاب ماظهرتش' : 'رسمة السؤال ماظهرتش'),
        el('span', '', 'دوس «ساعدني» وقول للمدرب يرسمها' + (book ? '، أو' : '')));
    if (book) { const b = el('button', 'cq-figretry', 'جرّب تاني'); b.type = 'button'; fig.append(b); }
}
function photoFigure(fig, h, i, q) {
    const my = claim(fig);
    fig.className = 'cq-fig photo wait'; fig.textContent = ''; fig.setAttribute('data-wait', 'بدوّر على صورة…');
    const load = async () => {
        const key = q.image + '|' + q.image_query;
        let p = found.get(key);
        if (!p) {
            p = (async () => {
                if (q.image) { const src = await firstLoadable([q.image]); if (src) return { src, page: q.image }; }
                return q.image_query ? searchImage(q.image_query) : null;
            })();
            found.set(key, p);
        }
        const info = await p;
        if (fig.__v !== my) return;
        const cur = stateOf(h).v[i]; // ممكن المدرب يكون حط صورة تانية في الأثناء
        if (cur && cur.fig && showEngine(fig, cur.fig, cur.cap)) return;
        if (cur && cur.svg && showDrawing(fig, cur.svg, cur.cap)) return;
        if (cur && cur.src) { showPhoto(fig, cur, cur.cap); return; }
        if (info) { showPhoto(fig, info); stateOf(h).v[i] = info; save(); } else { found.delete(key); noFigure(fig, q); }
    };
    if (lazy) { fig.__load = load; lazy.observe(fig); } else load();
}

/* ---------- بناء الاختبار ---------- */
function build(root, x) {
    const h = hashOf(x), st = stateOf(h), total = x.questions.length;
    root.__cq = { x, h };
    root.className = 'cq mct-quiz'; root.setAttribute('data-h', h); root.textContent = '';
    const head = el('div', 'cq-head'), tt = el('div', 'cq-title');
    tt.append(el('b', '', x.title || 'اختبار'), el('span', 'cq-count'));
    const prog = el('div', 'cq-prog'); x.questions.forEach(() => prog.append(el('i')));
    head.append(tt, prog); root.append(head);
    x.questions.forEach((q, i) => root.append(cardFor(root, i)));
    refresh(root);
}
function cardFor(root, i) {
    const { x, h } = root.__cq, q = x.questions[i], st = stateOf(h), a = st.a[i] || { s: [], d: 0 };
    const card = el('section', 'cq-card'); card.setAttribute('data-i', String(i));
    const top = el('div', 'cq-top'), num = el('div', 'cq-num');
    num.append(el('b', '', String(i + 1)), el('span', '', 'سؤال ' + (i + 1) + ' من ' + x.questions.length));
    const read = el('button', 'cq-read'); read.type = 'button'; read.innerHTML = IC.speak; read.setAttribute('aria-label', 'اقرا السؤال بصوت'); read.title = 'اقرا السؤال';
    const help = el('button', 'cq-help'); help.type = 'button'; help.innerHTML = IC.help + '<span>ساعدني</span>'; help.title = 'كلّم المدرب عن السؤال ده'; help.setAttribute('aria-label', 'كلّم مدرب الإنتاجية عن السؤال ده');
    top.append(num, el('span', 'cq-sp'), read, help); // آخر عنصر = أقصى الشمال
    const voice = el('div', 'cq-voice');
    card.append(top, voice, rich(el('div', 'cq-q'), q.q), figureFor(h, i, q));
    if (q.multi) card.append(el('div', 'cq-multi', 'اختار كل الإجابات الصح'));
    const opts = el('div', 'cq-opts'); opts.setAttribute('role', q.multi ? 'group' : 'radiogroup');
    q.options.forEach((o, k) => {
        const b = el('button', 'cq-opt'); b.type = 'button'; b.setAttribute('data-k', String(k)); b.setAttribute('role', q.multi ? 'checkbox' : 'radio');
        b.setAttribute('aria-checked', a.s.indexOf(k) >= 0 ? 'true' : 'false');
        b.append(el('i', '', LET[k] || String(k + 1)), rich(el('span'), o)); opts.append(b);
    });
    card.append(opts);
    const foot = el('div', 'cq-foot'), check = el('button', 'cq-check', 'تحقّق من إجابتي'); check.type = 'button'; check.disabled = !a.s.length;
    foot.append(check);
    if (q.hint) { const hb = el('button', 'cq-hintbtn'); hb.type = 'button'; hb.innerHTML = IC.bulb + '<span>تلميح</span>'; foot.append(hb); }
    card.append(foot);
    if (a.d) paintGrade(card, q, a.s);
    return card;
}
function note(cls, title, text) { const n = el('div', 'cq-note ' + cls); n.append(el('b', '', title), rich(el('div'), text)); return n; }
function paintGrade(card, q, sel) {
    const set = ansSet(q), good = isRight(q, sel);
    card.classList.add('graded'); if (set) card.classList.add(good ? 'good' : 'wrong');
    card.querySelectorAll('.cq-opt').forEach(b => {
        const k = +b.getAttribute('data-k');
        b.setAttribute('aria-disabled', 'true');
        if (set && set.indexOf(k) >= 0) { b.classList.add('ok'); b.querySelector('i').innerHTML = IC.ok; }
        else if (set && sel.indexOf(k) >= 0) { b.classList.add('bad'); b.querySelector('i').innerHTML = IC.bad; }
    });
    const old = card.querySelector('.cq-note.hint'); if (old) old.remove();
    const title = !set ? 'اتسجلت إجابتك' : good ? 'إجابة صح، برافو' : 'مش دي، الصح: ' + set.map(k => LET[k] || (k + 1)).join('، ');
    const body = q.explain || (!set ? 'دوس «ساعدني» أو ابعت إجاباتك للمدرب يصحّحها.' : '');
    card.append(note(!set ? '' : good ? 'good' : 'wrong', title, body));
}
function scoreOf(x, st) {
    let done = 0, ok = 0, graded = 0;
    x.questions.forEach((q, i) => { const a = st.a[i]; if (a && a.d) { done++; if (ansSet(q)) { graded++; if (isRight(q, a.s)) ok++; } } });
    return { done, ok, graded };
}
function refresh(root) {
    const { x, h } = root.__cq, st = stateOf(h), s = scoreOf(x, st), n = x.questions.length;
    root.querySelector('.cq-count').textContent = s.done ? 'جاوبت ' + s.done + ' من ' + n : n === 1 ? 'سؤال واحد' : n === 2 ? 'سؤالين' : n <= 10 ? n + ' أسئلة' : n + ' سؤال';
    root.querySelectorAll('.cq-prog i').forEach((b, i) => { const a = st.a[i], q = x.questions[i]; b.className = a && a.d ? (ansSet(q) ? (isRight(q, a.s) ? 'ok' : 'bad') : 'done') : ''; });
    let end = root.querySelector('.cq-end');
    if (s.done < n) { if (end) end.remove(); return; }
    if (end) end.remove();
    end = el('div', 'cq-end');
    const pct = s.graded ? Math.round(s.ok / s.graded * 100) : 100;
    const ring = el('div', 'cq-ring'); ring.style.setProperty('--p', pct); ring.style.setProperty('--rc', pct >= 75 ? '#22c55e' : pct >= 50 ? '#f59e0b' : '#ef4444');
    ring.append(el('b', '', s.graded ? s.ok + '/' + s.graded : '✓'));
    const t = el('div', 'cq-end-t');
    t.append(el('b', '', !s.graded ? 'خلّصت الأسئلة' : pct === 100 ? 'ممتاز، كله صح' : pct >= 75 ? 'شغل جامد' : pct >= 50 ? 'كويس، وتقدر أحسن' : 'محتاجين نراجع سوا'),
        el('span', '', s.graded ? 'نتيجتك ' + pct + '%' : 'ابعت إجاباتك للمدرب يصحّحها'));
    const acts = el('div', 'cq-end-a');
    const review = el('button', 'main cq-review', s.graded && s.ok === s.graded ? 'اسألني أصعب' : 'راجع إجاباتي مع المدرب'); review.type = 'button';
    const again = el('button', 'cq-again', 'عيد الاختبار'); again.type = 'button';
    acts.append(review, again); end.append(ring, t, acts); root.append(end);
}

/* ---------- نص الأسئلة والإجابات (للمدرب) ---------- */
function answerLine(q, a) {
    if (!a || !a.s || !a.s.length) return 'لسه ماجاوبش';
    const picked = a.s.map(k => (LET[k] || k + 1) + ') ' + q.options[k]).join('، ');
    if (!a.d) return 'مختار ' + picked + ' ولسه ما أكّدش';
    return 'جاوب ' + picked + (ansSet(q) ? (isRight(q, a.s) ? ' — صح' : ' — غلط') : '');
}
function figureNote(q, h, i) {
    const v = stateOf(h).v[i] || {}, own = !(v.fig || v.svg || v.src || v.book);
    const b = v.book || (own && q.book);
    if (b) return '\n(السؤال معاه رسمة من الكتاب «' + (b.file || '') + '» صفحة ' + b.page + (b.about ? ': ' + b.about : '') + ')';
    const f = v.fig || (own && q.figure);
    if (f) return '\n(السؤال معاه رسمة figure: ' + clip(JSON.stringify(f), 900) + ')';
    const s = v.svg || (own && q.svg);
    if (s) return '\n(السؤال معاه رسمة SVG: ' + clip(String(s).replace(/\s+/g, ' '), 900) + ')';
    return v.src || q.image || q.image_query ? '\n(السؤال معاه صورة' + (q.image_query ? ' عن: ' + q.image_query : '') + ')' : '';
}
function describe(x, h, i) {
    const q = x.questions[i], a = stateOf(h).a[i], set = ansSet(q);
    return 'السؤال رقم ' + (i + 1) + ' من ' + x.questions.length + ' في اختبار «' + (x.title || 'اختبار') + '»:\n' + q.q + '\n' +
        q.options.map((o, k) => (LET[k] || k + 1) + ') ' + o).join('\n') +
        figureNote(q, h, i) +
        '\nحالة المستخدم: ' + answerLine(q, a) +
        (set ? '\nالإجابة الصحيحة (ليك إنت بس): ' + set.map(k => (LET[k] || k + 1) + ') ' + q.options[k]).join('، ') : '') +
        (q.explain ? '\nالشرح: ' + q.explain : '');
}
function summary() {
    const out = [];
    document.querySelectorAll('#aiChatMessages .cq').forEach(root => {
        if (!root.__cq) return;
        const { x, h } = root.__cq, st = stateOf(h), s = scoreOf(x, st);
        if (!Object.keys(st.a).length) return;
        out.push('اختبار «' + (x.title || '') + '» (جاوب ' + s.done + ' من ' + x.questions.length + (s.graded ? '، صح ' + s.ok : '') + '): ' +
            x.questions.map((q, i) => st.a[i] ? 'س' + (i + 1) + ' ' + clip(q.q, 60) + ' ← ' + answerLine(q, st.a[i]) : '').filter(Boolean).join(' | '));
    });
    return out.length ? '\n\nحالة الاختبارات التفاعلية في المحادثة دي (المستخدم بيحل جوه الكروت):\n' + clip(out.slice(-3).join('\n'), 2400) : '';
}
function sendToChat(text) {
    if (callOn()) { if (!liveText(text)) toast('استنى لحظة لحد ما المكالمة تتصل'); return; }
    const inp = $('aiChatInput'); if (!inp || typeof sendAIChatMessage !== 'function') return;
    if (typeof aiRequestInProgress !== 'undefined' && aiRequestInProgress) { toast('استنى المدرب يخلّص الرد الأول'); return; }
    inp.value = text; sendAIChatMessage();
}

/* ---------- قراءة السؤال بصوت ---------- */
const audio = { ctx: null, src: null, btn: null, token: 0, mute: null, cache: new Map() };
function stopReading() {
    audio.token++;
    if (audio.src) { try { audio.src.onended = null; audio.src.stop(); } catch (e) {} audio.src = null; }
    try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {}
    if (audio.btn) { audio.btn.removeAttribute('data-s'); audio.btn.innerHTML = IC.speak; audio.btn = null; }
    if (audio.mute !== null) { if (callOn()) aiLiveMicMuted = audio.mute; audio.mute = null; }
}
function playing(btn) { btn.setAttribute('data-s', 'playing'); btn.innerHTML = IC.stop; }
function browserSpeak(text, my) {
    if (!window.speechSynthesis || typeof SpeechSynthesisUtterance === 'undefined') return false;
    const u = new SpeechSynthesisUtterance(text), v = (speechSynthesis.getVoices() || []).find(z => /^ar/i.test(z.lang || ''));
    u.lang = v ? v.lang : 'ar-EG'; if (v) u.voice = v;
    u.onend = u.onerror = () => { if (my === audio.token) stopReading(); };
    speechSynthesis.cancel(); speechSynthesis.speak(u); return true;
}
async function read(root, i, btn) {
    if (audio.btn === btn) { stopReading(); return; }
    stopReading();
    const { x } = root.__cq, q = x.questions[i];
    if (help.active && help.h === root.__cq.h && help.i === i && ready()) { liveText('اقرالي السؤال ده تاني بصوت واضح مع الاختيارات.'); return; }
    const text = plain(q.q) + '. ' + q.options.map((o, k) => 'الاختيار ' + SPOKEN[k] + ': ' + plain(o)).join('. ') + '.';
    const my = audio.token; audio.btn = btn; btn.setAttribute('data-s', 'loading');
    // والمكالمة شغالة: الميكروفون بيتقفل لحد ما القراية تخلص عشان المدرب مايردش عليها
    if (callOn() && audio.mute === null) { audio.mute = aiLiveMicMuted; aiLiveMicMuted = true; }
    try {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC || typeof window.aiTtsGenerate !== 'function') throw new Error('no tts');
        audio.ctx = audio.ctx || new AC();
        if (audio.ctx.state === 'suspended') { try { await audio.ctx.resume(); } catch (e) {} }
        const voice = (typeof aiLiveVoice !== 'undefined' && aiLiveVoice) || 'Kore', key = voice + '|' + text;
        let wav = audio.cache.get(key);
        if (!wav) { wav = await window.aiTtsGenerate(text, voice); if (audio.cache.size > 30) audio.cache.clear(); audio.cache.set(key, wav); }
        const buf = await new Promise((ok, no) => audio.ctx.decodeAudioData(wav.slice(0), ok, no));
        if (my !== audio.token) return;
        const src = audio.ctx.createBufferSource(); src.buffer = buf; src.connect(audio.ctx.destination);
        src.onended = () => { if (my === audio.token) stopReading(); };
        audio.src = src; src.start(); playing(btn);
    } catch (e) {
        if (my !== audio.token) return;
        if (browserSpeak(text, my)) playing(btn);
        else { stopReading(); toast('مقدرتش أقرا السؤال دلوقتي'); }
    }
}

/* ---------- «ساعدني»: المدرب جوه الكارت ---------- */
const help = { active: false, h: '', i: 0, x: null, panel: null, ui: null, ownCall: false, queue: [], ask: 0, capUser: '', io: null, mo: null };
const ready = () => callOn() && typeof aiLiveWs !== 'undefined' && aiLiveWs && aiLiveWs.readyState === 1 && aiLiveCallState !== 'connecting' && aiLiveCallState !== 'idle';
function liveText(text) {
    if (!ready()) return false;
    try {
        stopAILivePlayback(); flushAILiveInputTranscript(); flushAILiveOutputTranscript();
        aiLiveWs.send(JSON.stringify({ realtimeInput: { text } }));
        setAIVoiceCallState('thinking', 'بيفكّر…', '');
        return true;
    } catch (e) { return false; }
}
function queueText(text) { if (!liveText(text)) help.queue = [text]; }
const figEl = (h, i) => document.querySelector('#aiChatMessages .cq[data-h="' + h + '"] .cq-card[data-i="' + i + '"] .cq-fig');
// بيبعت رسمة السؤال الظاهرة كصورة للمكالمة (بيستنى شوية لو لسه بتتحمل)
async function sendFigure(h, i) {
    for (let t = 0; t < 100; t++) { const f = figEl(h, i); if (!f || !f.classList.contains('wait')) break; await new Promise(r => setTimeout(r, 150)); }
    const f = figEl(h, i), img = f && f.querySelector('img');
    if (!img) return false;
    try { return await window.aiLiveSendPicture(img.src); } catch (e) { return false; }
}
// طلب عن السؤال المفتوح: لو معاه رسمة بتتبعت الأول
function askAbout(text) {
    if (!ready()) { help.queue = [text]; return; }
    const h = help.h, i = help.i, my = ++help.ask, f = figEl(h, i);
    const has = f && (f.classList.contains('wait') || f.querySelector('img'));
    if (!has || typeof window.aiLiveSendPicture !== 'function') { queueText(text); return; }
    try { stopAILivePlayback(); flushAILiveInputTranscript(); flushAILiveOutputTranscript(); setAIVoiceCallState('thinking', 'بيبص على الرسمة…', ''); } catch (e) {}
    sendFigure(h, i).then(ok => {
        if (!help.active || my !== help.ask) return;
        queueText(ok ? text + '\n(بعتلك دلوقتي صورة رسمة السؤال ده، بص عليها واعتمد عليها في شرحك.)' : text);
    });
}
function openingText() {
    return 'المستخدم داس «ساعدني» على سؤال في الاختبار.\n' + describe(help.x, help.h, help.i) +
        '\n\nاقرا السؤال والاختيارات بصوت واضح، وبعدين ساعده يوصل للإجابة بتلميحات وأسئلة صغيرة. ماتقولش الإجابة الصح مباشرة إلا لو طلبها صراحة أو بعد ما يجاوب.';
}
function buildPanel() {
    const wrap = el('div', 'cq-voice'), inner = el('div'), box = el('div', 'cq-v-box'), row = el('div', 'cq-v-row');
    const orbBox = el('span', 'cq-v-orb'), orb = window.CoachCall.makeOrb(); orbBox.append(orb.el);
    const m = el('div', 'cq-v-m'), title = el('b', '', 'بيتصل بالمدرب…'), sub = el('small', '', 'لحظة واحدة'); m.append(title, sub);
    const mk = (cls, icon, label) => { const b = el('button', 'cq-v-btn ' + cls); b.type = 'button'; b.innerHTML = icon; b.setAttribute('aria-label', label); b.title = label; return b; };
    const hush = mk('hush', IC.stop, 'اسكت وأنا سامعك'), mic = mk('mic', IC.mic, 'اقفل الميكروفون'), end = mk('end', IC.x, 'قفل المساعدة');
    hush.hidden = true; row.append(orbBox, m, hush, mic, end);
    const cap = el('div', 'cq-v-cap'); cap.setAttribute('aria-live', 'polite');
    const type = el('form', 'cq-v-type'), inp = el('input'); inp.type = 'text'; inp.placeholder = 'أو اكتب سؤالك هنا…'; inp.setAttribute('aria-label', 'اكتب للمدرب'); inp.autocomplete = 'off';
    const send = el('button'); send.type = 'submit'; send.innerHTML = IC.send; send.setAttribute('aria-label', 'ابعت'); type.append(inp, send);
    const retry = el('button', 'cq-v-retry', 'جرّب تاني'); retry.type = 'button';
    box.append(row, cap, type, retry); inner.append(box); wrap.append(inner);
    hush.addEventListener('click', () => { try { aiLiveHush(); } catch (e) {} });
    mic.addEventListener('click', () => { try { toggleAIVoiceCallMute(); } catch (e) {} });
    end.addEventListener('click', () => stopHelp());
    retry.addEventListener('click', () => { const r = help.panel && help.panel.closest('.cq'), i = help.i; stopHelp(true); if (r) setTimeout(() => startHelp(r, i), 250); });
    type.addEventListener('submit', e => {
        e.preventDefault();
        const v = inp.value.trim(); if (!v) return;
        if (!liveText(v)) { toast('استنى لحظة لحد ما المكالمة تتصل'); return; }
        inp.value = '';
        try { aiChatHistory.push({ role: 'user', parts: [{ text: v }], voice: true, quiet: true }); } catch (x) {}
        cap.className = 'cq-v-cap me'; cap.textContent = v;
    });
    let lastBot = '';
    help.panel = wrap;
    help.ui = {
        orb,
        state(s, status, hint) {
            wrap.setAttribute('data-state', s);
            title.textContent = s === 'speaking' ? 'المدرب بيتكلم' : s === 'listening' ? (aiLiveMicMuted ? 'الميكروفون مقفول' : 'بيسمعك، اتكلم') : s === 'thinking' ? 'بيفكّر…' : s === 'connecting' ? 'بيتصل بالمدرب…' : (status || 'المكالمة وقفت');
            sub.textContent = s === 'idle' ? (hint || '') : s === 'listening' ? 'قول إجابتك أو اطلب تلميح' : '';
            hush.hidden = s !== 'speaking';
        },
        caps(user, bot) {
            const b = bot && bot !== lastBot;
            if (bot) lastBot = bot;
            const t = bot || user; if (!t) return;
            cap.className = 'cq-v-cap' + (bot ? '' : ' me'); cap.textContent = t;
            if (b || !bot) cap.scrollTop = cap.scrollHeight;
        },
        muted(v) {
            mic.classList.toggle('off', v); wrap.classList.toggle('co-muted', v); mic.innerHTML = v ? IC.micOff : IC.mic;
            mic.setAttribute('aria-label', v ? 'افتح الميكروفون' : 'اقفل الميكروفون'); mic.title = mic.getAttribute('aria-label');
            if (wrap.getAttribute('data-state') === 'listening') title.textContent = v ? 'الميكروفون مقفول' : 'بيسمعك، اتكلم';
        },
        reset() { lastBot = ''; cap.textContent = ''; }, // سؤال جديد: كلام السؤال اللي فات مايفضلش ظاهر
        closed() { cleanup(); },
        left() { cleanup(); } // المستخدم كبّر المكالمة: بترجع مكالمة عادية
    };
    return wrap;
}
function place(root, i) {
    const card = root.querySelector('.cq-card[data-i="' + i + '"]'); if (!card || !help.panel) return false;
    const slot = card.querySelector('.cq-voice');
    if (slot !== help.panel) slot.replaceWith(help.panel);
    card.classList.add('helping');
    card.querySelector('.cq-help span').textContent = 'قفل';
    if (help.io) { help.io.disconnect(); help.io.observe(card); }
    return true;
}
function unplace() {
    const p = help.panel; if (!p) return;
    const card = p.closest('.cq-card');
    if (!card) return;
    card.classList.remove('helping'); card.querySelector('.cq-help span').textContent = 'ساعدني';
    p.replaceWith(el('div', 'cq-voice'));
}
function cleanup() {
    if (!help.active) return;
    unplace();
    help.active = false; help.queue = []; help.panel = null; help.ui = null;
    if (help.io) help.io.disconnect(); if (help.mo) help.mo.disconnect();
    window.__coachQuiet = false;
}
function startHelp(root, i) {
    const { x, h } = root.__cq;
    if (help.active && help.h === h && help.i === i) { stopHelp(); return; }
    if (!window.CoachCall || typeof startAIVoiceCall !== 'function') { toast('المكالمة لسه ما حمّلتش — اقفل التطبيق وافتحه تاني'); return; }
    stopReading();
    if (help.active) { // نقل المساعدة لسؤال تاني
        // اللي المدرب بيقوله عن السؤال اللي فات يقف ويتحفظ قبل ما ننقل
        try { stopAILivePlayback(); flushAILiveInputTranscript(); flushAILiveOutputTranscript(); } catch (e) {}
        help.ui.reset();
        unplace(); help.x = x; help.h = h; help.i = i;
        place(root, i);
        requestAnimationFrame(() => help.panel && help.panel.classList.add('on'));
        askAbout('المستخدم انتقل لسؤال تاني ومحتاج مساعدتك فيه.\n' + describe(x, h, i) + '\n\nاقراه وساعده بنفس الأسلوب.');
        return;
    }
    help.active = true; help.x = x; help.h = h; help.i = i; help.ownCall = !callOn();
    window.__coachQuiet = true;
    buildPanel();
    // الهوامش: الجزء اللي ورا الهيدر وخانة الكتابة مايتحسبش «ظاهر»
    if (typeof IntersectionObserver === 'function') help.io = new IntersectionObserver(l => { if (help.active) window.CoachCall.hostVisible(l[l.length - 1].isIntersecting); }, { rootMargin: '-90px 0px -160px 0px' });
    place(root, i);
    const p = help.panel; void p.offsetHeight; p.classList.add('on');
    // لو الشات اترسم من أول وجديد: اللوحة بترجع لنفس السؤال
    const box = chatBox();
    if (box) {
        help.mo = new MutationObserver(() => {
            if (!help.active || (help.panel && help.panel.isConnected)) return;
            hydrate(box);
            const r = box.querySelector('.cq[data-h="' + help.h + '"]');
            if (!r || !place(r, help.i)) stopHelp();
        });
        help.mo.observe(box, { childList: true, subtree: true });
    }
    window.CoachCall.embed(help.ui);
    help.queue = [openingText()];
    if (help.ownCall) startAIVoiceCall();
    else if (ready()) { const q = help.queue; help.queue = []; askAbout(q[0]); }
}
// keep: بنقفل المكالمة حتى لو كانت مفتوحة قبل المساعدة (إعادة المحاولة)
function stopHelp(forceEnd) {
    if (!help.active) return;
    if (help.ownCall || forceEnd) { if (callOn()) endAIVoiceCall(); cleanup(); }
    else {
        try { stopAILivePlayback(); flushAILiveInputTranscript(); flushAILiveOutputTranscript(); } catch (e) {}
        window.CoachCall.unembed(); cleanup();
    }
}
const baseSetup = window.aiLiveAfterSetup;
window.aiLiveAfterSetup = function () {
    const r = typeof baseSetup === 'function' ? baseSetup.apply(this, arguments) : undefined;
    if (help.active && help.queue.length) { const q = help.queue; help.queue = []; setTimeout(() => { if (help.active) askAbout(q[0]); }, 60); }
    return r;
};
// الميكروفون مش متاح وإحنا جوه المساعدة: المكالمة بتكمل سماع بس، والكتابة من الخانة
window.aiLiveNoMic = function () {
    toast('الميكروفون مش متاح — اسمع المدرب واكتبله من الخانة');
    if (help.ui) help.ui.muted(true);
};

// تعليمات المدرب: حالة الاختبارات + السؤال المفتوح
['buildAISystemInstructionText', 'buildAILiveSystemInstructionText'].forEach(name => {
    const base = window[name];
    if (typeof base !== 'function') return;
    window[name] = function () {
        let t = base.apply(this, arguments);
        try {
            t += summary();
            if (name === 'buildAILiveSystemInstructionText' && help.active) t += '\n\nالمكالمة دلوقتي لمساعدة المستخدم في سؤال واحد من اختبار تفاعلي (بيتكلم معاك من جوه كارت السؤال). خليك على السؤال ده، ردودك قصيرة، وساعده بتلميحات قبل ما تقول الحل. لو صورة أو رسمة هتوضّح استخدم quiz_visual.\n' + describe(help.x, help.h, help.i);
        } catch (e) {}
        return t;
    };
});

// أثناء المساعدة: الأدوات اللي بتضيف حاجة في الشات ماتحرّكش الشاشة من مكانها
const baseExec = window.executeAIFunctionCall;
if (typeof baseExec === 'function') window.executeAIFunctionCall = async function () {
    const box = chatBox();
    if (!window.__coachQuiet || !box) return baseExec.apply(this, arguments);
    const y = box.scrollTop;
    try { return await baseExec.apply(this, arguments); }
    finally { box.scrollTop = y; requestAnimationFrame(() => { box.scrollTop = y; }); }
};

/* ---------- أداة المدرب: صورة أو رسمة لسؤال ---------- */
function toJpeg(url, max) {
    return new Promise(ok => {
        const im = new Image();
        im.onload = () => {
            try {
                const k = Math.min(1, max / Math.max(im.naturalWidth || 1, im.naturalHeight || 1)), c = document.createElement('canvas');
                c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
                const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
                ok(c.toDataURL('image/jpeg', .84).split(',')[1]);
            } catch (e) { ok(''); }
        };
        im.onerror = () => ok(''); im.src = url;
    });
}
(function registerTool() {
    if (typeof APP_ACTIONS === 'undefined' || typeof AI_TOOLS_DECLARATION === 'undefined' || APP_ACTIONS.quiz_visual) return;
    const def = {
        description: 'بتحط رسمة أو صورة على سؤال في الاختبار التفاعلي المعروض في الشات. بالأولوية: رسمة من كتاب المستخدم المرفق (book_page وbook_about)، أو رسمة دقيقة التطبيق يرسمها (figure_json) للهندسة والفيزياء والدوال والدواير، أو بحث صور من النت (image_query بالإنجليزي) أو رابط صورة من نتايج أداة (image_url) للحاجات الحقيقية، أو svg لرسمة توضيحية. استخدمها لما المستخدم يطلب رسمة أو يقول إن الرسمة غلط أو ناقصة، أو وإنت بتساعده ولقيت إنها هتوضّح. ماتحطش رسمة تكشف الإجابة.',
        parameters: { type: 'object', properties: {
            question: { type: 'integer', description: 'رقم السؤال (1 لأول سؤال). سيبه فاضي للسؤال المفتوح دلوقتي.' },
            book_page: { type: 'integer', description: 'لقص رسمة من الكتاب المرفق: رقم الصفحة بترتيبها في الملف (أول صفحة 1)' },
            book_file: { type: 'string', description: 'اسم ملف الكتاب المرفق' },
            book_about: { type: 'string', description: 'وصف إنجليزي دقيق يميز الرسمة المطلوبة في الصفحة (الشكل، الحروف، رقم التمرين)' },
            figure_json: { type: 'string', description: 'JSON نصي لرسمة دقيقة بصيغة figure: {"points":{"A":[0,0],"B":[4,0],"C":[0,3]},"items":[{"polygon":["A","B","C"]},{"right":["B","A","C"]},{"segment":["A","B"],"label":"4 سم"}]} (باقي أنواع العناصر زي قواعد كارت الاختبار)' },
            image_query: { type: 'string', description: 'عبارة بحث إنجليزي قصيرة ودقيقة للصورة' },
            image_url: { type: 'string', description: 'رابط صورة حقيقي (https)' },
            svg: { type: 'string', description: "كود SVG كامل بتصميم نضيف: viewBox='0 0 320 200'، currentColor للخطوط والكتابة، خلفية شفافة" },
            caption: { type: 'string', description: 'تعليق قصير تحت الرسمة (اختياري)' }
        } },
        handler: async a => {
            a = a || {};
            const roots = Array.from(document.querySelectorAll('#aiChatMessages .cq')).filter(r => r.__cq);
            let root = help.active ? roots.find(r => r.__cq.h === help.h) : null;
            root = root || roots[roots.length - 1];
            if (!root) return { status: 'error', message: 'مفيش اختبار معروض في الشات. اعمل الاختبار بكتلة ```quiz وحط الرسمة جوه السؤال (book أو figure أو image_query).' };
            const { x, h } = root.__cq;
            let i = a.question != null && a.question !== '' ? parseInt(a.question, 10) - 1 : (help.active && help.h === h ? help.i : -1);
            if (i < 0 && x.questions.length === 1) i = 0;
            if (!(i >= 0 && i < x.questions.length)) return { status: 'error', message: 'حدد رقم السؤال من 1 لـ ' + x.questions.length };
            const cap = String(a.caption || '').slice(0, 90);
            let v = null, picture = '', why = '', warn = '';
            if (a.book_page || a.book_about) {
                const spec = { file: String(a.book_file || ''), page: parseInt(a.book_page, 10) || 1, about: String(a.book_about || '') };
                const r = window.CoachBook ? await window.CoachBook.get(spec) : null;
                if (r && r.url) { v = { book: { file: r.file, page: r.page, box: r.box, about: spec.about, exact: 1 }, cap }; picture = r.url; }
                else why = (r && r.error) || 'مقدرتش أقص الرسمة من الكتاب';
            }
            if (!v && a.figure_json) {
                let spec = null;
                try { spec = typeof a.figure_json === 'string' ? JSON.parse(a.figure_json) : a.figure_json; } catch (e) { why = 'figure_json مش JSON سليم'; }
                const r = spec && window.CoachFigure && JSON.stringify(spec).length <= 9000 ? window.CoachFigure.render(spec) : null;
                if (r) { v = { fig: spec, cap }; picture = r.url; if (r.errors.length) warn = ' تنبيه، صحّحها لو مهمة: ' + r.errors.slice(0, 4).join('، ') + '.'; }
                else if (spec) why = 'مقدرتش أرسمها: لازم points وitems صح وكل اسم نقطة يكون متعرّف';
            }
            if (!v && a.svg) {
                const code = String(a.svg).trim();
                if (code.length <= 14000 && svgUrl(code)) v = { svg: code, cap };
                else why = 'كود الـ SVG مش سليم أو كبير. ابعت <svg viewBox=...> كامل وأبسط.';
            }
            if (!v && httpUrl(a.image_url)) {
                const src = await firstLoadable([a.image_url]);
                if (src) v = { src, page: a.image_url, cap };
            }
            if (!v && a.image_query) { const r = await searchImage(String(a.image_query)); if (r) v = Object.assign(r, { cap }); }
            if (!v) return { status: 'error', message: why || 'ملقتش صورة مناسبة. جرّب عبارة بحث تانية، أو ارسمها بـ figure_json.' };
            stateOf(h).v[i] = v; save();
            document.querySelectorAll('#aiChatMessages .cq[data-h="' + h + '"]').forEach(r => {
                const f = r.querySelector('.cq-card[data-i="' + i + '"] .cq-fig'); if (!f) return;
                if (v.fig) showEngine(f, v.fig, v.cap);
                else if (v.book) showPaper(f, picture, v.cap || 'من الكتاب — صفحة ' + v.book.page);
                else if (v.svg) showDrawing(f, v.svg, v.cap); else showPhoto(f, v, v.cap);
            });
            const done = { status: 'ok', question: i + 1, message: 'ظهرت ' + (v.src ? 'الصورة' : 'الرسمة') + ' على كارت السؤال ' + (i + 1) + '.' + warn + (v.title ? ' (عنوان الصورة: ' + v.title + ')' : '') };
            // المدرب بيشوف اللي ظهر فعلًا، ولو غلط يصلحه
            const data = picture ? await toJpeg(picture, 900) : '';
            if (data) { done.__imageInlineData = { mimeType: 'image/jpeg', data }; done.message += ' دي صورتها: راجعها، ولو مش هي المطلوبة صلّحها.'; }
            return done;
        }
    };
    APP_ACTIONS.quiz_visual = def;
    AI_TOOLS_DECLARATION[0].functionDeclarations.push({ name: 'quiz_visual', description: def.description, parameters: def.parameters });
    try { AI_FN_STATUS_LABELS.quiz_visual = '🖼️ بجهّز رسمة للسؤال'; } catch (e) {}
})();

/* ---------- الضغطات (على مستوى الصفحة) ---------- */
document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('.cq button'); if (!b || b.closest('.cq-voice')) return;
    const root = b.closest('.cq'); if (!root || !root.__cq) return;
    const { x, h } = root.__cq, st = stateOf(h);
    if (b.classList.contains('cq-again')) {
        st.a = {}; save();
        x.questions.forEach((q, i) => { const old = root.querySelector('.cq-card[data-i="' + i + '"]'); const had = help.active && help.panel && old.contains(help.panel); const nw = cardFor(root, i); old.replaceWith(nw); if (had) place(root, i); });
        refresh(root); return;
    }
    if (b.classList.contains('cq-review')) {
        const s = scoreOf(x, st);
        const lines = x.questions.map((q, i) => (i + 1) + ') ' + clip(q.q, 100) + ' ← ' + answerLine(q, st.a[i])).join('\n');
        sendToChat('إجاباتي في اختبار «' + (x.title || 'اختبار') + '»' + (s.graded ? ' (صح ' + s.ok + ' من ' + s.graded + ')' : '') + ':\n' + lines + '\n' +
            (s.graded && s.ok === s.graded ? 'كلها صح، اديني أسئلة أصعب في نفس الموضوع.' : 'صحّحلي واشرحلي أخطائي بالراحة.'));
        return;
    }
    const card = b.closest('.cq-card'); if (!card) return;
    const i = +card.getAttribute('data-i'), q = x.questions[i];
    if (b.classList.contains('cq-read')) { read(root, i, b); return; }
    if (b.classList.contains('cq-help')) { startHelp(root, i); return; }
    if (b.classList.contains('cq-figretry')) {
        const saved = st.v[i] && st.v[i].book;
        if (window.CoachBook) { window.CoachBook.forget(saved); window.CoachBook.forget(q.book); }
        if (saved && q.book) { delete st.v[i]; save(); }
        card.querySelector('.cq-fig').replaceWith(figureFor(h, i, q)); return;
    }
    if (b.classList.contains('cq-hintbtn')) {
        const n = card.querySelector('.cq-note.hint'); if (n) n.remove(); else card.append(note('hint', 'تلميح', q.hint));
        return;
    }
    const a = st.a[i] || { s: [], d: 0 };
    if (a.d) return;
    if (b.classList.contains('cq-opt')) {
        const k = +b.getAttribute('data-k');
        if (q.multi) { const at = a.s.indexOf(k); if (at >= 0) a.s.splice(at, 1); else a.s.push(k); a.s.sort(); }
        else a.s = [k];
        st.a[i] = a; st.t = Date.now(); save();
        card.querySelectorAll('.cq-opt').forEach(o => o.setAttribute('aria-checked', a.s.indexOf(+o.getAttribute('data-k')) >= 0 ? 'true' : 'false'));
        card.querySelector('.cq-check').disabled = !a.s.length;
        return;
    }
    if (b.classList.contains('cq-check') && a.s.length) {
        a.d = 1; st.a[i] = a; st.t = Date.now(); save();
        paintGrade(card, q, a.s); refresh(root);
        try { if (navigator.vibrate) navigator.vibrate(isRight(q, a.s) || !ansSet(q) ? 12 : [18, 50, 18]); } catch (x2) {}
        if (help.active && help.h === h && help.i === i) queueText('المستخدم أكّد إجابته دلوقتي: ' + answerLine(q, a) + '. علّق بجملة أو اتنين.');
    }
});

// رسمة دقيقة جوه شرح المدرب (كتلة figure): الضغطة بتكبّرها
document.addEventListener('click', e => { const i = e.target.closest && e.target.closest('.mc-figimg'); if (i) lightbox(i.src, 'paper'); });

/* ---------- تحويل أي اختبار يظهر في الصفحة لكروت ---------- */
// فقاعة الرد اللي فيها اختبار بتاخد عرض الشات كله (وممكن الاختبار يترسم قبل ما الفقاعة تتحط في مكانها)
function widen(node) {
    const bubble = node.closest('.ai-msg-bot'); if (bubble) bubble.classList.add('cq-host');
    const wrap = node.closest('.ai-msg-wrap'); if (wrap) wrap.classList.add('cq-wrap');
}
function hydrate(scope) {
    const base = scope && scope.querySelectorAll ? scope : document;
    const list = Array.from(base.querySelectorAll('.mct-quiz[data-quiz]'));
    if (base.matches && base.matches('.mct-quiz[data-quiz]')) list.push(base);
    list.forEach(node => {
        if (node.__cq) { widen(node); return; }
        try {
            const x = JSON.parse(node.getAttribute('data-quiz'));
            if (!x || !Array.isArray(x.questions) || !x.questions.length) return;
            build(node, x);
            widen(node);
            if (typeof aixPost === 'function' && node.querySelector('.aix-math')) setTimeout(() => aixPost(node), 0);
        } catch (e) { try { console.warn('quiz', e); } catch (z) {} }
    });
}
let pending = 0;
new MutationObserver(muts => {
    if (pending || !muts.some(m => m.addedNodes.length)) return;
    pending = 1; queueMicrotask(() => { pending = 0; hydrate(chatBox() || document); });
}).observe(document.getElementById('aiChatMessages') || document.body, { childList: true, subtree: true });
hydrate(document);

window.CoachQuiz = { hydrate, stopHelp, stopReading, summary };
})();
