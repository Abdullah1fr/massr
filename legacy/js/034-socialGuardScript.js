
/* حارس تحميل المنافسة والأصدقاء: لو social.js مجاش (كاش قديم/ملف مش واصل) بيحاول يجيبه تاني، ولو فشل بيظهر زرار يشرح السبب بدل ما القسم يختفي */
(function(){
'use strict';
function ready(){return typeof window.spTaskEvent==='function';}
function hasTile(){var h=document.getElementById('appModuleTiles');if(!h)return false;var ts=h.querySelectorAll('.more-feature-tile');for(var i=0;i<ts.length;i++){if(/المنافسة|الأصدقاء|الاصدقاء|تحدي/.test(ts[i].textContent||''))return true}return false}
function reason(){
 if(window.__socialLoadFailed)return 'ملف social.js مجاش على الجهاز ده (النت أو الملف مش مرفوع جنب index.html)';
 if(window.__socialErrs.length)return 'الملف اتحمّل بس فيه خطأ: '+window.__socialErrs[0];
 if(window.__socialHttp)return String(window.__socialHttp);
 return 'غالبًا نسخة قديمة محفوظة في كاش الجهاز';
}
function clean(){
 var jobs=[];
 try{if(navigator.serviceWorker)jobs.push(navigator.serviceWorker.getRegistrations().then(function(rs){return Promise.all(rs.map(function(r){return r.unregister()}))}))}catch(e){}
 try{if(window.caches)jobs.push(caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return k!=='tasmee-pack-v1'}).map(function(k){return caches.delete(k)}))}))}catch(e){}
 Promise.all(jobs).catch(function(){}).then(function(){location.reload()});
}
function entry(){
 var names=['spOpen','spShow','spOpenSocial','spOpenHome','spOpenFriends','spOpenCompetition'];
 for(var i=0;i<names.length;i++){if(typeof window[names[i]]==='function'){try{window[names[i]]();return true}catch(e){}}}
 return false;
}
function addTile(){
 try{registerAppTile({id:'socialGuardTile',icon:'🏆',label:'المنافسة والأصدقاء ⚠️',onClick:function(){
  if(ready()&&entry())return;
  if(confirm('قسم المنافسة والأصدقاء مش ظاهر على الجهاز ده.\nالسبب: '+reason()+'\n\nأعمل تحديث نظيف؟ (بيمسح نسخة الصفحة المخزّنة وبيعيد التحميل — بياناتك ومهامك ما بتتمسحش)'))clean();
 }})}catch(e){}
}
async function check(){
 if(ready()||hasTile())return;
 try{
  var r=await fetch('social.js?v=18&r='+Date.now(),{cache:'reload'});
  if(r.ok){var code=await r.text();
   if(/^\s*</.test(code))window.__socialHttp='السيرفر رجّع صفحة HTML بدل الملف (social.js مش مرفوع)';
   else{var s=document.createElement('script');s.textContent=code;document.head.appendChild(s)}}
  else window.__socialHttp='السيرفر رجّع '+r.status+' لملف social.js';
 }catch(e){window.__socialHttp='تعذر الوصول للملف (نت ضعيف أو مفيش اتصال)'}
 await new Promise(function(r){setTimeout(r,700)});
 if(ready()||hasTile()){try{showToast('المنافسة والأصدقاء اتحمّلوا ✅')}catch(e){}return}
 addTile();
}
window.addEventListener('load',function(){setTimeout(check,1500)});
})();
