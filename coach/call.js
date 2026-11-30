/* coach/call.js — واجهة المكالمة الصوتية مع «مدرب الإنتاجية».
   المحرك (اتصال Gemini Live والميكروفون وتشغيل الصوت) في index.html؛ الملف ده مسؤول عن الشكل والحركة:
   الشاشة الكاملة، الكرة العايمة (حركة زنبركية)، قايمة التحكم، واختيار صوت المدرب. */
(function () {
'use strict';
if (window.CoachCall) return;

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
const mmss = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
const noEmoji = t => String(t == null ? '' : t).replace(/[\p{Extended_Pictographic}️‍]/gu, '').replace(/\s+/g, ' ').trim();

const SVG = (d, n) => '<svg viewBox="0 0 24 24" width="' + (n || 22) + '" height="' + (n || 22) + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
const IC = {
    down: SVG('<path d="M6 9l6 6 6-6"/>', 24),
    voices: SVG('<path d="M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4"/>'),
    mic: SVG('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
    micOff: SVG('<path d="M9 9v2a3 3 0 0 0 5.1 2.1M15 9.4V6a3 3 0 0 0-5.7-1.3"/><path d="M5 11a7 7 0 0 0 11 5.7M19 11a7 7 0 0 1-.7 3M12 18v3M4 4l16 16"/>'),
    hush: SVG('<rect x="7" y="7" width="10" height="10" rx="2.5" fill="currentColor" stroke="none"/>'),
    pin: SVG('<path d="M12 17v4M8 4h8l-1 6 3 4H6l3-4-1-6z"/>'),
    expand: SVG('<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>'),
    end: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M12 9c-1.6 0-3.15.25-4.6.72v3.1c0 .39-.23.74-.56.9-.98.49-1.87 1.12-2.66 1.85a1 1 0 0 1-1.4-.02L.3 13.08a1 1 0 0 1 0-1.41C3.35 8.78 7.46 7 12 7s8.65 1.78 11.7 4.67a1 1 0 0 1 0 1.41l-2.48 2.47a1 1 0 0 1-1.4.02c-.8-.73-1.69-1.36-2.67-1.85a1 1 0 0 1-.56-.9v-3.1A15.2 15.2 0 0 0 12 9z"/></svg>',
    x: SVG('<path d="M6 6l12 12M18 6L6 18"/>'),
    play: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>',
    retry: SVG('<path d="M20 11a8 8 0 1 0-2.3 6.3M20 5v6h-6"/>', 18),
    chev: SVG('<path d="M9 5l7 7-7 7"/>', 14)
};

/* ---------- ألوان لكل صوت (الافتراضي فيروزي) ---------- */
const PALETTES = [
    ['#2dd4bf', '#0ea5e9', '#a5f3fc', '#06323c'], ['#fbbf24', '#f97316', '#fde68a', '#3d1c04'],
    ['#a78bfa', '#6366f1', '#f0abfc', '#1b1450'], ['#fb7185', '#e11d48', '#fecdd3', '#400818'],
    ['#34d399', '#059669', '#d9f99d', '#05301f'], ['#60a5fa', '#2563eb', '#bae6fd', '#0b1c48'],
    ['#f472b6', '#9333ea', '#fbcfe8', '#2e0b3c'], ['#fdba74', '#ef4444', '#fef3c7', '#401309'],
    ['#22d3ee', '#4f46e5', '#c7d2fe', '#0c1448'], ['#bef264', '#14b8a6', '#ecfccb', '#0a2e24']
];
const voices = () => (typeof AI_LIVE_VOICES !== 'undefined' ? AI_LIVE_VOICES : []);
function paletteOf(id) {
    const i = voices().findIndex(v => v.id === id);
    return PALETTES[(i <= 0 ? 0 : i) % PALETTES.length];
}
function paint(el, p) {
    if (!el) return;
    el.style.setProperty('--vo1', p[0]); el.style.setProperty('--vo2', p[1]);
    el.style.setProperty('--vo3', p[2]); el.style.setProperty('--vod', p[3]);
}

/* ---------- الكرة ---------- */
function makeOrb(cls) {
    const el = document.createElement('span');
    el.className = 'co-orb' + (cls ? ' ' + cls : '');
    el.innerHTML = '<span class="co-halo b"></span><span class="co-halo"></span><span class="co-core"><span class="co-sw s1"></span><span class="co-sw s2"></span><span class="co-sw s3"></span><span class="co-gloss"></span></span><span class="co-arc"></span><span class="co-moff">' + IC.micOff + '</span>';
    return {
        el, halo2: el.children[0], halo: el.children[1], core: el.children[2], arc: el.children[3],
        s1: el.children[2].children[0], s2: el.children[2].children[1], s3: el.children[2].children[2]
    };
}
function drawOrb(o, lv, a, br) {
    o.core.style.transform = 'scale(' + (1 + lv * .1 + br).toFixed(4) + ')';
    o.s1.style.transform = 'rotate(' + a.toFixed(2) + 'deg)';
    o.s2.style.transform = 'rotate(' + (130 - a * 1.37).toFixed(2) + 'deg)';
    o.s3.style.transform = 'rotate(' + (250 + a * .63).toFixed(2) + 'deg)';
    o.halo.style.transform = 'scale(' + (.97 + lv * .24 + br).toFixed(4) + ')';
    o.halo.style.opacity = (.34 + lv * .6).toFixed(3);
    o.halo2.style.transform = 'scale(' + (1 + lv * .55 + br * 2).toFixed(4) + ')';
    o.halo2.style.opacity = (.1 + lv * .5).toFixed(3);
}

/* ---------- الحالة ---------- */
let root = null, shell, big, floatEl, floatOrb, pill, picker = null;
let state = 'idle', statusText = '', timeText = '00:00', muted = false, openToken = 0;
let saved = null, barRO = null, autoMin = false;
// «مضيف» داخل الشات (مساعدة سؤال الاختبار): المكالمة بتتعرض جوه الكارت من غير شاشة كاملة
let host = null, hostSeen = true, hintText = '';
const anim = { raf: 0, last: 0, lv: 0, spd: .5, a: 20, buf: null };

function level() {
    if (picker && picker.open && picker.analyser) return rms(picker.analyser);
    if (typeof aiLiveCallActive === 'undefined' || !aiLiveCallActive) return 0;
    if (state === 'speaking' && aiLiveAnalyser) return rms(aiLiveAnalyser);
    if (state === 'listening' && !aiLiveMicMuted) { const v = aiLiveMicLevel || 0; aiLiveMicLevel = v * .86; return v; }
    return 0;
}
function rms(an) {
    if (!anim.buf || anim.buf.length !== an.fftSize) anim.buf = new Uint8Array(an.fftSize);
    an.getByteTimeDomainData(anim.buf);
    let s = 0; for (let i = 0; i < anim.buf.length; i++) { const v = (anim.buf[i] - 128) / 128; s += v * v; }
    return Math.min(1, Math.sqrt(s / anim.buf.length) * 3.4);
}
function wake() { if (!anim.raf) { anim.last = 0; anim.raf = requestAnimationFrame(frame); } }
function running() {
    return (typeof aiLiveCallActive !== 'undefined' && aiLiveCallActive) || !!(picker && picker.open) || F.moving;
}
function frame(t) {
    anim.raf = 0;
    const dt = anim.last ? Math.min(.05, Math.max(.001, (t - anim.last) / 1000)) : .016;
    anim.last = t;
    const target = level();
    anim.lv += (target - anim.lv) * Math.min(1, dt * (target > anim.lv ? 24 : 7));
    const st = picker && picker.open ? (picker.analyser ? 'speaking' : 'listening') : state;
    const base = st === 'speaking' ? 1.7 : st === 'thinking' ? 2.3 : st === 'connecting' ? 1.3 : st === 'idle' ? .1 : muted ? .25 : .72;
    anim.spd += (base + anim.lv * 2.2 - anim.spd) * Math.min(1, dt * 4);
    if (!reduce.matches) anim.a = (anim.a + anim.spd * dt * 52) % 36000;
    const br = reduce.matches ? 0 : Math.sin(t / 860) * .016;
    if (root && root.classList.contains('on') && !(picker && picker.open)) drawOrb(big, anim.lv, anim.a, br);
    if (F.visible) drawOrb(floatOrb, anim.lv, anim.a, br);
    if (host && hostSeen && host.orb) drawOrb(host.orb, anim.lv, anim.a, br);
    if (picker && picker.open) picker.step(dt, anim.lv, anim.a, br);
    stepFloat(dt);
    if (running()) anim.raf = requestAnimationFrame(frame);
}

/* ---------- بناء العناصر مرة واحدة ---------- */
function build() {
    if (root) return;
    root = document.createElement('div');
    root.id = 'coCall'; root.className = 'co-call'; root.setAttribute('data-state', 'idle');
    root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'مكالمة صوتية مع مدرب الإنتاجية');
    root.innerHTML = '<div class="co-bg"></div><div class="co-shell">' +
        '<div class="co-top"><button type="button" class="co-ib" id="coMinBtn" aria-label="تصغير المكالمة" title="تصغير المكالمة">' + IC.down + '</button>' +
        '<div class="co-title"><b>مدرب الإنتاجية</b><span class="co-sub"><i class="co-dot"></i><span id="coStateTxt">بيتصل…</span><bdi id="coTime">00:00</bdi></span></div>' +
        '<button type="button" class="co-ib" id="coVoiceBtn" aria-label="اختيار صوت المدرب" title="صوت المدرب">' + IC.voices + '</button></div>' +
        '<div class="co-stage"><div class="co-bigorb" id="coBigOrb"></div>' +
        '<div class="co-below"><div class="co-status" id="coStatus" aria-live="polite"></div><div class="co-hint" id="coHint"></div>' +
        '<div class="co-caps" id="coCaps"><p class="co-cap-user" id="coCapUser" dir="auto"></p><p class="co-cap-bot" id="coCapBot" dir="auto"></p></div>' +
        '<div class="co-sent" id="coSent"></div>' +
        '<button type="button" class="co-chip co-hush" id="coHush">' + IC.hush + ' اسكت وأنا سامعك</button>' +
        '<button type="button" class="co-chip co-retry" id="coRetry">' + IC.retry + ' جرّب تاني</button>' +
        '</div></div></div>';
    document.body.appendChild(root);
    shell = root.querySelector('.co-shell');
    big = makeOrb(); $('coBigOrb').appendChild(big.el);
    $('coMinBtn').addEventListener('click', () => minimize());
    $('coVoiceBtn').addEventListener('click', () => openVoices());
    $('coHush').addEventListener('click', () => { try { aiLiveHush(); } catch (e) {} });
    $('coRetry').addEventListener('click', () => { try { endAIVoiceCall(); } catch (e) {} setTimeout(() => { try { startAIVoiceCall(); } catch (e) {} }, 320); });
    bindSwipeDown();
    buildFloat();
}

/* ---------- سحب الشاشة لتحت = تصغير ---------- */
function bindSwipeDown() {
    let d = null;
    const reset = () => { shell.style.transform = ''; shell.style.opacity = ''; root.querySelector('.co-bg').style.opacity = ''; };
    shell.addEventListener('pointerdown', e => {
        if (e.button > 0 || e.target.closest('button,a,input,textarea,.co-caps')) return;
        d = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), dy: 0, on: false, hist: [] };
    });
    shell.addEventListener('pointermove', e => {
        if (!d || e.pointerId !== d.id) return;
        const dy = e.clientY - d.y, dx = e.clientX - d.x;
        if (!d.on) {
            if (dy < 10 || Math.abs(dx) > dy) return;
            d.on = true; root.classList.add('dragging'); try { shell.setPointerCapture(d.id); } catch (x) {}
        }
        d.dy = Math.max(0, dy);
        d.hist.push([performance.now(), d.dy]); if (d.hist.length > 6) d.hist.shift();
        const k = Math.min(1, d.dy / 520);
        shell.style.transform = 'translate3d(0,' + (d.dy * .82).toFixed(1) + 'px,0) scale(' + (1 - k * .16).toFixed(4) + ')';
        root.querySelector('.co-bg').style.opacity = (1 - k * .75).toFixed(3);
    });
    const end = e => {
        if (!d || e.pointerId !== d.id) return;
        const g = d; d = null;
        if (!g.on) return;
        root.classList.remove('dragging');
        const h = g.hist, v = h.length > 1 ? (h[h.length - 1][1] - h[0][1]) / Math.max(1, h[h.length - 1][0] - h[0][0]) : 0;
        if (e.type !== 'pointercancel' && (g.dy > 130 || (g.dy > 36 && v > .55))) { minimize(); setTimeout(reset, 320); }
        else reset();
    };
    shell.addEventListener('pointerup', end);
    shell.addEventListener('pointercancel', end);
}

