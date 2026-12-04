
(function(){
try{
const AA=APP_ACTIONS,DECL=AI_TOOLS_DECLARATION[0].functionDeclarations,LB=AI_FN_STATUS_LABELS;
const S={type:'string'},N={type:'number'},B={type:'boolean'};
const d_=(t,x)=>Object.assign({},t,{description:x});
const E=(a,x)=>({type:'string',enum:a,description:x});
const reg=(n,lab,desc,p,r,h)=>{AA[n]={description:desc,parameters:{type:'object',properties:p,required:r||[]},handler:h};DECL.push({name:n,description:desc,parameters:AA[n].parameters});LB[n]=lab};

// =====================================================
// الأداة 1: html_to_pdf — تحويل HTML لـ PDF (RTL + خطوط عربي + ألوان الخلفية)
// بتشتغل جوه المتصفح: iframe مخفي → html2canvas لكل صفحة → تجميع بـ jsPDF (أو PDFLib كبديل)
// ملحوظة: النص في الـ PDF الناتج بيبقى صورة (مش قابل للتحديد/النسخ).
// =====================================================
const H2P_SIZES={A3:[297,420],A4:[210,297],A5:[148,210],Letter:[215.9,279.4],Legal:[215.9,355.6]};
const H2P_FONTS=['Cairo','Tajawal','Amiri','Almarai','Changa'];
const H2P_MMPX=96/25.4;
const h2pWait=ms=>new Promise(r=>setTimeout(r,ms));
const h2pRace=(p,ms)=>Promise.race([p,h2pWait(ms)]);
function h2pHexRgb(h){h=String(h||'').replace('#','');if(h.length===3)h=h.split('').map(c=>c+c).join('');const n=parseInt(h.slice(0,6),16);return[(n>>16)&255,(n>>8)&255,n&255]}
function h2pClean(doc){
  doc.querySelectorAll('script,iframe,frame,object,embed,base,meta[http-equiv]').forEach(e=>e.remove());
  doc.querySelectorAll('*').forEach(el=>{
    Array.from(el.attributes).forEach(at=>{
      const n=at.name.toLowerCase(),v=String(at.value||'').trim().toLowerCase();
      if(n.indexOf('on')===0)el.removeAttribute(at.name);
      else if((n==='href'||n==='src'||n==='xlink:href'||n==='action')&&v.indexOf('javascript:')===0)el.removeAttribute(at.name);
    });
  });
}
// بيحسب أماكن قطع الصفحات: مش مضاعفات ثابتة، لكن أقرب مكان آمن (بين سطرين، قبل كارت أو جدول أو صورة، ومش بين عنوان وأول سطر بعده)
function h2pCuts(fr,ch,effH){
  const win=fr.contentWindow,doc=fr.contentDocument,root=doc.getElementById('__h2p'),sy=win.pageYOffset||0;
  const lines=[],soft=[],forced=[];
  const R=el=>{const r=el.getBoundingClientRect();return{t:r.top+sy,b:r.bottom+sy,h:r.height}};
  const tw=doc.createTreeWalker(root,4,null),rg=doc.createRange();let n,cnt=0;
  while((n=tw.nextNode())&&cnt<40000){
    if(!n.nodeValue||!n.nodeValue.trim())continue;
    const p=n.parentElement;if(!p)continue;
    const cs=win.getComputedStyle(p);if(cs.display==='none'||cs.visibility==='hidden')continue;
    rg.selectNodeContents(n);
    for(const r of rg.getClientRects()){cnt++;if(r.height<2||r.width<1)continue;lines.push([r.top+sy+r.height*0.08,r.bottom+sy-r.height*0.08])}
  }
  const els=Array.from(root.querySelectorAll('*')).slice(0,8000);
  for(const el of els){
    const cs=win.getComputedStyle(el);if(cs.display==='none')continue;
    const tg=el.tagName.toLowerCase(),r=R(el);if(r.h<2)continue;
    const cn=typeof el.className==='string'?el.className:'';
    const brk=cs.breakBefore==='page'||cs.breakBefore==='always'||cs.pageBreakBefore==='always'||cs.pageBreakBefore==='left'||cs.pageBreakBefore==='right'||/(^|\s)(page-break|pagebreak|new-page)(\s|$)/.test(cn);
    if(brk&&r.t>2)forced.push(r.t);
    const avoid=cs.breakInside==='avoid'||cs.pageBreakInside==='avoid'||cs.breakInside==='avoid-page';
    const media=/^(img|svg|canvas|video|figure)$/.test(tg);
    const row=tg==='tr';
    const textBlk=/^(p|li|dd|dt|figcaption|summary|h[1-6])$/.test(tg);
    const bgc=cs.backgroundColor,hasBg=!!bgc&&bgc!=='rgba(0, 0, 0, 0)'&&bgc!=='transparent';
    const hasBorder=['Top','Bottom','Left','Right'].some(k=>parseFloat(cs['border'+k+'Width'])>0&&cs['border'+k+'Style']!=='none');
    const card=(hasBg||hasBorder)&&r.h<=ch*0.35&&(el.textContent||'').trim().length>0&&!/^(html|body|span|a|b|i|em|strong|code|u|small)$/.test(tg);
    if(((avoid||media)&&r.h<=ch*0.95)||(row&&r.h<=ch*0.6)||(textBlk&&r.h<=ch*0.14)||card)soft.push([r.t+1,r.b-1]);
    if(/^h[1-6]$/.test(tg)){
      const nx=el.nextElementSibling;let end=r.b;
      if(nx){const q=R(nx);end=Math.max(r.b,Math.min(q.b,q.t+60))}
      soft.push([r.t+1,end]);
    }
  }
  const merge=a=>{const s=a.slice().sort((x,y)=>x[0]-y[0]),o=[];for(const v of s){const l=o[o.length-1];if(l&&v[0]<l[1])l[1]=Math.max(l[1],v[1]);else o.push([v[0],v[1]])}return o};
  const mAll=merge(lines.concat(soft)),mLines=merge(lines);
  const find=(set,start,limit)=>{
    let y=limit;
    for(let k=0;k<400;k++){
      let hit=null;for(const v of set){if(v[0]>=y)break;if(y<v[1]&&v[0]<y){hit=v;break}}
      if(!hit)return y;
      y=hit[0]-1;if(y<=start+10)return -1;
    }
    return -1;
  };
  forced.sort((a,b)=>a-b);
  const cuts=[0];let g=0;
  while(cuts[cuts.length-1]<effH-2&&g++<400){
    const start=cuts[cuts.length-1],limit=start+ch;
    const f=forced.find(v=>v>start+3&&v<=limit&&v<effH-2);
    if(f!==undefined){cuts.push(Math.round(f));continue}
    if(effH<=limit+1){cuts.push(effH);break}
    let cut=find(mAll,start,limit);
    if(cut<0||cut<start+ch*0.55){const c2=find(mLines,start,limit);cut=(c2>start+ch*0.3)?c2:limit}
    cuts.push(Math.floor(cut));
  }
  if(cuts[cuts.length-1]<effH)cuts.push(effH);
  return cuts;
}
// إصلاح النص العربي قبل التصوير: letter-spacing بيقطّع الحروف ويعكسها في html2canvas، وbidi-override وdirection:ltr بيعكسوا العنوان، والنص المتدرّج (background-clip:text) بيختفي أو بيتشوّه
function h2pFixText(fr,rtl){
  const win=fr.contentWindow,doc=fr.contentDocument,root=doc.getElementById('__h2p');
  const AR=/[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/g,LT=/[A-Za-z]/g;
  const own=el=>{let s='';for(const c of el.childNodes)if(c.nodeType===3)s+=c.nodeValue;return s};
  Array.from(root.querySelectorAll('*')).slice(0,8000).concat([root]).forEach(el=>{
    const cs=win.getComputedStyle(el),t=own(el),ar=(t.match(AR)||[]).length,lt=(t.match(LT)||[]).length;
    el.style.setProperty('letter-spacing','normal','important');
    el.style.setProperty('word-break','normal','important');
    if(/^(inherit|none)$/.test(cs.textTransform)===false)el.style.setProperty('text-transform','none','important');
    if(ar>0){
      if(/override/.test(cs.unicodeBidi))el.style.setProperty('unicode-bidi','isolate','important');
      if(rtl&&cs.direction==='ltr'&&ar>=lt*1.5&&ar>=2){el.style.setProperty('direction','rtl','important');if(cs.textAlign==='left'||cs.textAlign==='start')el.style.setProperty('text-align','right','important')}
      el.style.setProperty('font-variant-ligatures','normal','important');
    }
    const clip=cs.webkitBackgroundClip||cs.backgroundClip;
    if(clip==='text'){
      const g=(cs.backgroundImage||'').match(/rgba?\([^)]*\)|#[0-9a-fA-F]{3,8}/);
      let col=g?g[0]:'#1a1a1a';
      el.style.setProperty('-webkit-background-clip','border-box','important');
      el.style.setProperty('background-clip','border-box','important');
      el.style.setProperty('background','none','important');
      el.style.setProperty('-webkit-text-fill-color',col,'important');
      el.style.setProperty('color',col,'important');
    }
  });
}

// بيقيس المحتوى الفعلي جوه الصفحة (أعلى/أسفل أول وآخر عنصر ظاهر) ويطلّع أكبر الفراغات بين العناصر
function h2pMeasure(fr){
  const win=fr.contentWindow,doc=fr.contentDocument,root=doc.getElementById('__h2p');
  const sy=win.pageYOffset||0,rr=root.getBoundingClientRect(),rootH=rr.height||1;
  let top=Infinity,bottom=0;const items=[];
  const desc=el=>{let s=el.tagName.toLowerCase();if(el.id)s+='#'+el.id;const c=(typeof el.className==='string'?el.className:'').trim().split(/\s+/)[0];if(c)s+='.'+c;const tx=(el.textContent||'').replace(/\s+/g,' ').trim().slice(0,18);return tx?s+'("'+tx+'")':s};
  const els=Array.from(root.querySelectorAll('*')).slice(0,5000);
  for(const el of els){
    const cs=win.getComputedStyle(el);
    if(cs.display==='none'||cs.visibility==='hidden'||+cs.opacity===0)continue;
    const r=el.getBoundingClientRect();if(r.height<1||r.width<1)continue;
    let own=false;for(const n of el.childNodes){if(n.nodeType===3&&n.textContent.trim()){own=true;break}}
    const tg=el.tagName.toLowerCase();
    const media=/^(img|svg|canvas|video|hr)$/.test(tg);
    const bgc=cs.backgroundColor;const hasBg=!!bgc&&bgc!=='rgba(0, 0, 0, 0)'&&bgc!=='transparent'&&r.height<rootH*0.85;
    const hasBorder=['Top','Bottom'].some(k=>parseFloat(cs['border'+k+'Width'])>0&&cs['border'+k+'Style']!=='none')&&r.height<rootH*0.85;
    if(!(own||media||hasBg||hasBorder))continue;
    const t=r.top+sy,b=r.bottom+sy;top=Math.min(top,t);bottom=Math.max(bottom,b);items.push({t,b,d:desc(el)});
  }
  if(!items.length){top=0;bottom=rr.bottom+sy}
  items.sort((x,y)=>x.t-y.t);
  const gaps=[];let maxB=null,maxD='';
  for(const it of items){
    if(maxB!==null&&it.t-maxB>H2P_MMPX*8)gaps.push({mm:(it.t-maxB)/H2P_MMPX,before:maxD,after:it.d});
    if(maxB===null||it.b>maxB){maxB=it.b;maxD=it.d}
  }
  gaps.sort((x,y)=>y.mm-x.mm);
  return {top:Math.max(0,top),bottom,gaps:gaps.slice(0,3)};
}
async function h2pRun(a){
  if(a&&!String(a.html||'').trim()&&a.file){const fb=await aiFileBytes(a.file);a=Object.assign({},a,{html:new TextDecoder('utf-8').decode(fb.bytes)})}
  if(!a||!String(a.html||'').trim())throw new Error('محتاج كود HTML في الحقل html (أو اسم ملف HTML من المحادثة في الحقل file)');
  if(typeof html2canvas==='undefined')throw new Error('مكتبة html2canvas مش متحمّلة — محتاج اتصال بالإنترنت وجرّب تاني');
  let wmm,hmm;
  const clampMm=(v,d)=>Math.max(50,Math.min(2000,isNaN(+v)||!+v?d:+v));
  if(a.page_size==='custom'||(!a.page_size&&(+a.width_mm||+a.height_mm))){wmm=clampMm(a.width_mm,210);hmm=clampMm(a.height_mm,297)}
  else{[wmm,hmm]=H2P_SIZES[a.page_size]||H2P_SIZES.A4;const land=a.orientation==='landscape';if(land&&wmm<hmm)[wmm,hmm]=[hmm,wmm]}
  const fit=(a.fit==='content'||a.fit==='trim_last')?a.fit:'none';
  const mm=Math.max(0,Math.min(40,a.margin_mm==null||isNaN(+a.margin_mm)?12:+a.margin_mm));
  const pw=Math.round(wmm*H2P_MMPX),ph=Math.round(hmm*H2P_MMPX),m=Math.round(mm*H2P_MMPX),ch=ph-2*m;
  if(ch<200)throw new Error('الهوامش كبيرة أوي، قلّلها');
  const scale=Math.max(1,Math.min(3,+a.scale||2));
  const rtl=a.rtl!==false;
  const bg=/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(String(a.background||''))?a.background:'#ffffff';
  const printBg=a.print_background!==false;
  const font=H2P_FONTS.indexOf(a.font)!==-1?a.font:'';

  // 1) تجهيز الـ HTML: تنظيف + لفّ المحتوى في حاوية بعرض الصفحة
  const doc=new DOMParser().parseFromString(String(a.html),'text/html');
  h2pClean(doc);
  if(!doc.head)doc.documentElement.insertBefore(doc.createElement('head'),doc.body);
  const meta=doc.createElement('meta');meta.setAttribute('charset','utf-8');doc.head.insertBefore(meta,doc.head.firstChild);
  const base=doc.createElement('style');
  const ff=(font?"'"+font+"',":'')+"'Segoe UI',Tahoma,'Noto Naskh Arabic','Noto Sans Arabic',Arial,sans-serif";
  base.textContent='html,body{margin:0;padding:0;}html{background:'+bg+';}body{background:'+bg+';}'
    +'#__h2p{box-sizing:border-box;width:'+pw+'px;padding:0 '+m+'px;direction:'+(rtl?'rtl':'ltr')+';text-align:'+(rtl?'right':'left')+';font-family:'+ff+';line-height:1.7;color:#111;overflow-wrap:break-word;word-break:normal;}#__h2p *{letter-spacing:normal!important;}'
    +'#__h2p img{max-width:100%;height:auto;}#__h2p table{max-width:100%;}'
    +(printBg?'':'#__h2p *{background:none!important;box-shadow:none!important;}');
  doc.head.insertBefore(base,doc.head.children[1]||null);
  if(font){const lk=doc.createElement('link');lk.rel='stylesheet';lk.href='https://fonts.googleapis.com/css2?family='+font+':wght@400;700&display=swap';doc.head.appendChild(lk);}
  const wrap=doc.createElement('div');wrap.id='__h2p';
  while(doc.body.firstChild)wrap.appendChild(doc.body.firstChild);
  doc.body.appendChild(wrap);
  doc.documentElement.setAttribute('dir',rtl?'rtl':'ltr');
  const srcdoc='<!DOCTYPE html>'+doc.documentElement.outerHTML;

  const fr=document.createElement('iframe');
  fr.setAttribute('aria-hidden','true');
  fr.style.cssText='position:fixed;left:-100000px;top:0;width:'+pw+'px;height:'+ph+'px;border:0;opacity:0;pointer-events:none;';
  try{
    await new Promise((ok,no)=>{const t=setTimeout(()=>no(new Error('تحميل الصفحة اتأخر أوي')),20000);fr.onload=()=>{clearTimeout(t);ok()};fr.srcdoc=srcdoc;document.body.appendChild(fr);});
    const idoc=fr.contentDocument;
    // 2) استنى الخطوط والصور
    try{await h2pRace(idoc.fonts.ready,9000)}catch(e){}
    await h2pRace(Promise.all(Array.from(idoc.images).map(im=>im.complete?1:new Promise(r=>{im.onload=im.onerror=r}))),12000);
    await h2pWait(150);
    // 3) فواصل الصفحات والعناصر اللي مينفعش تتقطع
    h2pFixText(fr,rtl);
    await h2pWait(80);
    const meas=h2pMeasure(fr);
    const bcs=fr.contentWindow.getComputedStyle(idoc.body);
    const totalH=Math.max(20,Math.ceil(idoc.getElementById('__h2p').getBoundingClientRect().bottom+(parseFloat(bcs.paddingBottom)||0)+(parseFloat(bcs.marginBottom)||0)));
    const effH=fit==='none'?totalH:Math.max(20,Math.min(totalH,Math.ceil(meas.bottom)+2));
    const cuts=fit==='content'?[0,effH]:h2pCuts(fr,ch,effH);
    const pages=fit==='content'?1:Math.max(1,cuts.length-1);
    if(pages>60)throw new Error('المحتوى طويل أوي ('+pages+' صفحة) — قسّمه لأكتر من ملف (الحد 60 صفحة)');

    // 4) تصوير كل صفحة
    const root=idoc.documentElement,shots=[];
    if(fit==='content'){
      const y0=Math.max(0,Math.floor(meas.top)-2),h0=Math.max(20,effH-y0);
      const sc=Math.min(scale,15000/h0);
      if(sc<0.9)throw new Error('المحتوى طويل أوي لصفحة واحدة ('+Math.round(h0/H2P_MMPX)+' مم). استخدم fit=trim_last أو قسّمه.');
      const cv=await html2canvas(root,{backgroundColor:bg,scale:sc,useCORS:true,logging:false,x:0,y:y0,width:pw,height:h0,windowWidth:pw,windowHeight:totalH,scrollX:0,scrollY:0});
      shots.push({url:cv.toDataURL('image/jpeg',0.92),h:h0});cv.width=cv.height=0;
    }else{
      for(let i=0;i<pages;i++){
        const y=cuts[i],h=Math.max(20,cuts[i+1]-cuts[i]);
        const cv=await html2canvas(root,{backgroundColor:bg,scale:scale,useCORS:true,logging:false,x:0,y:y,width:pw,height:h,windowWidth:pw,windowHeight:totalH,scrollX:0,scrollY:0});
        shots.push({url:cv.toDataURL('image/jpeg',0.92),h:h});
        cv.width=cv.height=0;
        await h2pWait(0);
      }
    }
    const heights=shots.map((s,i)=>(fit==='content'||(fit==='trim_last'&&i===shots.length-1))?Math.max(20,s.h*wmm/pw+2*mm):hmm);

    // 5) تجميع الـ PDF
    const [br,bgc,bb]=h2pHexRgb(bg);
    let bytes;
    const J=window.jspdf&&window.jspdf.jsPDF;
    if(J){
      const pdf=new J({orientation:wmm>heights[0]?'landscape':'portrait',unit:'mm',format:[wmm,heights[0]],compress:true});
      shots.forEach((s,i)=>{
        if(i>0)pdf.addPage([wmm,heights[i]],wmm>heights[i]?'landscape':'portrait');
        pdf.setFillColor(br,bgc,bb);pdf.rect(0,0,wmm,heights[i],'F');
        pdf.addImage(s.url,'JPEG',0,mm,wmm,s.h*wmm/pw,undefined,'FAST');
        if(a.page_numbers&&shots.length>1&&fit!=='content'){try{pdf.setFontSize(9);pdf.setTextColor(120,120,120);pdf.text((i+1)+' / '+shots.length,wmm/2,heights[i]-Math.min(5,Math.max(2.5,mm/2.5)),{align:'center'})}catch(e){}}
      });
      bytes=new Uint8Array(pdf.output('arraybuffer'));
    }else{
      const P=await aiLib('PDFLib'),pd=await P.PDFDocument.create(),W=wmm*72/25.4,Hh=hmm*72/25.4;
      for(let si=0;si<shots.length;si++){
        const s=shots[si],HH=heights[si]*72/25.4;
        const pg=pd.addPage([W,HH]);
        pg.drawRectangle({x:0,y:0,width:W,height:HH,color:P.rgb(br/255,bgc/255,bb/255)});
        const img=await pd.embedJpg(aiB64ToBytes(s.url.split(',')[1]));
        const ih=s.h*W/pw;
        pg.drawImage(img,{x:0,y:HH-mm*72/25.4-ih,width:W,height:ih});
      }
      bytes=await pd.save();
    }
    const nm=aiBase(a.name||'مستند','','pdf');
    const file=await aiAddOutputFile(nm,'application/pdf',bytes);
    const f1=x=>Math.round(x*10)/10;
    const sizeTxt=fit==='content'?(wmm+'×'+f1(heights[0])+' مم (صفحة واحدة على قد المحتوى)'):((fit==='trim_last'&&pages===1)?(wmm+'×'+f1(heights[0])+' مم (صفحة واحدة مقصوصة من تحت على قد المحتوى)'):(wmm+'×'+hmm+' مم'+(fit==='trim_last'?' (آخر صفحة مقصوصة على قد المحتوى)':'')));
    const lastFill=Math.round(((effH-cuts[Math.max(0,pages-1)])/ch)*100);
    const diag=' تشخيص الفراغات: فراغ داخلي في الـ HTML فوق أول عنصر '+f1(meas.top/H2P_MMPX)+' مم وتحت آخر عنصر '+f1(Math.max(0,totalH-meas.bottom)/H2P_MMPX)+' مم'
      +(fit==='none'?('، آخر صفحة ممتلئة '+Math.min(100,lastFill)+'% بس'):'')
      +(meas.gaps.length?('. أكبر فراغات بين العناصر: '+meas.gaps.map(g=>f1(g.mm)+' مم بين '+g.before+' و '+g.after).join(' | ')):'')
      +'. لو عايز فراغات أقل: قلّل margin/padding في الأماكن دي (html_edit أو file_replace) وأعد التحويل'+(fit==='content'?'.':'، أو استخدم fit="content" وmargin_mm صغير.');
    return aiOk('اتعمل ملف PDF: '+nm+' ('+pages+' صفحة، '+sizeTxt+(rtl?'، RTL':'')+'). ملحوظة: النص جوه الملف صورة وغير قابل للتحديد أو النسخ.'+diag,file);
  }finally{try{fr.remove()}catch(e){}}
}
if(!AA.html_to_pdf)reg('html_to_pdf','📄 بحوّل الـ HTML لـ PDF',
 'تحويل كود HTML/CSS لملف PDF جاهز للتنزيل. بيتحكم في المقاس (page_size/custom) وفي الفراغات (fit)، وبيرجّع تشخيص للفراغات الداخلية وأكبر فراغات بين العناصر. بيدعم العربي واتجاه اليمين لليسار (RTL) وألوان الخلفية والجداول والصور (data: URI أو روابط تدعم CORS) وفواصل الصفحات (page-break-before: always) وخطوط جوجل العربية (حقل font). الـ HTML بيتنضّف من السكريبتات. النص في الـ PDF الناتج بيبقى صورة (مش قابل للتحديد). الحد الأقصى 60 صفحة.',
 {html:d_(S,'كود HTML كامل أو جزء منه. CSS جوه <style> أو inline مدعوم. لازم يكون كامل ومكتوب مباشرة في الحقل (أو استخدم file بدله).'),
  file:d_(S,'بديل عن html: اسم ملف HTML موجود في المحادثة (مثلًا اتكتب بـ file_write) أو رقمه f1, f2... — بيوفر إنك تلزق الكود تاني'),
  name:d_(S,'اسم الملف الناتج (بدون .pdf)'),
  page_size:E(['A4','A3','A5','Letter','Legal','custom'],'مقاس الصفحة (الافتراضي A4). custom = مقاس مخصص بـ width_mm و height_mm'),
  width_mm:d_(N,'عرض الصفحة بالمم (مع page_size=custom أو وحدها). من 50 لـ 2000'),
  height_mm:d_(N,'طول الصفحة بالمم (مع custom). بيتجاهل مع fit=content'),
  fit:E(['none','content','trim_last'],'none (افتراضي) صفحات بمقاس ثابت | content صفحة واحدة طولها على قد المحتوى بالظبط من غير أي فراغ زيادة (استخدمه لما المستخدم يقول المحتوى بس / من غير فراغات) | trim_last صفحات عادية وآخر صفحة بس مقصوصة على قد محتواها'),
  orientation:E(['portrait','landscape'],'portrait طولي (افتراضي) أو landscape عرضي'),
  margin_mm:d_(N,'الهامش بالمليمتر (الافتراضي 12، من 0 لـ 40)'),
  rtl:d_(B,'اتجاه من اليمين لليسار (الافتراضي true)'),
  font:E(H2P_FONTS,'خط جوجل عربي اختياري (محتاج إنترنت)'),
  background:d_(S,'لون خلفية الصفحة hex مثل #ffffff (الافتراضي أبيض)'),
  print_background:d_(B,'طباعة ألوان وخلفيات العناصر (الافتراضي true)'),
  scale:d_(N,'جودة التصوير من 1 لـ 3 (الافتراضي 2، الأعلى أبطأ وأكبر حجمًا)'),
  page_numbers:d_(B,'ترقيم الصفحات في الأسفل (1 / 5). استخدمه للتقارير الطويلة مع هامش 12مم أو أكتر')},
 [],async a=>{try{return await h2pRun(a)}catch(e){return aiFail(e)}});

// =====================================================
// الأداة 2: docx_to_pdf و pdf_to_docx — تحويل متبادل بين Word وPDF (جوه المتصفح، من غير سيرفر)
// docx_to_pdf: بيقرا ملف الـ docx بنفسه (فقرات/ألوان/جداول مدمجة/صور/قوائم/RTL) ويحوّله HTML ثم يعدّيه على محرك الأداة 1 (html_to_pdf).
// pdf_to_docx: بيستخرج النص بمواضعه من PDF (pdf.js المدمج) ويبني فقرات، أو بيحط كل صفحة كصورة (mode=images).
// ملحوظة: النتيجة أقل دقة من LibreOffice، والـ PDF الناتج من docx_to_pdf نصه صورة (مش قابل للتحديد).
// =====================================================
const DX_W='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const DX_R='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const DX_WP='http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing';
const DX_A='http://schemas.openxmlformats.org/drawingml/2006/main';
const dxParse=s=>{const d=new DOMParser().parseFromString(s,'application/xml');if(d.getElementsByTagName('parsererror').length)throw new Error('ملف Word تالف أو مش مفهوم (XML غلط)');return d};
const dxKids=(el,n)=>el?Array.from(el.childNodes).filter(c=>c.nodeType===1&&(!n||c.localName===n)):[];
const dxKid=(el,n)=>dxKids(el,n)[0]||null;
const dxAtt=(el,n)=>{if(!el)return null;let v=el.getAttributeNS(DX_W,n);if(v==null)v=el.getAttribute('w:'+n);return v};
const dxVal=(el,n)=>{const k=dxKid(el,n);return k?dxAtt(k,'val'):null};
const dxTog=(el,n)=>{const k=dxKid(el,n);if(!k)return undefined;const v=dxAtt(k,'val');return !(v==='0'||v==='false'||v==='off'||v==='none')};
const dxCss=o=>Object.keys(o).filter(k=>o[k]!=null&&o[k]!=='').map(k=>k+':'+o[k]).join(';');
const dxHex=v=>(v&&/^[0-9a-f]{6}$/i.test(v))?'#'+v:null;
const dxPt=tw=>(+tw/20);
const dxEsc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const DX_HL={yellow:'#ffff00',green:'#00ff00',cyan:'#00ffff',magenta:'#ff00ff',blue:'#0000ff',red:'#ff0000',darkBlue:'#000080',darkCyan:'#008080',darkGreen:'#008000',darkMagenta:'#800080',darkRed:'#800000',darkYellow:'#808000',darkGray:'#808080',lightGray:'#c0c0c0',black:'#000000'};
const DX_BSTY={single:'solid',thick:'solid',double:'double',triple:'double',dotted:'dotted',dashed:'dashed',dashSmallGap:'dashed',dotDash:'dashed',dotDotDash:'dashed',wave:'solid'};
const DX_JC={left:'start',start:'start',right:'end',end:'end',center:'center',both:'justify',distribute:'justify'};
const DX_ARA=['أ','ب','ت','ث','ج','ح','خ','د','ذ','ر','ز','س','ش','ص','ض','ط','ظ','ع','غ','ف','ق','ك','ل','م','ن','ه','و','ي'];
function dxBorder(el){if(!el)return undefined;const v=dxAtt(el,'val');if(!v||v==='nil'||v==='none')return 'none';const sz=+dxAtt(el,'sz')||4;let w=Math.max(1,Math.round(sz/8*1.333));const st=DX_BSTY[v]||'solid';if(st==='double')w=Math.max(3,w);return w+'px '+st+' '+(dxHex(dxAtt(el,'color'))||'#000')}
function dxBorders(el){const o={};if(!el)return o;const M={top:'top',bottom:'bottom',left:'left',right:'right',start:'left',end:'right',insideH:'insideH',insideV:'insideV'};for(const k of dxKids(el)){const m=M[k.localName];if(m)o[m]=dxBorder(k)}return o}
function dxRun(rPr){const o={};if(!rPr)return o;
  let t=dxTog(rPr,'b');if(t!==undefined)o['font-weight']=t?'700':'400';
  t=dxTog(rPr,'i');if(t!==undefined)o['font-style']=t?'italic':'normal';
  const u=dxKid(rPr,'u'),s=dxTog(rPr,'strike'),ds=dxTog(rPr,'dstrike');
  if(u||s!==undefined||ds!==undefined){const d=[];if(u&&dxAtt(u,'val')!=='none')d.push('underline');if(s||ds)d.push('line-through');o['text-decoration']=d.join(' ')||'none'}
  const col=dxVal(rPr,'color');if(col&&col!=='auto'&&dxHex(col))o.color=dxHex(col);
  const sz=dxVal(rPr,'sz');if(sz)o['font-size']=(sz/2)+'pt';
  const hl=dxVal(rPr,'highlight');if(hl&&DX_HL[hl])o['background-color']=DX_HL[hl];
  const sh=dxKid(rPr,'shd');if(sh){const f=dxHex(dxAtt(sh,'fill'));if(f)o['background-color']=f}
  const rf=dxKid(rPr,'rFonts');if(rf){const n=dxAtt(rf,'ascii')||dxAtt(rf,'hAnsi')||dxAtt(rf,'cs');if(n)o['font-family']="'"+n.replace(/['"\\;<>]/g,'')+"',Tahoma,'Segoe UI',Arial,sans-serif"}
  const va=dxVal(rPr,'vertAlign');if(va==='superscript'){o['vertical-align']='super';o['font-size']='0.75em'}else if(va==='subscript'){o['vertical-align']='sub';o['font-size']='0.75em'}
  if(dxTog(rPr,'caps'))o['text-transform']='uppercase';
  if(dxTog(rPr,'smallCaps'))o['font-variant']='small-caps';
  return o}
function dxPara(pPr){const css={},meta={};if(!pPr)return{css,meta};
  const jc=dxVal(pPr,'jc');if(jc&&DX_JC[jc])css['text-align']=DX_JC[jc];
  const sp=dxKid(pPr,'spacing');if(sp){const b=dxAtt(sp,'before'),a=dxAtt(sp,'after'),l=dxAtt(sp,'line'),lr=dxAtt(sp,'lineRule');
    if(b!=null)css['margin-top']=dxPt(b)+'pt';if(a!=null)css['margin-bottom']=dxPt(a)+'pt';
    if(l!=null){if(lr==='exact')css['line-height']=dxPt(l)+'pt';else if(!lr||lr==='auto')css['line-height']=String(Math.round(l/240*100)/100)}}
  const ind=dxKid(pPr,'ind');if(ind){const st=dxAtt(ind,'start')!=null?dxAtt(ind,'start'):dxAtt(ind,'left'),en=dxAtt(ind,'end')!=null?dxAtt(ind,'end'):dxAtt(ind,'right'),fl=dxAtt(ind,'firstLine'),hg=dxAtt(ind,'hanging');
    if(st!=null)css['padding-inline-start']=dxPt(st)+'pt';if(en!=null)css['padding-inline-end']=dxPt(en)+'pt';
    if(hg!=null&&+hg)css['text-indent']='-'+dxPt(hg)+'pt';else if(fl!=null)css['text-indent']=dxPt(fl)+'pt';meta.hasInd=true}
  const sh=dxKid(pPr,'shd');if(sh){const f=dxHex(dxAtt(sh,'fill'));if(f)css['background-color']=f}
  const bd=dxKid(pPr,'pBdr');if(bd){const b=dxBorders(bd);const m={top:'border-top',bottom:'border-bottom',left:'border-inline-start',right:'border-inline-end'};for(const k in m)if(b[k])css[m[k]]=b[k]}
  const bi=dxTog(pPr,'bidi');if(bi!==undefined)meta.bidi=bi;
  if(dxTog(pPr,'pageBreakBefore'))meta.pb=true;
  const np=dxKid(pPr,'numPr');if(np)meta.num={id:dxVal(np,'numId'),lvl:+(dxVal(np,'ilvl')||0)};
  const ps=dxVal(pPr,'pStyle');if(ps)meta.style=ps;
  return{css,meta}}
function dxStyleSet(xml){
  const S={byId:{},defR:{},defP:{},defPM:{},defaultPara:null,defaultTbl:null};
  if(xml){const root=xml.documentElement;const dd=dxKid(root,'docDefaults');
    if(dd){S.defR=dxRun(dxKid(dxKid(dd,'rPrDefault'),'rPr'));const pp=dxPara(dxKid(dxKid(dd,'pPrDefault'),'pPr'));S.defP=pp.css;S.defPM=pp.meta}
    for(const st of dxKids(root,'style')){const id=dxAtt(st,'styleId');if(!id)continue;const ty=dxAtt(st,'type');const pp=dxPara(dxKid(st,'pPr'));
      S.byId[id]={type:ty,based:dxVal(st,'basedOn'),pCss:pp.css,pMeta:pp.meta,rCss:dxRun(dxKid(st,'rPr')),borders:dxBorders(dxKid(dxKid(st,'tblPr'),'tblBorders'))};
      if(dxAtt(st,'default')==='1'){if(ty==='paragraph')S.defaultPara=id;if(ty==='table')S.defaultTbl=id}}}
  S.get=function(id){const chain=[];let c=id,g=0;while(c&&S.byId[c]&&g++<12){chain.unshift(S.byId[c]);c=S.byId[c].based}
    const o={pCss:{},pMeta:{},rCss:{},borders:{}};chain.forEach(s=>{Object.assign(o.pCss,s.pCss);Object.assign(o.pMeta,s.pMeta);Object.assign(o.rCss,s.rCss);Object.assign(o.borders,s.borders)});return o};
  return S}
function dxNumSet(xml){const N={abs:{},num:{}};if(!xml)return N;const root=xml.documentElement;
  for(const a of dxKids(root,'abstractNum')){const id=dxAtt(a,'abstractNumId');const lv={};
    for(const l of dxKids(a,'lvl')){const il=+dxAtt(l,'ilvl');const ind=dxKid(dxKid(l,'pPr'),'ind');
      const lf=ind?(dxAtt(ind,'start')!=null?dxAtt(ind,'start'):dxAtt(ind,'left')):null;
      lv[il]={fmt:dxVal(l,'numFmt')||'decimal',text:dxVal(l,'lvlText')||'',start:+(dxVal(l,'start')||1),left:lf!=null?+lf:null,hang:ind?+(dxAtt(ind,'hanging')||0):null}}
    N.abs[id]=lv}
  for(const n of dxKids(root,'num'))N.num[dxAtt(n,'numId')]=dxVal(n,'abstractNumId');
  return N}
function dxAlpha(n,A){let s='';while(n>0){n--;s=A[n%A.length]+s;n=Math.floor(n/A.length)}return s}
function dxRoman(n){const m=[[1000,'m'],[900,'cm'],[500,'d'],[400,'cd'],[100,'c'],[90,'xc'],[50,'l'],[40,'xl'],[10,'x'],[9,'ix'],[5,'v'],[4,'iv'],[1,'i']];let s='';for(const[v,r]of m)while(n>=v){s+=r;n-=v}return s}
function dxNumFmt(fmt,n){switch(fmt){case 'lowerLetter':return dxAlpha(n,'abcdefghijklmnopqrstuvwxyz'.split(''));case 'upperLetter':return dxAlpha(n,'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''));case 'lowerRoman':return dxRoman(n);case 'upperRoman':return dxRoman(n).toUpperCase();case 'decimalZero':return(n<10?'0':'')+n;case 'arabicAlpha':return dxAlpha(n,DX_ARA);default:return String(n)}}
function dxBullet(t){const c=(t||'').charAt(0);if(['•','◦','▪','–','-','○','■','◆','✓','●'].indexOf(c)!==-1)return c;if(c==='o')return '◦';return '•'}
async function dxRels(z){const m={};const f=z.file('word/_rels/document.xml.rels');if(!f)return m;const x=dxParse(await f.async('string'));
  const MT={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',bmp:'image/bmp',svg:'image/svg+xml',webp:'image/webp'};
  for(const r of Array.from(x.getElementsByTagName('Relationship'))){
    if(!/\/image$/.test(r.getAttribute('Type')||'')||r.getAttribute('TargetMode')==='External')continue;
    let t=(r.getAttribute('Target')||'').replace(/^\//,'');let path=t.indexOf('word/')===0?t:'word/'+t;
    const parts=[];path.split('/').forEach(s=>{if(s==='..')parts.pop();else if(s&&s!=='.')parts.push(s)});path=parts.join('/');
    const mime=MT[(path.split('.').pop()||'').toLowerCase()],ff=z.file(path);if(!mime||!ff)continue;
    m[r.getAttribute('Id')]='data:'+mime+';base64,'+await ff.async('base64')}
  return m}
const DX_STD={A4:[210,297],A3:[297,420],A5:[148,210],Letter:[215.9,279.4],Legal:[215.9,355.6]};
// docx → {html, size, land, margin, rtl, stats}
async function dxToHtml(z){
  const doc=dxParse(await z.file('word/document.xml').async('string'));
  const S=dxStyleSet(z.file('word/styles.xml')?dxParse(await z.file('word/styles.xml').async('string')):null);
  const numb=z.file('word/numbering.xml')?dxNumSet(dxParse(await z.file('word/numbering.xml').async('string'))):null;
  const rels=await dxRels(z);
  const stats={paras:0,rtl:0,tables:0,images:0,skippedImages:0};const ctr={};
  const body=doc.getElementsByTagNameNS(DX_W,'body')[0];if(!body)throw new Error('مفيش body في المستند');
  function drawingHtml(dr){
    const bl=dr.getElementsByTagNameNS(DX_A,'blip')[0];const rid=bl&&(bl.getAttributeNS(DX_R,'embed')||bl.getAttributeNS(DX_R,'link'));
    const src=rid&&rels[rid];if(!src){if(bl)stats.skippedImages++;return ''}
    const ex=dr.getElementsByTagNameNS(DX_WP,'extent')[0];const w=ex?(+ex.getAttribute('cx')||0)/9525:0;stats.images++;
    return '<img src="'+src+'" style="'+(w?'width:'+Math.round(w)+'px;':'')+'max-width:100%;height:auto;vertical-align:middle">'}
  function pictHtml(pc){
    const im=pc.getElementsByTagName('v:imagedata')[0];if(!im)return '';const rid=im.getAttribute('r:id')||im.getAttribute('o:relid');const src=rid&&rels[rid];if(!src){stats.skippedImages++;return ''}
    const sh=pc.getElementsByTagName('v:shape')[0];const st=sh?(sh.getAttribute('style')||''):'';const m=/width:([\d.]+)pt/.exec(st);stats.images++;
    return '<img src="'+src+'" style="'+(m?'width:'+Math.round(+m[1]*1.333)+'px;':'')+'max-width:100%;height:auto;vertical-align:middle">'}
  function runHtml(r){
    const rs=dxVal(dxKid(r,'rPr'),'rStyle');const css=Object.assign({},rs?S.get(rs).rCss:{},dxRun(dxKid(r,'rPr')));let inner='';
    for(const c of dxKids(r)){switch(c.localName){
      case 't':inner+=dxEsc(c.textContent);break;
      case 'tab':inner+='<span style="display:inline-block;width:36pt"></span>';break;
      case 'br':{const ty=dxAtt(c,'type');inner+=ty==='page'?'<span style="display:block;break-before:page;height:0"></span>':'<br>';break}
      case 'cr':inner+='<br>';break;
      case 'noBreakHyphen':inner+='\u2011';break;
      case 'drawing':inner+=drawingHtml(c);break;
      case 'pict':inner+=pictHtml(c);break}}
    if(!inner)return '';const sc=dxCss(css);return sc&&/[^<>\s]/.test(inner.replace(/<[^>]*>/g,'x'))?'<span style="'+sc+'">'+inner+'</span>':inner}
  function inl(el){let h='';for(const c of dxKids(el)){const n=c.localName;
    if(n==='r')h+=runHtml(c);
    else if(n==='hyperlink'||n==='ins'||n==='smartTag'||n==='fldSimple'||n==='moveTo')h+=inl(c);
    else if(n==='sdt'){const sc=dxKid(c,'sdtContent');if(sc)h+=inl(sc)}
    else if(n==='AlternateContent'){const ch=dxKid(c,'Choice')||dxKid(c,'Fallback');if(ch)h+=inl(ch)}}
    return h}
  function numPrefix(meta){
    if(!numb||!meta.num||!meta.num.id||meta.num.id==='0')return null;
    const aid=numb.num[meta.num.id];const lv=aid!=null&&numb.abs[aid];if(!lv||!lv[meta.num.lvl])return null;
    const L=lv[meta.num.lvl],i=meta.num.lvl,c=ctr[meta.num.id]||(ctr[meta.num.id]=[]);
    c[i]=c[i]==null?L.start:c[i]+1;c.length=i+1;
    if(L.fmt==='none')return{text:'',L};
    const text=L.fmt==='bullet'?dxBullet(L.text):L.text.replace(/%(\d)/g,(m,d)=>{const k=+d-1,Lk=lv[k]||L,v=c[k]==null?Lk.start:c[k];return dxNumFmt(Lk.fmt,v)});
    return{text,L}}
  function paraHtml(p){
    const pp=dxPara(dxKid(p,'pPr'));
    const none={pCss:{},pMeta:{},rCss:{}};
    const dp=S.defaultPara?S.get(S.defaultPara):none;
    const st=(pp.meta.style&&pp.meta.style!==S.defaultPara)?S.get(pp.meta.style):none;
    const meta=Object.assign({},S.defPM,dp.pMeta,st.pMeta,pp.meta);
    const css=Object.assign({'text-align':'start'},S.defR,dp.rCss,S.defP,dp.pCss,st.rCss,st.pCss,pp.css);
    const rtl=!!meta.bidi;stats.paras++;if(rtl)stats.rtl++;
    const np=numPrefix(meta);let pre='';
    if(np){if(!pp.css['padding-inline-start']&&np.L.left!=null){css['padding-inline-start']=dxPt(np.L.left)+'pt';if(np.L.hang)css['text-indent']='-'+dxPt(np.L.hang)+'pt'}
      if(np.text)pre='<span style="display:inline-block;min-width:'+Math.max(14,dxPt(np.L.hang||280))+'pt">'+dxEsc(np.text)+'</span>'}
    let inner=inl(p);
    if(!/<img/.test(inner)&&!inner.replace(/<[^>]*>/g,'').trim()&&!pre)inner+='<br>';
    return (meta.pb?'<div style="break-before:page;height:0"></div>':'')+'<p dir="'+(rtl?'rtl':'ltr')+'" style="'+dxCss(css)+'">'+pre+inner+'</p>'}
  function blocks(parent){let h='';for(const c of dxKids(parent)){const n=c.localName;
    if(n==='p')h+=paraHtml(c);else if(n==='tbl')h+=tblHtml(c);
    else if(n==='sdt'){const sc=dxKid(c,'sdtContent');if(sc)h+=blocks(sc)}}
    return h}
  function tblHtml(tbl){
    stats.tables++;
    const pr=dxKid(tbl,'tblPr');const ts=S.get(dxVal(pr,'tblStyle')||S.defaultTbl);
    const bd=Object.assign({},ts.borders,dxBorders(dxKid(pr,'tblBorders')));
    const bv=!!dxTog(pr,'bidiVisual');
    const grid=dxKids(dxKid(tbl,'tblGrid'),'gridCol').map(g=>(+dxAtt(g,'w')||0)/15);
    const M=dxKids(tbl,'tr').map(tr=>{let col=0;const cs=[];for(const tc of dxKids(tr,'tc')){const cp=dxKid(tc,'tcPr');const span=+dxVal(cp,'gridSpan')||1;const vm=dxKid(cp,'vMerge');cs.push({tc,cp,col,span,vm:vm?(dxAtt(vm,'val')||'continue'):null});col+=span}return{cs,tr}});
    const nCols=Math.max(grid.length,1,...M.map(r=>r.cs.reduce((s,c)=>s+c.span,0)));
    M.forEach((r,ri)=>r.cs.forEach(c=>{if(c.vm==='restart'){let n=1;for(let k=ri+1;k<M.length;k++){if(M[k].cs.find(x=>x.col===c.col&&x.vm==='continue'))n++;else break}c.rs=n}}));
    let h='';
    M.forEach((r,ri)=>{const th=dxKid(dxKid(r.tr,'trPr'),'trHeight');const hv=th?dxAtt(th,'val'):null;
      h+='<tr'+(hv?' style="height:'+Math.round(hv/15)+'px"':'')+'>';
      r.cs.forEach(c=>{if(c.vm==='continue')return;
        const css={};const w=grid.length?grid.slice(c.col,c.col+c.span).reduce((s,x)=>s+x,0):0;if(w)css.width=Math.round(w)+'px';
        const sh=dxKid(c.cp,'shd');const f=sh&&dxHex(dxAtt(sh,'fill'));if(f)css['background-color']=f;
        const tb=dxBorders(dxKid(c.cp,'tcBorders'));const last=c.col+c.span>=nCols,lastRow=ri+(c.rs||1)>=M.length;
        const sd={top:tb.top!==undefined?tb.top:(ri===0?bd.top:bd.insideH),bottom:tb.bottom!==undefined?tb.bottom:(lastRow?bd.bottom:bd.insideH),left:tb.left!==undefined?tb.left:(c.col===0?bd.left:bd.insideV),right:tb.right!==undefined?tb.right:(last?bd.right:bd.insideV)};
        for(const k in sd)if(sd[k])css['border-'+k]=sd[k];
        const va=dxVal(c.cp,'vAlign');css['vertical-align']=va==='center'?'middle':va==='bottom'?'bottom':'top';css.padding='3px 7px';
        h+='<td'+(c.span>1?' colspan="'+c.span+'"':'')+(c.rs>1?' rowspan="'+c.rs+'"':'')+' style="'+dxCss(css)+'">'+(blocks(c.tc)||'<p><br></p>')+'</td>'});
      h+='</tr>'});
    const total=grid.reduce((s,x)=>s+x,0),jc=dxVal(pr,'jc');
    return '<div dir="'+(bv?'rtl':'ltr')+'"><table dir="'+(bv?'rtl':'ltr')+'" style="border-collapse:collapse;'+(total?'table-layout:fixed;width:'+Math.round(total)+'px;':'')+'max-width:100%;'+(jc==='center'?'margin:0 auto;':'')+'">'+h+'</table></div>'}
  const inner=blocks(body);
  let sect=dxKid(body,'sectPr');if(!sect){const all=doc.getElementsByTagNameNS(DX_W,'sectPr');sect=all[all.length-1]||null}
  let wmm=210,hmm=297,mm=12;
  if(sect){const sz=dxKid(sect,'pgSz'),mg=dxKid(sect,'pgMar');
    if(sz){wmm=(+dxAtt(sz,'w')||11906)/1440*25.4;hmm=(+dxAtt(sz,'h')||16838)/1440*25.4}
    if(mg){const l=(+dxAtt(mg,'left')||0)/1440*25.4,r=(+dxAtt(mg,'right')||0)/1440*25.4;mm=(l+r)/2}}
  const land=wmm>hmm;const pw=Math.min(wmm,hmm),ph=Math.max(wmm,hmm);let size='A4',best=1e9;
  for(const k in DX_STD){const d=Math.abs(DX_STD[k][0]-pw)+Math.abs(DX_STD[k][1]-ph);if(d<best){best=d;size=k}}
  const approx=best>6;
  const html='<!DOCTYPE html><html><head><meta charset="utf-8"><style>body{font-size:11pt;margin:0}p{margin:0;overflow-wrap:anywhere}td p{margin-left:0;margin-right:0}</style></head><body>'+inner+'</body></html>';
  return{html,size,land,margin:Math.max(0,Math.min(40,Math.round(mm*10)/10)),rtl:stats.paras>0&&stats.rtl/stats.paras>=0.5,stats,approx}}
async function dx2pdfRun(a){
  const {f,bytes}=await aiFileBytes(a.file);
  const ext=aiExt(f.name);
  if(ext==='doc')throw new Error('الملف \"'+f.name+'\" بصيغة .doc القديمة — المتصفح مش بيقراها. احفظه كـ .docx من Word وجرّب تاني.');
  if(ext!=='docx'&&!/wordprocessingml/i.test(f.mime||''))throw new Error('الملف \"'+f.name+'\" مش Word (.docx)');
  const z=await (await aiLib('JSZip')).loadAsync(bytes);
  if(!z.file('word/document.xml'))throw new Error('الملف مش مستند Word صالح (مفيش word/document.xml)');
  const r=await dxToHtml(z);
  if(!r.stats.paras&&!r.stats.tables)throw new Error('المستند فاضي — مفيش محتوى أحوّله');
  const res=await h2pRun({html:r.html,name:a.name||f.name,page_size:r.size,orientation:r.land?'landscape':'portrait',margin_mm:r.margin,rtl:r.rtl,font:a.font,scale:a.scale,background:'#ffffff',print_background:true});
  if(res&&res.status==='ok'){
    let n='';if(r.stats.skippedImages)n+=' '+r.stats.skippedImages+' صورة بصيغة مش مدعومة (EMF/WMF/غيرها) اتخطّت.';
    if(r.approx)n+=' مقاس الصفحة في الملف غير قياسي فاتحوّل لأقرب مقاس.';
    res.message='اتحوّل Word → PDF ('+f.name+'): '+res.message+' الهيدر/الفوتر وأرقام الصفحات ومربعات النص والأشكال مش بتنتقل، والتنسيقات المعقدة أقل دقة من Word.'+n}
  return res}
if(!AA.docx_to_pdf)reg('docx_to_pdf','📄 بحوّل Word لـ PDF',
 'تحويل ملف Word (.docx) موجود في المحادثة لـ PDF. بيحافظ على الفقرات والألوان والخطوط الغامقة/المائلة والجداول (بخلايا مدمجة وتظليل) والقوائم والصور واتجاه RTL وفواصل الصفحات. الهيدر/الفوتر ومربعات النص والأشكال مش بتتنقل. النص في الـ PDF الناتج بيبقى صورة (مش قابل للتحديد). ملفات .doc القديمة مش مدعومة. الحد الأقصى 60 صفحة.',
 {file:d_(S,'اسم ملف الـ docx أو رقمه (f1, f2...) من المحادثة'),
  name:d_(S,'اسم الـ PDF الناتج (اختياري، الافتراضي اسم الملف الأصلي)'),
  font:E(H2P_FONTS,'خط جوجل عربي اختياري لو الخطوط الأصلية مش متاحة (محتاج إنترنت)'),
  scale:d_(N,'جودة التصوير من 1 لـ 3 (الافتراضي 2)')},
 ['file'],async a=>{try{return await dx2pdfRun(a)}catch(e){return aiFail(e)}});

// ---------- PDF → DOCX ----------
// اكتشاف جداول (مرسومة بخطوط: صفوف/أعمدة/خلايا مدمجة، وغير مرسومة بمحاذاة النص)، صور (قص من الصفحة)،
// نص جوه الصور (OCR)، نقاط، غامق، وصفحات ممسوحة ضوئيًا بتتقرا بـ Gemini كعناصر منظّمة (عناوين/جداول/صور).
const P2D_RTLCH=/[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/g;
const P2D_HASAR=/[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
const P2D_LATCH=/[A-Za-z\u00C0-\u024F]/g;
const P2D_PRES=/[\uFB50-\uFDFF\uFE70-\uFEFF]/g;
const P2D_LIST=/^\s*(?:[•▪◦●○■\u2022*\-–—]|\(?\d{1,3}[.)]|\(?[A-Za-z\u0621-\u064A][.)])\s/;
const P2D_BULLET=/^\s*[•▪◦●○■\u2022]\s*/;
function p2dNorm(s){return s.replace(P2D_PRES,c=>c.normalize('NFKC')).replace(/[\uF0B7\uF0A7\uF0D8\uF076\uF0FC\uF0A8]/g,'•').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFD\u200E\u200F\u202A-\u202E]/g,'')}
function p2dIsRtl(s){const ar=(s.match(P2D_RTLCH)||[]).length,la=(s.match(P2D_LATCH)||[]).length;return ar>0&&ar>=la*0.5}
// ترتيب عناصر سطر (مرتبة بالـ x) لنص منطقي + اتجاه
function p2dOrder(it){
  const all=it.map(t=>t.s).join('');const rtl=p2dIsRtl(all);
  let ord=it;
  if(rtl){const out=[];let run=[];const flush=()=>{while(run.length)out.push(run.pop())};
    for(const t of it.slice().reverse()){if(P2D_HASAR.test(t.s)){flush();out.push(t)}else run.push(t)}
    flush();ord=out}
  let text='';
  for(let k=0;k<ord.length;k++){const t=ord[k];
    if(k>0){const p=ord[k-1];const l=p.x<t.x?p:t,r=p.x<t.x?t:p;const gap=r.x-(l.x+l.w),sz=Math.max(p.sz,t.sz);text+=gap>sz*2.6?'   ':gap>sz*0.17?' ':''}
    text+=t.s}
  return{text,rtl};
}
function p2dItems(tcItems,boldOf){
  const arr=[];
  for(const i of tcItems){
    if(typeof i.str!=='string'||!i.transform)continue;
    const s=p2dNorm(i.str).trim();if(!s)continue;
    const a=i.transform[0],b=i.transform[1];if(Math.abs(b)>Math.abs(a)*0.5)continue;
    const sz=Math.hypot(a,b)||i.height||10;
    arr.push({s,x:i.transform[4],y:i.transform[5],w:i.width||s.length*sz*0.5,sz,bold:boldOf(i.fontName)})}
  return arr;
}
function p2dLines(arr0){
  const arr=arr0.slice().sort((p,q)=>q.y-p.y||p.x-q.x);
  const lines=[];
  for(const t of arr){let L=null;
    for(let k=lines.length-1;k>=0&&k>=lines.length-4;k--){if(Math.abs(lines[k].y-t.y)<=Math.max(1.5,0.42*Math.min(lines[k].sz,t.sz))){L=lines[k];break}}
    if(!L){L={y:t.y,sz:t.sz,items:[]};lines.push(L)}
    L.items.push(t)}
  return lines.map(L=>{
    const it=L.items.slice().sort((p,q)=>p.x-q.x);
    const o=p2dOrder(it);
    let big=it[0];it.forEach(t=>{if(t.s.length>big.s.length)big=t});
    const chars=it.reduce((s,t)=>s+t.s.length,0),bc=it.reduce((s,t)=>s+(t.bold?t.s.length:0),0);
    return{text:o.text,y:L.y,sz:big.sz,x0:Math.min(...it.map(t=>t.x)),x1:Math.max(...it.map(t=>t.x+t.w)),rtl:o.rtl,its:it,bold:chars>0&&bc/chars>0.6}})}
function p2dParas(lines,pageW){
  const L=lines.filter(l=>l.text.trim());if(!L.length)return[];
  const colL=Math.min(...L.map(l=>l.x0)),colR=Math.max(...L.map(l=>l.x1)),colW=Math.max(1,colR-colL);
  const paras=[];let cur=null;
  for(const l of L){
    let brk=!cur;
    if(cur){const pv=cur.last,gap=pv.y-l.y,lh=Math.max(pv.sz,l.sz);
      const short=pv.rtl?(pv.x0>colL+0.18*colW):(pv.x1<colR-0.18*colW);
      if(gap>lh*1.55||Math.abs(pv.sz-l.sz)>1.2||pv.rtl!==l.rtl||short||P2D_LIST.test(l.text))brk=true}
    if(brk){cur={lines:[l],last:l,first:l,texts:[l.text]};paras.push(cur)}
    else{cur.lines.push(l);cur.last=l;cur.texts.push(l.text)}}
  paras.forEach(p=>{p.text=p.texts.join(' ');p.sz=p.first.sz;p.rtl=p.first.rtl;
    const x0=Math.min(...p.lines.map(l=>l.x0)),x1=Math.max(...p.lines.map(l=>l.x1));
    p.center=p.lines.length<=2&&(x1-x0)<0.8*colW&&Math.abs((x0+x1)/2-pageW/2)<0.035*pageW&&Math.abs(x0-colL)>0.06*colW;
    p.lead=p.lines.length>1?(p.first.y-p.last.y)/(p.lines.length-1):0;
    p.bold=p.lines.filter(l=>l.bold).length>p.lines.length/2;
    p.list=P2D_BULLET.test(p.text)});
  return paras}
// فقرة عامة (كل الخيارات اختيارية)
function p2dPXml(p,o){
  o=o||{};
  const hs=Math.max(8,Math.min(144,Math.round((p.sz||11)*2)));
  const bf=o.before>0?Math.round(o.before*20):0;
  let sp='<w:spacing w:before="'+bf+'" w:after="'+(p.heading?120:100)+'"';
  if(p.lines&&p.lines.length>1&&p.lead>0){const m=Math.max(0.9,Math.min(2.2,p.lead/((p.sz||11)*1.2)));sp+=' w:line="'+Math.round(240*m)+'" w:lineRule="auto"'}
  sp+='/>';
  const ind=p.list?'<w:ind w:left="360" w:hanging="360"/>':'';
  const bold=p.heading||p.bold;
  return '<w:p><w:pPr>'+(o.pb?'<w:pageBreakBefore/>':'')+(p.rtl?'<w:bidi/>':'')+sp+ind+(p.center?'<w:jc w:val="center"/>':'')+'</w:pPr>'
   +'<w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>'+(bold?'<w:b/><w:bCs/>':'')+(p.italic?'<w:i/><w:iCs/>':'')+(p.color?'<w:color w:val="'+p.color+'"/>':'')+'<w:sz w:val="'+hs+'"/><w:szCs w:val="'+hs+'"/>'+(p.rtl?'<w:rtl/>':'')+'</w:rPr><w:t xml:space="preserve">'+aiXmlEsc(p.text)+'</w:t></w:r></w:p>'}
function p2dImgXml(rid,cx,cy,n,pb,jc){
  return '<w:p><w:pPr>'+(pb?'<w:pageBreakBefore/>':'')+'<w:spacing w:before="60" w:after="60" w:line="240" w:lineRule="auto"/><w:jc w:val="'+(jc||'center')+'"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="'+cx+'" cy="'+cy+'"/><wp:docPr id="'+n+'" name="image'+n+'" descr="image'+n+'"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="'+n+'" name="image'+n+'.jpg"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="'+rid+'"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="'+cx+'" cy="'+cy+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>'}
// ---------- الجداول ----------
// الجدول = {top,rtl,widths(twips بالترتيب البصري يسار→يمين),nr,nc,own[r][c],border}
// الخلية = {r0,c0,span,rs,paras:[{text,rtl,bold}]}
function p2dCellParas(its){
  if(!its.length)return[];
  const lines=p2dLines(its).filter(l=>l.text.trim());const out=[];let cur=null,pv=null;
  for(const l of lines){
    if(cur&&pv&&(pv.y-l.y)<=Math.max(pv.sz,l.sz)*1.6&&!P2D_LIST.test(l.text)&&pv.rtl===l.rtl){cur.text+=' '+l.text}
    else{cur={text:l.text,rtl:l.rtl,bold:l.bold,list:P2D_BULLET.test(l.text)};out.push(cur)}
    pv=l}
  return out}
function p2dTblXml(t,maxW){
  let widths=t.widths.slice();const tw=widths.reduce((a,b)=>a+b,0);
  if(maxW&&tw>maxW){const k=maxW/tw;widths=widths.map(w=>Math.max(200,Math.floor(w*k)))}
  const sum=widths.reduce((a,b)=>a+b,0);
  const vis=t.rtl?widths.slice().reverse():widths;
  const bd=t.border?'<w:tblBorders>'+['top','left','bottom','right','insideH','insideV'].map(k=>'<w:'+k+' w:val="single" w:sz="4" w:space="0" w:color="808080"/>').join('')+'</w:tblBorders>':'';
  let x='<w:tbl><w:tblPr>'+(t.rtl?'<w:bidiVisual/>':'')+'<w:tblW w:w="'+sum+'" w:type="dxa"/>'+bd+'<w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="40" w:type="dxa"/><w:left w:w="80" w:type="dxa"/><w:bottom w:w="40" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>'+vis.map(w=>'<w:gridCol w:w="'+w+'"/>').join('')+'</w:tblGrid>';
  for(let r=0;r<t.nr;r++){
    const cellsXml=[];
    for(let c=0;c<t.nc;){
      const o=t.own[r][c];if(!o){cellsXml.push(p2dTcXml(widths[c],1,null,[]));c++;continue}
      const w=widths.slice(o.c0,o.c0+o.span).reduce((a,b)=>a+b,0);
      if(o.r0===r)cellsXml.push(p2dTcXml(w,o.span,o.rs>1?'restart':null,o.paras,t.rtl));
      else cellsXml.push(p2dTcXml(w,o.span,'cont',[],t.rtl));
      c=o.c0+o.span;
    }
    x+='<w:tr><w:trPr><w:cantSplit/></w:trPr>'+(t.rtl?cellsXml.reverse():cellsXml).join('')+'</w:tr>';
  }
  return x+'</w:tbl><w:p><w:pPr><w:spacing w:before="0" w:after="60" w:line="120" w:lineRule="exact"/></w:pPr></w:p>';
}
function p2dTcXml(w,span,vm,paras,tblRtl){
  let x='<w:tc><w:tcPr><w:tcW w:w="'+w+'" w:type="dxa"/>'+(span>1?'<w:gridSpan w:val="'+span+'"/>':'')+(vm==='restart'?'<w:vMerge w:val="restart"/>':vm==='cont'?'<w:vMerge/>':'')+'<w:vAlign w:val="center"/></w:tcPr>';
  if(!paras||!paras.length)x+='<w:p><w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr></w:p>';
  else paras.forEach(p=>{x+=p2dPXml({text:p.text,sz:10.5,rtl:p.rtl,bold:p.bold,list:p.list},{before:0}).replace('w:after="100"','w:after="20"')});
  return x+'</w:tc>';
}
// ---- استخراج الخطوط والصور من قائمة عمليات الرسم ----
async function p2dVec(pg,OPS){
  const ol=await pg.getOperatorList();const F=ol.fnArray,A=ol.argsArray;
  const hs=[],vs=[],imgs=[];let ctm=[1,0,0,1,0,0];const st=[];
  const mul=(m,n)=>[m[0]*n[0]+m[1]*n[2],m[0]*n[1]+m[1]*n[3],m[2]*n[0]+m[3]*n[2],m[2]*n[1]+m[3]*n[3],m[4]*n[0]+m[5]*n[2]+n[4],m[4]*n[1]+m[5]*n[3]+n[5]];
  const ap=(m,x,y)=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];
  const paint=new Set([OPS.stroke,OPS.closeStroke,OPS.fill,OPS.eoFill,OPS.fillStroke,OPS.eoFillStroke,OPS.closeFillStroke,OPS.closeEOFillStroke]);
  const fills=new Set([OPS.fill,OPS.eoFill]);
  const imgOps=new Set([OPS.paintImageXObject,OPS.paintInlineImageXObject,OPS.paintJpegXObject].filter(x=>x!==undefined));
  const seg=(p,q)=>{const dx=Math.abs(q[0]-p[0]),dy=Math.abs(q[1]-p[1]);
    if(dy<=0.8&&dx>=3)hs.push({y:(p[1]+q[1])/2,x0:Math.min(p[0],q[0]),x1:Math.max(p[0],q[0])});
    else if(dx<=0.8&&dy>=3)vs.push({x:(p[0]+q[0])/2,y0:Math.min(p[1],q[1]),y1:Math.max(p[1],q[1])})};
  for(let i=0;i<F.length;i++){
    const f=F[i],a=A[i];
    if(f===OPS.save)st.push(ctm.slice());
    else if(f===OPS.restore){if(st.length)ctm=st.pop()}
    else if(f===OPS.transform){if(a&&a.length>=6)ctm=mul(a,ctm)}
    else if(f===OPS.paintFormXObjectBegin){st.push(ctm.slice());if(a&&a[0]&&a[0].length>=6)ctm=mul(a[0],ctm)}
    else if(f===OPS.paintFormXObjectEnd){if(st.length)ctm=st.pop()}
    else if(imgOps.has(f)){
      const P=[ap(ctm,0,0),ap(ctm,1,0),ap(ctm,0,1),ap(ctm,1,1)];
      imgs.push({x0:Math.min(...P.map(p=>p[0])),x1:Math.max(...P.map(p=>p[0])),y0:Math.min(...P.map(p=>p[1])),y1:Math.max(...P.map(p=>p[1]))})}
    else if(f===OPS.constructPath&&a&&typeof a[0]==='number'&&paint.has(a[0])){
      const d=a[1]&&a[1][0];if(!d)continue;
      const pts=[];let cur=null,start=null,k=0;const segs=[];
      while(k<d.length){const code=d[k++];
        if(code===0){cur=ap(ctm,d[k],d[k+1]);k+=2;start=cur;pts.push(cur)}
        else if(code===1){const q=ap(ctm,d[k],d[k+1]);k+=2;if(cur)segs.push([cur,q]);cur=q;pts.push(q)}
        else if(code===2){k+=6;cur=ap(ctm,d[k-2],d[k-1]);pts.push(cur)}
        else if(code===3){k+=4;cur=ap(ctm,d[k-2],d[k-1]);pts.push(cur)}
        else if(code===4){if(cur&&start)segs.push([cur,start]);cur=start}
        else break}
      if(fills.has(a[0])){
        if(!pts.length)continue;
        const x0=Math.min(...pts.map(p=>p[0])),x1=Math.max(...pts.map(p=>p[0])),y0=Math.min(...pts.map(p=>p[1])),y1=Math.max(...pts.map(p=>p[1]));
        if(x1-x0<=2.5&&y1-y0>=3)vs.push({x:(x0+x1)/2,y0,y1});
        else if(y1-y0<=2.5&&x1-x0>=3)hs.push({y:(y0+y1)/2,x0,x1});
      }else segs.forEach(s=>seg(s[0],s[1]));
    }
  }
  return{hs,vs,imgs};
}
// ---- جداول مرسومة بخطوط ----
function p2dRuled(hs,vs,items,used,pageW,pageH){
  const n=hs.length+vs.length;if(hs.length<2||vs.length<2||n>3000)return[];
  const segs=hs.map(h=>({b:[h.x0-2,h.y-2,h.x1+2,h.y+2],h})).concat(vs.map(v=>({b:[v.x-2,v.y0-2,v.x+2,v.y1+2],v})));
  const par=segs.map((_,i)=>i);const find=i=>{while(par[i]!==i){par[i]=par[par[i]];i=par[i]}return i};
  for(let i=0;i<segs.length;i++)for(let j=i+1;j<segs.length;j++){const p=segs[i].b,q=segs[j].b;if(p[0]<=q[2]&&q[0]<=p[2]&&p[1]<=q[3]&&q[1]<=p[3]){const a=find(i),b=find(j);if(a!==b)par[a]=b}}
  const comps={};segs.forEach((s,i)=>{const r=find(i);(comps[r]=comps[r]||{hs:[],vs:[]});if(s.h)comps[r].hs.push(s.h);else comps[r].vs.push(s.v)});
  const cl=arr=>{arr=arr.slice().sort((a,b)=>a-b);const out=[];arr.forEach(v=>{const o=out[out.length-1];if(!o||v-o.m>2){out.push({m:v,n:1,s:v})}else{o.s+=v;o.n++;o.m=o.s/o.n}});return out.map(o=>o.m)};
  const cover=(a0,a1,b0,b1)=>Math.max(0,Math.min(a1,b1)-Math.max(a0,b0));
  const tables=[];
  for(const key in comps){
    const C=comps[key];if(C.hs.length<2||C.vs.length<2)continue;
    const ys=cl(C.hs.map(h=>h.y)).reverse(),xs=cl(C.vs.map(v=>v.x));
    const nr=ys.length-1,nc=xs.length-1;if(nr<1||nc<1||nr*nc<2)continue;
    if((xs[nc]-xs[0])>pageW*0.98&&(ys[0]-ys[nr])>pageH*0.9)continue;
    const hasV=[],hasH=[];
    for(let r=0;r<nr;r++){const row=[];for(let j=0;j<=nc;j++){let ok=false;for(const v of C.vs){if(Math.abs(v.x-xs[j])<=3&&cover(v.y0,v.y1,ys[r+1],ys[r])>=0.55*(ys[r]-ys[r+1])){ok=true;break}}row.push(ok)}hasV.push(row)}
    for(let i=0;i<=nr;i++){const row=[];for(let c=0;c<nc;c++){let ok=false;for(const h of C.hs){if(Math.abs(h.y-ys[i])<=3&&cover(h.x0,h.x1,xs[c],xs[c+1])>=0.55*(xs[c+1]-xs[c])){ok=true;break}}row.push(ok)}hasH.push(row)}
    const own=Array.from({length:nr},()=>Array(nc).fill(null));
    for(let r=0;r<nr;r++)for(let c=0;c<nc;c++){
      if(own[r][c])continue;
      let span=1;while(c+span<nc&&!hasV[r][c+span]&&!own[r][c+span])span++;
      let rs=1;
      while(r+rs<nr){let any=false;for(let k=c;k<c+span;k++)if(hasH[r+rs][k]){any=true;break}if(any)break;let free=true;for(let k=c;k<c+span;k++)if(own[r+rs][k]){free=false;break}if(!free)break;rs++}
      const cell={r0:r,c0:c,span,rs,items:[],paras:[]};
      for(let i=0;i<rs;i++)for(let j=0;j<span;j++)own[r+i][c+j]=cell;
    }
    items.forEach((t,idx)=>{
      if(used.has(idx))return;
      const cx=t.x+t.w/2,cy=t.y+t.sz*0.3;
      if(cx<xs[0]-1||cx>xs[nc]+1||cy<ys[nr]-1||cy>ys[0]+1)return;
      let c=-1,r=-1;for(let j=0;j<nc;j++)if(cx>=xs[j]-1&&cx<xs[j+1]+1){c=j;break}
      for(let i=0;i<nr;i++)if(cy<=ys[i]+1&&cy>ys[i+1]-1){r=i;break}
      if(c<0||r<0||!own[r][c])return;
      own[r][c].items.push(t);used.add(idx)});
    const cells=new Set();own.forEach(row=>row.forEach(o=>o&&cells.add(o)));
    let alltext='';cells.forEach(o=>{o.paras=p2dCellParas(o.items);o.paras.forEach(p=>{alltext+=p.text})});
    tables.push({top:ys[0],rtl:p2dIsRtl(alltext),widths:xs.slice(1).map((x,i)=>Math.max(300,Math.round((x-xs[i])*20))),nr,nc,own,border:true,kind:'ruled'});
  }
  return tables;
}
// ---- جداول مش مرسومة (بمحاذاة النص) ----
function p2dCells(L){
  const its=L.its,groups=[];let cur=null;
  for(const t of its){
    if(cur&&(t.x-cur.x1)<=Math.max(Math.max(t.sz,cur.sz)*1.2,9)){cur.items.push(t);cur.x1=Math.max(cur.x1,t.x+t.w);cur.sz=Math.max(cur.sz,t.sz)}
    else{cur={items:[t],x0:t.x,x1:t.x+t.w,sz:t.sz};groups.push(cur)}}
  return groups;
}
function p2dUnruled(lines,usedLine){
  const info=lines.map((L,i)=>{if(usedLine.has(i)||!L.text.trim())return null;const g=p2dCells(L);return g.length>=2?{i,g}:null});
  const tables=[];let k=0;
  while(k<lines.length){
    if(!info[k]){k++;continue}
    let j=k;const rows=[info[k]];
    while(j+1<lines.length&&info[j+1]&&(lines[j].y-lines[j+1].y)<=Math.max(lines[j].sz,lines[j+1].sz)*2.6){j++;rows.push(info[j])}
    let built=false;
    if(rows.length>=3){
      const nmax=Math.max(...rows.map(r=>r.g.length));
      const ref=rows.filter(r=>r.g.length===nmax);
      if(nmax>=2&&ref.length>=2){
        const bands=[];for(let b=0;b<nmax;b++){const gs=ref.map(r=>r.g[b]);bands.push({x0:Math.min(...gs.map(g=>g.x0)),x1:Math.max(...gs.map(g=>g.x1))})}
        let okB=true;for(let b=0;b<nmax-1;b++)if(bands[b].x1>bands[b+1].x0-2)okB=false;
        if(okB){
          const mapped=rows.map(r=>r.g.map(g=>{const idx=[];bands.forEach((bd,bi)=>{if(Math.min(g.x1,bd.x1)-Math.max(g.x0,bd.x0)>0.3*Math.min(g.x1-g.x0,bd.x1-bd.x0))idx.push(bi)});return{g,idx}}));
          if(mapped.every(row=>row.every(m=>m.idx.length>=1))){
            const own=Array.from({length:rows.length},()=>Array(nmax).fill(null));let alltext='';
            mapped.forEach((row,r)=>row.forEach(m=>{
              const c0=m.idx[0],span=m.idx[m.idx.length-1]-c0+1;
              if(own[r][c0])return;
              const o={r0:r,c0,span,rs:1,paras:p2dCellParas(m.g.items)};
              o.paras.forEach(p=>{alltext+=p.text});
              for(let q=0;q<span;q++)own[r][c0+q]=o}));
            tables.push({top:lines[k].y+lines[k].sz,rtl:p2dIsRtl(alltext),widths:bands.map((b,i)=>Math.max(400,Math.round(((i<nmax-1?bands[i+1].x0:b.x1)-b.x0)*20))),nr:rows.length,nc:nmax,own,border:false,kind:'aligned'});
            for(let q=k;q<=j;q++)usedLine.add(q);
            built=true}
        }
      }
    }
    k=built?j+1:k+1;
  }
  return tables;
}
// ---- صور ----
async function p2dRenderCanvas(page,scale){
  const vp=page.getViewport({scale});const cv=document.createElement('canvas');cv.width=Math.ceil(vp.width);cv.height=Math.ceil(vp.height);
  const g=cv.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,cv.width,cv.height);
  await page.render({canvasContext:g,canvas:cv,viewport:vp}).promise;
  return{cv,vp};
}
function p2dCropCanvas(cv,x,y,w,h){
  x=Math.max(0,Math.floor(x));y=Math.max(0,Math.floor(y));w=Math.min(cv.width-x,Math.ceil(w));h=Math.min(cv.height-y,Math.ceil(h));
  if(w<8||h<8)return null;
  const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,w,h);g.drawImage(cv,x,y,w,h,0,0,w,h);
  const url=c.toDataURL('image/jpeg',0.88);c.width=c.height=0;
  return{bytes:aiB64ToBytes(url.split(',')[1]),w,h};
}
async function p2dRender(page,scale,q){
  const r=await p2dRenderCanvas(page,scale);const url=r.cv.toDataURL('image/jpeg',q);r.cv.width=r.cv.height=0;return aiB64ToBytes(url.split(',')[1])}
// ---- Gemini ----
async function p2dGemini(prompt,jpg,json){
  const model=(typeof AI_MODEL==='string'&&AI_MODEL)?AI_MODEL:'gemini-2.5-flash';let last='';
  for(let k=0;k<3;k++){
    const ctx=(typeof consumeActiveAIKeyContext==='function')?consumeActiveAIKeyContext():{key:''};
    if(!ctx.key)throw new Error('مفيش مفتاح Gemini متاح');
    try{
      const gc={temperature:0};if(json)gc.responseMimeType='application/json';
      const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':ctx.key},body:JSON.stringify({contents:[{role:'user',parts:[{text:prompt},{inlineData:{mimeType:'image/jpeg',data:aiBytesToB64(jpg)}}]}],generationConfig:gc})});
      if(r.ok){const j=await r.json();const c=(j.candidates||[])[0];const t=((c&&c.content&&c.content.parts)||[]).map(p=>p.text||'').join('').trim();if(t)return t;last='رد فاضي';break}
      last='خطأ '+r.status;if(r.status===429||r.status>=500)continue;break
    }catch(e){last=e.message||String(e)}
  }
  throw new Error(last||'فشل الـ OCR')}
const P2D_PAGE_PROMPT='You convert a document page image into structured data for a Word file. Return ONLY a JSON object (no markdown fences): {"blocks":[...]} listing every element in natural reading order. Block types: {"t":"h","level":1,"text":"..."} for headings (level 1-3); {"t":"p","text":"..."} for paragraphs (merge wrapped lines of one paragraph into a single string); {"t":"li","text":"..."} for one list item (without the bullet symbol); {"t":"table","rows":[["cell","cell"],["cell","cell"]]} for tables (every row has the same number of cells, empty string for an empty cell; list the cells of each row in reading order, so for right-to-left Arabic tables the first cell is the rightmost column; put merged-cell text only once and leave the covered cells empty); {"t":"img","box":[ymin,xmin,ymax,xmax],"text":"readable text inside the picture or empty string"} for photos, charts, logos, stamps and illustrations (box normalized to 0-1000). Copy the text exactly as written (Arabic and/or English). Do not translate, summarize, or add commentary.';
const P2D_IMG_PROMPT='If this picture contains readable text (Arabic and/or English), output that text exactly as written, keeping the reading order, plain text only. If it contains no readable text output exactly: NO_TEXT';
function p2dOcrParas(txt){
  return txt.replace(/\r/g,'').split(/\n\s*\n/).map(s=>s.replace(/\s*\n\s*/g,' ').trim()).filter(Boolean).map(s=>({text:s,sz:11,lines:[0],lead:0,rtl:p2dIsRtl(s),center:false,heading:false}))}
function p2dParseBlocks(txt){
  let s=String(txt||'').trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');
  try{const j=JSON.parse(s);const b=Array.isArray(j)?j:j.blocks;if(Array.isArray(b)&&b.length)return b}catch(e){}
  return null;
}
async function p2dosRun(a){
  const {f,bytes}=await aiFileBytes(a.file);
  if(!/pdf/i.test(f.mime||'')&&aiExt(f.name)!=='pdf')throw new Error('الملف "'+f.name+'" مش PDF');
  const mode=a.mode==='images'?'images':'editable';
  const pdfjs=await aiPdfJs();const OPS=pdfjs.OPS;
  const doc=await pdfjs.getDocument({data:bytes.slice()}).promise;
  try{
    const idx=a.pages&&!/^(all|الكل)$/i.test(String(a.pages).trim())?aiPageSpec(a.pages,doc.numPages):Array.from({length:doc.numPages},(_,i)=>i);
    const cap=mode==='images'?40:300;
    if(idx.length>cap)throw new Error('عدد الصفحات ('+idx.length+') كبير — الحد الأقصى في وضع '+mode+' هو '+cap+'. استخدم pages لتحديد جزء.');
    const first=await doc.getPage(idx[0]+1),v0=first.getViewport({scale:1});
    const pgW=Math.round(v0.width*20),pgH=Math.round(v0.height*20);
    const mar=mode==='images'?360:1134;
    const availTw=pgW-2*mar;
    const rscale=Math.max(1,Math.min(2.2,1500/v0.width));
    const media=[];const pagesXml=[];
    const st={par:0,scan:0,textPages:0,ocr:0,ocrTried:0,ocrErr:'',tables:0,tablesAligned:0,imgs:0,imgOcr:0,imgOcrTried:0,imgOcrErr:''};
    const useOcr=a.ocr!==false,wantImgs=a.images!==false,wantTables=a.tables!==false;
    const addMedia=(jpg,wPt,hPt,centerFrac,pb)=>{
      media.push(jpg);const rid='rId'+(media.length+1);
      let cx=Math.round(wPt*12700),cy=Math.round(hPt*12700);
      const maxX=availTw*635,maxY=(pgH-2*mar-120)*635;
      const k=Math.min(1,maxX/cx,maxY/cy);cx=Math.max(1,Math.round(cx*k));cy=Math.max(1,Math.round(cy*k));
      const jc=centerFrac<0.38?'left':centerFrac>0.62?'right':'center';
      return p2dImgXml(rid,cx,cy,media.length,pb,jc)};
    const imgOcr=async(jpg,wPt,hPt)=>{
      if(!useOcr||st.imgOcrErr||st.imgOcrTried>=10||wPt<90||hPt<35)return'';
      st.imgOcrTried++;
      try{const t=await p2dGemini(P2D_IMG_PROMPT,jpg,false);if(!t||/^\s*NO_TEXT\s*$/i.test(t))return'';st.imgOcr++;return t}
      catch(e){st.imgOcrErr=e.message||String(e);return''}};
    const imgTextXml=t=>p2dOcrParas(t).map(p=>p2dPXml(Object.assign(p,{sz:10,italic:true,color:'555555'}),{before:0})).join('');
    // ---- الجولة الأولى: النصوص + الخطوط والصور + الخط الأساسي ----
    const pageData=[];const hist={};
    for(let k=0;k<idx.length;k++){
      const pg=k===0?first:await doc.getPage(idx[k]+1);const vp=pg.getViewport({scale:1});
      let items=null,vec=null;
      if(mode==='editable'){
        try{vec=await p2dVec(pg,OPS)}catch(e){vec=null}
        const fcache={};
        const boldOf=fn=>{if(fn in fcache)return fcache[fn];let r=false;try{if(pg.commonObjs.has(fn)){const o=pg.commonObjs.get(fn);r=/bold|black|heavy|demi/i.test(String((o&&(o.name||o.loadedName))||''))}}catch(e){}return fcache[fn]=r};
        const tc=await pg.getTextContent();items=p2dItems(tc.items,boldOf);
        p2dLines(items).forEach(l=>{const key=Math.round(l.sz*2)/2;hist[key]=(hist[key]||0)+l.text.length})}
      pageData.push({pg,vp,items,vec});
      await h2pWait(0)}
    let body=0,bw=0;for(const k in hist)if(hist[k]>bw){bw=hist[k];body=+k}
    for(let k=0;k<pageData.length;k++){
      const {pg,vp,items,vec}=pageData[k];
      const chars=items?items.reduce((s,t)=>s+t.s.replace(/\s/g,'').length,0):0;
      if(mode==='images'||chars<15){
        // ---- صفحة صورة (ممسوحة أو طالعة من docx_to_pdf) ----
        if(mode==='editable')st.scan++;
        const R=await p2dRenderCanvas(pg,rscale);
        const jb=aiB64ToBytes(R.cv.toDataURL('image/jpeg',0.82).split(',')[1]);
        let blocks=null,plain=null;
        if(mode==='editable'&&useOcr&&!st.ocrErr&&st.ocrTried<20){
          st.ocrTried++;
          try{const t=await p2dGemini(P2D_PAGE_PROMPT,jb,true);blocks=p2dParseBlocks(t);if(!blocks)plain=t}catch(e){st.ocrErr=e.message||String(e)}}
        const out=[];let firstEl=true;
        const pb=()=>{const v=firstEl&&k>0;firstEl=false;return v};
        if(blocks){
          for(const b of blocks){
            const t=String((b&&b.t)||'');
            if(t==='h'||t==='p'||t==='li'){
              const text=String(b.text||'').trim();if(!text)continue;
              const lv=Math.max(1,Math.min(3,+b.level||1));
              const p={text:(t==='li'?'• ':'')+text,sz:t==='h'?[18,15,13][lv-1]:11,lines:[0],lead:0,rtl:p2dIsRtl(text),center:false,heading:t==='h',list:t==='li'};
              out.push(p2dPXml(p,{before:t==='h'?6:0,pb:pb()}));st.par++}
            else if(t==='table'&&Array.isArray(b.rows)&&b.rows.length){
              const rows=b.rows.map(r=>(Array.isArray(r)?r:[r]).map(c=>String(c==null?'':c)));
              const nc=Math.max(1,...rows.map(r=>r.length));
              const all=rows.map(r=>r.join(' ')).join(' ');
              const own=rows.map((r,ri)=>{const o=[];
                const tx0=(r[0]||'').trim();
                if(nc>1&&tx0&&r.slice(1).every(c=>!String(c||'').trim())){const cell={r0:ri,c0:0,span:nc,rs:1,paras:[{text:tx0,rtl:p2dIsRtl(tx0),bold:false}]};for(let c=0;c<nc;c++)o.push(cell);return o}
                for(let c=0;c<nc;c++){const tx=(r[c]||'').trim();o.push({r0:ri,c0:c,span:1,rs:1,paras:tx?[{text:tx,rtl:p2dIsRtl(tx),bold:false}]:[]})}return o});
              const w=Math.floor(availTw/nc);
              const tbl={top:0,rtl:p2dIsRtl(all),widths:Array(nc).fill(w),nr:rows.length,nc,own,border:true};
              if(firstEl&&k>0){out.push('<w:p><w:pPr><w:pageBreakBefore/><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr></w:p>')}
              firstEl=false;out.push(p2dTblXml(tbl,availTw));st.tables++}
            else if(t==='img'&&wantImgs&&Array.isArray(b.box)&&b.box.length===4){
              const [y0,x0,y1,x1]=b.box.map(Number);if([y0,x0,y1,x1].some(isNaN)||y1<=y0||x1<=x0)continue;
              const W=R.cv.width,H=R.cv.height;
              const cr=p2dCropCanvas(R.cv,x0/1000*W,y0/1000*H,(x1-x0)/1000*W,(y1-y0)/1000*H);if(!cr)continue;
              const wPt=cr.w/R.vp.scale,hPt=cr.h/R.vp.scale;
              out.push(addMedia(cr.bytes,wPt,hPt,((x0+x1)/2)/1000,pb()));st.imgs++;
              const inner=String(b.text||'').trim();if(inner){out.push(imgTextXml(inner));st.imgOcr++}}
          }
        }else if(plain){p2dOcrParas(plain).forEach(p=>{out.push(p2dPXml(p,{before:0,pb:pb()}));st.par++})}
        R.cv.width=R.cv.height=0;
        if(out.length){st.ocr++;st.textPages++;pagesXml.push(out.join(''));pg.cleanup();await h2pWait(0);continue}
        // OCR فشل أو مقفول: الصفحة كصورة
        const availH=pgH-2*mar-40;const kf=Math.min(availTw/(vp.width*20),availH/(vp.height*20),1.5);
        const cx=Math.round(vp.width*20*kf*635),cy=Math.round(vp.height*20*kf*635);
        media.push(jb);const rid='rId'+(media.length+1);
        pagesXml.push(p2dImgXml(rid,cx,cy,media.length,k>0,'center'))}
      else{
        // ---- صفحة نص: جداول + فقرات + صور بالترتيب الرأسي ----
        st.textPages++;
        const used=new Set();let tables=[];
        if(wantTables&&vec)try{tables=p2dRuled(vec.hs,vec.vs,items,used,vp.width,vp.height)}catch(e){tables=[]}
        const rest=items.filter((_,i)=>!used.has(i));
        const lines=p2dLines(rest);
        const usedLine=new Set();
        if(wantTables)try{const ut=p2dUnruled(lines,usedLine);tables=tables.concat(ut);st.tablesAligned+=ut.length}catch(e){}
        st.tables+=tables.length;
        const paras=p2dParas(lines.filter((_,i)=>!usedLine.has(i)),vp.width);
        paras.forEach(p=>{p.heading=body>0&&p.sz>=body*1.25&&p.lines.length<=3});
        const els=[];
        tables.forEach(t=>els.push({y:t.top,kind:'t',t}));
        paras.forEach(p=>els.push({y:p.first.y+p.sz,kind:'p',p}));
        // الصور: قص من الصفحة
        let R=null;
        if(wantImgs&&vec&&vec.imgs.length){
          const seen=[];
          const cands=vec.imgs.filter(b=>{
            const w=b.x1-b.x0,h=b.y1-b.y0;if(w<24||h<24)return false;
            if(w*h>0.85*vp.width*vp.height)return false;
            if(seen.some(s=>Math.abs(s.x0-b.x0)<2&&Math.abs(s.y0-b.y0)<2&&Math.abs(s.x1-b.x1)<2&&Math.abs(s.y1-b.y1)<2))return false;
            seen.push(b);return true}).slice(0,30);
          if(cands.length){
            try{R=await p2dRenderCanvas(pg,rscale)}catch(e){R=null}
            if(R)for(const b of cands){
              const p1=R.vp.convertToViewportPoint(b.x0,b.y0),p2=R.vp.convertToViewportPoint(b.x1,b.y1);
              const cr=p2dCropCanvas(R.cv,Math.min(p1[0],p2[0]),Math.min(p1[1],p2[1]),Math.abs(p2[0]-p1[0]),Math.abs(p2[1]-p1[1]));
              if(!cr)continue;
              const wPt=b.x1-b.x0,hPt=b.y1-b.y0;
              els.push({y:b.y1,kind:'i',cr,wPt,hPt,cf:((b.x0+b.x1)/2)/vp.width});
              st.imgs++}
            if(R){R.cv.width=R.cv.height=0}
          }
        }
        els.sort((p,q)=>q.y-p.y);
        const parts=[];let firstEl=true,prevPara=null;
        for(const e of els){
          const needPb=firstEl&&k>0;
          if(e.kind==='t'){
            if(needPb)parts.push('<w:p><w:pPr><w:pageBreakBefore/><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr></w:p>');
            parts.push(p2dTblXml(e.t,availTw));prevPara=null}
          else if(e.kind==='i'){
            parts.push(addMedia(e.cr.bytes,e.wPt,e.hPt,e.cf,needPb));prevPara=null;
            const jb2=e.cr.bytes;
            e.ocrP=imgOcr(jb2,e.wPt,e.hPt);parts.push(e);}
          else{
            let before=0;if(prevPara){const extra=(prevPara.last.y-e.p.first.y)-e.p.sz*1.25;before=Math.max(0,Math.min(36,extra))}
            parts.push(p2dPXml(e.p,{before,pb:needPb}));st.par++;prevPara=e.p}
          firstEl=false}
        // نصوص الصور (OCR) بتتحط بعد الصورة مباشرة
        const fin=[];
        for(const x of parts){
          if(typeof x==='string')fin.push(x);
          else{const t=await x.ocrP;if(t)fin.push(imgTextXml(t))}}
        pagesXml.push(fin.join(''))}
      pg.cleanup();await h2pWait(0)}
    if(mode==='editable'&&st.textPages===0&&st.scan===0)throw new Error('مفيش محتوى في الصفحات المطلوبة');
    const H='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    const zz=new (await aiLib('JSZip'))();
    zz.file('[Content_Types].xml',H+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>');
    zz.file('_rels/.rels',H+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
    zz.file('word/_rels/document.xml.rels',H+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'+media.map((m,i)=>'<Relationship Id="rId'+(i+2)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/page'+(i+1)+'.jpg"/>').join('')+'</Relationships>');
    zz.file('word/styles.xml',H+'<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="Arial" w:cs="Arial"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="en-US" w:bidi="ar-SA"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="100" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style></w:styles>');
    media.forEach((m,i)=>zz.file('word/media/page'+(i+1)+'.jpg',m));
    zz.file('word/document.xml',H+'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>'+pagesXml.join('')+'<w:sectPr><w:pgSz w:w="'+pgW+'" w:h="'+pgH+'"'+(pgW>pgH?' w:orient="landscape"':'')+'/><w:pgMar w:top="'+mar+'" w:right="'+mar+'" w:bottom="'+mar+'" w:left="'+mar+'" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>');
    const out=await zz.generateAsync({type:'uint8array',compression:'DEFLATE'});
    const nm=aiBase(a.name||f.name,'','docx');
    const file=await aiAddOutputFile(nm,AI_MIME_BY_EXT.docx,out);
    let msg='اتحوّل PDF → Word: '+nm+' ('+idx.length+' صفحة، ';
    if(mode==='images')msg+='كل صفحة كصورة — الشكل مطابق بس النص مش قابل للتعديل).';
    else{
      msg+=st.par+' فقرة'+(st.tables?'، '+st.tables+' جدول حقيقي'+(st.tablesAligned?' (منهم '+st.tablesAligned+' اتكشف من محاذاة النص)':''):'')+(st.imgs?'، '+st.imgs+' صورة':'')+(st.imgOcr?'، نص مقروء من '+st.imgOcr+' صورة':'')+' قابلة للتعديل).';
      if(st.ocr)msg+=' '+st.ocr+' صفحة صورة اتقرت بالـ OCR (Gemini) وبنيت منها عناوين وجداول وصور — راجع النص لأن الـ OCR ممكن يغلط.';
      if(st.scan>st.ocr)msg+=' '+(st.scan-st.ocr)+' صفحة صورة اتحطّت كصورة'+(st.ocrErr?' (الـ OCR فشل: '+st.ocrErr+')':a.ocr===false?' (الـ OCR مقفول)':'')+' — تقدر تفتحها في Word كصورة.';
      if(st.imgOcrErr)msg+=' (قراءة النص من الصور فشلت: '+st.imgOcrErr+')';
      msg+=' ملحوظات: اكتشاف الجداول تخمين وممكن يغلط مع الجداول المعقدة، والرسومات المتجهة (غير الصور) مش بتتنقل، وألوان الخط مش بتتحفظ.'}
    return aiOk(msg,file)
  }finally{try{doc.destroy()}catch(e){}}}
if(!AA.pdf_to_docx)reg('pdf_to_docx','📝 بحوّل PDF لـ Word',
 'تحويل ملف PDF موجود في المحادثة لـ Word (.docx). mode=editable (الافتراضي): بيستخرج النص (عربي/إنجليزي) ويبني فقرات وعناوين ونقاط وغامق قابلة للتعديل مع اتجاه RTL تلقائي، وبيكتشف الجداول (بخطوط أو بمحاذاة النص، مع الخلايا المدمجة) ويبنيها جداول Word حقيقية، وبينقل الصور وبيقرا النص اللي جواها بـ OCR؛ الصفحات الممسوحة ضوئيًا (صور بدون نص حقيقي، زي أي PDF طالع من docx_to_pdf) بتتقرا بـ OCR عن طريق Gemini لو ocr مش false ولو فشل بتتحط كصور. mode=images: كل صفحة كصورة داخل Word (الشكل مطابق بس مش قابل للتعديل). اكتشاف الجداول تخمين، والتنسيق أقل دقة من LibreOffice.',
 {file:d_(S,'اسم ملف الـ PDF أو رقمه (f1, f2...) من المحادثة'),
  name:d_(S,'اسم الـ docx الناتج (اختياري)'),
  mode:E(['editable','images'],'editable نص قابل للتعديل (افتراضي) | images كل صفحة كصورة'),
  ocr:d_(B,'false لو عايز تمنع الـ OCR وتخلي الصفحات الممسوحة صور (الافتراضي true، بيحتاج إنترنت)'),
  images:d_(B,'false لو عايز تتجاهل الصور (الافتراضي true: بتتنقل وبيتقرا النص اللي جواها)'),
  tables:d_(B,'false لو عايز تقفل اكتشاف الجداول (الافتراضي true)'),
  pages:d_(S,'صفحات معينة مثل \"1-3,5\" (الافتراضي كل الصفحات). الحد 300 صفحة نص أو 40 صفحة صور')},
 ['file'],async a=>{try{return await p2dosRun(a)}catch(e){return aiFail(e)}});
}catch(e){console.error('aiTools30 init failed',e)}
})();
