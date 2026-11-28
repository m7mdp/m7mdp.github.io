/* رابط تثبيت إضافة الاستيراد في لوحة المعلم. لا يمنح أي موقع خارجي صلاحيات. */
(function () {
  "use strict";
  var GUIDE = "https://github.com/m7mdp/m7mdp.github.io/tree/main/extension/portfolio-import";
  var ARCHIVE = "https://github.com/m7mdp/m7mdp.github.io/archive/refs/heads/main.zip";
  function openGuide() {
    var old = document.getElementById("platform-link-modal"); if (old) old.remove();
    var d = document.createElement("div"); d.id = "platform-link-modal";
    d.innerHTML = '<div class="pl-card" role="dialog" aria-modal="true" aria-label="ربط المنصات"><button class="pl-x" aria-label="إغلاق">×</button><h2>ربط المنصات</h2><p>تعمل الإضافة في Chrome وEdge للاستيراد من <b>ملفات التصدير التي تختارها أنت</b>. لا تحفظ كلمات المرور أو ملفات تعريف الارتباط أو رموز الجلسة.</p><ol><li>نزّل الحزمة وافتحها بعد فك الضغط.</li><li>في Chrome افتح <code>chrome://extensions</code>، أو في Edge افتح <code>edge://extensions</code>.</li><li>فعّل «وضع المطوّر»، واختر «تحميل بدون حزمة»، ثم اختر مجلد <code>extension/portfolio-import</code>.</li><li>سجّل دخولك إلى ملف الإنجاز، وافتح الإضافة واختر ملف تصدير من مدرستي أو تحضيري.</li></ol><p class="pl-warn">لا توجد قراءة مباشرة لصفحات مدرستي أو تحضيري في الإصدار الحالي؛ يظل الاستيراد قائمًا على ملف تصدير تختاره بنفسك.</p><div class="bar"><a class="b pri" href="' + ARCHIVE + '" target="_blank" rel="noopener">تنزيل الحزمة</a><a class="b" href="' + GUIDE + '" target="_blank" rel="noopener">دليل التثبيت والاختبار</a></div></div>';
    d.querySelector(".pl-x").onclick = function () { d.remove(); }; d.onclick = function (e) { if (e.target === d) d.remove(); }; document.body.appendChild(d);
  }
  function add() {
    var bar = document.getElementById("cbar"); if (!bar || document.getElementById("platform-link-open")) return;
    var b = document.createElement("button"); b.id = "platform-link-open"; b.type = "button"; b.textContent = "🔗 ربط المنصات"; b.title = "تثبيت إضافة الاستيراد"; b.onclick = openGuide; bar.insertBefore(b, bar.firstChild);
  }
  new MutationObserver(add).observe(document.documentElement, { childList: true, subtree: true }); add();
  var s = document.createElement("style"); s.textContent = '#platform-link-modal{position:fixed;inset:0;z-index:100;background:#0008;display:flex;align-items:center;justify-content:center;padding:12px}#platform-link-modal .pl-card{position:relative;width:min(610px,96vw);max-height:90vh;overflow:auto;background:#fff;color:#12302f;border-radius:16px;padding:20px;box-shadow:0 12px 40px #0006;line-height:1.8}#platform-link-modal h2{margin:0 0 8px;color:#0f5f58}#platform-link-modal code{direction:ltr;display:inline-block;background:#edf3f3;padding:1px 5px;border-radius:4px}#platform-link-modal .pl-x{position:absolute;top:8px;left:8px;border:0;background:transparent;color:#45636a;font-size:28px;padding:0 8px}#platform-link-modal .pl-warn{background:#fff7e8;border:1px solid #efd39b;border-radius:8px;padding:8px 10px;font-size:.9em}#cbar #platform-link-open{background:#0f5f58;color:#fff;border-color:#0f5f58}'; document.head.appendChild(s);
}());

