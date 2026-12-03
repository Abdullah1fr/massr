
(function(){
'use strict';
const LS=localStorage,$=id=>document.getElementById(id);
const J=(k,d)=>{try{return JSON.parse(LS.getItem(k))||d}catch(e){return d}};
const esc=s=>escapeHtmlAI(String(s==null?'':s));
const META=()=>J('app_ai_meta',{}),setM=(id,p)=>{const m=META();m[id]=Object.assign(m[id]||{},p);LS.setItem('app_ai_meta',JSON.stringify(m))};
const PROJ=()=>J('app_ai_projects',[]),sPROJ=l=>LS.setItem('app_ai_projects',JSON.stringify(l));
const ART=()=>J('app_ai_artifacts',[]),sART=l=>LS.setItem('app_ai_artifacts',JSON.stringify(l));
const strip=s=>String(s||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
const isH=a=>/<\/?[a-z][\s\S]*>/i.test(a.content||'');
const S=(p,z)=>'<svg viewBox="0 0 24 24" width="'+(z||22)+'" height="'+(z||22)+'" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+p+'</svg>';
const IC={
chat:S('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12z"/>'),
chatS:S('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12z"/>',18),
proj:S('<path d="M5 8h14l-1.4 11a1 1 0 0 1-.9.9H7.4a1 1 0 0 1-1-.9L5 8z"/><path d="M7 4.5h10M9 2h6"/>'),
art:S('<circle cx="8" cy="15" r="4.5"/><path d="M13 9.5V5a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6"/>'),
menu:S('<path d="M4 7h16M4 12h11M4 17h16"/>'),
filter:S('<path d="M5 4v6M5 14v6M12 4v2M12 10v10M19 4v10M19 18v2"/><circle cx="5" cy="12" r="2"/><circle cx="12" cy="8" r="2"/><circle cx="19" cy="16" r="2"/>'),
sel:S('<path d="M4 6l1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17M11 6h9M11 12h9M11 18h9"/>'),
trash:S('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>'),
arrow:S('<path d="M5 12h14M13 6l6 6-6 6"/>'),
x:S('<path d="M6 6l12 12M18 6L6 18"/>'),
plus:S('<path d="M12 5v14M5 12h14"/>'),
home:S('<path d="M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z"/>'),
dots:S('<circle cx="12" cy="5" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="12" cy="19" r="1.4"/>'),
newc:S('<path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 20 12z"/><path d="M12 9v6M9 12h6"/>'),
ghost:S('<path d="M12 3c-3.9 0-6 2.8-6 6.5V20l2-1.6 2 1.6 2-1.6 2 1.6 2-1.6 2 1.6V9.5C18 5.8 15.9 3 12 3z"/><circle cx="9.5" cy="10" r=".9" fill="currentColor"/><circle cx="14.5" cy="10" r=".9" fill="currentColor"/>',26),
share:S('<path d="M12 15V4M8 8l4-4 4 4M5 13v6h14v-6"/>',20),
pen:S('<path d="M4 20l1-4L16 5l3 3L8 19z"/>',20),
pin:S('<path d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7"/>',20),
fold:S('<path d="M5 8h14l-1.4 11a1 1 0 0 1-.9.9H7.4a1 1 0 0 1-1-.9L5 8z"/><path d="M7 4.5h10M9 2h6"/>',20),
trashS:S('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',20),
search:S('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>'),
check:S('<path d="M5 12.5l4.5 4.5L19 7"/>'),
more:S('<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>')
};
const ts=c=>{const v=c&&c.savedAt;return typeof v==='number'?v:(Date.parse(v)||0)};
const titleOf=c=>(c.title&&c.title!=='محادثة بدون عنوان')?c.title:deriveAIConversationTitle(c.history||[]);
const ago=t=>{if(!t)return'';const m=Math.floor((Date.now()-t)/6e4);if(m<1)return'الآن';if(m<60)return'قبل '+m+(m<11?' دقائق':' دقيقة');const h=Math.floor(m/60);if(h<24)return'قبل '+h+(h<11?' ساعات':' ساعة');const d=Math.floor(h/24);if(d<2)return'أمس';if(d<7)return'قبل '+d+' أيام';return new Date(t).toLocaleDateString('ar-EG',{day:'numeric',month:'long'})};
let view=null,q='',cf='all',sel=false,picked=new Set(),pf='own',af='all',at='all',root,lp=null,lpHit=false;
const convs=arch=>{const m=META();return getAIConversations().filter(c=>!!(m[c.id]||{}).arch===!!arch).sort((a,b)=>((m[b.id]||{}).pin?1:0)-((m[a.id]||{}).pin?1:0)||ts(b)-ts(a))};
function mount(){
 if($('amRoot'))return;
 root=document.createElement('div');root.id='amRoot';root.dir='rtl';
 root.innerHTML='<div id="amDim" data-a="dclose"></div><aside id="amDrawer"><h2>مدرب الإنتاجية</h2>'
 +'<button class="am-nav" data-a="go" data-v="chats">'+IC.chat+'<span>المحادثات</span></button>'
 +'<button class="am-nav" data-a="go" data-v="proj">'+IC.proj+'<span>المشاريع</span></button>'
 +'<button class="am-nav" data-a="go" data-v="art">'+IC.art+'<span>المخرجات</span></button>'
 +'<button class="am-nav" data-a="home">'+IC.home+'<span>الرئيسية</span></button>'
 +'<div class="am-sep"></div><div class="am-lbl">الأخيرة</div><div id="amRec"></div>'
 +'<div class="am-foot"><button class="am-pill" data-a="new"><span>محادثة جديدة</span>'+IC.plus+'</button><button class="am-av" data-a="set" aria-label="الإعدادات">⚙️</button></div></aside>'
 +'<div id="amPage"></div><div id="amSheet" data-a="sclose"><div class="am-sc" id="amSc"></div></div><div id="amView"></div>';
 document.body.appendChild(root);
 root.addEventListener('click',onClick);
 const pg=$('amPage');
 pg.addEventListener('input',e=>{if(e.target.id==='amQ'){q=e.target.value;list()}});
 pg.addEventListener('pointerdown',e=>{const r=e.target.closest('.am-row');if(view!=='chats'||!r||sel)return;lpHit=false;lp=setTimeout(()=>{lpHit=true;chatMenu(Number(r.dataset.id))},550)});
 ['pointerup','pointermove','pointercancel'].forEach(n=>pg.addEventListener(n,()=>{clearTimeout(lp)}));
 pg.addEventListener('contextmenu',e=>{if(e.target.closest('.am-row'))e.preventDefault()});
}
function rec(){$('amRec').innerHTML=convs(false).slice(0,9).map(c=>'<button class="am-rc" data-a="open" data-id="'+c.id+'">'+IC.chatS+'<span>'+esc(titleOf(c))+'</span></button>').join('')+'<button class="am-all" data-a="go" data-v="chats">كل المحادثات ‹</button>'}
function drawer(){mount();rec();root.classList.add('d');if(!incog)ensureActive().then(refresh).catch(()=>{})}
function dclose(){root&&root.classList.remove('d')}
function closeAll(){if(!root)return;dclose();$('amPage').classList.remove('on');window.aiCloseProjects();sclose();view=null;sel=false;picked.clear()}
function go(v){view=v;q='';sel=false;picked.clear();cf='all';page();dclose();$('amPage').classList.add('on')}
function page(){
 const T={chats:'المحادثات',proj:'المشاريع',art:'المخرجات'}[view];let h;
 if(view==='chats'&&sel)h='<div class="am-hd"><button data-a="selOff">'+IC.arrow+'</button><b>'+(picked.size?picked.size+' محددة':T)+'</b><span class="am-hg"><button data-a="mv"'+(picked.size?'':' disabled')+'>'+IC.proj+'</button><button data-a="del"'+(picked.size?'':' disabled')+'>'+IC.trash+'</button></span></div>';
 else h='<div class="am-hd"><button data-a="drawer">'+IC.menu+'</button><b>'+T+'</b><span class="am-hg"><button data-a="filt">'+IC.filter+'</button>'+(view==='chats'?'<button data-a="selOn">'+IC.sel+'</button>':'')+'<button data-a="close" aria-label="رجوع للمحادثة">'+IC.x+'</button></span></div>';
 h+='<div class="am-sw"><input id="amQ" placeholder="'+({chats:'بحث في المحادثات',proj:'بحث في المشاريع',art:'بحث في المخرجات'}[view])+'" value="'+esc(q)+'"><span>'+IC.search+'</span></div><div id="amList"></div>';
 if(view==='chats'&&!sel)h+='<button class="am-pill am-fab" data-a="new"><span>محادثة جديدة</span>'+IC.plus+'</button>';
 if(view==='proj')h+='<button class="am-pill am-fab" data-a="newP"><span>مشروع جديد</span>'+IC.plus+'</button>';
 $('amPage').innerHTML=h;list();
}
const emp=(i,t)=>'<div class="am-emp">'+IC[i]+'<div>'+t+'</div></div>';
function list(){
 const el=$('amList');if(!el)return;const m=META();let h='';
 if(view==='chats'){
  const l=convs(cf==='arch').filter(c=>(cf!=='pin'||(m[c.id]||{}).pin)&&(!q||titleOf(c).includes(q)));
  h=l.map(c=>'<div class="am-row'+(picked.has(c.id)?' on':'')+'" data-a="row" data-id="'+c.id+'"><span class="am-ci">'+IC.chat+'</span><div class="am-rm"><div class="am-rt">'+esc(titleOf(c))+'</div><div class="am-rs">'+((m[c.id]||{}).pin?'📌 ':'')+ago(ts(c))+'</div></div>'+(sel?'<span class="am-chk'+(picked.has(c.id)?' on':'')+'">'+(picked.has(c.id)?IC.check:'')+'</span>':'')+'</div>').join('')||emp('chat',cf==='pin'?'مفيش محادثات مثبّتة. اضغط مطوّلًا على أي محادثة لتثبيتها.':cf==='arch'?'مفيش محادثات مؤرشفة.':'مفيش محادثات لسه.');
 }else if(view==='proj'){
  const act=LS.getItem('app_ai_proj'),l=PROJ().filter(p=>(pf==='arch')===!!p.arch&&(!q||String(p.name).includes(q))).sort((a,b)=>b.id-a.id);
  h=l.map(p=>'<div class="am-card'+(act==p.id?' act':'')+'" data-a="prow" data-id="'+p.id+'"><div class="am-cm"><div class="am-rt">'+esc(p.name)+'</div><div class="am-rs">'+esc(p.ins||'مفيش تعليمات')+'</div><div class="am-rs">'+Object.values(m).filter(z=>z.proj==p.id).length+' محادثة'+(act==p.id?' · شغّال دلوقتي':'')+'</div></div><button class="am-more" data-a="pmore" data-id="'+p.id+'">'+IC.more+'</button></div>').join('')||emp('proj',pf==='arch'?'مفيش مشاريع مؤرشفة.':'أنشئ مشروعًا لتنظيم المحادثات مع المدرب حول موضوع أو مجموعة مستندات.');
 }else{
  const l=ART().filter(a=>(af==='all'||a.star)&&(at==='all'||(at==='html')===isH(a))&&(!q||String(a.title).includes(q)||strip(a.content).includes(q)));
  h=l.map(a=>'<div class="am-card" data-a="arow" data-id="'+a.id+'"><div class="am-cm"><div class="am-rt">'+(a.star?'⭐ ':'')+esc(a.title)+'</div><div class="am-rs">'+esc(strip(a.content).slice(0,70))+'</div><div class="am-rs">'+new Date(a.id).toLocaleDateString('ar-EG',{day:'numeric',month:'long'})+'</div></div><button class="am-more" data-a="amore" data-id="'+a.id+'">'+IC.more+'</button><div class="am-th">'+IC.art+'</div></div>').join('')||emp('art','هتبني إيه بالمخرجات؟ أي خطة أو ملخص أو جدول المدرب يكتبه بيتحفظ هنا.');
 }
 el.innerHTML=h;
}
function sheet(items){
 $('amSc').innerHTML=items.map((it,i)=>it?'<button class="am-si'+(it[2]?' dn':'')+'" data-a="si" data-i="'+i+'"><span>'+it[0]+'</span>'+(it[3]?'<i>✓</i>':'')+'</button>':'<div class="am-sep"></div>').join('');
 $('amSc')._it=items;$('amSheet').classList.add('on');
}
const sclose=()=>{const s=$('amSheet');s&&s.classList.remove('on')};
function filt(){
 const f=(set,v)=>()=>{set(v);page()};
 if(view==='chats')sheet([['الكل',f(v=>cf=v,'all'),0,cf==='all'],['المثبّتة',f(v=>cf=v,'pin'),0,cf==='pin'],['المؤرشفة',f(v=>cf=v,'arch'),0,cf==='arch']]);
 else if(view==='proj')sheet([['مشاريعي',f(v=>pf=v,'own'),0,pf==='own'],['المؤرشفة',f(v=>pf=v,'arch'),0,pf==='arch']]);
 else sheet([['الكل',f(v=>af=v,'all'),0,af==='all'],['المثبّتة ⭐',f(v=>af=v,'star'),0,af==='star'],null,['كل الأنواع',f(v=>at=v,'all'),0,at==='all'],['صفحات HTML',f(v=>at=v,'html'),0,at==='html'],['نصوص',f(v=>at=v,'txt'),0,at==='txt']]);
}
async function openChat(id){const x=META()[id]||{};if(x.proj&&!LS.getItem('app_ai_proj'))LS.setItem('app_ai_proj',x.proj);setM(id,{read:1});closeAll();let pr;try{pr=loadAIConversation(id)}catch(e){}setIncog(false);try{await pr}catch(e){}refresh();topbar()}
function chatMenu(id){
 const x=META()[id]||{},c=getAIConversations().find(z=>z.id===id);if(!c)return;
 sheet([[x.pin?'إلغاء التثبيت':'تثبيت',()=>{setM(id,{pin:!x.pin});list()}],
 ['إعادة تسمية',()=>{const n=prompt('العنوان',titleOf(c));if(n&&n.trim()){const l=getAIConversations(),z=l.find(k=>k.id===id);z.title=n.trim();saveAIConversationsList(l);list()}}],
 ['إضافة لمشروع',()=>setTimeout(()=>moveTo([id]),0)],
 [x.arch?'إلغاء الأرشفة':'أرشفة',()=>{setM(id,{arch:!x.arch});list()}],null,
 ['حذف',()=>{Promise.resolve(deleteAIConversation(id)).then(()=>{list()})},1]]);
}
function moveTo(ids){
 const done=p=>()=>{ids.forEach(i=>setM(i,{proj:p}));sel=false;picked.clear();page()};
 sheet([...PROJ().filter(p=>!p.arch).map(p=>[esc(p.name),done(p.id)]),['بدون مشروع',done(0)]]);
}
async function delSel(){
 const ids=[...picked];if(!ids.length||!confirm('تحذف '+ids.length+' محادثة نهائيًا؟'))return;
 const all=getAIConversations(),gone=all.filter(c=>picked.has(c.id));saveAIConversationsList(all.filter(c=>!picked.has(c.id)));
 if(picked.has(aiActiveConvId))setAIActiveConv(null);
 try{await deleteAIChatImagesFromDB(gone.flatMap(c=>collectAIImageRefsFromHistory(c.history)))}catch(e){}
 picked.clear();sel=false;page();
}
function projMenu(id){
 const p=PROJ().find(z=>z.id==id);if(!p)return;const save=()=>{sPROJ(PROJ().map(z=>z.id==id?p:z));list()};
 sheet([['تعديل',()=>{const n=prompt('اسم المشروع',p.name);if(!n||!n.trim())return;const i=prompt('تعليمات المشروع',p.ins||'');p.name=n.trim();p.ins=(i||'').trim();save()}],
 [p.arch?'استرجاع':'أرشفة',()=>{p.arch=!p.arch;save()}],null,
 ['حذف',()=>{if(!confirm('حذف المشروع؟'))return;sPROJ(PROJ().filter(z=>z.id!=id));if(LS.getItem('app_ai_proj')==id)LS.removeItem('app_ai_proj');list()},1]]);
}
function artMenu(id){
 const a=ART().find(z=>z.id==id);if(!a)return;const save=()=>{sART(ART().map(z=>z.id==id?a:z));list()};
 sheet([[a.star?'إلغاء التثبيت':'تثبيت ⭐',()=>{a.star=!a.star;save()}],
 ['إعادة تسمية',()=>{const n=prompt('العنوان',a.title);if(n&&n.trim()){a.title=n.trim();save()}}],null,
 ['حذف',()=>{if(confirm('تحذف المخرج؟')){sART(ART().filter(z=>z.id!=id));list()}},1]]);
}
function viewArt(id){
 const a=ART().find(z=>z.id==id);if(!a)return;const v=$('amView'),h=isH(a);
 v.innerHTML='<div class="am-hd"><button data-a="vclose">'+IC.arrow+'</button><b>'+esc(a.title)+'</b><span class="am-hg"><button data-a="vcopy">نسخ</button></span></div><iframe sandbox="allow-scripts"></iframe>';
 v.querySelector('iframe').srcdoc='<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body dir="rtl" style="font-family:Tajawal,sans-serif;line-height:1.9;padding:16px">'+(h?a.content:'<pre style="white-space:pre-wrap;font:16px/1.9 Tajawal,sans-serif">'+esc(a.content)+'</pre>');
 v._a=a;v.classList.add('on');
}
function onClick(e){
 if(!e.target.closest('#amPop'))closePop();
 const t=e.target.closest('[data-a]');if(!t)return;const a=t.dataset.a,id=t.dataset.id!=null?Number(t.dataset.id):null;
 if(a==='dclose')dclose();
 else if(a==='go')go(t.dataset.v);
 else if(a==='drawer'){rec();root.classList.add('d')}
 else if(a==='close')closeAll();
 else if(a==='open')openChat(id);
 else if(a==='new'){closeAll();try{startFreshAIChat()}catch(x){}setIncog(false)}
 else if(a==='home'){closeAll();try{switchTab('more')}catch(x){}}
 else if(a==='set'){closeAll();try{closeSectionOpenSettings()}catch(x){}}
 else if(a==='filt')filt();
 else if(a==='selOn'){sel=true;picked.clear();page()}
 else if(a==='selOff'){sel=false;picked.clear();page()}
 else if(a==='row'){if(lpHit){lpHit=false;return}if(sel){picked.has(id)?picked.delete(id):picked.add(id);page()}else openChat(id)}
 else if(a==='del')delSel();
 else if(a==='mv')moveTo([...picked]);
 else if(a==='newP'){const n=prompt('اسم المشروع');if(!n||!n.trim())return;const i=prompt('تعليمات المشروع (اختياري)')||'';const l=PROJ();l.push({id:Date.now(),name:n.trim(),ins:i.trim()});sPROJ(l);list()}
 else if(a==='prow'){const c=LS.getItem('app_ai_proj');c==id?LS.removeItem('app_ai_proj'):LS.setItem('app_ai_proj',id);list()}
 else if(a==='pmore')projMenu(id);
 else if(a==='arow')viewArt(id);
 else if(a==='amore')artMenu(id);
 else if(a==='vclose')window.aiCloseProjects();
 else if(a==='vcopy'){try{navigator.clipboard.writeText($('amView')._a.content)}catch(x){}}
 else if(a==='sclose'){if(e.target.id==='amSheet')sclose()}
 else if(a==='si'){const it=$('amSc')._it[Number(t.dataset.i)];sclose();if(it)it[1]()}
}
/* ===== نظام المحادثة المؤقتة + مزامنة المحادثة الحالية + شريط الشات العلوي ===== */
const D=()=>!!(window.__isDesk&&window.__isDesk());
let incog=false,st=null;
function setIncog(v){incog=!!v;window.__aiIncog=incog;document.body.classList.toggle('am-incog',incog);topbar()}
const _persist=window.persistAIChatState;
window.persistAIChatState=function(){if(incog)return;const r=_persist.apply(this,arguments);schedSync();return r};
const _arch=window.archiveCurrentAIChatIfNeeded;
window.archiveCurrentAIChatIfNeeded=function(){if(incog){window.__aiLastArchivedId=null;return Promise.resolve(null)}return _arch.apply(this,arguments)};
const hasChat=()=>Array.isArray(aiChatHistory)&&aiChatHistory.length>0;
async function ensureActive(){
 if(incog||!hasChat())return aiActiveConvId;
 const tok=aiChatSessionToken;
 const id=await archiveCurrentAIChatIfNeeded();
 if(tok!==aiChatSessionToken)return aiActiveConvId;
 if(id!=null&&aiActiveConvId!==id)setAIActiveConv(id);
 return id!=null?id:aiActiveConvId;
}
function schedSync(){if(D()||incog)return;clearTimeout(st);st=setTimeout(()=>{ensureActive().then(()=>{refresh();topbar()}).catch(()=>{})},500)}
function refresh(){if(!root)return;if(root.classList.contains('d'))rec();if($('amPage').classList.contains('on')&&view&&$('amList'))list()}
function curTitle(){const c=getAIConversations().find(z=>z.id===aiActiveConvId);return c?titleOf(c):deriveAIConversationTitle(aiChatHistory)}
function mountTop(){
 if($('amTop'))return;const bar=$('subpageBackBar');if(!bar)return;
 const d=document.createElement('div');d.id='amTop';d.dir='rtl';
 d.innerHTML='<button class="amT-b" data-t="drawer" aria-label="القائمة">'+IC.menu+'</button><div id="amTT"></div>'
 +'<button class="amT-b" id="amTNew" data-t="new" aria-label="محادثة جديدة">'+IC.newc+'</button>'
 +'<button class="amT-b" id="amTMore" data-t="more" aria-label="المزيد">'+IC.dots+'</button>'
 +'<button class="amT-b" id="amTGhost" data-t="ghost" aria-label="محادثة مؤقتة">'+IC.ghost+'</button>'
 +'<button class="amT-b" id="amTX" data-t="x" aria-label="إنهاء المحادثة المؤقتة">'+IC.x+'</button>';
 bar.appendChild(d);
 d.addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(!b)return;e.stopPropagation();const t=b.dataset.t;
  if(t==='drawer'){closePop();drawer()}
  else if(t==='new'){try{startFreshAIChat()}catch(x){}setIncog(false)}
  else if(t==='more')chatPop(b);
  else if(t==='ghost'){setIncog(true)}
  else if(t==='x'){try{startFreshAIChat()}catch(x){}setIncog(false)}});
}
function topbar(){
 const sec=$('section-ai-assistant'),on=!D()&&!!sec&&sec.classList.contains('active');
 document.body.classList.toggle('am-ai-top',on);
 if(!on)return;mountTop();mount();
 const es=$('aiChatEmptyState');
 if(es&&!es.querySelector('#amIncog')){const g=document.createElement('div');g.id='amIncog';g.innerHTML=IC.ghost.replace(/width="26" height="26"/,'width="46" height="46"')+'<div style="font-weight:800;font-size:1.05rem;color:var(--text-primary)">محادثة مؤقتة</div><div>المحادثات المؤقتة مش بتتحفظ في سجلك، ومفيهاش ذاكرة، ومش بتشوف محادثاتك التانية.</div>';es.appendChild(g)}
 const e=!hasChat();
 $('amTT').textContent=incog?'محادثة مؤقتة':(e?'':curTitle());
 $('amTNew').style.display=(!e&&!incog)?'':'none';$('amTMore').style.display=(!e&&!incog)?'':'none';
 $('amTGhost').style.display=(e&&!incog)?'':'none';$('amTX').style.display=incog?'':'none';
}
function closePop(){const p=$('amPop');if(p)p.classList.remove('on')}
async function chatPop(btn){
 mount();const id=await ensureActive();if(id==null)return;
 const c=getAIConversations().find(z=>z.id===id);if(!c)return;const x=META()[id]||{};
 let p=$('amPop');if(!p){p=document.createElement('div');p.id='amPop';root.appendChild(p)}
 const it=[['مشاركة',IC.share,()=>{const txt=($('aiChatMessages')||{}).innerText||'';if(navigator.share)navigator.share({title:titleOf(c),text:txt}).catch(()=>{});else{try{navigator.clipboard.writeText(txt);showToast('اتنسخت المحادثة 📋')}catch(e){}}}],
 ['إعادة تسمية',IC.pen,()=>{const n=prompt('العنوان',titleOf(c));if(n&&n.trim()){const l=getAIConversations(),z=l.find(k=>k.id===id);if(z){z.title=n.trim();saveAIConversationsList(l);topbar();refresh()}}}],
 [x.pin?'إلغاء التثبيت':'تثبيت',IC.pin,()=>{setM(id,{pin:!x.pin});refresh()}],
 ['إضافة لمشروع',IC.fold,()=>setTimeout(()=>moveTo([id]),0)],
 ['حذف',IC.trashS,async()=>{clearTimeout(st);await deleteAIConversation(id);if(!getAIConversations().some(z=>z.id===id)){aiChatHistory=[];try{startFreshAIChat()}catch(e){}}topbar();refresh()},1]];
 p._it=it;
 p.innerHTML='<div class="amP-h">'+esc(titleOf(c))+'</div>'+it.map((m,i)=>'<button class="amP-i'+(m[3]?' dn':'')+'" data-i="'+i+'"><span>'+m[0]+'</span>'+m[1]+'</button>').join('');
 const r=btn.getBoundingClientRect();p.style.top=(r.bottom+8)+'px';p.style.left='12px';p.classList.add('on');
 p.onclick=ev=>{const b=ev.target.closest('[data-i]');if(!b)return;ev.stopPropagation();p.classList.remove('on');p._it[Number(b.dataset.i)][2]()};
}
document.addEventListener('click',e=>{if(!e.target.closest('#amPop,#amTMore'))closePop()});
setInterval(()=>{try{topbar()}catch(e){}},700);
try{new MutationObserver(()=>{try{topbar()}catch(e){}}).observe($('section-ai-assistant'),{attributes:true,attributeFilter:['class']})}catch(e){}
window.aiMob={drawer:drawer,close:closeAll,refresh:()=>{refresh();topbar()},ensure:ensureActive,isIncog:()=>incog};

})();
