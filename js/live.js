/* v88: حياة في الواجهات: كتاب ينفتح في شاشة البداية، وأمثلة مرسومة، وصورة تنزل في صفحتها */
(function () {
  "use strict";
  var still = window.matchMedia && matchMedia("(prefers-reduced-motion:reduce)").matches;
  var esc1 = function (t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); };
  var ar = function (n) { return String(n).replace(/\d/g, function (c) { return "٠١٢٣٤٥٦٧٨٩"[c]; }); };
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, still ? 0 : ms); }); };
  var q = function (s, r) { return (r || document).querySelector(s); };

  /* ---------- رسومات الأمثلة ---------- */
  function kid(x, y, s, up, h) {
    return '<g transform="translate(' + x + " " + y + ") scale(" + (s || 1) + ')">' + (up ? '<path d="M9 16L17-10" stroke="#fff" stroke-width="7" stroke-linecap="round"/><circle cx="17" cy="-13" r="4" fill="#d9a679"/>' : "") + '<path d="M-14 40V20a14 11 0 0 1 28 0v20z" fill="#fff"/><path d="M0 11v14" stroke="#cdd6e2" stroke-width="1.5"/><circle r="9.5" fill="#d9a679"/><path d="M-10-1a10 10 0 0 1 20 0q-10-6-20 0" fill="' + (h || "#3a2b22") + '"/></g>';
  }
  function man(x, y, s) {
    return '<g transform="translate(' + x + " " + y + ") scale(" + (s || 1) + ')"><path d="M-16 44V22a16 12 0 0 1 32 0v22z" fill="#fff"/><path d="M0 13v16" stroke="#cdd6e2" stroke-width="1.5"/><path d="M-12 14Q-15-13 0-13T12 14L7 5H-7z" fill="#fffdf8" stroke="#d5dce6"/><circle cy="-1" r="8" fill="#d9a679"/><path d="M-9-5q9-6 18 0" stroke="#14233b" stroke-width="3" fill="none"/></g>';
  }
  function V(bg, s) { return '<svg viewBox="0 0 160 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="160" height="120" fill="' + bg + '"/>' + s + "</svg>"; }
  var rowsOf = function (x, y, w, n, g) { var o = "", i; for (i = 0; i < n; i++) o += '<path d="M' + x + " " + (y + i * g) + "h" + (w - (i % 3) * 9) + '" stroke="#b9c5d6" stroke-width="3" stroke-linecap="round"/>'; return o; };
  var P = {
    group: V("#8fc7bb", '<rect y="84" width="160" height="36" fill="#5f9f92"/><rect x="50" y="10" width="60" height="26" rx="2" fill="#24564b"/><path d="M58 19h30M58 27h20" stroke="#fff" stroke-width="2"/>' + kid(38, 58) + kid(80, 52, 1, 1, "#1f1a17") + kid(122, 58, 1, 0, "#4b382b") + '<ellipse cx="80" cy="99" rx="66" ry="14" fill="#c98f4d"/><rect x="52" y="92" width="22" height="9" fill="#fff" transform="rotate(-8 60 96)"/><rect x="88" y="91" width="22" height="9" fill="#e9b949" transform="rotate(7 98 96)"/>'),
    explain: V("#f0cf86", '<rect x="12" y="12" width="92" height="60" rx="3" fill="#24564b" stroke="#a9713a" stroke-width="4"/><path d="M26 30h48M26 42h62M26 54h34" stroke="#fff" stroke-width="3"/><path d="M106 62L90 46" stroke="#fff" stroke-width="7" stroke-linecap="round"/>' + kid(120, 48, 1.35) + kid(30, 96, .9) + kid(66, 98, .9, 1, "#1f1a17")),
    cup: V("#24467a", '<path d="M80 60L20 0h40zM80 60l60-60h-40z" fill="#2f568f"/><path d="M58 24h44v18a22 22 0 0 1-44 0z" fill="#e9b949"/><path d="M58 29H45q0 20 17 20M102 29h13q0 20-17 20" fill="none" stroke="#e9b949" stroke-width="5"/><path d="M75 62h10v14H75z" fill="#c9962b"/><rect x="60" y="76" width="40" height="11" rx="2" fill="#fff"/><path d="M80 31l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill="#fff"/><g fill="#ff8d6b"><rect x="24" y="38" width="6" height="6" transform="rotate(20 27 41)"/><rect x="128" y="66" width="7" height="7" transform="rotate(40 131 69)"/><rect x="36" y="82" width="5" height="5"/></g><g fill="#8fc7bb"><circle cx="132" cy="30" r="4"/><circle cx="20" cy="70" r="4"/></g>'),
    cert: V("#c96f4f", '<rect x="22" y="16" width="116" height="84" rx="3" fill="#fffdf8"/><rect x="29" y="23" width="102" height="70" fill="none" stroke="#e9b949" stroke-width="2.5"/><rect x="56" y="33" width="48" height="6" rx="3" fill="#14233b"/><path d="M44 50h72M52 59h56" stroke="#b9c5d6" stroke-width="3" stroke-linecap="round"/><path d="M73 84l-5 22 12-7 12 7-5-22z" fill="#1f6b5c"/><circle cx="80" cy="80" r="13" fill="#e9b949"/><circle cx="80" cy="80" r="8" fill="#fff3cf"/>'),
    board: V("#7db0d8", '<rect x="26" y="14" width="108" height="74" rx="6" fill="#14233b"/><rect x="32" y="20" width="96" height="62" rx="2" fill="#fff"/><rect x="40" y="52" width="12" height="22" fill="#1f6b5c"/><rect x="58" y="40" width="12" height="34" fill="#e9b949"/><rect x="76" y="30" width="12" height="44" fill="#c96f4f"/><path d="M98 36h22M98 46h16" stroke="#b9c5d6" stroke-width="3"/><path d="M80 88v16M56 107h48" stroke="#14233b" stroke-width="6" stroke-linecap="round"/>'),
    lap: V("#9fb6e0", '<rect x="34" y="22" width="92" height="62" rx="5" fill="#14233b"/><rect x="40" y="28" width="80" height="50" fill="#fff"/><rect x="40" y="28" width="80" height="11" fill="#1f6b5c"/><path d="M40 51h80M40 63h80M66 39v39M93 39v39" stroke="#b9c5d6" stroke-width="2"/><rect x="68" y="53" width="24" height="9" fill="#e9b949"/><path d="M20 86h120l-9 11H29z" fill="#e6ebf3"/>'),
    wall: V("#e8b8a0", '<rect x="14" y="12" width="132" height="86" rx="3" fill="#2f6f9f" stroke="#fff" stroke-width="4"/>' + [[26, 24, "#fff"], [62, 20, "#e9b949"], [102, 25, "#fff"], [30, 61, "#8fc7bb"], [68, 59, "#fff"], [104, 62, "#e9b949"]].map(function (a, i) { return '<g transform="rotate(' + (i % 2 ? 4 : -5) + " " + (a[0] + 14) + " " + (a[1] + 12) + ')"><rect x="' + a[0] + '" y="' + a[1] + '" width="29" height="25" fill="' + a[2] + '"/><path d="M' + (a[0] + 6) + " " + (a[1] + 10) + "h17M" + (a[0] + 6) + " " + (a[1] + 17) + 'h11" stroke="#14233b88" stroke-width="2"/></g>'; }).join("")),
    sheet: V("#6ea796", '<g transform="rotate(-4 80 60)"><rect x="38" y="8" width="84" height="108" rx="2" fill="#fffdf8"/><rect x="46" y="17" width="68" height="11" fill="#14233b"/><path d="M46 40h68M46 52h68M46 64h68M46 76h68M46 88h68M46 100h68M66 28v72M92 28v72M46 28v72M114 28v72" stroke="#b9c5d6" stroke-width="1.6"/><path d="M53 46l3 3 5-6M53 58l3 3 5-6M53 82l3 3 5-6" fill="none" stroke="#1f6b5c" stroke-width="2.6"/></g>'),
    plan: V("#d99a6c", '<g transform="rotate(3 80 60)"><rect x="24" y="18" width="112" height="86" rx="4" fill="#fffdf8"/><path d="M24 22a4 4 0 0 1 4-4h104a4 4 0 0 1 4 4v15H24z" fill="#1f6b5c"/><path d="M46 11v14M114 11v14" stroke="#14233b" stroke-width="5" stroke-linecap="round"/>' + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (i) { return '<rect x="' + (33 + i % 5 * 20) + '" y="' + (48 + (i / 5 | 0) * 25) + '" width="15" height="17" rx="2" fill="' + (i === 2 || i === 6 ? "#e9b949" : "#dfe6ef") + '"/>'; }).join("") + "</g>"),
    paper: V("#8c7bb5", '<g transform="rotate(5 80 60)"><rect x="40" y="8" width="80" height="108" rx="2" fill="#fffdf8"/><rect x="58" y="17" width="44" height="6" rx="3" fill="#14233b"/>' + rowsOf(56, 38, 52, 6, 12) + '<g fill="none" stroke="#c96f4f" stroke-width="2.4"><circle cx="49" cy="38" r="3"/><circle cx="49" cy="62" r="3"/><circle cx="49" cy="86" r="3"/></g></g><path d="M118 104l22-46 8 4-22 46-10 7z" fill="#e9b949"/><path d="M118 104l8 4-10 7z" fill="#14233b"/>'),
    chat: V("#a7cfc0", '<rect x="52" y="4" width="56" height="112" rx="9" fill="#14233b"/><rect x="57" y="14" width="46" height="90" rx="3" fill="#f4f1ea"/><rect x="62" y="22" width="31" height="16" rx="5" fill="#fff"/><rect x="69" y="43" width="29" height="22" rx="5" fill="#bfe5c9"/><rect x="62" y="70" width="25" height="13" rx="5" fill="#fff"/><path d="M67 28h20M67 33h13M74 50h19M74 56h14M67 77h14" stroke="#8b98ab" stroke-width="2"/>'),
    meet: V("#c9b28c", '<rect x="18" y="10" width="124" height="34" rx="2" fill="#efe5d2"/>' + man(34, 54, .95) + man(80, 48, 1) + man(126, 54, .95) + '<ellipse cx="80" cy="100" rx="70" ry="15" fill="#7a5233"/><rect x="42" y="92" width="22" height="9" fill="#fff"/><rect x="96" y="92" width="22" height="9" fill="#fff"/>'),
    line: V("#a9d3ea", '<circle cx="132" cy="22" r="11" fill="#ffe08a"/><rect y="74" width="160" height="46" fill="#d9c49a"/><rect x="18" y="26" width="92" height="50" fill="#f6efe0"/><path d="M28 36h12v12H28zM50 36h12v12H50zM72 36h12v12H72zM92 36h12v12H92z" fill="#8fb6cc"/>' + [18, 43, 68, 93, 118, 143].map(function (x, i) { return kid(x, 76, .82, 0, i % 2 ? "#1f1a17" : "#4b382b"); }).join("")),
    mic: V("#1f6b5c", '<circle cx="118" cy="40" r="26" fill="#2a8371"/><path d="M118 28a18 18 0 0 1 0 25M127 20a29 29 0 0 1 0 41" fill="none" stroke="#e9b949" stroke-width="4" stroke-linecap="round"/>' + kid(62, 44, 1.55, 0, "#1f1a17") + '<rect x="90" y="52" width="13" height="20" rx="6.5" fill="#14233b"/><path d="M96 72v48" stroke="#14233b" stroke-width="4"/>'),
    fest: V("#17705a", '<path d="M0 8q40 22 80 4t80 0" fill="none" stroke="#fff" stroke-width="2"/>' + [12, 36, 60, 84, 108, 132].map(function (x, i) { return '<path d="M' + x + " " + [13, 19, 18, 12, 9, 10][i] + 'l14 1-7 15z" fill="' + (i % 2 ? "#fff" : "#e9b949") + '"/>'; }).join("") + '<path d="M80 100V58" stroke="#b98a52" stroke-width="6"/><path d="M80 58q-8-20-30-10 17 0 30 10zM80 58q8-20 30-10-17 0-30 10zM80 58q-22-2-26 18 10-14 26-18zM80 58q22-2 26 18-10-14-26-18zM80 58q-5-16 0-22 5 6 0 22z" fill="#7cc08a"/>' + kid(26, 78, 1) + kid(134, 78, 1, 0, "#1f1a17")),
    model: V("#f2d9a8", '<rect y="88" width="160" height="32" fill="#a9713a"/><circle cx="80" cy="50" r="17" fill="#e9b949"/><ellipse cx="80" cy="50" rx="58" ry="20" fill="none" stroke="#14233b" stroke-width="2"/><ellipse cx="80" cy="50" rx="36" ry="33" fill="none" stroke="#14233b" stroke-width="2"/><circle cx="132" cy="42" r="8" fill="#2f6f9f"/><circle cx="30" cy="60" r="6" fill="#c96f4f"/><circle cx="104" cy="75" r="7" fill="#1f6b5c"/><path d="M80 83v10" stroke="#14233b" stroke-width="4"/><rect x="58" y="92" width="44" height="9" rx="2" fill="#fffdf8"/>')
  };
  var EX = {
    duty: [["sheet", "سجل الدوام"], ["plan", "سجل الانتظار"], ["line", "الإشراف اليومي"]],
    nat: [["mic", "إذاعة وطنية"], ["fest", "اليوم الوطني"], ["line", "الطابور ورفع العلم"]],
    pro: [["cert", "شهادة دورة"], ["meet", "اجتماع معلمين"], ["board", "ورشة عمل"]],
    par: [["chat", "رسالة لولي الأمر"], ["sheet", "سجل التواصل"], ["meet", "اجتماع أولياء الأمور"]],
    st1: [["group", "طلاب في مجموعات"], ["explain", "طالب يشرح لزملائه"], ["cup", "مسابقة"]],
    st2: [["explain", "طالب يشرح لزملائه"], ["cup", "مسابقة"], ["group", "طلاب في مجموعات"]],
    plan: [["plan", "توزيع المنهج"], ["sheet", "تحضير درس"]],
    tech: [["board", "السبورة الذكية"], ["lap", "منصة مدرستي"], ["model", "وسيلة تعليمية"]],
    mot: [["cup", "تكريم الطلاب"], ["wall", "لوحة تعزيز"], ["cert", "شهادة شكر"]],
    fol: [["wall", "قوانين الفصل"], ["sheet", "كشف المتابعة"], ["group", "مشاركة الطلاب"]],
    grd: [["sheet", "صورة الكشف"], ["lap", "ملف Excel"], ["paper", "ملف PDF"]],
    tst: [["paper", "اختبار تشخيصي"], ["sheet", "ورقة عمل"], ["explain", "تلاوة شفهية"]],
    prj: [["model", "مشروع طالب"], ["wall", "أعمال الطلاب"], ["paper", "مهمة أدائية"]]
  };
  var BYN = { 1: "duty", 2: "pro", 3: "par", 4: "st1", 5: "mot", 6: "plan", 7: "tech", 8: "mot", 9: "fol", 10: "grd", 11: "tst" };

  var L = window.LIVE = {};
  /* الصور المتحركة داخل مربع الإضافة */
  L.fan = function (id, n) {
    var e = EX[id] || EX[BYN[n]]; if (!e) return "";
    return '<span class="v88f" aria-hidden="true">' + e.map(function (x, i) { return '<span class="p' + i + '">' + P[x[0]] + "<em>" + x[1] + "</em></span>"; }).join("") + "</span>";
  };
  setInterval(function () {
    if (still || document.hidden) return; var f = q(".v88f"); if (!f) return; var k = f.children, n = k.length;
    [].forEach.call(k, function (c) { c.className = "p" + ((+c.className.slice(1) + n - 1) % n); });
  }, 1900);
  /* شريط التقدم: قطعة لكل صفحة */
  L.seg = function (n, t) { var o = "", i; for (i = 0; i < t; i++) o += '<i class="' + (i < n ? "y" : i === n ? "n" : "") + '" style="--i:' + i + '"></i>'; return '<span class="v88s" aria-hidden="true">' + o + "</span>"; };

  /* ---------- شاشة البداية ---------- */
  L.start = function (P0, cn, cj, cs) {
    var full = P0.n >= P0.t, pics = []; try { pics = window.Q58.pix() || []; } catch (e) {}
    var dm = pics.map(function (u) { return '<img src="' + esc1(u) + '" alt="">'; }).concat([P.group, P.cert, P.cup]).slice(0, 3);
    var leaf = dm.map(function (h, i) {
      return '<div class="v88l" style="--i:' + (i + 1) + '"><div class="v88p"><div class="v88h" style="--r:' + [-4, 3, -2][i] + 'deg">' + h + "</div>" + [82, 70, 76, 48].map(function (l, j) { return '<i style="top:' + (62 + j * 7) + "%;--l:" + l + "%;--t:" + (.75 + j * .13) + 's"></i>'; }).join("") + '<div class="v88k">✓</div></div><div class="v88p k"></div></div>';
    }).reverse().join("");
    setTimeout(play, 0);
    return '<div class="q6dh v88d"><div class="v88t"><h1>ملفك<br><em>ينتظرك</em></h1><div class="v88n"><b>' + ar(P0.n ? P0.n : P0.t) + "</b>" + (full ? "كل صفحاتك جاهزة" : P0.n ? "من " + ar(P0.t) + " صفحة جاهزة" : "صفحة تنتظر صورك") + "</div></div>"
      + '<div class="v88g" aria-hidden="true"><div class="v88i"><div class="v88w"><div class="v88b"><div class="v88e"></div>' + leaf
      + '<div class="v88l cov" style="--i:0"><div class="v88p"><b>ملف الأداء<br>الوظيفي</b><em>' + esc1(cn) + "</em><small>" + esc1(cj) + "</small><small>" + esc1(cs) + '</small></div><div class="v88p k"></div></div></div></div></div></div>'
      + L.seg(P0.n, P0.t) + '<p class="v88x">' + (full ? "ملفك مكتمل، راجعه واطبعه" : P0.next ? (P0.n ? "التالي: " : "ابدأ بـ: ") + "<b>" + esc1(P0.next) + "</b>" : "والباقي تركته فاضي") + "</p></div>";
  };
  var run = 0, ro = null;
  async function play() {
    var me = ++run, g = q(".v88g"); if (!g) return; var b = q(".v88b", g), cov = q(".cov", g), lv = [].slice.call(g.querySelectorAll(".v88l:not(.cov)")).reverse();
    var ok = function () { return me === run && g.isConnected; };
    var fit = function () { if (g.clientHeight) b.style.setProperty("--w", Math.max(60, Math.min(g.clientWidth / 2.12, g.clientHeight / 1.56, 400)) + "px"); };
    if (ro) ro.disconnect(); fit(); if (window.ResizeObserver) { ro = new ResizeObserver(fit); ro.observe(g); }
    if (still) { b.classList.add("open"); cov.classList.add("on"); lv[0].firstChild.classList.add("in"); return; }
    var shut = function () { b.classList.remove("open"); cov.classList.remove("on"); lv.forEach(function (l) { l.classList.remove("on"); }); };
    await wait(1500);
    while (ok()) {
      if (document.hidden) { await wait(1000); continue; }
      b.classList.add("open"); cov.classList.add("on"); await wait(950);
      for (var i = 0; i < 3; i++) { if (!ok()) return; lv[i].firstChild.classList.add("in"); await wait(2250); if (!ok()) return; if (i < 2) { lv[i].classList.add("on"); await wait(750); } }
      if (!ok()) return; lv[1].classList.remove("on"); await wait(130); lv[0].classList.remove("on"); await wait(130);
      if (!ok()) return; shut(); await wait(1100); lv.forEach(function (l) { l.firstChild.classList.remove("in"); }); await wait(2400);
    }
  }
  addEventListener("pointermove", function (e) { var t = q(".v88i"); if (t && !still) t.style.transform = "rotateY(" + (e.clientX / innerWidth - .5) * 30 + "deg) rotateX(" + (.5 - e.clientY / innerHeight) * 16 + "deg)"; }, { passive: true });
  /* الدخول جوّا الكتاب ثم فتح الصفحة */
  L.dive = async function (go) {
    var d = q(".q6d.v88"); if (!d || d.classList.contains("dive")) return d ? undefined : go(); run++;
    var b = q(".v88b", d), c = q(".cov", d); if (b) b.classList.add("open"); if (c) c.classList.add("on");
    d.classList.add("dive"); await wait(560); try { await go(); } finally { d.classList.remove("dive"); }
  };

  /* ---------- الصورة تنزل في الصفحة ---------- */
  L.land = function () {
    if (still) return;
    setTimeout(function () {
      var p = q(".q6p"); if (!p || !q(".q6i img", p)) return; p.classList.remove("v88in"); p.classList.add("land");
      var k = 0; [].forEach.call(p.querySelectorAll(".q6t p"), function (x) {
        if (x.children.length) return; var w = x.textContent.split(" "); x.textContent = "";
        w.forEach(function (t, i) { var s = document.createElement("span"); s.className = "v88o"; s.style.animationDelay = Math.min(800 + k++ * 45, 2600) + "ms"; s.textContent = t + (i < w.length - 1 ? " " : ""); x.appendChild(s); });
      });
      if (navigator.vibrate) try { navigator.vibrate(25); } catch (e) {}
      setTimeout(function () { if (p.isConnected) balls(q(".q6i", p), [].slice.call(document.querySelectorAll(".q6h .v88s .y")).pop()); }, 1500);
    }, 90);
  };
  function balls(from, to) {
    if (still || !from || !from.animate) return; var a = from.getBoundingClientRect(), t = to ? to.getBoundingClientRect() : null, x = a.left + a.width / 2, y = a.top + a.height / 2;
    for (var i = 0; i < 12; i++) (function (i) {
      var b = document.createElement("i"), n = i / 12 * 6.28, r = 80 + i % 3 * 32, X = x + Math.cos(n) * r, Y = y + Math.sin(n) * r; b.className = "v88z"; document.body.appendChild(b);
      b.animate([{ transform: "translate(" + x + "px," + y + "px) scale(.2)" }, { transform: "translate(" + X + "px," + Y + "px) scale(1.3)", offset: .4, easing: "cubic-bezier(.6,0,.9,.6)" }, t ? { transform: "translate(" + (t.left + t.width / 2 - 6) + "px," + (t.top - 3) + "px) scale(.5)" } : { transform: "translate(" + X + "px," + (Y + 190) + "px) scale(.5)", opacity: 0 }], { duration: 850 + i * 35, easing: "ease-out", fill: "both" }).onfinish = function () { b.remove(); };
    })(i);
  }
  /* تقليب الصفحة عند التنقل، واحتفال «ملفك جاهز» */
  addEventListener("hashchange", function () {
    if (!/^#quick/.test(location.hash) || still) return;
    setTimeout(function () {
      var p = q(".q6p"); if (p && !p.classList.contains("land")) p.classList.add("v88in");
      if (location.hash === "#quick-done") balls(q(".q7dn .q6y"));
    }, 30);
  });
})();
