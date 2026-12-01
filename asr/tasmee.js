/* التسميع جوه التطبيق — مسارين بنفس الواجهة والسلوك:
   - أونلاين: تعرّف المتصفح / أندرويد (محتاج نت، من غير أي تحميل).
   - أوفلاين: نموذج HisnLabs على الجهاز (بيتحمّل مرة واحدة).
   المتابعة والحكم في tasmee-core.js. الملف ده للصوت والواجهة، وبيستخدم دوال شاشة القراءة في index.html. */
(function () {
  'use strict';
  const C = window.TasmeeCore;
  if (!C) return;

  const BASE = new URL('asr/', document.baseURI).href;
  const PACK = 'tasmee-pack-v1';
  // ملفات الأوفلاين (الحجم بالبايت للملفات الكبيرة: للتأكد إنها نزلت كاملة ولحساب التقدّم)
  const FILES = [
    ['models/tajweed/onnx/model.onnx.part1', 20971520],
    ['models/tajweed/onnx/model.onnx.part2', 2202413],
    ['ort/ort-wasm-simd-threaded.jsep.wasm', 21596019],
    ['ort/ort-wasm-simd-threaded.jsep.mjs', 44484],
    ['transformers.min.js', 866237],
    ['models/tajweed/refs_hafs.json.gz', 2197517],
    ['models/tajweed/config.json', 0],
    ['models/tajweed/onnx/parts.json', 0]
  ];
  const TOTAL = FILES.reduce((s, f) => s + f[1], 0);
  const NAME = { online: 'أونلاين', offline: 'أوفلاين' };
  const ar = n => quranToArabicNum(n);
  const $ = id => document.getElementById(id);
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  // ذاكرة الغلطات (asr/weakspots.js): لو ما اتحمّلتش التسميع يشتغل عادي من غيرها
  const weak = () => window.QuranWeak || null;
  const weakLevel = () => { const W = weak(); return W ? W.level() : 2; };

  const nativeOk = () => !!(window.AndroidNative && typeof AndroidNative.startVoiceRecognition === 'function');
  const webSR = () => window.SpeechRecognition || window.webkitSpeechRecognition;
  const onlineSupported = () => nativeOk() || !!webSR();
  const offlineSupported = () => !!(window.Worker && window.WebAssembly && window.caches && window.DecompressionStream &&
    navigator.mediaDevices && navigator.mediaDevices.getUserMedia && (window.AudioContext || window.webkitAudioContext));

  let prefEngine = lsGet('tasmeeEngine');
  if (prefEngine !== 'online' && prefEngine !== 'offline') {
    let old = null;
    try { old = JSON.parse(lsGet('tasmeeCfg4') || '{}').engine; } catch (e) {}
    prefEngine = old === 'offline' || (!onlineSupported() && offlineSupported()) ? 'offline' : 'online';
  }
  let prefMode = lsGet('tasmeeMode') === 'test' ? 'test' : 'train';
  const setEngine = e => { prefEngine = e; lsSet('tasmeeEngine', e); sync(); };

  // ================= حزمة الأوفلاين =================
  let packState = null; // true/false بعد أول فحص
  async function packHas(c, path) { return !!(await c.match(BASE + path, { ignoreSearch: true })); }
  async function packReady() {
    try {
      const c = await caches.open(PACK);
      const whole = await packHas(c, 'models/tajweed/onnx/model.onnx'); // متنقولة من إصدار سابق
      for (const [p] of FILES) {
        if (whole && /\.part\d$|parts\.json$/.test(p)) continue;
        if (!(await packHas(c, p))) return (packState = false);
      }
      return (packState = true);
    } catch (e) { return (packState = false); }
  }
  async function download(onProgress, signal) {
    try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}
    const c = await caches.open(PACK);
    const whole = await packHas(c, 'models/tajweed/onnx/model.onnx');
    let done = 0;
    for (const [path, size] of FILES) {
      if (whole && /\.part\d$|parts\.json$/.test(path)) { done += size; continue; }
      if (await packHas(c, path)) { done += size; onProgress(done, TOTAL); continue; }
      const res = await fetch(BASE + path, { signal, cache: 'no-cache' });
      if (!res.ok) throw new Error('ملف ناقص على السيرفر: ' + path);
      const chunks = []; let got = 0;
      if (res.body && res.body.getReader) {
        const rd = res.body.getReader();
        for (;;) {
          const r = await rd.read();
          if (r.done) break;
          chunks.push(r.value); got += r.value.byteLength;
          if (size) onProgress(done + Math.min(got, size), TOTAL);
        }
      } else { const b = new Uint8Array(await res.arrayBuffer()); chunks.push(b); got = b.byteLength; }
      const blob = new Blob(chunks);
      // الملفات الكبيرة لازم تنزل كاملة (ملف الـ refs ممكن السيرفر يفكّ ضغطه، فمبنقارنش حجمه)
      if (size && !/\.gz$/.test(path) && blob.size !== size) throw new Error('التحميل اتقطع — حاول تاني');
      await c.put(BASE + path, new Response(blob, { status: 200, headers: { 'Content-Type': res.headers.get('Content-Type') || 'application/octet-stream', 'Content-Length': String(blob.size) } }));
      done += size; onProgress(done, TOTAL);
    }
    packState = true;
  }

  // ================= المراجع =================
  let refsData = null, refsLoading = null;
  function loadRefs() {
    if (refsData) return Promise.resolve(refsData);
    if (!refsLoading) refsLoading = (async () => {
      const url = BASE + 'models/tajweed/refs_hafs.json.gz';
      let res = null;
      try { res = await (await caches.open(PACK)).match(url, { ignoreSearch: true }); } catch (e) {}
      if (!res) res = await fetch(url);
      if (!res.ok) throw new Error('refs');
      let buf = await res.arrayBuffer();
      const h = new Uint8Array(buf, 0, 2);
      if (h[0] === 0x1f && h[1] === 0x8b) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      return (refsData = JSON.parse(new TextDecoder().decode(buf)));
    })().catch(e => { refsLoading = null; throw e; });
    return refsLoading;
  }
  const surahWords = s => qtBuildWords(s, QURAN_OFFLINE_DATA[String(s)].verses.map((text, i) => ({ numberInSurah: i + 1, text })));
  const buildRef = (kind, s, words) => kind === 'ph' ? C.buildPhonetic(s, words, refsData) : C.buildArabic(s, words);
  // فهرس البحث في المصحف كله: بيتبني على دفعات عشان الشاشة متتهنّجش
  const LOC = { ar: null, ph: null }, locBusy = {};
  function buildLocator(kind) {
    if (LOC[kind] || locBusy[kind]) return;
    locBusy[kind] = true;
    const list = []; let s = 1;
    const step = () => {
      try {
        const end = Date.now() + 14;
        while (s <= 114 && Date.now() < end) { list.push({ surah: s, ref: buildRef(kind, s, surahWords(s)) }); s++; }
        if (s <= 114) { setTimeout(step, 8); return; }
        LOC[kind] = new C.Locator(list);
      } catch (e) { console.warn('tasmee locator', e); }
      locBusy[kind] = false;
    };
    setTimeout(step, 30);
  }

  // ================= الأذن الأونلاين =================
  function OnlineEar(h) {
    let alive = false, rec = null, timer = 0, quiet = 0, dog = 0, errors = 0, netErrors = 0, lastEvent = 0, interim = [];
    const stream = new C.ArStream();
    const split = s => String(s || '').trim().split(/\s+/).filter(Boolean);
    function push(finals, live, confs) {
      interim = live;
      stream.set(finals, live, confs);
      h.heard(!live.length);
      clearTimeout(quiet);
      if (live.length) quiet = setTimeout(() => { if (alive) h.heard(true); }, 1500); // سكت
    }
    function flushLive() { if (interim.length) { const l = interim; interim = []; stream.set(l, []); h.heard(true); } }
    function again(ms) { clearTimeout(timer); timer = setTimeout(() => { if (alive) begin(); }, ms); }
    function begin() {
      lastEvent = Date.now();
      if (nativeOk()) {
        window.onAndroidVoiceStart = function () { lastEvent = Date.now(); h.voice(true); };
        window.onAndroidVoiceResult = text => { if (!alive) return; lastEvent = Date.now(); errors = 0; push(split(text), []); };
        window.onAndroidVoiceError = code => {
          if (!alive) return; lastEvent = Date.now();
          if (code !== 'no-speech' && code !== 'aborted' && ++errors > 6) { h.fail('تعذّر التعرف على الصوت ⚠️'); return; }
          again(errors ? 900 : 300);
        };
        window.onAndroidVoiceEnd = () => { if (alive) again(150); };
        try { AndroidNative.startVoiceRecognition(); } catch (e) { h.fail('تعذّر تشغيل الميكروفون ⚠️'); }
        return;
      }
      const Ctor = webSR(), r = rec = new Ctor();
      r.lang = 'ar-SA'; r.continuous = true; r.interimResults = true; r.maxAlternatives = 1;
      const done = [];
      const mine = () => alive && rec === r;
      r.onstart = r.onaudiostart = () => { if (mine()) lastEvent = Date.now(); };
      r.onspeechstart = () => { if (mine()) h.voice(true); };
      r.onspeechend = () => { if (mine()) h.voice(false); };
      r.onresult = ev => {
        if (!mine()) return;
        lastEvent = Date.now(); errors = netErrors = 0; h.voice(true);
        const finals = [], live = [], confs = []; // confs: ثقة المتعرّف في كل كلمة نهائية (الحكم الدقيق بيحتاجها)
        for (let i = 0; i < ev.results.length; i++) {
          if (done[i]) continue;
          const res = ev.results[i];
          let text = ((res[0] && res[0].transcript) || '').trim();
          // كروم أندرويد ساعات بيرجّع النتيجة تراكمية (فيها اللي قبلها)
          const prev = i ? ((ev.results[i - 1][0] && ev.results[i - 1][0].transcript) || '').trim() : '';
          if (prev && (text + ' ').indexOf(prev + ' ') === 0) text = text.slice(prev.length).trim();
          if (res.isFinal) { done[i] = true; const toks = split(text), cf = res[0] && res[0].confidence; finals.push.apply(finals, toks); toks.forEach(() => confs.push(cf)); } else live.push.apply(live, split(text));
        }
        push(finals, live, confs);
      };
      r.onerror = ev => {
        if (!mine()) return;
        const e = ev && ev.error;
        if (e === 'no-speech' || e === 'aborted') return;
        if (e === 'not-allowed' || e === 'service-not-allowed') h.fail('محتاجين إذن الميكروفون 🎙️ — فعّله من إعدادات المتصفح');
        else if (e === 'language-not-supported') h.fail('التعرف على العربي مش متاح على الجهاز ده — جرّب الأوفلاين');
        else if (e === 'audio-capture') h.fail('مفيش ميكروفون متاح ⚠️');
        else if (e === 'network') { if (++netErrors >= 3) h.network(); }
        else if (++errors > 12) h.fail('تعذّر التعرف على الصوت ⚠️ — جرّب الأوفلاين');
      };
      // المتصفح بيقفل لوحده بعد سكوت — بنشغّله تاني على طول
      r.onend = () => { if (!mine()) return; rec = null; flushLive(); again(errors || netErrors ? Math.min(4000, 700 * (errors + netErrors)) : 90); };
      try { r.start(); } catch (e) { rec = null; if (++errors > 8) h.fail('تعذّر تشغيل الميكروفون ⚠️'); else again(500); }
    }
    return {
      kind: 'ar', stream,
      start() {
        alive = true;
        // أحيانًا التعرف بيقف من غير ما يبلّغ: لو مفيش أي حدث فترة طويلة بنعيده
        dog = setInterval(() => {
          if (!alive || Date.now() - lastEvent < 25000) return;
          lastEvent = Date.now();
          if (rec) { const r = rec; rec = null; try { r.abort(); } catch (e) {} } else if (nativeOk()) { try { AndroidNative.stopVoiceRecognition(); } catch (e) {} }
          flushLive(); again(200);
        }, 4000);
        begin();
      },
      stop() {
        alive = false; clearTimeout(timer); clearTimeout(quiet); clearInterval(dog);
        if (interim.length) { stream.set(interim, []); interim = []; }
        if (rec) { const r = rec; rec = null; try { r.abort(); } catch (e) {} }
        else if (nativeOk()) { try { AndroidNative.stopVoiceRecognition(); } catch (e) {} }
      },
      now: () => 0,
      flush() { const n = stream.done.length + stream.live.length; if (n) stream.consume(n - 1); },
      text: () => stream.words(5).join(' ')
    };
  }

  // ================= الأذن الأوفلاين =================
  let worker = null, workerReady = null, workerIdle = 0, jobId = 0;
  const jobs = new Map();
  function killWorker() {
    if (worker) { try { worker.terminate(); } catch (e) {} }
    worker = null; workerReady = null;
    jobs.forEach(j => j.reject(new Error('stopped'))); jobs.clear();
  }
  function ask(msg, transfer) {
    return new Promise((resolve, reject) => { const id = ++jobId; jobs.set(id, { resolve, reject }); worker.postMessage(Object.assign({ id }, msg), transfer || []); });
  }
  function warmWorker() {
    clearTimeout(workerIdle);
    if (workerReady) return workerReady;
    worker = new Worker(BASE + 'tasmee-worker.js', { type: 'module' });
    worker.onmessage = ev => {
      const m = ev.data, j = jobs.get(m.id);
      if (!j) return;
      jobs.delete(m.id);
      if (m.type === 'error') j.reject(new Error(m.message)); else j.resolve(m);
    };
    worker.onerror = e => { console.warn('tasmee worker', e && e.message); killWorker(); };
    workerReady = ask({ type: 'load' }).catch(e => { killWorker(); throw e; });
    return workerReady;
  }
  const restWorker = () => { clearTimeout(workerIdle); workerIdle = setTimeout(() => { if (!T || T.engine !== 'offline') killWorker(); }, 240000); };

  let audioCtx = null;
  // لازم يتعمل جوه ضغطة المستخدم (سياسة المتصفح)
  function prepareAudio() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!audioCtx || audioCtx.state === 'closed') {
      try { audioCtx = new AC({ sampleRate: 16000 }); } catch (e) { audioCtx = new AC(); }
    }
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function OfflineEar(h) {
    const SR = 16000, CAP = SR * 12;
    const ring = new Float32Array(CAP), stream = new C.PhStream();
    let total = 0, alive = false, media = null, src = null, proc = null, mute = null, timer = 0, ready = false, busy = false;
    let prevEnd = 0, first = true, floor = 0.004, silentRuns = 0, lastData = 0, restarts = 0, fails = 0, frac = 0;

    function write(input, rate) {
      if (rate === SR) { for (let i = 0; i < input.length; i++) ring[total++ % CAP] = input[i]; return; }
      // تحويل لـ16 ألف بمتوسط العينات
      const step = rate / SR;
      let pos = frac;
      for (; pos + step <= input.length; pos += step) {
        const a = Math.floor(pos), b = Math.max(a + 1, Math.floor(pos + step));
        let s = 0; for (let k = a; k < b; k++) s += input[k];
        ring[total++ % CAP] = s / (b - a);
      }
      frac = Math.max(0, pos - input.length);
    }
    function slice(a, b) { const out = new Float32Array(b - a); for (let i = a; i < b; i++) out[i - a] = ring[i % CAP]; return out; }
    function rms(x) { let s = 0; for (let i = 0; i < x.length; i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, x.length)); }
    function loudest(x) { let m = 0; for (let i = 0; i < x.length; i += 1600) m = Math.max(m, rms(x.subarray(i, Math.min(x.length, i + 1600)))); return m; }

    function closeMic() {
      if (proc) { proc.onaudioprocess = null; try { proc.disconnect(); } catch (e) {} }
      if (src) { try { src.disconnect(); } catch (e) {} }
      if (mute) { try { mute.disconnect(); } catch (e) {} }
      if (media) media.getTracks().forEach(t => { t.onended = null; t.stop(); });
      proc = src = mute = media = null;
    }
    async function openMic() {
      const m = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: true } });
      if (!alive) { m.getTracks().forEach(t => t.stop()); return; }
      media = m;
      const ctx = prepareAudio();
      try { src = ctx.createMediaStreamSource(media); }
      catch (e) { // متصفحات مبتقبلش معدّل غير معدّل الجهاز
        const AC = window.AudioContext || window.webkitAudioContext;
        try { ctx.close(); } catch (x) {}
        audioCtx = new AC(); src = audioCtx.createMediaStreamSource(media);
      }
      const c = audioCtx;
      proc = c.createScriptProcessor(2048, 1, 1);
      proc.onaudioprocess = ev => { lastData = Date.now(); write(ev.inputBuffer.getChannelData(0), c.sampleRate); };
      mute = c.createGain(); mute.gain.value = 0;
      src.connect(proc); proc.connect(mute); mute.connect(c.destination);
      media.getTracks().forEach(t => { t.onended = () => { if (alive) reopen(); }; });
      lastData = Date.now();
      if (c.state === 'suspended') {
        c.resume().catch(() => {});
        setTimeout(() => {
          if (!alive || c.state !== 'suspended') return;
          h.status('المس الشاشة لتشغيل الميكروفون');
          document.addEventListener('pointerdown', () => c.resume(), { once: true, capture: true });
        }, 700);
      }
    }
    function reopen() {
      if (++restarts > 6) { h.fail('الميكروفون وقف — اضغط ▶ عشان يكمّل'); return; }
      closeMic(); lastData = Date.now();
      openMic().catch(() => { if (alive) h.fail('الميكروفون مش متاح ⚠️'); });
    }
    function tick() {
      if (!alive) return;
      if (media && audioCtx && audioCtx.state === 'running' && Date.now() - lastData > 4000) reopen();
      else if (audioCtx && audioCtx.state !== 'running' && audioCtx.state !== 'closed') audioCtx.resume().catch(() => {});
      if (!busy && ready && total - prevEnd >= SR * 0.3 && total >= SR * 0.9) pass();
      timer = setTimeout(tick, 80);
    }
    async function pass() {
      busy = true;
      const end = total, sec = end / SR;
      const fresh = slice(Math.max(prevEnd, end - CAP), end), tail = slice(Math.max(0, end - SR), end);
      const level = rms(tail);
      floor = level < floor ? level : floor + (level - floor) * 0.01;
      const thr = Math.min(0.025, Math.max(0.01, floor * 2.5));
      const silent = loudest(fresh) < Math.min(0.012, Math.max(0.004, floor * 1.8));
      silentRuns = silent ? silentRuns + 1 : 0;
      h.voice(level >= thr);
      const settled = () => level < thr && sec - stream.lastT() > 0.9;
      try {
        if (silentRuns > 3) { // سكوت متواصل: مفيش داعي نشغّل النموذج (بطارية)
          prevEnd = end; h.heard(settled(), sec);
        } else {
          // نافذة الصوت: الجديد + جزء من اللي فات (للسياق). الأجهزة البطيئة نافذتها بتطول عشان مفيش كلام يضيع
          const win = Math.min(7, Math.max(2, sec - prevEnd / SR + 1.9));
          const a = Math.max(0, end - Math.round(win * SR), end - CAP), audio = slice(a, end);
          prevEnd = end;
          await warmWorker();
          if (!alive) return;
          const r = await ask({ type: 'run', audio }, [audio.buffer]);
          if (!alive) return;
          fails = 0;
          stream.feed(r.script, r.times, a / SR, first, r.probs); first = false;
          h.heard(settled(), sec);
        }
      } catch (e) {
        console.warn('tasmee pass', e);
        if (alive && ++fails > 4) h.fail('تعذّر تشغيل نموذج التسميع على الجهاز ⚠️');
      }
      busy = false;
    }
    return {
      kind: 'ph', stream,
      async start() {
        alive = true;
        try { await openMic(); }
        catch (e) {
          if (alive) h.fail(e && /NotAllowed|Security|Permission/i.test(e.name) ? 'محتاجين إذن الميكروفون 🎙️ — فعّله من إعدادات المتصفح' : 'مفيش ميكروفون متاح ⚠️');
          return;
        }
        if (!alive) return;
        h.status('بجهّز السمع…');
        tick(); // المايك بيسجّل من دلوقتي، فمفيش كلام بيضيع وإحنا بنجهّز
        try { await warmWorker(); } catch (e) { console.warn('tasmee load', e); if (alive) h.fail('ملفات الأوفلاين مش شغالة — اتأكد من التحميل وحاول تاني'); return; }
        if (!alive) return;
        ready = true; h.status('');
      },
      stop() { alive = false; clearTimeout(timer); closeMic(); restWorker(); },
      now: () => total / SR,
      flush() { const t = stream.lastT(); if (t >= 0) stream.consume(t); },
      text: () => ''
    };
  }

  // ================= الجلسة =================
  let T = null, sid = 0, starting = false;

  function startPoint() {
    // أول آية قدامك على الشاشة (أو أول السورة لو انت فوق)
    const wrap = $('quranAyahsWrap');
    const row = (wrap && wrap.getBoundingClientRect().top > 0) ? null : quranRowAtLine(0.3);
    return row ? Number(row.dataset.n) : quranCurrentSurah.ayahs[0].numberInSurah;
  }
  // كلمة للعرض بخط الواجهة (من غير تشكيل) · وبخط المصحف (بنفس تطبيع الكروت)
  const plain = w => String(w).replace(/ـٰ|ٰ/g, '').replace(/ٱ/g, 'ا').replace(/[\u0610-\u061A\u064B-\u065F\u06D6-\u06ED\u08D0-\u08FF\u0640]/g, '');
  const mushaf = w => typeof quranNormalizeTanweenForFont === 'function' ? quranNormalizeTanweenForFont(w) : w;
  const surahName = s => String((QURAN_OFFLINE_DATA[String(s)] || {}).name || s).replace(/^\s*سُ?ورَ?ةُ?\s+/, '');

  // opt: { from: آية البداية, drill: {n, of} لو ده تدريب من «غلطاتي» }
  async function begin(engine, paused, opt) {
    if (T || !quranCurrentSurah) return;
    const surah = quranCurrentSurah.number, from = (opt && opt.from) || startPoint();
    quranAutoStop();
    if (quranPlayingAyah != null) quranStopAudio();
    if (typeof quranExitNextSurahMode === 'function') quranExitNextSurahMode();
    const me = ++sid;
    T = { id: me, engine, mode: prefMode, surah, words: qtBuildWords(surah, quranCurrentSurah.ayahs), from,
      S: null, ear: null, paused: !!paused, peek: false, switching: false, loading: true, wasHidden: quranHideOn,
      log: [], carry: new Map(), drill: opt && opt.drill ? Object.assign({ ay: from, done: false }, opt.drill) : null,
      voice: false, note: '', watch: 0, lock: null, userScroll: 0, ended: false };
    quranTest = T;
    quranHideOn = true;
    qHide.shown.clear(); qHide.marks.clear(); qHide.next = null;
    quranHideRefresh();
    sync(); paint(); follow(true);
    T.watch = setInterval(watch, 400);
    try { await setEngineFor(T, engine); }
    catch (e) { console.warn(e); if (T && T.id === me) { stop(false); showToast('تعذّر تجهيز التسميع ⚠️'); } return; }
    if (!T || T.id !== me) return;
    T.loading = false;
    sync(); paint();
    if (!T.paused) listen();
  }
  // يجهّز المتتبّع لمحرك معيّن (ولو فيه تقدّم قديم بينقله)
  async function setEngineFor(t, engine) {
    const kind = engine === 'offline' ? 'ph' : 'ar';
    if (kind === 'ph') await loadRefs();
    if (T !== t) return;
    const old = t.S && t.S.tr;
    const ref = buildRef(kind, t.surah, t.words);
    const start = Math.max(0, t.words.findIndex(w => w.ayah >= t.from));
    const S = new C.Session({ surah: t.surah, ref, mode: t.mode, start, strict: weakLevel(), locator: () => LOC[kind] });
    if (old) {
      const tr = S.tr;
      tr.st.set(old.st); tr.ever = old.ever; tr.hinted = old.hinted; tr.p = old.p; tr.cursor = old.cursor; tr.locked = old.locked;
      tr.why = old.why; // نوع كل غلطة اتسجّلت قبل التبديل (مراجعة الكلمات القديمة مش بتتكرر: الإثبات مرتبط بصوت المحرك القديم)
    }
    t.S = S; t.engine = engine;
    buildLocator(kind);
  }
  function handlers(t, getEar) {
    const live = () => T === t && t.ear === getEar() && !t.paused;
    return {
      heard(settled, now) { if (live()) onHeard(settled, now); },
      voice(on) { if (live() && t.voice !== on) { t.voice = on; const b = $('qtestBar'); if (b) b.classList.toggle('voice', on); } },
      status(msg) { if (live()) { t.note = msg; status(); } },
      fail(msg) { if (live()) { pause(true); T.note = msg; status(); showToast(msg); } },
      network() {
        if (!live()) return;
        packReady().then(ok => {
          if (!live()) return;
          if (ok && offlineSupported()) { showToast('النت ضعيف — حوّلت للأوفلاين'); switchEngine('offline'); }
          else { pause(true); t.note = 'الأونلاين محتاج نت'; status(); showToast('التسميع الأونلاين محتاج نت — اتأكد من الاتصال'); }
        });
      }
    };
  }
  function listen() {
    const t = T;
    if (!t || t.loading || document.hidden) return;
    if (t.ear) t.ear.stop();
    let ear;
    const h = handlers(t, () => ear);
    ear = t.ear = t.engine === 'offline' ? OfflineEar(h) : OnlineEar(h);
    t.note = ''; t.voice = false;
    status();
    ear.start();
    wake(true);
  }
  function micOff() {
    const t = T;
    if (!t) return;
    if (t.ear) { t.ear.stop(); t.ear = null; }
    t.voice = false;
    const b = $('qtestBar'); if (b) b.classList.remove('voice');
    wake(false);
  }
  async function wake(on) {
    const t = T;
    if (!t) return;
    try {
      if (on && !t.lock && navigator.wakeLock) { const l = await navigator.wakeLock.request('screen'); if (T !== t || t.paused) l.release(); else { t.lock = l; l.addEventListener('release', () => { if (t.lock === l) t.lock = null; }); } }
      else if (!on && t.lock) { const l = t.lock; t.lock = null; l.release(); }
    } catch (e) {}
  }
  function watch() {
    const t = T;
    if (!t || t.switching) return;
    const w = $('quranAyahsWrap');
    if (!w || w.offsetParent === null || !quranCurrentSurah || quranCurrentSurah.number !== t.surah || quranPlayingAyah != null) stop(false);
  }

  function onHeard(settled, now) {
    const t = T;
    if (!t || t.switching || !t.S || !t.ear) { status(); return; }
    const ear = t.ear;
    let r = t.S.feed(ear.stream, now === undefined ? ear.now() : now, settled);
    if (r.ev === 'switch') { switchSurah(r); return; }
    if (r.ev === 'relocate') {
      const out = t.S.land(r, ear.stream, ear.now());
      showToast('↪ آية ' + ar(r.ay));
      after(out); return;
    }
    after(r);
  }
  function after(r) {
    const t = T;
    if (!t) return;
    const moved = r.moved || (r.changed && r.changed.length);
    if (moved) { t.note = ''; paint(); follow(); }
    if (r.changed && r.changed.some(i => t.S.tr.st[i] === C.RED) && navigator.vibrate) { try { navigator.vibrate(45); } catch (e) {} }
    if (r.ev === 'end' && !t.ended && !t.drill) { t.ended = true; showToast('🌟 ما شاء الله، خلصت ' + 'سورة ' + surahName(t.surah) + ' — اضغط ✕ للنتيجة'); }
    drillCheck();
    status();
  }
  // اللي اتقرا في سورة (قبل ما ننقل منها أو نقفل): الكلمات الصح، والغلط بنوعه، والآيات النضيفة.
  // t.carry: كلمات اتغلط فيها قبل ما المستخدم يرجع لآية أقدم (restart بيمسح سجل المتتبّع بس الغلطة حصلت)
  function snapshot() {
    const t = T, tr = t && t.S && t.S.tr;
    if (!tr) return null;
    const W = weak(), carry = t.carry || new Map();
    let ok = 0;
    const bad = [], clean = [], ays = new Map();
    for (let i = 0; i < t.words.length; i++) {
      const w = t.words[i], v = tr.st[i], c = carry.get(i);
      if (v === C.NONE && !c) continue;
      let a = ays.get(w.ayah); if (!a) ays.set(w.ayah, a = { bad: false });
      const ever = tr.ever.has(i) || !!(c && c.ever), hint = tr.hinted.has(i) || !!(c && c.hint);
      if (ever || hint) {
        a.bad = true;
        bad.push({ ay: w.ayah, wi: w.wi, raw: w.raw, ever, hint, kind: ever ? (tr.why.get(i) || (c && c.kind) || 'wrong') : 'hint' });
      } else if (v === C.OK || (c && c.ok)) {
        ok++;
        if (W && W.has(t.surah, w.ayah, w.wi)) clean.push({ ay: w.ayah, wi: w.wi });
      }
    }
    if (!ok && !bad.length) return null;
    let badAyahs = 0; ays.forEach(a => { if (a.bad) badAyahs++; });
    return { surah: t.surah, ok, bad, clean, ayahs: ays.size, badAyahs };
  }
  // بيحفظ غلطات الجلسة في ذاكرة «غلطاتي»؛ بيرجّع ملخص (اتضاف/اتقنت/رجعت…) للتقرير
  function recordWeak(t, log) {
    const W = weak();
    if (!W || !log.length) return null;
    const d = { t: Date.now(), engine: t.engine, mode: t.mode, drill: !!t.drill, surahs: [], words: 0, ok: 0, mistakes: [], hints: [], clean: [], ayahs: 0, badAyahs: 0 };
    log.forEach(x => {
      d.surahs.push(x.surah); d.ok += x.ok; d.words += x.ok + x.bad.length; d.ayahs += x.ayahs; d.badAyahs += x.badAyahs;
      x.bad.forEach(b => { (b.ever ? d.mistakes : d.hints).push({ s: x.surah, a: b.ay, w: b.wi, raw: b.raw, kind: b.kind }); });
      x.clean.forEach(c => d.clean.push({ s: x.surah, a: c.ay, w: c.wi }));
    });
    try { return W.record(d); } catch (e) { console.warn('weak record', e); return null; }
  }
  async function switchSurah(r) {
    const t = T;
    t.switching = true;
    const snap = snapshot();
    // فتح السورة بيقفل أدوات القراءة؛ stop() بيتجاهل ده طول ما switching شغال
    try { await openSurah(r.surah, r.ay); } catch (e) {}
    if (T !== t) return;
    if (!quranCurrentSurah || quranCurrentSurah.number !== r.surah) { t.switching = false; stop(false); return; }
    if (snap) t.log.push(snap);
    t.carry = new Map(); // فهارس الكلمات خاصة بالسورة القديمة
    t.surah = r.surah; t.from = r.ay; t.ended = false; t.note = '';
    t.words = qtBuildWords(r.surah, quranCurrentSurah.ayahs);
    const ear = t.ear, stream = ear ? ear.stream : (t.S.tr.ref.kind === 'ph' ? new C.PhStream() : new C.ArStream());
    const out = t.S.land(r, stream, ear ? ear.now() : 0, buildRef(t.S.tr.ref.kind, r.surah, t.words));
    quranHideOn = true;
    qHide.shown.clear(); qHide.marks.clear();
    quranHideRefresh();
    t.switching = false;
    showToast('📖 سورة ' + surahName(r.surah) + ' — آية ' + ar(r.ay));
    sync(); paint(); follow(true);
    after(out);
    if (T === t && t.ear && !t.paused) onHeard(false);
  }

  // ---------- الرسم على الكروت ----------
  function paint() {
    const t = T;
    if (!t) return;
    qHide.shown.clear(); qHide.marks.clear(); qHide.next = null;
    const tr = t.S && t.S.tr;
    if (tr) {
      const total = new Map(), got = new Map();
      for (let i = 0; i < t.words.length; i++) {
        const w = t.words[i], v = tr.st[i];
        total.set(w.ayah, (total.get(w.ayah) || 0) + 1);
        if (v === C.OK || v === C.FIXED || v === C.HINT) {
          let s = qHide.shown.get(w.ayah); if (!s) qHide.shown.set(w.ayah, s = new Set());
          s.add(w.wi); got.set(w.ayah, (got.get(w.ayah) || 0) + 1);
        }
        const mark = v === C.RED ? 'red' : v === C.FIXED ? 'fix' : v === C.HINT ? 'hint' : null;
        if (mark) { let m = qHide.marks.get(w.ayah); if (!m) qHide.marks.set(w.ayah, m = new Map()); m.set(w.wi, mark); }
      }
      got.forEach((n, ay) => { if (n === total.get(ay)) qHide.shown.set(ay, Infinity); });
      const cur = t.words[tr.p];
      if (cur) { qHide.cur = cur.ayah; if (t.mode === 'train') qHide.next = cur.ayah + ':' + cur.wi; }
      else qHide.cur = null;
    } else qHide.cur = t.from;
    quranHideRefresh();
    ruleChip();
  }
  // الصفحة بتمشي ورا مكانك (إلا لو انت لسه مقلّب بإيدك)
  function follow(force) {
    const t = T;
    if (!t || (!force && Date.now() - t.userScroll < 3500)) return;
    const tr = t.S && t.S.tr;
    const w = tr ? t.words[Math.min(tr.p, t.words.length - 1)] : t.words.find(x => x.ayah >= t.from);
    if (!w) return;
    const card = quranVGetCard(w.ayah);
    if (!card) return;
    quranHidePaint(card);
    const el = (t.mode === 'train' && card.querySelector('.qw[data-wi="' + w.wi + '"]')) || card;
    const r = el.getBoundingClientRect(), vh = window.innerHeight;
    const low = el === card ? Math.min(r.bottom, r.top + vh * 0.3) : r.bottom;
    if (r.top < vh * 0.1 || low > vh * 0.66) window.scrollBy({ top: r.top - vh * 0.28, behavior: force ? 'auto' : 'smooth' });
  }
  const userScrolled = () => { if (T) T.userScroll = Date.now(); };
  window.addEventListener('touchmove', userScrolled, { passive: true });
  window.addEventListener('wheel', userScrolled, { passive: true });

  // ---------- حكم الكلمة الجاية (تدريب بس) ----------
  function ruleChip() {
    const chip = $('qruleChip');
    if (!chip) return;
    const t = T, tr = t && t.S && t.S.tr;
    let txt = '';
    const w = tr && t.mode === 'train' && tr.locked ? t.words[tr.p] : null;
    const card = w && $('quranAyah-' + w.ayah);
    const el = card && card.querySelector('.qw[data-wi="' + w.wi + '"]');
    if (el) {
      const set = new Set();
      const add = n => { (String(n.className || '').match(/tw-[a-z-]+/g) || []).forEach(c => set.add(c)); };
      add(el); el.querySelectorAll('*').forEach(add);
      const name = k => { const x = document.querySelector('.qtl-item[data-k="' + k + '"] span'); return x ? x.textContent.trim() : null; };
      txt = Array.from(set).map(name).filter(Boolean).slice(0, 2).map(n => (/مد/.test(n) ? 'مُدّ — ' : (/غنة|إخفاء|إقلاب/.test(n) ? 'غُنّ — ' : '')) + n).join(' + ');
    }
    chip.textContent = txt ? 'الجاي: ' + txt : '';
    chip.classList.toggle('show', !!txt);
  }

  // ---------- شريط التسميع ----------
  function status() {
    const t = T, el = $('qtestStatus');
    if (!t || !el) return;
    let text = '';
    if (t.note) text = t.note;
    else if (t.loading) text = 'بجهّز…';
    else if (t.paused) text = 'اضغط 🎙️ وابدأ القراءة';
    else {
      const tr = t.S.tr;
      const open = tr.st.indexOf(C.RED, Math.max(0, tr.p - 12)) >= 0; // فيه كلمة حمرا: منكتبش اللي اتقال عشان متتكشفش
      if (t.engine === 'online' && t.mode === 'train' && !open && t.ear) text = t.ear.text();
      if (!text) { // الكلمات اللي اتكتبت
        const out = [];
        for (let i = Math.min(tr.p, t.words.length) - 1; i >= 0 && out.length < 5; i--) { const v = tr.st[i]; if (v === C.OK || v === C.FIXED) out.unshift(plain(t.words[i].raw)); else if (v === C.RED) out.unshift('▢'); else break; }
        text = out.join(' ');
      }
      if (!text) text = t.drill ? '🎯 تدريب ' + ar(t.drill.n) + ' من ' + ar(t.drill.of) + ' — اقرأ الآية من أولها' : 'سامعك… اقرأ';
    }
    if (el.textContent !== text) el.textContent = text;
  }
  function sync() {
    const t = T, bar = $('qtestBar');
    document.body.classList.toggle('qt-on', !!t);
    if (bar) {
      bar.classList.toggle('show', !!t);
      if (t) {
        bar.classList.toggle('paused', t.paused);
        bar.classList.toggle('exam', t.mode === 'test');
        bar.dataset.engine = t.engine;
        $('qtestEng').textContent = NAME[t.engine];
        bar.querySelectorAll('[data-m]').forEach(b => { b.classList.toggle('on', b.dataset.m === t.mode); b.setAttribute('aria-pressed', b.dataset.m === t.mode); });
        const play = $('qtestPlay');
        play.classList.toggle('mic', t.paused);
        play.setAttribute('aria-label', t.paused ? 'تشغيل الميكروفون' : 'إيقاف الميكروفون مؤقتًا');
        const eye = $('qtestEye');
        eye.classList.toggle('on', t.peek);
        eye.setAttribute('aria-pressed', t.peek);
      } else { const chip = $('qruleChip'); if (chip) chip.classList.remove('show'); }
    }
    quranFabSync();
    status();
  }
  function fabSync() {
    const b = $('qfabMicBtn');
    if (b) {
      const e = T ? T.engine : prefEngine;
      b.dataset.engine = e;
      $('qfabMicEng').textContent = NAME[e];
    }
    const mode = T ? T.mode : prefMode;
    document.querySelectorAll('#qfabModes [data-m]').forEach(x => x.classList.toggle('on', x.dataset.m === mode));
  }

  // ---------- الأوامر ----------
  async function toggle() {
    quranFabClose();
    if (T) { if (T.paused && !T.loading) resume(); else stop(true); return; }
    start(prefEngine, false);
  }
  async function start(engine, paused, opt) {
    if (starting || T || !quranCurrentSurah) return;
    starting = true;
    try {
      const surah = quranCurrentSurah.number;
      if (engine === 'offline') {
        if (!offlineSupported()) { showToast('المتصفح ده مش بيدعم التسميع الأوفلاين — حدّثه أو استخدم الأونلاين'); return; }
        if (!paused && packState === true) prepareAudio();
        if (!paused && !(await packReady())) { openDownload(() => { if (quranCurrentSurah && quranCurrentSurah.number === surah) start('offline', false, opt); }); return; }
      } else {
        const offlineHere = offlineSupported() && (await packReady());
        if (!onlineSupported()) {
          if (offlineSupported()) { showToast('المتصفح ده مفيهوش تعرّف أونلاين — هنستخدم الأوفلاين'); starting = false; setEngine('offline'); return start('offline', paused, opt); }
          showToast('المتصفح ده مش بيدعم التعرف على الصوت — جرّب Chrome 🎙️'); return;
        }
        if (!paused && navigator.onLine === false) {
          if (offlineHere) { showToast('مفيش نت — شغّلت التسميع الأوفلاين'); engine = 'offline'; }
          else { showToast('التسميع الأونلاين محتاج نت. الأوفلاين لازم يتحمّل مرة وإنت متصل'); return; }
        }
      }
      if (!paused && !(await androidMic(engine))) return;
      if (!quranCurrentSurah || quranCurrentSurah.number !== surah) return;
      await begin(engine, paused, opt);
    } finally { starting = false; }
  }
  // تدريب من «غلطاتي»: يبدأ التسميع من أول آية معيّنة (opt.drill = { n, of })
  function startAt(ay, opt) { return start(prefEngine, false, { from: ay, drill: opt && opt.drill }); }
  function androidMic() {
    const A = window.AndroidNative;
    if (!A || typeof A.hasMicPermission !== 'function' || A.hasMicPermission()) return Promise.resolve(true);
    return new Promise(res => {
      window.onAndroidMicPermissionResult = ok => { if (!ok) showToast('محتاجين إذن الميكروفون عشان تسمّع 🎙️⚠️'); res(!!ok); };
      A.requestMicPermission();
    });
  }
  function pause(force) {
    const t = T;
    if (!t) return;
    if (!t.paused || force) { t.paused = true; micOff(); sync(); return; }
    resume();
  }
  async function resume() {
    const t = T;
    if (!t || starting || t.loading) return;
    starting = true;
    try {
      let engine = t.engine;
      if (engine === 'offline') {
        if (packState === true) prepareAudio();
        if (!(await packReady())) { openDownload(() => { if (T === t) resume(); }); return; }
      } else if (navigator.onLine === false) {
        if (offlineSupported() && (await packReady())) { showToast('مفيش نت — شغّلت التسميع الأوفلاين'); await setEngineFor(t, 'offline'); }
        else { showToast('التسميع الأونلاين محتاج نت'); return; }
      }
      if (!(await androidMic()) || T !== t) return;
      t.paused = false; t.note = ''; if (t.S && t.S.unseal) t.S.unseal();
      sync(); listen();
    } finally { starting = false; }
  }
  async function switchEngine(engine) {
    const t = T;
    setEngine(engine);
    if (!t || t.engine === engine || t.loading) return;
    if (engine === 'offline' && !(await packReady())) {
      pause(true);
      openDownload(() => { if (T === t) switchEngine('offline').then(() => { if (T === t && t.paused) resume(); }); });
      return;
    }
    if (engine === 'online' && !onlineSupported()) { showToast('المتصفح ده مفيهوش تعرّف أونلاين'); setEngine('offline'); return; }
    const was = t.paused;
    micOff(); t.loading = true; sync();
    try { await setEngineFor(t, engine); } catch (e) { console.warn(e); showToast('تعذّر التبديل ⚠️'); }
    if (T !== t) return;
    t.loading = false; t.note = '';
    sync(); paint();
    if (!was) listen();
  }
  function setMode(m) {
    prefMode = m === 'test' ? 'test' : 'train';
    lsSet('tasmeeMode', prefMode);
    const t = T;
    if (!t) { sync(); return; }
    t.mode = prefMode; t.peek = false;
    if (t.S) t.S.tr.mode = prefMode;
    sync(); paint();
    setTimeout(() => { if (T === t) follow(true); }, 60);
  }
  // من القايمة: لو مفيش تسميع شغال بنفتح العرض بالوضع المختار والمايك واقف
  function pickMode(m) {
    quranFabClose();
    setMode(m);
    if (!T) start(prefEngine, true);
  }
  function eye() {
    const t = T;
    if (!t) return;
    if (t.mode === 'test') { showToast('في الاختبار الآيات مبتظهرش'); return; }
    t.peek = !t.peek;
    quranHideRefresh(); sync();
  }
  // تلميح: يكشف الكلمة (الحمرا القريبة، أو اللي عليها الدور)
  function hint(at) {
    const t = T;
    if (!t || !t.S) return;
    const i = t.S.tr.hint(at);
    if (i < 0) return;
    if (t.ear) t.ear.flush(); // الكلمة المكشوفة خلاص، المقارنة تبدأ من بعدها
    t.note = '';
    paint(); follow(true); status();
  }
  // يبدأ (أو يعيد) من آية معيّنة
  function jump(n) {
    const t = T;
    if (!t || !t.S) return;
    const i = t.words.findIndex(w => w.ayah >= n);
    if (i < 0) return;
    t.from = n; t.ended = false; t.note = '';
    // restart بيمسح سجل الكلمات من هنا لقدّام، فنحفظ الغلطات اللي حصلت فعلًا قبل المسح
    const tr = t.S.tr, carry = t.carry || (t.carry = new Map());
    for (let k = i; k < t.words.length; k++) {
      const e = tr.ever.has(k), h = tr.hinted.has(k), good = !e && !h && tr.st[k] === C.OK;
      if (!e && !h && !good) continue;
      const c = carry.get(k) || { ever: false, hint: false, ok: false, kind: null };
      c.ever = c.ever || e; c.hint = c.hint || h; c.ok = c.ok || good; // الصح كمان بيتحفظ، عشان معدّل الغلط ما يتحسبش على غلطات من غير كلماتها الصح
      if (e && !c.kind) c.kind = tr.why.get(k) || 'wrong';
      carry.set(k, c);
    }
    tr.restart(i);
    t.S.pending = null;
    if (t.ear) t.ear.flush();
    paint(); status();
  }
  function stop(showResult) {
    const t = T;
    if (!t) return;
    // قفل أدوات القراءة اللي بيحصل أثناء فتح سورة جديدة مش إيقاف من المستخدم
    if (t.switching && !showResult) return;
    const last = snapshot();
    if (t.drill && !t.drill.handoff && weak()) weak().practiceEnd(); // وقف التدريب من إيده
    micOff();
    clearInterval(t.watch);
    T = null; quranTest = null;
    // الكلمات اللي اتغلط فيها بتفضل متعلّمة بعد ما يقفل
    const marks = new Map();
    qHide.marks.forEach((m, ay) => marks.set(ay, new Map(Array.from(m, ([wi, k]) => [wi, k === 'red' ? 'fix' : k]))));
    quranHideOn = t.wasHidden;
    qHide.next = null; qHide.cur = null;
    qHide.shown.clear(); qHide.marks.clear();
    if (!quranHideOn && quranCurrentSurah && quranCurrentSurah.number === t.surah) marks.forEach((m, ay) => qHide.marks.set(ay, m));
    quranHideRefresh();
    sync();
    // الحفظ في «غلطاتي» بيحصل في أي إيقاف (مش بس لما بنعرض النتيجة)
    const log = t.log.concat(last ? [last] : []);
    const rec = recordWeak(t, log);
    if (showResult && log.length) report(log, rec);
    setTimeout(quranCheckSurahEndReached, 60);
  }
  document.addEventListener('visibilitychange', () => {
    if (!T || T.paused) return;
    if (document.hidden) micOff(); else listen();
  });
  // لمس المربع الأحمر = تلميح (قبل ما كارت الآية ياخد اللمسة)
  document.addEventListener('click', e => {
    if (!T || !e.target.closest) return;
    const w = e.target.closest('#quranAyahsWrap .qw.qw-red');
    if (!w) return;
    const card = w.closest('.quran-ayah-card');
    const ay = card && Number(card.id.replace('quranAyah-', ''));
    const i = T.words.findIndex(x => x.ayah === ay && x.wi === Number(w.dataset.wi));
    if (i < 0) return;
    e.preventDefault(); e.stopPropagation();
    hint(i);
  }, true);

  // ================= النوافذ =================
  function modal(html) {
    document.querySelectorAll('.qtm').forEach(x => x.remove());
    const m = document.createElement('div');
    m.className = 'qtm';
    m.innerHTML = '<div class="qtm-box" role="dialog" aria-modal="true">' + html + '</div>';
    document.body.appendChild(m);
    return m;
  }
  const mb = n => ar((n / 1e6).toFixed(1)).replace('.', '٫');
  let dlAbort = null;
  function openDownload(done) {
    quranFabClose();
    const m = modal(
      '<div class="qtm-ic offline"><svg viewBox="0 0 24 24"><path d="M12 3v11"/><path d="M7 10l5 5 5-5"/><path d="M5 20h14"/></svg></div>' +
      '<h3>تسميع بدون إنترنت</h3>' +
      '<p class="qtm-sub">هيتحمّل مرة واحدة بس (حوالي ' + ar(Math.round(TOTAL / 1e6)) + ' ميجا) وبعدها يشتغل من غير نت، وصوتك مبيخرجش من جهازك.</p>' +
      '<div class="qtm-prog" hidden><div class="qtm-track"><i></i></div><div class="qtm-nums"><b class="qtm-pct">٠٪</b><span class="qtm-mb"></span></div></div>' +
      '<p class="qtm-err" hidden></p>' +
      '<div class="qtm-btns"><button class="qtm-go">تحميل</button><button class="qtm-no">إلغاء</button></div>');
    const q = s => m.querySelector(s);
    const close = () => { if (dlAbort) { dlAbort.abort(); dlAbort = null; } m.remove(); };
    q('.qtm-no').onclick = close;
    m.addEventListener('click', e => { if (e.target === m && !dlAbort) close(); });
    q('.qtm-go').onclick = async () => {
      if (dlAbort) return;
      if (navigator.onLine === false) { q('.qtm-err').hidden = false; q('.qtm-err').textContent = 'محتاج نت للتحميل أول مرة بس'; return; }
      prepareAudio();
      const ctl = dlAbort = new AbortController();
      q('.qtm-err').hidden = true; q('.qtm-go').hidden = true; q('.qtm-prog').hidden = false;
      try {
        await download((got, all) => {
          const p = Math.min(100, Math.floor(got / all * 100));
          q('.qtm-track i').style.width = p + '%';
          q('.qtm-pct').textContent = ar(p) + '٪';
          q('.qtm-mb').textContent = mb(got) + ' من ' + mb(all) + ' ميجا';
        }, ctl.signal);
        if (dlAbort !== ctl) return;
        dlAbort = null;
        m.classList.add('done');
        q('h3').textContent = 'التحميل خلص ✓';
        q('.qtm-sub').textContent = 'التسميع الأوفلاين جاهز على جهازك.';
        q('.qtm-btns').hidden = true;
        setTimeout(() => { if (m.isConnected) { m.remove(); done && done(); } }, 900);
      } catch (e) {
        if (ctl.signal.aborted) return;
        console.warn('tasmee download', e);
        dlAbort = null;
        q('.qtm-err').hidden = false;
        q('.qtm-err').textContent = e && e.name === 'QuotaExceededError' ? 'مفيش مساحة كفاية على الجهاز' : 'التحميل وقف — اتأكد من النت وحاول تاني (هيكمّل من مكانه)';
        q('.qtm-go').hidden = false; q('.qtm-go').textContent = 'حاول تاني';
      }
    };
  }
  // ---------- تدريب آية (من «غلطاتي») ----------
  // لما القارئ يعدّي آخر كلمة في آية التدريب: نقفل الميكروفون ونعرض النتيجة
  function drillCheck() {
    const t = T, d = t && t.drill;
    if (!d || d.done || !t.S || t.switching) return;
    let last = -1;
    for (let i = t.words.length - 1; i >= 0; i--) if (t.words[i].ayah === d.ay) { last = i; break; }
    if (last < 0 || t.S.tr.p <= last) return;
    d.done = true;
    // لحظة نستنى فيها آخر كلمة، وبعدها الدليل كله مكتمل فنحكم عليها
    setTimeout(() => {
      if (T !== t) return;
      try { if (t.ear && t.S.finish) { const ch = t.S.finish(t.ear.stream, t.ear.now()); if (ch && ch.length) paint(); } } catch (e) { console.warn(e); }
      if (T !== t) return;
      pause(true);
      drillResult(t);
    }, 900);
  }
  function drillResult(t) {
    const tr = t.S.tr, d = t.drill, W = weak();
    const bad = [];
    t.words.forEach((w, i) => { if (w.ayah === d.ay && (tr.ever.has(i) || tr.hinted.has(i))) bad.push(i); });
    const more = d.n < d.of, ok = !bad.length;
    const list = bad.map(i => '<div class="qtm-word' + (tr.ever.has(i) ? '' : ' hint') + '"><span>' + mushaf(t.words[i].raw) + '</span></div>').join('');
    const btn = (act, label, main) => '<button data-act="' + act + '"' + (main ? ' class="qtm-go"' : '') + '>' + label + '</button>';
    const nextLbl = more ? 'الجاية' : 'خلصنا';
    const m = modal(
      '<div class="qtm-emoji">' + (ok ? '✅' : '🔁') + '</div>' +
      '<h3>' + (ok ? 'قريتها صح 🌟' : 'لسه فيها غلط') + '</h3>' +
      '<p class="qtm-sub">آية ' + ar(d.ay) + ' · تدريب ' + ar(d.n) + ' من ' + ar(d.of) + (ok ? '' : ' — الكلمات دي محتاجة تتثبّت') + '</p>' +
      (list ? '<div class="qtm-list" style="justify-content:center">' + list + '</div>' : '') +
      '<div class="qtm-btns">' + (ok ? btn('next', nextLbl, true) + btn('again', 'أعد الآية') : btn('again', 'أعد الآية', true) + btn('next', nextLbl)) + btn('end', 'كفاية') + '</div>');
    m.addEventListener('click', e => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      m.remove();
      if (T !== t || !t.drill) return;
      t.drill.handoff = true; // التدريب مكمّل: stop هنا مش نهايته
      stop(false);
      if (!W) return;
      if (b.dataset.act === 'again') W.practiceAgain();
      else if (b.dataset.act === 'next') W.practiceNext();
      else { W.practiceEnd(); W.openPage(); }
    });
  }

  const fmt1 = x => ar(x.toFixed(1)).replace('.', '٫');
  // التقرير: الحكم بمعدّل الغلط (مش نسبة الكلمات الصح، لأنها بتطلع ٩٦٪ حتى مع ٤٠ غلطة)، والدايرة = نسبة الآيات النضيفة
  function report(log, rec) {
    const W = weak();
    let ok = 0, mistakes = 0, hints = 0, hintOnly = 0, ays = 0, badAys = 0;
    const kinds = {};
    log.forEach(x => {
      ok += x.ok; ays += x.ayahs; badAys += x.badAyahs;
      x.bad.forEach(b => {
        if (b.ever) { mistakes++; kinds[b.kind] = (kinds[b.kind] || 0) + 1; }
        if (b.hint) hints++;
        if (b.hint && !b.ever) hintOnly++;
      });
    });
    const bad = mistakes + hintOnly, total = ok + bad;
    if (!total) return;
    const g = W ? W.grade({ ok, bad, mistakes, hints: hintOnly }) : null;
    const pct = ays ? Math.round((ays - badAys) / ays * 100) : 100;
    let list = '', shown = 0;
    log.forEach(x => {
      if (!x.bad.length || shown >= 40) return;
      list += '<div class="qtm-sur">سورة ' + surahName(x.surah) + '</div>';
      x.bad.slice(0, 40 - shown).forEach(b => {
        shown++;
        const kd = W && W.KINDS[b.kind] ? ' · ' + W.KINDS[b.kind] : '';
        list += '<button class="qtm-word' + (b.hint ? ' hint' : '') + '" data-s="' + x.surah + '" data-a="' + b.ay + '"><span>' + mushaf(b.raw) + '</span><small>آية ' + ar(b.ay) + kd + '</small></button>';
      });
    });
    const kindsHtml = W ? ['letter', 'vowel', 'extra', 'end', 'skip', 'wrong'].filter(k => kinds[k]).map(k => '<span>' + W.KINDS[k] + ' <b>' + ar(kinds[k]) + '</b></span>').join('') : '';
    let notes = '';
    const tr = rec && rec.session && W ? W.trend() : null;
    if (tr) notes += '<div class="qtm-note ' + (tr.dir > 0 ? 'up' : tr.dir < 0 ? 'down' : '') + '">' + (tr.dir > 0 ? '📈 أحسن من آخر تسميع' : tr.dir < 0 ? '📉 أضعف من آخر تسميع' : '↔ زي آخر تسميع تقريبًا') + ' — معدّل الغلط ' + fmt1(tr.prev) + '٪ ← ' + fmt1(tr.cur) + '٪</div>';
    if (rec) {
      if (rec.mastered.length) notes += '<div class="qtm-note up">🎉 اتقنت ' + ar(rec.mastered.length) + ' كلمة من غلطاتك القديمة</div>';
      if (rec.reopened) notes += '<div class="qtm-note down">↩ ' + ar(rec.reopened) + ' كلمة كنت اتقنتها رجعت غلطت فيها</div>';
      if (rec.added) notes += '<div class="qtm-note">📌 ' + ar(rec.added) + ' كلمة جديدة اتسجّلت في «غلطاتي»</div>';
    }
    const sub = !g ? '' : g.perWords ? 'غلطة أو تلميح كل ' + ar(g.perWords) + ' كلمة تقريبًا · ' + ar(ays - badAys) + ' آية نضيفة من ' + ar(ays) : 'من غير ولا غلطة أو تلميح';
    const m = modal(
      '<div class="qtm-ring lv' + (g ? g.level : 0) + '" style="--p:' + pct + '"><b>' + ar(pct) + '٪</b></div>' +
      '<div class="qtm-cap">آيات نضيفة</div>' +
      '<h3>' + (g ? g.title : 'خلصت التسميع') + '</h3>' +
      (sub ? '<p class="qtm-sub">' + sub + '</p>' : '') +
      '<div class="qtm-stats"><div class="ok"><b>' + ar(ok) + '</b><span>صح</span></div><div class="bad"><b>' + ar(mistakes) + '</b><span>غلطات</span></div><div class="hint"><b>' + ar(hints) + '</b><span>تلميحات</span></div></div>' +
      (kindsHtml ? '<div class="qtm-kinds">' + kindsHtml + '</div>' : '') +
      (notes ? '<div class="qtm-notes">' + notes + '</div>' : '') +
      (list ? '<div class="qtm-list">' + list + '</div>' : '') +
      '<div class="qtm-btns"><button class="qtm-go">تمام</button>' + (W && W.counts().open ? '<button class="qtm-wk">🎯 غلطاتي</button>' : '') + '</div>');
    m.querySelector('.qtm-go').onclick = () => m.remove();
    const wk = m.querySelector('.qtm-wk');
    if (wk) wk.onclick = () => { m.remove(); W.openPage(); };
    m.addEventListener('click', e => {
      if (e.target === m) { m.remove(); return; }
      const w = e.target.closest('.qtm-word');
      if (!w) return;
      const s = Number(w.dataset.s), a = Number(w.dataset.a);
      m.remove();
      if (quranCurrentSurah && quranCurrentSurah.number === s) { const c = quranVGetCard(a); if (c) { quranVCenter(c); flashHighlight(c); } }
      else openSurah(s, a);
    });
  }

  // ================= منتقي المحرك: ضغطة مطوّلة =================
  // بيطلع فوق الزرار ميكروفون بلون المحرك التاني، تسحب لفوق وتسيب (أو تدوس عليه) فيتبدّلوا
  const MIC = '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/></svg>';
  const COL = { offline: '#1f8a5b', online: '#2d6cdf' };
  function makeChooser() {
    let root = null, tg = null, lb = null, st = null, busy = false, timer = 0, from = 'online', done = null;
    const other = e => e === 'offline' ? 'online' : 'offline';
    const near = (x, y) => st && Math.hypot(x - st.x, y - st.y) < st.S * 0.95;
    const mk = (eng, x, y) => { const d = document.createElement('div'); d.className = 'qec-mic'; d.style.cssText = 'width:' + st.S + 'px;height:' + st.S + 'px;left:' + (x - st.S / 2) + 'px;top:' + (y - st.S / 2) + 'px;background:' + COL[eng]; d.innerHTML = MIC; return d; };
    function close() { clearTimeout(timer); if (root) root.remove(); root = tg = lb = st = null; busy = false; }
    function pick() {
      if (!root || busy) return;
      busy = true; clearTimeout(timer);
      const next = other(from), dx = st.bx - st.x, dy = st.by - st.y;
      const ghost = mk(from, st.bx, st.by); root.appendChild(ghost);
      const ease = 'cubic-bezier(.3,1.3,.5,1)', D = 420;
      try {
        lb.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: 'forwards' });
        tg.style.transform = '';
        tg.animate([{ transform: 'translate(0,0) rotate(0) scale(1.15)' }, { transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(360deg) scale(1)' }], { duration: D, easing: ease, fill: 'forwards' });
        ghost.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: 'translate(' + (-dx) + 'px,' + (-dy) + 'px) rotate(-360deg) scale(.7)', opacity: 0 }], { duration: D, easing: ease, fill: 'forwards' });
      } catch (e) {}
      if (navigator.vibrate) { try { navigator.vibrate(12); } catch (e) {} }
      const cb = done;
      setTimeout(() => { close(); cb(next); }, D + 30);
    }
    return {
      get on() { return !!root; },
      close,
      open(btn, current, onPick) {
        close();
        from = current; done = onPick;
        const r = btn.getBoundingClientRect(), S = Math.max(44, Math.min(56, r.width || 50));
        const bx = r.left + r.width / 2, by = r.top + r.height / 2;
        const x = Math.min(Math.max(bx, S / 2 + 8), innerWidth - S / 2 - 8), y = r.top - S / 2 - 16;
        st = { S, x, y, bx, by };
        root = document.createElement('div'); root.className = 'qec';
        tg = mk(other(current), x, y);
        lb = document.createElement('div'); lb.className = 'qec-lbl'; lb.textContent = NAME[other(current)];
        lb.style.left = x + 'px'; lb.style.top = (y - S / 2 - 32) + 'px';
        root.appendChild(tg); root.appendChild(lb); document.body.appendChild(root);
        root.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (near(e.clientX, e.clientY)) pick(); else close(); });
        root.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); });
        try {
          tg.animate([{ transform: 'translate(0,34px) scale(.3)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,1.4,.4,1)' });
          lb.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260 });
        } catch (e) {}
        if (navigator.vibrate) { try { navigator.vibrate(15); } catch (e) {} }
        timer = setTimeout(close, 6000);
      },
      move(x, y) { if (root && !busy) tg.style.transform = near(x, y) ? 'scale(1.18)' : ''; },
      release(x, y) { if (root && !busy && near(x, y)) pick(); }
    };
  }
  const chooser = makeChooser();
  function longPress(btn) {
    if (!btn) return;
    let timer = 0, down = null, swallow = false;
    const end = () => { clearTimeout(timer); down = null; };
    btn.addEventListener('pointerdown', e => {
      if (e.button) return;
      swallow = false; down = { x: e.clientX, y: e.clientY };
      try { btn.setPointerCapture(e.pointerId); } catch (x) {}
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (!down) return;
        swallow = true;
        chooser.open(btn, T ? T.engine : prefEngine, next => {
          if (T) switchEngine(next); else setEngine(next);
          showToast(next === 'offline' ? 'التسميع أوفلاين 🟢' : 'التسميع أونلاين 🔵');
        });
      }, 380);
    });
    btn.addEventListener('pointermove', e => {
      if (chooser.on) chooser.move(e.clientX, e.clientY);
      else if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 14) end();
    });
    btn.addEventListener('pointerup', e => { if (chooser.on) chooser.release(e.clientX, e.clientY); end(); });
    btn.addEventListener('pointercancel', end);
    btn.addEventListener('contextmenu', e => e.preventDefault());
    btn.addEventListener('click', e => { if (swallow) { swallow = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  }

  // فتح قايمة أدوات القراءة: نجهّز اللي هنحتاجه من بدري عشان البداية تبقى فورية
  function menuOpened() {
    if (!offlineSupported()) return;
    packReady().then(ok => {
      if (ok && prefEngine === 'offline' && !T) { loadRefs().then(() => buildLocator('ph')).catch(() => {}); warmWorker().then(restWorker).catch(() => {}); }
    });
  }

  // ---------- الربط بالتطبيق ----------
  Object.assign(window, {
    quranTestToggle: toggle, quranTestStop: stop, quranTestJump: jump, quranTestPause: () => pause(false),
    quranTestHint: () => hint(), quranTestMode: setMode, quranTestPickMode: pickMode, quranTestEye: eye,
    quranTestFabSync: fabSync, quranTestMenuOpened: menuOpened
  });
  longPress($('qfabMicBtn'));
  longPress($('qtestEng'));
  $('qtestEng') && $('qtestEng').addEventListener('click', () => { if (T) chooser.open($('qtestEng'), T.engine, switchEngine); });
  fabSync();
  if (offlineSupported()) packReady();
  window.TasmeeUI = { packReady, startAt, get session() { return T; } };
})();