/* ---------- شريط الكتابة أثناء المكالمة ---------- */
function measureBar() {
    const bar = $('aiChatBottomBar'); if (!bar || !root) return;
    const r = bar.getBoundingClientRect();
    if (r.height > 30) root.style.setProperty('--co-bar', Math.max(60, Math.round(window.innerHeight - r.top + 6)) + 'px');
    placeHome();
}
function composer(on) {
    const cb = $('aiVoiceCallBtn'), mic = $('aiMicBtn'), inp = $('aiChatInput'), bar = $('aiChatBottomBar');
    // حالة المرفقات المعلّقة (زرار الإرسال وعلامة الرفع) بتختلف جوه المكالمة وبرّاها
    setTimeout(() => { try { if (pendingAIImages.length) renderPendingAIImages(); updateAIChatInputRowState(); } catch (e) {} }, 0);
    if (on) {
        if (!saved) saved = { cb: cb ? cb.innerHTML : '', cbT: cb ? cb.title : '', mic: mic ? mic.innerHTML : '', micT: mic ? mic.title : '', ph: inp ? inp.placeholder : '' };
        document.body.classList.add('ai-in-call');
        if (cb) { cb.innerHTML = IC.end; cb.title = 'إنهاء المكالمة'; cb.setAttribute('aria-label', 'إنهاء المكالمة'); }
        if (inp) inp.placeholder = 'اكتب أو ابعت مرفق للمدرب…';
        micButton();
        if (bar && window.ResizeObserver && !barRO) { barRO = new ResizeObserver(measureBar); barRO.observe(bar); }
        setTimeout(measureBar, 0);
    } else {
        document.body.classList.remove('ai-in-call', 'ai-vc-big');
        if (!saved) return;
        if (cb) { cb.innerHTML = saved.cb; cb.title = saved.cbT; cb.setAttribute('aria-label', saved.cbT); }
        if (mic) { mic.innerHTML = saved.mic; mic.title = saved.micT; mic.classList.remove('vc-muted'); }
        if (inp) inp.placeholder = saved.ph;
        saved = null;
    }
}
function micButton() {
    const mic = $('aiMicBtn'); if (!mic || !saved) return;
    mic.innerHTML = muted ? IC.micOff : IC.mic;
    mic.classList.toggle('vc-muted', muted);
    mic.title = muted ? 'افتح الميكروفون' : 'اقفل الميكروفون';
    mic.setAttribute('aria-label', mic.title); mic.setAttribute('aria-pressed', muted ? 'true' : 'false');
}

