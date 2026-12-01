/* ذاكرة الغلطات: بتحفظ الكلمات اللي بتغلط فيها في التسميع، وبتفتحلك صفحة «غلطاتي» ترجع تتدرّب عليها.
   الجزء الأول (المخزن) منطق صافي من غير DOM، بيتختبر في node. الجزء التاني الواجهة وبتشتغل في المتصفح بس.
   التخزين: localStorage بمفتاح app_quran_weak_v1 (زي باقي بيانات القرآن في التطبيق). */
(function (root) {
  'use strict';

  const KEY = 'app_quran_weak_v1';
  const LEVEL_KEY = 'app_tasmee_strict';
  const MAX_ITEMS = 800, MAX_SESSIONS = 60, MASTER_AT = 3, IGNORE_AT = 2;
  // أنواع الغلطات (نفس أسماء why في النواة + hint للتلميح)
  const KINDS = { letter: 'حرف', vowel: 'حركة', extra: 'كلمة زيادة قبلها', end: 'آخر الآية', skip: 'نسيان / تخطّي', wrong: 'نطق مختلف', hint: 'تلميح' };
  const KIND_HELP = {
    letter: 'اتنطق حرف مكان حرف (زي و/ف أو س/ص)',
    vowel: 'حركة غلط (زي ذَنوب/ذُنوب أو إدبار/أدبار)',
    extra: 'اتقالت كلمة زيادة مش في الآية قبل الكلمة دي',
    end: 'غلط في آخر كلمة في الآية',
    skip: 'الكلمة اتنسيت أو اتخطّت',
    wrong: 'الكلمة اتقالت بشكل مختلف',
    hint: 'احتجت تلميح'
  };

  // ---------------- المخزن (منطق صافي) ----------------
  const key = (s, a, w) => s + ':' + a + ':' + w;

  function createStore(storage) {
    let db = null;
    const fresh = () => ({ v: 1, items: {}, sessions: [], ignore: {} });
    function load() {
      if (db) return db;
      try {
        const x = JSON.parse(storage.getItem(KEY) || 'null');
        db = x && x.v === 1 && x.items ? x : fresh();
      } catch (e) { db = fresh(); }
      if (!db.sessions) db.sessions = [];
      if (!db.ignore) db.ignore = {};
      return db;
    }
    function save() {
      try { storage.setItem(KEY, JSON.stringify(db)); return true; } catch (e) { return false; }
    }
    const nowOr = t => (typeof t === 'number' ? t : Date.now());
    // أولوية الكلمة في التدريب: الأكتر غلطًا والأحدث أول، والمتقنة آخر حاجة
    function priority(it, now) {
      const days = Math.max(0, (now - (it.last || 0)) / 864e5);
      const recent = Math.max(0, 1 - days / 30) * 2;
      return it.n * 2 + it.h * 1.5 + recent - it.clean * 1.5 + (it.mastered ? -100 : 0);
    }
    function trim() {
      const keys = Object.keys(db.items);
      if (keys.length <= MAX_ITEMS) return;
      const now = Date.now();
      keys.sort((x, y) => priority(db.items[x], now) - priority(db.items[y], now));
      keys.slice(0, keys.length - MAX_ITEMS).forEach(k => delete db.items[k]);
    }

    // data: { t, engine, mode, surahs, words, ok, mistakes:[{s,a,w,raw,kind}], hints:[{s,a,w,raw}], clean:[{s,a,w}], ayahs, badAyahs }
    function record(data) {
      load();
      const t = nowOr(data.t), out = { added: 0, repeated: 0, hinted: 0, mastered: [], reopened: 0, cleaned: 0, ignored: 0 };
      const touched = new Set();
      (data.mistakes || []).forEach(m => {
        const k = key(m.s, m.a, m.w);
        if ((db.ignore[k] || 0) >= IGNORE_AT) { out.ignored++; return; } // اتقال عليها «مش غلطتي» مرتين: التعرف بيغلط فيها مع صوتك
        let it = db.items[k];
        if (!it) { it = db.items[k] = { s: m.s, a: m.a, w: m.w, raw: m.raw, n: 0, h: 0, kinds: {}, clean: 0, first: t, last: t, mastered: false }; out.added++; }
        else out.repeated++;
        if (it.mastered) { it.mastered = false; out.reopened++; }
        it.n++; it.clean = 0; it.last = t; it.raw = m.raw || it.raw;
        const kd = KINDS[m.kind] ? m.kind : 'wrong';
        it.kinds[kd] = (it.kinds[kd] || 0) + 1; it.lastKind = kd;
        touched.add(k);
      });
      (data.hints || []).forEach(m => {
        const k = key(m.s, m.a, m.w);
        let it = db.items[k];
        if (!it) { it = db.items[k] = { s: m.s, a: m.a, w: m.w, raw: m.raw, n: 0, h: 0, kinds: {}, clean: 0, first: t, last: t, mastered: false }; out.added++; }
        if (it.mastered) { it.mastered = false; out.reopened++; }
        it.h++; it.clean = 0; it.last = t; it.raw = m.raw || it.raw;
        it.kinds.hint = (it.kinds.hint || 0) + 1; if (!it.lastKind) it.lastKind = 'hint';
        out.hinted++; touched.add(k);
      });
      (data.clean || []).forEach(m => {
        const k = key(m.s, m.a, m.w), it = db.items[k];
        if (!it || touched.has(k)) return;
        it.clean++; it.lastClean = t; out.cleaned++;
        if (it.clean >= MASTER_AT && !it.mastered) { it.mastered = true; it.masteredAt = t; out.mastered.push(k); }
      });
      // التدريب على آية واحدة مش جلسة تسميع: ما يدخلش في سجل التحسّن
      out.session = !data.drill;
      if (out.session) {
        db.sessions.push({ t, engine: data.engine || '', mode: data.mode || '', surahs: data.surahs || [], words: data.words || 0, ok: data.ok || 0,
          mi: (data.mistakes || []).length, hi: (data.hints || []).length, ayahs: data.ayahs || 0, badAyahs: data.badAyahs || 0 });
        if (db.sessions.length > MAX_SESSIONS) db.sessions.splice(0, db.sessions.length - MAX_SESSIONS);
      }
      trim();
      save();
      return out;
    }
    const has = (s, a, w) => !!load().items[key(s, a, w)];
    function dismiss(k) {
      load();
      if (!db.items[k]) return false;
      delete db.items[k];
      db.ignore[k] = (db.ignore[k] || 0) + 1;
      return save();
    }
    function remove(k) { load(); delete db.items[k]; return save(); }
    function clearAll() { db = fresh(); return save(); }
    // opt: { show: 'open'|'mastered'|'all', kind, now }
    function list(opt) {
      load(); opt = opt || {};
      const now = nowOr(opt.now), show = opt.show || 'open';
      return Object.keys(db.items).map(k => Object.assign({ key: k }, db.items[k]))
        .filter(it => show === 'all' || (show === 'mastered' ? it.mastered : !it.mastered))
        .filter(it => !opt.kind || (it.kinds && it.kinds[opt.kind]))
        .sort((x, y) => priority(y, now) - priority(x, now) || x.s - y.s || x.a - y.a || x.w - y.w);
    }
    function counts(now) {
      load();
      const all = Object.values(db.items), open = all.filter(i => !i.mastered), kinds = {};
      open.forEach(i => Object.keys(i.kinds || {}).forEach(k => { kinds[k] = (kinds[k] || 0) + 1; }));
      const ayahs = new Set(open.map(i => i.s + ':' + i.a));
      return { open: open.length, mastered: all.length - open.length, ayahs: ayahs.size, kinds };
    }
    // طابور التدريب: آيات (مش كلمات) من الأهم للأقل، آية واحدة مرة واحدة
    function queue(opt) {
      opt = opt || {};
      const seen = new Set(), out = [];
      list({ show: 'open', kind: opt.kind, now: opt.now }).forEach(it => {
        const ak = it.s + ':' + it.a;
        if (seen.has(ak)) return;
        seen.add(ak); out.push({ s: it.s, a: it.a });
      });
      if (opt.first) {
        const f = out.findIndex(x => x.s === opt.first.s && x.a === opt.first.a);
        if (f > 0) out.unshift(out.splice(f, 1)[0]);
        else if (f < 0) out.unshift({ s: opt.first.s, a: opt.first.a });
      }
      return out.slice(0, opt.limit || 15);
    }
    const sessions = () => load().sessions.slice();
    return { load, save, record, has, dismiss, remove, clearAll, list, counts, queue, sessions, priority };
  }

  // تقييم الجلسة: غلطات لكل ١٠٠ كلمة (التلميح بنص غلطة) — مش نسبة الكلمات الصح بس، لأنها بتطلع عالية دايمًا في الجلسات الطويلة
  function grade(info) {
    const total = info.ok + info.bad;
    if (!total) return null;
    const rate = (info.mistakes + 0.5 * info.hints) / total * 100;
    const level = rate <= 1 ? 0 : rate <= 2.5 ? 1 : rate <= 5 ? 2 : 3;
    return { rate, level, title: ['ما شاء الله، تسميع ممتاز', 'جيد جدًا، قرّب على الإتقان', 'جيد، راجع الكلمات الحمرا', 'محتاج مراجعة، إنت قدّها'][level],
      perWords: info.mistakes + info.hints ? Math.round(total / (info.mistakes + info.hints)) : 0 };
  }

  // مقارنة آخر جلسة بالجلسة اللي قبلها (جلسات قصيرة أقل من ٦٠ كلمة مش بتتقارن)
  function trend(sessions) {
    const rate = s => (s.mi + 0.5 * s.hi) / s.words * 100;
    const cur = sessions[sessions.length - 1];
    if (!cur || cur.words < 60) return null;
    for (let i = sessions.length - 2; i >= 0; i--) {
      const p = sessions[i];
      if (p.words < 60) continue;
      const a = rate(p), b = rate(cur);
      return { prev: a, cur: b, dir: b < a - 0.3 ? 1 : b > a + 0.3 ? -1 : 0, when: p.t };
    }
    return null;
  }

  const api = { KEY, LEVEL_KEY, KINDS, KIND_HELP, MASTER_AT, createStore, grade, trend, key };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  if (typeof document === 'undefined') { root.QuranWeakCore = api; return; }

  // ---------------- الواجهة ----------------
  const store = createStore(window.localStorage);
  const $ = id => document.getElementById(id);
  const ar = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const mushaf = w => typeof quranNormalizeTanweenForFont === 'function' ? quranNormalizeTanweenForFont(w) : w;
  const surahName = s => String((typeof QURAN_OFFLINE_DATA !== 'undefined' && (QURAN_OFFLINE_DATA[String(s)] || {}).name) || s).replace(/^\s*سُ?ورَ?ةُ?\s+/, '');
  const dateAr = t => {
    if (!t) return '';
    const days = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5);
    if (days <= 0) return 'النهارده';
    if (days === 1) return 'امبارح';
    if (days === 2) return 'من يومين';
    if (days < 8) return 'من ' + ar(days) + ' أيام';
    if (typeof quranFormatDateShortAr === 'function') { try { return quranFormatDateShortAr(t); } catch (e) {} }
    return new Date(t).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' });
  };
  const KIND_ORDER = ['letter', 'vowel', 'extra', 'end', 'skip', 'wrong', 'hint'];
  let filter = 'open';      // open | mastered | kind:<k>
  let drill = null;         // { queue:[{s,a}], i }

  const levelNow = () => { const v = (function () { try { return localStorage.getItem(LEVEL_KEY); } catch (e) { return null; } })(); return v === '0' || v === '1' ? Number(v) : 2; };
  const setLevel = n => { try { localStorage.setItem(LEVEL_KEY, String(n)); } catch (e) {} const t = window.TasmeeUI && window.TasmeeUI.session; if (t && t.S) t.S.tr.strict = n; };

  const CSS = `
  .qwk-sum { display:grid; grid-template-columns:repeat(3,1fr); gap:8px; margin-bottom:12px; }
  .qwk-sum div { background:var(--card-bg); border:1px solid var(--card-border); border-radius:var(--radius-md,14px); padding:10px 4px; text-align:center; border-bottom:3px solid var(--accent); }
  .qwk-sum .bad { border-bottom-color:#d6453c; } .qwk-sum .good { border-bottom-color:#2aa873; }
  .qwk-sum b { display:block; font-size:1.25rem; font-weight:900; color:var(--text-primary); }
  .qwk-sum span { font-size:.68rem; font-weight:800; color:var(--text-secondary); }
  .qwk-go { width:100%; margin-bottom:12px; }
  .qwk-chips { display:flex; gap:6px; overflow-x:auto; padding-bottom:6px; margin-bottom:10px; scrollbar-width:none; }
  .qwk-chips::-webkit-scrollbar { display:none; }
  .qwk-chip { flex:0 0 auto; font-family:inherit; font-size:.72rem; font-weight:800; cursor:pointer; background:var(--input-bg); color:var(--text-secondary); border:1px solid var(--card-border); border-radius:18px; padding:6px 12px; }
  .qwk-chip.on { background:var(--accent); color:var(--btn-text,#fff); border-color:var(--accent); }
  .qwk-item { background:var(--card-bg); border:1px solid var(--card-border); border-radius:var(--radius-md,14px); padding:12px 14px; margin-bottom:10px; }
  .qwk-row { display:flex; align-items:center; gap:12px; cursor:pointer; }
  .qwk-word { font-family:var(--quran-ayah-font-family,'KFGQPC HAFS Uthmanic Script'),'Amiri Quran',serif; font-size:1.35rem; line-height:1.9; color:var(--text-primary); min-width:64px; text-align:center; background:rgba(214,69,60,.1); border:1px solid rgba(214,69,60,.45); border-radius:12px; padding:2px 10px; }
  .qwk-item.done .qwk-word { background:rgba(42,168,115,.12); border-color:rgba(42,168,115,.5); }
  .qwk-info { flex:1; min-width:0; }
  .qwk-ref { font-size:.8rem; font-weight:800; color:var(--text-primary); }
  .qwk-meta { font-size:.68rem; color:var(--text-secondary); margin-top:2px; }
  .qwk-tags { display:flex; flex-wrap:wrap; gap:4px; margin-top:6px; }
  .qwk-tag { font-size:.62rem; font-weight:800; color:var(--text-primary); background:var(--input-bg); border:1px solid var(--card-border); border-radius:10px; padding:1px 8px; }
  .qwk-dots { display:flex; gap:4px; margin-top:6px; align-items:center; }
  .qwk-dots i { width:9px; height:9px; border-radius:50%; background:var(--input-bg); border:1px solid var(--card-border); }
  .qwk-dots i.on { background:#2aa873; border-color:#2aa873; }
  .qwk-dots small { font-size:.62rem; color:var(--text-secondary); font-weight:800; margin-inline-start:4px; }
  .qwk-acts { display:flex; gap:8px; margin-top:10px; }
  .qwk-acts button { flex:1; font-family:inherit; font-size:.72rem; font-weight:800; cursor:pointer; border-radius:12px; padding:7px 6px; border:1px solid var(--card-border); background:var(--input-bg); color:var(--text-primary); }
  .qwk-acts .pri { background:var(--accent); color:var(--btn-text,#fff); border-color:var(--accent); }
  .qwk-set { background:var(--card-bg); border:1px solid var(--card-border); border-radius:var(--radius-md,14px); padding:12px 14px; margin-bottom:12px; }
  .qwk-set h4 { margin:0 0 4px; font-size:.82rem; font-weight:900; color:var(--text-primary); }
  .qwk-set p { margin:0 0 8px; font-size:.68rem; color:var(--text-secondary); line-height:1.7; }
  .qwk-seg { display:flex; gap:4px; background:var(--input-bg); border-radius:16px; padding:3px; }
  .qwk-seg button { flex:1; font-family:inherit; font-size:.72rem; font-weight:900; cursor:pointer; border:0; background:transparent; color:var(--text-secondary); border-radius:13px; padding:7px 4px; }
  .qwk-seg button.on { background:var(--accent); color:var(--btn-text,#fff); }
  .qwk-hc { display:flex; flex-direction:column; gap:3px; margin:6px 0 4px; }
  .qwk-hc span { font-size:.78rem; font-weight:800; color:var(--text-primary); }
  .qwk-hc small { font-size:.68rem; color:var(--text-secondary); }
  `;
  function injectCss() {
    if ($('qwkStyle')) return;
    const s = document.createElement('style'); s.id = 'qwkStyle'; s.textContent = CSS; document.head.appendChild(s);
  }

  function chips(c) {
    const out = [['open', 'الكل (' + ar(c.open) + ')']];
    KIND_ORDER.forEach(k => { if (c.kinds[k]) out.push(['kind:' + k, KINDS[k] + ' (' + ar(c.kinds[k]) + ')']); });
    out.push(['mastered', 'اتقنتها (' + ar(c.mastered) + ')']);
    return out.map(x => '<button class="qwk-chip' + (filter === x[0] ? ' on' : '') + '" data-f="' + x[0] + '">' + x[1] + '</button>').join('');
  }
  function itemHtml(it) {
    const tags = KIND_ORDER.filter(k => it.kinds && it.kinds[k]).map(k => '<span class="qwk-tag" title="' + esc(KIND_HELP[k]) + '">' + KINDS[k] + (it.kinds[k] > 1 ? ' ×' + ar(it.kinds[k]) : '') + '</span>').join('');
    const dots = Array.from({ length: MASTER_AT }, (_, i) => '<i class="' + (i < it.clean ? 'on' : '') + '"></i>').join('');
    const times = it.n + it.h;
    return '<div class="qwk-item' + (it.mastered ? ' done' : '') + '" data-k="' + it.key + '">' +
      '<div class="qwk-row" data-act="open"><div class="qwk-word">' + esc(mushaf(it.raw)) + '</div><div class="qwk-info">' +
      '<div class="qwk-ref">' + esc(surahName(it.s)) + ' · آية ' + ar(it.a) + '</div>' +
      '<div class="qwk-meta">اتغلطت ' + ar(times) + ' ' + (times > 2 ? 'مرات' : times === 2 ? 'مرتين' : 'مرة') + ' · آخر مرة ' + esc(dateAr(it.last)) + '</div>' +
      '<div class="qwk-tags">' + tags + '</div>' +
      '<div class="qwk-dots">' + dots + '<small>' + (it.mastered ? 'اتقنتها ✓' : ar(it.clean) + ' من ' + ar(MASTER_AT) + ' قراءات صح') + '</small></div></div></div>' +
      '<div class="qwk-acts"><button class="pri" data-act="drill">🎙️ تدرّب</button><button data-act="open">افتح الآية</button><button data-act="no" title="التعرف غلط معايا في الكلمة دي">مش غلطتي</button></div></div>';
  }
  function levelHtml() {
    const n = levelNow();
    const h = { 0: 'زي الأول: متسامح مع ضجيج التعرف.', 1: 'حروف (و/ف، س/ص…) وكلمة زيادة وآخر الآية. من غير الحركات.', 2: 'كل حاجة بما فيها الحركات (ذَنوب/ذُنوب). الحركات بتتحسب في الأوفلاين بس.' }[n] + (n ? ' الحكم الدقيق مش بيتسجّل غلطة غير لما السماعة تكون واثقة وتسمعها مرتين.' : '');
    return '<div class="qwk-set"><h4>حساسية التسميع</h4><p>لو لقيت إنذارات كتير غلط، قلّل الحساسية. تنطبق على أي تسميع جديد.</p>' +
      '<div class="qwk-seg">' + [[0, 'عادية'], [1, 'حروف'], [2, 'عالية']].map(x => '<button data-lv="' + x[0] + '" class="' + (n === x[0] ? 'on' : '') + '">' + x[1] + '</button>').join('') + '</div>' +
      '<p style="margin:8px 0 0">' + h + '</p>' +
      '<p style="margin:10px 0 0"><a href="asr/eval/index.html" style="color:var(--accent);font-weight:900;text-decoration:none">🧪 اختبار جودة النموذج على صوتك ←</a></p></div>';
  }
  function render() {
    const body = $('quranWeakBody');
    if (!body) return;
    injectCss();
    const c = store.counts();
    const sess = store.sessions();
    let html = '<div class="qwk-sum"><div class="bad"><b>' + ar(c.open) + '</b><span>كلمة محتاجة تدريب</span></div><div><b>' + ar(c.ayahs) + '</b><span>آية</span></div><div class="good"><b>' + ar(c.mastered) + '</b><span>اتقنتها</span></div></div>';
    const empty = !c.open && !c.mastered;
    if (empty) {
      html += '<div class="quran-empty-state">لسه مفيش غلطات محفوظة 🌿<br>سمّع أي سورة والكلمات اللي بتغلط فيها هتتسجّل هنا لوحدها، وتقدر ترجع تتدرّب عليها.</div>';
    } else {
      if (c.open) html += '<button class="btn qwk-go" data-act="all">🎙️ ابدأ تدريب على غلطاتي (' + ar(Math.min(c.ayahs, 15)) + ' آية)</button>';
      html += '<div class="qwk-chips">' + chips(c) + '</div>';
      const show = filter === 'mastered' ? 'mastered' : 'open', kind = filter.indexOf('kind:') === 0 ? filter.slice(5) : null;
      const items = store.list({ show, kind });
      html += items.length ? items.map(itemHtml).join('') : '<div class="quran-empty-state">' + (filter === 'mastered' ? 'لسه ما اتقنتش كلمات. اقرأ الكلمة صح ' + ar(MASTER_AT) + ' مرات ورا بعض.' : 'مفيش كلمات من النوع ده 👌') + '</div>';
    }
    html += levelHtml();
    if (sess.length) {
      const last = sess[sess.length - 1];
      html += '<div class="qwk-meta" style="text-align:center;margin:6px 0 14px">آخر تسميع: ' + esc(dateAr(last.t)) + ' · ' + ar(last.words) + ' كلمة · ' + ar(last.mi) + ' غلطة</div>';
    }
    body.innerHTML = html;
  }
  function renderHome() {
    const el = $('quranWeakHomeSum');
    if (!el) return;
    const c = store.counts();
    el.textContent = c.open ? ar(c.open) + ' كلمة في ' + ar(c.ayahs) + ' آية محتاجة تدريب' + (c.mastered ? ' · اتقنت ' + ar(c.mastered) : '') : (c.mastered ? 'اتقنت ' + ar(c.mastered) + ' كلمة. ولا غلطة مفتوحة 👌' : 'سمّع وهتتسجّل غلطاتك هنا');
    const b = $('quranWeakHomeGo'); if (b) b.disabled = !c.open;
  }

  function showPage() {
    try { if (typeof quranStopAudio === 'function') quranStopAudio(); } catch (e) {}
    if (typeof quranHideAllTopViews === 'function') quranHideAllTopViews();
    else ['quranHomeView', 'quranListView', 'quranReadingView', 'quranBookmarksPageView'].forEach(id => { const e = $(id); if (e) e.style.display = 'none'; });
    const p = $('quranWeakPageView'); if (p) p.style.display = 'block';
  }
  function openPage() {
    showPage(); render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function closePage() {
    const p = $('quranWeakPageView'); if (p) p.style.display = 'none';
    const h = $('quranHomeView'); if (h) h.style.display = 'block';
    renderHome();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  async function gotoAyah(s, a) {
    const p = $('quranWeakPageView'); if (p) p.style.display = 'none';
    await openSurah(s, a, false);
  }

  // ---------------- التدريب ----------------
  async function runDrill() {
    if (!drill || drill.i >= drill.queue.length) { drill = null; if (typeof showToast === 'function') showToast('خلصت التدريب 🌟'); openPage(); return; }
    const it = drill.queue[drill.i];
    const p = $('quranWeakPageView'); if (p) p.style.display = 'none';
    try { await openSurah(it.s, it.a, false); } catch (e) { console.warn(e); }
    if (!window.TasmeeUI || !window.TasmeeUI.startAt) { if (typeof showToast === 'function') showToast('التسميع مش جاهز ⚠️'); drill = null; return; }
    window.TasmeeUI.startAt(it.a, { drill: { n: drill.i + 1, of: drill.queue.length } });
  }
  function practice(queue) { drill = { queue, i: 0 }; return runDrill(); }
  function practiceAll() { const q = store.queue(); return q.length ? practice(q) : Promise.resolve(); }
  function practiceNext() { if (!drill) return Promise.resolve(); drill.i++; return runDrill(); }
  function practiceAgain() { return runDrill(); }
  function practiceEnd() { drill = null; }

  // ---------------- الأحداث ----------------
  function bind() {
    const body = $('quranWeakBody');
    if (!body || body.dataset.bound) return;
    body.dataset.bound = '1';
    body.addEventListener('click', e => {
      const lv = e.target.closest('[data-lv]');
      if (lv) { setLevel(Number(lv.dataset.lv)); render(); return; }
      const f = e.target.closest('[data-f]');
      if (f) { filter = f.dataset.f; render(); return; }
      if (e.target.closest('[data-act="all"]')) { practiceAll(); return; }
      const act = e.target.closest('[data-act]'), card = e.target.closest('.qwk-item');
      if (!act || !card) return;
      const k = card.dataset.k, it = store.list({ show: 'all' }).find(x => x.key === k);
      if (!it) return;
      if (act.dataset.act === 'open') gotoAyah(it.s, it.a);
      else if (act.dataset.act === 'drill') practice(store.queue({ first: { s: it.s, a: it.a } }));
      else if (act.dataset.act === 'no') {
        store.dismiss(k); render();
        if (typeof showToast === 'function') showToast('تمام، شلتها. لو اتكررت مرتين مش هنسجّلها تاني');
      }
    });
  }
  document.addEventListener('DOMContentLoaded', () => { injectCss(); bind(); renderHome(); });
  if (document.readyState !== 'loading') { injectCss(); bind(); renderHome(); }

  window.QuranWeak = {
    KINDS, grade, level: levelNow, setLevel,
    trend: () => trend(store.sessions()),
    has: (s, a, w) => store.has(s, a, w),
    record: d => { const r = store.record(d); try { renderHome(); } catch (e) {} return r; },
    counts: () => store.counts(),
    queue: o => store.queue(o),
    openPage, closePage, renderHome, render,
    practice, practiceAll, practiceNext, practiceAgain, practiceEnd,
    get drilling() { return !!drill; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
