/* =====================================================================
   cloud.js — ربط ملف الإنجاز بـ Supabase (حسابات، حفظ سحابي، مرفقات)
   يعمل فقط عند ضبط js/config.js، وإلا يبقى الموقع بوضعه المحلي الأصلي.
   ===================================================================== */
(function () {
  "use strict";
  var CFG = window.APP_CONFIG || {};
  var LIBS = CFG.SUPABASE_JS ? [CFG.SUPABASE_JS] : ["https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.110.1", "https://unpkg.com/@supabase/supabase-js@2.110.1"];
  var BUCKET = "evidence", SIGN_TTL = 86400, MAXMB = +CFG.MAX_FILE_MB || 10;
  var C = window.CLOUD = {};
  C.enabled = function () { return !!(CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY); };
  function secretKey(k) { k = String(k || ""); if (/^sb_secret_/.test(k)) return true; try { var p = k.split(".")[1]; return !!p && /service_role/.test(atob(p.replace(/-/g, "+").replace(/_/g, "/"))); } catch (e) { return false; } }
  C.secretKey = secretKey;

  var sb = null, USER = null, PROF = null, GATE = null, OFFLINE_MODE = false;
  var VIEW = (function () { try { var v = new URLSearchParams(location.search).get("view") || ""; return /^[0-9a-f-]{36}$/i.test(v) ? v : ""; } catch (e) { return ""; } })(), VIEW_OK = false;
  /* رابط مشاركة للاطلاع فقط: ?s=<رمز من 64 خانة> */
  var SHARE = (function () { try { var v = new URLSearchParams(location.search).get("s") || ""; return /^[0-9a-f]{64}$/.test(v) ? v : ""; } catch (e) { return ""; } })();
  C.isShare = !!SHARE;
  function OID() { return VIEW_OK ? VIEW : USER.id; }
  C.uid = function () { return USER && !GATE ? USER.id : ""; };
  var SYNC = { pf: null, st: null, rp: {}, ver: { pf: 0, rp: {} }, hasPf: false, known: {}, busy: false, again: false, retry: 0, timer: 0, gen: 0, themeJ: "" };
  var qs = function (s) { return document.querySelector(s); };
  var E = function (t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var uuid = function () { if (window.crypto && crypto.randomUUID) return crypto.randomUUID(); return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) { var r = Math.random() * 16 | 0; return (c === "x" ? r : (r & 3 | 8)).toString(16); }); };
  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + ":" + str.length; }

  /* ---------- نسخة محلية لكل حساب (IndexedDB) ---------- */
  var IDB = {
    db: null,
    open: function () { if (!this.db) this.db = new Promise(function (ok, no) { try { var r = indexedDB.open("portfolio-cloud", 1); r.onupgradeneeded = function () { r.result.createObjectStore("kv"); }; r.onsuccess = function () { ok(r.result); }; r.onerror = function () { no(r.error); }; } catch (e) { no(e); } }); return this.db; },
    get: function (k) { return this.open().then(function (d) { return new Promise(function (ok, no) { var t = d.transaction("kv").objectStore("kv").get(k); t.onsuccess = function () { ok(t.result); }; t.onerror = function () { no(t.error); }; }); }).catch(function () { return null; }); },
    set: function (k, v) { return this.open().then(function (d) { return new Promise(function (ok, no) { var tx = d.transaction("kv", "readwrite"); tx.objectStore("kv").put(v, k); tx.oncomplete = function () { ok(true); }; tx.onerror = function () { no(tx.error); }; }); }).catch(function () { return false; }); },
    del: function (k) { return this.open().then(function (d) { return new Promise(function (ok) { var tx = d.transaction("kv", "readwrite"); tx.objectStore("kv").delete(k); tx.oncomplete = function () { ok(true); }; tx.onerror = function () { ok(false); }; }); }).catch(function () { return false; }); }
  };
  function themeJson() { return JSON.stringify(Object.assign({}, TS, { cur: SV.cur, tpl: SV.tpl })); }
  function cacheWrite(isDirty) { if (!USER || VIEW_OK) return Promise.resolve(); try { localStorage.setItem("cloud_last_uid", USER.id); } catch (e) {} return IDB.set("u:" + USER.id, { S: JSON.stringify(S), T: themeJson(), dirty: !!isDirty, base: OFFLINE_MODE ? BASE : baseNow(), at: Date.now(), email: USER.email || "", name: (PROF && PROF.full_name) || "", plan: PROF ? PROF.plan : undefined }); }

  /* v47: آخر حالة متزامنة مع الخادم، لدمج ما عُدّل دون اتصال مع ما أُضيف من جهاز آخر */
  var BASE = null;
  /* v49: تنظيف الملفات غير المستخدمة كان معطلاً قبل هذا التاريخ؛ الملفات الأقدم لا تُحذف تلقائياً،
     ولا ما رُفع خلال آخر يوم لأنه قد يكون قيد الإضافة من جهاز آخر */
  var CLEAN_FROM = "2026-12-25";
  function idOf(a) { return a && (a.path || a.id) || ""; }
  function baseNow() { return { pf: SYNC.pf, pfv: SYNC.ver.pf, rp: Object.assign({}, SYNC.rp), ver: Object.assign({}, SYNC.ver.rp), unc: (SYNC.unc || []).slice(), tr: (SYNC.tr || []).slice() }; }
  function markMeta(m) { SYNC.unc = ((m || {}).unc || []).map(idOf); SYNC.tr = ((m || {}).trash47 || []).map(function (t) { return t && t.k; }); }
  function mergeOffline(L, V, base) {   // L: نسخة الجهاز المعدلة، V: نسخة الخادم الأحدث
    if (!base || !base.ver) return L;
    var loc = {}, srv = {}, k; for (k in L.ev) (L.ev[k] || []).forEach(function (en, i) { if (en && en._id) loc[en._id] = { k: k, i: i, en: en }; });
    for (k in V.ev) V.ev[k].forEach(function (en, i) { srv[en._id] = { k: k, i: i, en: en }; });
    var same = function (id) { var o = loc[id]; return !!o && String(base.rp[id] || "").split("@")[0] === hash(ser(o.en)); };
    Object.keys(srv).forEach(function (id) {
      var s = srv[id], A;
      if (!(id in base.ver)) { if (!loc[id]) { A = L.ev[s.k] = L.ev[s.k] || []; A.push(s.en); } return; }         // تقرير جديد من جهاز آخر
      if (loc[id] && SYNC.ver.rp[id] !== base.ver[id] && same(id)) L.ev[loc[id].k][loc[id].i] = s.en;               // عُدّل هناك ولم يُعدّل هنا
    });
    Object.keys(loc).forEach(function (id) { if ((id in base.ver) && !srv[id] && same(id)) L.ev[loc[id].k] = L.ev[loc[id].k].filter(function (e) { return e !== loc[id].en; }); });   // حُذف هناك
    if (base.pfv !== SYNC.ver.pf) {
      var rest = Object.assign({}, L); delete rest.ev;
      if (hash(ser(rest)) === base.pf) { var ev = L.ev; L = Object.assign({}, V, { ev: ev }); }
      else {
        var un = L.meta.unc = L.meta.unc || [], tr = L.meta.trash47 = L.meta.trash47 || [], hv = {}, ht = {}; un.forEach(function (a) { hv[idOf(a)] = 1; });
        tr.forEach(function (t) { hv[t.tp] = 1; ht[t.k] = 1; });
        (V.meta.unc || []).forEach(function (a) { var id = idOf(a); if (id && !hv[id] && (base.unc || []).indexOf(id) < 0) un.push(a); });
        (V.meta.trash47 || []).forEach(function (t) { if (t && !ht[t.k] && (base.tr || []).indexOf(t.k) < 0) { tr.push(t); L.meta.unc = un = un.filter(function (a) { return idOf(a) !== t.tp; }); } });
      }
    }
    return L;
  }

  /* ---------- تحميل مكتبة Supabase ---------- */
  function loadOne(src) { return new Promise(function (ok, no) { var s = document.createElement("script"); s.src = src; s.onload = function () { window.supabase && window.supabase.createClient ? ok() : no(new Error("lib")); }; s.onerror = function () { s.remove(); no(new Error("lib")); }; document.head.appendChild(s); }); }
  async function loadLib() { if (window.supabase && window.supabase.createClient) return; var err; for (var i = 0; i < LIBS.length; i++) { try { await loadOne(LIBS[i]); return; } catch (e) { err = e; } } throw err || new Error("lib"); }

  /* ---------- v60: الباب الواحد: المعلم الجديد يبدأ ملفه السريع بلا حساب، وشغله على جهازه حتى يسجل ----------
     يظهر لكل من ليس مسجلاً على هذا الجهاز؛ و«عندي حساب» تفتح شاشة الدخول المعتادة */
  var GUEST = false;
  C.guest = function () { return GUEST; };
  /* v102: القفل: الملف السريع والمفصّل لا يُفتحان إلا بحساب وافق عليه المدير */
  function doorOn() { return false; }
  function hasSession() { try { for (var i = 0; i < localStorage.length; i++) if (/^sb-.*-auth-token$/.test(localStorage.key(i))) return true; } catch (e) {} return /access_token=|[?&]code=|error_description=/.test(location.href); }
  var START = "login", PLAN = (location.search.match(/[?&]plan=(quick|full)/) || [])[1] || "";
  /* v104: نسختان منفصلتان. من فُعّلت له السريعة لا يفتح إلا الملف السريع */
  var WA = "966599977579", PN = { quick: "السريعة", full: "المفصّلة" }, PP = { quick: "٢٩ ريالًا", full: "٤٩ ريالًا للسنة" };
  try { if (PLAN) localStorage.setItem("planAsk", PLAN); } catch (e) {}
  function asked() { try { return PLAN || localStorage.getItem("planAsk") || ""; } catch (e) { return PLAN; } }
  function quickOnly() { return !!(PROF && PROF.role !== "super_admin" && PROF.plan !== undefined && PROF.plan !== "full"); }
  C.quick = quickOnly;
  function stayQuick() { if (quickOnly() && loaded && S && !S.setupV) S.setupV = 1; if ((GUEST || quickOnly()) && !/^#quick/.test(location.hash)) history.replaceState(null, "", location.pathname + location.search + "#quick"); }
  /* العناوين المكتوبة باليد: يرجع للملف السريع قبل أن تُرسم أي صفحة من المفصّل */
  addEventListener("hashchange", function (e) { if (GATE || !loaded || !quickOnly() || /^#quick/.test(location.hash)) return; e.stopImmediatePropagation(); stayQuick(); window.render(); }, true);
  function waLink(t) { return "https://wa.me/" + WA + "?text=" + encodeURIComponent(t); }
  C.upWa = function () { return waLink("السلام عليكم، عندي النسخة السريعة وأبغى المفصّلة.\nحسابي: " + ((PROF && PROF.email) || "")); };
  function planPick(cur) { return '<div class="ag-type"><span>نسختك</span>' + ["full", "quick"].map(function (k) { return '<label class="opt"><input type="radio" name="su-plan" value="' + k + '" required' + (cur === k ? " checked" : "") + "><span>" + PN[k] + "<br><small>" + PP[k] + "</small></span></label>"; }).join("") + "</div>"; }
  function planVal() { return (qs('input[name="su-plan"]:checked') || {}).value || ""; }
  C.order = async function (ev) {
    ev.preventDefault(); var pl = planVal(), ph = (qs("#od-phone").value || "").trim(); err("");
    if (!pl) return err("اختر نسختك."); if (!/^[0-9+ ]{7,20}$/.test(ph)) return err("رقم الجوال غير صحيح.");
    busy(ev.target, true); var r = await sb.rpc("set_order", { p_plan: pl, p_phone: ph }); busy(ev.target, false);
    if (r.error) return err("تعذر حفظ طلبك. أعد المحاولة."); PROF.plan_asked = pl; PROF.phone = ph; drawGate();
  };
  function pendingHtml() {
    var k = PROF.plan_asked;
    if (PROF.plan_asked !== undefined && (!k || !PROF.phone)) return head("باقي خطوة", "اختر نسختك واكتب جوالك عشان نفعّل حسابك.") + '<form onsubmit="CLOUD.order(event)">' + planPick(k || asked()) + '<label>رقم الجوال (واتساب)<input id="od-phone" type="tel" dir="ltr" inputmode="tel" maxlength="20" placeholder="05xxxxxxxx" required value="' + E(PROF.phone || "") + '"></label><div class="ag-err" id="ag-err"></div><button class="pri ag-main" type="submit">أرسل طلبي</button></form><div class="ag-links"><a href="javascript:CLOUD.logout()">تسجيل الخروج</a></div>';
    var t = "السلام عليكم، سجّلت في ملف الأداء الوظيفي وأبغى أدفع.\nالاسم: " + (PROF.full_name || "") + (k ? "\nالنسخة: " + PN[k] + "، " + PP[k] : "") + "\nالبريد: " + (PROF.email || "");
    return head("وصل طلبك") + '<div class="ag-st pending"><div class="ic">✓</div><b>' + (k ? "النسخة " + PN[k] + "، " + PP[k] : "حسابك ينتظر التفعيل") + "</b><p>باقي الدفع. راسلنا على الواتساب ونعطيك الطريقة، وبعدها ينفتح حسابك.</p><p class=\"sm\">" + E(PROF.full_name || "") + " · " + E(PROF.email || "") + '</p></div><div class="bar ag-c"><a class="pri v104w" target="_blank" rel="noopener" href="' + E(waLink(t)) + '">كمّل الدفع على الواتساب</a><button onclick="CLOUD.recheck()">دفعت، افتح حسابي</button><button onclick="CLOUD.logout()">تسجيل الخروج</button></div>';
  }
  function knownHere() { try { if (localStorage.getItem("cloud_last_uid") || localStorage.getItem("lgName")) return true; } catch (e) {} return navigator.standalone === true || matchMedia("(display-mode:standalone)").matches; }
  function guestWrite() { return IDB.set("guest", { S: JSON.stringify(S), T: themeJson(), at: Date.now() }); }
  async function openDoor() {
    var g = await IDB.get("guest");
    if (g && g.S) { try { S = Object.assign({ meta: {}, ev: {} }, JSON.parse(g.S)); TS = normTs(JSON.parse(g.T)); TH = TS.cur; return enterGuest(); } catch (e) { console.warn(e); } }
    GATE = { v: "start" }; drawGate();
  }
  function enterGuest() {
    GUEST = true; GATE = null; loaded = true; dirty = false; migrate(); applyTheme(); SYNC.themeJ = themeJson(); document.body.classList.remove("gate");
    if (!/^#quick/.test(location.hash)) history.replaceState(null, "", location.pathname + location.search + "#quick");
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
    render(); scrollTo(0, 0);
  }
  C.guestStart = function (ev) {
    ev.preventDefault(); var d = {}; ["tname", "sch", "q5sub"].forEach(function (k) { d[k] = (qs("#dr-" + k).value || "").trim(); });
    if (!d.tname || !d.sch) { toast("اكتب اسمك ومدرستك"); return; }
    S = { meta: { year: "1448هـ", term: "الأول", dt: "", students: "", lic: "", licExp: "", courses: "", logo: null }, ev: {} }; TS = normTs({}); TH = TS.cur;
    GUEST = true; GATE = null; loaded = true; window.Q58.begin(d); enterGuest(); guestWrite();
  };
  /* يخرج من وضع الضيف إلى التسجيل أو الدخول، وشغله محفوظ على الجهاز حتى يُنقل إلى حسابه */
  C.guestTo = async function (how) {
    clearTimeout(tm); if (!await guestWrite()) { toast("تعذر الحفظ على الجهاز. حاول مرة ثانية"); return; }
    if (how === "google") { if (!sb) { toast("لحظة، يكتمل الاتصال ثم أعد الضغط"); connect(); return; } var r = await C.gLogin(); return r; }
    if (!sb) { try { await connect(); } catch (e) {} } if (!sb) { toast("تحتاج إنترنت للتسجيل"); return; }
    try { mClose(); } catch (e) {} GUEST = false; C.go(how);
  };
  C.guestBack = function () { GUEST = false; return openDoor(); };
  /* الرئيسية: تعرض شاشة البداية مع «كمّل ملفك» بعد حفظ الشغل على الجهاز */
  C.goHome = async function () {
    clearTimeout(tm); if (!await guestWrite()) { toast("تعذر الحفظ على الجهاز. حاول مرة ثانية"); return; }
    try { mClose(); } catch (e) {}
    GUEST = false; GATE = { v: "start", resume: String(S.meta.tname || "") };
    history.replaceState(null, "", location.pathname + location.search); drawGate(); scrollTo(0, 0);
  };
  /* بعد الدخول: ينتقل ملف الضيف إلى الحساب، ولا تُحذف نسخة الجهاز قبل كتابتها في الحساب */
  async function takeGuest() {
    GUEST = false; var g = await IDB.get("guest"); if (!g || !g.S) return false; var G; try { G = JSON.parse(g.S); } catch (e) { return false; }
    var n = 0, mine = 0, k; for (k in (G.ev || {})) n += (G.ev[k] || []).filter(function (e) { return e && !e.sd; }).length; for (k in (S.ev || {})) mine += (S.ev[k] || []).filter(function (e) { return e && !e.sd; }).length;
    if (mine || (S.meta && S.meta.qf && S.meta.qf.ready)) {
      try { if (localStorage.getItem("guest_no") === USER.id + ":" + g.at) return false; } catch (e) {}
      if (!confirm("على هذا الجهاز ملف سريع بدأته قبل الدخول" + (n ? "، عدد تقاريره " + n : "") + ".\n\nنضيفه إلى ملفك في حسابك؟ لن يتغير شيء من تقاريرك الحالية.")) { try { localStorage.setItem("guest_no", USER.id + ":" + g.at); } catch (e) {} return false; }
      var have = S.meta.qf && S.meta.qf.ready, ids = {}; for (k in S.ev) (S.ev[k] || []).forEach(function (e) { if (e && e.qf) ids[e.qf] = 1; });
      for (k in G.ev) (G.ev[k] || []).forEach(function (e) { if (!e || e.sd) return; e = Object.assign({}, e); delete e._id; if (e.qf && ids[e.qf]) delete e.qf; (S.ev[k] = S.ev[k] || []).push(e); });
      if (!have) S.meta.qf = G.meta.qf;
    } else {
      S.meta = Object.assign({}, S.meta, G.meta); S.ev = S.ev || {}; for (k in G.ev) S.ev[k] = (S.ev[k] || []).concat(G.ev[k] || []);
      S.setupV = G.setupV || 1;
      try { TS = normTs(JSON.parse(g.T)); TH = TS.cur; applyTheme(); SYNC.themeJ = themeJson(); } catch (e) {}
    }
    dirty = true; SYNC.gen++; await IDB.set("guest_bak", Object.assign({}, g, { uid: USER.id })); await cacheWrite(true);
    var c = await IDB.get("u:" + USER.id); if (!c || !c.dirty || !c.S) return true; await IDB.del("guest"); try { localStorage.removeItem("qdoor"); } catch (e) {}
    var go = ""; try { go = sessionStorage.getItem("q6to"); sessionStorage.removeItem("q6to"); } catch (e) {}
    history.replaceState(null, "", location.pathname + (go === "home" ? "#home" : "#quick")); setTimeout(function () { toast("انحفظ ملفك في حسابك"); }, 900);
    return true;
  }

  /* ---------- الإقلاع ---------- */
  C.boot = function () {
    injectCss();
    for (var k in DEF) DEF[k] = ""; for (var k2 in OLDFIX) OLDFIX[k2] = "";
    hookGlobals();
    if (secretKey(CFG.SUPABASE_ANON_KEY)) { GATE = { v: "error", msg: "تم إيقاف الموقع للحماية: المفتاح المكتوب في js/config.js مفتاح سري (Secret / service_role) لا يجوز نشره. استبدله فوراً بالمفتاح العام Publishable، ثم من لوحة Supabase أنشئ مفتاحاً سرياً جديداً وألغِ القديم." }; drawGate(); return; }
    GATE = { v: "loading" }; drawGate();
    if (SHARE) { bootShare(); return; }
    /* الزائر الجديد يشوف صفحة النماذج والأسعار؛ ومن سبق دخوله أو ثبّت التطبيق تفتح له شاشة الدخول */
    var hv = (location.hash.match(/^#(login|signup)$/) || [])[1]; if (hv) { START = hv; history.replaceState(null, "", location.pathname + location.search); }
    if (!VIEW && !hv && !hasSession() && !knownHere()) { location.replace("welcome.html"); return; }
    if (!VIEW && doorOn() && !hasSession()) { openDoor().then(function () { connect(); }); }
    else offlineFirst().then(function (ok) { if (!ok) connect(); });
    window.addEventListener("online", function () { if (USER && !OFFLINE_MODE && (dirty || SYNC.retry)) window.save(); backOnline(); });
    window.addEventListener("offline", function () { if (USER) setSt("offline"); });
    document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") { pull(); backOnline(); } });
    setInterval(pull, 120000); setInterval(refreshUrls, 6 * 3600 * 1000); setInterval(backOnline, 20000);
  };

  function connect() {
    return loadLib().then(function () {
      if (sb) return sb.auth.getSession();
      sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, experimental: { passkey: true } } });
      C.sb = sb;
      sb.auth.onAuthStateChange(function (ev, session) {
        if (ev === "PASSWORD_RECOVERY") { USER = session && session.user; GATE = { v: "reset" }; drawGate(); }
        else if (ev === "SIGNED_OUT") { if (GUEST || (GATE && GATE.v === "start")) return; USER = null; PROF = null; GATE = { v: "login" }; drawGate(); }
      });
      return sb.auth.getSession();
    }).then(function (r) {
      if (GATE && GATE.v === "reset") return;
      var session = r && r.data && r.data.session;
      if (session) return afterLogin(session.user);
      if (GUEST || (GATE && GATE.v === "start")) return;
      if (r && r.error && isNet(r.error)) return autoOffline().then(function (ok) { if (!ok) { GATE = { v: "login" }; drawGate(); } });
      GATE = { v: START }; drawGate();
    }).catch(async function (e) { console.warn(e); if (GUEST || (GATE && GATE.v === "start")) return; if (await autoOffline()) return; GATE = { v: "error", msg: "تعذر الاتصال بالخادم. تحقق من الإنترنت ثم أعد المحاولة." }; drawGate(); });
  }

  /* ---------- v47: يفتح الموقع دون نت على نسخة الجهاز، ثم يتزامن وحده عند عودة الاتصال ---------- */
  function isNet(e) { return !navigator.onLine || /fetch|network|load failed|timeout|retryable/i.test(String(e && (e.name + " " + e.message) || e)); }
  /* لا تُفتح نسخة الجهاز إلا إذا بقيت جلسة دخول هذا الحساب محفوظة (تسجيل الخروج يمنعها) */
  function savedUid() { try { var id = localStorage.getItem("cloud_last_uid") || ""; if (!id) return ""; for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (!/^sb-.*-auth-token$/.test(k)) continue; var v = JSON.parse(localStorage.getItem(k)); var u = v && (v.user || (v.currentSession || {}).user); return u && u.id === id ? id : ""; } } catch (e) {} return ""; }
  async function autoOffline() { var id = savedUid(); if (!id || VIEW) return false; var c = await IDB.get("u:" + id); if (!c || !c.S) return false; await C.useOffline(); return true; }
  async function offlineFirst() { if (navigator.onLine) return false; try { return await autoOffline(); } catch (e) { return false; } }
  var BACK = false;
  async function backOnline() {
    if (!OFFLINE_MODE || BACK || !navigator.onLine || document.visibilityState !== "visible") return;
    var ae = document.activeElement; if (qs("#md") || qs("#vw47") || qs(".p47.sel") || picking() || document.body.classList.contains("printing") || (ae && /INPUT|TEXTAREA|SELECT/.test(ae.tagName))) return;
    BACK = true;
    try { var ping = await fetch(CFG.SUPABASE_URL.replace(/\/$/, "") + "/auth/v1/health", { headers: { apikey: CFG.SUPABASE_ANON_KEY }, cache: "no-store" }); if (!ping.ok) return;
      clearTimeout(tm); await cacheWrite(dirty); OFFLINE_MODE = false; BASE = null; await connect(); if (USER && !GATE && !OFFLINE_MODE) toast("رجع النت، وتزامن ملفك"); } catch (e) { console.warn(e); } finally { BACK = false; }
  }

  async function afterLogin(user) {
    USER = user; GATE = { v: "loading" }; drawGate();
    var r = await sb.from("profiles").select("*").eq("id", user.id).maybeSingle();
    if (r.error && isNet(r.error) && await autoOffline()) return;
    if (r.error || !r.data) { GATE = { v: "error", msg: "تعذر قراءة بيانات الحساب. أعد المحاولة لاحقاً." }; drawGate(); return; }
    PROF = r.data;
    if (PROF.status !== "approved") { GATE = { v: "status" }; drawGate(); return; }
    VIEW_OK = !!(VIEW && PROF.role === "super_admin");
    if (VIEW_OK) { try { await sb.rpc("admin_log_view", { target: VIEW }); } catch (e) {} document.body.classList.add("viewonly"); }
    try { await loadAll(); } catch (e) { console.warn(e); if (isNet(e) && await autoOffline()) return; return openOfflineCopy("تعذر تحميل بياناتك من الخادم."); }
    if (!VIEW_OK) { try { if (!dirty) { var gb = await IDB.get("guest_bak"); if (gb && gb.uid === USER.id) await IDB.del("guest_bak"); } await takeGuest(); } catch (e) { console.warn("guest", e); } }
    GATE = null; loaded = true; document.body.classList.remove("gate"); try { localStorage.setItem("lgName", String(PROF.full_name || "").split(" ")[0]); } catch (e) {} render(); userBar(); setSt(dirty ? "dirty" : "saved"); loadCal(); try { if (!VIEW_OK && window.pkOffer) window.pkOffer(); } catch (e) {}
    refreshUrls().then(function () { if (!GATE) rr0(); });
    if (VIEW_OK) { var vb = document.createElement("div"); vb.className = "viewbar"; vb.innerHTML = "👁 عرض ملف المعلم <b>" + E((S.meta && S.meta.tname) || "") + "</b> للاطلاع فقط – لا يمكن التعديل. <a href=\"admin.html\">العودة للوحة المدير</a>"; document.body.insertBefore(vb, document.body.firstChild); return; }
    if (dirty) window.save();
    offerLegacy();
    acctLoad();
  }

  /* ---------- قراءة البيانات من الخادم ---------- */
  async function fetchServer() {
    var q = await Promise.all([
      sb.from("portfolios").select("data,version").eq("owner_id", OID()).maybeSingle(),
      sb.from("reports").select("id,ev_key,pos,data,version").eq("owner_id", OID()).order("pos"),
      sb.from("user_settings").select("theme").eq("owner_id", OID()).maybeSingle(),
      sb.from("evidence").select("path,created_at").eq("owner_id", OID())
    ]);
    q.forEach(function (x) { if (x.error) throw x.error; });
    return { pf: q[0].data, rp: q[1].data || [], st: q[2].data, ev: q[3].data || [] };
  }
  function buildState(sv) {
    var S2 = Object.assign({ meta: {}, ev: {} }, (sv.pf && sv.pf.data) || {}); S2.ev = {};
    S2.meta = Object.assign({ year: "1448هـ", term: "الأول", dt: "", students: "", lic: "", licExp: "", courses: "", logo: null }, S2.meta || {});
    SYNC.ver = { pf: sv.pf ? sv.pf.version : 0, rp: {} }; SYNC.hasPf = !!sv.pf; SYNC.rp = {};
    sv.rp.slice().sort(function (a, b) { return a.pos - b.pos; }).forEach(function (r) {
      var en = Object.assign({}, r.data, { _id: r.id }); (S2.ev[r.ev_key] = S2.ev[r.ev_key] || []).push(en); SYNC.ver.rp[r.id] = r.version;
    });
    for (var k in S2.ev) S2.ev[k].forEach(function (en, i) { SYNC.rp[en._id] = hash(ser(en)) + "@" + k + ":" + i; });
    var rest = Object.assign({}, S2); delete rest.ev; SYNC.pf = hash(ser(rest));
    markMeta(S2.meta);
    SYNC.known = {}; sv.ev.forEach(function (e) { if (e.created_at && e.created_at >= CLEAN_FROM && Date.now() - new Date(e.created_at) > 864e5) SYNC.known[e.path] = 1; });
    return S2;
  }
  async function loadAll() {
    var sv = await fetchServer();
    var S2 = buildState(sv);
    var th = sv.st && sv.st.theme && Object.keys(sv.st.theme).length ? sv.st.theme : null;
    SYNC.st = th ? hash(JSON.stringify(th)) : null;
    var cache = VIEW_OK ? null : await IDB.get("u:" + USER.id);
    if (cache && cache.dirty && cache.S) {      // تعديلات محلية لم تُرفع بعد: تُعتمد وتُرفع
      S = mergeOffline(Object.assign({ meta: {}, ev: {} }, JSON.parse(cache.S)), S2, cache.base); dirty = true;
      try { var t = JSON.parse(cache.T); TS = normTs(t); TH = TS.cur; } catch (e) {}
    } else {
      S = S2; dirty = false;
      if (th) { TS = normTs(th); TH = TS.cur; } else { TS = normTs({}); TH = TS.cur; }
    }
    migrate(); applyTheme(); SYNC.themeJ = themeJson();
    await cacheWrite(dirty);
  }

  /* ---------- مزامنة من أجهزة أخرى ---------- */
  function picking() { try { return !!(window.pickBusy && window.pickBusy()); } catch (e) { return false; } }
  async function pull() { if (VIEW_OK) return;
    if (!sb || !USER || GATE || dirty || SYNC.busy || OFFLINE_MODE || picking() || document.body.classList.contains("printing")) return;
    try {
      var q = await Promise.all([sb.from("portfolios").select("version").eq("owner_id", USER.id).maybeSingle(), sb.from("reports").select("id,version").eq("owner_id", USER.id)]);
      if (q[0].error || q[1].error) return;
      var changed = (q[0].data && q[0].data.version !== SYNC.ver.pf) || q[1].data.length !== Object.keys(SYNC.ver.rp).length || q[1].data.some(function (r) { return SYNC.ver.rp[r.id] !== r.version; });
      if (!changed || dirty || picking()) return;
      var sv = await fetchServer(); if (dirty || picking()) return;
      S = buildState(sv); migrate(); await refreshUrls(); await cacheWrite(false);
      var ae = document.activeElement;
      if (document.querySelector("#md")) { }
      else if (ae && /INPUT|TEXTAREA|SELECT/.test(ae.tagName)) { ae.addEventListener("blur", function () { setTimeout(function () { if (!document.querySelector("#md")) rr0(); }, 50); }, { once: true }); }
      else rr0();
      toast("تم تحديث البيانات من جهاز آخر");
    } catch (e) {}
  }

  /* ---------- الحفظ السحابي ---------- */
  function ser(o) { return JSON.stringify(o, function (k, v) { if (v && typeof v === "object" && !Array.isArray(v) && v.path && v.url) { var c = Object.assign({}, v); delete c.url; return c; } return v; }); }
  function walkFiles(root, cb) { (function w(o, d) { if (!o || typeof o !== "object" || d > 9) return; if (!Array.isArray(o) && (o.path || typeof o.url === "string" || typeof o.data === "string")) cb(o); for (var k in o) if (k !== "_id") w(o[k], d + 1); })(root, 0); }

  function hookGlobals() {
    var T0 = window.touch; window.touch = function () { SYNC.gen++; return T0.apply(this, arguments); };
    window.save = async function () { clearTimeout(tm); clearTimeout(SYNC.timer); if (GUEST && !USER) { var gn = SYNC.gen, gk = await guestWrite(); if (gk && gn === SYNC.gen) dirty = false; setSt(gk ? "guest" : "error"); return; } if (!USER || VIEW_OK) return; await cacheWrite(true); if (OFFLINE_MODE || !navigator.onLine) { setSt("offline"); return; } await flush(); };
    window.persist = async function () { SYNC.themeJ = themeJson(); dirty = true; SYNC.gen++; await cacheWrite(true); clearTimeout(tm); tm = setTimeout(window.save, 800); };
    var ST_TXT = { guest: "محفوظ على هذا الجهاز", saved: "✔ محفوظ سحابياً", dirty: "● تعديلات بانتظار الحفظ", saving: "… جارٍ الحفظ في السحابة", offline: "⚠ غير متصل — محفوظ على هذا الجهاز وسيُرفع تلقائياً", error: "✕ تعذّر الحفظ — ستتم إعادة المحاولة", conflict: "⚠ تعارض مع جهاز آخر" };
    window.setSt = function (s) { state = s; var e = qs("#sv"); if (e) { e.textContent = ST_TXT[s] || s; e.className = "sv " + s; } var b = qs("#cbst"); if (b) { b.textContent = ST_TXT[s] || s; b.className = "cbst " + s; } };
    var R0 = window.render; C._render = R0;
    window.render = function () { if (GATE) { drawGate(); return; } stayQuick(); R0(); userBar(); };
    window.up = cloudUp;
    window.addEventListener("beforeunload", function (e) { if (USER && (dirty || SYNC.busy)) { e.preventDefault(); e.returnValue = ""; } });
  }
  function rr0() { var y = window.scrollY; render(); scrollTo(0, y); }

  async function flush() {
    if (SYNC.busy) { SYNC.again = true; return; }
    SYNC.busy = true; var g0 = SYNC.gen; setSt("saving");
    try {
      await liftImages();
      var conflicts = [];
      // 1) البيانات الأساسية
      var rest = Object.assign({}, S); delete rest.ev; var pj = ser(rest), ph = hash(pj);
      if (ph !== SYNC.pf) {
        var u = !SYNC.hasPf ? await sb.from("portfolios").insert({ owner_id: USER.id, data: JSON.parse(pj) }).select("version") : await sb.from("portfolios").update({ data: JSON.parse(pj) }).eq("owner_id", USER.id).eq("version", SYNC.ver.pf).select("version");
        if (u.error) { if (!SYNC.hasPf && (u.error.code === "23505" || /duplicate key/i.test(u.error.message || ""))) conflicts.push({ t: "pf" }); else throw u.error; }
        if (!u.data || !u.data.length) conflicts.push({ t: "pf" }); else { SYNC.hasPf = true; SYNC.ver.pf = u.data[0].version; SYNC.pf = ph; markMeta(JSON.parse(pj).meta); }
      }
      // 2) التصميم
      var tj = SYNC.themeJ || themeJson(), th = hash(tj);
      if (th !== SYNC.st) { var s2 = await sb.from("user_settings").upsert({ owner_id: USER.id, theme: JSON.parse(tj) }); if (s2.error) throw s2.error; SYNC.st = th; }
      // 3) التقارير
      fixPaths(); var seen = {};
      for (var key in S.ev) {
        var arr = S.ev[key] || [];
        for (var i = 0; i < arr.length; i++) {
          var en = arr[i]; if (!en) continue; if (!en._id) en._id = uuid(); seen[en._id] = 1;
          var copy = Object.assign({}, en); delete copy._id; var dj = ser(copy), sig = hash(ser(en)) + "@" + key + ":" + i;
          if (SYNC.rp[en._id] === sig) continue;
          if (SYNC.ver.rp[en._id]) {
            var up1 = await sb.from("reports").update({ ev_key: key, pos: i, data: JSON.parse(dj) }).eq("id", en._id).eq("version", SYNC.ver.rp[en._id]).select("version");
            if (up1.error) throw up1.error;
            if (!up1.data.length) { conflicts.push({ t: "rp", id: en._id, key: key, i: i, data: dj }); continue; }
            SYNC.ver.rp[en._id] = up1.data[0].version;
          } else {
            var ins = await sb.from("reports").insert({ id: en._id, owner_id: USER.id, ev_key: key, pos: i, data: JSON.parse(dj) }).select("version");
            if (ins.error) throw ins.error; SYNC.ver.rp[en._id] = ins.data[0].version;
          }
          SYNC.rp[en._id] = sig;
        }
      }
      var gone = Object.keys(SYNC.rp).filter(function (id) { return !seen[id]; });
      if (gone.length) { var d = await sb.from("reports").delete().in("id", gone); if (d.error) throw d.error; gone.forEach(function (id) { delete SYNC.rp[id]; delete SYNC.ver.rp[id]; }); }
      if (conflicts.length) await resolveConflicts(conflicts);
      await cleanupFiles();
      SYNC.retry = 0;
      if (SYNC.gen === g0 && !conflicts.length) { dirty = false; await cacheWrite(false); setSt("saved"); snapDaily(); }
      else { await cacheWrite(true); setSt("dirty"); clearTimeout(tm); tm = setTimeout(window.save, 1200); }
    } catch (e) {
      console.warn("save failed", e); SYNC.retry++;
      setSt(navigator.onLine ? "error" : "offline");
      var wait = Math.min(60000, 2000 * Math.pow(2, Math.min(SYNC.retry, 5)));
      clearTimeout(SYNC.timer); SYNC.timer = setTimeout(window.save, wait);
    } finally {
      SYNC.busy = false; if (SYNC.again) { SYNC.again = false; setTimeout(window.save, 300); }
    }
  }

  async function resolveConflicts(list) {
    setSt("conflict");
    var keepMine = window.confirm("تم تعديل بعض بياناتك من جهاز آخر بعد آخر مزامنة على هذا الجهاز.\n\n• اضغط «موافق» للاحتفاظ بنسخة هذا الجهاز واستبدال النسخة الأخرى.\n• اضغط «إلغاء» لتحميل النسخة الأحدث من الخادم.");
    if (keepMine) {
      for (var i = 0; i < list.length; i++) {
        var c = list[i];
        if (c.t === "pf") { var v = await sb.from("portfolios").select("version").eq("owner_id", USER.id).single(); if (v.error) throw v.error; SYNC.ver.pf = v.data.version; SYNC.pf = null; }
        else { var r = await sb.from("reports").select("version").eq("id", c.id).maybeSingle(); if (r.error) throw r.error; if (r.data) SYNC.ver.rp[c.id] = r.data.version; else delete SYNC.ver.rp[c.id]; delete SYNC.rp[c.id]; }
      }
      SYNC.gen++; // يعيد الحفظ مباشرة بالإصدارات الجديدة
    } else {
      var sv = await fetchServer(); S = buildState(sv); migrate(); await refreshUrls(); dirty = false; SYNC.gen++; rr0();
    }
  }

  /* ---------- المرفقات ---------- */
  var MIME_OK = /^(image\/(jpeg|png|webp|gif)|application\/pdf|application\/msword|application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document)$/;
  function extOf(m, name) { return ({ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "application/pdf": "pdf", "application/msword": "doc", "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx" })[m] || (String(name || "").split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5); }
  function compress(file, hq) {
    return new Promise(function (ok) {
      if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return ok(file);
      var im = new Image(); im.onerror = function () { ok(file); };
      im.onload = function () { var mx = hq ? 2400 : 2000, k = Math.min(1, mx / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); c.toBlob(function (b) { ok(b && b.size < file.size ? b : file); }, "image/jpeg", hq ? 0.92 : 0.85); };
      im.src = URL.createObjectURL(file);
    });
  }
  /* صورة الضيف تبقى داخل ملفه على الجهاز، وتُرفع بعد التسجيل (liftImages) */
  async function guestImg(file) { if (!/^image\//.test(file.type)) { toast("أضف صورة"); return null; } return new Promise(function (ok) { var im = new Image(), u = URL.createObjectURL(file); im.onerror = function () { toast("تعذر فتح الصورة"); ok(null); }; im.onload = function () { var k = Math.min(1, 1700 / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL("image/jpeg", 0.82)); }; im.src = u; }); }
  async function putFile(blob, name, mime) {
    var path = USER.id + "/" + new Date().getFullYear() + "/" + uuid() + "." + extOf(mime, name);
    var r = await sb.storage.from(BUCKET).upload(path, blob, { contentType: mime, upsert: false });
    if (r.error) throw r.error;
    var ins = await sb.from("evidence").insert({ path: path, name: String(name || "").slice(0, 255), mime: mime, size_bytes: blob.size });
    if (ins.error) console.warn(ins.error);
    /* v49: ما رُفع في هذه الجلسة لا يُنظَّف تلقائياً، فقد يكون بانتظار وضعه في تقرير */
    var s = await sb.storage.from(BUCKET).createSignedUrl(path, SIGN_TTL);
    return { path: path, url: s.data ? s.data.signedUrl : "" };
  }
  async function cloudUp(file, hq) {
    window.__upN = (window.__upN || 0) + 1;
    try {
      /* صورة مختارة من «صوري»: يُستخدم ملفها المحفوظ نفسه ولا تُرفع نسخة ثانية */
      try { var bk = file && (file.name + "|" + file.size), old = bk && V37BK.get(bk); if (old && old.path && old.url) { V37BK.delete(bk); return { id: old.path, path: old.path, url: old.url }; } } catch (e) {}
      var r = await cloudUp0(file, hq);
      /* بصمة الملف الأصلي لتنبيه الصورة المكررة */
      try { if (r && r.path && /^image\//.test(file.type)) { var h = await fHash(file); if (h) (S.meta.v44h = S.meta.v44h || {})[r.path] = h; } } catch (e) {}
      return r;
    } finally { window.__upN--; if (window.pickHold) window.pickHold(4000); }
  }
  async function cloudUp0(file, hq) {
    if (!file) return null;
    if (!MIME_OK.test(file.type)) { toast("نوع الملف غير مدعوم. المسموح: صور، PDF، Word"); return null; }
    if (GUEST && !USER) { var gu = await guestImg(file); return gu ? { id: "", url: gu } : null; }
    if (OFFLINE_MODE || !navigator.onLine) { var u = await shrink(file, hq); if (u) toast("غير متصل: سيُرفع الملف تلقائياً عند عودة الاتصال"); return u ? { id: "", url: u } : null; }
    var blob = await compress(file, hq), mime = blob === file ? file.type : "image/jpeg";
    if (blob.size > MAXMB * 1048576) { toast("حجم الملف أكبر من " + MAXMB + " ميغابايت"); return null; }
    try { var r = await putFile(blob, file.name, mime); return { id: r.path, path: r.path, url: r.url }; }
    catch (e) { console.warn(e); toast("تعذر رفع الملف. حاول مرة أخرى"); return null; }
  }
  function dataUrlToBlob(d) { var m = /^data:([^;,]+)(;base64)?,(.*)$/.exec(d); if (!m) return null; var raw = m[2] ? atob(m[3]) : decodeURIComponent(m[3]); var u = new Uint8Array(raw.length); for (var i = 0; i < raw.length; i++) u[i] = raw.charCodeAt(i); return new Blob([u], { type: m[1] }); }
  async function liftImages() {   // يرفع الصور المضمّنة (من نسخة احتياطية أو بيانات محلية قديمة) إلى التخزين
    var list = []; walkFiles(S, function (o) { if (o.path) return; var d = typeof o.data === "string" && o.data.indexOf("data:") === 0 ? o.data : (typeof o.url === "string" && o.url.indexOf("data:") === 0 ? o.url : ""); if (d) list.push([o, d]); });
    var same = new Map();
    for (var i = 0; i < list.length; i++) {
      var o = list[i][0], blob = dataUrlToBlob(list[i][1]); if (!blob) continue;
      var mime = MIME_OK.test(blob.type) ? blob.type : "image/jpeg";
      var r = same.get(list[i][1]) || await putFile(blob, o.name || "image", mime); same.set(list[i][1], r); /* الصورة المكررة تُرفع مرة واحدة */
      o.path = r.path; o.id = r.path; o.url = r.url; delete o.data; if (!o.type) o.type = mime;
    }
    if (list.length) setTimeout(rr0, 0);
  }
  async function refreshUrls() {
    if (!sb || !USER) return; fixPaths(); var objs = []; walkFiles(S, function (o) { if (o.path) objs.push(o); });
    for (var i = 0; i < objs.length; i += 100) {
      var part = objs.slice(i, i + 100), r = await sb.storage.from(BUCKET).createSignedUrls(part.map(function (o) { return o.path; }), SIGN_TTL);
      if (r.error || !r.data) continue;
      var map = {}, bad = {}; r.data.forEach(function (x) { if (x && x.path && x.signedUrl) map[x.path] = x.signedUrl; else if (x && x.path && x.error) bad[x.path] = 1; });
      part.forEach(function (o) { if (map[o.path]) { o.url = map[o.path]; delete o.missing; } else if (bad[o.path]) o.missing = true; });
    }
  }
  function fixPaths() { walkFiles(S, function (o) { if (!o.path && typeof o.id === "string" && /^[0-9a-f-]{36}\/.+\..+$/i.test(o.id)) o.path = o.id; if (!o.path && typeof o.url === "string") { var m = /\/object\/sign\/evidence\/([^?]+)/.exec(o.url); if (m) o.path = decodeURIComponent(m[1]); } }); }
  /* v47: ملفات سلة المحذوفات تُحفظ حتى تنتهي مدتها (اسم الحقل tp حتى لا تصل إلى زائر رابط المشاركة) */
  function trashPaths() { var L = []; ((S.meta || {}).trash47 || []).forEach(function (t) { if (t && t.tp) L.push(t.tp); if (t && t.og && t.og.tp) L.push(t.og.tp); }); return L; }
  C.sign = async function (L) { var M = {}; if (!sb || !USER || OFFLINE_MODE) return M; for (var i = 0; i < L.length; i += 100) { var r = await sb.storage.from(BUCKET).createSignedUrls(L.slice(i, i + 100), 3600); (r.data || []).forEach(function (x) { if (x && x.path && x.signedUrl) M[x.path] = x.signedUrl; }); } return M; };
  async function cleanupFiles() {
    if (picking()) return; /* صور قيد الإضافة: لا يُحذف شيء الآن */
    fixPaths();
    var ref = {}; walkFiles(S, function (o) { if (o.path) ref[o.path] = 1; if (typeof o.id === "string") ref[o.id] = 1; });
    /* الصور المستخدمة في النسخ اليومية (السحابية والمحلية) لا تُحذف حتى تنتهي النسخة */
    try { var sp = await sb.from("snapshots").select("paths").eq("owner_id", USER.id); if (sp.error) return; (sp.data || []).forEach(function (r) { (r.paths || []).forEach(function (p) { ref[p] = 1; }); }); } catch (e) { return; }
    /* v49: صور الملف السابق بعد «ابدأ من جديد» تبقى حتى تنتهي مدته */
    try { var rs = await sb.from("portfolio_resets").select("paths").eq("owner_id", USER.id); if (rs.error && rs.error.code !== "PGRST205" && rs.error.code !== "42P01") return; (rs.data || []).forEach(function (r) { (r.paths || []).forEach(function (p) { ref[p] = 1; }); }); } catch (e) { return; }
    try { JSON.parse(localStorage.getItem("snaps") || "[]").forEach(function (x) { walkFiles(JSON.parse(x.s), function (o) { if (o.path) ref[o.path] = 1; }); }); } catch (e) {}
    trashPaths().forEach(function (p) { ref[p] = 1; });
    var drop = Object.keys(SYNC.known).filter(function (p) { return !ref[p]; });
    if (!drop.length || picking()) return;
    var r = await sb.storage.from(BUCKET).remove(drop);
    if (!r.error) { await sb.from("evidence").delete().in("path", drop); drop.forEach(function (p) { delete SYNC.known[p]; }); }
  }

  /* ---------- النسخ اليومية السحابية (آخر ٧ أيام) ---------- */
  function today() { return new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10); }
  async function snapDaily() {
    if (!sb || !USER || VIEW_OK || OFFLINE_MODE || SYNC.snapDay === today()) return;
    try {
      var paths = {}; walkFiles(S, function (o) { if (o.path) paths[o.path] = 1; });
      trashPaths().forEach(function (p) { paths[p] = 1; });
      var n = 0; for (var k in (S.ev || {})) n += (S.ev[k] || []).length;
      var r = await sb.from("snapshots").upsert({ owner_id: USER.id, day: today(), data: JSON.parse(ser(S)), reports: n, paths: Object.keys(paths) });
      if (!r.error) SYNC.snapDay = today(); else console.warn("snapshot", r.error);
    } catch (e) { console.warn("snapshot", e); }
  }
  C.snapList = async function () { if (!sb || !USER || VIEW_OK) return null; var r = await sb.from("snapshots").select("day,reports,created_at").eq("owner_id", USER.id).order("day", { ascending: false }); return r.error ? null : r.data; };
  C.snapGet = async function (day) { var r = await sb.from("snapshots").select("data").eq("owner_id", USER.id).eq("day", day).single(); return r.error ? null : r.data.data; };
  C.refreshUrls = function () { return refreshUrls(); };
  /* دوال Supabase (مثل المساعد الذكي): المفتاح السري على الخادم فقط */
  /* ---------- عرض ملف بالرابط (للزائر) ---------- */
  async function bootShare() {
    var d = null, st = 0;
    try { var res = await fetch(CFG.SUPABASE_URL.replace(/\/$/, "") + "/functions/v1/share-view", { method: "POST", headers: { "Content-Type": "application/json", apikey: CFG.SUPABASE_ANON_KEY, Authorization: "Bearer " + CFG.SUPABASE_ANON_KEY }, body: JSON.stringify({ t: SHARE }) }); st = res.status; d = await res.json(); } catch (e) { d = null; }
    if (!d || d.error) { GATE = { v: "error", msg: st === 410 ? "انتهت صلاحية هذا الرابط. اطلب من المعلم رابطاً جديداً." : st === 404 ? "هذا الرابط غير صالح أو أُوقف من صاحبه." : st ? "تعذر فتح الملف الآن. أعد المحاولة بعد قليل." : "تعذر الاتصال. تحقق من الإنترنت ثم أعد المحاولة." }; drawGate(); return; }
    VIEW_OK = true;
    S = buildState({ pf: { data: d.data || {}, version: 0 }, rp: d.reports || [], ev: [] });
    try { TS = normTs(d.theme || {}); TH = TS.cur; } catch (e) {}
    try { migrate(); } catch (e) {} applyTheme();
    walkFiles(S, function (o) { if (o.path) { if (d.urls && d.urls[o.path]) { o.url = d.urls[o.path]; delete o.missing; } else o.missing = true; } });
    window.SHARE_OPTS = d.opts || {}; GATE = null; loaded = true; document.body.classList.remove("gate"); await loadCal();
    window.render = function () { if (window.shareView) window.shareView(); };
    window.render();
  }
  /* ---------- إدارة روابط المشاركة (للمعلم) ---------- */
  C.shareList = async function () { if (!sb || !USER || VIEW_OK) return null; var r = await sb.from("share_links").select("id,token,label,hide_incomplete,hide_students,expires_at,revoked,views,last_view_at,created_at").eq("owner_id", USER.id).order("created_at", { ascending: false }); return r.error ? null : r.data; };
  C.shareCreate = async function (o) { if (!sb || !USER || VIEW_OK) return null; var r = await sb.from("share_links").insert({ label: String(o.label || "").slice(0, 80), hide_incomplete: !!o.hide_incomplete, hide_students: o.hide_students !== false, expires_at: o.expires_at || null }).select("id,token"); if (r.error) return null; return Array.isArray(r.data) ? r.data[0] : r.data; };
  C.shareSet = async function (id, patch) { if (!sb || !USER) return false; var p = {}; ["label", "hide_incomplete", "hide_students", "expires_at", "revoked"].forEach(function (k) { if (k in patch) p[k] = patch[k]; }); var r = await sb.from("share_links").update(p).eq("id", id); return !r.error; };
  C.shareDel = async function (id) { if (!sb || !USER) return false; var r = await sb.from("share_links").delete().eq("id", id); return !r.error; };
  C.fn = async function (name, body) {
    if (!sb || !USER || OFFLINE_MODE || VIEW_OK) return null;
    C.fnErr = "";
    try { var r = await sb.functions.invoke(name, { body: body }); if (r.error) { C.fnErr = (r.error.context && r.error.context.status) || "net"; return null; } return r.data && !r.data.error ? r.data : null; } catch (e) { return null; }
  };
  C.snapNow = async function () { SYNC.snapDay = ""; await snapDaily(); return SYNC.snapDay === today(); };

  /* ---------- ترحيل البيانات المحلية القديمة ---------- */
  function offerLegacy() {
    var raw = null; try { raw = localStorage.getItem("portfolio"); } catch (e) {}
    if (!raw) return; var done = ""; try { done = localStorage.getItem("portfolio_migrated_to") || ""; } catch (e) {}
    if (done.indexOf(USER.id) >= 0) return;
    var old; try { old = JSON.parse(raw); } catch (e) { return; }
    var n = 0; for (var k in (old.ev || {})) n += (old.ev[k] || []).length;
    var hasMine = Object.keys(S.ev || {}).some(function (k) { return (S.ev[k] || []).some(function (e) { return e && !e.sd; }); });
    if (!n || hasMine) return;
    modal('<h3>📦 وجدنا ملف إنجاز محفوظاً على هذا الجهاز</h3><p>يحتوي على <b>' + n + '</b> تقريراً من الاستخدام السابق دون حساب. هل تريد نقله إلى حسابك ليُحفظ سحابياً؟</p><p class="sm">لن تُحذف النسخة المحلية؛ يمكنك تنزيل نسخة احتياطية منها أولاً.</p><div class="bar"><button class="pri" onclick="CLOUD.migrateLegacy()">نقل إلى حسابي</button><button onclick="CLOUD.legacyBackup()">تنزيل نسخة احتياطية أولاً</button><button onclick="CLOUD.legacySkip()">لاحقاً</button></div>');
  }
  C.legacyBackup = function () { try { saveFile("backup-local-portfolio.json", new Blob([localStorage.getItem("portfolio")], { type: "application/json" })); } catch (e) {} };
  C.legacySkip = function () { mClose(); };
  C.migrateLegacy = async function () {
    mClose(); var old = JSON.parse(localStorage.getItem("portfolio"));
    var keepMeta = S.meta || {}; S = Object.assign({ meta: {}, ev: {} }, unpackImages(old)); S.meta = Object.assign({}, keepMeta, old.meta || {});
    try { var t = localStorage.getItem("theme"); if (t) { TS = normTs(JSON.parse(t)); TH = TS.cur; SV = { cur: Object.assign({}, TH), tpl: TS.tpl }; applyTheme(); SYNC.themeJ = themeJson(); } } catch (e) {}
    migrate(); touch(); rr0(); toast("جارٍ نقل البيانات ورفع الصور…");
    await window.save();
    try { localStorage.setItem("portfolio_migrated_to", (localStorage.getItem("portfolio_migrated_to") || "") + " " + USER.id); } catch (e) {}
    toast(dirty ? "سيُستكمل النقل عند عودة الاتصال" : "تم نقل ملف الإنجاز إلى حسابك");
  };

  /* ---------- العمل دون اتصال عند تعذر الوصول للخادم ---------- */
  async function openOfflineCopy(why) {
    var uid = ""; try { uid = localStorage.getItem("cloud_last_uid") || ""; } catch (e) {}
    var cache = uid ? await IDB.get("u:" + uid) : null;
    if (!cache || !cache.S) { GATE = { v: "error", msg: why + " لا توجد نسخة محفوظة على هذا الجهاز." }; drawGate(); return; }
    GATE = { v: "error", msg: why, offline: true, who: cache.name || cache.email || "" }; drawGate();
  }
  C.useOffline = async function () {
    var uid = localStorage.getItem("cloud_last_uid"), cache = await IDB.get("u:" + uid);
    OFFLINE_MODE = true; BASE = cache.base || null; USER = { id: uid, email: cache.email }; PROF = { full_name: cache.name, role: "teacher", status: "approved", plan: cache.plan };
    S = Object.assign({ meta: {}, ev: {} }, JSON.parse(cache.S)); try { TS = normTs(JSON.parse(cache.T)); TH = TS.cur; } catch (e) {}
    dirty = !!cache.dirty; migrate(); applyTheme(); GATE = null; loaded = true; document.body.classList.remove("gate"); render(); userBar(); setSt("offline");
    toast("بدون نت: تعمل على نسخة جهازك، وتُرفع تعديلاتك لما يرجع الاتصال");
  };

  /* ---------- شاشات الدخول والتسجيل والحالة ---------- */
  var STAGES = ["رياض الأطفال", "ابتدائي", "متوسط", "ثانوي", "أخرى"];
  function head(t, sub) { return '<h1 class="lgt lgu" style="--d:.1s">' + E(t) + "</h1>" + (sub ? '<p class="ag-sub lgu" style="--d:.16s">' + sub + "</p>" : ""); }
  function drawGate() {
    var g = GATE || { v: "loading" }, h = "";
    document.body.classList.remove("isadm"); var ub = qs("#cbar"); if (ub) ub.remove();
    if (g.v === "loading") h = head("جارٍ التحميل") + '<div class="ag-load"><span class="spin"></span> لحظات…</div>';
    else if (g.v === "login") h = "__LOGIN__";
    else if (g.v === "start") h = "__START__";
    else if (g.v === "signup") h = head("إنشاء حساب جديد") + '<div id="ag-closed"></div><form onsubmit="CLOUD.signup(event)" id="ag-form"><div class="ag-g2">'
      + '<div class="w">' + planPick(asked()) + '</div>'
      + '<label class="w">الاسم الكامل<input id="su-name" required maxlength="120" autocomplete="name"></label>'
      + '<label>البريد الإلكتروني<input id="su-email" type="email" required dir="ltr" autocomplete="email"></label>'
      + '<label>رقم الجوال (واتساب)<input id="su-phone" type="tel" dir="ltr" inputmode="tel" maxlength="20" placeholder="05xxxxxxxx" required autocomplete="tel"></label>'
      + '<label class="w">كلمة المرور<span class="q7pw"><input id="su-pass" type="password" required minlength="8" dir="ltr" autocomplete="new-password" placeholder="ثمانية أحرف على الأقل"><button type="button" aria-label="إظهار كلمة المرور" onclick="var i=this.previousElementSibling,s=i.type===\'password\';i.type=s?\'text\':\'password\';this.textContent=s?\'🙈\':\'👁\'">👁</button></span></label>'
      + '</div><div class="ag-type"><span>نوع المستخدم</span><label class="opt"><input type="radio" name="su-type" value="m" checked><span>👨‍🏫 معلم</span></label><label class="opt"><input type="radio" name="su-type" value="f"><span>👩‍🏫 معلمة</span></label></div>'
      + '<details class="q7more" id="su-more"><summary>معلومات إضافية <i>(اختياري)</i></summary><div class="ag-g2">'
      + '<label class="w">اسم المدرسة<input id="su-school" maxlength="150"></label>'
      + '<label>المرحلة الدراسية<select id="su-stage"><option value="">— اختر —</option>' + STAGES.map(function (s) { return "<option>" + s + "</option>"; }).join("") + "</select></label>"
      + '<label>التخصص<input id="su-spec" maxlength="100" placeholder="مثال: الدراسات الإسلامية"></label>'
      + '<label class="w">الإدارة التعليمية<select id="su-edu"><option value="">اختر إدارتك</option><option value="إدارة التعليم بمنطقة الرياض">منطقة الرياض</option><option value="إدارة التعليم بمنطقة مكة المكرمة">منطقة مكة المكرمة</option><option value="إدارة التعليم بمحافظة جدة">محافظة جدة</option><option value="إدارة التعليم بمحافظة الطائف">محافظة الطائف</option><option value="إدارة التعليم بمنطقة المدينة المنورة">منطقة المدينة المنورة</option><option value="إدارة التعليم بالمنطقة الشرقية">المنطقة الشرقية</option><option value="إدارة التعليم بمحافظة الأحساء">محافظة الأحساء</option><option value="إدارة التعليم بمنطقة القصيم">منطقة القصيم</option><option value="إدارة التعليم بمنطقة عسير">منطقة عسير</option><option value="إدارة التعليم بمنطقة تبوك">منطقة تبوك</option><option value="إدارة التعليم بمنطقة حائل">منطقة حائل</option><option value="إدارة التعليم بمنطقة الحدود الشمالية">منطقة الحدود الشمالية</option><option value="إدارة التعليم بمنطقة جازان">منطقة جازان</option><option value="إدارة التعليم بمنطقة نجران">منطقة نجران</option><option value="إدارة التعليم بمنطقة الباحة">منطقة الباحة</option><option value="إدارة التعليم بمنطقة الجوف">منطقة الجوف</option></select></label>'
      + '</div></details>'
      + '<div class="ag-err" id="ag-err"></div><button class="pri ag-main" type="submit">أنشئ حسابي</button></form>';
    else if (g.v === "forgot") h = head("استعادة كلمة المرور", "أدخل بريدك وسنرسل لك رابطاً لتعيين كلمة مرور جديدة.") + '<form onsubmit="CLOUD.forgot(event)"><label>البريد الإلكتروني<input id="ag-email" type="email" required dir="ltr"></label><div class="ag-err" id="ag-err"></div><button class="pri ag-main" type="submit">إرسال الرابط</button></form><div class="ag-links"><a href="javascript:CLOUD.go(\'login\')">رجوع لتسجيل الدخول</a></div>';
    else if (g.v === "reset") h = head("تعيين كلمة مرور جديدة") + '<form onsubmit="CLOUD.reset(event)"><label>كلمة المرور الجديدة<input id="rp-1" type="password" required minlength="8" dir="ltr" autocomplete="new-password"></label><label>تأكيدها<input id="rp-2" type="password" required minlength="8" dir="ltr" autocomplete="new-password"></label><div class="ag-err" id="ag-err"></div><button class="pri ag-main" type="submit">حفظ كلمة المرور</button></form>' + (g.back ? '<div class="ag-links"><a href="javascript:CLOUD.recheck()">رجوع دون تغيير</a></div>' : "");
    else if (g.v === "status" && PROF && PROF.status === "pending") h = pendingHtml();
    else if (g.v === "status") {
      var st = PROF && PROF.status, box = { pending: ["⏳", "حسابك بانتظار موافقة مدير النظام", "تم استلام طلب تسجيلك بنجاح. ستتمكن من الدخول إلى ملف إنجازك فور اعتماد الحساب."], rejected: ["✕", "تم رفض طلب التسجيل", ""], archived: ["🗄", "حسابك مؤرشف", "ملفك محفوظ ولم يُحذف منه شيء. لاسترجاعه تواصل مع مدير النظام."], suspended: ["⏸", "الحساب موقوف مؤقتاً", "بياناتك محفوظة ولم تُحذف، وستعود عند إعادة تفعيل الحساب."] }[st] || ["!", "حالة الحساب غير معروفة", ""];
      h = head("حالة الحساب") + '<div class="ag-st ' + E(st) + '"><div class="ic">' + box[0] + "</div><b>" + box[1] + "</b><p>" + box[2] + "</p>" + (PROF && PROF.status_reason ? '<p class="rs">السبب: ' + E(PROF.status_reason) + "</p>" : "") + '<p class="sm">' + E(PROF && PROF.full_name || "") + " · " + E(PROF && PROF.email || "") + '</p></div><div class="bar ag-c"><button class="pri" onclick="CLOUD.recheck()">🔄 تحديث الحالة</button>' + (st === "archived" && CFG.SUPPORT_EMAIL ? '<a class="b" href="mailto:' + E(CFG.SUPPORT_EMAIL) + '">✉ تواصل مع المدير</a>' : "") + '<button onclick="CLOUD.logout()">تسجيل الخروج</button></div>';
    }
    else if (g.v === "done") h = head(g.title || "تم") + '<div class="ag-st pending"><div class="ic">✔</div><b>' + E(g.title || "") + "</b><p>" + E(g.msg || "") + '</p></div><div class="bar ag-c"><button class="pri" onclick="CLOUD.go(\'login\')">تسجيل الدخول</button></div>';
    else if (g.v === "error") h = head("تعذر المتابعة") + '<div class="ag-st suspended"><div class="ic">!</div><p>' + E(g.msg || "") + "</p></div>" + '<div class="bar ag-c"><button class="pri" onclick="location.reload()">إعادة المحاولة</button>' + (g.offline ? '<button onclick="CLOUD.useOffline()">فتح نسختي على هذا الجهاز' + (g.who ? " (" + E(g.who) + ")" : "") + "</button>" : "") + "</div>";
    document.body.classList.add("gate");
    var back = function () { if (doorOn() && (g.v === "login" || g.v === "signup")) { var a = document.createElement("p"); a.className = "q6bk"; a.innerHTML = '<a href="javascript:CLOUD.guestBack()">رجوع للملف السريع</a>'; var bx = qs("#app .lgc") || qs("#app"); bx.appendChild(a); } };
    if (h === "__LOGIN__") { qs("#app").innerHTML = loginHtml(g); lgAnim(); loadAnnouncement(); back(); return; }
    if (h === "__START__") { qs("#app").innerHTML = startHtml(g.resume); return; }
    var tabs = g.v === "signup" ? '<div class="lgtg lgu" style="--d:.05s"><span onclick="CLOUD.go(\'login\')">دخول</span><span class="on">اشتراك جديد</span></div>' : "";
    qs("#app").innerHTML = '<div class="lgx lgv-' + g.v + '"><div class="lgc ag">' + tabs + h + "</div>" + brandHtml() + "</div>"; lgAnim(); back();
    if (g.v === "login") loadAnnouncement();
    if (g.v === "signup") checkOpen();
  }
  var LGH = [["ملفك كامل", "في جلسة واحدة"], ["شواهدك جاهزة", "على مادتك وصفّك"], ["تقاريرك مكتوبة", "عدّل عليها فقط"], ["اطبع ملفك", "بباركود بدل الصور"], ["استورد ملفك", "والإحصائيات تكتب نفسها"]];
  function lgSvg() { return '<svg width="42" height="42" viewBox="0 0 44 44" aria-hidden="true"><rect x="7" y="5" width="22" height="28" rx="3" fill="#fff"/><rect x="11" y="10" width="14" height="6" rx="1" fill="#1b2b48"/><rect x="11" y="19" width="14" height="2" rx="1" fill="#c9d2e0"/><rect x="11" y="23" width="10" height="2" rx="1" fill="#c9d2e0"/><circle cx="29" cy="30" r="10" fill="#0f1f3a" stroke="#e9b949" stroke-width="2.5"/><path class="lghand" d="M29 24v6l4 2" stroke="#e9b949" stroke-width="2.2" fill="none" stroke-linecap="round"/><path class="lgsp" d="M2 26h6M1 31h7M3 36h6" stroke="#e9b949" stroke-width="2" stroke-linecap="round"/></svg>'; }
  function loginHtml(g) {
    var hr = new Date().getHours(), nm = "", em = g.email || ""; try { nm = localStorage.getItem("lgName") || ""; if (!/^[\u0621-\u064A ]+$/.test(nm)) nm = ""; if (!em) em = localStorage.getItem("lgEmail") || ""; } catch (e) {}
    var chips = [["✅", "١١ عنصراً كاملة", "fr"], ["🗂", "٣٦ شاهداً على مادتك"], ["📊", "إحصائيات تلقائية"], ["▦", "طباعة بالباركود"], ["📅", "تقويم ١٤٤٨ مدمج"], ["📝", "تقارير مكتوبة جاهزة", "nw"]];
    var bg = "<s></s><s></s>", k; for (k = 0; k < 14; k++) bg += '<i style="left:' + ((k * 37 + 9) % 100) + "%;width:" + (3 + k % 5) + "px;height:" + (3 + k % 5) + "px;animation-duration:" + (8 + k % 7) + "s;animation-delay:-" + (k * 1.9 % 11).toFixed(1) + 's"></i>';
    return '<div class="lgx lgv-login"><div class="lgc"><div class="lgbgm" aria-hidden="true">' + bg + '</div>'
      + '<div class="lgmh lgu" style="--d:0s"><span class="lgmlogo"><svg viewBox="0 0 24 24" fill="none" stroke="#E3BB5E" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h4"/><path d="M14 3l5 5v3"/><path d="M8 9h5M8 13h3"/><circle cx="17" cy="17" r="4"/><path d="M17 15v2l1.3 1"/></svg></span><span><b>ملف الأداء الوظيفي</b><small>العام الدراسي ١٤٤٨هـ</small></span></div>'
      + '<h1 class="lgu" style="--d:.12s">' + (g.note ? E(g.note) : 'أكمل ملفك <span class="lgul">من حيث توقفت<i></i></span>') + '</h1><div id="ag-ann"></div>'
      + '<div class="lgtg lgu" style="--d:.2s"><span class="on">دخول</span><span onclick="location.href=\'welcome.html#price\'">اشتراك جديد</span></div>'
      + '<form onsubmit="CLOUD.login(event)"><label class="lgu" style="--d:.28s">البريد الإلكتروني<span class="lgf"><i><b class="lgie">✉</b><svg class="lgis" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg></i><input id="ag-email" type="email" autocomplete="username email" inputmode="email" autocapitalize="off" required dir="ltr" placeholder="name@moe.gov.sa" value="' + E(em) + '"></span></label>'
      + '<label class="lgu" style="--d:.36s">كلمة المرور<span class="lgf"><i><b class="lgie">🔒</b><svg class="lgis" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg></i><input id="ag-pass" type="password" autocomplete="current-password" required minlength="6" dir="ltr" onkeyup="var c=document.getElementById(\'lgcaps\');if(c&&event.getModifierState)c.style.display=event.getModifierState(\'CapsLock\')?\'block\':\'none\'"><button type="button" class="lgeye" aria-label="إظهار كلمة المرور" onclick="CLOUD.eye(this)"><b class="lgie">👁</b><svg class="lgis" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg></button></span><small id="lgcaps" class="lgcaps">⇪ زر الحروف الكبيرة مفعّل</small></label>'
      + '<div class="lgrow lgu" style="--d:.42s"><label class="lgchk"><input type="checkbox" id="ag-rem" ' + (em || /Mobi|iPhone|Android/i.test(navigator.userAgent) ? "checked" : "") + '> تذكّرني</label><a href="javascript:CLOUD.go(\'forgot\')">نسيت كلمة المرور؟</a></div>'
      + '<div class="ag-err" id="ag-err"></div><button class="lgbt lgu" style="--d:.5s" type="submit"><span>افتح ملفي</span> <b>←</b></button></form>' + '<button type="button" class="lggo lgu" style="--d:.56s" onclick="CLOUD.gLogin()"><svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg> <span>المتابعة بحساب Google</span></button>'
      + '<div class="lgmcr lgu" style="--d:1.35s">تصميم أ / محمد بادي العصيمي</div>'
      + '<p class="lgnew lgu" style="--d:.7s">ليس لديك حساب؟ <a href="welcome.html">شوف النماذج والأسعار</a></p></div>'
      + brandHtml() + '</div>';
  }
  function startHtml(resume) {
    var f = function (k, t, a, ex, opt) { return "<label>" + t + (opt ? " <i>(اختياري)</i>" : "") + '<input id="dr-' + k + '" maxlength="120" autocomplete="' + a + '" placeholder="مثال: ' + ex + '"' + (opt ? "" : " required") + "></label>"; };
    var dots = "", i; for (i = 0; i < 14; i++) dots += '<i class="q7dot" aria-hidden="true" style="left:' + ((i * 37 + 9) % 100) + "%;width:" + (2 + i % 5) + "px;height:" + (2 + i % 5) + "px;animation-duration:" + (6 + i % 8) + "s;animation-delay:-" + (i * 1.7 % 9).toFixed(1) + 's"></i>';
    /* العائد يرى اسمه ومادته ومدرسته على الغلاف، والزائر الجديد يرى المثال */
    var M = (resume != null && S && S.meta) || null, own = !!(M && M.tname);
    var cn = own ? "أ. " + String(M.tname).replace(/^أ\s*[./]\s*/, "") : "أ. محمد العصيمي", cj = own ? String(M.q5sub || M.sub || "") : "الدراسات الإسلامية", cs = own ? String(M.sch || "") : "مدرسة السلام الابتدائية";
    /* تقدّم العائد مكان المميزات */
    var P = null; try { if (own) P = window.Q58.prog(); } catch (e) {}
    var nw = String(resume || "").replace(/^أ\s*[./]\s*/, "").trim().split(/\s+/), fn = /^(عبد|أبو|ابو|أم|ام)$/.test(nw[0]) && nw[1] ? nw[0] + " " + nw[1] : nw[0];
    var ar = function (n) { return String(n).replace(/\d/g, function (c) { return "٠١٢٣٤٥٦٧٨٩"[c]; }); };
    if (P) P.hi = fn;
    var side = P ? '<div class="q8p"><p>' + (P.n ? '<b>' + ar(P.n) + '</b> من ' + ar(P.t) + ' صفحة جاهزة' : '<b>' + ar(P.t) + '</b> صفحة تنتظر صورك') + '</p><i><u style="width:' + Math.round(P.n / P.t * 100) + '%"></u></i><small>' + (P.n >= P.t ? "ملفك مكتمل، راجعه واطبعه" : P.next ? (P.n ? "التالي: " : "ابدأ بـ: ") + "<b>" + E(P.next) + "</b>" : "والباقي تركته فاضي") + '</small></div>'
      : '<ul id="q7fs"><li><b>📊</b>إحصائيات تلقائية</li><li><b>🗂</b>٣٦ شاهداً على مادتك</li><li><b>▦</b>طباعة بالباركود</li></ul>';
    return '<div class="q6d' + (resume == null ? "" : " q6rs") + (P ? " v88" : "") + '">' + dots + '<i class="q6r" aria-hidden="true"></i><div class="q6dl">' + lgSvg() + "<div><b>ملف الأداء الوظيفي</b><small>العام الدراسي ١٤٤٨هـ</small></div></div>"
      + (P ? window.LIVE.start(P, cn, cj, cs) : '<div class="q6dh"><h1>' + (resume == null ? "اكتب اسمك،<br><em>وملفك يتجهز</em>" : "ملفك<br><em>ينتظرك</em>") + '</h1><p>' + (P ? (P.n >= P.t ? "كل صفحاتك جاهزة" : "باقي تضيف صورك") : "فقط ضيف صورك") + '</p><div class="q7cv"><div aria-hidden="true"><b>ملف الأداء<br>الوظيفي</b><em id="q7cn">' + E(cn) + '</em><i id="q7cj">' + E(cj) + '</i><i id="q7cs">' + E(cs) + '</i></div>' + side + '</div></div>')
      + (resume == null ? '<div class="q6df"><form onsubmit="CLOUD.guestStart(event)">' + f("tname", "اسمك", "name", "محمد العصيمي") + f("sch", "مدرستك", "organization", "مدرسة السلام الابتدائية") + f("q5sub", "مادتك", "off", "الدراسات الإسلامية", true) + '<button type="submit">افتح ملفي</button></form>'
      + '<div class="q6da"><a href="javascript:CLOUD.go(\'login\')">عندي حساب</a><a href="javascript:CLOUD.go(\'signup\')">الملف المفصّل<small>كل الشواهد، وياخذ وقت أطول</small></a></div></div>' : '<div class="q6df"><form onsubmit="event.preventDefault();LIVE.dive(CLOUD.guestBack)">' + (P && !P.n ? "" : "<p>" + (fn ? "أهلاً " + E(fn) + "، " : "") + "شغلك محفوظ على هذا الجهاز</p>") + '<button type="submit">' + (P && !P.n ? "ابدأ ملفك" : P && P.n >= P.t ? "افتح ملفك" : "كمّل ملفك") + '</button></form><div class="q6da"><a href="javascript:CLOUD.go(\'login\')">عندي حساب</a><a href="javascript:CLOUD.go(\'signup\')">الملف المفصّل<small>كل الشواهد، وياخذ وقت أطول</small></a></div></div>')
      + '<div class="q6dc">تصميم أ / محمد بادي العصيمي</div></div>';
  }
  /* كلمة المرور تخضرّ أول ما توصل ثمانية أحرف */
  document.addEventListener("input", function (e) {
    if (e.target.id !== "su-pass") return;
    var w = e.target.closest(".q7pw"); if (w) w.classList.toggle("ok", e.target.value.length >= 8);
  });
  /* الغلاف في صفحة البداية يتغير مع الكتابة */
  document.addEventListener("input", function (e) {
    if (!/^dr-(tname|sch|q5sub)$/.test(e.target.id || "")) return;
    var v = function (k) { var el = qs("#dr-" + k); return el ? el.value.trim() : ""; };
    var set = function (id, t) { var el = qs("#" + id); if (el) el.textContent = t; };
    var n = v("tname"), sc = v("sch"), sub = v("q5sub"), any = n || sc || sub;
    set("q7cn", any ? (n ? "أ. " + n.replace(/^أ\s*[./]\s*/, "") : "") : "أ. محمد العصيمي");
    set("q7cj", any ? sub : "الدراسات الإسلامية");
    set("q7cs", any ? sc : "مدرسة السلام الابتدائية");
  });
  /* المميزات جنب الغلاف: تتبدل وحدة وحدة بالتلاشي */
  var FEATS = [["📊", "إحصائيات تلقائية"], ["🗂", "٣٦ شاهداً على مادتك"], ["▦", "طباعة بالباركود"], ["📅", "تقويم ١٤٤٨ مدمج"], ["📝", "تقارير مكتوبة جاهزة"], ["🎨", "٣٥ قالباً"], ["📄", "تصدير PDF و Word"]], ftN = 0;
  setInterval(function () {
    var u = qs("#q7fs"); if (!u || document.hidden) return;
    var li = u.children[ftN % 3], f = FEATS[(ftN + 3) % FEATS.length]; ftN++;
    li.classList.add("out");
    setTimeout(function () { li.innerHTML = "<b>" + f[0] + "</b>" + f[1]; [].forEach.call(u.children, function (x) { x.classList.remove("new"); }); li.classList.remove("out"); li.classList.add("new"); }, 350);
  }, 1600);
  function brandHtml() {
    var chips = [["✅", "١١ عنصراً كاملة", "fr"], ["🗂", "٣٦ شاهداً على مادتك"], ["📊", "إحصائيات تلقائية"], ["▦", "طباعة بالباركود"], ["📅", "تقويم ١٤٤٨ مدمج"], ["📝", "تقارير مكتوبة جاهزة", "nw"]];
    return ''
      + '<div class="lgr"><i class="lgring"></i><div class="lgb lgu" style="--d:.1s">' + lgSvg() + '<div><b>ملف الأداء الوظيفي</b><small>العام الدراسي ١٤٤٨هـ</small></div></div>'
      + '<div class="lgh lgu" id="lgh" style="--d:.2s">' + LGH[0][0] + '<br><span>' + LGH[0][1] + '</span></div>'
      + '<div class="lgm lgu" style="--d:.3s"><div class="lgcv" id="lgcv"><i></i><i></i><small>ملف الأداء</small></div><div><small>ملفك بعد الدخول</small><b id="lgtn">قالب «النخبة»</b><div class="lgpb"><i id="lgbar"></i></div><small><span id="lgcn">٠</span> من ٣٦ شاهداً · <span id="lgpc">٠</span>٪</small></div></div>'
      + '<div class="lgch">' + chips.map(function (c, i) { return '<span class="' + (c[2] || "") + '" style="--d:' + (.45 + i * .1) + 's"><b>' + c[0] + "</b>" + c[1] + "</span>"; }).join("") + '</div>'
      + '<div class="lgft lgu" style="--d:1.1s"><span>تصميم أ / محمد بادي العصيمي</span><span>٣٥ قالباً · PDF · Word</span></div></div>';
  }
  /* على الجوال: ثلاث مميزات تتبدل وحدة وحدة بالتلاشي، و«مجاني» ثابتة */
  function lgChips() {
    clearInterval(C.lgT3); var box = qs(".lgr .lgch"); if (!box || !window.matchMedia || !matchMedia("(max-width:820px)").matches) return;
    /* أسماء قصيرة حتى تتساوى المربعات ولا يلتف الكلام */
    var free = ["📝", "تقارير مكتوبة"], all = [["🗂", "٣٦ شاهداً"], ["📊", "إحصائيات"], ["▦", "باركود"], ["📅", "تقويم ١٤٤٨"], ["📝", "تقارير جاهزة"]], shown = [0, 1], nx = 2, turn = 0;
    var tile = function (c) { return "<b aria-hidden=\"true\">" + c[0] + "</b><em>" + c[1] + "</em>"; };
    box.className = "lgch q7ch";
    box.innerHTML = '<span class="fr">' + tile(free) + "</span>" + shown.map(function (i) { return "<span>" + tile(all[i]) + "</span>"; }).join("");
    C.lgT3 = setInterval(function () {
      if (!box.isConnected) return clearInterval(C.lgT3);
      while (shown.indexOf(nx) >= 0) nx = (nx + 1) % all.length;
      var slot = turn, el = box.children[slot + 1], i = nx; shown[slot] = i; nx = (nx + 1) % all.length; turn = 1 - turn;
      el.classList.add("out"); setTimeout(function () { el.innerHTML = tile(all[i]); el.classList.remove("out"); }, 450);
    }, 1900);
  }
  function lgAnim() {
    var r = qs(".lgr"); if (!r || window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) { var b0 = qs("#lgbar"); if (b0) b0.style.width = "78%"; return; }
    for (var i = 0; i < 14; i++) { var d = document.createElement("i"), z = 2 + Math.random() * 4; d.className = "lgdot"; d.style.cssText = "width:" + z + "px;height:" + z + "px;left:" + Math.random() * 100 + "%;animation-duration:" + (6 + Math.random() * 7) + "s;animation-delay:" + Math.random() * 6 + "s"; r.appendChild(d); }
    var ar = function (n) { return String(n).replace(/\d/g, function (x) { return "٠١٢٣٤٥٦٧٨٩"[x]; }); }, k = 0, j = 0, T = [["قالب «النخبة»", "#1d3b6b"], ["قالب «الواحة»", "#1f6b5a"], ["قالب «العنّاب»", "#7a2a3f"], ["قالب «الرمال»", "#a77b2f"]];
    clearInterval(C.lgT1); clearInterval(C.lgT2);
    lgChips();
    C.lgT1 = setInterval(function () { var h = qs("#lgh"); if (!h) return clearInterval(C.lgT1); k = (k + 1) % LGH.length; h.classList.add("out"); setTimeout(function () { h.innerHTML = LGH[k][0] + "<br><span>" + LGH[k][1] + "</span>"; h.classList.remove("out"); }, 350); }, 3000);
    var cv = qs("#lgcv"); if (cv) cv.style.background = T[0][1];
    C.lgT2 = setInterval(function () { var c = qs("#lgcv"), t = qs("#lgtn"); if (!c) return clearInterval(C.lgT2); j = (j + 1) % T.length; c.style.background = T[j][1]; t.textContent = T[j][0]; }, 2600);
    setTimeout(function () { var b = qs("#lgbar"); if (!b) return; b.style.width = "78%"; var c = 0, it = setInterval(function () { var cn = qs("#lgcn"), pc = qs("#lgpc"); if (!cn) return clearInterval(it); c++; cn.textContent = ar(c); pc.textContent = ar(Math.round(c / 36 * 100)); if (c >= 28) clearInterval(it); }, 60); }, 700);
  }
  function err(t) { var e = qs("#ag-err"); if (e) { e.textContent = t; e.style.display = t ? "block" : "none"; } var c = qs(".lgc"); if (c && t) { c.classList.remove("shk"); void c.offsetWidth; c.classList.add("shk"); } }
  function busy(f, on) { var b = f && f.querySelector("button[type=submit]"); if (b) { b.disabled = on; b.dataset.t = b.dataset.t || b.textContent; b.textContent = on ? "… لحظات" : b.dataset.t; } }
  var AUTH_ERR = function (e) { var m = (e && (e.message || e.error_description)) || ""; if (/Invalid login credentials/i.test(m)) return "البريد أو كلمة المرور غير صحيحة."; if (/not authorized|Error sending|sending recovery|smtp/i.test(m)) return "تعذّر إرسال الرسالة إلى بريدك لأن خدمة البريد في المنصة لم تُفعَّل بعد. تواصل مع مدير النظام ليعيد تعيين كلمة المرور لك."; if (/already registered|already been registered|User already/i.test(m)) return "هذا البريد مسجل مسبقاً. جرّب تسجيل الدخول أو استعادة كلمة المرور."; if (/Email not confirmed/i.test(m)) return "لم يتم تأكيد البريد بعد. افتح رسالة التأكيد في بريدك."; if (/Password should be|weak/i.test(m)) return "كلمة المرور ضعيفة؛ استخدم 8 أحرف على الأقل."; if (/Database error saving new user|REGISTRATION_CLOSED/i.test(m)) return "التسجيل مغلق حالياً أو تعذّر إنشاء الحساب. تواصل مع مدير النظام."; if (/rate limit|too many/i.test(m)) return "محاولات كثيرة؛ انتظر قليلاً ثم أعد المحاولة."; if (/Failed to fetch|NetworkError|network/i.test(m)) return "تعذر الاتصال بالخادم. تحقق من الإنترنت."; return "حدث خطأ: " + m; };
  async function loadCal() { try { var r = await sb.from("platform_settings").select("key,value").eq("key", "calendar").maybeSingle(); if (r.data && r.data.value && typeof r.data.value === "object") { window.CAL_OVR = r.data.value; if (window.calWeeks) calWeeks._k = null; } } catch (e) {} }
  C.pkList = async function () { try { if (!sb || !sb.auth.passkey) return null; var r = await sb.auth.passkey.list(); if (r.error) return null; return r.data || []; } catch (e) { return null; } };
  C.pkReg = async function () { try { if (!sb || !sb.auth.registerPasskey) return { ok: false, msg: "الخاصية غير متاحة" }; var r = await sb.auth.registerPasskey(); if (r.error) { var m = String(r.error.message || ""); return { ok: false, msg: /cancel|abort|NotAllowed/i.test(m) ? "أُلغي التفعيل" : /disabled|not enabled|passkey/i.test(m) ? "الدخول بالوجه غير مفعّل في المنصة بعد" : "تعذر التفعيل: " + m }; } return { ok: true }; } catch (e) { return { ok: false, msg: /NotAllowed|cancel/i.test(String(e && e.name || e)) ? "أُلغي التفعيل" : "تعذر التفعيل على هذا الجهاز" }; } };
  C.pkDel = async function (id) { try { var r = await sb.auth.passkey.delete({ passkeyId: id }); return !r.error; } catch (e) { return false; } };
  C.gLogin = async function () { err(""); try { var r = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: "select_account" } } }); if (r.error) { var m = String(r.error.message || ""); err(/not enabled|Unsupported provider|provider/i.test(m) ? "الدخول بحساب Google غير مفعّل في المنصة بعد." : "تعذر الدخول بحساب Google: " + m); } } catch (e) { err("تعذر الدخول بحساب Google."); } };
  C.pkLogin = async function () { err(""); try { if (!sb.auth.signInWithPasskey) return err("الدخول بالوجه غير متاح في هذا المتصفح."); var r = await sb.auth.signInWithPasskey(); if (r.error) { var m = String(r.error.message || ""); return err(/cancel|abort|NotAllowed/i.test(m) ? "" : "لم يُفعّل الدخول بالوجه على هذا الجهاز بعد. ادخل بكلمة المرور ثم فعّله من «حسابي»."); } afterLogin(r.data.user || (r.data.session && r.data.session.user)); } catch (e) { err(/NotAllowed|cancel/i.test(String(e && e.name || e)) ? "" : "تعذر الدخول بالوجه على هذا الجهاز."); } };
  C.eye = function (b) { var i = qs("#ag-pass"); if (!i) return; i.type = i.type === "password" ? "text" : "password"; b.classList.toggle("on", i.type === "text"); };
  C.go = function (v) { GATE = { v: v }; drawGate(); window.scrollTo(0, 0); };
  async function loadAnnouncement() { try { var r = await sb.from("platform_settings").select("key,value"); var a = (r.data || []).find(function (x) { return x.key === "announcement"; }); var t = a && a.value; var e = qs("#ag-ann"); if (e && typeof t === "string" && t.trim() && !/تنسانا من دعائك/.test(t)) e.innerHTML = '<div class="ag-ann">📢 ' + E(t) + "</div>"; } catch (e) {} }
  async function checkOpen() { try { var r = await sb.from("platform_settings").select("key,value").eq("key", "registration_open").maybeSingle(); if (r.data && r.data.value === false) { var f = qs("#ag-form"); if (f) f.style.display = "none"; qs("#ag-closed").innerHTML = '<div class="ag-st suspended"><div class="ic">🔒</div><b>التسجيل مغلق حالياً</b><p>تواصل مع مدير النظام.</p></div>'; } } catch (e) {} }
  C.login = async function (ev) {
    ev.preventDefault(); var f = ev.target; err(""); busy(f, true); try { var rm = qs("#ag-rem"); if (rm && rm.checked) localStorage.setItem("lgEmail", qs("#ag-email").value.trim()); else if (rm) localStorage.removeItem("lgEmail"); } catch (e) {}
    var r = await sb.auth.signInWithPassword({ email: qs("#ag-email").value.trim(), password: qs("#ag-pass").value });
    busy(f, false); if (r.error) return err(AUTH_ERR(r.error)); afterLogin(r.data.user);
  };
  C.signup = async function (ev) {
    ev.preventDefault(); var f = ev.target; err("");
    var v = function (id) { return (qs("#" + id).value || "").trim(); };
    var d = { full_name: v("su-name"), phone: v("su-phone"), school: v("su-school"), stage: v("su-stage"), specialty: v("su-spec"), edu_admin: v("su-edu"), user_type: (qs('input[name="su-type"]:checked') || {}).value === "f" ? "f" : "m", plan: planVal() };
    var email = v("su-email"), p1 = qs("#su-pass").value;
    if (d.full_name.split(/\s+/).length < 2) return err("اكتب الاسم الكامل (اسمان على الأقل).");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return err("البريد الإلكتروني غير صحيح.");
    if (!d.plan) return err("اختر نسختك.");
    if (!/^[0-9+ ]{7,20}$/.test(d.phone)) return err("رقم الجوال غير صحيح.");
    if (p1.length < 8) return err("كلمة المرور يجب أن تكون 8 أحرف على الأقل.");
    busy(f, true);
    var r = await sb.auth.signUp({ email: email, password: p1, options: { data: d, emailRedirectTo: location.href.split("#")[0] } });
    busy(f, false);
    if (r.error) return err(AUTH_ERR(r.error));
    if (r.data && r.data.user && Array.isArray(r.data.user.identities) && r.data.user.identities.length === 0) return err(AUTH_ERR({ message: "already registered" }));
    if (r.data.session) { afterLogin(r.data.user); return; }
    GATE = { v: "done", title: "تم استلام طلب تسجيلك بنجاح، حسابك بانتظار موافقة مدير النظام", msg: "إذا طُلب منك تأكيد البريد فافتح الرسالة المرسلة إليك أولاً." }; drawGate();
  };
  C.forgot = async function (ev) {
    ev.preventDefault(); var f = ev.target; err(""); busy(f, true);
    var r = await sb.auth.resetPasswordForEmail(qs("#ag-email").value.trim(), { redirectTo: location.href.split("#")[0] });
    busy(f, false); if (r.error) return err(AUTH_ERR(r.error));
    GATE = { v: "done", title: "تم إرسال الرابط", msg: "افتح بريدك واضغط الرابط لتعيين كلمة مرور جديدة (تحقق من مجلد الرسائل غير المرغوبة)." }; drawGate();
  };
  C.reset = async function (ev) {
    ev.preventDefault(); var f = ev.target; err("");
    var a = qs("#rp-1").value, b = qs("#rp-2").value; if (a.length < 8) return err("8 أحرف على الأقل."); if (a !== b) return err("كلمتا المرور غير متطابقتين.");
    busy(f, true); var r = await sb.auth.updateUser({ password: a }); busy(f, false);
    if (r.error) return err(AUTH_ERR(r.error)); toast("تم تغيير كلمة المرور"); afterLogin(r.data.user);
  };
  C.changePw = async function () { if (dirty) { try { await flush(); } catch (e) {} } GATE = { v: "reset", back: 1 }; drawGate(); };
  C.recheck = async function () { var s = await sb.auth.getSession(); if (s.data && s.data.session) afterLogin(s.data.session.user); else C.go("login"); };
  C.logout = async function () {
    if (USER && dirty && !OFFLINE_MODE) { if (navigator.onLine) await window.save(); if (dirty && !confirm("توجد تعديلات لم تُرفع للسحابة بعد. ستبقى محفوظة على هذا الجهاز. هل تريد تسجيل الخروج؟")) return; }
    var id = USER && USER.id;
    if (id && !dirty) await IDB.del("u:" + id);
    try { if (window.P47) await P47.wipe(); } catch (e) {}
    OFFLINE_MODE = false; USER = null; PROF = null; S = { meta: {}, ev: {} }; dirty = false;
    try { await sb.auth.signOut(); } catch (e) {}
    GATE = { v: "login" }; drawGate();
  };

  /* ---------- v49: النشاط، الطلبات، «ابدأ من جديد» ---------- */
  var ACT = { at: 0, pct: -1 };
  C.acct = { ready: false, admin: false, req: null, resets: [], gap: 0 };
  function pctNow() { try { return Math.max(0, Math.min(100, Math.round(window.stats().pct) || 0)); } catch (e) { return null; } }
  /* وقت آخر نشاط ونسبة الإنجاز فقط، ولا يُسجل عند عرض المدير لملف معلم */
  async function beat(force) {
    if (!sb || !USER || GATE || VIEW_OK || OFFLINE_MODE || !navigator.onLine) return null;
    var p = pctNow(), t = Date.now(); if (!force && t - ACT.at < 30 * 60e3 && !(p !== ACT.pct && t - ACT.at > 5 * 60e3)) return null;
    ACT.at = t; ACT.pct = p; try { var r = await sb.rpc("touch_activity", { p: p }); return r.error ? null : r.data; } catch (e) { return null; }
  }
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") beat(); });
  setInterval(function () { if (document.visibilityState === "visible") beat(); }, 5 * 60e3);
  async function acctRefresh() {
    var q = await Promise.all([sb.from("account_requests").select("kind,reason,created_at").eq("user_id", USER.id).eq("status", "open").maybeSingle(), sb.from("portfolio_resets").select("id,reports,created_at,expires_at").eq("owner_id", USER.id).order("created_at", { ascending: false })]);
    C.acct.ready = !q[0].error && !q[1].error; C.acct.req = q[0].data || null; C.acct.resets = (q[1].data || []).filter(function (x) { return new Date(x.expires_at) > new Date(); });
  }
  async function acctLoad() {
    try { C.acct.admin = PROF && PROF.role === "super_admin"; var prev = await beat(true); C.acct.gap = prev ? Math.floor((Date.now() - new Date(prev)) / 864e5) : 0; await acctRefresh(); if (window.accCards) window.accCards(); } catch (e) { console.warn("acct", e); }
  }
  C.acctCall = async function (fn, args) { if (!sb || !USER || OFFLINE_MODE || VIEW_OK) return false; try { var r = await sb.rpc(fn, args || {}); if (r.error) return false; await acctRefresh(); return true; } catch (e) { return false; } };
  /* يحفظ الملف الحالي في حساب المعلم أولاً، ولا يُفرَّغ شيء إلا بعد التأكد من حفظه */
  async function resetSave() {
    if (!sb || !USER || VIEW_OK || OFFLINE_MODE || !navigator.onLine) return 0;
    await window.save(); for (var i = 0; i < 60 && (SYNC.busy || dirty); i++) await new Promise(function (ok) { setTimeout(ok, 250); });
    if (dirty || SYNC.busy) return 0;
    var paths = {}, n = 0; walkFiles(S, function (o) { if (o.path) paths[o.path] = 1; }); trashPaths().forEach(function (p) { paths[p] = 1; }); for (var k in (S.ev || {})) n += (S.ev[k] || []).length;
    var r = await sb.from("portfolio_resets").insert({ data: JSON.parse(ser(S)), reports: n, paths: Object.keys(paths) }).select("id,reports").single();
    return r.error || !r.data || r.data.reports !== n ? 0 : r.data.id;
  }
  C.resetTo = async function (make) { var id = await resetSave(); if (!id) return false; S = make(S); migrate(); touch(); try { await refreshUrls(); } catch (e) {} await window.save(); await acctRefresh(); return true; };
  C.resetBack = async function (id) {
    var r = await sb.from("portfolio_resets").select("data").eq("id", id).maybeSingle(); if (r.error || !r.data || !r.data.data || !r.data.data.ev) return false;
    if (!await C.resetTo(function () { return r.data.data; })) return false;
    if (!dirty) { await sb.from("portfolio_resets").delete().eq("id", id); await acctRefresh(); } return true;
  };

  /* ---------- شريط المستخدم ---------- */
  function userBar() {
    if (!USER || GATE) return; var b = qs("#cbar");
    if (!b) { b = document.createElement("div"); b.id = "cbar"; document.body.insertBefore(b, document.body.firstChild); }
    var admin = PROF && PROF.role === "super_admin";
    b.innerHTML = '<span class="who">👤 ' + E((PROF && PROF.full_name) || USER.email || "") + '</span><span id="cbst" class="cbst"></span>' + (admin ? '<a href="admin.html" class="adm-l">🛡️ لوحة مدير النظام</a>' : "") + (window.accOpen ? '<button onclick="accOpen()">⚙️ حسابي وبياناتي</button>' : "") + '<button onclick="CLOUD.changePw()" title="تغيير كلمة المرور">🔑</button><button onclick="CLOUD.logout()">خروج</button>';
    setSt(state);
  }

  function injectCss() {
    var css = "html body .lgx.lgv-signup .ag-type .opt span{background:#17284a!important;border-color:#33497a!important;color:#eef2fa!important}html body .lgx.lgv-signup .ag-type .opt input:checked+span{border-color:#e9b949!important;color:#fff!important}.ag-type .opt small{opacity:.85}html body .lgx .ag a.v104w{display:flex;align-items:center;justify-content:center;flex:1 1 100%;width:100%;min-height:52px;padding:8px 16px;margin:0 0 6px;box-sizing:border-box;border-radius:12px;background:#e9b949!important;color:#14233b!important;font-weight:700;text-decoration:none}.ag{min-height:100vh;display:flex;align-items:flex-start;justify-content:center;padding:24px 12px;background:linear-gradient(160deg,#eef5f6,#fff)}.ag-card{width:100%;max-width:560px;background:#fff;border:1px solid var(--cbd,#d6e0e4);border-radius:18px;box-shadow:0 10px 40px rgba(15,61,74,.12);padding:18px 18px 22px}"
      + ".ag-hd{display:flex;gap:12px;align-items:center;background:linear-gradient(to right,var(--g1,#2a7fc1),var(--g2,#3fb57d));color:#fff;border-radius:14px;padding:12px 14px;margin-bottom:12px}.ag-hd img{height:44px;width:auto}.ag-hd b{display:block;font-size:1.1em}.ag-hd span{opacity:.92;font-size:.95em}.ag-sub{color:#5b7270;font-size:.92em;margin:4px 2px 10px}"
      + ".ag form label{display:block;margin:8px 0;font-size:.92em;color:#294a52}.ag form input,.ag form select{width:100%;min-height:46px;font-size:16px;padding:8px 10px;border:1px solid #c5d3d7;border-radius:10px;margin-top:4px;box-sizing:border-box;background:#fff}.ag-g2{display:grid;grid-template-columns:1fr 1fr;gap:0 10px}.ag-g2 .w{grid-column:1/-1}"
      + ".ag-main{width:100%;min-height:48px;margin-top:10px;font-size:1.05em}.ag-links{display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-top:14px;font-size:.95em}.ag-links a{color:var(--pr,#16967c);text-decoration:none;font-weight:600}"
      + ".ag-err{display:none;background:#fdecea;color:#9b2c22;border:1px solid #f3c2bc;border-radius:10px;padding:8px 10px;margin:8px 0;font-size:.92em}.ag-ann{background:#eef7f5;border:1px solid #bfe3d8;border-radius:10px;padding:8px 10px;margin-bottom:8px}"
      + ".ag form .ag-type .opt input{width:1px;height:1px;min-height:0;padding:0;margin:0;border:0}.ag form .ag-type .opt span{cursor:pointer;background:#fff;color:#14233b;border:2px solid #c5d3d7;border-radius:12px;padding:12px 6px}.ag form .ag-type .opt input:checked+span{border-color:#d9a62e;background:#fdf3d8;font-weight:800}.ag form .ag-type .opt input:checked+span::after{content:' ✓';color:#8a640f}.ag form .ag-type .opt input:focus-visible+span{outline:3px solid #4f8fe6}.ag form input::placeholder{direction:rtl;text-align:right}.ag-type{display:flex;gap:8px;align-items:center;margin:10px 0}.ag-type>span{font-size:.92em;color:#294a52;flex:none}.ag-type .opt{flex:1;margin:0}"
      + ".ag-st{text-align:center;padding:16px 10px;border-radius:14px;background:#f5f9fa;border:1px solid #dbe6e9;margin:8px 0}.ag-st .ic{font-size:2.2em}.ag-st b{display:block;font-size:1.1em;margin:6px 0;color:#0f3d4a}.ag-st.rejected{background:#fdf1ef;border-color:#f1c9c3}.ag-st.suspended{background:#fff8ec;border-color:#f0d9a8}.ag-st .rs{color:#9b2c22;font-weight:600}.ag-c{justify-content:center}.ag-load{text-align:center;padding:30px;color:#5b7270}"
      + ".viewbar{position:sticky;top:0;z-index:50;background:#fff4d6;border-bottom:2px solid #e0b84a;padding:8px 14px;text-align:center;font-size:14px}.viewbar a{margin-inline-start:10px}body.viewonly .card input,body.viewonly .card textarea,body.viewonly .card select,body.viewonly .smart button,body.viewonly .card button.d{pointer-events:none}#cbar{position:relative;z-index:5;display:flex;gap:6px 10px;align-items:center;flex-wrap:wrap;justify-content:space-between;max-width:1100px;margin:6px auto 0;background:#fff;border:1px solid var(--cbd,#d6e0e4);border-radius:12px;padding:4px 8px 4px 12px;font-size:13px;box-sizing:border-box}#cbar .who{font-weight:700;color:#0f3d4a;max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#cbar .cbsp{flex:1}#cbar button,#cbar a{margin:0;min-height:32px;padding:3px 12px;border-radius:999px;font-size:13px}#cbar .adm-l{background:#0f3d4a;color:#fff;text-decoration:none;display:inline-flex;align-items:center}"

      + ".cbst{font-size:12px;color:#1b8a4b}.cbst.offline,.cbst.conflict{color:#a86400}.cbst.error{color:#b3392f}.cbst.saving,.cbst.dirty{color:#5b7270}.sv.offline,.sv.conflict{color:#a86400}.sv.error{color:#b3392f}"
      + "body.printing #cbar{display:none}@media print{#cbar{display:none!important}}@media (max-width:600px){.ag-g2{grid-template-columns:1fr}#cbar{margin:4px 6px 0;padding:4px 6px 4px 10px}#cbar .who{max-width:130px}#cbar button,#cbar a{padding:3px 10px;font-size:12px}}";
    var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
  }
})();
