/* قلب صفحة اختبار الجودة (من غير شاشة ولا ميكروفون): خطة التسجيلات، مقارنة اللي النموذج سمعه بالمتوقع، وكتابة WAV/ZIP.
   بيشتغل في المتصفح (window.EvalCore) وفي node للاختبارات وتحليل ملفات التصدير (module.exports). */
(function (root) {
  'use strict';

  const RULE = {
    NormalMaddRule: 'مد طبيعي', AaredMaddRule: 'مد عارض للسكون', MonfaselMaddRule: 'مد منفصل', MottaselMaddRule: 'مد متصل',
    LazemMaddRule: 'مد لازم', LeenMaddRule: 'مد لين', MottaselMaddPauseRule: 'مد متصل وقفًا',
    ghunnah: 'غنة', ikhfa: 'إخفاء', idgham_ghunnah: 'إدغام بغنة', idgham: 'إدغام بغير غنة', iqlab: 'إقلاب', qalqalah: 'قلقلة', shadda: 'تشديد'
  };
  const ruleOf = u => (u[2] === 'madd' ? u[6] : u[2]);
  const SURAH = { 1: 'الفاتحة', 20: 'طه', 74: 'المدثر', 80: 'عبس', 83: 'المطففين', 89: 'الفجر', 101: 'القارعة', 112: 'الإخلاص', 114: 'الناس' };
  const GROUPS = [
    ['base', 'قراءة صحيحة عادية', 'المفروض النموذج يوافق على كل حاجة. أي اختلاف هنا = إنذار كاذب محتمل.'],
    ['madd', 'المدود', 'قراءة صحيحة + غلط متعمد (أقصر / أطول من اللازم).'],
    ['nasal', 'الغنة والنون الساكنة والتنوين', 'قراءة صحيحة + إظهار أو إسقاط غنة متعمد.'],
    ['qal', 'القلقلة', 'قراءة صحيحة + ترك القلقلة.'],
    ['misc', 'التشكيل والحروف والكلمات', 'غلط متعمد في حركة، حرف، كلمة ناقصة، كلمة زيادة.']
  ];

  // ما بين الأقواس {m} = عدد حركات المنفصل/المتصل اللي القارئ ماشي عليه (٤ أو ٥)
  const S = (id, g, a, v, t, lab, say) => ({ id, g, a, v, t, lab, say });
  const BASE_SAY = 'اقرأ الآية بقراءتك المعتادة (ترتيل) وقف في آخرها.';
  const SPEC = [
    S('b-112-1', 'base', '112:1', 'ok', { all: 1 }, 'قراءة صحيحة', BASE_SAY),
    S('b-112-2', 'base', '112:2', 'ok', { all: 1 }, 'قراءة صحيحة', BASE_SAY),
    S('b-112-3', 'base', '112:3', 'ok', { all: 1 }, 'قراءة صحيحة', BASE_SAY),
    S('b-112-4', 'base', '112:4', 'ok', { all: 1 }, 'قراءة صحيحة', BASE_SAY),
    S('b-114-1', 'base', '114:1', 'ok', { all: 1 }, 'قراءة صحيحة', BASE_SAY),
    S('b-114-2', 'base', '114:2', 'ok', { all: 1 }, 'قراءة صحيحة', BASE_SAY),
    S('b-114-3', 'base', '114:3', 'ok', { all: 1 }, 'قراءة صحيحة', BASE_SAY),

    S('m-normal-ok', 'madd', '101:2', 'ok', { u: 'NormalMaddRule', n: 0 }, 'مد طبيعي — صحيح', 'اقرأ الآية بقراءتك العادية: مدّ الألف في «ٱلْقَارِعَةُ» حركتين.'),
    S('m-normal-short', 'madd', '101:2', 'bad', { u: 'NormalMaddRule', n: 0 }, 'مد طبيعي — أقصر من اللازم', 'اقرأ «قَارِعَة» من غير مدّ الألف خالص (كأنها قَرِعَة).'),
    S('m-normal-long', 'madd', '101:2', 'bad', { u: 'NormalMaddRule', n: 0 }, 'مد طبيعي — أطول من اللازم', 'مدّ الألف في «ٱلْقَارِعَةُ» ٦ حركات (أطول بكتير من اللازم).'),
    S('m-aared-ok', 'madd', '83:5', 'ok', { u: 'AaredMaddRule', n: 0 }, 'مد عارض — صحيح', 'اقرأ الآية وقف على «عَظِيمٍ» بمدّ عارض للسكون بالقدر اللي بتلتزم بيه (٢ أو ٤ أو ٦).'),
    S('m-aared-none', 'madd', '83:5', 'bad', { u: 'AaredMaddRule', n: 0 }, 'مد عارض — من غير مد', 'وقف على «عَظِيمٍ» من غير مدّ الياء خالص (حركة واحدة بس).'),
    S('m-monfasel-ok', 'madd', '20:32', 'ok', { u: 'MonfaselMaddRule', n: 0 }, 'مد منفصل — صحيح', 'مدّ «فِىٓ» (قبل «أَمْرِى») {m} حركات زي ما بتقرأ.'),
    S('m-monfasel-long', 'madd', '20:32', 'bad', { u: 'MonfaselMaddRule', n: 0 }, 'مد منفصل — أطول من اللازم', 'مدّ «فِىٓ» ٦ حركات أو أكتر (أطول من اللازم).'),
    S('m-mottasel-ok', 'madd', '80:30', 'ok', { u: 'MottaselMaddRule', n: 0 }, 'مد متصل — صحيح', 'مدّ «حَدَآئِقَ» {m} حركات زي ما بتقرأ.'),
    S('m-mottasel-short', 'madd', '80:30', 'bad', { u: 'MottaselMaddRule', n: 0 }, 'مد متصل — أقصر من اللازم', 'مدّ «حَدَآئِقَ» حركتين بس (أقصر من اللازم، المتصل مينفعش يقل عن ٤).'),
    S('m-lazem-ok', 'madd', '1:7', 'ok', { u: 'LazemMaddRule', n: 0 }, 'مد لازم — صحيح', 'اقرأ الآية بقراءتك العادية: «ٱلضَّآلِّينَ» بمدّ لازم ٦ حركات.'),
    S('m-lazem-short', 'madd', '1:7', 'bad', { u: 'LazemMaddRule', n: 0 }, 'مد لازم — أقصر من اللازم', 'اقرأ الآية بس مدّ «ٱلضَّآلِّينَ» حركتين بس (أقصر من اللازم).'),

    S('n-ghunnah-ok', 'nasal', '74:21', 'ok', { u: 'ghunnah', n: 0 }, 'غنة — صحيحة', 'اقرأ «ثُمَّ» بغنة كاملة على الميم المشددة.'),
    S('n-ghunnah-none', 'nasal', '74:21', 'bad', { u: 'ghunnah', n: 0 }, 'غنة — من غير غنة', 'اقرأ «ثُمَّ» من غير غنة (الميم سريعة وقصيرة).'),
    S('n-ikhfa-ok', 'nasal', '74:2', 'ok', { u: 'ikhfa', n: 0 }, 'إخفاء — صحيح', 'أخفِ النون في «أَنذِرْ» بغنة زي ما بتقرأ.'),
    S('n-ikhfa-clear', 'nasal', '74:2', 'bad', { u: 'ikhfa', n: 0 }, 'إخفاء — إظهار النون', 'انطق النون في «أَنذِرْ» واضحة وصريحة (إظهار) من غير إخفاء.'),
    S('n-idghamg-ok', 'nasal', '80:28', 'ok', { u: 'idgham_ghunnah', n: 0 }, 'إدغام بغنة — صحيح', 'أدغم تنوين «عِنَبًا» في الواو بعدها بغنة زي ما بتقرأ.'),
    S('n-idghamg-clear', 'nasal', '80:28', 'bad', { u: 'idgham_ghunnah', n: 0 }, 'إدغام بغنة — إظهار التنوين', 'انطق تنوين «عِنَبًا» واضح (عِنَبَنْ) من غير إدغام.'),
    S('n-idgham-ok', 'nasal', '74:36', 'ok', { u: 'idgham', n: 0 }, 'إدغام بغير غنة — صحيح', 'أدغم تنوين «نَذِيرًا» في اللام بغير غنة زي ما بتقرأ.'),
    S('n-idgham-clear', 'nasal', '74:36', 'bad', { u: 'idgham', n: 0 }, 'إدغام بغير غنة — إظهار التنوين', 'انطق تنوين «نَذِيرًا» واضح (نَذِيرَنْ) من غير إدغام.'),
    S('n-iqlab-ok', 'nasal', '80:16', 'ok', { u: 'iqlab', n: 0 }, 'إقلاب — صحيح', 'اقلب تنوين «كِرَامٍۭ» ميم مخفاة قبل الباء زي ما بتقرأ.'),
    S('n-iqlab-clear', 'nasal', '80:16', 'bad', { u: 'iqlab', n: 0 }, 'إقلاب — نون واضحة', 'انطق تنوين «كِرَامٍۭ» نون واضحة (كِرَامِنْ) من غير إقلاب.'),

    S('q-ok', 'qal', '89:1', 'ok', { u: 'qalqalah', n: 0 }, 'قلقلة — صحيحة', 'اقرأ الجيم في «ٱلْفَجْرِ» بقلقلة زي ما بتقرأ.'),
    S('q-none', 'qal', '89:1', 'bad', { u: 'qalqalah', n: 0 }, 'قلقلة — من غير قلقلة', 'اقرأ الجيم في «ٱلْفَجْرِ» ساكنة من غير قلقلة.'),

    S('x-vowel', 'misc', '112:3', 'bad', { r: [0, 3], lbl: 'حركة' }, 'حركة غلط', 'اقرأ «لَمْ» الأولى بكسر اللام «لِمْ» بدل الفتح، والباقي عادي.'),
    S('x-letter', 'misc', '112:2', 'bad', { r: [9, 12], lbl: 'حرف' }, 'حرف غلط', 'اقرأ «ٱلصَّمَدُ» بالسين بدل الصاد: «ٱلسَّمَدُ»، والباقي عادي.'),
    S('x-skip', 'misc', '112:4', 'bad', { w: 3, lbl: 'كلمة' }, 'كلمة ناقصة', 'اقرأ الآية وسيب كلمة «كُفُوًا» (تخطّاها): «وَلَمْ يَكُن لَّهُۥ أَحَدٌ».'),
    S('x-extra', 'misc', '112:1', 'bad', { extra: 1 }, 'كلمة زيادة', 'زوّد كلمة «هُوَ» مرتين زيادة: «قُلْ هُوَ هُوَ هُوَ ٱللَّهُ أَحَدٌ».')
  ];

  // إيه اللي الخطة بتستهدفه في الآية: وحدات تجويد، أو مدى حروف، أو كلمة
  function resolveTarget(ref, t) {
    if (t.all) return { units: ref.u, words: [] };
    if (t.extra) return { extra: true, words: [] };
    if (t.u) {
      const u = ref.u.filter(x => ruleOf(x) === t.u)[t.n || 0];
      return u ? { units: [u], words: [u[3]] } : null;
    }
    if (t.r) {
      const w = ref.s.findIndex(sp => t.r[0] >= sp[0] && t.r[0] < sp[1]);
      return { ranges: [{ r: t.r, lbl: t.lbl }], words: w >= 0 ? [w] : [] };
    }
    if (t.w != null) {
      const sp = ref.s[t.w];
      return sp ? { ranges: [{ r: [sp[0], sp[1]], lbl: t.lbl }], words: [t.w] } : null;
    }
    return null;
  }

  function buildPlan(R, prefs) {
    const m = String((prefs && prefs.m) || 4).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
    const out = [];
    for (const s of SPEC) {
      const ref = R.ayat[s.a];
      if (!ref || !resolveTarget(ref, s.t)) continue;
      const [sur, ay] = s.a.split(':').map(Number);
      out.push(Object.assign({}, s, { say: s.say.replace(/\{m\}/g, m), surah: sur, ayah: ay, where: (SURAH[sur] || 'سورة ' + sur) + ' · آية ' + ay, ref, words: resolveTarget(ref, s.t).words }));
    }
    return out;
  }

  // Levenshtein بين المتوقع (a) والمسموع (b). الحرف الزيادة في المسموع بيتحسب في آخر الوحدة اللي قبله (المد الطويل = حروف زيادة بعد المد)
  function align(a, b) {
    const n = a.length, m = b.length;
    const D = new Array(n + 1);
    for (let i = 0; i <= n; i++) { D[i] = new Uint16Array(m + 1); D[i][0] = i; }
    for (let j = 0; j <= m; j++) D[0][j] = j;
    for (let i = 1; i <= n; i++) {
      for (let j = 1; j <= m; j++) {
        D[i][j] = Math.min(D[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1), D[i - 1][j] + 1, D[i][j - 1] + 1);
      }
    }
    const ops = []; let i = n, j = m;
    while (i > 0 || j > 0) {
      if (j > 0 && D[i][j] === D[i][j - 1] + 1) { ops.push('I'); j--; }
      else if (i > 0 && j > 0 && D[i][j] === D[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) { ops.push(a[i - 1] === b[j - 1] ? 'M' : 'S'); i--; j--; }
      else { ops.push('D'); i--; }
    }
    ops.reverse();
    const hpos = new Array(n + 1);
    let ri = 0, hi = 0, ins = 0, del = 0, sub = 0;
    for (const op of ops) {
      if (op === 'I') { hi++; ins++; continue; }
      hpos[ri++] = hi;
      if (op === 'D') del++; else { hi++; if (op === 'S') sub++; }
    }
    hpos[n] = hi;
    return { dist: D[n][m], ops: ops.join(''), hpos, ins, del, sub };
  }

  // item: {v:'ok'|'bad', t:target}. ref: {w,p,s,u}. heard: {script, times}
  function evaluate(item, ref, heard) {
    const P = Array.from(ref.p), H = Array.from((heard && heard.script) || ''), times = (heard && heard.times) || [];
    const al = align(P, H);
    const sel = resolveTarget(ref, item.t) || { words: [] };
    const piece = (s, e) => {
      const a = al.hpos[s], b = al.hpos[e], t0 = times[a], t1 = times[b];
      return { got: H.slice(a, b).join(''), ms: t0 != null && t1 != null && b > a ? Math.round((t1 - t0) * 1000) : null };
    };
    const segs = [];
    (sel.units || []).forEach(u => {
      const r = piece(u[0], u[1]), exp = P.slice(u[0], u[1]).join('');
      let ok, n = null;
      if (u[2] === 'madd') { n = Array.from(r.got).filter(c => c === u[7]).length; ok = u[5].indexOf(n) >= 0; }
      else ok = r.got === exp;
      segs.push({ kind: ruleOf(u), label: RULE[ruleOf(u)] || ruleOf(u), word: ref.w[u[3]] || '', exp, got: r.got, ok, ms: r.ms, madd: u[2] === 'madd' ? { n, allowed: u[5], want: u[4] } : null });
    });
    (sel.ranges || []).forEach(x => {
      const r = piece(x.r[0], x.r[1]), exp = P.slice(x.r[0], x.r[1]).join('');
      segs.push({ kind: 'range', label: x.lbl || 'مقطع', word: sel.words.length ? ref.w[sel.words[0]] : '', exp, got: r.got, ok: r.got === exp, ms: r.ms, madd: null });
    });
    let pass;
    if (item.t.extra) pass = al.ins >= 2;
    else if (item.v === 'ok') pass = segs.every(s => s.ok);
    else pass = segs.every(s => !s.ok);
    return {
      pass, v: item.v, dist: al.dist, per: al.dist / Math.max(1, P.length), ins: al.ins, del: al.del, sub: al.sub, ops: al.ops,
      units: segs.length, unitsOk: segs.filter(s => s.ok).length, segs
    };
  }

  // ---------- صوت ----------
  function f2i16(x) {
    const o = new Int16Array(x.length);
    for (let i = 0; i < x.length; i++) { const v = Math.max(-1, Math.min(1, x[i])); o[i] = v < 0 ? v * 32768 : v * 32767; }
    return o;
  }
  // بيشيل السكوت من الأول والآخر (بيسيب ٠٫٣ ثانية قبل و٠٫٣٥ بعد). العتبة نسبة من الصوت العالي مش من أعلى نقطة، عشان خبطة الزرار ما تضلّلش
  function trimSilence(x) {
    const W = 320, nf = Math.floor(x.length / W);
    if (nf < 3) return { x, from: 0, to: x.length, silent: true };
    const e = new Float32Array(nf);
    for (let f = 0; f < nf; f++) { let s = 0; for (let i = f * W; i < (f + 1) * W; i++) s += x[i] * x[i]; e[f] = Math.sqrt(s / W); }
    const sorted = Array.from(e).sort((p, q) => p - q), p90 = sorted[Math.floor(nf * 0.9)];
    const thr = Math.max(0.005, p90 * 0.15);
    let a = 0, b = nf - 1;
    while (a < nf && e[a] < thr) a++;
    while (b > a && e[b] < thr) b--;
    if (a >= nf || p90 < 0.004) return { x, from: 0, to: x.length, silent: true };
    const from = Math.max(0, (a - 15) * W), to = Math.min(x.length, (b + 18) * W);
    return { x: x.slice(from, to), from, to, silent: false };
  }
  function wav16(int16) {
    const n = int16.length, b = new ArrayBuffer(44 + n * 2), v = new DataView(b);
    const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true);
    v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 16000, true); v.setUint32(28, 32000, true);
    v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
    new Int16Array(b, 44, n).set(int16);
    return new Uint8Array(b);
  }

  // ---------- ZIP (من غير ضغط) ----------
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  // files: [{name (ASCII), data: Uint8Array}] → Blob
  function zip(files) {
    const enc = new TextEncoder(), parts = [], cen = [];
    let off = 0, cs = 0;
    const d = new Date();
    const dt = (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xFFFF;
    const tm = ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xFFFF;
    for (const f of files) {
      const name = enc.encode(f.name), crc = crc32(f.data), sz = f.data.length;
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
      lh.setUint16(10, tm, true); lh.setUint16(12, dt, true); lh.setUint32(14, crc, true); lh.setUint32(18, sz, true);
      lh.setUint32(22, sz, true); lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
      parts.push(lh.buffer, name, f.data);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true);
      ch.setUint16(10, 0, true); ch.setUint16(12, tm, true); ch.setUint16(14, dt, true); ch.setUint32(16, crc, true);
      ch.setUint32(20, sz, true); ch.setUint32(24, sz, true); ch.setUint16(28, name.length, true); ch.setUint32(42, off, true);
      cen.push(ch.buffer, name);
      cs += 46 + name.length;
      off += 30 + name.length + sz;
    }
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, cs, true); end.setUint32(16, off, true);
    return new Blob(parts.concat(cen, [end.buffer]), { type: 'application/zip' });
  }

  const api = { RULE, ruleOf, SPEC, GROUPS, SURAH, resolveTarget, buildPlan, align, evaluate, f2i16, trimSilence, wav16, crc32, zip };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.EvalCore = api;
})(typeof self !== 'undefined' ? self : this);