/* ---------- فتح / قفل / تصغير / تكبير ---------- */
function goCoachTab() {
    const sec = $('section-ai-assistant');
    if (sec && sec.classList.contains('active')) return;
    try { switchTab('ai-assistant'); } catch (e) {}
}
function applyVoiceColors(id) {
    const p = paletteOf(id !== undefined ? id : (typeof aiLiveVoice !== 'undefined' ? aiLiveVoice : ''));
    [root, floatEl, pill, host && host.orb && host.orb.el].forEach(el => { if (el) { paint(el, p); el.querySelectorAll('.co-orb').forEach(o => paint(o, p)); } });
}
function open() {
    build(); openToken++; autoMin = false;
    aiLiveCallMinimized = !!host;
    if (!host) goCoachTab();
    applyVoiceColors();
    hideFloat(); hidePill();
    caps('', ''); const s = $('coSent'); s.classList.remove('on'); s.textContent = '';
    time('00:00');
    setMuted(false); // المكالمة الجديدة بتبدأ والمايك مفتوح (شكل الكتم مايفضلش من اللي قبلها)
    root.classList.remove('morph', 'dragging');
    if (host) { root.classList.remove('on', 'shown'); document.body.classList.remove('ai-vc-big'); composer(false); wake(); return; }
    root.classList.add('on'); document.body.classList.add('ai-vc-big');
    composer(true);
    try { const a = document.activeElement; if (a && a.blur) a.blur(); } catch (e) {}
    requestAnimationFrame(() => requestAnimationFrame(() => { if (aiLiveCallActive && !aiLiveCallMinimized) root.classList.add('shown'); }));
    wake();
}
function close() {
    const token = ++openToken;
    closeVoices();
    hidePill(); hideFloat();
    composer(false); autoMin = false;
    state = 'idle'; muted = false;
    if (root) {
        root.classList.remove('shown', 'morph', 'dragging');
        setTimeout(() => { if (token === openToken) root.classList.remove('on'); }, 260);
    }
    if (host) { const h = host; host = null; h.closed(); }
}
function minimize() {
    if (host || typeof aiLiveCallActive === 'undefined' || !aiLiveCallActive || aiLiveCallMinimized || !root) return;
    const r = big.core.getBoundingClientRect();
    const token = ++openToken;
    aiLiveCallMinimized = true;
    closeVoices();
    root.classList.add('morph'); root.classList.remove('shown');
    document.body.classList.remove('ai-vc-big');
    setTimeout(() => { if (token === openToken) { root.classList.remove('on', 'morph'); measureBar(); } }, 270);
    // الكرة العايمة بتبدأ من مكان وحجم الكرة الكبيرة وتنزل لمكانها بحركة زنبرك
    showFloat();
    if (r.width) { F.x = r.left + r.width / 2 - FS / 2; F.y = r.top + r.height / 2 - FS / 2; F.s = r.width / FS; }
    F.vx = F.vy = F.vs = 0; F.ts = 1; F.tucked = false; F.settle = null;
    placeHome(true);
    renderFloat(); scheduleTuck(); wake();
}
function restore() {
    if (typeof aiLiveCallActive === 'undefined' || !aiLiveCallActive || !aiLiveCallMinimized) return;
    if (host) { const h = host; host = null; composer(true); h.left(); }
    const token = ++openToken;
    aiLiveCallMinimized = false;
    hidePill(); clearTimeout(F.tuckT); F.tucked = false;
    goCoachTab();
    root.classList.add('on', 'morph'); document.body.classList.add('ai-vc-big');
    measureBar();
    const done = () => { if (token !== openToken) return; F.settle = null; root.classList.remove('morph'); hideFloat(); };
    requestAnimationFrame(() => {
        if (token !== openToken) return;
        root.classList.add('shown');
        const r = big.core.getBoundingClientRect();
        if (!F.visible || !r.width) { done(); return; }
        floatEl.classList.add('solid'); floatEl.classList.remove('tucked');
        F.tx = r.left + r.width / 2 - FS / 2; F.ty = r.top + r.height / 2 - FS / 2; F.ts = r.width / FS;
        F.settle = done; F.moving = true; wake();
        setTimeout(done, 520);
    });
    wake();
}

