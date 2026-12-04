
(function(){
  const BP=1100,b=document.body;
  let back=document.getElementById('aiSideBack');
  if(!back){back=document.createElement('div');back.id='aiSideBack';b.appendChild(back)}
  back.addEventListener('click',()=>b.classList.add('ai-side-off'));
  let prevOn=b.classList.contains('ai-on'),wasNarrow=innerWidth<=BP;
  /* أول ما تدخل صفحة الـ AI والنافذة صغيرة: الشريط يتقفل */
  new MutationObserver(()=>{
    const on=b.classList.contains('ai-on');
    if(on&&!prevOn&&innerWidth<=BP)b.classList.add('ai-side-off');
    prevOn=on;
  }).observe(b,{attributes:true,attributeFilter:['class']});
  /* لما النافذة تصغر وانت جواها: الشريط يتقفل بدل ما يغطي المحتوى */
  addEventListener('resize',()=>{
    const n=innerWidth<=BP;
    if(n&&!wasNarrow&&b.classList.contains('ai-on'))b.classList.add('ai-side-off');
    wasNarrow=n;
  });
  /* اختيار حاجة من الشريط (محادثة/مشروع/صفحة) يقفله */
  document.addEventListener('click',e=>{
    if(innerWidth>BP||!b.classList.contains('ai-on'))return;
    const t=e.target;
    if(t.closest('#aiSide .ac'))return;
    if(t.closest('#aiSide .sb-new,#aiSide .sb-i,#aiList .it'))setTimeout(()=>b.classList.add('ai-side-off'),0);
  });
  /* Esc يقفل الدرج */
  addEventListener('keydown',e=>{if(e.key==='Escape'&&innerWidth<=BP&&b.classList.contains('ai-on'))b.classList.add('ai-side-off')});
})();
