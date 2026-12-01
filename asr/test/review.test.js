// node asr/test/review.test.js — الحكم الدقيق على الكلمات (المراجعة): بيلقط الغلطات الحقيقية، ومابيحكمش بغلط لما السمع مش واثق
// بيشتغل على مراجع النموذج نفسها (refs_hafs.json.gz) من غير أي ملفات تانية
const fs = require('fs'), zlib = require('zlib'), path = require('path'), assert = require('assert');
const C = require('../tasmee-core.js');
const REFS = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname, '../models/tajweed/refs_hafs.json.gz'))));
let pass = 0, fail = 0;
const t = (name, f) => { try { f(); pass++; console.log('ok  ' + name); } catch (e) { fail++; console.log('FAIL ' + name + '\n     ' + e.message); } };

const plain = w => String(w).replace(/[ؐ-ًؚ-ٰٟۖ-ۭ࣐-ࣿـ]/g, '').replace(/ٱ/g, 'ا');
function wordsOf(surah, from, to) {
  const out = [];
  for (let a = from; a <= to; a++) REFS.ayat[surah + ':' + a].w.forEach((raw, wi) => out.push({ ayah: a, wi, raw }));
  return out;
}
const keyOf = (words, i) => words[i].ayah + ':' + words[i].wi;
const flagged = (tr, words) => Array.from(tr.ever).sort((a, b) => a - b).map(i => keyOf(words, i));

// ---- أونلاين: كلمات من غير تشكيل، ثقة المتعرّف conf (null = مش معروفة)
function online(surah, from, to, mod, opt) {
  opt = opt || {};
  const words = wordsOf(surah, from, to), ref = C.buildArabic(surah, words);
  const toks = [];
  words.forEach((w, i) => { const m = mod ? mod(w.ayah, w.wi, plain(w.raw)) : plain(w.raw); if (m === null) return; if (Array.isArray(m)) toks.push(...m); else toks.push(m); });
  const S = new C.Session({ surah, ref, mode: 'train', start: 0, strict: opt.strict, locator: () => null });
  const st = new C.ArStream(), cf = opt.conf === undefined ? 0.92 : opt.conf;
  for (let i = 0; i < toks.length; i += 4) {
    const chunk = toks.slice(i, i + 4);
    st.set([], chunk); S.feed(st, 0, false);
    st.set(chunk, [], cf == null ? undefined : chunk.map(() => cf)); S.feed(st, 0, true);
  }
  for (let i = 0; i < 3; i++) S.feed(st, 0, true);
  S.finish(st, 0);
  return { tr: S.tr, words };
}
// ---- أوفلاين: رموز صوتية بثقة p (أو دالة بترجّع الثقة لكل رمز)، النموذج بيحلّل نوافذ متداخلة
function offline(surah, from, to, edit, opt) {
  opt = opt || {};
  const words = wordsOf(surah, from, to), ref = C.buildPhonetic(surah, words, REFS);
  let script = '';
  for (let a = from; a <= to; a++) { let p = REFS.ayat[surah + ':' + a].p; if (edit) p = edit(a, p); script += p; }
  const S = new C.Session({ surah, ref, mode: 'train', start: 0, strict: opt.strict, locator: () => null });
  const st = new C.PhStream(), dt = 0.075;
  const probOf = typeof opt.p === 'function' ? opt.p : () => (opt.p === undefined ? 0.97 : opt.p);
  const chars = Array.from(script).map((c, i) => ({ c, t: 0.5 + i * dt, p: probOf(c, i) }));
  const end = chars[chars.length - 1].t;
  let first = true;
  for (let now = 1; now <= end + 3; now += 0.4) {
    const ws = Math.max(0, now - 7), part = chars.filter(x => x.t >= ws && x.t <= now);
    if (!part.length && !first) { S.feed(st, now, true); continue; }
    st.feed(part.map(x => x.c).join(''), part.map(x => x.t - ws), ws, first, opt.noProbs ? undefined : part.map(x => x.p)); first = false;
    S.feed(st, now, now - st.lastT() > 0.9);
  }
  S.finish(st, end + 3);
  return { tr: S.tr, words };
}
const rep = (p, a, b) => { if (p.indexOf(a) < 0) throw new Error('pattern not found: ' + a); return p.replace(a, b); };

