
(function(){
try{
const AA=APP_ACTIONS,DECL=AI_TOOLS_DECLARATION[0].functionDeclarations,LB=AI_FN_STATUS_LABELS;
const S={type:'string'},N={type:'number'},B={type:'boolean'};
const d=(t,x)=>Object.assign({},t,{description:x});
const reg=(n,lab,desc,p,r,h)=>{AA[n]={description:desc,parameters:{type:'object',properties:p,required:r||[]},handler:h};DECL.push({name:n,description:desc,parameters:AA[n].parameters});LB[n]=lab};
const ok=o=>Object.assign({status:'ok'},o),er=m=>({status:'error',message:m});
const act=t=>{try{appendAIBubble('action',t)}catch(e){}};
const esR=s=>String(s).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const esc2=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const strip=s=>String(s||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
const mkRe=(q,rx,fl)=>new RegExp(rx?q:esR(q),fl);
// ---------- ملاحظات كبيرة ----------
const fn=t=>{const n=String(t||'').trim().toLowerCase();return notePages.find(p=>(p.title||'').toLowerCase()===n)||notePages.find(p=>(p.title||'').toLowerCase().includes(n))};
const nrf=p=>{saveNotesToLocal();if(currentNoteId===p.id){const el=document.getElementById('currentNoteContent');if(el)el.innerHTML=p.content}};
const T1=d(S,'عنوان الملاحظة أو جزء منه');
const noteErr=()=>er('مفيش ملاحظة بالعنوان ده');
const replaceIn=(c,a)=>{let n=0;if(a.find==null||a.find==='')return{err:'محتاج النص المراد استبداله'};
 try{if(a.is_regex){const re=new RegExp(a.find,a.all===false?'':'g');n=(c.match(re)||[]).length;c=c.replace(re,String(a.replace||''))}
 else{const p=c.split(a.find);n=p.length-1;if(a.all===false&&n>1){c=p[0]+(a.replace||'')+p.slice(1).join(a.find);n=1}else c=p.join(a.replace||'')}}catch(e){return{err:'تعبير غير صالح'}}
 return n?{c,n}:{err:'النص مش موجود. استخدم البحث أو القراءة بالأجزاء الأول عشان تنسخ النص بالظبط.'}};
reg('read_note_part','📖 بقرا جزء من الملاحظة','قراءة جزء من ملاحظة كبيرة (HTML خام) بالإزاحة والطول، من غير تحميلها كلها. الرد فيه total_chars وhas_more عشان تكمّل الجزء اللي بعده.',{title:T1,offset:N,max_chars:N},['title'],a=>{const p=fn(a.title);if(!p)return noteErr();const c=p.content||'',o=Math.max(0,a.offset|0),m=Math.min(20000,a.max_chars||8000);return ok({title:p.title,total_chars:c.length,offset:o,content:c.slice(o,o+m),has_more:o+m<c.length})});
reg('note_outline','🧭 بطلّع فهرس الملاحظة','فهرس العناوين (h1-h6) جوه ملاحظة طويلة مع مكان كل عنوان (offset)، عشان تروح للجزء المطلوب مباشرة.',{title:T1},['title'],a=>{const p=fn(a.title);if(!p)return noteErr();const c=p.content||'',o=[];let m;const re=/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi;while((m=re.exec(c))&&o.length<80)o.push({level:+m[1],text:strip(m[2]).slice(0,90),offset:m.index});return ok({total_chars:c.length,headings:o})});
reg('search_in_note','🔍 بدوّر جوه الملاحظة','بحث نصي أو regex جوه محتوى ملاحظة (HTML خام) وإرجاع مكان كل نتيجة وسياقها (حتى ٢٠ نتيجة).',{title:T1,query:S,is_regex:B},['title','query'],a=>{const p=fn(a.title);if(!p)return noteErr();let re;try{re=mkRe(a.query,a.is_regex,'gi')}catch(e){return er('تعبير غير صالح')}const c=p.content||'',o=[];let m;while((m=re.exec(c))&&o.length<20){o.push({offset:m.index,snippet:c.slice(Math.max(0,m.index-60),m.index+m[0].length+60)});if(!m[0].length)re.lastIndex++}return ok({count:o.length,matches:o})});
reg('patch_note','✂️ بعدّل جزء في الملاحظة','تعديل جزء معيّن جوه ملاحظة باستبدال نص بنص (أو regex) من غير إعادة كتابة الملاحظة كلها. ده الأنسب للتعديل على الملاحظات الطويلة. النص لازم يطابق المحتوى الخام بالظبط.',{title:T1,find:S,replace:S,all:d(B,'false لاستبدال أول ظهور بس (الافتراضي كل الظهورات)'),is_regex:B},['title','find','replace'],a=>{const p=fn(a.title);if(!p)return noteErr();const r=replaceIn(p.content||'',a);if(r.err)return er(r.err);p.content=r.c;nrf(p);act('✏️ اتعدّلت ملاحظة "'+p.title+'" ('+r.n+' موضع)');return ok({replaced:r.n})});
reg('insert_in_note','➕ بضيف جوه الملاحظة','إضافة محتوى HTML داخل ملاحظة: بعد نص معيّن (after) أو في البداية/النهاية (position).',{title:T1,html:S,after:d(S,'نص موجود في الملاحظة تتحط الإضافة بعده مباشرة'),position:{type:'string',enum:['start','end']}},['title','html'],a=>{const p=fn(a.title);if(!p)return noteErr();const c=p.content||'',h=String(a.html||'');let i;if(a.after){const k=c.indexOf(a.after);if(k<0)return er('النص after مش موجود');i=k+a.after.length}else i=a.position==='start'?0:c.length;p.content=c.slice(0,i)+h+c.slice(i);nrf(p);act('➕ اتضاف محتوى في ملاحظة "'+p.title+'"');return ok({total_chars:p.content.length})});
// ---------- مخرجات ----------
const AR=()=>{try{return JSON.parse(localStorage.getItem('app_ai_artifacts'))||[]}catch(e){return[]}},sAR=a=>localStorage.setItem('app_ai_artifacts',JSON.stringify(a));
const fa=t=>{const n=String(t||'').trim().toLowerCase(),l=AR();return l.find(x=>(x.title||'').toLowerCase()===n)||l.find(x=>(x.title||'').toLowerCase().includes(n))};
const upA=x=>sAR(AR().map(z=>z.id===x.id?x:z));
reg('list_artifacts','📚 بقرا المخرجات','عرض المخرجات المحفوظة (عناوين وأحجام).',{},[],()=>ok({artifacts:AR().slice(0,40).map(x=>({title:x.title,chars:String(x.content||'').length}))}));
reg('read_artifact_part','📖 بقرا جزء من المخرج','قراءة جزء من مخرج محفوظ بالإزاحة والطول.',{title:d(S,'عنوان المخرج'),offset:N,max_chars:N},['title'],a=>{const x=fa(a.title);if(!x)return er('مفيش مخرج بالعنوان ده');const c=String(x.content||''),o=Math.max(0,a.offset|0),m=Math.min(20000,a.max_chars||8000);return ok({title:x.title,total_chars:c.length,offset:o,content:c.slice(o,o+m),has_more:o+m<c.length})});
reg('patch_artifact','✂️ بعدّل المخرج','تعديل جزء في مخرج محفوظ باستبدال نص بنص (أو regex) من غير إعادة كتابته كله.',{title:d(S,'عنوان المخرج'),find:S,replace:S,all:B,is_regex:B},['title','find','replace'],a=>{const x=fa(a.title);if(!x)return er('مفيش مخرج بالعنوان ده');const r=replaceIn(String(x.content||''),a);if(r.err)return er(r.err);x.content=r.c;upA(x);act('✏️ اتعدّل المخرج "'+x.title+'" ('+r.n+' موضع)');return ok({replaced:r.n})});
reg('append_to_artifact','➕ بضيف للمخرج','إضافة نص أو HTML في آخر مخرج محفوظ.',{title:d(S,'عنوان المخرج'),content:S},['title','content'],a=>{const x=fa(a.title);if(!x)return er('مفيش مخرج بالعنوان ده');x.content=String(x.content||'')+'\n'+String(a.content||'');upA(x);act('➕ اتضاف محتوى للمخرج "'+x.title+'"');return ok({total_chars:x.content.length})});
// ---------- ملفات كبيرة ----------
const lines=async ref=>{const {f,bytes}=await aiFileBytes(ref);return{f,t:new TextDecoder().decode(bytes)}};
const outFile=async(f,t,suf,msg)=>{const ext=aiExt(f.name)||'txt';return aiOk(msg,await aiAddOutputFile(aiBase(f.name,suf,ext),f.mime,new TextEncoder().encode(t)))};
const FP=d(S,'رقم الملف أو اسمه (من files_list)');
reg('file_grep','🔍 بدوّر جوه الملف','بحث نصي أو regex جوه ملف نصي/كود كبير وإرجاع أرقام الأسطر وسياقها، بدل قراءته كله.',{file:FP,query:S,is_regex:B,context_lines:N,max_matches:N},['file','query'],async a=>{try{const{t}=await lines(a.file),L=t.split('\n'),re=mkRe(a.query,a.is_regex,'i'),cx=Math.min(3,a.context_lines|0),mx=Math.min(60,a.max_matches||25),o=[];for(let i=0;i<L.length&&o.length<mx;i++)if(re.test(L[i]))o.push({line:i+1,text:L.slice(Math.max(0,i-cx),i+cx+1).map(x=>x.slice(0,220)).join('\n')});return ok({total_lines:L.length,matches:o})}catch(e){return aiFail(e)}});
reg('file_read_lines','📖 بقرا أسطر من الملف','قراءة نطاق أسطر (من..إلى) من ملف نصي/كود كبير. بحد أقصى ٤٠٠ سطر في المرة.',{file:FP,from:N,to:N},['file'],async a=>{try{const{f,t}=await lines(a.file),L=t.split('\n'),s=Math.max(1,a.from|0||1),e=Math.min(L.length,a.to|0||s+199,s+399);return ok({name:f.name,total_lines:L.length,from:s,to:e,text:L.slice(s-1,e).map((x,i)=>(s+i)+': '+x).join('\n').slice(0,40000)})}catch(e){return aiFail(e)}});
reg('file_edit_lines','✂️ بعدّل أسطر في الملف','تعديل نطاق أسطر في ملف نصي/كود: استبدال الأسطر from..to بنص جديد (فاضي = حذف)، أو إضافة بعد سطر (mode=insert_after). بينتج نسخة معدّلة والأصل زي ما هو.',{file:FP,from:N,to:N,new_text:S,mode:{type:'string',enum:['replace','insert_after']}},['file','from','new_text'],async a=>{try{const{f,t}=await lines(a.file),L=t.split('\n'),s=a.from|0;if(s<1||s>L.length)return er('رقم السطر برا النطاق (الملف '+L.length+' سطر)');const nt=String(a.new_text||'').length?String(a.new_text).split('\n'):[];if(a.mode==='insert_after')L.splice(s,0,...nt);else{const e=Math.min(L.length,a.to|0||s);if(e<s)return er('to لازم يكون >= from');L.splice(s-1,e-s+1,...nt)}return await outFile(f,L.join('\n'),'_معدّل','تم تعديل الأسطر')}catch(e){return aiFail(e)}});
reg('file_regex_replace','🔁 بستبدل بالـ regex في الملف','استبدال بالـ regex جوه ملف نصي/كود (يدعم $1 للمجموعات) وإنتاج نسخة معدّلة.',{file:FP,pattern:S,replace:S,flags:d(S,'مثل gi')},['file','pattern','replace'],async a=>{try{const{f,t}=await lines(a.file),re=new RegExp(a.pattern,a.flags||'g'),n=(t.match(re)||[]).length;if(!n)return er('النمط مش موجود في الملف');return await outFile(f,t.replace(re,String(a.replace||'')),'_معدّل','اتبدّل '+n+' مرة')}catch(e){return aiFail(e)}});
// ---------- مهام بالجملة ----------
const pick=a=>{const q=String(a.text||'').trim().toLowerCase(),now=Date.now();return tasks.filter(t=>(a.include_completed||!t.completed)&&(!q||(t.title||'').toLowerCase().includes(q))&&(!a.category||t.category===(aiResolveCategory(a.category)||a.category))&&(!a.priority||t.priority===a.priority)&&(!a.overdue||(t.dueDate&&new Date(t.dueDate)<now&&!t.completed)))};
reg('bulk_tasks','📋 بعمل على مهام كتير','تنفيذ عملية على مجموعة مهام مرة واحدة حسب فلتر (نص/تصنيف/أولوية/متأخرة): complete أو delete أو postpone أو set_category أو set_priority أو set_emoji (يحط إيموجي/علم في أول عنوان كل المهام المطابقة، value=الإيموجي أو none لإزالته). الحذف لازم confirm=true بعد ما تعرض العدد على المستخدم وتاخد موافقته.',{action:{type:'string',enum:['complete','delete','postpone','set_category','set_priority','set_emoji']},text:d(S,'جزء من اسم المهمة'),category:S,priority:{type:'string',enum:['pri-high','pri-medium','pri-low']},overdue:B,include_completed:B,value:d(S,'التصنيف أو الأولوية أو الإيموجي الجديد'),days:d(N,'عدد أيام التأجيل'),confirm:B},['action'],a=>{const l=pick(a);if(!l.length)return er('مفيش مهام مطابقة للفلتر');
 if(a.action==='delete'&&a.confirm!==true)return ok({needs_confirmation:true,count:l.length,sample:l.slice(0,8).map(t=>t.title),message:'اعرض العدد على المستخدم واطلب موافقته، وبعدها استدعي تاني بـ confirm=true'});
 l.forEach(t=>{if(a.action==='complete'){t.completed=true;t.completedDate=new Date().toISOString()}
  else if(a.action==='postpone'){const b=t.dueDate?new Date(t.dueDate):new Date();b.setDate(b.getDate()+(a.days||1));t.dueDate=b.toISOString();t.postponeCount=(t.postponeCount||0)+1}
  else if(a.action==='set_category'&&a.value&&aiResolveCategory(a.value))t.category=aiResolveCategory(a.value);else if(a.action==='set_priority'&&a.value)t.priority=a.value;else if(a.action==='set_emoji'&&a.value){const em=String(a.value).trim().toLowerCase()==='none'?'':aiNormalizeEmoji(a.value);if(em)t.title=aiTaskTitleWithEmoji(t.title,em);else t.title=aiStripLeadingEmoji(t.title)}});
 if(a.action==='set_category'&&!aiResolveCategory(a.value))return er('التصنيف مش موجود: '+categories.join('، '));
 if(a.action==='delete'){l.forEach(t=>{const i=tasks.indexOf(t);if(i>-1)tasks.splice(i,1)})}
 saveAndRenderTasks();act('📋 '+({complete:'اتنجزت',delete:'اتحذفت',postpone:'اتأجّلت',set_category:'اتغيّر تصنيف',set_priority:'اتغيّرت أولوية',set_emoji:'اتعدّل إيموجي'})[a.action]+' '+l.length+' مهمة');return ok({affected:l.length})});
reg('tasks_overview','📊 بحلل مهامك','ملخص رقمي دقيق للمهام: الإجمالي، المنجز، المتأخر، المستحق النهارده، وتوزيعها حسب التصنيف والأولوية.',{},[],()=>{const now=new Date(),td=now.toDateString(),by={},pr={};let late=0,today=0,done=0;tasks.forEach(t=>{if(t.completed){done++;return}by[t.category]=(by[t.category]||0)+1;pr[t.priority]=(pr[t.priority]||0)+1;if(t.dueDate){const x=new Date(t.dueDate);if(x<now)late++;if(x.toDateString()===td)today++}});return ok({total:tasks.length,completed:done,pending:tasks.length-done,overdue:late,due_today:today,by_category:by,by_priority:pr})});
// ---------- أدوات محلية ----------
reg('text_stats','🔢 بعدّ النص','إحصاءات دقيقة لنص: حروف، كلمات، أسطر، جمل، وقت القراءة، وأكتر الكلمات تكرارًا. استخدمها بدل ما تعدّ بنفسك.',{text:S},['text'],a=>{const t=String(a.text||''),w=t.split(/\s+/).filter(Boolean),f={};w.forEach(x=>{x=x.replace(/[^\p{L}\p{N}]/gu,'');if(x.length>2)f[x]=(f[x]||0)+1});return ok({chars:t.length,chars_no_spaces:t.replace(/\s/g,'').length,words:w.length,lines:t.split('\n').length,sentences:t.split(/[.!؟?!]+/).filter(x=>x.trim()).length,reading_minutes:+(w.length/180).toFixed(1),top_words:Object.entries(f).sort((x,y)=>y[1]-x[1]).slice(0,8).map(x=>x[0]+' ×'+x[1])})});
const iso=x=>{const p=n=>String(n).padStart(2,'0');return x.getFullYear()+'-'+p(x.getMonth()+1)+'-'+p(x.getDate())},wd=x=>x.toLocaleDateString('ar-EG',{weekday:'long'}),pd=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)?new Date(s+'T00:00:00'):new Date(s);
reg('date_math','📅 بحسب التاريخ','حسابات تواريخ دقيقة: إضافة أيام/شهور/سنين لتاريخ، أو عدد الأيام بين تاريخين، مع اسم اليوم بالعربي.',{date:d(S,'YYYY-MM-DD (الافتراضي النهارده)'),add_days:N,add_months:N,add_years:N,to_date:d(S,'تاريخ تاني لحساب الفرق بالأيام')},[],a=>{const f=a.date?pd(a.date):new Date();if(isNaN(f))return er('تاريخ غير صالح');const r=new Date(f);if(a.add_years)r.setFullYear(r.getFullYear()+ +a.add_years);if(a.add_months)r.setMonth(r.getMonth()+ +a.add_months);if(a.add_days)r.setDate(r.getDate()+ +a.add_days);const o={from:iso(f),from_weekday:wd(f),result:iso(r),result_weekday:wd(r)};if(a.to_date){const t=pd(a.to_date);if(isNaN(t))return er('to_date غير صالح');o.days_between=Math.round((new Date(t.getFullYear(),t.getMonth(),t.getDate())-new Date(f.getFullYear(),f.getMonth(),f.getDate()))/864e5)}return ok(o)});
const U={m:['l',1],mm:['l',.001],cm:['l',.01],km:['l',1000],in:['l',.0254],ft:['l',.3048],yd:['l',.9144],mi:['l',1609.344],g:['w',.001],kg:['w',1],mg:['w',1e-6],lb:['w',.45359237],oz:['w',.0283495],ml:['v',.001],l:['v',1],gal:['v',3.78541],cup:['v',.24],ms:['s',1],kmh:['s',1/3.6],mph:['s',.44704],s:['t',1],min:['t',60],h:['t',3600],day:['t',86400],week:['t',604800],b:['d',1],kb:['d',1024],mb:['d',1048576],gb:['d',1073741824],tb:['d',1099511627776]};
reg('unit_convert','⚖️ بحوّل الوحدات','تحويل وحدات: طول (mm cm m km in ft yd mi)، وزن (mg g kg lb oz)، حجم (ml l gal cup)، سرعة (ms kmh mph)، وقت (s min h day week)، بيانات (b kb mb gb tb)، حرارة (c f k).',{value:N,from:S,to:S},['value','from','to'],a=>{const f=String(a.from).toLowerCase(),t=String(a.to).toLowerCase(),v=+a.value;if(['c','f','k'].includes(f)&&['c','f','k'].includes(t)){const c=f==='c'?v:f==='f'?(v-32)*5/9:v-273.15;return ok({result:+(t==='c'?c:t==='f'?c*9/5+32:c+273.15).toFixed(4)})}const x=U[f],y=U[t];if(!x||!y||x[0]!==y[0])return er('وحدات غير متوافقة أو غير معروفة');return ok({result:+(v*x[1]/y[1]).toPrecision(10)/1})});
reg('json_tool','🧾 بشتغل على JSON','التحقق من JSON أو تنسيقه أو ضغطه أو عرض مفاتيحه أو جلب قيمة بمسار زي a.b[0].c.',{text:S,action:{type:'string',enum:['validate','format','minify','keys','get']},path:S},['text','action'],a=>{let j;try{j=JSON.parse(a.text)}catch(e){return ok({valid:false,error:e.message})}if(a.action==='validate')return ok({valid:true,type:Array.isArray(j)?'array':typeof j});if(a.action==='format')return ok({result:JSON.stringify(j,null,2)});if(a.action==='minify')return ok({result:JSON.stringify(j)});if(a.action==='keys')return ok({keys:j&&typeof j==='object'?Object.keys(j).slice(0,100):[]});let c=j;for(const k of String(a.path||'').replace(/\[(\d+)\]/g,'.$1').split('.').filter(Boolean)){if(c==null)break;c=c[k]}return ok({value:c===undefined?null:c})});
reg('diff_texts','🔀 بقارن نصين','مقارنة نصين سطر بسطر وإظهار المضاف (+) والمحذوف (-).',{a:S,b:S},['a','b'],x=>{const A=String(x.a).split('\n'),Bb=String(x.b).split('\n');if(A.length>600||Bb.length>600)return er('النصين كبار (الحد ٦٠٠ سطر)');const m=A.length,n=Bb.length,D=Array.from({length:m+1},()=>new Array(n+1).fill(0));for(let i=m-1;i>=0;i--)for(let j=n-1;j>=0;j--)D[i][j]=A[i]===Bb[j]?D[i+1][j+1]+1:Math.max(D[i+1][j],D[i][j+1]);const o=[];let i=0,j=0,ad=0,rm=0;while(i<m&&j<n){if(A[i]===Bb[j]){i++;j++}else if(D[i+1][j]>=D[i][j+1]){rm++;o.push('- '+A[i++])}else{ad++;o.push('+ '+Bb[j++])}}while(i<m){rm++;o.push('- '+A[i++])}while(j<n){ad++;o.push('+ '+Bb[j++])}return ok({added:ad,removed:rm,identical:!ad&&!rm,changes:o.slice(0,80)})});
reg('regex_extract','🧩 بستخرج بالـ regex','استخراج كل التطابقات من نص بنمط regex (مع المجموعات) — إيميلات، أرقام، روابط...',{text:S,pattern:S,flags:S},['text','pattern'],a=>{let re;try{re=new RegExp(a.pattern,(a.flags||'g').includes('g')?a.flags||'g':(a.flags||'')+'g')}catch(e){return er('نمط غير صالح')}const o=[];let m;while((m=re.exec(a.text))&&o.length<50){o.push(m.length>1?m.slice(0):m[0]);if(!m[0].length)re.lastIndex++}return ok({count:o.length,matches:o})});
reg('random_pick','🎲 بختار عشوائي','اختيار عشوائي حقيقي من قائمة خيارات (بدون تكرار).',{options:{type:'array',items:S},count:N},['options'],a=>{const o=(a.options||[]).slice();for(let i=o.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[o[i],o[j]]=[o[j],o[i]]}return ok({picked:o.slice(0,Math.max(1,a.count|0||1))})});
reg('copy_to_clipboard','📋 بنسخ للحافظة','نسخ نص للحافظة.',{text:S},['text'],async a=>{try{await navigator.clipboard.writeText(String(a.text||''));act('📋 اتنسخ للحافظة');return ok({})}catch(e){return er('المتصفح منع النسخ')}});
// ---------- جماليات ----------
const hexOk=h=>/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(h||'').trim());
const h2r=h=>{h=String(h).trim().replace('#','');if(h.length===3)h=h.replace(/./g,'$&$&');const n=parseInt(h,16);return[(n>>16)&255,(n>>8)&255,n&255]};
const r2h=(r,g,b)=>'#'+[r,g,b].map(v=>Math.round(Math.max(0,Math.min(255,v))).toString(16).padStart(2,'0')).join('');
const r2l=(r,g,b)=>{r/=255;g/=255;b/=255;const M=Math.max(r,g,b),m=Math.min(r,g,b);let h=0,s=0;const l=(M+m)/2;if(M!==m){const q=M-m;s=l>.5?q/(2-M-m):q/(M+m);h=M===r?(g-b)/q+(g<b?6:0):M===g?(b-r)/q+2:(r-g)/q+4;h*=60}return[h,s*100,l*100]};
const l2h=(h,s,l)=>{h=((h%360)+360)%360;s/=100;l/=100;const k=n=>(n+h/30)%12,a=s*Math.min(l,1-l),f=n=>l-a*Math.max(-1,Math.min(k(n)-3,Math.min(9-k(n),1)));return r2h(f(0)*255,f(8)*255,f(4)*255)};
const lum=(r,g,b)=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(r)+.7152*f(g)+.0722*f(b)};
const cr=(a,b)=>{const x=lum(...h2r(a)),y=lum(...h2r(b));return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
reg('color_palette','🎨 بطلّع باليت ألوان','توليد باليت ألوان متناسقة من لون أساسي (hex): complementary / analogous / triadic / tetradic / mono، مع لون النص المناسب فوق كل لون وطقم جاهز للواجهة.',{base:d(S,'لون hex مثل #0c8a73'),scheme:{type:'string',enum:['complementary','analogous','triadic','tetradic','mono']}},['base'],a=>{if(!hexOk(a.base))return er('لون hex غير صالح');const[h,s,l]=r2l(...h2r(a.base)),O={complementary:[0,180],analogous:[-30,0,30],triadic:[0,120,240],tetradic:[0,90,180,270]}[a.scheme||'analogous'];const cs=O?O.map(o=>l2h(h+o,s,l)):[18,34,50,66,82].map(x=>l2h(h,s,x));const on=c=>cr(c,'#ffffff')>=cr(c,'#111111')?'#ffffff':'#111111';return ok({colors:cs.map(c=>({hex:c,text_on:on(c)})),ui:{primary:l2h(h,s,l),tint:l2h(h,Math.min(s,60),94),deep:l2h(h,s,18),text_on_primary:on(l2h(h,s,l))}})});
reg('contrast_check','👁️ بفحص التباين','فحص تباين لونين (نص/خلفية) حسب معايير WCAG، واقتراح لون نص أنسب لو التباين ضعيف.',{fg:S,bg:S},['fg','bg'],a=>{if(!hexOk(a.fg)||!hexOk(a.bg))return er('الألوان لازم hex');const r=cr(a.fg,a.bg),o={ratio:+r.toFixed(2),AA_normal:r>=4.5,AA_large:r>=3,AAA:r>=7};if(r<4.5){const[h,s,l]=r2l(...h2r(a.fg)),dark=lum(...h2r(a.bg))>.4;for(let x=l;x>=0&&x<=100;x+=dark?-2:2){const c=l2h(h,s,x);if(cr(c,a.bg)>=4.5){o.suggested_fg=c;break}}}return ok(o)});
function docHtml(o){const ac=/^#[0-9a-f]{6}$/i.test(o.accent||'')?o.accent:'#0c8a73',tint=ac+'1a',on=cr(ac,'#ffffff')>=cr(ac,'#111111')?'#ffffff':'#111111';
 const sec=(o.sections||[]).map(s=>{let h='';
  if(s.heading)h+=`<h2 style="margin:28px 0 10px;font-size:22px;color:${ac};border-right:4px solid ${ac};padding-right:10px">${esc2(s.heading)}</h2>`;
  if(s.text)h+=String(s.text).split(/\n+/).map(p=>`<p style="margin:8px 0;line-height:1.95;font-size:16px">${esc2(p)}</p>`).join('');
  if(s.bullets&&s.bullets.length)h+=`<ul style="margin:8px 0;padding-right:22px;line-height:1.95;font-size:16px">${s.bullets.map(b=>`<li style="margin:4px 0">${esc2(b)}</li>`).join('')}</ul>`;
  if(s.table&&s.table.headers)h+=`<table style="width:100%;border-collapse:collapse;margin:14px 0;font-size:15px"><tr>${s.table.headers.map(x=>`<th style="background:${ac};color:${on};padding:9px 12px;text-align:right">${esc2(x)}</th>`).join('')}</tr>${(s.table.rows||[]).map((r,i)=>`<tr style="background:${i%2?tint:'#fff'}">${r.map(x=>`<td style="padding:9px 12px;border-bottom:1px solid #e5e7eb">${esc2(x)}</td>`).join('')}</tr>`).join('')}</table>`;
  if(s.callout)h+=`<div style="background:${tint};border-right:4px solid ${ac};padding:12px 16px;border-radius:10px;margin:14px 0;line-height:1.9">${esc2(s.callout)}</div>`;return h}).join('');
 return `<div dir="rtl" style="font-family:Tajawal,Tahoma,sans-serif;max-width:820px;margin:0 auto;padding:14px;background:#fff;color:#1f2937;border-radius:14px"><div style="background:${ac};color:${on};padding:26px 28px;border-radius:14px"><div style="font-size:30px;font-weight:800;line-height:1.4">${esc2(o.title)}</div>${o.subtitle?`<div style="opacity:.9;margin-top:6px;font-size:16px">${esc2(o.subtitle)}</div>`:''}</div>${sec}</div>`}
reg('build_document','📄 بصمّم المستند','بناء مستند عربي منسّق وجميل محليًا (عنوان ملوّن، فقرات، قوائم، جداول بصفوف متبادلة، صناديق ملاحظات) من هيكل بسيط، وحفظه كمخرج أو ملاحظة. أفضل وأرخص من كتابة HTML يدويًا: ابعت المحتوى بس والتصميم عليه.',{title:S,subtitle:S,accent:d(S,'لون hex رئيسي'),sections:{type:'array',items:{type:'object',properties:{heading:S,text:S,bullets:{type:'array',items:S},table:{type:'object',properties:{headers:{type:'array',items:S},rows:{type:'array',items:{type:'array',items:S}}}},callout:S}}},save_as:{type:'string',enum:['artifact','note','both']}},['title','sections'],a=>{if(!a.title||!Array.isArray(a.sections))return er('محتاج title وsections');const html=docHtml(a),res={};
 if(a.save_as!=='note'){const l=AR(),id=Date.now();l.unshift({id,title:a.title,content:html});sAR(l);res.artifact=a.title;act('✅ اتحفظ في المخرجات: "'+a.title+'"');try{aiOfferGoto('المخرج',()=>window.aiShell&&aiShell.art(id),{t:'art',id})}catch(e){}}
 if(a.save_as==='note'||a.save_as==='both'){const t=getUniqueNoteTitle(a.title);notePages.push({id:Date.now()+1,title:t,content:html});saveNotesToLocal();res.note=t;act('✅ اتضافت ملاحظة: "'+t+'"')}
 return ok(Object.assign({chars:html.length},res))});
// ---------- تعليمات النظام ----------
const _sb=window.buildAISystemInstructionText;
if(typeof _sb==='function')window.buildAISystemInstructionText=function(){return _sb.apply(this,arguments)+'\n\nقواعد الشغل على المحتوى الكبير: الملاحظات والمخرجات والملفات الطويلة ما تتبعتش ولا تتكتب كلها من الأول. اقرا بالأجزاء (note_outline / read_note_part / file_read_lines / file_grep) وعدّل بالتعديل الجزئي (patch_note / insert_in_note / patch_artifact / file_edit_lines / file_regex_replace) بدل ما تعيد كتابة كل المحتوى. للمستندات والتقارير والخطط الجميلة استخدم build_document وابعت المحتوى بس. الحساب والعدّ والتواريخ والتحويلات والمقارنة اعملها بالأدوات المحلية (calculate / text_stats / date_math / unit_convert / diff_texts) بدل التخمين، ولا تحذف مهام كتير من غير تأكيد المستخدم.'};
// ---------- التقاط الطلبات للأدوات ----------
const _nt=window.aiRequestNeedsTools;
if(typeof _nt==='function')window.aiRequestNeedsTools=function(t){return _nt.apply(this,arguments)||/(ملاحظ|مخرج|ملف|عدّل|عدل|استبدل|بدّل|لون|ألوان|باليت|تباين|نسّق|نسق|تصميم|مستند|تقرير|قارن|فرق|احسب|عدّ|كلمات|تاريخ|كام يوم|json|regex|عشوائي|كل المهام|مهام كتير|انسخ)/i.test(String(t||''))};
// ---------- مرونة الاتصال: تبديل المفاتيح + موديلات بديلة (503/500/429) ----------
const _cg=window.callGeminiAPI;
if(typeof _cg==='function'){
 const sz=o=>{let n=0;(function w(x){if(typeof x==='string')n+=x.length;else if(x&&typeof x==='object')for(const k in x){if(k==='data'||k==='uri')continue;w(x[k])}})(o);return n};
 const sleep=(ms,sig)=>new Promise((res,rej)=>{if(sig&&sig.aborted)return rej(new Error('تم الإيقاف'));const t=setTimeout(res,ms);if(sig)sig.addEventListener('abort',()=>{clearTimeout(t);rej(new Error('تم الإيقاف'))},{once:true})});
 const PRIMARY=(typeof AI_MODEL==='string'?AI_MODEL:'gemini-3.6-flash');
 const STATIC=['gemini-3.5-flash','gemini-3.1-flash','gemini-3-flash','gemini-2.5-flash','gemini-flash-latest'];
 const cool={},bad=new Set();let fbCache=null;
  const rlLoad=()=>{try{return JSON.parse(LS.getItem('ai_rl_v1')||'{}')||{}}catch(e){return{}}};
  const rlCount=m=>{const n=Date.now();return (rlLoad()[m]||[]).filter(t=>n-t<60000).length};
  const rlHit=m=>{try{const o=rlLoad(),n=Date.now();o[m]=(o[m]||[]).filter(t=>n-t<60000);o[m].push(n);LS.setItem('ai_rl_v1',JSON.stringify(o))}catch(e){}};
  const rlCap=m=>/lite/.test(m)?(/3\.5/.test(m)?12:8):4;
 const ver=n=>{const m=/gemini-(\d+(?:\.\d+)?)/.exec(n);return m?parseFloat(m[1]):0};
 const sig=()=>(typeof aiCurrentAbort!=='undefined'&&aiCurrentAbort)?aiCurrentAbort.signal:null;
 const status=m=>{const x=/Gemini API error \((\d{3})\)/.exec(m);return x?+x[1]:0};
 const note=t=>{try{showAITypingIndicator(t)}catch(_){}};
 async function fallbacks(){
  if(fbCache)return fbCache;
  let list=null;
  try{const c=JSON.parse(LS.getItem('ai_fb_models_v1')||'null');if(c&&Date.now()-c.t<864e5&&c.l&&c.l.length)list=c.l}catch(e){}
  if(!list){try{
   const key=(typeof getEffectiveAIApiKey==='function'&&getEffectiveAIApiKey())||decodeDefaultAIKey(0);
   const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000&key='+encodeURIComponent(key));
   if(r.ok){const j=await r.json();
    list=(j.models||[]).filter(m=>(m.supportedGenerationMethods||[]).includes('generateContent')).map(m=>String(m.name).replace(/^models\//,'')).filter(n=>/^gemini-[\d.]+-flash/.test(n)&&!/image|tts|live|audio|embed|native|robot|computer|custom|exp|thinking/.test(n))
     .sort((a,b)=>{const f=(x,y)=>x===y?0:(x?1:-1);return f(/lite/.test(a),/lite/.test(b))||f(/preview/.test(a),/preview/.test(b))||(ver(b)-ver(a))});
    if(list.length)LS.setItem('ai_fb_models_v1',JSON.stringify({t:Date.now(),l:list}))}
  }catch(e){}}
  const out=(list||[]).filter(n=>n!==PRIMARY);
  STATIC.forEach(n=>{if(n!==PRIMARY&&!out.includes(n))out.push(n)});
  return fbCache=out.slice(0,6)}
 window.callGeminiAPI=async function(ti,tools,sys,attempt){
  if(attempt)return _cg.apply(this,arguments);
  const n0=sz(ti)+String(sys||'').length;
  if(n0>900000)throw new Error('الطلب كبير أوي ('+Math.round(n0/1000)+' ألف حرف) وجوجل مش هتقبله. ابعت الملف الكبير على أجزاء، أو افتح محادثة جديدة، والمدرب يقرا الملفات بالأجزاء بأدوات file_grep وfile_read_lines.');
  const self=this,args=arguments;
  const run=async model=>{rlHit(model);window.__aiModelOverride=(model===PRIMARY?null:model);try{return await _cg.apply(self,args)}finally{window.__aiModelOverride=null}};
  let pref=null;try{const p=JSON.parse(LS.getItem('ai_pref_model_v1')||'null');if(p&&p.m&&p.m!==PRIMARY&&Date.now()<p.u)pref=p.m}catch(e){}
   let chain=pref?[pref,PRIMARY]:[PRIMARY],loaded=false,waitS=0,switched=false,lastS=0,lastD='';const t0=Date.now();
  const need=async()=>{if(!loaded){loaded=true;chain=[...new Set(chain.concat(await fallbacks()))]}};
  if(Date.now()<(cool[PRIMARY]||0))await need();
  for(let round=0;round<2;round++){
   for(let i=0;;i++){
    if(i>=chain.length){if(loaded)break;await need();if(i>=chain.length)break}
    const model=chain[i];
    if(bad.has(model))continue;
    if(round===0&&(Date.now()<(cool[model]||0)||rlCount(model)>=rlCap(model)))continue;
    for(let k=0;k<2;k++){
     try{const res=await run(model);try{if(model!==PRIMARY){if(model!==pref)LS.setItem('ai_pref_model_v1',JSON.stringify({m:model,u:Date.now()+9e5}));console.info('[AI] اشتغل بالموديل البديل',model)}else LS.removeItem('ai_pref_model_v1')}catch(_){}return res}
     catch(e){
      const m=String(e&&e.message||''),s=status(m);lastS=s||lastS;lastD=m.replace(/^Gemini API error \(\d+\):\s*/,'').replace(/\s+/g,' ').slice(0,110);try{LS.setItem('ai_last_err_v1',m.slice(0,500))}catch(_){}console.warn('[AI] فشل',model,s||'شبكة',(Date.now()-t0)+'ms',m.slice(0,300));
      if(e&&e.name==='AbortError'||/تم الإيقاف/.test(m))throw e;
      if(/حصتها اليومية|access denied/i.test(m))throw e;
      if(s===429){const r=/retry(?:Delay"?\s*:?\s*"?|\s+in\s+)([\d.]+)\s*s/i.exec(m);if(r)waitS=Math.max(waitS,Math.ceil(+r[1]));if(/limit:\s*0\b/i.test(m))bad.add(model);cool[model]=Date.now()+Math.min(60000,Math.max(/quota/i.test(m)?30000:5000,r?Math.ceil(+r[1])*1000:0));break}
      if(s>=500||(!s&&(e instanceof TypeError||/fetch|network|Failed/i.test(m)))){
       if(k===0){await sleep(500,sig());continue}
       cool[model]=Date.now()+10000;break}
      if((s===400||s===404)&&model!==PRIMARY){bad.add(model);break}
      throw e}
    }
    if(!switched){switched=true;note('⏳ الموديل مزحوم ('+(lastS||'شبكة')+' - '+model+')'+(lastD?' — '+lastD:'')+'، بجرّب طريق تاني...')}
   }
   if(round===0){const w=Math.min(4,Math.max(1,waitS||1));note('⏳ لسه مزحوم، هحاول تاني بعد '+w+' ثواني');await sleep(w*1000,sig())}
  }
  throw new Error('جوجل مزحومة أوي دلوقتي وكل المفاتيح والموديلات البديلة ما ردّتش. استنى دقيقة وجرّب تاني.')}
}
}catch(e){console.error('aiPowerTools',e)}
})();

