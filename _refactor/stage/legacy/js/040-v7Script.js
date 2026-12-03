
/* ================= v7 ================= */
(function(){
'use strict';
const $=id=>document.getElementById(id),LS=localStorage;
const J=(k,d)=>{try{return JSON.parse(LS.getItem(k))||d}catch(e){return d}};
const toast=m=>{try{showToast(m)}catch(e){}};
const IC=(p,z)=>'<svg viewBox="0 0 24 24" width="'+(z||22)+'" height="'+(z||22)+'" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+p+'</svg>';
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const isDesk=()=>!!(window.__isDesk&&window.__isDesk());
const cid=()=>{try{return typeof aiActiveConvId!=='undefined'?aiActiveConvId:null}catch(e){return null}};

/* ---------- 1) زر الرجوع جنب التاريخ ---------- */
function goBack(){
 try{window.aiMob&&aiMob.close()}catch(e){}
 try{switchTab('more')}catch(e){}
}
function mountClock(){
 const bar=$('topClockBar');if(!bar||$('clkBack'))return;
 const b=document.createElement('button');b.id='clkBack';b.type='button';b.setAttribute('aria-label','رجوع');
 b.innerHTML=IC('<path d="M9 5l7 7-7 7"/>',20);b.addEventListener('click',goBack);
 const t=document.createElement('span');t.id='clkTitle';
 bar.insertBefore(t,bar.firstChild);bar.insertBefore(b,bar.firstChild);
}
function syncTitle(){
 const t=$('clkTitle'),src=$('subpageBackBarTitle');if(!t||!src)return;
 const sec=$('section-ai-assistant'),ai=sec&&sec.classList.contains('active');
 const txt=ai?'':(src.textContent||'').trim().replace(/^[^\p{L}\p{N}]+/u,'');
 if(t.textContent!==txt)t.textContent=txt;
 document.body.classList.toggle('clk-titled',!!txt);
}
const _st=window.switchTab;
if(typeof _st==='function'){window.switchTab=function(){const r=_st.apply(this,arguments);try{mountClock();syncTitle()}catch(e){}return r}}

/* ---------- 2) الملفات والمخرجات ---------- */
const lib={};
function b64FromText(t){return btoa(unescape(encodeURIComponent(t)))}
function safeName(n){return String(n||'ملف').replace(/[\\/:*?"<>|\u0000-\u001f]+/g,'_').slice(0,80)||'ملف'}
function saveOne(name,b64,mime){
 if(window.AndroidNative&&typeof AndroidNative.saveFileBase64==='function'){let ok=false;try{ok=AndroidNative.saveFileBase64(b64,name,mime)}catch(e){}return Promise.resolve(!!ok)}
 try{
  const bin=atob(b64),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
  const url=URL.createObjectURL(new Blob([u],{type:mime||'application/octet-stream'}));
  const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),4000);return Promise.resolve(true);
 }catch(e){return Promise.resolve(false)}
}
async function collect(){
 const out=[],id=cid();
 if(id!=null)J('app_ai_artifacts',[]).filter(a=>a.conv===id).forEach(a=>{
  const html=/<\/?[a-z][\s\S]*>/i.test(a.content||'');
  out.push({k:'art',id:a.id,title:a.title||'بدون عنوان',content:a.content||'',html:html,sub:html?'صفحة HTML · مخرج':'نص · مخرج',ext:html?'html':'txt',mime:html?'text/html':'text/plain'});
 });
 try{
  const fl=await aiFileList();
  fl.forEach(f=>{
   const mt=f.mime||'',img=mt.indexOf('image/')===0,ext=((f.name||'').split('.').pop()||mt.split('/')[1]||'FILE').slice(0,5).toUpperCase();
   const kb=f.size>1048576?(f.size/1048576).toFixed(1)+' MB':Math.max(1,Math.round(f.size/1024))+' KB';
   out.push({k:'file',id:f.id,title:f.name,img:img,mime:mt,part:f.part,sub:(img?'صورة':ext)+' · '+kb,ext:ext});
  });
 }catch(e){}
 return out;
}
function bytesOf(it){
 if(it.k==='art')return{name:safeName(it.title)+'.'+it.ext,b64:b64FromText(it.content),mime:it.mime};
 return{name:safeName(it.title),b64:it.part.inlineData.data,mime:it.mime||'application/octet-stream'};
}
let items=[],allItems=[],fsMode='files';
function ensureSheet(){
 if($('fsRoot'))return;
 const r=document.createElement('div');r.id='fsRoot';
 r.innerHTML='<div id="fsBox"><div class="gr"></div><div class="hd"><b>الملفات والمخرجات</b><button type="button" id="fsX" aria-label="إغلاق">'+IC('<path d="M6 6l12 12M18 6L6 18"/>',20)+'</button></div><div id="fsTabs"><button type="button" data-m="files" class="on">الملفات</button><button type="button" data-m="img">الصور</button></div><div id="fsList"></div><button type="button" id="fsAll">تنزيل الكل</button></div>';
 document.body.appendChild(r);
 const v=document.createElement('div');v.id='fsView';document.body.appendChild(v);
 r.addEventListener('click',e=>{if(e.target===r||e.target.closest('#fsX'))closeSheet()});
 $('fsAll').addEventListener('click',downloadAll);
 $('fsTabs').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;fsMode=b.dataset.m;fsApply();draw()});
 $('fsList').addEventListener('click',async e=>{
  const c=e.target.closest('.fsC');if(!c)return;const it=items[Number(c.dataset.i)];if(!it)return;
  if(e.target.closest('.dl')){dl(it);return}
  openItem(it);
 });
}
function closeSheet(){const r=$('fsRoot');if(r)r.classList.remove('on');try{const fv=$('fsView');if(fv){fv.classList.remove('on');fv.innerHTML=''}}catch(e){}}
async function openSheet(){
 ensureSheet();$('fsRoot').classList.add('on');
 $('fsList').innerHTML='<div class="fsEmp">لحظة…</div>';
 allItems=await collect();fsMode='files';fsApply();draw();
}
function fsApply(){
 items=allItems.filter(it=>fsMode==='img'?!!it.img:!it.img);
 const tb=$('fsTabs');if(tb)tb.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.m===fsMode));
}
function draw(){
 const L=$('fsList');
 if(!items.length){L.innerHTML='<div class="fsEmp">'+(fsMode==='img'?'مفيش صور في المحادثة دي لسه.':'مفيش ملفات أو مخرجات في المحادثة دي لسه.')+'</div>';$('fsAll').disabled=true;return}
 $('fsAll').disabled=false;
 L.innerHTML=items.map((it,i)=>{
  const th=it.img?'<img alt="" src="data:'+esc(it.mime)+';base64,'+it.part.inlineData.data+'">':esc((it.k==='art'?it.ext:it.ext).toUpperCase());
  return '<div class="fsC" data-i="'+i+'"><div class="th">'+th+'</div><div class="tx"><div class="tt">'+esc(it.title)+'</div><div class="ts">'+esc(it.sub)+'</div></div><button type="button" class="dl" aria-label="تنزيل">'+IC('<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',20)+'</button></div>';
 }).join('');
}
async function dl(it){const b=bytesOf(it);const ok=await saveOne(b.name,b.b64,b.mime);toast(ok?(window.AndroidNative?'تم حفظ الملف في مجلد التنزيلات ✅':'جاري تحميل الملف…'):'تعذر حفظ الملف ⚠️')}
async function downloadAll(){
 if(!items.length)return;
 if(window.AndroidNative&&typeof AndroidNative.saveFileBase64==='function'){
  let n=0;for(const it of items){const b=bytesOf(it);if(await saveOne(b.name,b.b64,b.mime))n++}
  toast(n?('تم حفظ '+n+' ملف في مجلد التنزيلات ✅'):'تعذر حفظ الملفات ⚠️');return;
 }
 if(items.length>1){
  try{
   const Z=await aiLib('JSZip'),z=new Z(),used={};
   items.forEach(it=>{const b=bytesOf(it);let n=b.name;if(used[n]){const p=n.lastIndexOf('.');n=p>0?n.slice(0,p)+'_'+used[n]+n.slice(p):n+'_'+used[n]}used[b.name]=(used[b.name]||0)+1;z.file(n,b.b64,{base64:true})});
   const base=await z.generateAsync({type:'base64'});
   await saveOne('ملفات-المحادثة.zip',base,'application/zip');toast('جاري تحميل الملفات…');return;
  }catch(e){}
 }
 for(const it of items){const b=bytesOf(it);await saveOne(b.name,b.b64,b.mime)}
 toast('جاري تحميل الملفات…');
}
function openItem(it){
 const v=$('fsView');
 const head='<div class="vh"><button type="button" data-k="x">رجوع</button><b>'+esc(it.title)+'</b><button type="button" data-k="d">تنزيل</button></div>';
 if(it.k==='art'){
  v.innerHTML=head+'<iframe sandbox="allow-scripts"></iframe>';
  v.querySelector('iframe').srcdoc='<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body dir="rtl" style="font-family:Tajawal,sans-serif;line-height:1.9;padding:16px">'+(it.html?it.content:'<pre style="white-space:pre-wrap;font:16px/1.9 Tajawal,sans-serif">'+esc(it.content)+'</pre>');
 }else if(it.img){
  v.innerHTML=head+'<div class="im"><img alt="" src="data:'+esc(it.mime)+';base64,'+it.part.inlineData.data+'"></div>';
 }else{dl(it);return}
 v.onclick=e=>{const k=e.target.dataset&&e.target.dataset.k;if(k==='x'){v.classList.remove('on');v.innerHTML=''}else if(k==='d')dl(it)};
 v.classList.add('on');
}
let filesSig='';
let artCache={k:'',n:0};
function filesCount(){
 let n=0;try{(aiChatHistory||[]).forEach(t=>(t.parts||[]).forEach(p=>{if(p&&!p.imageRef&&p.inlineData&&p.inlineData.data&&String(p.inlineData.mimeType||'').indexOf('image/')!==0)n++}))}catch(e){}
 const id=cid();
 if(id!=null){try{
  const raw=LS.getItem('app_ai_artifacts')||'[]',k=id+':'+raw.length;
  if(k!==artCache.k){artCache={k:k,n:raw.length>2?J('app_ai_artifacts',[]).filter(a=>a.conv===id).length:0}}
  n+=artCache.n;
 }catch(e){}}
 return n;
}
function mountFilesBtn(){
 const top=$('amTop');if(!top)return;
 let b=$('amTFiles');
 if(!b){
  b=document.createElement('button');b.type='button';b.id='amTFiles';b.className='amT-b';b.setAttribute('aria-label','الملفات');
  b.innerHTML=IC('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/>',22)+'<span class="fb" style="display:none"></span>';
  const ref=$('amTNew');top.insertBefore(b,ref||null);
  b.addEventListener('click',e=>{e.stopPropagation();openSheet()});
 }
 let hidden=false;try{hidden=!!(window.aiMob&&aiMob.isIncog())}catch(e){}
 const n=hidden?0:filesCount();
 const nv=$('amTNew');b.style.display=(nv&&nv.style.display!=='none'&&!hidden)?'':'none';
 const fb=b.querySelector('.fb');if(fb){fb.style.display=n?'':'none';fb.textContent=n>99?'99+':String(n)}
}
function wrapArtifacts(){
 try{
  const a=APP_ACTIONS&&APP_ACTIONS.create_artifact;if(!a||a.__v7)return;
  const h=a.handler;a.__v7=1;
  a.handler=function(){
   const before=(J('app_ai_artifacts',[])[0]||{}).id;
   const r=h.apply(this,arguments);
   Promise.resolve(window.aiMob&&aiMob.ensure()).catch(()=>null).then(id=>{
    try{
     const list=J('app_ai_artifacts',[]),x=list[0];
     if(x&&x.id!==before){x.conv=(id!=null?id:cid());LS.setItem('app_ai_artifacts',JSON.stringify(list))}
    }catch(e){}
   });
   return r;
  };
 }catch(e){}
}