/* ---------- تحديثات المحرك ---------- */
const STATE_WORD = { connecting: 'بيتصل…', listening: 'بيسمعك', thinking: 'بيفكّر…', speaking: 'بيتكلم', idle: 'متوقفة' };
function stateWord() { return state === 'listening' && muted ? 'الميكروفون مقفول' : (STATE_WORD[state] || ''); }
function setState(s, status, hint) {
    build(); state = s;
    root.setAttribute('data-state', s); floatEl.setAttribute('data-state', s);
    if (status !== undefined) { statusText = noEmoji(status); $('coStatus').textContent = statusText; }
    if (hint !== undefined) { hintText = noEmoji(hint); $('coHint').textContent = hintText; }
    syncWords();
    if (host) host.state(s, statusText, hintText);
    else if (s === 'idle' && aiLiveCallActive && aiLiveCallMinimized) restore();
    wake();
}
function syncWords() {
    if (!root) return;
    $('coStateTxt').textContent = stateWord();
    const ps = pill.querySelector('#coPillState'); if (ps) ps.textContent = stateWord();
    const h = pill.querySelector('[data-a="hush"]'); if (h) h.disabled = state !== 'speaking';
}
function caps(user, bot) {
    if (!root) return;
    const u = String(user || '').trim(), b = String(bot || '').trim();
    if (host) host.caps(u, b);
    const box = $('coCaps'), near = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
    $('coCapUser').textContent = u; $('coCapBot').textContent = b;
    root.classList.toggle('has-caps', !!(u || b));
    if (near || !b) box.scrollTop = box.scrollHeight;
}
function setMuted(m) {
    muted = !!m;
    if (!root) return;
    root.classList.toggle('co-muted', muted); floatEl.classList.toggle('co-muted', muted); pill.classList.toggle('co-muted', muted);
    const b = pill.querySelector('[data-a="mute"]');
    if (b) { b.classList.toggle('active', muted); b.querySelector('i').innerHTML = muted ? IC.micOff : IC.mic; b.querySelector('small').textContent = muted ? 'المايك مقفول' : 'المايك'; }
    micButton(); syncWords();
    if (host) host.muted(muted);
    wake();
}
function time(t) {
    timeText = t || '00:00';
    if (!root) return;
    $('coTime').textContent = timeText; const p = pill.querySelector('#coPillTime'); if (p) p.textContent = timeText;
}
let sentT = 0;
function sent(items, label) {
    if (!root) return;
    const s = $('coSent'); s.textContent = '';
    (items || []).slice(0, 3).forEach(it => {
        if (it.url) { const i = document.createElement('img'); i.src = it.url; i.alt = ''; s.appendChild(i); }
        else { const i = document.createElement('i'); i.textContent = String(it.ext || 'ملف').slice(0, 4).toUpperCase(); s.appendChild(i); }
    });
    const t = document.createElement('span'); t.textContent = label || ''; s.appendChild(t);
    s.classList.remove('on'); void s.offsetWidth; s.classList.add('on');
    clearTimeout(sentT); sentT = setTimeout(() => s.classList.remove('on'), 5200);
}

/* ===================== الكرة العايمة ===================== */
const FS = 68;
const F = { x: 0, y: 0, vx: 0, vy: 0, s: 1, vs: 0, tx: 0, ty: 0, ts: 1, visible: false, moving: false, drag: null, tucked: false, tuckT: 0, settle: null, lastTap: 0, pinned: false, home: { side: 'l', yr: .34 } };
try {
    F.pinned = localStorage.getItem('app_co_float_pin') === '1';
    const h = JSON.parse(localStorage.getItem('app_co_float') || 'null');
    if (h && (h.side === 'l' || h.side === 'r') && isFinite(h.yr)) F.home = { side: h.side, yr: clamp(h.yr, 0, 1) };
} catch (e) {}

