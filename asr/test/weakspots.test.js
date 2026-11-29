// اختبار منطق مخزن غلطاتي (من غير متصفح): localStorage وهمي
const assert = require('assert');
const path = process.argv[2] || require('path').join(__dirname, '..', 'weakspots.js');
const W = require(path);
let pass = 0;
const t = (name, fn) => { try { fn(); pass++; console.log('ok  ', name); } catch (e) { console.log('FAIL', name, '\n   ', e.message); process.exitCode = 1; } };
const mem = () => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, _m: m }; };
const base = { engine: 'offline', mode: 'train', surahs: [53], words: 400, ok: 380, ayahs: 30, badAyahs: 8 };
const M = (s, a, w, kind, raw) => ({ s, a, w, kind: kind || 'letter', raw: raw || 'كلمة' });

t('تسجيل غلطة جديدة ثم تكرارها', () => {
  const st = W.createStore(mem());
  let r = st.record(Object.assign({}, base, { t: 1000, mistakes: [M(53, 3, 2, 'letter')] }));
  assert.strictEqual(r.added, 1); assert.strictEqual(r.repeated, 0);
  r = st.record(Object.assign({}, base, { t: 2000, mistakes: [M(53, 3, 2, 'vowel')] }));
  assert.strictEqual(r.added, 0); assert.strictEqual(r.repeated, 1);
  const it = st.list()[0];
  assert.strictEqual(it.n, 2); assert.deepStrictEqual(it.kinds, { letter: 1, vowel: 1 }); assert.strictEqual(it.lastKind, 'vowel');
});
t('تلميح لوحده بيتسجّل بنوع hint ومش بيزوّد n', () => {
  const st = W.createStore(mem());
  st.record(Object.assign({}, base, { t: 1, hints: [{ s: 52, a: 9, w: 1, raw: 'ك' }] }));
  const it = st.list()[0];
  assert.strictEqual(it.n, 0); assert.strictEqual(it.h, 1); assert.ok(it.kinds.hint);
});
t('إتقان بعد 3 قراءات صح ورا بعض، والغلطة بتصفّر العدّاد وبترجّع المتقنة', () => {
  const st = W.createStore(mem());
  st.record(Object.assign({}, base, { t: 1, mistakes: [M(53, 3, 2)] }));
  for (let i = 0; i < 2; i++) { const r = st.record(Object.assign({}, base, { t: 10 + i, clean: [{ s: 53, a: 3, w: 2 }] })); assert.strictEqual(r.mastered.length, 0); }
  assert.strictEqual(st.counts().open, 1);
  let r = st.record(Object.assign({}, base, { t: 20, clean: [{ s: 53, a: 3, w: 2 }] }));
  assert.strictEqual(r.mastered.length, 1); assert.strictEqual(st.counts().open, 0); assert.strictEqual(st.counts().mastered, 1);
  assert.strictEqual(st.list().length, 0); assert.strictEqual(st.list({ show: 'mastered' }).length, 1);
  r = st.record(Object.assign({}, base, { t: 30, mistakes: [M(53, 3, 2)] }));
  assert.strictEqual(r.reopened, 1); assert.strictEqual(st.counts().open, 1);
  assert.strictEqual(st.list()[0].clean, 0);
  // قراءة صح قبل الغلطة في نفس الجلسة ما تتحسبش لو الكلمة نفسها اتغلطت
  st.record(Object.assign({}, base, { t: 40, mistakes: [M(53, 3, 2)], clean: [{ s: 53, a: 3, w: 2 }] }));
  assert.strictEqual(st.list()[0].clean, 0);
});
t('قراءة صح لكلمة مش في الذاكرة ما بتضيفهاش', () => {
  const st = W.createStore(mem());
  st.record(Object.assign({}, base, { t: 1, clean: [{ s: 1, a: 1, w: 1 }] }));
  assert.strictEqual(st.counts().open + st.counts().mastered, 0);
});
t('«مش غلطتي»: مرة بتمسح، مرتين بتمنع التسجيل', () => {
  const st = W.createStore(mem());
  st.record(Object.assign({}, base, { t: 1, mistakes: [M(53, 3, 2)] }));
  st.dismiss('53:3:2'); assert.strictEqual(st.counts().open, 0);
  st.record(Object.assign({}, base, { t: 2, mistakes: [M(53, 3, 2)] })); assert.strictEqual(st.counts().open, 1);
  st.dismiss('53:3:2');
  const r = st.record(Object.assign({}, base, { t: 3, mistakes: [M(53, 3, 2)] }));
  assert.strictEqual(r.ignored, 1); assert.strictEqual(st.counts().open, 0);
});
t('الحفظ والاسترجاع من نفس التخزين', () => {
  const s = mem();
  W.createStore(s).record(Object.assign({}, base, { t: 5, mistakes: [M(51, 2, 1, 'end', 'للموقنين')] }));
  const st2 = W.createStore(s);
  assert.strictEqual(st2.list()[0].raw, 'للموقنين'); assert.strictEqual(st2.sessions().length, 1);
});
t('بيانات تالفة في التخزين ما تكسّرش', () => {
  const s = mem(); s.setItem(W.KEY, '{{{bad');
  const st = W.createStore(s); assert.strictEqual(st.counts().open, 0);
  st.record(Object.assign({}, base, { t: 1, mistakes: [M(1, 1, 1)] })); assert.strictEqual(st.counts().open, 1);
});
t('تخزين بيرمي استثناء (ممتلئ) ما يوقفش التسجيل', () => {
  const s = { getItem: () => null, setItem: () => { throw new Error('quota'); } };
  const st = W.createStore(s); const r = st.record(Object.assign({}, base, { t: 1, mistakes: [M(1, 1, 1)] }));
  assert.strictEqual(r.added, 1);
});
t('طابور التدريب: آية واحدة مرة واحدة، الأكتر غلطًا الأول، first الأول', () => {
  const st = W.createStore(mem());
  const now = 1e9;
  st.record(Object.assign({}, base, { t: now, mistakes: [M(51, 5, 1), M(51, 5, 2), M(51, 9, 3), M(52, 4, 1)] }));
  st.record(Object.assign({}, base, { t: now, mistakes: [M(51, 9, 3)] }));
  st.record(Object.assign({}, base, { t: now, mistakes: [M(51, 9, 3)] }));
  const q = st.queue({ now });
  assert.deepStrictEqual(q.map(x => x.s + ':' + x.a), ['51:9', '51:5', '52:4']);
  const q2 = st.queue({ now, first: { s: 52, a: 4 } });
  assert.strictEqual(q2[0].s + ':' + q2[0].a, '52:4'); assert.strictEqual(q2.length, 3);
  const q3 = st.queue({ now, first: { s: 53, a: 1 } });
  assert.strictEqual(q3[0].s + ':' + q3[0].a, '53:1'); // آية مش في القايمة بتتضاف
  assert.strictEqual(st.queue({ now, limit: 2 }).length, 2);
});
t('فلتر النوع والعدّادات', () => {
  const st = W.createStore(mem());
  st.record(Object.assign({}, base, { t: 1, mistakes: [M(1, 1, 1, 'letter'), M(1, 2, 1, 'vowel'), M(1, 2, 2, 'vowel')], hints: [{ s: 1, a: 3, w: 1, raw: 'x' }] }));
  const c = st.counts();
  assert.strictEqual(c.open, 4); assert.strictEqual(c.ayahs, 3); assert.deepStrictEqual(c.kinds, { letter: 1, vowel: 2, hint: 1 });
  assert.strictEqual(st.list({ kind: 'vowel' }).length, 2);
  assert.strictEqual(st.queue({ kind: 'vowel' }).length, 1);
});
t('جلسة التدريب ما بتدخلش سجل الجلسات', () => {
  const st = W.createStore(mem());
  st.record(Object.assign({}, base, { t: 1, drill: true, mistakes: [M(1, 1, 1)] }));
  assert.strictEqual(st.sessions().length, 0);
  const r = st.record(Object.assign({}, base, { t: 2 })); assert.strictEqual(r.session, true); assert.strictEqual(st.sessions().length, 1);
});
t('السقف: 800 كلمة و60 جلسة', () => {
  const st = W.createStore(mem());
  const ms = []; for (let i = 0; i < 900; i++) ms.push(M(2, 1 + (i % 286), 1 + Math.floor(i / 286)));
  st.record(Object.assign({}, base, { t: 1, mistakes: ms }));
  assert.ok(st.counts().open <= 800);
  for (let i = 0; i < 70; i++) st.record(Object.assign({}, base, { t: 10 + i }));
  assert.strictEqual(st.sessions().length, 60);
});
t('التقييم: حالة المستخدم (٢٨ غلطة + ١٣ تلميح على ~١٠٤٤ كلمة) مش «ممتاز»', () => {
  const g = W.grade({ ok: 1003, bad: 41, mistakes: 28, hints: 13 }); // أسوأ تقدير: كل التلميحات منفصلة عن الغلطات
  assert.ok(g.level >= 2, 'level=' + g.level + ' rate=' + g.rate); assert.ok(!/ممتاز/.test(g.title));
});
t('التقييم: حدود النطاقات', () => {
  assert.strictEqual(W.grade({ ok: 500, bad: 0, mistakes: 0, hints: 0 }).level, 0);
  assert.strictEqual(W.grade({ ok: 995, bad: 5, mistakes: 5, hints: 0 }).level, 0); // 0.5%
  assert.strictEqual(W.grade({ ok: 980, bad: 20, mistakes: 20, hints: 0 }).level, 1); // 2%
  assert.strictEqual(W.grade({ ok: 960, bad: 40, mistakes: 40, hints: 0 }).level, 2); // 4%
  assert.strictEqual(W.grade({ ok: 900, bad: 100, mistakes: 100, hints: 0 }).level, 3);
  assert.strictEqual(W.grade({ ok: 0, bad: 0, mistakes: 0, hints: 0 }), null);
  assert.strictEqual(W.grade({ ok: 100, bad: 0, mistakes: 0, hints: 0 }).perWords, 0);
});
t('التقييم: التلميح بنص غلطة', () => {
  const a = W.grade({ ok: 90, bad: 10, mistakes: 0, hints: 10 }).rate, b = W.grade({ ok: 90, bad: 10, mistakes: 10, hints: 0 }).rate;
  assert.ok(Math.abs(a * 2 - b) < 1e-9);
});
t('اتجاه التحسّن', () => {
  const S = (mi, hi, words, t) => ({ mi, hi, words, t });
  assert.strictEqual(W.trend([S(30, 0, 1000, 1)]), null);
  assert.strictEqual(W.trend([S(30, 0, 1000, 1), S(5, 0, 30, 2)]), null); // الأخيرة قصيرة
  let r = W.trend([S(30, 0, 1000, 1), S(10, 0, 1000, 2)]); assert.strictEqual(r.dir, 1);
  r = W.trend([S(10, 0, 1000, 1), S(30, 0, 1000, 2)]); assert.strictEqual(r.dir, -1);
  r = W.trend([S(10, 0, 1000, 1), S(10, 0, 1000, 2)]); assert.strictEqual(r.dir, 0);
  r = W.trend([S(30, 0, 1000, 1), S(2, 0, 20, 2), S(10, 0, 1000, 3)]); assert.strictEqual(r.when, 1); // بيعدّي الجلسة القصيرة
});
console.log(pass + ' passed');
