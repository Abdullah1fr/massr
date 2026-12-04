/* pages/more/ai-coach/media-player/media-player.js — كارت مشغّل الصوت داخل الشات (أنشودة/مقطع من النت) */
// ================= كارت مشغّل الصوت داخل الشات (أنشودة/مقطع من النت) =================
const aiChatPlayers = new Set();
// قفل قوايم ⋮ لما تدوس بره (مستمع واحد لكل الكروت) + إيقاف أي صوت كارته اتشال من الشات (محادثة جديدة/تغيير محادثة)
document.addEventListener('click', e => { document.querySelectorAll('.ai-mp-menu:not([hidden])').forEach(m => { if (!m.parentNode.contains(e.target)) m.hidden = true; }); });
setInterval(() => { aiChatPlayers.forEach(pl => { if (pl.card && !pl.card.isConnected) { try { pl.pause(); } catch (e) {} aiChatPlayers.delete(pl); } }); }, 2000);
const aiAudioStreamCache = {};
function aiFmtTime(t) { t = Math.max(0, Math.floor(Number(t) || 0)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); }
function aiFirstOk(promises) {
    return new Promise(res => {
        let left = promises.length; if (!left) return res(null);
        promises.forEach(p => Promise.resolve(p).then(v => { if (v) res(v); else if (--left === 0) res(null); }, () => { if (--left === 0) res(null); }));
    });
}
// بيحاول يجيب رابط صوت مباشر للفيديو من أكتر من وسيط بالتوازي (أول واحد ينجح بيكسب)
async function aiResolveAudioStreams(videoId) {
    if (aiAudioStreamCache[videoId] && aiAudioStreamCache[videoId].length) return aiAudioStreamCache[videoId];
    const id = encodeURIComponent(videoId);
    const tryJson = async (url, pick) => {
        const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 9000);
        try { const r = await fetch(url, { signal: ctrl.signal, mode: 'cors' }); if (!r.ok) return null; return pick(await r.json()); }
        catch (e) { return null; } finally { clearTimeout(t); }
    };
    const best = (list, base) => {
        const a = (list || []).filter(x => x && x.url); if (!a.length) return null;
        const mp4 = a.filter(x => /mp4|m4a|aac/i.test(x.mimeType || x.type || ''));
        const pool = mp4.length ? mp4 : a;
        pool.sort((x, y) => (Number(y.bitrate) || 0) - (Number(x.bitrate) || 0));
        const u = String(pool[0].url);
        return u.charAt(0) === '/' ? base + u : u;
    };
    const inst = await aiYtInstances();
    const jobs = [];
    inst.piped.forEach(b => jobs.push(tryJson(b + '/streams/' + id, d => best(d && d.audioStreams, b))));
    // local=true: Invidious يبعت الصوت من خلال سيرفره (من غير ما الرابط يتقفل على عنوان السيرفر)
    inst.inv.forEach(b => jobs.push(tryJson(b + '/api/v1/videos/' + id + '?local=true&fields=adaptiveFormats', d => best(((d && d.adaptiveFormats) || []).filter(f => /^audio\//i.test(f.type || '')), b))));
    // بنرجّع أول رابط + بنستنى ثانية ونص زيادة لحد 4 روابط احتياطي (لو الأول ما اشتغلش المشغّل بيجرّب اللي بعده)
    return await new Promise(resolve => {
        const found = []; let pending = jobs.length, timer = null, done = false;
        const finish = () => { if (done) return; done = true; clearTimeout(timer); if (found.length) aiAudioStreamCache[videoId] = found.slice(); resolve(found.slice()); };
        if (!pending) return finish();
        jobs.forEach(j => j.then(u => { if (u && !found.includes(u)) { found.push(u); if (found.length === 1) timer = setTimeout(finish, 1500); if (found.length >= 4) finish(); } }).finally(() => { if (--pending === 0) finish(); }));
    });
}
async function aiResolveAudioStream(videoId) { const l = await aiResolveAudioStreams(videoId); return l[0] || null; }

function appendAIMediaPlayerCard(item, opts) {
    const messagesEl = document.getElementById('aiChatMessages');
    if (!messagesEl || !item || !item.videoId) return null;
    const o = opts || {};
    const es = document.getElementById('aiChatEmptyState'); if (es) es.style.display = 'none';
    const vid = item.videoId;
    const ytUrl = item.url || ('https://www.youtube.com/watch?v=' + vid);
    const card = document.createElement('div'); card.className = 'ai-mp-card'; card.dir = 'rtl';
    card.innerHTML = '<div class="ai-mp-head"><img class="ai-mp-thumb" alt=""><div class="ai-mp-info"><div class="ai-mp-title"></div><div class="ai-mp-meta"></div></div>'
        + '<button type="button" class="ai-mp-more" aria-label="المزيد">⋮</button>'
        + '<div class="ai-mp-menu" hidden><a class="ai-mp-yt" target="_blank" rel="noopener noreferrer">🔗 فتح على يوتيوب</a><button type="button" class="ai-mp-close">✖ إغلاق</button></div></div>'
        + '<div class="ai-mp-video" hidden></div>'
        + '<div class="ai-mp-row"><button type="button" class="ai-mp-play" aria-label="تشغيل" disabled>▶</button><span class="ai-mp-time ai-mp-cur">0:00</span><input type="range" class="ai-mp-seek" min="0" max="1000" value="0" aria-label="التقديم والتأخير"><span class="ai-mp-time ai-mp-dur">0:00</span></div>'
        + '<div class="ai-mp-row ai-mp-vol"><span class="ai-mp-icon">🔊</span><input type="range" class="ai-mp-volume" min="0" max="100" value="100" aria-label="الصوت"><button type="button" class="ai-mp-dl" aria-label="تنزيل">⬇️</button></div>'
        + '<div class="ai-mp-status"></div>';
    const q = sel => card.querySelector(sel);
    q('.ai-mp-thumb').src = item.thumbnail || ('https://i.ytimg.com/vi/' + vid + '/hqdefault.jpg');
    q('.ai-mp-title').textContent = item.title || 'مقطع صوتي';
    q('.ai-mp-meta').textContent = item.channel || 'YouTube';
    q('.ai-mp-yt').href = ytUrl;
    const playBtn = q('.ai-mp-play'), seek = q('.ai-mp-seek'), vol = q('.ai-mp-volume'), status = q('.ai-mp-status');
    const curEl = q('.ai-mp-cur'), durEl = q('.ai-mp-dur'), volIcon = q('.ai-mp-icon'), menu = q('.ai-mp-menu'), videoBox = q('.ai-mp-video');
    // الواجهة بتتعرض LTR في صف التحكم عشان الشريط يتحرك من الشمال لليمين زي أي مشغّل
    let mode = 'loading', streamUrl = null, dragging = false, closed = false;
    let eng = { play() {}, pause() {}, seek() {}, setVol() {}, isPlaying() { return false; } };
    const st = { cur: 0, dur: 0, playing: false };
    const player = { card, pause() { try { eng.pause(); } catch (e) {} } };
    aiChatPlayers.add(player);

    const render = () => {
        playBtn.textContent = st.playing ? '⏸' : '▶';
        playBtn.setAttribute('aria-label', st.playing ? 'إيقاف مؤقت' : 'تشغيل');
        curEl.textContent = aiFmtTime(st.cur); durEl.textContent = aiFmtTime(st.dur);
        if (!dragging && st.dur > 0) seek.value = String(Math.min(1000, Math.round(st.cur / st.dur * 1000)));
    };
    const onPlaying = () => { aiChatPlayers.forEach(pl => { if (pl !== player) pl.pause(); }); };

    // ----- وضع الصوت المباشر: بيجرّب الروابط واحد ورا التاني، ولو كلها فشلت بيروح لمشغّل يوتيوب -----
    const startAudio = urls => {
        mode = 'audio'; let idx = 0, au = null, started = false, stallT = null;
        eng = {
            play() { return au ? au.play() : undefined; }, pause() { if (au) au.pause(); },
            seek(f) { if (au && isFinite(au.duration) && au.duration > 0) au.currentTime = f * au.duration; },
            setVol(v) { if (au) au.volume = Math.max(0, Math.min(1, v)); }, isPlaying() { return !!au && !au.paused && !au.ended; }
        };
        const next = () => {
            clearTimeout(stallT);
            if (au) { try { au.pause(); au.removeAttribute('src'); au.load(); } catch (e) {} au = null; card._au = null; }
            if (closed) return;
            if (idx >= urls.length) { status.textContent = 'روابط الصوت المباشر كلها فشلت، بحوّل لمشغّل يوتيوب...'; startYT(); return; }
            streamUrl = urls[idx++];
            const a = new Audio(); au = a; card._au = a; a.preload = 'auto'; a.src = streamUrl; a.volume = Math.max(0, Math.min(1, Number(vol.value) / 100));
            a.addEventListener('loadedmetadata', () => { if (a === au) { st.dur = isFinite(a.duration) ? a.duration : 0; render(); } });
            a.addEventListener('durationchange', () => { if (a === au) { st.dur = isFinite(a.duration) ? a.duration : 0; render(); } });
            a.addEventListener('timeupdate', () => { if (a === au) { st.cur = a.currentTime; render(); } });
            a.addEventListener('playing', () => { if (a !== au) return; started = true; clearTimeout(stallT); st.playing = true; status.textContent = ''; onPlaying(); render(); });
            a.addEventListener('pause', () => { if (a === au) { st.playing = false; render(); } });
            a.addEventListener('ended', () => { if (a === au) { st.playing = false; st.cur = 0; render(); } });
            a.addEventListener('error', () => { if (a !== au || closed || started) return; status.textContent = 'الرابط ' + idx + ' من ' + urls.length + ' ما اشتغلش، بجرّب اللي بعده...'; next(); });
            // لو الرابط معلّق من غير ما يبدأ (سيرفر بطيء) بنعدّيه بعد 12 ثانية
            stallT = setTimeout(() => { if (a === au && !started && !closed) next(); }, 12000);
            if (o.autoplay) { const pr = a.play(); if (pr && pr.catch) pr.catch(() => { if (a === au && !started) status.textContent = 'دوس ▶ عشان يشتغل'; }); }
        };
        playBtn.disabled = false; status.textContent = '';
        next();
    };

    // ----- وضع مشغّل يوتيوب (احتياطي) بتحكّم مخصّص -----
    let ytIframe = null, ytMsg = null;
    const startYT = () => {
        mode = 'yt'; playBtn.disabled = false; videoBox.hidden = false; st.playing = false;
        if (card._au) { try { card._au.removeAttribute('src'); card._au.load(); } catch (e) {} card._au = null; }
        ytIframe = document.createElement('iframe'); ytIframe.className = 'ai-mp-iframe';
        const origin = /^https?:/.test(location.protocol) ? ('&origin=' + encodeURIComponent(location.origin)) : '';
        ytIframe.src = 'https://www.youtube.com/embed/' + encodeURIComponent(vid) + '?enablejsapi=1&playsinline=1&controls=0&rel=0&modestbranding=1' + (o.autoplay ? '&autoplay=1' : '') + origin;
        ytIframe.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture; fullscreen');
        ytIframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
        let gotMsg = false;
        const showYtErr = code => { status.textContent = '⚠️ يوتيوب رفض التشغيل جوه التطبيق' + (code ? ' (خطأ ' + code + ')' : '') + '، غالبًا لأن التطبيق مفتوح كملف على الجهاز من غير عنوان ويب. '; const a = document.createElement('a'); a.href = ytUrl; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = 'افتحه على يوتيوب'; status.appendChild(a); };
        setTimeout(() => { if (!gotMsg && !closed) showYtErr(''); }, 8000);
        ytIframe.title = item.title || 'YouTube';
        const post = (func, args) => { try { ytIframe.contentWindow.postMessage(JSON.stringify({ event: 'command', func, args: args || [] }), '*'); } catch (e) {} };
        ytIframe.addEventListener('load', () => { try { ytIframe.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*'); } catch (e) {} });
        ytMsg = e => {
            if (!ytIframe || e.source !== ytIframe.contentWindow) return;
            let d = e.data; if (typeof d === 'string') { try { d = JSON.parse(d); } catch (_) { return; } }
            if (!d) return;
            gotMsg = true;
            if (d.event === 'infoDelivery' && d.info) {
                if (typeof d.info.currentTime === 'number') st.cur = d.info.currentTime;
                if (typeof d.info.duration === 'number' && d.info.duration > 0) st.dur = d.info.duration;
                if (typeof d.info.playerState === 'number') { const was = st.playing; st.playing = d.info.playerState === 1; if (st.playing && !was) onPlaying(); }
                render();
            } else if (d.event === 'onError') { showYtErr(d.info); }
            else if (d.event === 'onStateChange') { const was = st.playing; st.playing = d.info === 1; if (st.playing && !was) onPlaying(); render(); }
        };
        window.addEventListener('message', ytMsg);
        eng = {
            play() { post('playVideo'); }, pause() { post('pauseVideo'); },
            seek(f) { if (st.dur > 0) post('seekTo', [f * st.dur, true]); },
            setVol(v) { post('setVolume', [Math.round(v * 100)]); }, isPlaying() { return st.playing; }
        };
        videoBox.appendChild(ytIframe);
        status.textContent = 'الصوت المباشر مش متاح دلوقتي، بيشتغل عن طريق مشغّل يوتيوب';
        render();
    };

    // ----- الأزرار -----
    playBtn.addEventListener('click', () => {
        if (mode === 'loading') return;
        if (mode === 'lazy') { mode = 'loading'; playBtn.disabled = true; o.autoplay = true; boot(); return; }
        if (st.playing) { eng.pause(); } else { const pr = eng.play(); if (pr && pr.catch) pr.catch(() => {}); }
    });
    seek.addEventListener('input', () => { dragging = true; if (st.dur > 0) curEl.textContent = aiFmtTime(Number(seek.value) / 1000 * st.dur); });
    seek.addEventListener('change', () => { eng.seek(Number(seek.value) / 1000); dragging = false; });
    vol.addEventListener('input', () => { const v = Number(vol.value) / 100; eng.setVol(v); volIcon.textContent = v === 0 ? '🔇' : (v < 0.5 ? '🔉' : '🔊'); });
    volIcon.addEventListener('click', () => { vol.value = Number(vol.value) > 0 ? '0' : '100'; vol.dispatchEvent(new Event('input')); });
    q('.ai-mp-more').addEventListener('click', e => { e.stopPropagation(); menu.hidden = !menu.hidden; });
    const toast = m => { if (typeof showToast === 'function') showToast(m); else status.textContent = m; };
    q('.ai-mp-dl').addEventListener('click', async () => {
        const dlBtn = q('.ai-mp-dl');
        let url = streamUrl;
        if (!url) { status.textContent = '⏳ بجهّز ملف التنزيل...'; url = await aiResolveAudioStream(vid); }
        if (!url) { status.textContent = ''; toast('معرفتش أجهّز ملف للتنزيل دلوقتي، جرّب بعد شوية'); return; }
        dlBtn.disabled = true; status.textContent = '⬇️ بنزّل...';
        const base = String(item.title || 'audio').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 80) || 'audio';
        const save = (href, ext, blank) => { const a = document.createElement('a'); a.href = href; a.download = base + '.' + ext; if (blank) { a.target = '_blank'; a.rel = 'noopener'; } document.body.appendChild(a); a.click(); a.remove(); };
        try {
            const r = await fetch(url, { mode: 'cors' }); if (!r.ok) throw new Error('http ' + r.status);
            const b = await r.blob(); const ct = (b.type || r.headers.get('content-type') || '').toLowerCase();
            const ext = /webm/.test(ct) ? 'webm' : (/mpeg|mp3/.test(ct) ? 'mp3' : 'm4a');
            const obj = URL.createObjectURL(b); save(obj, ext, false); setTimeout(() => URL.revokeObjectURL(obj), 60000);
            status.textContent = '✅ اتنزّل'; setTimeout(() => { if (status.textContent === '✅ اتنزّل') status.textContent = ''; }, 3000);
        } catch (e) {
            save(url, 'm4a', true); status.textContent = 'فتحت الرابط للتنزيل (السيرفر منع التنزيل المباشر)';
        } finally { dlBtn.disabled = false; }
    });
    q('.ai-mp-close').addEventListener('click', () => {
        closed = true; try { eng.pause(); } catch (e) {}
        if (ytMsg) window.removeEventListener('message', ytMsg);
        if (card._au) { try { card._au.removeAttribute('src'); card._au.load(); } catch (e) {} }
        aiChatPlayers.delete(player); card.remove();
    });

    appendToAIMessages(card); messagesEl.scrollTop = messagesEl.scrollHeight;
    const boot = () => {
        status.textContent = '⏳ بجهّز الصوت...';
        aiResolveAudioStreams(vid).then(list => { if (closed) return; if (list.length) startAudio(list); else startYT(); }, () => { if (!closed) startYT(); });
    };
    if (o.lazy) { mode = 'lazy'; playBtn.disabled = false; status.textContent = ''; card._boot = boot; }
    else boot();
    return card;
}

function openAIYouTubePlayer(item, card, media, playButton){
    if(!item?.videoId || !card || !media || card.dataset.playing==='1') return;
    if(item._audio){ try{ card.remove(); }catch(e){} appendAIMediaPlayerCard(item,{autoplay:true}); return; }
    card.dataset.playing='1';
    media.innerHTML='';
    const player=document.createElement('div'); player.className='ai-youtube-player-shell';
    const iframe=document.createElement('iframe'); iframe.className='ai-youtube-player';
    iframe.src=`https://www.youtube.com/embed/${encodeURIComponent(item.videoId)}?autoplay=1&playsinline=1&controls=1&rel=0&modestbranding=1&fs=1`;
    iframe.title=item.title||'YouTube';
    iframe.setAttribute('allow','autoplay; encrypted-media; picture-in-picture; fullscreen; web-share');
    iframe.setAttribute('allowfullscreen',''); iframe.setAttribute('playsinline','');
    iframe.referrerPolicy='strict-origin-when-cross-origin';
    player.appendChild(iframe);
    const controls=document.createElement('div'); controls.className='ai-youtube-player-bar';
    const now=document.createElement('span'); now.textContent='▶️ يعمل داخل التطبيق';
    const actions=document.createElement('div'); actions.style.display='flex'; actions.style.gap='6px';
    const yt=document.createElement('a'); yt.href=item.url||`https://www.youtube.com/watch?v=${item.videoId}`; yt.target='_blank'; yt.rel='noopener noreferrer'; yt.className='ai-youtube-close'; yt.textContent='YouTube ↗';
    const close=document.createElement('button'); close.type='button'; close.className='ai-youtube-close'; close.textContent='إغلاق';
    close.addEventListener('click',()=>{
        card.dataset.playing='0'; media.innerHTML='';
        const img=document.createElement('img'); img.className='ai-youtube-thumb'; img.src=item.thumbnail||`https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`; img.alt='صورة مصغرة للفيديو'; img.loading='lazy';
        const p=document.createElement('button'); p.type='button'; p.className='ai-youtube-play'; p.setAttribute('aria-label','تشغيل الفيديو'); p.innerHTML='▶';
        media.append(img,p); p.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();openAIYouTubePlayer(item,card,media,p);}); img.addEventListener('click',()=>openAIYouTubePlayer(item,card,media,p));
    });
    actions.append(yt,close); controls.append(now,actions); player.appendChild(controls); media.appendChild(player);
}

// تغليف دوال الكروت عشان تتسجّل في المحادثة تلقائي (من غير ما نلمس كل مكان بيناديها)
(function aiWrapCardRecorders() {
    const wrapFn = (name, makeRecord) => {
        const orig = window[name]; if (typeof orig !== 'function') return;
        window[name] = function () {
            const r = orig.apply(this, arguments);
            if (!aiReplayingUI) { try { const rec = makeRecord.apply(null, arguments); if (rec) aiRecordCard(rec[0], rec[1]); } catch (e) {} }
            return r;
        };
    };
    wrapFn('appendAIBubble', (kind, text) => (kind === 'action' || kind === 'error') ? ['b', { kind, text: String(text == null ? '' : text) }] : null);
    wrapFn('appendAIMediaPlayerCard', item => item && item.videoId ? ['media', { item: { videoId: item.videoId, title: item.title, channel: item.channel, thumbnail: item.thumbnail, url: item.url } }] : null);
    wrapFn('appendAIYouTubeResults', items => Array.isArray(items) && items.length ? ['ytres', { items: items.map(x => ({ kind: x.kind, url: x.url, videoId: x.videoId, title: x.title, channel: x.channel, thumbnail: x.thumbnail, _audio: x._audio })) }] : null);
    wrapFn('appendAIWebResultCard', item => item && item.url ? ['web', { item: { url: item.url, title: item.title } }] : null);
    wrapFn('appendAIWebAudioBubble', item => item && item.url ? ['webaudio', { item: { url: item.url, title: item.title, creator: item.creator, source: item.source } }] : null);
})();