function viewport() {
    const vv = window.visualViewport;
    return { w: document.documentElement.clientWidth || window.innerWidth, h: vv ? Math.min(window.innerHeight, vv.height + vv.offsetTop) : window.innerHeight };
}
function bounds() {
    const v = viewport(); let bottom = v.h - 12;
    const bar = $('aiChatBottomBar');
    if (bar) { const r = bar.getBoundingClientRect(); if (r.height > 30 && r.width > 0 && r.top > v.h * .4) bottom = Math.min(bottom, r.top - 8); }
    return { minX: 8, maxX: Math.max(8, v.w - FS - 8), minY: 12, maxY: Math.max(12, bottom - FS), w: v.w };
}
function tuckX(b) { return F.home.side === 'l' ? -FS * .46 : b.w - FS * .54; }
function placeHome(force) {
    if (!F.visible || F.drag || F.settle) return;
    const b = bounds();
    F.tx = F.tucked ? tuckX(b) : (F.home.side === 'l' ? b.minX : b.maxX);
    F.ty = clamp(b.minY + F.home.yr * (b.maxY - b.minY), b.minY, b.maxY);
    floatEl.setAttribute('data-side', F.home.side);
    F.moving = true; wake();
    if (force) positionPill();
}
function buildFloat() {
    floatEl = document.createElement('div');
    floatEl.id = 'coFloat'; floatEl.className = 'co-float'; floatEl.tabIndex = 0;
    floatEl.setAttribute('role', 'button'); floatEl.setAttribute('aria-label', 'المكالمة شغالة — دوس للتحكم، دوستين للتكبير');
    floatOrb = makeOrb(); floatEl.appendChild(floatOrb.el);
    const ch = document.createElement('span'); ch.className = 'co-chev'; ch.innerHTML = IC.chev; floatEl.appendChild(ch);
    document.body.appendChild(floatEl);

    pill = document.createElement('div'); pill.id = 'coPill'; pill.className = 'co-pill'; pill.setAttribute('role', 'menu');
    const btn = (a, icon, label, cls) => '<button type="button" role="menuitem" data-a="' + a + '"' + (cls ? ' class="' + cls + '"' : '') + '><i>' + icon + '</i><small>' + label + '</small></button>';
    pill.innerHTML = '<div class="co-pill-h"><i class="co-dot"></i><span id="coPillState"></span><bdi id="coPillTime">00:00</bdi></div><div class="co-pill-b">' +
        btn('expand', IC.expand, 'تكبير') + btn('mute', IC.mic, 'المايك') + btn('hush', IC.hush, 'اسكت') + btn('pin', IC.pin, 'تثبيت') + btn('end', IC.end, 'إنهاء', 'end') + '</div>';
    document.body.appendChild(pill);
    pill.querySelector('[data-a="pin"]').classList.toggle('active', F.pinned);
    pill.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        const a = b.getAttribute('data-a');
        if (a === 'expand') restore();
        else if (a === 'mute') { try { toggleAIVoiceCallMute(); } catch (x) {} }
        else if (a === 'hush') { try { aiLiveHush(); } catch (x) {} hidePill(); }
        else if (a === 'pin') {
            F.pinned = !F.pinned; b.classList.toggle('active', F.pinned);
            try { localStorage.setItem('app_co_float_pin', F.pinned ? '1' : '0'); } catch (x) {}
            try { showToast(F.pinned ? 'الكرة هتفضل ظاهرة' : 'الكرة هتستخبى على الجنب لما تسيبها'); } catch (x) {}
        } else if (a === 'end') { hidePill(); try { endAIVoiceCall(); } catch (x) {} }
    });
    document.addEventListener('pointerdown', e => { if (pill.classList.contains('on') && !pill.contains(e.target) && !floatEl.contains(e.target)) { hidePill(); scheduleTuck(); } }, true);

    floatEl.addEventListener('pointerdown', e => {
        if (e.button > 0 || F.settle) return;
        e.preventDefault(); clearTimeout(F.tuckT);
        try { floatEl.setPointerCapture(e.pointerId); } catch (x) {}
        F.drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: F.x, oy: F.y, moved: false, hist: [[e.timeStamp, e.clientX, e.clientY]] };
        F.vx = F.vy = 0; F.ts = 1.1; F.moving = true; wake();
    });
    floatEl.addEventListener('pointermove', e => {
        const d = F.drag; if (!d || e.pointerId !== d.id) return;
        const list = e.getCoalescedEvents ? e.getCoalescedEvents() : null;
        const p = list && list.length ? list[list.length - 1] : e;
        const dx = p.clientX - d.sx, dy = p.clientY - d.sy;
        if (!d.moved) {
            if (Math.hypot(dx, dy) < 6) return;
            d.moved = true; hidePill();
            if (F.tucked) { F.tucked = false; floatEl.classList.remove('tucked'); }
        }
        const b = bounds(), rubber = (v, lo, hi) => v < lo ? lo - (lo - v) * .35 : v > hi ? hi + (v - hi) * .35 : v;
        F.x = rubber(d.ox + dx, b.minX, b.maxX); F.y = rubber(d.oy + dy, b.minY, b.maxY);
        d.hist.push([e.timeStamp, p.clientX, p.clientY]);
        while (d.hist.length > 2 && e.timeStamp - d.hist[0][0] > 90) d.hist.shift();
        const f0 = d.hist[0], dtm = Math.max(8, e.timeStamp - f0[0]) / 1000;
        F.vx = clamp((p.clientX - f0[1]) / dtm, -3400, 3400); F.vy = clamp((p.clientY - f0[2]) / dtm, -3400, 3400);
        renderFloat();
    });
    const up = e => {
        const d = F.drag; if (!d || e.pointerId !== d.id) return;
        F.drag = null; F.ts = 1;
        if (!d.moved) { F.vx = F.vy = 0; if (e.type === 'pointerup') tap(); else placeHome(); wake(); return; }
        const last = d.hist[d.hist.length - 1];
        if (e.timeStamp - last[0] > 80) F.vx = F.vy = 0;   // وقف قبل ما يسيبها: مفيش رمية
        const b = bounds();
        const px = F.x + F.vx * .17, py = F.y + F.vy * .17;
        F.home = { side: px + FS / 2 < b.w / 2 ? 'l' : 'r', yr: clamp((clamp(py, b.minY, b.maxY) - b.minY) / Math.max(1, b.maxY - b.minY), 0, 1) };
        try { localStorage.setItem('app_co_float', JSON.stringify(F.home)); } catch (x) {}
        placeHome(); scheduleTuck();
    };
    floatEl.addEventListener('pointerup', up);
    floatEl.addEventListener('pointercancel', up);
    floatEl.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(); } });
    const re = () => { if (F.visible) { placeHome(true); } if (root && root.classList.contains('on')) measureBar(); };
    window.addEventListener('resize', re);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', re);
}
function tap() {
    const now = Date.now(), dbl = now - F.lastTap < 340;
    F.lastTap = now;
    if (dbl) { hidePill(); restore(); return; }
    if (F.tucked) { F.tucked = false; floatEl.classList.remove('tucked'); placeHome(); scheduleTuck(); return; }
    if (pill.classList.contains('on')) { hidePill(); scheduleTuck(); } else showPill();
}
function scheduleTuck() {
    clearTimeout(F.tuckT);
    if (F.pinned) return;
    F.tuckT = setTimeout(() => {
        if (!F.visible || F.drag || F.pinned || pill.classList.contains('on') || state === 'connecting') { scheduleTuck(); return; }
        F.tucked = true; floatEl.classList.add('tucked'); placeHome();
    }, 4200);
}
function showPill() {
    clearTimeout(F.tuckT);
    pill.classList.add('on'); syncWords(); positionPill();
}
function hidePill() { if (pill) pill.classList.remove('on'); }
function positionPill() {
    if (!pill || !pill.classList.contains('on')) return;
    const v = viewport(), w = pill.offsetWidth, h = pill.offsetHeight, cx = F.tx + FS / 2;
    const x = clamp(cx - w / 2, 8, v.w - w - 8);
    const below = F.ty + FS + 12 + h < bounds().maxY + FS;
    const y = below ? F.ty + FS + 12 : Math.max(8, F.ty - h - 12);
    pill.style.left = Math.round(x) + 'px'; pill.style.top = Math.round(y) + 'px';
    pill.style.transformOrigin = Math.round(cx - x) + 'px ' + (below ? '0' : '100%');
}
function showFloat() { build(); F.visible = true; floatEl.classList.add('on'); floatEl.classList.remove('tucked', 'solid'); floatEl.setAttribute('data-side', F.home.side); }
function hideFloat() { F.visible = false; F.moving = false; F.drag = null; F.settle = null; clearTimeout(F.tuckT); F.tucked = false; if (floatEl) floatEl.classList.remove('on', 'tucked', 'solid'); }
function stepFloat(dt) {
    if (!F.visible) { F.moving = false; return; }
    const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
    const K = F.settle ? 300 : 330, C = F.settle ? 32 : 28;
    for (let i = 0; i < n; i++) {
        if (!(F.drag && F.drag.moved)) {
            F.vx += ((F.tx - F.x) * K - F.vx * C) * h; F.x += F.vx * h;
            F.vy += ((F.ty - F.y) * K - F.vy * C) * h; F.y += F.vy * h;
        }
        F.vs += ((F.ts - F.s) * 300 - F.vs * 30) * h; F.s += F.vs * h;
    }
    if (F.drag && F.drag.moved) { F.vx *= Math.pow(.02, dt); F.vy *= Math.pow(.02, dt); }
    const still = !F.drag && Math.abs(F.tx - F.x) < .35 && Math.abs(F.ty - F.y) < .35 && Math.abs(F.vx) < 6 && Math.abs(F.vy) < 6 && Math.abs(F.ts - F.s) < .004 && Math.abs(F.vs) < .05;
    if (still) { F.x = F.tx; F.y = F.ty; F.s = F.ts; F.vx = F.vy = F.vs = 0; }
    renderFloat();
    F.moving = !still;
    if (F.settle && Math.hypot(F.tx - F.x, F.ty - F.y) < 6 && Math.abs(F.ts - F.s) < .12) { const f = F.settle; F.settle = null; f(); }
}
function renderFloat() {
    if (!floatEl) return;
    const sp = Math.hypot(F.vx, F.vy), q = reduce.matches ? 0 : Math.min(.14, sp / 9000);
    let t = 'translate3d(' + F.x.toFixed(2) + 'px,' + F.y.toFixed(2) + 'px,0)';
    if (q > .006) { const a = Math.atan2(F.vy, F.vx).toFixed(3); t += ' rotate(' + a + 'rad) scale(' + (1 + q).toFixed(3) + ',' + (1 - q * .7).toFixed(3) + ') rotate(' + (-a) + 'rad)'; }
    t += ' scale(' + F.s.toFixed(4) + ')';
    floatEl.style.transform = t;
}

