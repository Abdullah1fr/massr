/* صفحة اختبار جودة نموذج التسميع الأوفلاين: بتسجّل قراءتك، بتشغّل النموذج (نفس tasmee-worker.js بتاع التطبيق)
   وبتقارن اللي سمعه بالمتوقع. مفيش حاجة بتتبعت لأي سيرفر؛ التصدير بإيدك. المنطق (الخطة/المقارنة/ZIP) في eval-core.js */
(function () {
  'use strict';
  const C = window.EvalCore;
  const BASE = new URL('../', location.href).href; // .../asr/
  const PACK = 'tasmee-pack-v1';
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };

  // نفس منطق التطبيق: أول مرة نهاري، وبعد كده اللي اتحفظ
  if (lsGet('app_theme_mode') !== 'dark') document.body.setAttribute('data-theme', 'light');

  const TEMPOS = ['تحدير', 'تدوير', 'ترتيل'];
  const prefs = { m: lsGet('eval_m') === '5' ? 5 : 4, tempo: TEMPOS.indexOf(lsGet('eval_tempo')) >= 0 ? lsGet('eval_tempo') : 'ترتيل' };

  // ================= التخزين (IndexedDB، وبديل في الذاكرة لو مش متاح) =================
  let idb = null, memOnly = false;
  const mem = new Map();
  function openDb() {
    return new Promise(res => {
      try {
        const r = indexedDB.open('massr-eval', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('clips', { keyPath: 'id' });
        r.onsuccess = () => res(r.result);
        r.onerror = () => res(null);
      } catch (e) { res(null); }
    });
  }
  const tx = (mode, f) => new Promise((res, rej) => { const s = idb.transaction('clips', mode).objectStore('clips'); const q = f(s); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
  const dbAll = () => (idb ? tx('readonly', s => s.getAll()) : Promise.resolve(Array.from(mem.values())));
  const dbPut = r => (idb ? tx('readwrite', s => s.put(r)) : (mem.set(r.id, r), Promise.resolve()));
  const dbClear = () => (idb ? tx('readwrite', s => s.clear()) : (mem.clear(), Promise.resolve()));

  // ================= المراجع والخطة =================
  let plan = [], clips = new Map();
  async function loadRefs() {
    const url = BASE + 'models/tajweed/refs_hafs.json.gz';
    let res = null;
    try { res = await (await caches.open(PACK)).match(url, { ignoreSearch: true }); } catch (e) {}
    if (!res) res = await fetch(url);
    if (!res.ok) throw new Error('ملف المراجع ناقص (' + res.status + ')');
    let buf = await res.arrayBuffer();
    const h = new Uint8Array(buf, 0, 2);
    if (h[0] === 0x1f && h[1] === 0x8b) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    return JSON.parse(new TextDecoder().decode(buf));
  }
  let refsData = null;
  const rebuildPlan = () => { plan = C.buildPlan(refsData, prefs); };
  const evalOf = (item, rec) => C.evaluate(item, item.ref, rec.heard);

  // ================= النموذج (نفس عامل التطبيق) =================
  let worker = null, modelReady = null, jobId = 0;
  const jobs = new Map();
  function setModel(state, text) {
    const c = $('modelChip');
    c.className = 'chip ' + (state === 'ready' ? 'ok' : state === 'error' ? 'bad' : 'wait');
    c.textContent = state === 'ready' ? 'النموذج جاهز ✅' : state === 'error' ? 'النموذج فيه مشكلة ⚠️' : 'النموذج بيتحمّل…';
    const m = $('msgModel');
    m.hidden = state !== 'error';
    if (state === 'error') m.innerHTML = esc(text || '') + ' <button class="lnk" id="retryModel">جرّب تاني</button>';
    const r = $('retryModel'); if (r) r.onclick = startWorker;
  }
  function ask(msg, transfer) {
    return new Promise((resolve, reject) => { const id = ++jobId; jobs.set(id, { resolve, reject }); worker.postMessage(Object.assign({ id }, msg), transfer || []); });
  }
  function startWorker() {
    if (worker) { try { worker.terminate(); } catch (e) {} }
    jobs.forEach(j => j.reject(new Error('stopped'))); jobs.clear();
    setModel('wait');
    try {
      worker = new Worker(BASE + 'tasmee-worker.js', { type: 'module' });
    } catch (e) { setModel('error', 'المتصفح مش بيدعم تشغيل النموذج هنا: ' + e.message); modelReady = Promise.reject(e); modelReady.catch(() => {}); return; }
    worker.onmessage = ev => {
      const m = ev.data, j = jobs.get(m.id);
      if (!j) return;
      jobs.delete(m.id);
      if (m.type === 'error') j.reject(new Error(m.message)); else j.resolve(m);
    };
    worker.onerror = e => { const t = (e && e.message) || 'العامل وقف'; setModel('error', t); jobs.forEach(j => j.reject(new Error(t))); jobs.clear(); };
    modelReady = ask({ type: 'load' }).then(() => setModel('ready'), e => { setModel('error', 'مقدرتش أحمّل النموذج: ' + e.message + ' — لو أول مرة، نزّل حزمة الأوفلاين من التسميع الأول (أو اتأكد إن النت شغّال).'); throw e; });
    modelReady.catch(() => {});
  }

  // ================= التسجيل (نفس إعدادات التطبيق) =================
  function Recorder() {
    const AC = window.AudioContext || window.webkitAudioContext;
    let ctx = null, media = null, src = null, proc = null, mute = null, chunks = [], frac = 0;
    function write(input, rate) {
      if (rate === 16000) { chunks.push(new Float32Array(input)); return; }
      const step = rate / 16000, out = [];
      let pos = frac;
      for (; pos + step <= input.length; pos += step) {
        const a = Math.floor(pos), b = Math.max(a + 1, Math.floor(pos + step));
        let s = 0; for (let k = a; k < b; k++) s += input[k];
        out.push(s / (b - a));
      }
      frac = Math.max(0, pos - input.length);
      chunks.push(Float32Array.from(out));
    }
    return {
      async start(onLevel) {
        chunks = []; frac = 0;
        try { ctx = new AC({ sampleRate: 16000 }); } catch (e) { ctx = new AC(); }
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        media = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: true } });
        try { src = ctx.createMediaStreamSource(media); }
        catch (e) { try { ctx.close(); } catch (x) {} ctx = new AC(); src = ctx.createMediaStreamSource(media); }
        const c = ctx;
        proc = c.createScriptProcessor(2048, 1, 1);
        proc.onaudioprocess = ev => {
          const d = ev.inputBuffer.getChannelData(0);
          write(d, c.sampleRate);
          let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] * d[i];
          onLevel(Math.sqrt(s / (d.length / 4)));
        };
        mute = c.createGain(); mute.gain.value = 0;
        src.connect(proc); proc.connect(mute); mute.connect(c.destination);
        if (c.state === 'suspended') await c.resume().catch(() => {});
      },
      stop() {
        if (proc) { proc.onaudioprocess = null; try { proc.disconnect(); } catch (e) {} }
        if (src) { try { src.disconnect(); } catch (e) {} }
        if (mute) { try { mute.disconnect(); } catch (e) {} }
        if (media) media.getTracks().forEach(t => t.stop());
        if (ctx) { try { ctx.close(); } catch (e) {} }
        let n = 0; chunks.forEach(c => { n += c.length; });
        const out = new Float32Array(n); let o = 0; chunks.forEach(c => { out.set(c, o); o += c.length; });
        proc = src = mute = media = ctx = null; chunks = [];
        return out;
      }
    };
  }
  const recorder = Recorder();

  // ================= الواجهة: القائمة =================
  const show = which => { $('home').hidden = which !== 'home'; $('clip').hidden = which !== 'clip'; window.scrollTo(0, 0); };
  function chips(el, list, cur, on) {
    el.innerHTML = list.map(([v, t]) => '<button class="opt' + (String(v) === String(cur) ? ' on' : '') + '" data-v="' + esc(v) + '">' + esc(t) + '</button>').join('');
    el.querySelectorAll('.opt').forEach(b => { b.onclick = () => on(b.dataset.v); });
  }
  function renderPrefs() {
    chips($('optM'), [[4, '٤ حركات'], [5, '٥ حركات']], prefs.m, v => { prefs.m = +v; lsSet('eval_m', v); rebuildPlan(); renderPrefs(); renderHome(); });
    chips($('optTempo'), TEMPOS.map(t => [t, t]), prefs.tempo, v => { prefs.tempo = v; lsSet('eval_tempo', v); renderPrefs(); if (!$('clip').hidden) renderClipTempo(); });
  }
  const STATUS = { none: '○', pass: '✅', fail: '⚠️' };
  function statusOf(it) {
    const rec = clips.get(it.id);
    if (!rec) return 'none';
    return evalOf(it, rec).pass ? 'pass' : 'fail';
  }
  function renderHome() {
    const done = plan.filter(p => clips.has(p.id)).length;
    $('progTxt').textContent = 'تم ' + AR(done) + ' من ' + AR(plan.length) + ' تسجيل';
    $('progBar').style.width = (plan.length ? (done * 100) / plan.length : 0) + '%';
    const next = plan.find(p => !clips.has(p.id));
    $('goBtn').textContent = done === 0 ? 'ابدأ أول تسجيل' : next ? 'كمّل من اللي بعده' : 'كله اتسجّل ✅ — راجع أو صدّر';
    $('goBtn').onclick = () => openClip((next || plan[0]).id);
    let html = '';
    C.GROUPS.forEach(([g, name, note]) => {
      html += '<div class="grp">' + esc(name) + '<small>' + esc(note) + '</small></div>';
      plan.filter(p => p.g === g).forEach(p => {
        const st = statusOf(p);
        html += '<button class="item" data-id="' + p.id + '"><span class="st">' + STATUS[st] + '</span><b>' + esc(p.lab) + '<small>' + esc(p.where) + '</small></b></button>';
      });
    });
    $('list').innerHTML = html;
    $('list').querySelectorAll('.item').forEach(b => { b.onclick = () => openClip(b.dataset.id); });
    renderSummary();
    renderExportMeta();
  }
  function renderSummary() {
    const card = $('sumCard');
    if (!clips.size) { card.hidden = true; return; }
    card.hidden = false;
    let html = '<h2>الخلاصة لحد دلوقتي</h2><table><tr><th>المجموعة</th><th>قراءة صحيحة اتقبلت</th><th>غلط متعمد اتلقط</th></tr>';
    C.GROUPS.forEach(([g, name]) => {
      const rows = plan.filter(p => p.g === g && clips.has(p.id));
      if (!rows.length) return;
      const evs = rows.map(p => [p, evalOf(p, clips.get(p.id))]);
      const oks = evs.filter(([p]) => p.v === 'ok'), bads = evs.filter(([p]) => p.v === 'bad');
      const cell = l => (l.length ? AR(l.filter(([, e]) => e.pass).length) + ' / ' + AR(l.length) : '—');
      html += '<tr><td>' + esc(name) + '</td><td>' + cell(oks) + '</td><td>' + cell(bads) + '</td></tr>';
    });
    html += '</table>';
    const base = plan.filter(p => p.g === 'base' && clips.has(p.id)).map(p => evalOf(p, clips.get(p.id)));
    if (base.length) {
      const u = base.reduce((a, e) => a + e.units, 0), k = base.reduce((a, e) => a + e.unitsOk, 0), per = base.reduce((a, e) => a + e.per, 0) / base.length;
      html += '<p class="sub" style="margin-top:10px">في القراءة الصحيحة: ' + AR(k) + ' من ' + AR(u) + ' وحدة تجويد طلعت زي المتوقع، ومتوسط نسبة الفرق في الحروف ' + AR(Math.round(per * 100)) + '٪.</p>';
    }
    html += '<p class="meta">الأرقام دي للقراءة السريعة بس؛ الحساب الدقيق بعمله من ملف التصدير.</p>';
    card.innerHTML = html;
  }
  function renderExportMeta() {
    let bytes = 0; clips.forEach(c => { bytes += c.pcm.length * 2 + 44; });
    $('expMeta').textContent = clips.size ? 'الزيب فيه ' + AR(clips.size) + ' تسجيل، حوالي ' + AR((bytes / 1048576).toFixed(1)) + ' ميجا.' : 'مفيش تسجيلات لسه.';
    if (memOnly) { $('expMsg').hidden = false; $('expMsg').textContent = 'المتصفح مش مخزّن التسجيلات على الجهاز — لو قفلت الصفحة هتضيع، فصدّر قبل ما تقفل.'; }
  }

  // ================= الواجهة: شاشة التسجيل =================
  let cur = null, state = 'idle', timerId = 0, autoId = 0, t0 = 0, audioUrl = null;
  function renderClipTempo() { chips($('clipTempo'), TEMPOS.map(t => [t, t]), prefs.tempo, v => { prefs.tempo = v; lsSet('eval_tempo', v); renderPrefs(); renderClipTempo(); }); }
  function openClip(id) {
    const i = plan.findIndex(p => p.id === id);
    if (i < 0) return;
    cur = plan[i];
    $('clipNo').textContent = AR(i + 1) + ' / ' + AR(plan.length);
    $('clipLab').textContent = cur.lab;
    $('clipWhere').textContent = cur.where;
    $('clipAyah').innerHTML = cur.ref.w.map((w, k) => '<span' + (cur.words.indexOf(k) >= 0 ? ' class="hit"' : '') + '>' + esc(w) + '</span>').join(' ');
    $('clipSay').className = 'say ' + (cur.v === 'bad' ? 'bad' : 'ok');
    $('clipSay').textContent = (cur.v === 'bad' ? '⚠️ غلط متعمد: ' : '✔️ قراءة صحيحة: ') + cur.say;
    $('clipMsg').hidden = true;
    $('prevBtn').disabled = i === 0; $('nextBtn').disabled = i === plan.length - 1;
    $('prevBtn').onclick = () => openClip(plan[i - 1].id);
    $('nextBtn').onclick = () => openClip(plan[i + 1].id);
    renderClipTempo();
    setRecUi('idle');
    renderResult();
    show('clip');
  }
  function setRecUi(s) {
    state = s;
    const b = $('recBtn');
    b.className = 'btn rec' + (s === 'rec' ? ' live' : '');
    b.disabled = s === 'busy';
    b.textContent = s === 'rec' ? '⏹ وقّف' : s === 'busy' ? '⏳ بيحلّل…' : (clips.has(cur && cur.id) ? '🎙️ سجّل تاني' : '🎙️ سجّل');
    if (s !== 'rec') { $('lvl').style.width = '0'; clearInterval(timerId); clearTimeout(autoId); }
    if (s === 'idle') $('timer').textContent = '';
  }
  function clipMsg(t) { const m = $('clipMsg'); m.hidden = !t; m.textContent = t || ''; }
  async function onRecord() {
    if (state === 'rec') return stopRec();
    if (state !== 'idle') return;
    clipMsg('');
    try {
      await recorder.start(l => { $('lvl').style.width = Math.min(100, l * 500) + '%'; });
    } catch (e) {
      recorder.stop();
      clipMsg('الميكروفون مش متاح: ' + (e && e.name === 'NotAllowedError' ? 'اسمح للصفحة تستخدم الميكروفون من إعدادات المتصفح.' : (e && e.message) || e));
      return;
    }
    setRecUi('rec'); t0 = Date.now();
    timerId = setInterval(() => { $('timer').textContent = '🔴 ' + AR(((Date.now() - t0) / 1000).toFixed(1)) + ' ثانية'; }, 200);
    autoId = setTimeout(stopRec, 28000);
  }
  async function stopRec() {
    if (state !== 'rec') return;
    const item = cur, x = recorder.stop();
    setRecUi('busy');
    $('timer').textContent = '';
    try { await analyze(item, x); } catch (e) { clipMsg('حصلت مشكلة في التحليل: ' + ((e && e.message) || e)); }
    setRecUi('idle');
    if (cur === item) renderResult();
  }
  async function analyze(item, x) {
    const tr = C.trimSilence(x);
    if (tr.silent) { clipMsg('ما سمعتش صوت واضح — قرّب من الميكروفون وجرّب تاني.'); return; }
    await modelReady;
    const audio = tr.x.slice();
    const t1 = performance.now();
    const r = await ask({ type: 'run', audio }, [audio.buffer]);
    const rec = {
      id: item.id, t: Date.now(), tempo: prefs.tempo, m: prefs.m, dur: +(tr.x.length / 16000).toFixed(2), rawDur: +(x.length / 16000).toFixed(2),
      ms: Math.round(performance.now() - t1), pcm: C.f2i16(tr.x), heard: { script: r.script || '', times: r.times || [], probs: r.probs || null }
    };
    await dbPut(rec);
    clips.set(item.id, rec);
  }

  const sym = c => (!c ? '·' : /\p{Mn}/u.test(c) ? '◌' + c : c);
  function diffHtml(ref, heard, ops) {
    const P = Array.from(ref), H = Array.from(heard);
    let i = 0, j = 0, out = '';
    for (const op of ops) {
      let a = '', b = '', bad = op !== 'M';
      if (op === 'M' || op === 'S') { a = P[i++]; b = H[j++]; } else if (op === 'D') a = P[i++]; else b = H[j++];
      out += '<span class="c' + (bad ? ' x' : '') + '"><b style="font-weight:400">' + esc(sym(a)) + '</b><i>' + esc(sym(b)) + '</i></span>';
    }
    return out;
  }
  function verdictText(item, ev) {
    if (item.t.extra) return ev.pass ? ['ok', 'النموذج لقط الكلمات الزيادة ✅', 'سمع ' + AR(ev.ins) + ' رمز زيادة عن المتوقع.'] : ['no', 'النموذج ما لقطش الزيادة ⚠️', 'أو ممكن ما زوّدتش كلمات فعلاً — اسمع تسجيلك تحت.'];
    if (item.v === 'ok') return ev.pass ? ['ok', 'النموذج سمعها زي المتوقع ✅', 'مفيش إنذار كاذب هنا.'] : ['no', 'النموذج سمع مختلف عن المتوقع ⚠️', 'يا إنذار كاذب من النموذج، يا قراءتك فعلاً اختلفت — اسمع تسجيلك وقارن.'];
    return ev.pass ? ['ok', 'النموذج لقط الغلط اللي عملته ✅', 'سمع المقطع مختلف عن الصح.'] : ['no', 'النموذج ما لقطش الغلط ⚠️', 'أو ممكن ما نفّذتش الغلط بالظبط — اسمع تسجيلك وتأكد.'];
  }
  function renderResult() {
    const card = $('resCard'), rec = cur && clips.get(cur.id);
    if (audioUrl) { URL.revokeObjectURL(audioUrl); audioUrl = null; }
    if (!rec) { card.hidden = true; return; }
    const ev = evalOf(cur, rec), [cls, head, sub] = verdictText(cur, ev);
    let html = '<div class="verdict ' + cls + '">' + esc(head) + '<small>' + esc(sub) + '</small></div>';
    html += '<table><tr><th>الحكم</th><th>المتوقع</th><th>المسموع</th><th></th></tr>';
    ev.segs.forEach(s => {
      const madd = s.madd ? '<div class="meta">مسموع ' + AR(s.madd.n) + ' حركة (المسموح ' + s.madd.allowed.map(AR).join(' / ') + ')' + (s.ms != null ? ' · حوالي ' + AR(s.ms) + ' م.ث' : '') + '</div>' : '';
      html += '<tr><td>' + esc(s.label) + (s.word ? '<div class="meta">' + esc(s.word) + '</div>' : '') + '</td><td class="ph">' + esc(s.exp || '—') + '</td><td class="ph">' + esc(s.got || '—') + madd + '</td><td class="' + (s.ok ? 'yes' : 'nay') + '">' + (s.ok ? '✓' : '✗') + '</td></tr>';
    });
    html += '</table>';
    if (cur.g === 'base') html += '<p class="sub" style="margin-top:8px">' + AR(ev.unitsOk) + ' من ' + AR(ev.units) + ' وحدة تجويد طلعت زي المتوقع · فرق الحروف ' + AR(Math.round(ev.per * 100)) + '٪</p>';
    html += '<details><summary>الفرق حرف بحرف</summary><div class="legend">فوق: المتوقع · تحت: اللي النموذج سمعه · الأحمر = اختلاف. (ںں غنة/إخفاء، ڇ قلقلة، ۦ ۥ مد ياء/واو)</div><div class="diff">' + diffHtml(cur.ref.p, rec.heard.script, ev.ops) + '</div></details>';
    audioUrl = URL.createObjectURL(new Blob([C.wav16(rec.pcm)], { type: 'audio/wav' }));
    html += '<audio controls src="' + audioUrl + '"></audio>';
    html += '<div class="meta">المدة ' + AR(rec.dur) + ' ث · تحليل ' + AR(rec.ms) + ' م.ث · سرعة: ' + esc(rec.tempo) + '</div>';
    card.innerHTML = html;
    card.hidden = false;
  }

  // ================= التصدير =================
  const r3 = a => (a ? a.map(x => Math.round(x * 1000) / 1000) : null);
  function report(withAudio) {
    const rows = plan.filter(p => clips.has(p.id)).map(p => {
      const c = clips.get(p.id), ev = evalOf(p, c);
      return {
        id: p.id, group: p.g, label: p.lab, variant: p.v, ayah: p.a, say: p.say, target: p.t, tempo: c.tempo, m: c.m,
        recordedAt: new Date(c.t).toISOString(), dur: c.dur, rawDur: c.rawDur, analyzeMs: c.ms,
        ref: { w: p.ref.w, p: p.ref.p, s: p.ref.s, u: p.ref.u },
        heard: { script: c.heard.script, times: r3(c.heard.times), probs: r3(c.heard.probs) },
        eval: { pass: ev.pass, per: +ev.per.toFixed(4), dist: ev.dist, ins: ev.ins, del: ev.del, sub: ev.sub, ops: ev.ops, segs: ev.segs },
        wav: withAudio ? 'clips/' + p.id + '.wav' : null
      };
    });
    return { tool: 'massr-eval', v: 1, exportedAt: new Date().toISOString(), ua: navigator.userAgent, prefs, model: { id: 'HisnLabs/tajweed-v2', riwaya: 'hafs' }, clips: rows };
  }
  const stamp = () => new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
  function makeZip() {
    const rep = report(true), enc = new TextEncoder();
    const files = [{ name: 'results.json', data: enc.encode(JSON.stringify(rep)) }];
    plan.filter(p => clips.has(p.id)).forEach(p => files.push({ name: 'clips/' + p.id + '.wav', data: C.wav16(clips.get(p.id).pcm) }));
    return C.zip(files);
  }
  function expMsg(t) { const m = $('expMsg'); m.hidden = !t; m.textContent = t || ''; }
  function download(blob, name) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  }
  async function share(blob, name) {
    const file = new File([blob], name, { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    download(blob, name);
    expMsg('لو التنزيل ما ظهرش عندك، جرّب زرار "نسخ النتايج كنص" وابعتهولي لصقًا.');
  }
  function needClips() { if (clips.size) { expMsg(''); return true; } expMsg('سجّل تسجيل واحد على الأقل الأول.'); return false; }

  function bind() {
    $('recBtn').onclick = onRecord;
    $('toHome').onclick = () => { if (state === 'rec') { recorder.stop(); setRecUi('idle'); } renderHome(); show('home'); };
    $('zipShare').onclick = () => { if (needClips()) share(makeZip(), 'massr-eval-' + stamp() + '.zip'); };
    $('zipDown').onclick = () => { if (needClips()) download(makeZip(), 'massr-eval-' + stamp() + '.zip'); };
    $('jsonShare').onclick = () => { if (needClips()) share(new Blob([JSON.stringify(report(false))], { type: 'application/json' }), 'massr-eval-' + stamp() + '.json'); };
    $('jsonCopy').onclick = async () => {
      if (!needClips()) return;
      const txt = JSON.stringify(report(false));
      try { await navigator.clipboard.writeText(txt); expMsg('اتنسخ ✅ (' + AR(Math.round(txt.length / 1024)) + ' ك.ب) — الصقه في الشات.'); }
      catch (e) { expMsg('المتصفح منع النسخ — استخدم زرار المشاركة.'); }
    };
    $('wipe').onclick = async () => {
      if (!clips.size) return;
      if (!confirm('هتمسح كل التسجيلات والنتايج من الجهاز. متأكد؟')) return;
      await dbClear(); clips.clear(); renderHome();
    };
  }

  // ================= البداية =================
  async function init() {
    bind();
    renderPrefs();
    $('goBtn').disabled = true;
    idb = await openDb();
    if (!idb) memOnly = true;
    try { refsData = await loadRefs(); }
    catch (e) { setModel('error', 'مقدرتش أحمّل مراجع القرآن: ' + e.message); $('goBtn').textContent = 'مش جاهز'; return; }
    rebuildPlan();
    try { (await dbAll()).forEach(r => clips.set(r.id, r)); } catch (e) {}
    $('goBtn').disabled = false;
    renderHome();
    startWorker();
  }
  window.MassrEval = { get plan() { return plan; }, get clips() { return clips; }, report };
  init();
})();
