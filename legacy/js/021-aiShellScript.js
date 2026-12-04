
(function(){
const D=()=>window.__isDesk(),$=s=>document.querySelector(s),LS=localStorage,esc=s=>escapeHtmlAI(String(s==null?'':s));
const J=(k,d)=>{try{return JSON.parse(LS.getItem(k))||d}catch(e){return d}};
const nav={s:[typeof aiActiveConvId!=='undefined'?aiActiveConvId:null],i:0,skip:false,left:null};
const ex=id=>id==null||getAIConversations().some(c=>c.id===id);
const step=d=>{for(let j=nav.i+d;j>=0&&j<nav.s.length;j+=d)if(ex(nav.s[j]))return j;return -1};let sort='new',q='',view='chats',zoom=1;
const ic=p=>`<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
function dlg(t,f,cb){const o=document.createElement('div');o.className='aiDlgO';o.innerHTML=`<div class="aiDlg"><h3>${t}</h3>${f.map(x=>`<label>${x.l}</label>${x.a?'<textarea rows="7"></textarea>':'<input>'}`).join('')}<div class="r"><button class="ok">حفظ</button><button class="no">إلغاء</button></div></div>`;
 const el=[...o.querySelectorAll('input,textarea')];f.forEach((x,i)=>el[i].value=x.v||'');
 o.onclick=e=>{if(e.target===o||e.target.classList.contains('no'))o.remove();if(e.target.classList.contains('ok')){cb(el.map(x=>x.value.trim()));o.remove()}};
 document.body.appendChild(o);el[0].focus()}
const proj=()=>J('app_ai_projects',[]);
const A={
 toggle(){document.body.classList.toggle('ai-side-off');setTimeout(()=>window.fitAIAssistantHeight&&fitAIAssistantHeight(),60)},
 new(){view='chats';draw();startFreshAIChat()},
 go(d){const j=step(d);if(j<0)return;const from=nav.i;nav.i=j;nav.skip=true;nav.left=null;view='chats';const x=nav.s[j];const pr=x==null?startFreshAIChat():loadAIConversation(x);if(nav.left!=null)nav.s[from]=nav.left;Promise.resolve(pr).finally(()=>{nav.skip=false;draw()})},
 view(v){view=view===v?'chats':v;draw()},
 sort(){sort=sort==='new'?'old':'new';draw()},
 q(v){q=v;draw()},
 focusQ(){const i=$('#aiQ');if(i){document.body.classList.remove('ai-side-off');i.focus()}},
 custom(){dlg('تخصيص المدرب',[{l:'تعليمات تخلّي المدرب يتعامل معاك بطريقتك (الأسلوب، اللهجة، أهدافك...)',a:1,v:LS.getItem('app_ai_custom')||''}],r=>LS.setItem('app_ai_custom',r[0]))},
 newProj(){dlg('مشروع جديد',[{l:'اسم المشروع'},{l:'تعليمات المشروع (اختياري)',a:1}],r=>{if(!r[0])return;const p=proj();p.push({id:Date.now(),name:r[0],ins:r[1]});LS.setItem('app_ai_projects',JSON.stringify(p));draw()})},
 editProj(id){const p=proj(),x=p.find(z=>z.id==id);if(!x)return;dlg('تعديل المشروع',[{l:'اسم المشروع',v:x.name},{l:'تعليمات المشروع',a:1,v:x.ins}],r=>{if(!r[0])return;x.name=r[0];x.ins=r[1];LS.setItem('app_ai_projects',JSON.stringify(p));draw()})},
 delProj(id){if(!confirm('حذف المشروع؟'))return;LS.setItem('app_ai_projects',JSON.stringify(proj().filter(z=>z.id!=id)));if(LS.getItem('app_ai_proj')==id)LS.removeItem('app_ai_proj');draw()},
 pick(id){id?LS.setItem('app_ai_proj',id):LS.removeItem('app_ai_proj');draw()},
 ren(id){const l=getAIConversations(),c=l.find(z=>z.id===id);if(!c)return;dlg('إعادة تسمية',[{l:'العنوان',v:c.title}],r=>{if(r[0]){c.title=r[0];saveAIConversationsList(l);draw()}})},
 exp(){const t=($('#aiChatMessages')||{}).innerText||'';const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t],{type:'text/plain;charset=utf-8'}));a.download='محادثة-المدرب.txt';a.click()},
 zoom(d){zoom=d?Math.min(1.5,Math.max(.8,zoom+d)):1;document.body.style.setProperty('--aiz',zoom)},
 paste(){navigator.clipboard.readText().then(t=>{const i=$('#aiChatInput');if(i){i.value+=t;i.focus()}}).catch(()=>{})},
 help(m){alert(m)}
};
window.aiShell=A;
const F={type:'all',st:'active',act:'all',grp:'none',srt:'act'};
const M=()=>J('app_ai_meta',{}),sM=(id,p)=>{const m=M();m[id]=Object.assign(m[id]||{},p);LS.setItem('app_ai_meta',JSON.stringify(m))};
const ART=()=>J('app_ai_artifacts',[]),sART=a=>LS.setItem('app_ai_artifacts',JSON.stringify(a));
const strip=s=>String(s||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
const tk={},isTask=c=>tk[c.id]!==undefined?tk[c.id]:(tk[c.id]=JSON.stringify(c.history||[]).indexOf('functionCall')>-1);
const pgEl=document.createElement('div');pgEl.id='aiPage';
let pops=[],pq='',aq='',atab='all',psort='new';
const closeP=()=>{pops.forEach(p=>p.remove());pops=[]};
function subW(items){let m=0;items.forEach(it=>{if(it&&Array.isArray(it[1])){const t=document.createElement('div');t.className='aiPop';t.dir='rtl';t.style.cssText+='visibility:hidden;left:0;top:0';it[1].forEach(z=>{if(!z)return;const r=document.createElement('div');r.className='r';r.innerHTML='<span>'+esc(z[0])+'</span><small>'+esc(z[2]||'')+(z[3]?' ✓':'')+(Array.isArray(z[1])?' ‹':'')+'</small>';t.appendChild(r)});document.body.appendChild(t);m=Math.max(m,t.offsetWidth);t.remove()}});return m}
function pop(x,y,items,lvl,o){lvl=lvl||0;pops.slice(lvl).forEach(p=>p.remove());pops=pops.slice(0,lvl);
 const d=document.createElement('div');d.className='aiPop';d.dir='rtl';
 items.forEach(it=>{if(!it){d.insertAdjacentHTML('beforeend','<hr>');return}
  const sub=Array.isArray(it[1]),r=document.createElement('div');r.className='r'+(it[4]?' dn':'');
  r.innerHTML=`<span>${esc(it[0])}</span><small>${esc(it[2]||'')}${it[3]?' ✓':''}${sub?' ‹':''}</small>`;
  const opn=()=>{const b=r.getBoundingClientRect();pop(b.left,b.top-6,it[1],lvl+1,{sub:d})};
  r.onmouseenter=()=>{if(sub)opn();else{pops.slice(lvl+1).forEach(p=>p.remove());pops=pops.slice(0,lvl+1)}};
  r.onclick=e=>{e.stopPropagation();if(sub)opn();else{closeP();it[1]()}};
  d.appendChild(r)});
 d.style.left='0px';d.style.top=y+'px';document.body.appendChild(d);pops.push(d);
 {const w=d.offsetWidth,vw=innerWidth;let L=x;
  if(o&&o.sub){const p=o.sub.getBoundingClientRect(),lx=p.left-w-4,rx=p.right+4;L=lx>=8?lx:(rx+w<=vw-8?rx:Math.max(8,lx))}
  else if(o&&o.r!=null){const sw=subW(items);L=Math.max(o.r-w,(sw?sw+12:0)+8)}
  L=Math.max(8,Math.min(L,vw-w-8));d.style.left=L+'px'}
 const b=d.getBoundingClientRect();if(b.bottom>innerHeight)d.style.top=Math.max(8,innerHeight-b.height-8)+'px';
 return d}
document.addEventListener('click',closeP);
const addArt=(t,c)=>{const a=ART(),id=Date.now();a.unshift({id,title:t,content:c});sART(a);return id};
Object.assign(A,{
 filter(e){e.stopPropagation();const b=e.currentTarget.getBoundingClientRect();
  const so=(k,arr)=>arr.map(z=>z&&[z[0],()=>{F[k]=z[1];draw()},'',F[k]===z[1]]);
  const T=[['الكل','all'],['محادثات','chat'],['مهام','task']],S=[['نشطة','active'],['مؤرشفة','arch'],['الكل','all']],AC=[['الكل','all'],['اليوم',1],['آخر ٧ أيام',7],['آخر ٣٠ يوم',30]],
  G=[['التاريخ','date'],['النوع','type'],['غير المقروءة','unread'],['الحالة','state'],['مجموعات مخصصة','custom'],null,['بدون','none']],SR=[['الاسم','name'],['تاريخ الإنشاء','new'],['آخر نشاط','act']];
  const nm=(a,k)=>(a.find(z=>z&&z[1]===F[k])||[''])[0];
  pop(b.left,b.bottom+6,[['النوع',so('type',T),nm(T,'type')],['الحالة',so('st',S),nm(S,'st')],['آخر نشاط',so('act',AC),nm(AC,'act')],null,['التجميع حسب',so('grp',G),nm(G,'grp')],['الترتيب حسب',so('srt',SR),nm(SR,'srt')]],0,{r:b.right,reserve:190})},
 open(id){view='chats';const x=M()[id]||{};if(x.proj&&!LS.getItem('app_ai_proj'))LS.setItem('app_ai_proj',x.proj);sM(id,{read:1});draw(1);page();loadAIConversation(id)},
 cm(e,id){e.stopPropagation();const b=e.currentTarget.getBoundingClientRect(),x=M()[id]||{},P=proj(),gs=[...new Set(Object.values(M()).map(z=>z.group).filter(Boolean))];
  const u=p=>{sM(id,p);draw(1)};
  pop(b.right,b.bottom+4,[[x.pin?'إلغاء التثبيت':'تثبيت',()=>u({pin:!x.pin})],['إعادة تسمية',()=>A.ren(id)],
   ['إضافة لمشروع',[...P.map(p=>[p.name,()=>u({proj:p.id}),'',x.proj==p.id]),['بدون مشروع',()=>u({proj:0}),'',!x.proj],['＋ مشروع جديد',()=>A.newProj()]]],
   ['نقل لمجموعة',[...gs.map(g=>[g,()=>u({group:g}),'',x.group===g]),['＋ مجموعة جديدة',()=>dlg('مجموعة جديدة',[{l:'اسم المجموعة'}],r=>{if(r[0])u({group:r[0]})})],['إزالة من المجموعة',()=>u({group:''})]]],
   [x.arch?'إلغاء الأرشفة':'أرشفة',()=>u({arch:!x.arch})],null,
   ['حذف',()=>Promise.resolve(deleteAIConversation(id)).then(()=>draw(1)),'',0,1]],0,{r:b.right,reserve:190})},
 pf(v){pq=v;fill()},af(v){aq=v;fill()},pSort(){psort=psort==='new'?'old':'new';fill()},tab(t){atab=t;page()},
 newArt(){dlg('Artifact جديد',[{l:'العنوان'},{l:'المحتوى (نص أو HTML)',a:1}],r=>{if(r[0]){addArt(r[0],r[1]);draw()}})},
 am(e,id){e.stopPropagation();const b=e.currentTarget.getBoundingClientRect(),a=ART().find(z=>z.id==id);if(!a)return;
  pop(b.right,b.bottom+4,[[a.star?'إلغاء النجمة':'نجمة',()=>{a.star=!a.star;sART(ART().map(z=>z.id==id?a:z));draw()}],
   ['إعادة تسمية',()=>dlg('إعادة تسمية',[{l:'العنوان',v:a.title}],r=>{if(r[0]){a.title=r[0];sART(ART().map(z=>z.id==id?a:z));draw()}})],null,
   ['حذف',()=>{if(confirm('تحذف الـ Artifact؟')){sART(ART().filter(z=>z.id!=id));draw()}},'',0,1]],0,{r:b.right,reserve:190})},
 art(id){const a=ART().find(z=>z.id==id);if(!a)return;const o=document.createElement('div');o.className='aiArtO';
  const html=/<\/?[a-z][\s\S]*>/i.test(a.content),doc=html?a.content:`<pre style="white-space:pre-wrap;font:16px/1.9 Tajawal,sans-serif">${esc(a.content)}</pre>`;
  o.innerHTML=`<div class="aiArt"><div class="ah"><b>${esc(a.title)}</b><span><button data-k="c">نسخ</button><button data-k="d">تنزيل</button><button data-k="x">إغلاق</button></span></div><iframe sandbox="allow-scripts"></iframe></div>`;
  o.querySelector('iframe').srcdoc='<meta charset="utf-8"><body dir="rtl" style="font-family:Tajawal,sans-serif;line-height:1.9;padding:20px">'+doc;
  o.onclick=e=>{const k=e.target.dataset&&e.target.dataset.k;if(e.target===o||k==='x')o.remove();
   if(k==='c')navigator.clipboard.writeText(a.content).catch(()=>{});
   if(k==='d'){const l=document.createElement('a');l.href=URL.createObjectURL(new Blob([a.content],{type:html?'text/html':'text/plain'}));l.download=a.title+(html?'.html':'.txt');l.click()}};
  document.body.appendChild(o)}
});
const empty=(a,b,f,t)=>`<div class="emp"><div class="ei">▦</div><b>${a}</b><p>${b}</p><button onclick="${f}">${t}</button></div>`;
function fill(){const G=$('#aiPG');if(!G)return;
 if(view==='proj'){const sb=$('#aiSortBtn');if(sb){const n=proj().length;sb.disabled=n<2;sb.title=n<2?'الترتيب بيشتغل لما يبقى عندك مشروعين أو أكتر':(psort==='new'?'الأحدث أولًا — اضغط للأقدم':'الأقدم أولًا — اضغط للأحدث')}const act=LS.getItem('app_ai_proj'),m=M(),ps=proj().filter(p=>!pq||p.name.includes(pq)).sort((a,b)=>psort==='old'?a.id-b.id:b.id-a.id);
  G.innerHTML=ps.length?ps.map(p=>`<div class="pc ${act==p.id?'on':''}" onclick="aiShell.pick(${act==p.id?0:p.id})"><b>${esc(p.name)}</b><p>${esc((p.ins||'مفيش تعليمات').slice(0,110))}</p><small>${Object.values(m).filter(z=>z.proj==p.id).length} محادثة${act==p.id?' · شغّال دلوقتي':''}</small><span class="pa"><button onclick="event.stopPropagation();aiShell.editProj(${p.id})">تعديل</button><button onclick="event.stopPropagation();aiShell.delProj(${p.id})">حذف</button></span></div>`).join(''):empty('عايز تبدأ مشروع؟','ارفع مواد، واكتب تعليمات خاصة، ونظّم المحادثات في مكان واحد.','aiShell.newProj()','مشروع جديد')}
 else{const as=ART().filter(a=>(atab==='all'||a.star)&&(!aq||a.title.includes(aq)||strip(a.content).includes(aq)));
  G.innerHTML=as.length?as.map(a=>`<div class="pc" onclick="aiShell.art(${a.id})"><b>${a.star?'⭐ ':''}${esc(a.title)}</b><p>${esc(strip(a.content).slice(0,110))}</p><small>${new Date(a.id).toLocaleDateString('ar-EG')}</small><span class="pa"><button onclick="aiShell.am(event,${a.id})">⋯</button></span></div>`).join(''):empty('هتبني إيه بالمخرجات؟','أي خطة أو ملخص أو جدول المدرب يكتبه بيتحفظ هنا، وتفتحه وتنزّله.','aiShell.newArt()','Artifact جديد')}}
function page(){document.body.classList.toggle('ai-pg',view!=='chats');if(view==='chats'){pgEl.className='';return}pgEl.className='on';
 pgEl.innerHTML=view==='proj'?`<div class="ph"><h1>المشاريع</h1><span><input placeholder="بحث في المشاريع" value="${esc(pq)}" oninput="aiShell.pf(this.value)"><button id="aiSortBtn" onclick="aiShell.pSort()" title="ترتيب المشاريع">⇅</button><button class="pri" onclick="aiShell.newProj()">مشروع جديد</button></span></div><p class="pd">المشروع مجموعة تعليمات بيشتغل بيها المدرب (زي «مذاكرة» أو «شغل»). اختار مشروع وهيلتزم بتعليماته في محادثاتك. زرار ⇅ بيبدّل ترتيب المشاريع بين الأحدث والأقدم.</p><div id="aiPG"></div>`
 :`<div class="ph"><h1>المخرجات</h1><span><button class="${atab==='all'?'on':''}" onclick="aiShell.tab('all')">الكل</button><button class="${atab==='star'?'on':''}" onclick="aiShell.tab('star')">المميّزة</button><input placeholder="بحث" value="${esc(aq)}" oninput="aiShell.af(this.value)"><button class="pri" onclick="aiShell.newArt()">Artifact جديد</button></span></div><p class="pd">هنا بتتحفظ الخطط والملخصات والجداول اللي المدرب يكتبها، وتفتحها وتنزّلها وقت ما تحب. «Artifact جديد» بيضيف واحد بإيدك (عنوان + محتوى)، و«المميّزة» بتعرض اللي حطّيت له نجمة.</p><div id="aiPG"></div>`;
 fill()}
const ttl=c=>{if(c.title&&c.title!=='محادثة بدون عنوان')return c.title;const ps=[];(c.history||[]).forEach(t=>(t.parts||[]).forEach(x=>ps.push([t.role,x])));
 const tx=(r)=>{const f=ps.find(z=>(!r||z[0]===r)&&z[1].text&&z[1].text.trim()&&z[1].text.trim()[0]!=='[');return f&&f[1].text.trim().slice(0,40)};
 return tx('user')||(ps.find(z=>z[1].fileName)||[0,{}])[1].fileName||tx()||c.title||'محادثة بدون عنوان'};
function draw(lo){const L=$('#aiList');if(!L)return;
 const n=(getAIUserName&&getAIUserName())||'';$('#aiUN').textContent=n;$('#aiUI').textContent=(n||'؟')[0];
 $('#aiPB').classList.toggle('on',view==='proj');$('#aiAB').classList.toggle('on',view==='art');$('#aiLT').textContent='المحادثات';$('#aiQ').style.display='';
 const m=M(),now=Date.now(),D=864e5;
 const l=getAIConversations().map(c=>({c,x:m[c.id]||{},t:Date.parse(c.savedAt)||0,ty:isTask(c)?'task':'chat'})).filter(o=>(!q||ttl(o.c).includes(q))&&(F.type==='all'||o.ty===F.type)&&(F.st==='all'||(F.st==='arch')===!!o.x.arch)&&(F.act==='all'||now-o.t<=F.act*D));
 l.sort((a,b)=>(F.grp==='none'?(!!b.x.pin-!!a.x.pin):0)||(F.srt==='name'?ttl(a.c).localeCompare(ttl(b.c),'ar'):F.srt==='new'?b.c.id-a.c.id:b.t-a.t));
 const key=o=>F.grp==='date'?(now-o.t<D?'اليوم':now-o.t<7*D?'آخر ٧ أيام':now-o.t<30*D?'آخر ٣٠ يوم':'أقدم'):F.grp==='type'?(o.ty==='task'?'مهام':'محادثات'):F.grp==='unread'?(o.x.read?'مقروءة':'غير مقروءة'):F.grp==='state'?(o.x.pin?'مثبّتة':o.x.arch?'مؤرشفة':'نشطة'):F.grp==='custom'?(o.x.group||'بدون مجموعة'):'';
 const row=o=>`<div class="it ${o.c.id===aiActiveConvId?'cur':''}" onclick="aiShell.open(${o.c.id})"><span class="tt">${o.x.pin?'📌 ':''}${esc(ttl(o.c))}</span><span class="ac"><button onclick="aiShell.cm(event,${o.c.id})" title="خيارات">⋯</button></span></div>`;
 const g=new Map();l.forEach(o=>{const k=key(o);(g.get(k)||g.set(k,[]).get(k)).push(o)});
 let h='';g.forEach((a,k)=>{if(k)h+=`<div class="gh">${k}</div>`;h+=a.map(row).join('')});
 L.innerHTML=h||'<div class="em">مفيش محادثات بالفلتر ده.</div>';
 if(!lo)page();navState()}
try{const def={description:'حفظ مخرج مستقل (خطة، ملخص، جدول مذاكرة، قائمة مراجعة، مستند طويل) في مكتبة المخرجات جوه الشات، عشان المستخدم يفتحه وينزّله لاحقًا. استخدمها لما الناتج طويل أو المستخدم هيحتفظ بيه، مش للردود القصيرة.',parameters:{type:'object',properties:{title:{type:'string',description:'عنوان المخرج'},content:{type:'string',description:'المحتوى كامل: HTML منسّق (عربي من اليمين) أو نص'}},required:['title','content']}};
 APP_ACTIONS.create_artifact=Object.assign({},def,{handler:a=>{const id=addArt(a.title||'بدون عنوان',a.content||'');appendAIBubble('action','✅ اتحفظ في المخرجات: "'+(a.title||'')+'"');aiOfferGoto('المخرج',()=>A.art(id),{t:'art',id});return{status:'ok',message:'تم حفظ المخرج'}}});
 AI_TOOLS_DECLARATION[0].functionDeclarations.push({name:'create_artifact',description:def.description,parameters:def.parameters});
 AI_FN_STATUS_LABELS.create_artifact='📄 بكتب المخرج'}catch(e){}

const MENUS={'ملف':[['محادثة جديدة',A.new,'Ctrl+Shift+O'],['تصدير المحادثة',A.exp],['الرجوع للتطبيق',()=>switchTab('tasks')]],
'تحرير':[['تراجع',()=>document.execCommand('undo'),'Ctrl+Z'],['نسخ',()=>document.execCommand('copy'),'Ctrl+C'],['لصق',A.paste,'Ctrl+V'],['تحديد الكل',()=>document.execCommand('selectAll'),'Ctrl+A']],
'عرض':[['إظهار / إخفاء الشريط الجانبي',A.toggle,'Ctrl+B'],['تكبير الخط',()=>A.zoom(.1),'Ctrl++'],['تصغير الخط',()=>A.zoom(-.1),'Ctrl+-'],['الحجم الافتراضي',()=>A.zoom(0),'Ctrl+0'],['ملء الشاشة',()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen(),'F11']],
'انتقال':[['رجوع',()=>A.go(-1)],['تقدّم',()=>A.go(1)],['المحادثات',()=>{view='chats';draw();A.focusQ()}],['المشاريع',()=>A.view('proj')]],
'مساعدة':[['اختصارات لوحة المفاتيح',()=>A.help('Ctrl+B: الشريط الجانبي\nCtrl+Shift+O: محادثة جديدة\nCtrl++ / Ctrl+-: حجم الخط\nEnter: إرسال الرسالة')],['عن مدرب الإنتاجية',()=>A.help('مدرب الإنتاجية: مساعد ذكي بيقرا مهامك وملاحظاتك وبيساعدك تنظّم يومك.')]]};
const side=document.createElement('aside');side.id='aiSide';
side.innerHTML=`<button class="sb-new" onclick="aiShell.new()">${ic('<path d="M12 5v14M5 12h14"/>')} محادثة جديدة</button><button class="sb-i" id="aiPB" onclick="aiShell.view('proj')">${ic('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>')} المشاريع</button><button class="sb-i" id="aiAB" onclick="aiShell.view('art')">${ic('<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/>')} المخرجات</button><button class="sb-i" title="تعليمات شخصية بيلتزم بيها المدرب في كل محادثاتك" onclick="aiShell.custom()">${ic('<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>')} تخصيص</button><div class="sb-h"><span><button onclick="aiShell.focusQ()" title="بحث">${ic('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>')}</button><button onclick="aiShell.filter(event)" title="فلترة وترتيب">${ic('<path d="M4 7h16M7 12h10M10 17h4"/>')}</button></span><span id="aiLT">المحادثات</span></div><input id="aiQ" placeholder="ابحث في المحادثات..." oninput="aiShell.q(this.value)"><div id="aiList"></div><div class="sb-u"><b id="aiUI"></b><span id="aiUN"></span><small>مدرب الإنتاجية</small></div>`;
const bar=document.createElement('div');bar.id='aiTitleBar';
bar.innerHTML=`<button id="aiNavBtn" title="شريط التنقل (المهام والمؤقت والملاحظات...)">${ic('<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M15 4v16"/><path d="M17.6 8.5h.01M17.6 12h.01M17.6 15.5h.01"/>')}</button><span class="t">مدرب الإنتاجية</span><button id="aiMB" title="القائمة (ملف / تحرير / عرض)">${ic('<path d="M4 6h16M4 12h16M4 18h16"/>')}</button><button onclick="aiShell.toggle()" title="إظهار / إخفاء شريط المحادثات (Ctrl+B)">${ic('<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/>')}</button><button id="aiBack" onclick="aiShell.go(-1)" title="المحادثة اللي فتحتها قبل كده (زي رجوع المتصفح)">${ic('<path d="M9 6l6 6-6 6"/>')}</button><button id="aiFwd" onclick="aiShell.go(1)" title="المحادثة اللي بعدها (تقدّم)">${ic('<path d="M15 6l-6 6 6 6"/>')}</button><div id="aiMenu"></div>`;
const menu=bar.querySelector('#aiMenu');
Object.keys(MENUS).forEach(k=>{const g=document.createElement('div');g.className='g';g.textContent=k;const s=document.createElement('div');s.className='sub';MENUS[k].forEach(it=>{const r=document.createElement('div');r.innerHTML=`<span>${it[0]}</span><small>${it[2]||''}</small>`;r.onclick=e=>{e.stopPropagation();menu.classList.remove('open');it[1]()};s.appendChild(r)});g.appendChild(s);menu.appendChild(g)});
const NARROW=()=>innerWidth<=920;
let rb=document.getElementById('aiRailBack');if(!rb){rb=document.createElement('div');rb.id='aiRailBack';document.body.appendChild(rb)}
bar.querySelector('#aiMB').onclick=e=>{e.stopPropagation();document.body.classList.remove('ai-rail-open');menu.classList.remove('open');if(pops.length){closeP();return}const b=e.currentTarget.getBoundingClientRect();pop(b.right,b.bottom+6,Object.keys(MENUS).map(k=>[k,MENUS[k].map(it=>[it[0],it[1],it[2]||''])]),0,{r:b.right})};
bar.querySelector('#aiNavBtn').onclick=e=>{e.stopPropagation();menu.classList.remove('open');closeP();document.body.classList.toggle('ai-rail-open')};
document.addEventListener('click',e=>{if(document.body.classList.contains('ai-rail-open')&&e.target.closest('#aiRailBack,.bottom-nav'))setTimeout(()=>document.body.classList.remove('ai-rail-open'),0)});
addEventListener('resize',()=>{if(!NARROW())document.body.classList.remove('ai-rail-open')});
document.addEventListener('click',()=>menu.classList.remove('open'));
function navState(){const b=document.getElementById('aiBack'),f=document.getElementById('aiFwd');if(b)b.disabled=step(-1)<0;if(f)f.disabled=step(1)<0}
function drawOld(){const L=$('#aiList');if(!L)return;const n=(getAIUserName&&getAIUserName())||'';$('#aiUN').textContent=n;$('#aiUI').textContent=(n||'؟')[0];
 $('#aiPB').classList.toggle('on',view==='proj');$('#aiLT').textContent=view==='proj'?'المشاريع':'المحادثات';$('#aiQ').style.display=view==='proj'?'none':'';
 if(view==='proj'){const a=LS.getItem('app_ai_proj'),p=proj();L.innerHTML=`<div class="it" onclick="aiShell.newProj()"><span class="tt">＋ مشروع جديد</span></div><div class="it ${a?'':'cur'}" onclick="aiShell.pick(0)"><span class="tt">بدون مشروع</span></div>`+p.map(x=>`<div class="it ${a==x.id?'cur':''}" onclick="aiShell.pick(${x.id})"><span class="tt">📁 ${esc(x.name)}</span><span class="ac"><button onclick="event.stopPropagation();aiShell.editProj(${x.id})">✏️</button><button onclick="event.stopPropagation();aiShell.delProj(${x.id})">🗑</button></span></div>`).join('')+(p.length?'':'<div class="em">المشروع بيجمع تعليمات خاصة بيشتغل بيها المدرب، زي «مذاكرة» أو «شغل».</div>');return}
 let l=getAIConversations().filter(c=>!q||String(c.title).includes(q));l.sort((a,b)=>sort==='new'?b.savedAt-a.savedAt:a.savedAt-b.savedAt);
 L.innerHTML=l.length?l.map(c=>`<div class="it ${c.id===aiActiveConvId?'cur':''}" onclick="loadAIConversation(${c.id})"><span class="tt">${esc(c.title)}</span><span class="ac"><button onclick="event.stopPropagation();aiShell.ren(${c.id})">✏️</button><button onclick="event.stopPropagation();deleteAIConversation(${c.id})">🗑</button></span></div>`).join(''):'<div class="em">'+(q?'مفيش نتايج.':'مفيش محادثات محفوظة لسه. ابدأ محادثة جديدة وهتتحفظ هنا.')+'</div>'}
function sync(t){const on=t==='ai-assistant'&&D();if(on&&!document.body.classList.contains('ai-on')&&innerWidth<=920)document.body.classList.add('ai-side-off');document.body.classList.toggle('ai-on',on);if(on)draw();setTimeout(()=>window.fitAIAssistantHeight&&fitAIAssistantHeight(),60)}
document.body.append(side,bar,pgEl);
const _s=window.switchTab;window.switchTab=function(t,e){const r=_s.apply(this,arguments);sync(t);return r};
['loadAIConversation','startFreshAIChat','deleteAIConversation'].forEach(n=>{const o=window[n];window[n]=function(a){
 if(n==='deleteAIConversation')return Promise.resolve(o.apply(this,arguments)).then(r=>{draw();return r});
 if(n==='loadAIConversation'&&!ex(a))return Promise.resolve(o.apply(this,arguments));
 window.__aiLastArchivedId=null;const pr=o.apply(this,arguments);const left=window.__aiLastArchivedId;nav.left=left;
 if(!nav.skip){const nxt=n==='startFreshAIChat'?null:a;if(left!=null)nav.s[nav.i]=left;const cur=nav.s[nav.i];
  if(cur!==nxt){if(cur==null&&left==null){nav.s=nav.s.slice(0,nav.i);nav.s.push(nxt)}else{nav.s=nav.s.slice(0,nav.i+1);nav.s.push(nxt)}nav.i=nav.s.length-1}}
 return Promise.resolve(pr).then(r=>{draw();return r},e=>{draw();throw e})}});
const _b=window.buildAISystemInstructionText;window.buildAISystemInstructionText=function(){let t=_b.apply(this,arguments);const c=LS.getItem('app_ai_custom')||'',p=proj().find(x=>x.id==LS.getItem('app_ai_proj'));if(window.__aiIncog)return t;if(c)t+='\n\nتعليمات المستخدم الشخصية:\n'+c;if(p&&p.ins)t+='\n\nالمشروع الحالي «'+p.name+'»:\n'+p.ins;return t};
addEventListener('resize',()=>sync(document.getElementById('section-ai-assistant').classList.contains('active')?'ai-assistant':''));
addEventListener('keydown',e=>{if(!document.body.classList.contains('ai-on')||!e.ctrlKey)return;const k=e.key.toLowerCase();if(k==='b'){e.preventDefault();A.toggle()}else if(k==='o'&&e.shiftKey){e.preventDefault();A.new()}else if(k==='='||k==='+'){e.preventDefault();A.zoom(.1)}else if(k==='-'){e.preventDefault();A.zoom(-.1)}else if(k==='0'){e.preventDefault();A.zoom(0)}});
setInterval(()=>{if(document.body.classList.contains('ai-on')&&!document.activeElement.matches('#aiQ'))draw(1)},4000);
})();