/* ===================== المكالمة جوه كارت في الشات ===================== */
// h: { orb, state(s, status, hint), caps(user, bot), muted(bool), closed(), left() }
function embed(h) {
    build();
    if (host && host !== h) { const o = host; host = null; o.left(); }
    host = h; hostSeen = true;
    if (h.orb) paint(h.orb.el, paletteOf(typeof aiLiveVoice !== 'undefined' ? aiLiveVoice : ''));
    if (typeof aiLiveCallActive === 'undefined' || !aiLiveCallActive) return;
    openToken++; autoMin = false; closeVoices();
    root.classList.remove('on', 'shown', 'morph', 'dragging'); document.body.classList.remove('ai-vc-big');
    composer(false); hidePill(); hideFloat();
    aiLiveCallMinimized = true;
    h.state(state, statusText, hintText); h.muted(muted); wake();
}
// الكرة العايمة بتظهر في مكانها على طول
function parkFloat() {
    showFloat(); F.tucked = false; F.settle = null; placeHome(true);
    F.x = F.tx; F.y = F.ty; F.vx = F.vy = F.vs = 0; F.s = .55; F.ts = 1; F.moving = true;
    renderFloat(); scheduleTuck(); wake();
}
// المضيف اتقفل والمكالمة لسه شغالة (كانت مفتوحة من قبله): ترجع كرة عايمة
function unembed() {
    if (!host) return;
    host = null;
    if (typeof aiLiveCallActive === 'undefined' || !aiLiveCallActive) return;
    aiLiveCallMinimized = true; composer(true); parkFloat();
}
// لو الكارت خرج من الشاشة بنطلّع الكرة العايمة عشان التحكم يفضل قريب
function hostVisible(v) {
    hostSeen = !!v;
    if (!host || typeof aiLiveCallActive === 'undefined' || !aiLiveCallActive) return;
    if (v) { hidePill(); hideFloat(); wake(); } else if (!F.visible) parkFloat();
}

/* ===================== اختيار صوت المدرب ===================== */
const GREETING = 'أهلاً بيك! أنا مدرب الإنتاجية، وجاهز أساعدك في أي وقت.';
const TTS_MODELS = ['gemini-2.5-flash-preview-tts', 'gemini-2.5-pro-preview-tts'];
function pcmToWav(pcm, rate) {
    const b = new ArrayBuffer(44 + pcm.length), v = new DataView(b);
    const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + pcm.length, true); w(8, 'WAVE'); w(12, 'fmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    w(36, 'data'); v.setUint32(40, pcm.length, true); new Uint8Array(b, 44).set(pcm);
    return b;
}
async function ttsRest(voice, text) {
    if (navigator.onLine === false) throw { code: 'offline' };
    let last = { code: 'network' };
    for (let attempt = 0; attempt < 3; attempt++) {
        const ctx = consumeActiveAIKeyContext();
        if (!ctx || !ctx.key) break;
        for (const model of TTS_MODELS) {
            let res;
            try {
                res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent?key=' + encodeURIComponent(ctx.key), {
                    method: 'POST', headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ contents: [{ parts: [{ text: text || GREETING }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice || 'Kore' } } } } })
                });
            } catch (e) { last = { code: 'network' }; break; }
            if (res.ok) {
                let j = null; try { j = await res.json(); } catch (e) {}
                const parts = j && j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts;
                const inl = Array.isArray(parts) ? parts.map(p => p.inlineData || p.inline_data).find(d => d && d.data) : null;
                if (inl) {
                    const m = /rate=(\d+)/.exec(inl.mimeType || inl.mime_type || '');
                    return pcmToWav(aiB64ToBytes(inl.data), m ? parseInt(m[1], 10) : 24000);
                }
                last = { code: 'empty' }; break;
            }
            const txt = (await res.text().catch(() => '')).toLowerCase();
            if (res.status === 429 || res.status === 401 || res.status === 403) {
                try { if (ctx.isDefault && ctx.index !== -1 && /resource_exhausted|quota|429|permission_denied|api key not valid/.test(txt)) markDefaultKeyExhaustedToday(ctx.index); } catch (e) {}
                last = { code: 'quota' }; break;
            }
            if (res.status === 404) continue;
            last = { code: 'http' }; break;
        }
    }
    throw last;
}
async function ttsGenerate(text, voice) {
    if (typeof quranTtsGenerate === 'function') { try { const w = await quranTtsGenerate(text, voice); if (w) return w; } catch (e) {} }
    return ttsRest(voice, text);
}
const samples = new Map();

