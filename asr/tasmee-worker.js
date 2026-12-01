// عامل التسميع الأوفلاين: نموذج HisnLabs tajweed-v2 (صوت 16k ← كتابة صوتية). بيقرا ملفاته من حزمة التحميل على الجهاز.
import { AutoModel, Tensor, env } from './transformers.min.js';
import './tajweed-mel.js';
import './tajweed-ctc.js';

const BASE = new URL('./', self.location.href).href;
const DIR = BASE + 'models/tajweed/';
const PACK = 'tasmee-pack-v1';
const LEAD = 6400, MAX = 29 * 16000; // 0.4 ثانية صمت قبل وبعد (زي تدريب النموذج)
let model = null, cfg = null, loading = null;

env.allowRemoteModels = false;
env.allowLocalModels = true;
env.localModelPath = BASE + 'models/';
env.backends.onnx.wasm.wasmPaths = BASE + 'ort/';
env.backends.onnx.wasm.numThreads = 1;
env.useBrowserCache = false;
env.useCustomCache = true;

// من الحزمة المتخزّنة الأول، ولو مش موجود من النت
async function stored(url) {
  try { const hit = await (await caches.open(PACK)).match(url, { ignoreSearch: true }); if (hit) return hit; } catch (e) {}
  return null;
}
async function get(url) {
  const hit = await stored(url);
  if (hit) return hit;
  const r = await fetch(url);
  if (!r.ok) throw new Error('ملف ناقص: ' + url.slice(BASE.length));
  return r;
}
async function modelFile() {
  const whole = await stored(DIR + 'onnx/model.onnx'); // نسخة متحمّلة من إصدار سابق
  if (whole) return whole;
  const parts = (await (await get(DIR + 'onnx/parts.json')).json())['model.onnx'];
  const bufs = [];
  for (const p of parts) bufs.push(await (await get(DIR + 'onnx/' + p)).arrayBuffer());
  const blob = new Blob(bufs);
  return new Response(blob, { status: 200, headers: { 'Content-Length': String(blob.size) } });
}
env.customCache = {
  async match(key) {
    const url = typeof key === 'string' ? key : key.url;
    if (/\/onnx\/model\.onnx$/.test(url)) return modelFile();
    if (/\/config\.json$/.test(url)) return (await stored(DIR + 'config.json')) || undefined;
    return undefined;
  },
  async put() {}
};

function load() {
  if (!loading) loading = (async () => {
    const wasm = await stored(BASE + 'ort/ort-wasm-simd-threaded.jsep.wasm');
    if (wasm) env.backends.onnx.wasm.wasmBinary = await wasm.arrayBuffer();
    cfg = await (await get(DIR + 'config.json')).json();
    model = await AutoModel.from_pretrained('tajweed', { device: 'wasm', dtype: 'fp32' }); // الملف نفسه int8؛ fp32 هنا اسم الملف بس
  })().catch(e => { loading = null; throw e; });
  return loading;
}

async function hear(audio) {
  if (audio.length > MAX) audio = audio.subarray(audio.length - MAX);
  const x = new Float32Array(audio.length + 2 * LEAD); x.set(audio, LEAD);
  const mel = self.TajweedMel.logMel(x);
  const T = Math.min(3000, mel.frames - (mel.frames % 2));
  let data = mel.data;
  if (T !== mel.frames) { data = new Float32Array(80 * T); for (let m = 0; m < 80; m++) data.set(mel.data.subarray(m * mel.frames, m * mel.frames + T), m * T); }
  const out = await model({
    mel: new Tensor('float32', data, [1, 80, T]),
    riwaya: new Tensor('int64', BigInt64Array.of(BigInt(Math.max(0, cfg.riwayat.indexOf('hafs')))), [1])
  });
  const lp = out.logprobs;
  const d = self.TajweedCTC.decode(lp.data, lp.dims[1], lp.dims[2], cfg.phonemes, x.length / 16000, LEAD / 16000);
  return { script: d.script, times: d.times, probs: d.probs };
}

self.onmessage = async ev => {
  const m = ev.data;
  try {
    await load();
    if (m.type === 'load') self.postMessage({ type: 'ready', id: m.id });
    else if (m.type === 'run') self.postMessage({ type: 'heard', id: m.id, ...(await hear(m.audio)) });
  } catch (e) {
    self.postMessage({ type: 'error', id: m.id, stage: model ? 'run' : 'load', message: String((e && e.message) || e) });
  }
};
