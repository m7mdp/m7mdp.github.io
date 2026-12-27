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
    if (still || document.hidden || document.documentElement.classList.contains("iosapp")) return; var f = q(".v88f"); if (!f) return; var k = f.children, n = k.length;
    [].forEach.call(k, function (c) { c.className = "p" + ((+c.className.slice(1) + n - 1) % n); });
  }, 1900);
  /* شريط التقدم: قطعة لكل صفحة */
  L.seg = function (n, t) { var o = "", i; for (i = 0; i < t; i++) o += '<i class="' + (i < n ? "y" : i === n ? "n" : "") + '" style="--i:' + i + '"></i>'; return '<span class="v88s" aria-hidden="true">' + o + "</span>"; };

  /* ---------- شاشة البداية ---------- */
  L.start = function (P0, cn, cj, cs) {
    var full = P0.n >= P0.t;
    setTimeout(play, 0);
    return '<div class="q6dh v88d"><div class="v88t"><h1>ملفك<br><em>ينتظرك</em></h1><div class="v88n"><b>' + ar(P0.n ? P0.n : P0.t) + "</b>" + (full ? "كل صفحاتك جاهزة" : P0.n ? "من " + ar(P0.t) + " صفحة جاهزة" : "صفحة، وكل صفحة بصورة") + "</div></div>"
      + '<div class="v88g" aria-hidden="true" data-n="' + esc1(cn) + '" data-j="' + esc1(cj) + '" data-s="' + esc1(cs) + '"><canvas class="v92c"></canvas></div>'
      + L.seg(P0.n, P0.t) + '<p class="v88x">' + (full ? "ملفك مكتمل، راجعه واطبعه" : P0.next ? (P0.n ? "التالي: " : (P0.hi ? "أهلاً " + esc1(P0.hi) + "، " : "") + "ابدأ بـ: ") + "<b>" + esc1(P0.next) + "</b>" : "والباقي تركته فاضي") + "</p></div>";
  };
  /* ---------- الكتاب (v92): ورق ينحني، وعنوان البند، وصورة تنزل كاملة، وختم ---------- */
  var SP0 = [["cert", "البند ٢", "شهادة دورة"], ["group", "البند ٤", "استراتيجية تدريس"], ["cup", "البند ٨", "البيئة التعليمية"]];
  /* صفحات الكتاب: الأولى هي صفحة المعلم الجاية، ولكل صفحة رسمة مختلفة */
  function spreads() {
    var L0 = []; try { L0 = window.Q58.book() || []; } catch (e) {} var used = {};
    var o = L0.map(function (b) { var ex = b.id === "rem" ? [["sheet"], ["paper"]] : EX[b.id] || EX[BYN[b.n]] || [["cert"]], a = ex.filter(function (x) { return !used[x[0]]; })[0] || ex[0]; if (!b.u) used[a[0]] = 1; return [a[0], b.next ? "صفحتك الجاية" : "البند " + ar(b.n), b.t, b.u]; });
    for (var i = 0; o.length < 3; i++) o.push(SP0[i]); return o;
  }
  function cl(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function io(x) { x = cl(x); return x * x * (3 - 2 * x); }
  function back(x) { x = cl(x) - 1; return 1 + 2.4 * x * x * x + 1.4 * x * x; }
  function svgImg(s) { var i = new Image(); i.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480" ')); return i; }
  function Book(g, cv, SP, txt) {
    var TW = 400, TH = 544, x = cv.getContext("2d"), pg = [], w = 100, W = 0, H = 0, dpr = 1, OX = 17, OY = 60;
    var FN = "MohanadH,Tajawal,sans-serif", imgs = SP.map(function (s, i) { if (s[3]) { var m = new Image(); m.src = s[3]; return m; } return svgImg(P[s[0]]); });
    var tex = function () { var c = document.createElement("canvas"); c.width = TW; c.height = TH; return c; };
    var rr = function (c, X, Y, a, b, r) { c.beginPath(); c.moveTo(X + r, Y); c.arcTo(X + a, Y, X + a, Y + b, r); c.arcTo(X + a, Y + b, X, Y + b, r); c.arcTo(X, Y + b, X, Y, r); c.arcTo(X, Y, X + a, Y, r); c.closePath(); };
    var fitT = function (c, t, s, max, wt) { do { c.font = wt + " " + s + "px " + FN; s -= 2; } while (s > 16 && c.measureText(t).width > max); };
    var paper = function (c, col) { c.fillStyle = col; c.fillRect(0, 0, TW, TH); };
    /* الغلاف */
    var cov = tex(), covB = tex(), plain = tex(), fr = [tex(), tex(), tex()], bk = [tex(), tex(), tex()];
    function drawCover() {
      var c = cov.getContext("2d"), gr = c.createLinearGradient(0, 0, TW, TH); gr.addColorStop(0, "#26796a"); gr.addColorStop(1, "#185a4d"); c.fillStyle = gr; c.fillRect(0, 0, TW, TH);
      c.fillStyle = "#e9b949"; c.fillRect(TW - 26, 0, 26, TH); c.fillStyle = "#0002"; c.fillRect(TW - 32, 0, 6, TH);
      c.strokeStyle = "#e9b94966"; c.lineWidth = 2.5; rr(c, 20, 20, TW - 72, TH - 40, 10); c.stroke();
      c.textAlign = "center"; c.direction = "rtl"; var m = (TW - 32) / 2; c.fillStyle = "#fff"; c.font = "800 54px " + FN; c.fillText("ملف الأداء", m, 190); c.fillText("الوظيفي", m, 258);
      c.fillStyle = "#e9b949"; fitT(c, txt[0], 42, 290, 800); c.fillText(txt[0], m, 335); c.fillStyle = "#d3e5df"; [txt[1], txt[2]].filter(Boolean).forEach(function (t, i) { fitT(c, t, 29, 290, 400); c.fillText(t, m, 385 + i * 40); });
      c = plain.getContext("2d"); paper(c, "#fbf7ec");
    }
    /* الصفحة اليمنى: عنوان البند وخط ذهبي ينرسم */
    function drawTitle(cn, i, k, dark) {
      var c = cn.getContext("2d"), a = io(k * 1.6), b = io(k * 1.5 - .5); paper(c, dark ? "#195649" : "#f3eddd");
      c.strokeStyle = dark ? "#e9b94955" : "#d9cba6"; c.lineWidth = 2.5; rr(c, 30, 30, TW - 60, TH - 60, 8); c.stroke();
      c.textAlign = "center"; c.direction = "rtl"; c.globalAlpha = a; c.fillStyle = dark ? "#e9b949" : "#a57816"; c.font = "800 34px " + FN; c.fillText(SP[i][1], TW / 2, 215 + (1 - a) * 18);
      c.fillStyle = dark ? "#fff" : "#1f6b5c"; c.font = "800 54px " + FN;
      /* العنوان الطويل على سطرين */
      var ws = SP[i][2].split(" "), ln = [SP[i][2]], j, best = 1e9; if (c.measureText(ln[0]).width > TW - 90) for (j = 1; j < ws.length; j++) { var p1 = ws.slice(0, j).join(" "), p2 = ws.slice(j).join(" "), m = Math.max(c.measureText(p1).width, c.measureText(p2).width); if (m < best) { best = m; ln = [p1, p2]; } }
      fitT(c, ln.length > 1 && c.measureText(ln[1]).width > c.measureText(ln[0]).width ? ln[1] : ln[0], 54, TW - 80, 800); ln.forEach(function (t, n) { c.fillText(t, TW / 2, 285 + n * 64 + (1 - a) * 18); }); c.globalAlpha = 1; var ly = 268 + ln.length * 64;
      if (b > 0) { c.strokeStyle = "#e9b949"; c.lineWidth = 6; c.lineCap = "round"; c.beginPath(); c.moveTo(TW / 2 + 90, ly); c.lineTo(TW / 2 + 90 - 180 * b, ly); c.stroke(); }
    }
    /* الصفحة اليسرى */
    var R = [-.05, .045, -.035], PX = 44, PY = 54, PW = 312, PH = 234;
    function photo(c, i, a, b) { c.fillStyle = "#fff"; c.fillRect(-a / 2 - 9, -b / 2 - 9, a + 18, b + 18); var m = imgs[i]; if (m.complete && m.naturalWidth) { var s = Math.max(a / m.naturalWidth, b / m.naturalHeight), q1 = a / s, q2 = b / s; c.drawImage(m, (m.naturalWidth - q1) / 2, (m.naturalHeight - q2) / 2, q1, q2, -a / 2, -b / 2, a, b); } }
    function drawPage(i, s) {
      var c = fr[i].getContext("2d"), j; paper(c, "#fffdf8"); c.setLineDash([10, 8]); c.strokeStyle = "#c99a35"; c.lineWidth = 2.5; c.fillStyle = "#fdf5e0"; rr(c, PX, PY, PW, PH, 8); c.fill(); c.stroke(); c.setLineDash([]);
      if (s.ph >= 1) { c.save(); c.translate(TW / 2, PY + PH / 2); c.rotate(R[i]); c.shadowColor = "#14233b55"; c.shadowBlur = 14; c.shadowOffsetY = 6; c.fillStyle = "#fff"; c.fillRect(-PW / 2 - 9, -PH / 2 - 9, PW + 18, PH + 18); c.shadowColor = "transparent"; photo(c, i, PW, PH); c.restore(); }
      c.strokeStyle = "#b9c5d6"; c.lineWidth = 13; c.lineCap = "round"; [312, 262, 288, 180].forEach(function (l, n) { var k = io(s.ln * 2.2 - n * .4); if (k > 0) { c.beginPath(); c.moveTo(TW - 50, 350 + n * 38); c.lineTo(TW - 50 - (l - 14) * k, 350 + n * 38); c.stroke(); } });
      if (s.st > 0) { var z = s.st < 1 ? 1 + (1 - s.st) * (1 - s.st) * 1.9 : 1; c.save(); c.globalAlpha = cl(s.st * 2); c.translate(92, 446); c.rotate(-.2); c.scale(z, z); c.fillStyle = "#1f6b5c"; c.beginPath(); for (j = 0; j < 36; j++) { var a = j / 36 * 6.2832, q3 = j % 2 ? 43 : 48; c.lineTo(Math.cos(a) * q3, Math.sin(a) * q3); } c.fill(); c.strokeStyle = "#e9b949"; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 35, 0, 7); c.stroke(); c.strokeStyle = "#fff"; c.lineWidth = 8; c.lineJoin = "round"; c.beginPath(); c.moveTo(-15, 1); c.lineTo(-4, 13); c.lineTo(17, -13); c.stroke(); c.restore(); }
    }
    /* إسقاط ثلاثي الأبعاد: المحور x من الكعب، y للأسفل، z نحو العين */
    var A = { rx: 0, ry: 0, rz: 0, sx: 0, dy: 0 };
    function pr(X, Y, Z) {
      X += A.sx; var a = X * A.cy + Z * A.syy, c = -X * A.syy + Z * A.cy, b = Y * A.cx - c * A.sxx; c = Y * A.sxx + c * A.cx;
      var s = 5.6 * w / (5.6 * w - c), e = a * s, f = b * s; return [W / 2 + e * A.cz - f * A.szz, H / 2 + A.dy + e * A.szz + f * A.cz];
    }
    function poly(p, col) { x.fillStyle = col; x.beginPath(); p.forEach(function (q) { x.lineTo(q[0], q[1]); }); x.closePath(); x.fill(); }
    /* ورقة: th من 0 (يسار) إلى 1 (يمين)، وتنحني وهي تلف */
    function leaf(F, B, th, bend, z0, big) {
      var N = th <= 0 || th >= 1 ? 6 : Math.round(Math.max(24, Math.min(90, w / (F === B ? 7 : 4)))), ds = w * (big || 1) / N, hh = w * .68 * (big || 1), X = 0, Z = z0, i, S = [], base = th * Math.PI, lift = Math.sin(base) * bend;
      for (i = 0; i < N; i++) {
        var u = (i + .5) / N, f = base - lift * (u - .15) * 1.5; f = f < 0 ? 0 : f > Math.PI ? Math.PI : f; var X2 = X - Math.cos(f) * ds, Z2 = Z + Math.sin(f) * ds;
        S.push([X, Z, X2, Z2, i, f]); X = X2; Z = Z2;
      }
      /* القص على حدود الورقة يخلي أطرافها ناعمة */
      x.save(); x.beginPath(); S.forEach(function (s) {
        var a = pr(s[0], -hh, s[1]), b = pr(s[2], -hh, s[3]), c = pr(s[2], hh, s[3]), d = pr(s[0], hh, s[1]), Q = b[0] > a[0] ? [a, b, c, d] : [b, a, d, c];
        Q.forEach(function (q, i) { if (i) x.lineTo(q[0], q[1]); else x.moveTo(q[0], q[1]); }); x.closePath();
      }); x.clip();
      S.forEach(function (s) {
        var a = pr(s[0], -hh, s[1]), b = pr(s[2], -hh, s[3]), c = pr(s[0], hh, s[1]), d = pr(s[2], hh, s[3]), front = b[0] < a[0], T = front ? F : B, sw = TW / N, u;
        var l = front ? b : a, r = front ? a : b, lb = front ? d : c, rb = front ? c : d, wd = r[0] - l[0]; if (wd < .05) return; u = front ? TW - (s[4] + 1) * sw : s[4] * sw;
        var dh = Math.abs((rb[1] - lb[1]) - (r[1] - l[1])), ov = (.9 + Math.abs(rb[0] - lb[0] - wd)) * sw / wd, ky = 1 + (dh + .8) / (lb[1] - l[1]); x.save(); x.transform(wd / sw, (r[1] - l[1]) / sw, (lb[0] - l[0]) / TH, (lb[1] - l[1]) / TH, l[0], l[1]);
        var sr = Math.min(sw + ov, TW - u); x.drawImage(T, u, 0, sr, TH, 0, 0, sr, TH * ky);
        var k = Math.sin(s[5]), sh = front ? k * .34 : k * .2; if (sh > .01) { x.fillStyle = "rgba(20,28,45," + sh.toFixed(3) + ")"; x.fillRect(0, 0, sw + ov, TH * ky); }
        x.restore();
      });
      x.restore();
    }
    /* ظل على صفحة ممدودة، side: ‎-1 يسار، 1 يمين */
    function shade(side, len, al, z) {
      if (al < .01) return; var a = pr(0, 0, z), b = pr(side * w * Math.min(1, len), 0, z), G = x.createLinearGradient(a[0], a[1], b[0], b[1]);
      G.addColorStop(0, "rgba(16,24,40," + al + ")"); G.addColorStop(.7, "rgba(16,24,40," + al * .55 + ")"); G.addColorStop(1, "rgba(16,24,40,0)"); var e = side * w * Math.min(1, len), h = w * .68; poly([pr(0, -h, z), pr(e, -h, z), pr(e, h, z), pr(0, h, z)], G);
    }
    /* الجدول الزمني: أول صفحة على مهل، والباقي أسرع، والقفلة تصفّح سريع */
    var OPEN = 1.1, DOPEN = 1.25, ST = [2.15, 5.55, 8.3], RT = [1, .82, .74], TURN = [4.75, 7.6], DT = [1, .8], CL = 11.2, RN = 6, RD = .5, RG = .085, END = CL + (RN + 3) * RG + .75, LOOP = END + 1.1;
    var at = function (t, s, d) { return cl((t - s) / d); };
    function draw(t0) {
      var t = t0 % LOOP, i, C = CL + (RN + 2) * RG, c0 = io(at(t, OPEN, DOPEN)) - io(at(t, C, .75)), T = TURN.map(function (s, n) { return io(at(t, s, DT[n])) - io(at(t, CL + (RN + 1 - n) * RG, RD)); });
      var st = ST.map(function (s, n) { var k = (t - s) / RT[n]; return { fly: cl(k / .62), ph: k >= .62 ? 1 : 0, ln: cl((k - .75) / 1.0), st: cl((k - 1.65) / .22), k: k }; });
      var hit = 0, sq = 0; st.forEach(function (s, n) { var a = t - ST[n] - .62 * RT[n], b = t - ST[n] - 1.85 * RT[n]; if (a > 0 && a < .5) hit += Math.sin(a * 22) * Math.exp(-a * 9) * .018; if (b > 0 && b < .5) hit += Math.sin(b * 26) * Math.exp(-b * 9) * .03; });
      var o = c0, ph = t0 * 1.15; sq = Math.sin(at(t, OPEN - .35, .5) * Math.PI) * .05;
      A.rx = .17 + Math.sin(ph) * .035 + my * .16; A.ry = -.3 * (1 - o) + Math.sin(ph * .7) * .05 + mx * .28 + hit; A.rz = (1 - o) * -.03 + Math.sin(ph * .8 + 1) * .016 + hit * .4; A.sx = w * .5 * (1 - o); A.dy = Math.sin(ph) * w * .025 + sq * w + Math.abs(hit) * w * .3;
      A.cx = Math.cos(A.rx); A.sxx = Math.sin(A.rx); A.cy = Math.cos(A.ry); A.syy = Math.sin(A.ry); A.cz = Math.cos(A.rz); A.szz = Math.sin(A.rz);
      x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
      /* ظل الكتاب على الأرض */
      var p = pr(-w * .5 + w * .5 * o, w * .74, 0); x.save(); x.translate(p[0], p[1] + w * .09); x.scale(1, .1); var R0 = w * (.62 + .5 * o), g2 = x.createRadialGradient(0, 0, 0, 0, 0, R0); g2.addColorStop(0, "#000a"); g2.addColorStop(1, "#0000"); x.fillStyle = g2; x.fillRect(-R0, -R0, R0 * 2, R0 * 2); x.restore();
      st.forEach(function (s, n) { drawPage(n, s); });
      drawTitle(covB, 0, at(t, OPEN + .75, 1.1), 1); drawTitle(bk[0], 1, at(t, TURN[0] + .55, 1)); drawTitle(bk[1], 2, at(t, TURN[1] + .45, .9));
      /* جسم الكتاب: الغلاف الخلفي وحواف الورق */
      var h = w * .68, q4 = function (a, b, c, z) { return [pr(a, -c, z), pr(b, -c, z), pr(b, c, z), pr(a, c, z)]; };
      poly(q4(-w * 1.025, w * .012, h * 1.025, -w * .05), "#154a3f"); for (i = 0; i < 5; i++) poly(q4(-w * (1.004 - i * .001), 0, h, -w * (.044 - i * .009)), i % 2 ? "#fffdf8" : "#ddd5c1");
      /* اليسار من تحت لفوق ثم اليمين، والمتحركة فوقهم */
      var tA = [c0].concat(T), cur = c0 < 1 ? -1 : T[0] < 1 ? 0 : T[1] < 1 ? 1 : 2;
      var LF = [{ F: cov, B: covB, t: c0, b: 0, g: 1.012 }, { F: fr[0], B: bk[0], t: T[0], b: .95 }, { F: fr[1], B: bk[1], t: T[1], b: .95 }, { F: fr[2], B: plain, t: 0, b: 0 }], rif = [], z = w * .004;
      if (t > CL) for (i = 0; i < RN; i++) rif.push({ F: plain, B: plain, t: 1 - io(at(t, CL + i * RG, RD)), b: 1.05, r: 1 });
      var all = [LF[0], LF[1], LF[2]].concat(t > CL ? rif.slice().reverse() : [], [LF[3]]), Lh = null, Rh = null, mv = [];
      all.forEach(function (l) { if (l.t >= 1) Rh = l; else if (l.t > 0) mv.push(l); else if (!Lh) Lh = l; });
      if (c0 >= 1) poly(q4(-w * .01, w * 1.025, h * 1.025, -w * .03), "#154a3f");
      if (Rh) { leaf(Rh.F, Rh.B, 1, 0, z, Rh.g); shade(1, .16, .22, z); }
      if (Lh) { leaf(Lh.F, Lh.B, 0, 0, z, Lh.g); if (Lh !== LF[0]) shade(-1, .16, .2, z); }
      mv.forEach(function (m) { var c = Math.cos(m.t * Math.PI), s = Math.sin(m.t * Math.PI); if (c > 0) shade(-1, c + .35 * s + .12, .34 * s + .08, z); else shade(1, -c + .3 * s + .12, .3 * s + .06, z); });
      mv.sort(function (a, b) { var A1 = a.t < .5 ? -1 : 1, B1 = b.t < .5 ? -1 : 1; return A1 !== B1 ? A1 - B1 : A1 < 0 ? a.t - b.t : b.t - a.t; }).forEach(function (m) { leaf(m.F, m.B, m.t, m.b, z * 2, m.g); });
      /* الصورة وهي نازلة: فوق الكتاب كله، فلا ينقص منها شيء */
      st.forEach(function (s, n) {
        if (!(s.fly > 0 && s.fly < 1) || t > CL) return; var e = back(s.fly), e2 = cl(s.fly * 1.3), up = 1 - e, u = w / TW, X = -w / 2 + (n % 2 ? -1 : 1) * up * w * .32, Y = -h + (PY + PH / 2) * u - up * w * .5, c = pr(X, Y, z * 3 + Math.max(0, up) * w * 1.1), g = pr(X, Y + up * w * .5, z);
        var k = u * (1 + up * .42), r = A.rz + R[n] + (n % 2 ? -1 : 1) * up * .55; x.save(); x.globalAlpha = e2 * .45 * (1 - Math.max(0, up) * .6); x.translate(g[0] + up * w * .1, g[1] + w * .03 + up * w * .12); x.rotate(r); x.scale(k, k); x.shadowColor = "#0b1322"; x.shadowBlur = (10 + Math.max(0, up) * 50) * dpr * k; x.shadowOffsetX = 3000 * dpr; x.fillRect(-PW / 2 - 3000 / k * Math.cos(r), -PH / 2 + 3000 / k * Math.sin(r), PW, PH); x.restore();
        x.save(); x.globalAlpha = cl(s.fly * 5); x.translate(c[0], c[1]); x.rotate(r); x.scale(k, k * Math.cos(A.rx)); photo(x, n, PW, PH); x.restore();
      });
    }
    var mx = 0, my = 0, gx = 0, gy = 0;
    this.aim = function (a, b) { gx = a; gy = b; };
    this.size = function () { var a = g.clientWidth, b = g.clientHeight; if (!b) return; dpr = Math.min(window.devicePixelRatio || 1, 2.5); w = Math.max(56, Math.min(a / 2.14, b / 1.56, 400)); W = a + OX * 2; H = b + OY * 2; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + "px"; cv.style.height = H + "px"; };
    this.draw = function (t) { mx += (gx - mx) * .1; my += (gy - my) * .1; draw(t); };
    this.openAt = OPEN; this.loop = LOOP; this.cover = drawCover; drawCover();
  }
  function play() {
    var me = ++run, g = q(".v88g"), cv = g && q("canvas", g); if (!cv) return; var d = g.dataset;
    var B = new Book(g, cv, spreads(), [d.n, d.j, d.s]), t = 0, last = 0; BK = B;
    if (ro) ro.disconnect(); B.size(); if (window.ResizeObserver) { ro = new ResizeObserver(function () { B.size(); B.draw(still ? 4.5 : t); }); ro.observe(g); }
    if (document.fonts && document.fonts.load) document.fonts.load("800 40px MohanadH", "ملف").then(function () { B.cover(); if (still) B.draw(4.5); }, function () {});
    window.__bk = B;
    if (still) { B.draw(4.5); setTimeout(function () { B.draw(4.5); }, 400); return; }
    (function f(n) { if (me !== run || !g.isConnected) return; if (window.__t92 == null) { if (last) t += Math.min(.05, (n - last) / 1000); last = n; B.draw(t); } requestAnimationFrame(f); })(0);
  }
  var run = 0, ro = null, BK = null;
  addEventListener("pointermove", function (e) { if (BK && !still) BK.aim(e.clientX / innerWidth - .5, .5 - e.clientY / innerHeight); }, { passive: true });
  /* الدخول جوّا الكتاب ثم فتح الصفحة */
  L.dive = async function (go) {
    var d = q(".q6d.v88"); if (!d || d.classList.contains("dive")) return d ? undefined : go(); run++;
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