function buildPicker() {
    if (picker) return picker;
    const list = voices().filter(v => v.id);
    const el = document.createElement('div');
    el.id = 'coVoices'; el.className = 'co-voices'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'اختيار صوت المدرب');
    el.innerHTML = '<div class="co-bg"></div><div class="co-vtop"><button type="button" class="co-ib" id="coVClose" aria-label="إغلاق">' + IC.x + '</button><b>صوت المدرب</b><span></span></div>' +
        '<p class="co-vsub">اسحب يمين وشمال، ودوس على الكرة تسمع الصوت</p>' +
        '<div class="co-vstage" id="coVStage"></div>' +
        '<div class="co-vname" id="coVName" aria-live="polite"><b></b><small></small></div>' +
        '<div class="co-vnote" id="coVNote" aria-live="polite"></div>' +
        '<div class="co-vprog"><div><i id="coVBar"></i></div><bdi id="coVCount"></bdi></div>' +
        '<div class="co-vactions"><button type="button" class="co-vplay" id="coVPlay" aria-label="اسمع الصوت">' + IC.play + '</button><button type="button" class="co-vuse" id="coVUse">استخدم الصوت ده</button></div>';
    document.body.appendChild(el);
    const stage = el.querySelector('#coVStage');
    const items = list.map((v, i) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'co-vitem'; b.setAttribute('aria-label', v.name + ' — ' + v.hint);
        const o = makeOrb(); paint(o.el, paletteOf(v.id)); b.appendChild(o.el); b._i = i; b._o = o; stage.appendChild(b); return b;
    });
    const P = {
        el, items, list, open: false, pos: 0, vel: 0, target: 0, idx: -1, drag: null, analyser: null,
        ctx: null, src: null, token: 0, timer: 0, savedMute: null,
        spacing() { return Math.max(110, (items[0].offsetWidth || 150) * .95); },
        step(dt, lv, a, br) {
            if (!this.drag) {
                const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
                for (let i = 0; i < n; i++) { this.vel += ((this.target - this.pos) * 210 - this.vel * 25) * h; this.pos += this.vel * h; }
                if (Math.abs(this.target - this.pos) < .001 && Math.abs(this.vel) < .01) { this.pos = this.target; this.vel = 0; }
            }
            const sp = this.spacing();
            for (const it of items) {
                const d = it._i - this.pos, ad = Math.abs(d);
                if (ad > 3) { if (it.style.visibility !== 'hidden') it.style.visibility = 'hidden'; continue; }
                it.style.visibility = '';
                const k = Math.min(1, ad), sc = 1 - k * .42 - Math.max(0, Math.min(1, ad - 1)) * .14;
                // من اليمين للشمال: الصوت اللي بعده على الشمال
                it.style.transform = 'translate3d(' + (-d * sp).toFixed(1) + 'px,0,0) scale(' + sc.toFixed(4) + ')';
                it.style.opacity = clamp(1 - k * .45 - Math.max(0, ad - 1) * .32, 0, 1).toFixed(3);
                it.style.zIndex = String(10 - Math.round(ad));
                if (ad < 1.6) { const near = Math.max(0, 1 - ad); drawOrb(it._o, lv * near, a, br * near); }
            }
            const i = clamp(Math.round(this.pos), 0, list.length - 1);
            if (i !== this.idx) this.show(i);
        },
        show(i) {
            this.idx = i; const v = list[i];
            const nm = el.querySelector('#coVName'); nm.querySelector('b').textContent = v.name; nm.querySelector('small').textContent = v.hint;
            nm.classList.remove('swap'); void nm.offsetWidth; nm.classList.add('swap');
            el.querySelector('#coVCount').textContent = (i + 1) + ' / ' + list.length;
            el.querySelector('#coVBar').style.transform = 'scaleX(' + ((i + 1) / list.length).toFixed(4) + ')';
            const use = el.querySelector('#coVUse'), cur = v.id === aiLiveVoice;
            use.textContent = cur ? 'ده الصوت الحالي ✓' : 'استخدم الصوت ده'; use.classList.toggle('current', cur);
            paint(el, paletteOf(v.id));
        },
        go(i, speak) {
            this.target = clamp(i, 0, list.length - 1);
            this.stopAudio(); this.note('');
            if (speak !== false) this.timer = setTimeout(() => this.preview(), 420);
            wake();
        },
        note(m) { el.querySelector('#coVNote').textContent = m || ''; },
        loading(on) { const cur = Math.round(this.target); items.forEach(it => it._o.el.classList.toggle('loading', !!on && it._i === cur)); },
        stopAudio() {
            this.token++; clearTimeout(this.timer);
            if (this.src) { try { this.src.onended = null; this.src.stop(); } catch (e) {} try { this.src.disconnect(); } catch (e) {} this.src = null; }
            this.analyser = null; this.loading(false);
        },
        async preview() {
            const v = list[clamp(Math.round(this.target), 0, list.length - 1)];
            this.stopAudio(); const my = this.token;
            this.loading(true); this.note('');
            try {
                const AC = window.AudioContext || window.webkitAudioContext; if (!AC) throw { code: 'noaudio' };
                this.ctx = this.ctx || new AC();
                if (this.ctx.state === 'suspended') { try { await this.ctx.resume(); } catch (e) {} }
                let wav = samples.get(v.id);
                if (!wav) { wav = await ttsGenerate(GREETING, v.id); samples.set(v.id, wav); }
                const ab = await new Promise((ok, no) => this.ctx.decodeAudioData(wav.slice(0), ok, no));
                if (my !== this.token) return;
                const src = this.ctx.createBufferSource(); src.buffer = ab;
                const an = this.ctx.createAnalyser(); an.fftSize = 512; src.connect(an); an.connect(this.ctx.destination);
                this.src = src; this.analyser = an; this.loading(false);
                src.onended = () => { if (my === this.token) { this.analyser = null; } };
                src.start();
            } catch (e) {
                if (my !== this.token) return;
                this.loading(false);
                const c = e && e.code;
                this.note(c === 'offline' ? 'مفيش نت، فمش هقدر أسمّعك العيّنة — تقدر تختار الصوت عادي' : c === 'quota' ? 'العيّنة مش متاحة دلوقتي (الحصة خلصت) — تقدر تختار الصوت عادي' : 'العيّنة ماشتغلتش — تقدر تختار الصوت عادي');
            }
        }
    };
    stage.addEventListener('pointerdown', e => {
        if (e.button > 0) return;
        P.drag = { id: e.pointerId, x: e.clientX, start: P.pos, moved: false, hist: [[e.timeStamp, e.clientX]], item: e.target.closest('.co-vitem') };
        P.vel = 0; try { stage.setPointerCapture(e.pointerId); } catch (x) {}
        wake();
    });
    stage.addEventListener('pointermove', e => {
        const d = P.drag; if (!d || e.pointerId !== d.id) return;
        const dx = e.clientX - d.x;
        if (!d.moved) { if (Math.abs(dx) < 6) return; d.moved = true; P.stopAudio(); }
        let p = d.start + dx / P.spacing();
        if (p < 0) p *= .35; else if (p > list.length - 1) p = list.length - 1 + (p - list.length + 1) * .35;
        P.pos = p;
        d.hist.push([e.timeStamp, e.clientX]); while (d.hist.length > 2 && e.timeStamp - d.hist[0][0] > 100) d.hist.shift();
    });
    const up = e => {
        const d = P.drag; if (!d || e.pointerId !== d.id) return;
        P.drag = null;
        if (!d.moved) {
            P.pos = d.start;
            if (e.type === 'pointerup' && d.item) { if (d.item._i === Math.round(P.target)) P.preview(); else P.go(d.item._i); }
            else P.target = Math.round(P.pos);
            return;
        }
        const f = d.hist[0], l = d.hist[d.hist.length - 1];
        const v = e.timeStamp - l[0] > 90 ? 0 : (l[1] - f[1]) / Math.max(8, l[0] - f[0]) * 1000 / P.spacing();
        P.vel = clamp(v, -14, 14);
        P.go(Math.round(P.pos + clamp(v * .18, -3, 3)));
    };
    stage.addEventListener('pointerup', up);
    stage.addEventListener('pointercancel', up);
    // الضغط بالكيبورد (الضغط باللمس بيتعالج فوق)
    stage.addEventListener('click', e => { const it = e.target.closest('.co-vitem'); if (it && e.detail === 0) { if (it._i === Math.round(P.target)) P.preview(); else P.go(it._i); } });
    el.querySelector('#coVClose').addEventListener('click', () => closeVoices());
    el.querySelector('#coVPlay').addEventListener('click', () => P.preview());
    el.querySelector('#coVUse').addEventListener('click', () => {
        const v = list[clamp(Math.round(P.target), 0, list.length - 1)];
        closeVoices();
        applyVoiceColors(v.id);
        try { selectAIVcVoice(v.id); } catch (e) {}
    });
    picker = P; return P;
}
function openVoices() {
    const P = buildPicker();
    if (P.open) return;
    P.open = true;
    const cur = Math.max(0, P.list.findIndex(v => v.id === aiLiveVoice));
    P.pos = P.target = cur; P.vel = 0; P.idx = -1; P.show(cur); P.note('');
    // الميكروفون بيتقفل مؤقتًا عشان المدرب مايسمعش العيّنة ويرد عليها
    if (typeof aiLiveCallActive !== 'undefined' && aiLiveCallActive && P.savedMute === null) { P.savedMute = aiLiveMicMuted; aiLiveMicMuted = true; try { stopAILivePlayback(); } catch (e) {} }
    P.el.classList.add('on');
    requestAnimationFrame(() => requestAnimationFrame(() => { if (P.open) P.el.classList.add('shown'); }));
    P.timer = setTimeout(() => P.preview(), 520);
    wake();
}
function closeVoices() {
    const P = picker; if (!P || !P.open) return;
    P.open = false; P.stopAudio(); P.drag = null;
    if (P.savedMute !== null) { if (aiLiveCallActive) aiLiveMicMuted = P.savedMute; P.savedMute = null; }
    P.el.classList.remove('shown');
    setTimeout(() => { if (!P.open) P.el.classList.remove('on'); }, 260);
}

