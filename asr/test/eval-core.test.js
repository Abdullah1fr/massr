// node asr/test/eval-core.test.js — اختبارات قلب صفحة الجودة (الخطة، المقارنة، WAV، ZIP)
const fs = require('fs'), zlib = require('zlib'), path = require('path'), assert = require('assert');
const E = require('../eval/eval-core.js');
const R = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname, '../models/tajweed/refs_hafs.json.gz'))));
let n = 0;
const t = (name, f) => { try { f(); n++; console.log('✓', name); } catch (e) { console.log('✗', name, '\n   ', e.message); process.exitCode = 1; } };

const plan = E.buildPlan(R, { m: 4 });
const byId = id => plan.find(p => p.id === id);
// نسمّع نفس المتوقع مع تعديل بسيط
const heardOf = (p, fn) => ({ script: fn(Array.from(p)).join(''), times: [] });
const ev = (id, fn) => { const it = byId(id); return E.evaluate(it, it.ref, heardOf(it.ref.p, fn)); };

t('الخطة: كل بنود SPEC اتبنت (مفيش ناقص)', () => assert.strictEqual(plan.length, E.SPEC.length));
t('الخطة: المعرّفات فريدة وكل مجموعة ليها بنود', () => {
  assert.strictEqual(new Set(plan.map(p => p.id)).size, plan.length);
  E.GROUPS.forEach(g => assert.ok(plan.some(p => p.g === g[0]), g[0]));
});
t('الخطة: {m} اتبدّل بالرقم العربي', () => {
  assert.ok(byId('m-monfasel-ok').say.includes('٤'));
  assert.ok(E.buildPlan(R, { m: 5 }).find(p => p.id === 'm-mottasel-ok').say.includes('٥'));
  plan.forEach(p => assert.ok(!/\{m\}/.test(p.say), p.id));
});
t('الخطة: كل الآيات قصيرة (النموذج ياخد لحد ٢٩ ثانية)', () => plan.forEach(p => assert.ok(p.ref.p.length < 90, p.id + ' ' + p.ref.p.length)));
t('الخطة: بند "bad" هدفه موجود في الآية (وحدة أو مدى)', () => plan.filter(p => p.v === 'bad' && !p.t.extra).forEach(p => {
  const r = E.evaluate(p, p.ref, { script: p.ref.p, times: [] });
  assert.ok(r.segs.length >= 1, p.id);
}));

t('قراءة مطابقة تمامًا: كل بند "ok" ينجح، وكل بند "bad" يفشل', () => plan.forEach(p => {
  const r = E.evaluate(p, p.ref, { script: p.ref.p, times: [] });
  assert.strictEqual(r.per, 0);
  if (p.t.extra) assert.strictEqual(r.pass, false, p.id);
  else assert.strictEqual(r.pass, p.v === 'ok', p.id);
}));

