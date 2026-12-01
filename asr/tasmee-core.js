/* نواة التسميع: محرك تتبّع واحد للمسارين (أونلاين وأوفلاين).
   الفرق بينهم في «الأذن» بس:
   - أوفلاين (ph): النموذج بيطلّع كتابة صوتية، والمرجع من refs_hafs.
   - أونلاين (ar): التعرف السحابي بيطلّع كلمات عربي، والمرجع من نص المصحف في التطبيق.
   الاتنين بيتحوّلوا لـ«هيكل حروف» وبيتطابقوا بنفس القواعد. الملف ده ملوش علاقة بالواجهة (بيتختبر في node). */
(function (root) {
  'use strict';

  // ---------------- التطبيع ----------------
  // هيكل الكتابة الصوتية: من غير حركات ولا همزة، المدود = ألف، والحرف المكرر مرة واحدة
  function phMap(c) {
    const k = c.charCodeAt(0);
    if (k === 0x6E5 || k === 0x6E6 || k === 0x627 || k === 0x649) return 'ا';
    if (k === 0x6BA) return 'ن';
    if (k === 0x6FE) return 'م';
    if ((k >= 0x64B && k <= 0x65F) || k === 0x670 || k === 0x640 || (k >= 0x6D6 && k <= 0x6ED) || k === 0x619 || k === 0x672 || k === 0x687) return '';
    if (k === 0x621 || k === 0x623 || k === 0x625 || k === 0x20) return '';
    return c;
  }
  // الشكل الكامل للكلمة (بالحركات) للحكم الدقيق: «ونعيم» و«وعيون» هيكلهم قريب، لكن نطقهم الكامل مختلف
  function phFull(s) {
    let out = '', last = '';
    for (const c of s) {
      let m = c; const k = c.charCodeAt(0);
      if (k === 0x687 || k === 0x6DC || k === 0x619 || k === 0x640 || k === 0x672 || k === 0x6EA || k === 0x20) m = '';
      else if (k === 0x6BA) m = 'ن'; else if (k === 0x6FE) m = 'م';
      if (!m || m === last) continue;
      out += m; last = m;
    }
    return out;
  }
  // هيكل الكلمة العربي العادي (أونلاين): من غير تشكيل ولا ألف ولا همزة، عشان رسم المصحف يطابق كتابة المتعرّف
  function arSkel(word) {
    return String(word || '')
      .replace(/ـ[ً-ْ]*ٔ[ً-ْ]*/g, '')
      .replace(/[وىي](?=ٰ)/g, '')
      .replace(/[\u0648\u0649\u064A\u06CC][\u064B-\u0652]*[\u0654\u0655]/g, '') // كرسي الهمزة (ئ/ؤ) زي ما المتعرّف بيكتبها
      .replace(/[ؐ-ًؚ-ٰٟۖ-ۭ࣐-ࣿـ]/g, '')
      .replace(/[ء-اٱ]/g, '')
      .replace(/ک/g, 'ك').replace(/ی/g, 'ي').replace(/[ھہ]/g, 'ه')
      .replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/[^ب-ي]/g, '')
      .replace(/(.)\1+/g, '$1');
  }
  // فواتح السور: المتعرّف ساعات بيكتبها «الم» وساعات «ألف لام ميم» — بنوحّدهم على أسامي الحروف
  const LETTER = { 'ا': 'الف', 'ل': 'لام', 'م': 'ميم', 'ر': 'را', 'ك': 'كاف', 'ه': 'ها', 'ي': 'يا', 'ع': 'عين', 'ص': 'صاد', 'ط': 'طا', 'س': 'سين', 'ح': 'حا', 'ق': 'قاف', 'ن': 'نون' };
  const OPENERS = ['الم', 'المص', 'الر', 'المر', 'كهيعص', 'طه', 'طسم', 'طس', 'يس', 'ص', 'حم', 'عسق', 'ق', 'ن'];
  const spell = bare => Array.from(bare).map(c => LETTER[c] || c).join(' ').split(' ').map(arSkel).join('');
  const bareOf = w => String(w || '').replace(/[^ء-ي]/g, '');
  function arToken(tok) {
    const raw = String(tok || '').replace(/[ً-ٰٟ]/g, '');
    if (OPENERS.indexOf(raw) >= 0) return spell(raw);
    return arSkel(raw);
  }

  // ---------------- بناء المرجع ----------------
  // words: كلمات التطبيق [{ayah, wi, raw}] لسورة واحدة
  function finishRef(kind, pieces, words) {
    let sk = '', last = ''; const skw = [];
    const W = words.map(w => ({ ay: w.ayah, wi: w.wi, raw: w.raw, sa: 0, sb: 0, full: '' }));
    for (const p of pieces) {
      for (const c of p.sk) { if (c === last) continue; sk += c; skw.push(p.i); last = c; }
      if (p.full) W[p.i].full += p.full;
    }
    let k = 0;
    for (let i = 0; i < W.length; i++) { while (k < skw.length && skw[k] < i) k++; W[i].sa = k; while (k < skw.length && skw[k] === i) k++; W[i].sb = k; }
    W.forEach(w => { w.full = phFull(w.full); });
    return { kind, sk, skw: Int32Array.from(skw), words: W };
  }
  function buildArabic(surah, words) {
    const pieces = words.map((w, i) => {
      const bare = bareOf(w.raw);
      const opener = w.wi === 0 && OPENERS.indexOf(bare) >= 0 && (w.ayah === 1 || (surah === 42 && w.ayah === 2));
      return { i, sk: opener ? spell(bare) : arSkel(w.raw) };
    });
    return finishRef('ar', pieces, words);
  }
  function buildPhonetic(surah, words, REFS) {
    const byAy = new Map();
    words.forEach((w, i) => { let l = byAy.get(w.ayah); if (!l) byAy.set(w.ayah, l = []); l.push(i); });
    const pieces = [];
    for (const [ay, list] of byAy) {
      const v = REFS.ayat[surah + ':' + ay]; if (!v) continue;
      const spans = v.s;
      if (spans.length === list.length) {
        spans.forEach(([a, b], k) => { const t = v.p.slice(a, b); pieces.push({ i: list[k], sk: Array.from(t, phMap).join(''), full: t }); });
        continue;
      }
      // آيات قليلة تقسيم كلماتها مختلف بين الرسمين: بنوزّع بالنسبة على طول الحروف
      const lenOf = s => Math.max(1, arSkel(s).length);
      const rl = v.w.map(lenOf), al = list.map(i => lenOf(words[i].raw));
      const rt = rl.reduce((x, y) => x + y, 0), at = al.reduce((x, y) => x + y, 0);
      const bounds = []; let acc = 0; al.forEach(n => { acc += n; bounds.push(acc / at); });
      let r = 0;
      spans.forEach(([a, b], k) => {
        const from = r / rt, to = (r + rl[k]) / rt; r += rl[k];
        const t = v.p.slice(a, b);
        let cut = 0;
        for (let j = 0; j < list.length; j++) {
          const lo = j ? bounds[j - 1] : 0, hi = bounds[j];
          const o = Math.min(to, hi) - Math.max(from, lo);
          if (o <= 0.15 * (to - from) && !(from >= lo && to <= hi)) continue;
          const endFrac = Math.min(1, (hi - from) / (to - from)), end = j === list.length - 1 ? t.length : Math.round(t.length * endFrac);
          if (end <= cut) continue;
          const part = t.slice(cut, end); cut = end;
          pieces.push({ i: list[j], sk: Array.from(part, phMap).join(''), full: part });
        }
        if (cut < t.length && pieces.length) { const part = t.slice(cut), p = pieces[pieces.length - 1]; p.sk += Array.from(part, phMap).join(''); p.full += part; }
      });
    }
    pieces.sort((x, y) => x.i - y.i);
    return finishRef('ph', pieces, words);
  }

  // ---------------- اللي اتسمع ----------------
  // أوفلاين: كل تحليل بيستبدل الجزء الأحدث من الكلام (النوافذ متداخلة فمفيش تكرار)
  class PhStream {
    constructor() { this.ch = []; this.cut = -1; this.rev = 0; }
    // probs: احتمال النموذج لكل رمز (0..1). rev بيزيد مع كل تحليل جديد، عشان المراجعة تعرف إن النظرة التانية على تحليل تاني فعلًا
    feed(script, times, winStart, first, probs) {
      this.rev++;
      const from = first ? -1 : winStart + 0.45;
      while (this.ch.length && this.ch[this.ch.length - 1].t >= from) this.ch.pop();
      for (let i = 0; i < script.length; i++) { const t = winStart + times[i]; if (t >= from) this.ch.push({ c: script[i], t, p: probs && typeof probs[i] === 'number' ? probs[i] : NaN }); }
      const old = winStart - 30; let k = 0; while (k < this.ch.length && this.ch[k].t < old) k++; if (k) this.ch.splice(0, k);
    }
    // all=true: آخر كلام كله (للبحث)، وإلا اللي لسه ما اتحسبش بس
    heard(now, all, sec) {
      let sk = '', raw = '', last = ''; const key = [], ri = [], pk = [], rp = [];
      const from = Math.max(now - (sec || 9), 0);
      for (const x of this.ch) {
        if (x.t < from || (!all && x.t <= this.cut)) continue;
        raw += x.c; rp.push(x.p);
        const m = phMap(x.c);
        if (!m) continue;
        if (m === last) { key[key.length - 1] = x.t; pk[pk.length - 1] = Math.min(pk[pk.length - 1], x.p); continue; }
        sk += m; key.push(x.t); ri.push(raw.length - 1); pk.push(x.p); last = m;
      }
      // pk: ثقة كل حرف في sk (الأقل لو اتكرر). rp: ثقة كل رمز في raw (بالحركات). null لو النموذج ما بعتش احتمالات
      const known = rp.every(p => p === p);
      return { sk, raw, key, ri, pk: known ? pk : null, rp: known ? rp : null, rev: this.rev };
    }
    consume(k) { this.cut = Math.max(this.cut, k + 0.04); }
    between(a, b) { let s = ''; for (const x of this.ch) if (x.t >= a && x.t <= b) s += x.c; return s; }
    slack() { return 1.6; }
    lastT() { return this.ch.length ? this.ch[this.ch.length - 1].t : -1; }
  }
  // أونلاين: قايمة كلمات (النهائية ثابتة، والمؤقتة بتتغير)
  class ArStream {
    constructor() { this.done = []; this.dconf = []; this.live = []; this.cut = -1; this.rev = 0; }
    // confs: ثقة المتعرّف على الكلام في كل كلمة نهائية (لو بيقولها). من غيرها مفيش حكم دقيق
    set(finals, interim, confs) {
      this.rev++;
      if (finals && finals.length) finals.forEach((t, k) => { this.done.push(t); const c = confs && confs[k]; this.dconf.push(typeof c === 'number' && c > 0 ? c : NaN); });
      this.live = interim || [];
    }
    // finalOnly: الكلمات النهائية بس (المؤقتة بتتغير فمينفعش نحكم عليها حكم دقيق)
    heard(_now, all, _sec, finalOnly) {
      const toks = finalOnly ? this.done : this.done.concat(this.live);
      let sk = '', last = ''; const key = [], ri = [], pk = [];
      for (let i = Math.max(0, toks.length - 24); i < toks.length; i++) {
        if (!all && i <= this.cut) continue;
        const cf = i < this.done.length ? this.dconf[i] : NaN;
        for (const c of arToken(toks[i])) { if (c === last) { key[key.length - 1] = i; pk[pk.length - 1] = Math.min(pk[pk.length - 1], cf); continue; } sk += c; key.push(i); ri.push(sk.length - 1); pk.push(cf); last = c; }
      }
      return { sk, raw: sk, key, ri, pk: pk.every(p => p === p) ? pk : null, rp: null, rev: this.rev };
    }
    consume(k) { this.cut = Math.max(this.cut, k); }
    between(a, b) { const t = this.done.concat(this.live); let s = ''; for (let i = Math.max(0, Math.ceil(a)); i <= Math.min(t.length - 1, Math.floor(b)); i++) s += arToken(t[i]); return s; }
    slack() { return 2; }
    words(n) { return this.done.concat(this.live).slice(-n); }
  }
  function cap(h, n) {
    if (h.sk.length <= n) return h;
    const d = h.sk.length - n;
    return Object.assign({}, h, { sk: h.sk.slice(d), key: h.key.slice(d), ri: h.ri.slice(d), pk: h.pk && h.pk.slice(d) });
  }

  // ---------------- المحاذاة ----------------
  // محاذاة محلية (Smith-Waterman): أحسن جزء متطابق من الكلام مع جزء من المرجع، والزيادة في الأول والآخر متتحسبش
  function local(h, ref, a, b, pref) {
    const H = h.length, R = b - a, W = R + 1;
    if (!H || R <= 0) return null;
    const sc = new Int16Array((H + 1) * W), dir = new Uint8Array((H + 1) * W), st = new Int32Array((H + 1) * W);
    let best = 0, adj = -1e9, bi = 0, bj = 0;
    for (let i = 1; i <= H; i++) {
      const hc = h.charCodeAt(i - 1);
      for (let j = 1; j <= R; j++) {
        const at = i * W + j, dg = at - W - 1, up = at - W, lf = at - 1;
        let v = sc[dg] + (hc === ref.charCodeAt(a + j - 1) ? 2 : -1), d = 1, s = sc[dg] > 0 ? st[dg] : j - 1;
        if (sc[up] - 1 > v) { v = sc[up] - 1; d = 2; s = st[up]; }
        if (sc[lf] - 1 > v) { v = sc[lf] - 1; d = 3; s = st[lf]; }
        if (v <= 0) { v = 0; d = 0; s = j; }
        sc[at] = v; dir[at] = d; st[at] = s;
        if (v >= 4) {
          // نفضّل المكان القريب من المتوقع: كل ما نبعد بنحتاج دليل أقوى
          const dist = a + s - pref, pen = dist >= 0 ? Math.min(7, dist / 14) : Math.min(5, -dist / 40);
          const w = v - pen;
          if (w > adj) { adj = w; best = v; bi = i; bj = j; }
        }
      }
    }
    if (!best) return null;
    // sub: الحرف المسموع مكان حرف المرجع لما يختلفوا (للحكم الدقيق). insLo/insHi: مدى الحروف الزيادة قبل كل موضع
    const mark = new Uint8Array(R), hat = new Int32Array(R).fill(-1), ins = new Uint8Array(R + 1);
    const sub = new Int32Array(R).fill(-1), insLo = new Int32Array(R + 1).fill(-1), insHi = new Int32Array(R + 1).fill(-1);
    let i = bi, j = bj, match = 0, cols = 0;
    while (i > 0 && j > 0 && dir[i * W + j]) {
      const d = dir[i * W + j]; cols++;
      if (d === 1) { if (h.charCodeAt(i - 1) === ref.charCodeAt(a + j - 1)) { mark[j - 1] = 1; hat[j - 1] = i - 1; match++; } else { mark[j - 1] = 2; sub[j - 1] = i - 1; } i--; j--; }
      else if (d === 2) { if (ins[j] < 200) ins[j]++; if (insHi[j] < 0) insHi[j] = i - 1; insLo[j] = i - 1; i--; }
      else { j--; }
    }
    // lh/lp: الحرف المسموع والمرجعي اللي قبل بداية المحاذاة مباشرة (المحاذاة المحلية بتقصّ أي حرف أول مختلف)
    return { score: best, start: a + j, end: a + bj, hStart: i, hEnd: bi, match, q: match / Math.max(1, cols), mark, hat, ins, sub, insLo, insHi, lh: i > 0 ? i - 1 : -1, lp: j > 0 ? a + j - 1 : -1, base: a };
  }
  // محاذاة «كل الكلام» على أي جزء من المرجع (للبحث وللمقارنة)
  function fit(h, ref, a, b) {
    const H = h.length, R = b - a;
    let pc = new Int32Array(R + 1), ps = new Int32Array(R + 1), cc = new Int32Array(R + 1), cs = new Int32Array(R + 1);
    for (let j = 0; j <= R; j++) ps[j] = j;
    for (let i = 1; i <= H; i++) {
      cc[0] = i; cs[0] = 0; const hc = h.charCodeAt(i - 1);
      for (let j = 1; j <= R; j++) {
        let best = pc[j - 1] + (hc === ref.charCodeAt(a + j - 1) ? 0 : 1), s = ps[j - 1];
        const d = pc[j] + 1; if (d < best) { best = d; s = ps[j]; }
        const n = cc[j - 1] + 1; if (n < best) { best = n; s = cs[j - 1]; }
        cc[j] = best; cs[j] = s;
      }
      let t = pc; pc = cc; cc = t; t = ps; ps = cs; cs = t;
    }
    let bj = 1, bc = 1e9;
    for (let j = 1; j <= R; j++) if (pc[j] < bc) { bc = pc[j]; bj = j; }
    return { q: 1 - bc / Math.max(1, H), start: a + ps[bj], end: a + bj };
  }
  // أقل مسافة لكلمة جوه مقطع (أطراف المقطع حرة)
  function within(word, seg) { if (!word.length) return 0; if (!seg.length) return word.length; return Math.round((1 - fit(word, seg, 0, seg.length).q) * word.length); }
  // مسافة تحرير عادية بين نصين قصيرين
  function editDist(a, b) {
    const n = a.length, m = b.length;
    if (!n || !m) return Math.max(n, m);
    let prev = new Int32Array(m + 1), cur = new Int32Array(m + 1);
    for (let j = 0; j <= m; j++) prev[j] = j;
    for (let i = 1; i <= n; i++) {
      cur[0] = i;
      for (let j = 1; j <= m; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1));
      const t = prev; prev = cur; cur = t;
    }
    return prev[m];
  }

  // ---------------- الحكم الدقيق على الكلمة ----------------
  // المتابعة (مكانك فين) بتتسامح مع حرف غلط عشان ضجيج التعرف ما يوقفش القراءة. لكن «الكلمة اتقرت صح ولا لأ» سؤال تاني،
  // وبيتحكم فيه هنا: لو الكلمة اتحسبت صح في المتابعة، بنفحصها بقواعد أشد قبل ما نكتبها صح.
  const PFX = 'وفبلكتينس'; // حروف بتتلزق في أول الكلمة: فاصبر/واصبر، يستعجلون/تستعجلون
  const PAIRS = new Set(['سص', 'صس', 'تط', 'طت', 'دض', 'ضد', 'ذظ', 'ظذ', 'ضظ', 'ظض', 'زذ', 'ذز', 'ثس', 'سث', 'حه', 'هح', 'قك', 'كق', 'غخ', 'خغ']);
  const SHORT_V = { 0x64E: 1, 0x64F: 1, 0x650: 1 }; // فتحة، ضمة، كسرة
  // الكلمة كـ[حرف، حركة]: بنقارن الحركات حرف بحرف لما الحروف نفسها تتطابق (همزة أُ/إ/أَ بتتحسب حرف هنا)
  function consVowels(s) {
    const out = [];
    for (const ch of s) {
      const k = ch.charCodeAt(0);
      if (SHORT_V[k]) { if (out.length) out[out.length - 1].v = ch; continue; }
      if (k >= 0x64B && k <= 0x65F) continue; // تنوين وشدة وسكون
      if (k === 0x621 || k === 0x623 || k === 0x625) { out.push({ c: 'ء', v: '' }); continue; }
      const m = phMap(ch);
      if (!m || m === 'ا') continue; // مدود
      out.push({ c: m, v: '' });
    }
    return out;
  }
  const noAlef = s => s.replace(/ا/g, '');
  // أحداث «زيادة»: أقل عدد حروف نعتبره كلمة زيادة بين كلمتين صح (التعرف الأونلاين بيرجّع كلمات كاملة فمعيارها أقل)
  const EXTRA_MIN = { ph: 4, ar: 3 };

  // ---------------- عبارات بتتقال قبل القراءة ----------------
  const PRE = {
    ph: { basmala: 'بسملاهرحمانرحام', istiaza: 'عوذبلاهمنشيطانرجام' },
    ar: { basmala: 'بسملهرحمنرحيم', istiaza: ['عوذ', 'بله', 'من', 'لشيطن', 'لرجيم'].join('') }
  };
  function squash(s) { return s.replace(/(.)\1+/g, '$1'); }
  // بترجّع عدد الحروف اللي تتشال من الأول (استعاذة/بسملة). -1 = لسه بتتقال، استنى
  function preamble(sk, kind, surah) {
    let cut = 0;
    const list = [PRE[kind].istiaza, PRE[kind].basmala];
    for (let n = 0; n < list.length; n++) {
      if (n === 1 && (surah === 1 || surah === 27)) continue;
      const p = squash(list[n]), rest = sk.slice(cut);
      if (rest.length < 4) continue;
      // العبارة كاملة موجودة في أول الكلام
      const head = rest.slice(0, p.length + 4), r = fit(p, head, 0, head.length);
      if (r.q >= 0.75 && r.start <= 4) { cut += r.end; continue; }
      // لسه بتتقال
      if (rest.length < p.length - 2) { const q = fit(rest, p, 0, p.length); if (q.q >= 0.82 && q.start <= 1) return -1; }
    }
    return cut;
  }
  function dropHead(h, n) { return n <= 0 ? h : Object.assign({}, h, { sk: h.sk.slice(n), key: h.key.slice(n), ri: h.ri.slice(n), pk: h.pk && h.pk.slice(n) }); }

  // ---------------- المتتبّع ----------------
  // حالة الكلمة
  const NONE = 0, OK = 1, RED = 2, FIXED = 3, HINT = 4;
  const TH = { ph: { ok: 0.62, red: 0.5 }, ar: { ok: 0.72, red: 0.66 } };
  // الحكم الدقيق (المراجعة) ما بيحكمش بغلط غير لما السمع واثق من اللي سمعه.
  // أوفلاين = احتمالات النموذج لكل رمز. أونلاين = ثقة المتعرّف على الكلام (ساعات مش بيقولها، وساعتها مفيش حكم دقيق).
  // dev: الحرف/الحركة المختلفة نفسها (دليل الغلطة)، word: متوسط الكلمة وأقل رمز فيها
  const CONF = { ph: { dev: 0.85, word: 0.85, min: 0.55 }, ar: { dev: 0.85, word: 0.85, min: 0.85 } };
  function confOf(arr, lo, hi) {
    let s = 0, m = 1, n = 0;
    for (let k = Math.max(0, lo); k <= hi && k < arr.length; k++) { s += arr[k]; n++; if (arr[k] < m) m = arr[k]; }
    return { mean: n ? s / n : 0, min: n ? m : 0, n };
  }
  class Tracker {
    constructor(ref, opt) {
      this.ref = ref; this.mode = (opt && opt.mode) || 'train';
      // مستوى الحكم الدقيق: 0 = زي زمان (متسامح)، 1 = حروف + كلمة زيادة + آخر الآية، 2 = كمان الحركات (الافتراضي). الحركات أكتر حاجة بتتأثر بخطأ التعرف
      const sv = opt && opt.strict; this.strict = sv === false || sv === 0 ? 0 : sv === 1 ? 1 : 2;
      this.why = new Map(); // كلمة ← نوع الغلطة: letter / vowel / extra / end / skip / wrong
      this.fin = new Set(); // كلمات اتفحصت بالحكم الدقيق خلاص (مرة واحدة لكل كلمة)
      this.susp = new Map(); // كلمة ← { kind, rev }: اتشكّ فيها مرة، لسه مستنية نظرة تانية على تحليل تاني تأكّد
      this.anch = new Map(); // كلمة ← وقت/رقم آخر حرف مسموع اتحسبت عليه (علشان المراجعة تفحص نفس الصوت مش آية شبيهة)
      this.st = new Uint8Array(ref.words.length); this.ever = new Set(); this.hinted = new Set();
      this.ayS = new Map(); this.ayE = new Map();
      ref.words.forEach((w, i) => { if (!this.ayS.has(w.ay)) this.ayS.set(w.ay, i); this.ayE.set(w.ay, i); });
      this.jump((opt && opt.start) || 0, false);
    }
    get n() { return this.ref.words.length; }
    jump(i, locked) {
      this.p = Math.max(0, Math.min(this.n, i)); this.cursor = this.p - 1; this.locked = !!locked;
      this.pend = null; this.ign = 0; this.progress = -99; this.tick = this.tick || 0;
    }
    // إعادة من آية: اللي بعدها يتنسي
    restart(i) { for (let k = i; k < this.n; k++) { this.st[k] = NONE; this.ever.delete(k); this.hinted.delete(k); this.why.delete(k); this.fin.delete(k); this.susp.delete(k); this.anch.delete(k); } this.jump(i, true); }
    len(i) { const w = this.ref.words[i]; return w.sb - w.sa; }
    set(i, v, changed, kind) {
      const o = this.st[i];
      if (v === OK) { if (o === RED) v = FIXED; else if (o === HINT || o === FIXED) return; }
      if (v === RED) { if (o !== NONE) return; this.ever.add(i); this.why.set(i, kind || 'wrong'); }
      if (o === v) return;
      this.st[i] = v; changed.push(i);
    }
    // ---- الحكم الدقيق: بيرجّع null لو الكلمة سليمة، أو { kind } لو فيها غلطة نطق المتابعة بتتسامح معاها ----
    // الكلمة جوه محاذاة: كام حرف اتطابق، إيه الحروف المبدّلة، ومدى الحروف المسموعة بتاعتها
    span(i, r, h) {
      const ref = this.ref, w = ref.words[i];
      let matched = 0, lo = 1e9, hi = -1; const subs = [];
      for (let p = w.sa; p < w.sb; p++) {
        let hc = -1;
        if (p >= r.start && p < r.end) {
          const k = p - r.base;
          if (r.mark[k] === 1) { matched++; hc = r.hat[k]; }
          else if (r.mark[k] === 2 && r.sub[k] >= 0) { subs.push({ p, hc: r.sub[k] }); hc = r.sub[k]; }
        } else if (p === w.sa && p === r.start - 1 && r.lh >= 0) {
          // أول حرف في الكلمة: المحاذاة المحلية بتقصّه لو مختلف، فبنبص عليه بنفسنا
          hc = r.lh;
          if (h.sk.charCodeAt(hc) === ref.sk.charCodeAt(p)) matched++; else subs.push({ p, hc });
        }
        if (hc >= 0) { if (hc < lo) lo = hc; if (hc > hi) hi = hc; }
      }
      return hi < 0 ? null : { matched, lo, hi, subs };
    }
    verdict(i, r, h) {
      if (!this.strict) return null;
      const ref = this.ref, w = ref.words[i], len = w.sb - w.sa, ph = ref.kind === 'ph';
      if (len < 2) return null;
      const sp = this.span(i, r, h);
      if (!sp) return null;
      const { matched, lo, hi, subs } = sp;
      const T = CONF[ref.kind], dev = s => !!h.pk && h.pk[s.hc] >= T.dev; // النموذج واثق إنه سمع الحرف المختلف ده
      const one = subs.length === 1 ? subs[0] : null;
      // 1) أول حرف مبدّل بحرف تاني من حروف الالتصاق (فاصبر/واصبر، تستعجلون/يستعجلون)
      if (one && one.p === w.sa && matched >= len - 1 && (len >= 3 || ph) && PFX.indexOf(ref.sk[one.p]) >= 0 && PFX.indexOf(h.sk[one.hc]) >= 0 && dev(one)) return { kind: 'letter' };
      // 2) حرفين متقاربين في المخرج (س/ص، ت/ط...). الأوفلاين بس: التعرف الأونلاين بيكتب بالإملاء المعتاد مش بالنطق
      if (ph && one && len >= 3 && matched >= len - 1 && PAIRS.has(ref.sk[one.p] + h.sk[one.hc]) && dev(one)) return { kind: 'letter' };
      // 3) حركة غير الحركة (ذَنوب/ذُنوب، إدبار/أدبار): الأوفلاين بس لأن النموذج بيسمع الحركات
      if (ph && this.strict >= 2 && !subs.length && w.full && this.vowelDiff(w, h, lo, hi, T)) return { kind: 'vowel' };
      // 4) آخر كلمة في الآية: أي حرف مبدّل فيها يتحسب (حكيم/حليم، عليم/عظيم)
      // (الأونلاين: س/ص وأمثالها مبتتحسبش لأن التعرف بيكتب الكلمة بإملائها المعتاد مش بنطقها)
      const hard = ph ? subs : subs.filter(s => !PAIRS.has(ref.sk[s.p] + h.sk[s.hc]));
      if (this.ayE.get(w.ay) === i && len >= 4 && hard.some(dev) && matched >= len - 2) return { kind: 'end' };
      // 5) أوفلاين: حروف المد بتقوّي التطابق فنفحص الحروف من غيرها (للموقنين/للسائلين)
      if (ph && len >= 4) {
        const rc = noAlef(ref.sk.slice(w.sa, w.sb)), hc = noAlef(h.sk.slice(lo, hi + 1));
        if (rc.length >= 3 && 1 - editDist(rc, hc) / Math.max(rc.length, hc.length) < 0.67 && this.sure(h, lo, hi)) return { kind: 'wrong' };
      }
      return null;
    }
    // هل السمع واثق من حروف h.sk من lo لـhi؟ (ثقة مش معروفة = لأ)
    sure(h, lo, hi) {
      if (!h.pk) return false;
      const c = confOf(h.pk, lo, hi), T = CONF[this.ref.kind];
      return c.n > 0 && c.mean >= T.word && c.min >= T.min;
    }
    vowelDiff(w, h, lo, hi, T) {
      const a = h.ri[lo], b = hi + 1 < h.ri.length ? h.ri[hi + 1] : h.raw.length;
      if (a === undefined || !h.rp) return false;
      // كل الحركات المسموعة في الكلمة لازم النموذج يكون واثق منها (هو أكتر حاجة بتتلخبط)
      let nv = 0;
      for (let k = a; k < b; k++) if (SHORT_V[h.raw.charCodeAt(k)]) { nv++; if (h.rp[k] < T.dev) return false; }
      if (!nv) return false;
      const A = consVowels(w.full), B = consVowels(phFull(h.raw.slice(a, b)));
      if (A.length !== B.length || A.length < 2) return false;
      for (let k = 0; k < A.length; k++) if (A[k].c !== B[k].c) return false;
      for (let k = 0; k < A.length - 1; k++) if (A[k].v && B[k].v && A[k].v !== B[k].v) return true; // آخر حركة بتتسقط في الوقف
      return false;
    }
    // كلمة زيادة بين كلمتين اتقرّوا صح. التكرار (إعادة كلمة أو جزء منها) مش زيادة
    extraBefore(i, r, h, byI) {
      if (!this.strict) return false;
      const a = byI.get(i - 1), b = byI.get(i);
      if (!a || !b || !this.good(a) || !this.good(b)) return false;
      const ref = this.ref, k = ref.words[i].sa - r.base;
      if (k <= r.start - r.base || k >= r.end - r.base || r.ins[k] < EXTRA_MIN[ref.kind]) return false;
      if (!this.sure(h, r.insLo[k], r.insHi[k])) return false;
      const x = h.sk.slice(r.insLo[k], r.insHi[k] + 1);
      const f = fit(x, ref.sk, ref.words[Math.max(0, i - 2)].sa, ref.words[Math.min(this.n - 1, i + 1)].sb);
      return f.q < 0.8;
    }
    // ---- مراجعة الحكم الدقيق ----
    // بتشتغل بعد خطوة المتابعة على آخر كلام اتسمع (حتى اللي اتحسب). الكلمة اللي المتابعة عدّتها صح بتتفحص مرة واحدة،
    // وبس لما دليلها يكتمل (اتسمع كلام بعدها بشوية أو القارئ سكت) — عشان كلمة لسه بتتقال متتحسبش غلط.
    // h: كل اللي اتسمع مؤخرًا. lastT: وقت آخر حرف مسموع (أوفلاين) عشان نستنى الحروف الأخيرة تثبت
    review(h, settled, lastT) {
      const out = { changed: [] };
      if (!this.strict || this.p < 1 || h.sk.length < 3) return out;
      const ref = this.ref, ph = ref.kind === 'ph', cand = [];
      for (let i = Math.max(0, this.p - 14); i < Math.min(this.p, this.n); i++) if (this.st[i] === OK && !this.fin.has(i) && ref.words[i].sb > ref.words[i].sa) cand.push(i);
      if (!cand.length) return out;
      h = cap(h, 120);
      const lo = Math.max(0, cand[0] - 6), hi = Math.min(this.n - 1, this.p);
      const a = ref.words[lo].sa, b = ref.words[hi].sb;
      const r = local(h.sk, ref.sk, a, b, ref.words[Math.min(this.p, this.n) - 1].sb);
      if (!r || r.q < 0.55) return out;
      const J = this.judge(r, h), byI = new Map(J.map(j => [j.i, j]));
      for (const i of cand) {
        const w = ref.words[i];
        if (w.sb > r.end || w.sa < r.start - 1) continue; // الكلمة مش كلها جوه المحاذاة
        const sp = this.span(i, r, h);
        if (!sp) continue;
        // لازم تكون نفس الحروف اللي المتابعة حسبت عليها الكلمة، مش آية شبيهة (الرحمن مثلًا فيها تكرار كتير)
        const an = this.anch.get(i);
        if (an === undefined || Math.abs(h.key[sp.hi] - an) > (ph ? 1.2 : 2)) continue;
        // الدليل مكتمل؟ فيه كلام اتسمع بعد الكلمة (وثبت)، أو القارئ سكت
        const after = sp.hi < h.sk.length - 1 && (!ph || lastT === undefined || h.key[sp.hi] <= lastT - 0.45);
        if (!after && !settled) continue;
        let kind = null;
        if (this.extraBefore(i, r, h, byI)) kind = 'extra';
        else { const vd = this.verdict(i, r, h); if (vd) kind = vd.kind; }
        if (!kind) { this.fin.add(i); this.susp.delete(i); continue; }
        // غلطة محتملة: ما نعلّمهاش من أول نظرة. لازم تتكرر على تحليل تاني للصوت (غير لو القارئ سكت، فمفيش تحليل تاني جاي)
        const sus = this.susp.get(i);
        if (!settled && !(sus && sus.kind === kind && sus.rev < h.rev)) { if (!sus || sus.kind !== kind) this.susp.set(i, { kind, rev: h.rev }); continue; }
        this.fin.add(i); this.susp.delete(i);
        this.st[i] = RED; this.ever.add(i); this.why.set(i, kind); out.changed.push(i);
      }
      return out;
    }
    judge(r, h) {
      const ref = this.ref, out = [];
      const F = ref.skw[r.start], L = ref.skw[r.end - 1];
      for (let i = F; i <= L; i++) {
        const w = ref.words[i], len = w.sb - w.sa;
        if (!len) { out.push({ i, len, sc: 1, m: 0, he: -1, empty: true }); continue; }
        let m = 0, extra = 0, first = -1, last = -1;
        for (let p = w.sa; p < w.sb; p++) {
          if (p < r.start || p >= r.end) continue;
          const k = p - r.base;
          if (r.mark[k] === 1) { m++; if (first < 0) first = r.hat[k]; last = r.hat[k]; }
          if (p > w.sa) extra += r.ins[k];
        }
        let sc = Math.max(0, (m - 0.5 * extra) / len);
        if (ref.kind === 'ph' && m && w.full) {
          // حكم على النطق الكامل بالحركات
          const a = Math.max(0, h.ri[first] - (r.hat[w.sa - r.base] === first ? 1 : 3));
          const b = (h.ri[last] === undefined ? h.raw.length : h.ri[last]) + 4;
          const seg = phFull(h.raw.slice(a, b));
          const word = w.full.replace(/[ً-ِۥۦ]+$/, '') || w.full; // آخر حركة بتتسقط في الوقف
          const sf = Math.max(0, 1 - within(word, seg) / word.length);
          sc = 0.4 * sc + 0.6 * sf;
        }
        out.push({ i, len, sc, m, he: last });
      }
      return out;
    }
    good(j) { const T = TH[this.ref.kind]; return !j.empty && j.m > 0 && (j.len <= 2 ? j.m >= j.len || j.sc >= 0.75 : j.sc >= T.ok); }

    // فرصة تانية قبل ما نعلّم كلمة حمرا: يمكن اتقصّت بين نافذتين. ندوّر عليها في الصوت المحيط بيها
    nearby(i, from, to) {
      if (!this.stream) return false;
      const w = this.ref.words[i], ph = this.ref.kind === 'ph';
      const word = ph ? (w.full.replace(/[\u064B-\u0650\u06E5\u06E6]+$/, '') || w.full) : this.ref.sk.slice(w.sa, w.sb);
      if (word.length < 3) return false;
      let seg = this.stream.between(from - this.stream.slack(), to + 0.3);
      if (ph) seg = phFull(seg);
      return 1 - within(word, seg) / word.length >= (ph ? 0.72 : 0.75);
    }
    // h: اللي لسه ما اتحسبش. settled: القارئ سكت / النتيجة نهائية
    step(h, settled, stream) {
      this.tick++; this.stream = stream || null;
      const res = { ev: 'none', changed: [], consume: null, moved: false };
      if (h.sk.length < 2 || this.n === 0) return res;
      h = cap(h, 64);
      const ref = this.ref, p = Math.min(this.p, this.n - 1);
      const lo = Math.max(0, this.p - (this.locked ? 55 : 6)), hi = Math.min(this.n - 1, this.p + (this.locked ? 30 : 40));
      const a = ref.words[lo].sa, b = ref.words[hi].sb, pref = this.p >= this.n ? ref.sk.length : ref.words[p].sa;
      const r = local(h.sk, ref.sk, a, b, pref);
      if (r) this.apply(r, h, settled, res);
      if (settled && !res.moved && res.ev !== 'back') this.trailing(h, res);
      else if (settled && res.moved && res.consume !== null) {
        let k = 0; while (k < h.key.length && h.key[k] <= res.consume) k++;
        this.trailing(dropHead(h, k), res);
      }
      return res;
    }
    apply(r, h, settled, res) {
      const J = this.judge(r, h), G = J.filter(j => this.good(j));
      if (!G.length) return;
      const p = this.p, last = G[G.length - 1];
      const chars = list => list.reduce((s, j) => s + j.m, 0);
      const keyAt = j => (j.he >= 0 && j.he < h.key.length ? h.key[j.he] : null);
      res.q = r.q;
      // ---- رجوع / إعادة ----
      if (last.i < p) {
        const fixes = G.filter(j => this.st[j.i] === RED);
        const strong = (G.length >= 2 && chars(G) >= 5 && r.q >= 0.6) || chars(G) >= 7 || fixes.some(j => j.len >= 3 && j.sc >= 0.75) || (last.i === p - 1 && last.sc >= 0.75 && last.m >= 3);
        if (!strong) return;
        // ممكن يكون بداية الكلام الجاي (متشابه مع اللي فات): ما نحسبوش رجوع غير لما يتضح
        if (!settled && !fixes.length && p < this.n && h.sk.length <= 16) {
          const sa = this.ref.words[p].sa, sb = Math.min(this.ref.sk.length, sa + h.sk.length + 2);
          const f = fit(h.sk, this.ref.sk, sa, sb);
          if (f.q >= 0.65 && f.start - sa <= 1) return;
        }
        G.forEach(j => { if (!this.verdict(j.i, r, h)) this.set(j.i, OK, res.changed); });
        this.cursor = last.i; this.progress = this.tick; this.ign = 0; this.pend = null;
        res.ev = res.changed.length ? 'fixed' : 'back'; res.consume = keyAt(last);
        return;
      }
      // ---- تقدّم ----
      const N = G.filter(j => j.i >= p);
      const first = N[0], gap = first.i - p, m = chars(N), cnt = N.length;
      if (r.q < 0.5) return;
      const W = this.ref.words, E = W[p].ay, es = this.ayS.get(E), fa = W[first.i].ay;
      const solid2 = cnt >= 2 && m >= 5 && r.q >= 0.6;
      const atNext = gap === 0 && (m >= 3 || (first.sc >= 0.9 && (first.len >= 2 || G.length >= 2)));
      let ok = false, markGap = true;
      if (!this.locked) {
        // أول الجلسة: نقبل أي مكان قريب بدليل كفاية
        ok = (gap === 0 && (m >= 3 || solid2)) || (solid2 && m >= 6) || (first.i === this.ayS.get(fa) && m >= 6 && r.q >= 0.75);
        markGap = false;
      } else if (this.mode === 'test' || this.mode === 'train') {
        const fresh = p === es; // لسه ما بدأش الآية المطلوبة
        if (fa === E) {
          if (fresh) ok = (gap === 0 && (atNext || solid2)) || (gap === 1 && solid2);
          else ok = atNext || (gap <= 3 && (solid2 || (m >= 5 && r.q >= 0.7))) || (cnt >= 3 && r.q >= 0.65);
        } else if (!fresh && fa === E + 1) {
          const ns = this.ayS.get(fa);
          ok = gap <= 3 && first.i - ns <= 1 && (solid2 || (first.i === ns && m >= 4 && first.sc >= 0.75));
        }
        if (!ok) {
          // قال كلام بعد الآية المطلوبة أو من نصها: ما يتكتبش، ولو مصمّم يتحسب غلطة على أول كلمة مطلوبة
          if (solid2 && m >= 7 && fa >= E) {
            this.ign = this.tick - this.ignT <= 6 ? this.ign + 1 : 1; this.ignT = this.tick;
            if (this.ign >= 2 && this.p < this.n) this.set(this.p, RED, res.changed, 'skip');
            res.ev = fa > E ? 'ahead' : 'mid';
          }
          return;
        }
      } else {
        if (gap === 0) ok = atNext || solid2;
        else if (gap <= 12) ok = solid2 || (m >= 6 && r.q >= 0.75);
        else if (cnt >= 3 && m >= 9 && r.q >= 0.7) {
          markGap = false;
          const pd = this.pend;
          if (pd !== null && last.i >= pd - 1 && last.i <= pd + 14) ok = true; else { this.pend = last.i; res.ev = 'pending'; return; }
        }
      }
      if (!ok) return;
      const byI = new Map(J.map(j => [j.i, j]));
      const from = markGap ? p : first.i;
      // الكلمات اللي قبل المكان المتوقع واتعادت صح بتتصلّح
      G.forEach(j => { if (j.i < p && !this.verdict(j.i, r, h)) this.set(j.i, OK, res.changed); });
      const T = TH[this.ref.kind];
      for (let i = from; i <= last.i; i++) {
        const j = byI.get(i);
        let v = RED, kind = null;
        if (j && (j.empty || this.good(j))) v = OK;
        // أونلاين: كلمة هيكلها ٣ حروف وغلط فيها حرف تبقى كلمة تانية
        else if (j && j.len > 2 && j.sc >= T.red && !(this.ref.kind === 'ar' && j.len === 3 && j.sc < 0.9)) v = OK; // (الـ٣ حروف بتتأكد تحت)
        else if (this.len(i) <= 2) v = OK; // كلمة قصيرة جدًا: مفيش دليل كفاية نحكم عليها
        else if (j && j.m > 0) {
          const before = G.filter(x => x.i < i).pop(), after = G.find(x => x.i > i);
          const a = before && keyAt(before) !== null ? keyAt(before) : h.key[0], b = after && keyAt(after) !== null ? keyAt(after) : h.key[h.key.length - 1];
          if (this.nearby(i, a, b)) v = OK;
        }
        if (v === RED) kind = !j || !j.m ? 'skip' : 'wrong';
        else if (j && !j.empty && keyAt(j) !== null) this.anch.set(i, keyAt(j));
        this.set(i, v, res.changed, kind);
      }
      this.p = last.i + 1; this.cursor = last.i; this.locked = true; this.pend = null; this.ign = 0; this.progress = this.tick;
      // الكلمات الفاضية (علامات) بعد المكان تتعدّى
      while (this.p < this.n && this.len(this.p) === 0) { this.set(this.p, OK, res.changed); this.p++; }
      res.ev = this.p >= this.n ? 'end' : 'forward'; res.moved = true; res.consume = keyAt(last);
    }
    // قال كلمة غلط وسكت: تتعلّم حمرا ويفضل مستنيها
    trailing(h, res) {
      if (!this.locked || this.p >= this.n || this.tick - this.progress > 8) return;
      const w = this.ref.words[this.p], len = w.sb - w.sa;
      if (len < 3 || h.sk.length < Math.max(4, Math.ceil(0.7 * len)) || h.sk.length > len + 5) return;
      const ws = this.ref.sk.slice(w.sa, w.sb);
      // لازم اللي اتقال يكون محاولة للكلمة دي (حرفين مشتركين على الأقل)، مش بقايا مدّ أو كلام جانبي
      if (new Set(Array.from(ws).filter(c => c !== 'ا' && h.sk.indexOf(c) >= 0)).size < 2) return;
      const f = fit(ws, h.sk, 0, h.sk.length);
      let sc = f.q;
      if (this.ref.kind === 'ph' && w.full) {
        const word = w.full.replace(/[ً-ِۥۦ]+$/, '') || w.full;
        sc = 0.4 * f.q + 0.6 * Math.max(0, 1 - within(word, phFull(h.raw.slice(Math.max(0, h.ri[0] - 1)))) / word.length);
      }
      if (sc < 0.25 || sc >= TH[this.ref.kind].red) return;
      this.set(this.p, RED, res.changed, 'wrong');
      res.ev = 'wrong'; res.consume = h.key[h.key.length - 1];
    }
    // at: كلمة بعينها (لمس المربع الأحمر). من غيرها: أقرب كلمة حمرا، وإلا الكلمة اللي عليها الدور
    hint(at) {
      let i = at === undefined ? -1 : at;
      if (i < 0) for (let k = 0; k < Math.min(this.p + 1, this.n); k++) if (this.st[k] === RED && (this.cursor - k) < 80) { i = k; break; }
      if (i < 0) i = this.p;
      if (i >= this.n || this.st[i] === OK || this.st[i] === FIXED) return -1;
      this.st[i] = HINT; this.hinted.add(i);
      if (i === this.p) { this.p++; this.cursor = i; this.locked = true; this.progress = this.tick; }
      return i;
    }
    stats() {
      let ok = 0, red = 0; const bad = [];
      for (let i = 0; i < this.n; i++) {
        const s = this.st[i];
        if (s === OK && !this.ever.has(i)) ok++;
        if (s === RED) red++;
        if (this.ever.has(i) || this.hinted.has(i)) bad.push(i);
      }
      return { ok, mistakes: this.ever.size, hints: this.hinted.size, open: red, bad, total: ok + new Set(bad).size };
    }
  }

  // ---------------- البحث في المصحف كله ----------------
  class Locator {
    constructor(refs /* [{surah, ref}] */) {
      let sk = '', last = ''; const skw = [], wsur = [], way = [], first = {}; let wc = 0;
      const chunks = [];
      for (const { surah, ref } of refs) {
        first[surah] = wc;
        const map = [];
        for (let i = 0; i < ref.sk.length; i++) { const c = ref.sk[i]; if (c === last) continue; map.push(c); skw.push(wc + ref.skw[i]); last = c; }
        chunks.push(map.join(''));
        ref.words.forEach(w => { wsur.push(surah); way.push(w.ay); });
        wc += ref.words.length;
      }
      sk = chunks.join('');
      this.sk = sk; this.skw = Int32Array.from(skw); this.wsur = Uint8Array.from(wsur); this.way = Uint16Array.from(way); this.first = first;
      this.kind = refs[0] ? refs[0].ref.kind : 'ph';
      this.K = this.kind === 'ph' ? 5 : 4;
      this.index();
    }
    hash(s, i) { let x = 0; for (let j = 0; j < this.K; j++) x = (x * 131 + s.charCodeAt(i + j)) | 0; return (x >>> 0) & 0xFFFFF; }
    index() {
      const N = this.sk.length, K = this.K, cnt = new Int32Array((1 << 20) + 2);
      for (let p = 0; p + K <= N; p++) cnt[this.hash(this.sk, p) + 1]++;
      for (let i = 1; i < cnt.length; i++) cnt[i] += cnt[i - 1];
      const pos = new Int32Array(cnt[1 << 20]), fill = cnt.slice();
      for (let p = 0; p + K <= N; p++) pos[fill[this.hash(this.sk, p)]++] = p;
      this.cnt = cnt; this.pos = pos;
    }
    candidates(h) {
      const H = h.length, K = this.K, N = this.sk.length, votes = new Map();
      if (H < K + 2) return [];
      for (let i = 0; i + K <= H; i++) {
        const g = this.hash(h, i), a = this.cnt[g], b = this.cnt[g + 1];
        if (b === a || b - a > 600) continue;
        for (let k = a; k < b; k++) { const bin = (this.pos[k] - i) >> 3; votes.set(bin, (votes.get(bin) || 0) + 1); }
      }
      const arr = [];
      votes.forEach((v, bin) => { const t = v + (votes.get(bin + 1) || 0); if (t >= 2) arr.push([bin, t]); });
      arr.sort((x, y) => y[1] - x[1] || x[0] - y[0]);
      const out = [];
      for (const [bin] of arr.slice(0, 40)) {
        const a = Math.max(0, bin * 8 - 10), b = Math.min(N, bin * 8 + 18 + H + 10);
        if (b - a < H / 2) continue;
        const r = fit(h, this.sk, a, b); if (r.end <= r.start) continue;
        const F = this.skw[r.start], L = this.skw[r.end - 1], sur = this.wsur[L];
        if (this.wsur[F] !== sur) continue;
        const atWord = r.start === 0 || this.skw[r.start - 1] !== F;
        const ayS = atWord && (F === 0 || this.way[F - 1] !== this.way[F] || this.wsur[F - 1] !== sur);
        out.push({ q: r.q, score: r.q + (ayS ? 0.14 : 0), F, L, surah: sur, ay: this.way[F], n: L - F + 1, ayS });
      }
      out.sort((x, y) => y.score - x.score);
      const ded = [];
      for (const c of out) if (!ded.some(d => Math.abs(d.L - c.L) <= 4)) ded.push(c);
      return ded;
    }
    // sk: آخر كلام. بيرجّع أوضح مكان في المصحف (برّه السورة الحالية أو جواها)
    search(sk, curSurah) {
      const H = sk.length, results = [];
      const lens = [Math.min(H, 48), 34, 24, 16, 11].filter((l, i, a) => l <= H && l >= 8 && a.indexOf(l) === i);
      for (const l of lens) {
        const part = sk.slice(H - l), c = this.candidates(part);
        if (!c.length) continue;
        const top = c[0], second = c[1];
        const margin = second ? top.score - second.score : 0.5;
        const off = this.first[top.surah];
        results.push({ surah: top.surah, ay: top.ay, F: top.F - off, L: top.L - off, q: top.q, score: top.score, margin, n: top.n, len: l, ayS: top.ayS, part });
      }
      return results;
    }
    // هل النتيجة واضحة كفاية إننا ننقل؟
    static clear(r) {
      return r.n >= 2 && ((r.len >= 22 && r.q >= 0.8 && r.margin >= 0.12) || (r.len >= 14 && r.q >= 0.86 && r.margin >= 0.1) || (r.len >= 11 && r.q >= 0.9 && r.margin >= 0.12) || (r.len >= 12 && r.q >= 0.82 && r.margin >= 0.28));
    }
  }

  // ---------------- الجلسة: المتتبّع + البحث + قرار الانتقال ----------------
  const SEAL_WORDS = 5; class Session {
    // opt: {surah, ref, mode, start, locator()}
    constructor(opt) {
      this.surah = opt.surah; this.tr = new Tracker(opt.ref, { mode: opt.mode, start: opt.start, strict: opt.strict });
      this.locator = opt.locator; this.pending = null; this.sealed = false; this.run = 0;
    }
    // stream: PhStream أو ArStream
    feed(stream, now, settled) {
      const res = this.step(stream, now, settled);
      // الحكم الدقيق على الكلمات اللي دليلها اكتمل (منفصل عن المتابعة)
      const rv = this.tr.review(stream.heard(now, true, 12, true), settled, stream.lastT ? stream.lastT() : undefined);
      if (rv.changed.length) res.changed = (res.changed || []).concat(rv.changed);
      return res;
    }
    // تقفيل الجلسة: القارئ وقف، فكل كلمة دليلها مكتمل
    finish(stream, now) {
      const rv = this.tr.review(stream.heard(now, true, 12, true), true, stream.lastT ? stream.lastT() : undefined);
      return rv.changed;
    }
    step(stream, now, settled) {
      const kind = this.tr.ref.kind;
      let h = stream.heard(now, false);
      const cut = preamble(h.sk, kind, this.surah);
      if (cut < 0) return { ev: 'preamble', changed: [], moved: false };
      if (cut > 0) { stream.consume(h.key[cut - 1]); h = dropHead(h, cut); }
      const p0 = this.tr.p; const res = this.tr.step(h, settled, stream);
      if (res.consume !== null && res.consume !== undefined) stream.consume(res.consume);
      if (res.moved) { this.run += Math.max(0, this.tr.p - p0); if (this.run >= SEAL_WORDS) this.sealed = true; } if (res.moved || res.ev === 'back' || res.ev === 'fixed') { this.pending = null; return res; }
      const sw = this.relocate(stream, now, h);
      return sw || res;
    }
    unseal() { this.sealed = false; this.run = 0; this.pending = null; this.tr.locked = false; } relocate(stream, now, un) {
      const loc = this.locator && this.locator();
      if (!loc || un.sk.length < 8) return null;
      let h = stream.heard(now, true, 10);
      const cut = preamble(h.sk, loc.kind, this.surah);
      if (cut < 0) return null;
      h = dropHead(h, cut);
      const fin = this.tr.locked && this.tr.n - this.tr.p <= 2; if (h.sk.length < (fin ? 8 : 11)) return null;
      const tr = this.tr, ref = tr.ref;
      for (const r of loc.search(h.sk.slice(-48), this.surah)) {
        const clear = Locator.clear(r), likely = (r.ayS && r.n >= 2 && r.len >= 11 && r.q >= 0.74 && r.margin >= 0.15) || (fin && r.ayS && r.n >= 2 && r.len >= 8 && r.q >= 0.85 && r.margin >= 0.15);
        if (!clear && !likely) continue;
        // لازم أحدث كلام (اللي لسه ما اتحسبش) يكون جزء من المكان الجديد
        const same = r.surah === this.surah; if (!same && this.sealed && !fin) { this.pending = null; continue; }
        if (same) {
          const far = r.F > tr.p + 28 || r.L < tr.p - 50;
          if (!far || (tr.locked && (tr.mode === 'test' || r.F > tr.p))) continue;
        }
        // الأولوية لمكانك: لو الكلام ده لسه شبه السورة اللي إنت فيها، متنقلش
        if (ref.words.length) {
          const p = Math.min(tr.p, ref.words.length - 1);
          const lo = tr.locked ? Math.max(0, p - 25) : Math.max(0, p - 5), hi = Math.min(ref.words.length - 1, p + 30);
          const near = fit(r.part, ref.sk, ref.words[lo].sa, ref.words[hi].sb);
          const limit = tr.locked ? 0.68 : 0.8;
          if (near.q >= limit || r.q - near.q < 0.16) continue;
        }
        // كلام قصير: نتأكد منه مرتين ورا بعض
        const sure = clear && ((r.len >= 14 && r.q >= 0.86 && r.margin >= 0.1) || r.len >= 22);
        const pd = this.pending;
        if (!sure && !(pd && pd.surah === r.surah && Math.abs(pd.F - r.F) <= 4)) { this.pending = r; return { ev: 'pending-switch', changed: [], moved: false }; }
        this.pending = null;
        return { ev: same ? 'relocate' : 'switch', surah: r.surah, ay: r.ay, F: r.F, L: r.L, len: r.len, changed: [], moved: false };
      }
      return null;
    }
    // بعد قرار الانتقال: حط المتتبّع هناك واحسب الكلام اللي اتقال
    land(res, stream, now, ref) { this.sealed = true;
      if (ref) { this.surah = res.surah; this.tr = new Tracker(ref, { mode: this.tr.mode, start: res.F, strict: this.tr.strict }); }
      else this.tr.jump(res.F, false);
      const tr = this.tr;
      const h = stream.heard(now, true, 10), part = h.sk.length > res.len ? dropHead(h, h.sk.length - res.len) : h;
      const out = tr.step(part, false, stream);
      if (!out.moved) {
        // على الأقل اكتب الكلمات اللي البحث لقاها
        for (let i = res.F; i <= res.L && i < tr.n; i++) tr.set(i, OK, out.changed);
        tr.p = Math.min(tr.n, res.L + 1); tr.cursor = tr.p - 1; tr.locked = true; tr.progress = tr.tick; out.moved = true; out.ev = 'forward';
        out.consume = h.key[h.key.length - 1];
      }
      if (out.consume !== null && out.consume !== undefined) stream.consume(out.consume);
      return out;
    }
  }

  const api = { VERSION: 2, NONE, OK, RED, FIXED, HINT, phMap, phFull, arSkel, arToken, buildArabic, buildPhonetic, PhStream, ArStream, Tracker, Locator, Session, local, fit, preamble };
  root.TasmeeCore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
