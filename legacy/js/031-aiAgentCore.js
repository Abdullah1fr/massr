
(function(){
try{
// =====================================================================
// الوكيل الذكي (Agent Core): تحميل الأدوات عند الحاجة + تنفيذ متوازي/متتابع + دليل الاستخدام
// - كل أداة جديدة تتضاف لازم تتحط في مجموعة جوه G تحت (غير كده بتتبعت دايمًا لأنها "غير مصنّفة")
// - لإيقاف تحميل الأدوات بالمجموعات والرجوع لإرسال الكل: localStorage.setItem('ai_agent_tiering_off','1')
// =====================================================================
const AA=APP_ACTIONS,DECL=AI_TOOLS_DECLARATION[0].functionDeclarations,LB=AI_FN_STATUS_LABELS;
const G={
 core:['close_project','navigate_to','get_current_datetime','massr_universal_search','show_card','web_search','web_find','web_research','web_scholar','web_read','web_images','web_show_images','web_lib','sandbox_run','files_list','file_read','file_write','create_artifact','build_document','calculate','memory_manage','chats_manage','undo_manage','request_tools'],
 tasks:['create_task','complete_task','delete_task','list_tasks','search_tasks','update_task','postpone_task','restore_postponed_task','add_subtask','toggle_subtask','bulk_tasks','tasks_overview','get_productivity_summary','plan_schedule','export_report','add_category','delete_category','update_category'],
 timer:['start_timer','pause_timer','reset_timer','set_timer_duration','get_timer_status','start_custom_duration_session','set_pomo_mode','attach_task_to_timer','toggle_focus_mode','set_daily_focus_goal','control_focus_audio','create_alarm','list_alarms','delete_alarm','link_alarm_to_task','update_alarm','toggle_alarm','stop_ringing_alarm','pick_alarm_sound_file','create_self_note','list_self_notes','update_self_note','delete_self_note','toggle_self_note','set_task_reminder','list_task_reminders','set_timer_end_sound','get_timer_end_sound','pick_timer_end_sound_file','preview_sounds','stop_sound_preview','refresh_smart_compass'],
 notes:['create_note','list_notes','search_notes','open_note','edit_note','delete_note','read_note_part','note_outline','search_in_note','patch_note','insert_in_note','save_last_image_to_note','manage_note_image'],
 tables:['create_task_table','merge_task_table_cells','set_task_table_cell_shape','list_task_tables','set_task_table_cell','add_task_table_row','remove_task_table_row','add_task_table_column','remove_task_table_column','set_task_table_color','delete_task_table','open_task_table'],
 theme:['set_app_color','set_app_color_hsl','adjust_app_color','change_theme_color','set_custom_theme_colors','set_dark_light_mode','apply_theme_from_image','color_palette','contrast_check'],
 quran:['quran_navigate','quran_search','quran_play_surah','quran_play_ayah','quran_ayah_web_audio'],
 media:['youtube_search','quran_ayah_web_audio','generate_image','image_tool','image_edit','image_ai_edit','draw_svg','make_chart'],
 docs:['set_pdf_background','set_pdf_background_hsl','adjust_pdf_background','analyze_pdf_shape','preview_pdf_pages','set_pdf_page_size','pdf_tool','pdf_read','pdf_edit','docx_create','xlsx_tool','pptx_create','zip_tool','html_to_pdf','docx_to_pdf','pdf_to_docx','html_edit','code_tools'],
 filesx:['file_replace','file_grep','file_read_lines','file_edit_lines','file_regex_replace','list_artifacts','read_artifact_part','patch_artifact','append_to_artifact'],
 utils:['text_stats','date_math','unit_convert','json_tool','diff_texts','regex_extract','random_pick','copy_to_clipboard','data_analyze'],
 system:['start_voice_call','end_voice_call']
};
const GL={tasks:'المهام والتصنيفات والتقارير والخطط',timer:'المؤقت والبومودورو والمنبهات وذكّرني بحاجة وتنبيهات المهام وصوت انتهاء المؤقت والتركيز',notes:'الملاحظات (إنشاء/تعديل/بحث)',tables:'جداول المهام (خلايا/دمج/ألوان)',theme:'ألوان وثيم التطبيق',quran:'القرآن (تنقل/بحث/تشغيل)',media:'الصور والرسم والرسوم البيانية ويوتيوب',docs:'ملفات PDF وWord وExcel وPowerPoint وHTML وZIP والتحويل بينها',filesx:'تعديل متقدم للملفات والمخرجات',utils:'حسابات وتواريخ ووحدات وJSON وتحليل بيانات',system:'المكالمة الصوتية وإدارة المحادثات'};
const GK={
 tasks:/(مهم[ةه]|مهام|تاسك|task|todo|فرعي|subtask|تصنيف|تقرير|تقارير|إنتاجي|انتاجي|أجّل|أجل|اجل|تأجيل|خطة|خطه|مذاكر|امتحان|موعد|ميعاد|deadline|أولوي|اولوي)/i,
 timer:/(مؤقت|تايمر|timer|بومودورو|pomo|تركيز|focus|منبه|تنبيه|alarm|تذكير|ذكرني|ذكّرني|نغم|رنين|صحيني|بوصلة|compass|دقيقة|دقايق|جلسة)/i,
 notes:/(ملاحظ|نوت|note|دوّن|دون |مذكرة)/i,
 tables:/(جدول|table|صف |صفوف|عمود|أعمدة|خلية|خلايا|دمج)/i,
 theme:/(لون|ألوان|الوان|ثيم|theme|ليلي|نهاري|dark|light|مظهر|palette|تباين)/i,
 quran:/(قرآن|قران|سور[ةه]|آية|اية|ايه|قارئ|مصحف|تلاو|quran)/i,
 media:/(صور[ةه]|صور |ارسم|رسم|ولّد|ولد |صمم|صمّم|لوجو|شعار|svg|png|jpg|jpeg|webp|يوتيوب|youtube|فيديو|بياني|chart|qr|باركود|إنفوجراف|انفوجراف|image|بطاقة|أنشود|انشود|أناشيد|اناشيد|نشيد|أغني|اغني|أغاني|اغاني|كليب|مقطع|song|nasheed|music)/i,
 docs:/(ملف|pdf|docx|xlsx|pptx|ورد|وورد|word|اكسل|إكسل|excel|بوربوينت|powerpoint|شرائح|شرايح|slides|عرض تقديمي|مستند|تقرير|html|احترافي|حوّل|حول|دمج|قسّم|قسم |zip|ضغط|csv|json|كود|code|ocr|استخرج|سيرة ذاتية|cv|منسق|منسّق|نسّق|نسق)/i,
 filesx:/(ملف|file|artifact|مخرج|استبدل|replace|grep|سطر|regex|أضف في آخر|append)/i,
 utils:/(احسب|حساب|نسبة|وحدات|تاريخ|json|regex|قارن|diff|عشوائي|إحصائ|تحليل|بيانات|data|متوسط|csv)/i,
 system:/(مكالمة|كلمني|صوتي|محادثات|محادثة|الحافظة|clipboard)/i
};
// أدوات قراءة فقط (آمنة تتنفذ مع بعض) / أدوات بتنتج ملف أو مخرج جديد (بتتنفذ مع بعض لو أسماء مخرجاتها مختلفة)
const READ=new Set(['massr_universal_search','show_card','web_search','web_find','web_research','web_scholar','web_read','web_images','web_lib','youtube_search','files_list','file_read','file_read_lines','file_grep','pdf_read','analyze_pdf_shape','list_tasks','list_notes','list_alarms','list_self_notes','list_task_reminders','get_timer_end_sound','list_task_tables','list_artifacts','search_tasks','search_notes','get_timer_status','get_current_datetime','get_productivity_summary','tasks_overview','calculate','text_stats','date_math','unit_convert','regex_extract','diff_texts','read_note_part','note_outline','search_in_note','read_artifact_part','color_palette','contrast_check']);
const PROD=new Set(['docx_create','xlsx_tool','pptx_create','draw_svg','make_chart','file_write','create_artifact','build_document']);
const S={groups:new Set(['core']),all:false,sticky:{},fail:{}};
const mapped=new Set(Object.values(G).flat());
const groupOf=n=>Object.keys(G).filter(g=>G[g].indexOf(n)!==-1);
function recentText(cur){
  const h=Array.isArray(aiChatHistory)?aiChatHistory:[];let out=String(cur||'');let u=0;
  for(let i=h.length-2;i>=0&&u<3;i--){const t=h[i];if(!t||t.role!=='user')continue;u++;(t.parts||[]).forEach(p=>{if(p.text)out+=' '+p.text})}
  for(let i=h.length-1;i>=Math.max(0,h.length-6);i--){(h[i].parts||[]).forEach(p=>{if(p.fileName)out+=' '+p.fileName+' ملف';if(p.inlineData&&/pdf|word|sheet|presentation|zip|html/i.test(p.inlineData.mimeType||''))out+=' ملف'})}
  return out;
}
const off=()=>{try{return localStorage.getItem('ai_agent_tiering_off')==='1'}catch(e){return false}};
function begin(text){
  S.groups=new Set(['core']);S.all=false;S.fail={};window.aiToolFailCount=S.fail;
  const ctx=recentText(text);let matched=0;
  Object.keys(GK).forEach(g=>{if(GK[g].test(ctx)){S.groups.add(g);matched++}});
  let stick=0;Object.keys(S.sticky).forEach(g=>{if(S.sticky[g]>0){S.groups.add(g);stick++;S.sticky[g]--}});
  if(!matched&&!stick)S.all=true;
}
function names(){
  if(S.all||off())return null;
  const n=new Set();S.groups.forEach(g=>(G[g]||[]).forEach(x=>n.add(x)));
  DECL.forEach(d=>{if(!mapped.has(d.name))n.add(d.name)}); // أدوات غير مصنّفة بتتبعت دايمًا
  return n;
}
function used(name){groupOf(name).forEach(g=>{if(g!=='core')S.sticky[g]=3})}
const cls=fc=>READ.has(fc.name)?'R':(PROD.has(fc.name)?'P':'X');
async function runBatch(calls,exec,onStatus,abortCheck){
  const out=new Array(calls.length);let i=0;
  while(i<calls.length){
    const c=cls(calls[i]);let j=i+1;
    if(c!=='X'){
      const seen=new Set([(calls[i].args||{}).name||(calls[i].args||{}).title]);
      while(j<calls.length&&cls(calls[j])===c){
        if(c==='P'){const n=(calls[j].args||{}).name||(calls[j].args||{}).title;if(!n||seen.has(n))break;seen.add(n)}
        j++;
      }
    }
    const grp=calls.slice(i,j);abortCheck();onStatus(grp);
    const res=await Promise.all(grp.map(fc=>exec(fc)));
    res.forEach((r,k)=>{out[i+k]=r});i=j;
  }
  return out;
}
function guide(){
  return ' \n[قواعد استخدام الأدوات — اتبعها دايمًا] '+
  '1) اختار الأداة من معنى طلب المستخدم ونيته مش من اسمها، وافهم المحتوى الأول (file_read / pdf_read) قبل ما تنفّذ لو الملف محتاج يتفهم. '+
  '2) لو طلب "حوّل X لـ Y" بس: استخدم أداة التحويل المباشرة (docx_to_pdf / pdf_to_docx). لو طلب "احترافي / شكل حلو / تصميم / منسّق / نضّف / حسّن": ده معناه تعيد بناء المحتوى بتصميم أحسن، يعني اقرأ المحتوى، واكتبه إنت كـ HTML منسّق RTL في ملف بـ file_write (أو build_document)، وبعدين html_to_pdf بحقل file. متغيّرش كلام المستخدم ولا تختصره إلا لو طلب. '+
  '3) المقاس والفراغات: "المحتوى بس / من غير فراغات / قصّ الصفحة على قد الكلام" يعني html_to_pdf بـ fit="content" وهامش صغير margin_mm (من 0 لـ 6)، أو لو PDF جاهز في المحادثة استخدم pdf_tool بـ operation="autocrop" (axis="vertical" لو الفراغ تحت بس). تغيير مقاس PDF في المحادثة: pdf_tool operation="resize" (size أو width_mm وheight_mm) أو html_to_pdf بـ page_size="custom". الأدوات set_pdf_page_size وpreview_pdf_pages وanalyze_pdf_shape خاصة بتصدير ملاحظات التطبيق بس، ومبتأثرش على ملفات المحادثة أبدًا. '+
  '4) رسالة نتيجة html_to_pdf فيها تشخيص الفراغات (الفراغ الداخلي فوق وتحت، امتلاء آخر صفحة، وأكبر فراغات بين العناصر). استخدمها: عدّل ملف الـ HTML نفسه في الأماكن المذكورة (html_edit أو file_replace بدل ما تكتبه من الأول)، وقلّل margin وpadding، وبعدين أعد التحويل من الملف. '+
  '5) لو الطلب فيه أكتر من خطوة: خطّط الأول، ونفّذ الخطوات المستقلة عن بعض مع بعض في نفس الرد (أكتر من استدعاء مرة واحدة)، والخطوات اللي بتعتمد على ناتج غيرها ورا بعض. '+
  '6) اقرا نتيجة كل أداة: لو status=error جرّب طريقة أو أداة بديلة قبل ما تستسلم، وقول للمستخدم باختصار اللي حصل. ممنوع تقول "اتعمل" أو "تفضل الملف" إلا لو النتيجة ok وفيها ملف، وممنوع تكتب اسم ملف أو رابط من عندك: الملفات بتظهر للمستخدم لوحدها لما أداة تنتجها. '+
  '7) الجودة: في الطلبات المهمة (احترافي / تقرير / ملف للتسليم) راجع الناتج بالعين قبل التسليم: pdf_read بـ op="to_images" لملف PDF في المحادثة، وcode_tools بـ validate أو run_html للـ HTML، وصلّح لو شفت فراغ أو قطع. '+
  '8) الأدوات بتتحمّل حسب الحاجة: لو الأداة اللي محتاجها مش في قائمتك الحالية، استدعي request_tools بالمجموعة المناسبة (المتاح: '+Object.keys(GL).join('، ')+') وبعدها استخدمها. '+
  '9) لو الطلب غامض فعلًا اسأل سؤال واحد بس، غير كده نفّذ بأفضل تقدير وقول افتراضك في سطر.';
}
// ---- فحص الادعاءات: الموديل قال إنه عمل ملف بس مفيش أداة أنتجت ملف فعلًا ----
const CLAIM=/((حوّ?لتلك|حولتلك|عملتلك|جهّ?زتلك|ظبّ?طتلك|أنشأت|انشأت|عدّ?لتلك|بنيتلك|طلّعتلك)[^.\n]{0,40}(ملف|pdf|docx|word|وورد|إكسل|اكسل|excel|بوربوينت|powerpoint|مستند))|(تفضل الملف|الملف (جاهز|الجديد)|تقدر (تفتحه|تنزله|تنزّله))/i;
const FILE_TOOLS=/^(docx_create|xlsx_tool|pptx_create|pdf_tool|pdf_edit|file_write|html_to_pdf|docx_to_pdf|pdf_to_docx|zip_tool|create_artifact|build_document|image_tool|image_edit|draw_svg|make_chart|export_report|html_edit|file_replace|file_edit_lines|file_regex_replace|patch_artifact|append_to_artifact)$/;
const claimsUnbacked=(text,log)=>{
  const t=String(text||'').trim();
  if(!CLAIM.test(t)||/[؟?]\s*$/.test(t))return false;
  return !(log||[]).some(x=>x.ok&&(x.hasFile||FILE_TOOLS.test(x.name)));
};
const nudgeText=()=>'تنبيه من التطبيق: كلامك بيقول إن ملف اتعمل أو اتعدّل، بس مفيش أي أداة اتنفّذت فعلًا بنتيجة ok وطلّعت ملف في الرد ده. ممنوع تدّعي تنفيذ. نفّذ الأدوات المناسبة فعلًا دلوقتي، أو صحّح كلامك واعترف للمستخدم إنك ما نفّذتش.';
// أدوات تصدير الملاحظات: توضيح إنها مش لملفات المحادثة (علشان الموديل ميلخبطش بينها وبين أدوات الملفات)
const NOTEONLY='⚠ خاصة بتصدير ملاحظات التطبيق فقط، ومش بتأثر على أي ملف PDF موجود في المحادثة. لتغيير مقاس أو قص ملف PDF في المحادثة استخدم pdf_tool (resize / autocrop) أو html_to_pdf (fit / custom)، ولمعاينة ملف في المحادثة استخدم pdf_read بـ op=to_images. ';
['set_pdf_page_size','preview_pdf_pages','analyze_pdf_shape'].forEach(n=>{if(AA[n]&&AA[n].description&&AA[n].description.indexOf('⚠ خاصة')!==0){AA[n].description=NOTEONLY+AA[n].description;const d=DECL.find(x=>x.name===n);if(d)d.description=AA[n].description}});
// ---- أداة request_tools: تحمّل مجموعات أدوات إضافية في نفس الرد ----
const rt={description:'تحميل مجموعات أدوات إضافية مش موجودة في قائمتك الحالية. استدعيها لما تحتاج أداة مش شايفها (مثلًا مهام، مؤقت، ملاحظات، ملفات PDF/Word...). المجموعات المتاحة: '+Object.keys(GL).map(g=>g+' = '+GL[g]).join(' | ')+'. ممكن تبعت "all" لتحميل كل الأدوات.',
 parameters:{type:'object',properties:{groups:{type:'array',items:{type:'string'},description:'أسماء المجموعات المطلوبة أو all'}},required:['groups']},
 handler:async a=>{
   const want=Array.isArray(a&&a.groups)?a.groups:String((a&&a.groups)||'').split(/[,\s]+/).filter(Boolean);
   if(want.indexOf('all')!==-1){S.all=true;return {status:'ok',message:'اتحمّلت كل الأدوات وهتبقى متاحة في الخطوة الجاية.'}}
   const added=[];want.forEach(g=>{if(G[g]&&g!=='core'){S.groups.add(g);added.push(g)}});
   if(!added.length)return {status:'error',message:'مجموعات غلط. المتاح: '+Object.keys(GL).join(', ')+' أو all'};
   const nm=[];added.forEach(g=>G[g].forEach(n=>nm.push(n)));
   return {status:'ok',message:'اتحمّلت: '+added.join(', ')+'. الأدوات المتاحة دلوقتي: '+nm.join(', ')};
 }};
if(!AA.request_tools){AA.request_tools=rt;DECL.push({name:'request_tools',description:rt.description,parameters:rt.parameters});LB.request_tools='🧰 بحمّل أدوات إضافية'}
window.aiAgent={ok:true,begin,names,used,runBatch,guide,claimsUnbacked,nudgeText,groups:G,unmapped:()=>DECL.map(d=>d.name).filter(n=>!mapped.has(n))};
}catch(e){try{console.warn('aiAgentCore failed',e)}catch(_){}}
})();