/* ---------- ربط بالتطبيق ---------- */
document.addEventListener('keydown', e => {
    if (picker && picker.open) {
        if (e.key === 'ArrowLeft') picker.go(Math.round(picker.target) + 1);
        else if (e.key === 'ArrowRight') picker.go(Math.round(picker.target) - 1);
        else if (e.key === 'Escape') closeVoices();
        return;
    }
    if (e.key !== 'Escape' || typeof aiLiveCallActive === 'undefined' || !aiLiveCallActive) return;
    if (state === 'speaking') { try { aiLiveHush(); } catch (x) {} }
    else if (!aiLiveCallMinimized) minimize();
});
// لما تخرج من قسم المدرب والمكالمة شغالة بتتصغّر لكرة عايمة، ولما ترجع تتفتح تاني
const baseSwitch = window.switchTab;
if (typeof baseSwitch === 'function') {
    window.switchTab = function (tab) {
        const r = baseSwitch.apply(this, arguments);
        try {
            if (typeof aiLiveCallActive === 'undefined' || !aiLiveCallActive) autoMin = false;
            else if (tab !== 'ai-assistant' && !aiLiveCallMinimized) { minimize(); autoMin = true; }
            else if (tab === 'ai-assistant' && autoMin && aiLiveCallMinimized) { autoMin = false; restore(); }
            if (F.visible) setTimeout(() => placeHome(true), 60);
        } catch (e) {}
        return r;
    };
}

window.CoachCall = {
    open, close, minimize, restore, openVoices, closeVoices,
    state: setState, caps, muted: setMuted, time, sent,
    embed, unembed, hostVisible, embedded: () => !!host,
    wake, makeOrb, drawOrb, paint, paletteOf, icons: IC
};
window.minimizeAIVoiceCall = minimize;
window.restoreAIVoiceCall = restore;
window.openAIVcVoiceSheet = openVoices;
window.closeAIVcVoiceSheet = closeVoices;
window.aiTtsGenerate = ttsGenerate;
})();
