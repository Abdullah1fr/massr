
/* وضع الكمبيوتر: متغيرات --d-* كانت ثابتة (أخضر/نحاسي) فاختيار ألوان التطبيق ما كانش بيأثر على الشريط الجانبي والخلفيات والأزرار.
   هنا بنخليها تتبع الثيم المختار تلقائيًا (جاهز أو مخصص أو افتراضي)، وفي أي تغيير ليلي/نهاري. */
(function(){
  if(!(window.__isDesk && window.__isDesk())) return;
  var b=document.body, st=b.style, raf=0;
  var MAP={'--d-ground':'--bg-main','--d-sheet':'--card-bg','--d-tile':'--input-bg','--d-line':'--card-border','--d-text':'--text-primary','--d-mute':'--text-secondary','--d-glaze':'--accent','--d-glaze-ink':'--btn-text','--d-brass':'--accent-gold'};
  function put(k,v){ if(st.getPropertyValue(k).trim()!==v) st.setProperty(k,v); }
  function drop(k){ if(st.getPropertyValue(k)) st.removeProperty(k); }
  function sync(){
    raf=0;
    var custom=!!st.getPropertyValue('--accent').trim();
    Object.keys(MAP).forEach(function(k){
      var v=custom?st.getPropertyValue(MAP[k]).trim():'';
      if(v) put(k,v); else drop(k);
    });
    var nav=custom?st.getPropertyValue('--nav-bg').trim():'';
    if(nav) put('--d-rail',nav); else drop('--d-rail');
  }
  function sched(){ if(!raf) raf=requestAnimationFrame(sync); }
  try{ new MutationObserver(sched).observe(b,{attributes:true,attributeFilter:['style','data-theme','class']}); }catch(e){}
  sync(); setTimeout(sync,300); setTimeout(sync,1500);
})();