/* بيقفل أي مشروع/مخرج شغّال (الـ iframe بيتمسح، فالسكربتات والصوت والمؤقتات بتقف فعلًا) */
window.aiCloseProjects=function(){let n=0;try{['amView','fsView'].forEach(id=>{const v=document.getElementById(id);if(!v)return;if(v.querySelector('iframe'))n++;v.classList.remove('on');v.innerHTML='';v._a=null})}catch(e){}return n};

/* ---------- تشغيل ---------- */
function boot(){
 try{mountClock();syncTitle()}catch(e){}
 try{wrapArtifacts()}catch(e){}
 try{mountFilesBtn()}catch(e){}
}
boot();
setInterval(boot,900);
/* انقطاع النت وقت المكالمة: نوضّح الحالة ونعيد الاتصال تلقائي أول ما يرجع */
window.addEventListener('offline',()=>{
 try{if(aiLiveCallActive&&aiLiveCallState!=='idle')setAIVoiceCallState('connecting','النت قطع','المكالمة هتكمّل أول ما النت يرجع')}catch(e){}
});
window.addEventListener('online',()=>{
 try{if(aiLiveCallActive&&(!aiLiveWs||aiLiveWs.readyState!==1)&&typeof reconnectAILiveSession==='function'&&aiLiveCallState!=='idle')reconnectAILiveSession('النت رجع… بنكمّل المكالمة')}catch(e){}
});
})();