// ================= حالات حقيقية (من اللي المستخدم جرّبه) =================
const ON = [
  ['O0 قراءة صح', 52, 45, 49, null, []],
  ['O1 واصبر→فاصبر', 52, 45, 49, (a, w, x) => a === 48 && w === 0 ? 'فاصبر' : x, ['48:0']],
  ['O2 يستعجلون→تستعجلون', 51, 57, 60, (a, w, x) => a === 59 && w === 8 ? 'تستعجلون' : x, ['59:8']],
  ['O4 كلمة زيادة (رحمة)', 52, 35, 38, (a, w, x) => a === 37 && w === 2 ? [x, 'رحمة'] : x, ['37:3', '37:2']],
  ['O5 المصيطرون→المسيطرون (إملاء المتعرّف، مايتحسبش)', 52, 35, 38, (a, w, x) => a === 37 && w === 6 ? 'المسيطرون' : x, []],
  ['O6 للموقنين→للسائلين', 51, 19, 22, (a, w, x) => a === 20 && w === 3 ? 'للسائلين' : x, ['20:3']],
  ['O7 عليم→خبير (آخر الآية)', 51, 27, 30, (a, w, x) => a === 28 && w === 8 ? 'خبير' : x, ['28:8']],
  ['O8 الحكيم العليم→الحكيم الخبير', 51, 29, 31, (a, w, x) => a === 30 && w === 6 ? 'الخبير' : x, ['30:6']],
  ['O9 كلمة اتنسيت (واصبر)', 52, 45, 49, (a, w, x) => a === 48 && w === 0 ? null : x, ['48:0']]
];
const OFF = [
  ['F0 قراءة صح', 52, 45, 49, null, []],
  ['F1 وَصبِر→فَصبِر', 52, 45, 49, (a, p) => a === 48 ? rep(p, 'وَصبِر', 'فَصبِر') : p, ['48:0']],
  ['F2 إدبار→أدبار (حركة همزة)', 52, 45, 49, (a, p) => a === 49 ? rep(p, 'وَءِدڇبَاار', 'وَءَدڇبَاار') : p, ['49:3']],
  ['F3 ذَنوبا→ذُنوبا (حركة)', 51, 57, 60, (a, p) => a === 59 ? rep(p, 'ذَنُۥۥبَمم', 'ذُنُۥۥبَمم') : p, ['59:3']],
  ['F4 يستعجلون→تستعجلون', 51, 57, 60, (a, p) => a === 59 ? rep(p, 'ايَستَ', 'اتَستَ') : p, ['59:8']],
  ['F5 كلمة زيادة (رحمة)', 52, 35, 38, (a, p) => a === 37 ? rep(p, 'خَزَااااءِنُرَببِكَ', 'خَزَااااءِنُرَحمَةَرَببِكَ') : p, ['37:3', '37:2']],
  ['F6 المصيطرون→المسيطرون', 52, 35, 38, (a, p) => a === 37 ? rep(p, 'لمُصَيطِرُ', 'لمُسَيطِرُ') : p, ['37:6']],
  ['F7 للموقنين→للسائلين', 51, 19, 22, (a, p) => a === 20 ? rep(p, 'لِلمُۥۥقِنِۦۦۦۦن', 'لِسَاائِلِۦۦۦۦن') : p, ['20:3']],
  ['F8 عليم→خبير (آخر الآية)', 51, 27, 30, (a, p) => a === 28 ? rep(p, 'عَلِۦۦۦۦم', 'خَبِۦۦۦۦر') : p, ['28:8']]
];
const check = (res, exp) => {
  const f = flagged(res.tr, res.words);
  if (!exp.length) assert.deepStrictEqual(f, [], 'المفروض مفيش غلطات لكن اتعلّم: ' + f.join(' '));
  else assert.ok(exp.some(k => f.indexOf(k) >= 0), 'المفروض يتعلّم ' + exp.join(' أو ') + ' لكن اتعلّم: [' + f.join(' ') + ']');
};
ON.forEach(([n, s, a, b, mod, exp]) => t('أونلاين (ثقة ٠٫٩٢) · ' + n, () => check(online(s, a, b, mod), exp)));
OFF.forEach(([n, s, a, b, edit, exp]) => t('أوفلاين (ثقة ٠٫٩٧) · ' + n, () => check(offline(s, a, b, edit), exp)));