t('مد طبيعي قصير (حرف واحد بدل اتنين) → اتلقط', () => {
  const it = byId('m-normal-short'), u = it.ref.u.find(x => x[6] === 'NormalMaddRule');
  const r = ev('m-normal-short', a => { a.splice(u[0], 1); return a; });
  assert.strictEqual(r.segs[0].madd.n, 1); assert.strictEqual(r.segs[0].ok, false); assert.strictEqual(r.pass, true);
});
t('مد طبيعي طويل (٦) → اتلقط، والحروف الزيادة تتحسب على المد', () => {
  const it = byId('m-normal-long'), u = it.ref.u.find(x => x[6] === 'NormalMaddRule');
  const r = ev('m-normal-long', a => { a.splice(u[1], 0, ...Array(4).fill(u[7])); return a; });
  assert.strictEqual(r.segs[0].madd.n, 6); assert.strictEqual(r.pass, true);
});
t('مد منفصل ٥ مقبول (المسموح ٢/٤/٥)، و٦ مرفوض', () => {
  const it = byId('m-monfasel-ok'), u = it.ref.u.find(x => x[6] === 'MonfaselMaddRule');
  const five = ev('m-monfasel-ok', a => { a.splice(u[1], 0, u[7]); return a; });
  assert.strictEqual(five.segs[0].madd.n, 5); assert.strictEqual(five.pass, true);
  const six = ev('m-monfasel-ok', a => { a.splice(u[1], 0, u[7], u[7]); return a; });
  assert.strictEqual(six.segs[0].ok, false); assert.strictEqual(six.pass, false);
});
t('غنة محذوفة → اتلقطت (المتوقع نننن والمسموع ن)', () => {
  const it = byId('n-ghunnah-none'), u = it.ref.u.find(x => x[2] === 'ghunnah');
  const r = ev('n-ghunnah-none', a => { a.splice(u[0] + 1, u[1] - u[0] - 1); return a; });
  assert.strictEqual(r.segs[0].got.length, 1); assert.strictEqual(r.pass, true);
});
t('قلقلة اتبدّلت بحرفها العادي → اتلقطت', () => {
  const it = byId('q-none'), u = it.ref.u.find(x => x[2] === 'qalqalah');
  const r = ev('q-none', a => { a[u[0]] = 'ج'; return a; });
  assert.strictEqual(r.segs[0].ok, false); assert.strictEqual(r.pass, true);
});
t('حركة غلط (فتحة ← كسرة) → اتلقطت', () => {
  const r = ev('x-vowel', a => { a[1] = 'ِ'; return a; });
  assert.strictEqual(r.sub, 1); assert.strictEqual(r.pass, true);
});
t('كلمة ناقصة → المقطع فاضي والبند ينجح', () => {
  const it = byId('x-skip'), sp = it.ref.s[3];
  const r = ev('x-skip', a => { a.splice(sp[0], sp[1] - sp[0]); return a; });
  assert.strictEqual(r.segs[0].got, ''); assert.strictEqual(r.pass, true);
});
t('كلمة زيادة → ins ≥ ٢', () => {
  const it = byId('x-extra'), sp = it.ref.s[1], word = Array.from(it.ref.p).slice(sp[0], sp[1]);
  const r = ev('x-extra', a => { a.splice(sp[0], 0, ...word, ...word); return a; });
  assert.ok(r.ins >= 2); assert.strictEqual(r.pass, true);
});
t('إنذار كاذب: قراءة صح لكن النموذج سمع غنة ناقصة → بند ok يفشل', () => {
  const it = byId('n-ghunnah-ok'), u = it.ref.u.find(x => x[2] === 'ghunnah');
  const r = ev('n-ghunnah-ok', a => { a.splice(u[0] + 2, 2); return a; });
  assert.strictEqual(r.pass, false);
});
t('التوقيت: المدة بتتحسب من توقيت الرموز', () => {
  const it = byId('m-normal-ok'), P = Array.from(it.ref.p), u = it.ref.u.find(x => x[6] === 'NormalMaddRule');
  const times = P.map((_, i) => i * 0.1); times.push(P.length * 0.1);
  const r = E.evaluate(it, it.ref, { script: it.ref.p, times });
  assert.strictEqual(r.segs[0].ms, Math.round((u[1] - u[0]) * 100));
});
t('مفيش صوت (script فاضي) → ما يوقعش، والمسافة = طول المتوقع', () => {
  const it = byId('b-112-1'), r = E.evaluate(it, it.ref, { script: '', times: [] });
  assert.strictEqual(r.dist, Array.from(it.ref.p).length); assert.strictEqual(r.pass, false);
});

t('WAV: ترويسة صح وحجم صح', () => {
  const w = E.wav16(new Int16Array([0, 1000, -1000, 32767]));
  assert.strictEqual(Buffer.from(w.subarray(0, 4)).toString(), 'RIFF'); assert.strictEqual(w.length, 44 + 8);
  assert.strictEqual(Buffer.from(w).readUInt32LE(24), 16000);
});
t('trimSilence: بيشيل السكوت ويسيب الكلام', () => {
  const x = new Float32Array(16000 * 4);
  for (let i = 16000 * 1.5; i < 16000 * 2.5; i++) x[i] = 0.3 * Math.sin(i * 0.2);
  const r = E.trimSilence(x);
  assert.ok(!r.silent); assert.ok(r.x.length < x.length && r.x.length > 16000 * 1.2, r.x.length);
  assert.ok(E.trimSilence(new Float32Array(16000)).silent);
});
t('ZIP: بيتفتح بـ unzip/python ومحتواه سليم', () => {
  const files = [{ name: 'results.json', data: Buffer.from('{"a":"ب"}') }, { name: 'clips/x.wav', data: E.wav16(new Int16Array(500)) }];
  const blob = E.zip(files.map(f => ({ name: f.name, data: new Uint8Array(f.data) })));
  return blob.arrayBuffer().then(ab => {
    const p = path.join(require('os').tmpdir(), 'evalcore-test.zip'); fs.writeFileSync(p, Buffer.from(ab));
    const out = require('child_process').execFileSync('python3', ['-I', '-c', 'import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print(sorted(z.namelist()), z.read("results.json").decode())', p]).toString();
    assert.ok(out.includes("'clips/x.wav'") && out.includes('{"a":"ب"}'), out);
    console.log('✓ ZIP async');
  });
});
console.log(n + ' sync tests passed');
