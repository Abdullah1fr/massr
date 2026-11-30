/* coach/activity.js — كارت واحد لكل اللي المدرب بيعمله: عنوانه بيتغيّر مع الخطوة الحالية،
   وتحته كل الخطوات بالترتيب (ومصادرها وصورها). بيحل محل الكارتين القدام (aisteps + كارت البحث).
   بيستقبل الخطوات من: تنفيذ الأدوات (executeAIFunctionCall)، وwindow.massrAct.step، ورسايل appendAIBubble('action'). */
(function () {
'use strict';
if (window.CoachActivity) return;
window.__aiRunCards = 1; // videotools.js بيبعت خطواته للكارت

const SKIP = /^(request_tools|show_card|get_current_datetime|rename_chat|stop_speaking|voice_mic_mute|start_voice_call|end_voice_call|calculate)$/;
const EXTRA = { massr_universal_search: 'بدوّر في كذا مصدر', web_find: 'بدوّر على الويب', web_read: 'بقرا صفحة', web_research: 'بحث معمّق', web_images: 'بدوّر على صور', web_show_images: 'بعرض الصور', web_scholar: 'بدوّر في الأبحاث', web_lib: 'بدوّر على مكتبة', file_read: 'بقرا الملف', files_list: 'بشوف الملفات', file_write: 'بكتب الملف', draw_svg: 'برسم', sandbox_run: 'بشغّل الكود', memory_manage: 'بحدّث ذاكرتي' };
const $ = id => document.getElementById(id);
const plain = (t, n) => { const s = String(t == null ? '' : t).replace(/[\p{Extended_Pictographic}️‍✓✔✗✘▶■⏹⏳⚙•]/gu, ' ').replace(/\s+/g, ' ').trim().replace(/^[-–—:،.\s]+/, '').replace(/\.{2,}$|…$/, ''); const m = n || 160; return s.length > m ? s.slice(0, m) + '…' : s; };
const httpUrl = u => (typeof u === 'string' && /^https?:\/\//i.test(u)) ? u : '';
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
const fav = u => 'https://www.google.com/s2/favicons?domain=' + encodeURIComponent(host(u)) + '&sz=64';
const dur = ms => { const s = Math.max(0, Math.round(ms / 1000)); return s < 60 ? s + 'ث' : Math.floor(s / 60) + 'د ' + String(s % 60).padStart(2, '0') + 'ث'; };
const countWord = n => n === 1 ? 'خطوة واحدة' : n === 2 ? 'خطوتين' : n <= 10 ? n + ' خطوات' : n + ' خطوة';
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const svg = d => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
const ICON = { ok: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'), warn: svg('<path d="M12 7v6M12 17h.01"/>'), err: svg('<path d="M7 7l10 10M17 7L7 17"/>'), chev: svg('<path d="M6 9l6 6 6-6"/>') };

(function css() {
    const st = document.createElement('style'); st.id = 'coachActivityCss';
    st.textContent = `
.ca{--ca-a:var(--accent,#14b8a6);align-self:stretch;max-width:520px;width:100%;flex-shrink:0;border-radius:18px;background:var(--card-bg,#101a2b);border:1px solid var(--card-border,rgba(127,127,127,.22));overflow:hidden;color:var(--text-primary,#f5f7fb);position:relative;box-shadow:0 6px 22px -14px rgba(0,0,0,.5);animation:caIn .34s cubic-bezier(.2,.9,.25,1.1) both}
.ca[data-s=warn]{--ca-a:#f59e0b}.ca[data-s=err]{--ca-a:#ef4444}
.ca-h{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:12px;width:100%;padding:11px 13px;cursor:pointer;-webkit-tap-highlight-color:transparent;text-align:right;direction:rtl}
.ca-h:focus-visible{outline:2px solid var(--ca-a);outline-offset:-3px;border-radius:16px}
.ca-ic{position:relative;flex:0 0 34px;width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb,var(--ca-a) 14%,transparent)}
.ca-ic svg{width:18px;height:18px;color:var(--ca-a)}
.ca[data-s=run] .ca-ic::before{content:'';position:absolute;inset:0;border-radius:50%;background:conic-gradient(from 0deg,transparent 0 20%,var(--ca-a) 92%,transparent);-webkit-mask:radial-gradient(farthest-side,transparent calc(100% - 2.5px),#000 calc(100% - 2px));mask:radial-gradient(farthest-side,transparent calc(100% - 2.5px),#000 calc(100% - 2px));animation:caSpin 1s linear infinite}
.ca[data-s=run] .ca-ic::after{content:'';width:11px;height:11px;border-radius:50%;background:var(--ca-a);animation:caBeat 1.3s ease-in-out infinite}
.ca:not([data-s=run]) .ca-ic svg{animation:caPop .42s cubic-bezier(.2,1.6,.4,1) both}
.ca-m{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}
.ca-t{font-size:.82rem;font-weight:800;line-height:1.55;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ca-t.swap,.ca-s.swap{animation:caSwap .32s ease-out}
.ca[data-s=run] .ca-t{background:linear-gradient(100deg,var(--text-primary,#fff) 38%,var(--ca-a) 50%,var(--text-primary,#fff) 62%);background-size:260% 100%;-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;animation:caShine 2.2s linear infinite}
.ca-s{font-size:.69rem;color:var(--text-secondary,#8b96b3);line-height:1.5;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-height:1.5em;unicode-bidi:plaintext;text-align:right}
.ca-meta{flex:0 0 auto;display:flex;align-items:center;gap:8px;color:var(--text-secondary,#8b96b3)}
.ca-time{font-size:.66rem;font-weight:700;font-variant-numeric:tabular-nums}
.ca-favs{display:flex;direction:ltr}
.ca-favs img{width:18px;height:18px;border-radius:50%;background:#fff;border:2px solid var(--card-bg,#101a2b);margin-left:-6px}
.ca-favs img:first-child{margin-left:0}
.ca-chev{display:flex;transition:transform .28s cubic-bezier(.3,.8,.3,1)}
.ca-chev svg{width:18px;height:18px}
.ca.open .ca-chev{transform:rotate(180deg)}
.ca-body{display:grid;grid-template-rows:0fr;transition:grid-template-rows .32s cubic-bezier(.3,.8,.3,1)}
.ca.open .ca-body{grid-template-rows:1fr}
.ca-body-in{overflow:hidden;min-height:0;visibility:hidden;transition:visibility 0s .32s}
.ca.open .ca-body-in{visibility:visible;transition:none}
.ca-list{list-style:none;margin:0;padding:10px 13px 12px;border-top:1px solid var(--card-border,rgba(127,127,127,.18));max-height:300px;overflow-y:auto;overscroll-behavior:contain;direction:rtl}
.ca-item{position:relative;display:flex;gap:12px;padding-bottom:11px;animation:caStep .3s ease-out both}
.ca-item:last-child{padding-bottom:0}
.ca-item::before{content:'';position:absolute;right:16px;top:19px;bottom:1px;width:2px;border-radius:2px;background:var(--card-border,rgba(127,127,127,.25))}
.ca-item:last-child::before{display:none}
.ca-dot{flex:0 0 34px;height:18px;display:flex;align-items:center;justify-content:center}
.ca-dot::before{content:'';width:9px;height:9px;border-radius:50%;background:#22c55e;box-shadow:0 0 0 4px color-mix(in srgb,#22c55e 18%,transparent)}
.ca-item[data-s=run] .ca-dot::before{background:var(--accent,#14b8a6);box-shadow:0 0 0 4px color-mix(in srgb,var(--accent,#14b8a6) 22%,transparent);animation:caBeat 1.1s ease-in-out infinite}
.ca-item[data-s=err] .ca-dot::before{background:#ef4444;box-shadow:0 0 0 4px color-mix(in srgb,#ef4444 18%,transparent)}
.ca-ib{flex:1;min-width:0}
.ca-il{font-size:.76rem;font-weight:700;line-height:1.5;word-break:break-word;unicode-bidi:plaintext;text-align:right}
.ca-id{font-size:.68rem;color:var(--text-secondary,#8b96b3);line-height:1.6;word-break:break-word;unicode-bidi:plaintext;text-align:right;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.ca-item[data-s=err] .ca-id{color:#f87171}
.ca-id:empty,.ca-sub:empty,.ca-srcs:empty,.ca-imgs:empty{display:none}
.ca-sub{list-style:none;margin:3px 0 0;padding:0}
.ca-sub li{font-size:.69rem;color:var(--text-secondary,#8b96b3);line-height:1.65;word-break:break-word;unicode-bidi:plaintext;text-align:right;animation:caStep .25s ease-out both}
.ca-sub li a{color:inherit;text-decoration:underline;text-underline-offset:2px}
.ca-sub li.bad{color:#f87171}
.ca-srcs{display:flex;flex-wrap:wrap;gap:5px;margin-top:6px}
.ca-src{display:flex;align-items:center;gap:5px;padding:3px 9px;border-radius:99px;background:var(--input-bg,rgba(127,127,127,.12));border:1px solid var(--card-border,rgba(127,127,127,.2));color:var(--text-primary,#fff);font-size:.64rem;text-decoration:none;direction:ltr;max-width:100%}
.ca-src span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ca-src img{width:13px;height:13px;border-radius:3px}
.ca-imgs{display:flex;gap:6px;margin-top:6px;overflow-x:auto;padding-bottom:2px}
.ca-imgs button{all:unset;cursor:zoom-in;flex:0 0 56px;height:56px;border-radius:10px;overflow:hidden;background:var(--input-bg,rgba(127,127,127,.12))}
.ca-imgs img{width:100%;height:100%;object-fit:cover;display:block}
body.ai-act-live #aiTypingRow{display:none}
@keyframes caIn{from{opacity:0;transform:translateY(8px) scale(.98)}to{opacity:1;transform:none}}
@keyframes caSpin{to{transform:rotate(360deg)}}
@keyframes caBeat{0%,100%{transform:scale(.72);opacity:.75}50%{transform:scale(1);opacity:1}}
@keyframes caPop{from{transform:scale(.3);opacity:0}to{transform:none;opacity:1}}
@keyframes caSwap{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:none}}
@keyframes caShine{from{background-position:130% 0}to{background-position:-130% 0}}
@keyframes caStep{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.ca,.ca *,.ca *::before,.ca *::after{animation:none!important;transition:none!important}.ca[data-s=run] .ca-t{-webkit-text-fill-color:currentColor;background:none}}`;
    document.head.appendChild(st);
})();

/* ---------- بناء الكارت من البيانات ---------- */
function setText(node, text) {
    if (node.textContent === text) return;
    node.textContent = text;
    node.classList.remove('swap'); void node.offsetWidth; node.classList.add('swap');
}
function makeCard(card) {
    const c = card || el('div');
    c.className = 'ca'; c.textContent = ''; c.setAttribute('data-s', 'run');
    const h = el('button', 'ca-h'); h.type = 'button'; h.setAttribute('aria-expanded', 'false');
    const ic = el('span', 'ca-ic');
    const m = el('span', 'ca-m'); const t = el('span', 'ca-t'), s = el('span', 'ca-s'); m.append(t, s);
    const meta = el('span', 'ca-meta'); const favs = el('span', 'ca-favs'), time = el('bdi', 'ca-time'), chev = el('span', 'ca-chev'); chev.innerHTML = ICON.chev; meta.append(favs, time, chev);
    h.append(ic, m, meta);
    const body = el('div', 'ca-body'), bin = el('div', 'ca-body-in'), list = el('ol', 'ca-list'); bin.append(list); body.append(bin);
    c.append(h, body);
    return { c, h, ic, t, s, favs, time, list };
}
// الضغط بيتعالج على مستوى الصفحة عشان الكارت يفضل شغّال حتى لو اتنسخ كنص HTML
// (تكبير الصور بيتولّاه عارض universalsearch.js عن طريق .mc-tile[data-full])
document.addEventListener('click', e => {
    const h = e.target.closest && e.target.closest('.ca-h');
    if (!h) return;
    const c = h.closest('.ca'), o = c.classList.toggle('open');
    h.setAttribute('aria-expanded', o ? 'true' : 'false');
    if (o && c.getAttribute('data-s') === 'run') { const l = c.querySelector('.ca-list'); l.scrollTop = l.scrollHeight; }
});
document.addEventListener('error', e => {
    const i = e.target; if (!i || i.tagName !== 'IMG' || !i.closest) return;
    if (i.closest('.ca-favs,.ca-src')) i.remove(); else if (i.closest('.ca-imgs')) i.parentNode.remove();
}, true);

function linkImg(url, cls) { const i = el('img', cls); i.alt = ''; i.loading = 'lazy'; i.referrerPolicy = 'no-referrer'; i.src = url; return i; }
function itemEl(it) {
    const li = el('li', 'ca-item'); li.setAttribute('data-s', it.s);
    const dot = el('span', 'ca-dot'), b = el('div', 'ca-ib');
    const l = el('div', 'ca-il'), d = el('div', 'ca-id'), sub = el('ul', 'ca-sub'), srcs = el('div', 'ca-srcs'), imgs = el('div', 'ca-imgs');
    b.append(l, d, sub, srcs, imgs); li.append(dot, b);
    const view = { li, l, d, sub, srcs, imgs };
    l.textContent = it.t; d.textContent = it.d || '';
    (it.sub || []).forEach(x => addSubEl(view, x));
    (it.srcs || []).forEach(x => addSrcEl(view, x));
    (it.imgs || []).forEach(x => addImgEl(view, x));
    return view;
}
function addSubEl(view, x) {
    const li = el('li', x.s === 'err' ? 'bad' : '');
    if (x.url) { const a = el('a', '', x.t); a.href = x.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; li.append(a); } else li.textContent = x.t;
    view.sub.append(li); return li;
}
function addSrcEl(view, x) {
    const a = el('a', 'ca-src'); a.href = x.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.title = x.title || host(x.url);
    a.append(linkImg(fav(x.url)), el('span', '', host(x.url))); view.srcs.append(a);
}
function addImgEl(view, u) { const b = el('button', 'mc-tile'); b.type = 'button'; b.setAttribute('data-full', u); b.setAttribute('aria-label', 'تكبير الصورة'); b.append(linkImg(u)); view.imgs.append(b); }

function hostsOf(items) {
    const seen = new Map();
    items.forEach(it => {
        (it.srcs || []).forEach(x => { const h = host(x.url); if (h && !seen.has(h)) seen.set(h, x.url); });
        (it.sub || []).forEach(x => { const h = x.url && host(x.url); if (h && !seen.has(h)) seen.set(h, x.url); });
    });
    return Array.from(seen.values());
}
// العنوان النهائي بعد ما الشغل يخلص
function summary(items, stopped) {
    const bad = items.filter(i => i.s === 'err'), n = items.length;
    if (stopped) return { s: 'warn', t: 'وقفت التنفيذ', d: countWord(n) };
    if (bad.length && bad.length === n) return { s: 'err', t: n === 1 ? 'ما ظبطتش: ' + items[0].t : 'الخطوات ما ظبطتش', d: bad[bad.length - 1].d || 'دوس تشوف التفاصيل' };
    const names = Array.from(new Set(items.map(i => i.t))).join('، ');
    if (n === 1) return { s: 'ok', t: items[0].t, d: items[0].d || 'تم' };
    return { s: bad.length ? 'warn' : 'ok', t: 'خلّصت ' + countWord(n) + (bad.length ? ' (' + bad.length + ' ما ظبطتش)' : ''), d: names };
}
function paintDone(v, items, ms, stopped) {
    const x = summary(items, stopped);
    v.c.setAttribute('data-s', x.s);
    v.ic.innerHTML = ICON[x.s];
    setText(v.t, x.t); setText(v.s, x.d);
    v.time.textContent = ms ? dur(ms) : '';
    v.favs.textContent = ''; hostsOf(items).slice(0, 4).forEach(u => v.favs.append(linkImg(fav(u))));
}
// بيانات محفوظة (الشكل الجديد أو كارت البحث القديم) ← كارت جاهز
function fromStored(x) {
    if (!x) return null;
    if (Array.isArray(x.items)) return x.items;
    if (!Array.isArray(x.steps)) return null;
    const items = [];
    x.steps.forEach(s => {
        if (!s) return;
        const last = items[items.length - 1];
        if (s.kind === 'sources') { if (last) last.srcs = (last.srcs || []).concat(s.list || []); }
        else if (s.kind === 'images') { if (last) last.imgs = (last.imgs || []).concat(s.imgs || []); }
        else items.push({ t: plain(s.text), d: plain(s.detail, 200), s: s.state === 'err' ? 'err' : 'ok', sub: s.url ? [{ t: host(s.url), url: s.url }] : [] });
    });
    return items.filter(i => i.t);
}
function fill(card, x) {
    const items = fromStored(x); if (!items || !items.length) { card.style.display = 'none'; return card; }
    const v = makeCard(card);
    items.forEach(it => v.list.append(itemEl(it).li));
    paintDone(v, items, x.ms, x.stopped);
    return card;
}

/* ---------- الكارت الحي ---------- */
let run = null;
function live() {
    if (window.__coachQuiet) return null; // مكالمة «ساعدني» جوه الاختبار: مفيش حاجة بتتضاف في الشات
    if (run && run.v.c.isConnected) return run;
    if (run) { clearInterval(run.tick); run = null; }
    const box = $('aiChatMessages'); if (!box) return null;
    const empty = $('aiChatEmptyState'); if (empty) empty.style.display = 'none';
    const v = makeCard();
    const near = box.scrollHeight - box.scrollTop - box.clientHeight < 280;
    appendToAIMessages(v.c);
    run = { v, t0: Date.now(), items: [], views: [], open: [], idle: 0, turn: null, rec: null };
    // مكان الكارت في المحادثة المحفوظة بيتحدد من أول ما يبدأ، فيفضل قبل الرد
    try {
        const t = aiChatHistory[aiChatHistory.length - 1];
        if (t) { run.turn = t; run.rec = { k: 'card', d: { t: 'activity', x: null } }; (t.ui = t.ui || []).push(run.rec); }
    } catch (e) {}
    setText(v.t, 'بيشتغل…'); v.time.textContent = '0ث';
    run.tick = setInterval(() => { if (run) run.v.time.textContent = dur(Date.now() - run.t0); }, 1000);
    document.body.classList.add('ai-act-live');
    if (near) box.scrollTop = box.scrollHeight;
    return run;
}
// بننزل مع الكارت بس لو المستخدم أصلًا تحت
function follow() {
    const box = $('aiChatMessages');
    if (box && box.scrollHeight - box.scrollTop - box.clientHeight < 160) box.scrollTop = box.scrollHeight;
}
function show(title, detail) {
    if (!run) return;
    setText(run.v.t, title);
    if (detail !== undefined) setText(run.v.s, detail);
}
function addItem(it) {
    const view = itemEl(it);
    run.items.push(it); run.views.push(view);
    run.v.list.append(view.li);
    if (run.v.c.classList.contains('open')) run.v.list.scrollTop = run.v.list.scrollHeight;
    return view;
}
function scheduleFinish(ms) {
    if (!run) return;
    clearTimeout(run.idle);
    run.idle = setTimeout(() => {
        if (!run || run.open.length) return;
        // في الشات الكتابي الكارت بيقفل لما الرد كله يخلص (setAIBusy)
        if (typeof aiRequestInProgress !== 'undefined' && aiRequestInProgress) return;
        finish();
    }, ms);
}
function finish(stopped) {
    const r = run; if (!r) return;
    run = null;
    clearInterval(r.tick); clearTimeout(r.idle);
    document.body.classList.remove('ai-act-live');
    r.items.forEach((it, i) => { if (it.s === 'run') { it.s = stopped ? 'err' : 'ok'; r.views[i].li.setAttribute('data-s', it.s); } });
    const dropRec = () => { if (r.turn && r.turn.ui && r.rec) { const i = r.turn.ui.indexOf(r.rec); if (i >= 0) r.turn.ui.splice(i, 1); if (!r.turn.ui.length) delete r.turn.ui; } };
    if (!r.items.length) { r.v.c.remove(); dropRec(); return; }
    const ms = Date.now() - r.t0;
    paintDone(r.v, r.items, ms, stopped);
    if (r.rec) {
        const keep = r.items.slice(0, 60).map(i => ({ t: i.t, d: i.d, s: i.s, sub: (i.sub || []).slice(-30), srcs: (i.srcs || []).slice(0, 12), imgs: (i.imgs || []).filter(u => u.length < 600).slice(0, 8) }));
        r.rec.d.x = { v: 2, ms, stopped: !!stopped, items: keep };
        try { persistAIChatState(); } catch (e) {}
    }
    follow();
}

/* ---------- المدخلات: بداية/نهاية أداة، خطوة، سطر حالة ---------- */
function labelOf(name, args) {
    let l = '';
    try { l = typeof aiFnStatusLabel === 'function' ? aiFnStatusLabel(name, args) : ''; } catch (e) {}
    if (EXTRA[name] && (!l || /بنفّذ|⚙/.test(l) || l.indexOf(name) >= 0)) l = EXTRA[name];
    l = plain(l, 90);
    return l && l.indexOf(name) < 0 ? l : (EXTRA[name] || 'بنفّذ خطوة');
}
function detailOf(a) {
    a = a || {};
    for (const k of ['query', 'q', 'search_query', 'topic', 'url', 'title', 'name', 'file', 'filename', 'path', 'prompt', 'text']) {
        if (typeof a[k] === 'string' && a[k].trim()) return k === 'url' ? host(a[k]) || plain(a[k], 90) : plain(a[k], 90);
    }
    return '';
}
function resultOf(res) {
    if (!res) return '';
    if (res.status === 'error') return plain(res.message || res.error || 'فشلت', 160);
    const n = res.result_count != null ? res.result_count : Array.isArray(res.results) ? res.results.length : Array.isArray(res.pages) ? res.pages.length : null;
    return n != null ? (n ? n + ' نتيجة' : 'مفيش نتايج') : '';
}
function toolStart(name, args) {
    if (SKIP.test(String(name))) return null;
    if (!live()) return null;
    clearTimeout(run.idle);
    const it = { t: labelOf(name, args), d: detailOf(args), s: 'run', sub: [], srcs: [], imgs: [] };
    const view = addItem(it);
    const h = { run, it, view };
    run.open.push(h);
    show(it.t, it.d);
    follow();
    return h;
}
function toolEnd(h, res) {
    if (!h) return;
    const i = h.run.open.indexOf(h); if (i >= 0) h.run.open.splice(i, 1);
    const bad = !!(res && res.status === 'error');
    h.it.s = bad ? 'err' : 'ok';
    const info = resultOf(res);
    if (info) h.it.d = h.it.d && !bad ? h.it.d + ' — ' + info : info;
    h.view.li.setAttribute('data-s', h.it.s);
    h.view.d.textContent = h.it.d || '';
    if (run !== h.run) return;
    if (run.open.length) { const top = run.open[run.open.length - 1]; show(top.it.t, top.it.d); }
    else { show('بيجهّز الرد…', (bad ? 'ما ظبطتش: ' : 'خلصت: ') + h.it.t); scheduleFinish(1600); }
}
// خطوة من محرك البحث (مصادر / صور / سطر)
function step(o) {
    o = o || {};
    if (!live()) return null;
    clearTimeout(run.idle);
    let host_ = run.open[run.open.length - 1];
    let it = host_ ? host_.it : run.items[run.items.length - 1];
    let view = host_ ? host_.view : run.views[run.views.length - 1];
    if (!it) { it = { t: plain(o.text, 90) || 'بدوّر', d: plain(o.detail, 160), s: 'ok', sub: [], srcs: [], imgs: [] }; view = addItem(it); if (o.kind !== 'sources' && o.kind !== 'images') { show(it.t, it.d); scheduleFinish(2600); return { it, view }; } }
    let out = null;
    if (o.kind === 'sources') {
        (o.list || []).forEach(s => { const u = httpUrl(s && s.url); if (!u || it.srcs.length >= 12 || it.srcs.some(x => x.url === u)) return; const x = { url: u, title: plain(s.title, 80) }; it.srcs.push(x); addSrcEl(view, x); });
        show(it.t, 'لقيت ' + it.srcs.length + ' مصدر');
    } else if (o.kind === 'images') {
        (o.imgs || []).forEach(v => { const u = httpUrl(v); if (!u || it.imgs.length >= 8 || it.imgs.indexOf(u) >= 0) return; it.imgs.push(u); addImgEl(view, u); });
        show(it.t, 'لقيت صور');
    } else {
        const t = plain(o.text); if (!t) return null;
        const x = { t: o.detail ? t + ' — ' + plain(o.detail, 90) : t, url: httpUrl(o.url), s: o.state === 'err' ? 'err' : 'ok' };
        it.sub.push(x); out = addSubEl(view, x);
        show(it.t, x.t);
    }
    if (!run.open.length) scheduleFinish(2600);
    follow();
    return { it, view, node: out };
}

window.massrAct = { step, toolStart, toolEnd };

const baseExec = window.executeAIFunctionCall;
if (typeof baseExec === 'function') window.executeAIFunctionCall = async function (name, args) {
    let h = null; try { h = toolStart(name, args || {}); } catch (e) {}
    try {
        const r = await baseExec.apply(this, arguments);
        try { toolEnd(h, r); } catch (e) {}
        return r;
    } catch (e) {
        try { toolEnd(h, { status: 'error', message: (e && e.message) || String(e) }); } catch (x) {}
        throw e;
    }
};
// الأدوات بتكتب خطواتها بـ appendAIBubble('action'): أثناء الشغل بتدخل جوه الكارت
const baseBubble = window.appendAIBubble;
if (typeof baseBubble === 'function') window.appendAIBubble = function (kind, text) {
    if (window.__coachQuiet && kind === 'action') return document.createElement('div');
    if (kind === 'action' && run && run.open.length && !(typeof aiReplayingUI !== 'undefined' && aiReplayingUI) && !/^⏹/.test(String(text))) {
        try {
            const h = run.open[run.open.length - 1];
            const x = { t: plain(text, 220) || String(text), s: /⚠|❌|فشل|تعذر|تعذّر/.test(String(text)) ? 'err' : 'ok' };
            h.it.sub.push(x);
            const node = addSubEl(h.view, x);
            show(h.it.t, x.t);
            // لو الأداة بتحدّث نفس السطر (نسبة تقدّم مثلًا) الكارت بيتحدّث معاه
            new MutationObserver(() => { x.t = plain(node.textContent, 220); if (run && run.open.indexOf(h) >= 0) { run.v.s.textContent = x.t; } }).observe(node, { childList: true, characterData: true, subtree: true });
            follow();
            return node;
        } catch (e) {}
    }
    return baseBubble.apply(this, arguments);
};
const baseBusy = window.setAIBusy;
if (typeof baseBusy === 'function') window.setAIBusy = function (v) {
    const r = baseBusy.apply(this, arguments);
    if (!v) { try { finish(typeof aiUserStopped !== 'undefined' && aiUserStopped); } catch (e) {} }
    return r;
};
const baseTurnDone = window.aiLiveTurnDone;
window.aiLiveTurnDone = function () {
    if (run && !run.open.length) { try { finish(); } catch (e) {} }
    if (typeof baseTurnDone === 'function') return baseTurnDone.apply(this, arguments);
};
const replay = window.aiExtraReplay = window.aiExtraReplay || {};
const baseCard = replay.card;
replay.card = function (dd) {
    if (dd && dd.t === 'activity') { if (dd.x) { const c = fill(el('div'), dd.x); if (c.firstChild) appendToAIMessages(c); } return; }
    if (typeof baseCard === 'function') return baseCard.apply(this, arguments);
};

window.CoachActivity = { fill, finish: () => finish(), step };
})();
