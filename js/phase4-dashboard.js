(function(){
"use strict";
const esc0=typeof esc==="function"?esc:(s=>String(s??""));
const icon=(d)=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+d+'</svg>';
const links=[
 ["الرئيسية","#home",'<path d="M3 11.5 12 4l9 7.5M5.5 10v9.5h13V10M10 19.5v-5h4v5"/>'],
 ["ملفي وشواهدي","#all",'<rect x="4" y="3.5" width="16" height="17" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>'],
 ["المهام","#tasks",'<path d="m4 6 2 2 3-3M12 7h8M4 13l2 2 3-3M12 14h8M4 20l2 1 3-3M12 20h8"/>'],
 ["الرصد","#roll",'<rect x="3.5" y="4" width="17" height="16" rx="2"/><path d="M3.5 9h17M9 9v11M14 9v11"/>'],
 ["نشاط هذا الأسبوع","#week",'<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M8 3v4M16 3v4M3.5 10h17M8 14h3M13 14h3"/>'],
 ["الإحصائيات","#stats",'<path d="M4 20V11M10 20V5M16 20v-8M22 20H2"/>'],
 ["القوالب","#admin-tpl",'<path d="M5 3h10l4 4v14H5zM15 3v5h4M8 12h8M8 16h8"/>'],
 ["التقارير والطباعة","#admin-print",'<path d="M7 8V3h10v5M6 17H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M7 14h10v7H7z"/>'],
 ["الإعدادات","#account",'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-1.8 1.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5v.2h-2.6v-.2a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1-1.8-1.8.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H6.3v-2.6h.2a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1 1.8-1.8.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.5v-.2H15v.2a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1 1.8 1.8-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.5 1h.2v2.6h-.2a1.7 1.7 0 0 0-1.5 1z"/>'],
 ["لوحة التحكم","#admin",'<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4M7 9h4M7 12h8"/>']
];
function sidebar(){
 const active=(location.hash||"#home").slice(1);
 return '<nav class="nv p4nav" aria-label="التنقل الرئيسي"><div class="p4brand"><span class="p4brandmark">ش</span><b>ملف شواهد الأداء الوظيفي</b><small>منصة المعلم الرقمية</small></div><div class="p4navlist">'+links.map(([t,h,d])=>'<a href="'+h+'" class="'+(active===h.slice(1)?'on':'')+'">'+icon(d)+'<span>'+t+'</span></a>').join('')+'</div><button class="theme-toggle p4theme" type="button" onclick="aprSet(\'m\',aprGet().m===\'dark\'?\'light\':\'dark\')">'+(aprGet().m==="dark"?"☀ الوضع النهاري":"☾ الوضع الليلي")+'</button><span class="sv" id="p4sv"></span></nav>';
}
function pctRing(p){
 const r=42,c=2*Math.PI*r,v=Math.max(0,Math.min(100,+p||0));
 return '<svg class="p4ring" viewBox="0 0 100 100" role="img" aria-label="اكتمال الملف '+v+'%"><circle cx="50" cy="50" r="'+r+'" class="track"/><circle cx="50" cy="50" r="'+r+'" class="value" stroke-dasharray="'+(c*v/100)+' '+c+'" transform="rotate(-90 50 50)"/><text x="50" y="56" text-anchor="middle">'+v+'%</text></svg>';
}
function dash(){
 const st=stats(),total=I.reduce((a,it)=>a+it.ev.length,0),done=st.ok+st.rdy,items=I.map(it=>({it,s:itState(it)}));
 const miss=items.filter(x=>x.s.pct<100).sort((a,b)=>a.s.pct-b.s.pct).slice(0,4);
 const domains=items.map(({it,s})=>'<a class="p4domain" href="#i'+it.n+'"><span class="p4dicon">'+icon('<path d="M4 7.5 12 3l8 4.5-8 4.5zM4 12l8 4.5 8-4.5M4 16.5 12 21l8-4.5"/>')+'</span><span class="p4dname"><b>'+esc0(it.name)+'</b><small>'+s.done+' من '+s.tot+' شواهد</small></span><span class="p4progress"><i style="width:'+s.pct+'%"></i></span><strong>'+s.pct+'%</strong><span class="p4arrow">‹</span></a>').join('');
 const task=typeof taskList==="function"?taskList().filter(x=>x.st!=="done").slice(0,4):[];
 const recent=[];try{I.forEach(it=>it.ev.forEach((e,j)=>(entries(it.n,j)||[]).forEach((en,k)=>{if(en&&(en.title||en.date||(en.att||[]).length))recent.push({it,e,en,j,k})})));recent.sort((a,b)=>String(b.en.date||"").localeCompare(String(a.en.date||"")));}catch(e){}
 const recentHtml=recent.slice(0,4).map(x=>'<a class="p4recent" href="#e'+x.it.n+'-'+x.j+'-'+x.k+'"><span class="p4recenticon">▤</span><span><b>'+esc0(x.en.title||x.e[0])+'</b><small>'+esc0(x.en.date||x.it.name)+'</small></span><i>‹</i></a>').join('')||'<p class="p4empty">ستظهر الشواهد هنا بعد إضافتها.</p>';
 const next=task.map(x=>'<a class="p4task" href="#e'+x.it.n+'-'+x.j+'-'+(x.k||0)+'"><span>'+ (x.st==="photo"?"▧":"✎")+'</span><b>'+esc0(x.nm)+'</b><small>البند '+x.it.n+'</small></a>').join('')||'<p class="p4empty">أحسنت، لا توجد مهام معلقة حالياً.</p>';
 return '<main class="p4dash"><header class="p4top"><div><small>لوحة متابعة ملف الإنجاز</small><h1>مرحباً، '+esc0(S.meta.tname||"بك")+'</h1><p>'+esc0(S.meta.sch||"تابع إنجاز شواهدك ومجالات أدائك من مكان واحد")+'</p></div><div class="p4topactions"><button onclick="quickEv()">＋ إضافة شاهد</button><button class="p4ghost" onclick="bellOpen()" aria-label="التنبيهات">♧</button></div></header><section class="p4summary"><div class="p4sumintro">'+pctRing(st.pct)+'<span><b>نسبة اكتمال الملف</b><small>'+done+' من '+total+' شاهداً مكتمل أو جاهز</small></span></div><div class="p4metric green"><b>'+st.ok+'</b><span>شواهد معتمدة</span></div><div class="p4metric blue"><b>'+st.rdy+'</b><span>شواهد جاهزة</span></div><div class="p4metric amber"><b>'+st.inc+'</b><span>تحتاج استكمال</span></div><div class="p4metric red"><b>'+st.rev+'</b><span>تحتاج مراجعة</span></div></section><section class="p4grid"><section class="p4panel p4domains"><div class="p4panelhead"><div><h2>ملخص بنود الأداء</h2><small>نسب الإنجاز الفعلية حسب بيانات ملفك</small></div><a href="#all">عرض الملف ←</a></div>'+domains+'</section><aside class="p4sidecol"><section class="p4panel"><div class="p4panelhead"><div><h2>النواقص المطلوبة</h2><small>الأولوية للأقل اكتمالاً</small></div><a href="#tasks">كل المهام ←</a></div>'+miss.map(x=>'<a class="p4missing" href="#i'+x.it.n+'"><b>'+x.it.n+'</b><span>'+esc0(x.it.name)+'</span><strong>'+x.s.pct+'%</strong></a>').join('')+'</section><section class="p4panel"><div class="p4panelhead"><div><h2>المهام القادمة</h2><small>تتحدث تلقائياً مع تقدمك</small></div><a href="#tasks">عرض الكل ←</a></div>'+next+'</section><section class="p4panel"><div class="p4panelhead"><div><h2>آخر الشواهد المضافة</h2><small>أحدث تقاريرك المسجلة</small></div><a href="#all">ملفي ←</a></div>'+recentHtml+'</section></aside></section><section class="p4quick"><a href="#all"><b>▤</b><span>ملفي وشواهدي</span><small>جميع البنود والتقارير</small></a><a href="#admin-tpl"><b>▧</b><span>القوالب</span><small>أغلفة ونماذج قابلة للتعديل</small></a><a href="#admin-print"><b>▤</b><span>التقارير والطباعة</span><small>معاينة وتصدير ملف الإنجاز</small></a><a href="#account"><b>⚙</b><span>إعدادات الحساب</span><small>البيانات والتفضيلات</small></a></section><details class="p4legacy"><summary>التفاصيل الكاملة وأدوات الملف المتقدمة</summary><div class="p4legacybody" id="p4legacybody"></div></details></main>';
}
const previousHome=home;
home=function(){return dash()};
const previousRender=render;
render=function(){
 const id=(location.hash.slice(1)||"home");
 if(id==="stats"&&typeof statsPage==="function"){
   document.body.classList.remove("isadm","apppg");
   document.querySelector("#app").innerHTML=sidebar()+G(statsPage());
   document.body.classList.add("p4desktop");return;
 }
 previousRender.apply(this,arguments);
 if(!isAppUI()&&!document.body.classList.contains("isadm")){
   const app=document.querySelector("#app");if(!app)return;
   document.body.classList.add("p4desktop");
   const old=app.querySelector(".nv");if(old)old.remove();
   app.insertAdjacentHTML("afterbegin",sidebar());
   const legacy=app.querySelector(".p4legacybody");
   if(legacy){legacy.innerHTML=G(previousHome());}
   const a=app.querySelector(".p4navlist a[href=\"#"+id+"\"]");if(a)a.classList.add("on");
 }else document.body.classList.remove("p4desktop");
};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>{try{render()}catch(e){}});
else {try{render()}catch(e){}}
})();