// ================= الثقة: السمع مش واثق ← مفيش حكم دقيق =================
const F1 = (a, p) => a === 48 ? rep(p, 'وَصبِر', 'فَصبِر') : p;
const F3 = (a, p) => a === 59 ? rep(p, 'ذَنُۥۥبَمم', 'ذُنُۥۥبَمم') : p;
t('أوفلاين · نفس الغلطة بثقة ٠٫٦ ← ما بتتعلّمش (فايدة الشك)', () => check(offline(52, 45, 49, F1, { p: 0.6 }), []));
t('أوفلاين · نموذج ما بعتش احتمالات ← مفيش حكم دقيق', () => check(offline(52, 45, 49, F1, { noProbs: true }), []));
t('أوفلاين · حركة بثقة ٠٫٨ ← ما بتتعلّمش (الحركات محتاجة ٠٫٨٥)', () => check(offline(51, 57, 60, F3, { p: 0.8 }), []));
t('أوفلاين · الغلطة نفسها (حرف) بثقة ٠٫٩ ← بتتعلّم', () => check(offline(52, 45, 49, F1, { p: 0.9 }), ['48:0']));
t('أوفلاين · رمز واحد مشكوك فيه جوه كلمة سليمة ← مفيش غلط كاذب', () => {
  // كل الرموز واثقة ما عدا رموز متفرقة ثقتها واطية: الكلمة ما تتحمّرش
  const res = offline(52, 45, 49, null, { p: (c, i) => (i % 17 === 5 ? 0.45 : 0.97) });
  check(res, []);
});
t('أونلاين · ثقة المتعرّف مش معروفة (أندرويد) ← مفيش حكم دقيق (فاصبر/واصبر ما بتتعلّمش)', () => {
  const r = online(52, 45, 49, (a, w, x) => a === 48 && w === 0 ? 'فاصبر' : x, { conf: null });
  assert.deepStrictEqual(flagged(r.tr, r.words), [], 'من غير ثقة المفروض مفيش غلط دقيق');
  assert.ok(r.tr.p > 20, 'المتابعة لازم تكمّل');
});
t('أونلاين · ثقة مجهولة: كلمة اتبدّلت بكلمة تانية خالص (عليم→خبير) لسه بتتعلّم من المتابعة العادية', () => {
  check(online(51, 27, 30, (a, w, x) => a === 28 && w === 8 ? 'خبير' : x, { conf: null }), ['28:8']);
});
t('أونلاين · ثقة ٠٫٦ ← مفيش حكم دقيق', () => check(online(52, 45, 49, (a, w, x) => a === 48 && w === 0 ? 'فاصبر' : x, { conf: 0.6 }), []));
t('مستوى ٠ (متسامح): مفيش مراجعة خالص', () => check(offline(52, 45, 49, F1, { strict: 0 }), []));

// ================= النظرة التانية =================
t('النظرة التانية: الغلطة بتتأكد على تحليل تاني (rev) ولا بتتعلّم من أول تحليل', () => {
  const words = wordsOf(52, 45, 49), ref = C.buildPhonetic(52, words, REFS);
  let script = ''; for (let a = 45; a <= 49; a++) { let p = REFS.ayat['52:' + a].p; if (a === 48) p = F1(a, p); script += p; }
  const S = new C.Session({ surah: 52, ref, mode: 'train', start: 0, locator: () => null }), st = new C.PhStream();
  const chars = Array.from(script).map((c, i) => ({ c, t: 0.5 + i * 0.075, p: 0.97 })), end = chars[chars.length - 1].t;
  const bad = words.findIndex(w => w.ayah === 48 && w.wi === 0);
  let first = true, now = 1, hit = null;
  const window = () => { const ws = Math.max(0, now - 7), part = chars.filter(x => x.t >= ws && x.t <= now); st.feed(part.map(x => x.c).join(''), part.map(x => x.t - ws), ws, first, part.map(x => x.p)); first = false; };
  for (; now <= end + 3; now += 0.4) { window(); S.feed(st, now, false); if (S.tr.susp.has(bad)) { hit = now; break; } }
  assert.ok(hit !== null, 'لازم الغلطة تتحط تحت الشك أول ما تتشاف');
  assert.ok(!S.tr.ever.has(bad), 'من أول نظرة ماتتعلّمش');
  S.tr.review(st.heard(hit, true, 12, true), false, st.lastT());
  assert.ok(!S.tr.ever.has(bad), 'نفس التحليل ما يأكدش');
  now += 0.4; window(); S.feed(st, now, false); // تحليل جديد (rev++)
  assert.ok(S.tr.ever.has(bad), 'على تحليل تاني بتتأكد');
  assert.strictEqual(S.tr.why.get(bad), 'letter');
  assert.ok(!S.tr.susp.has(bad));
});

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
