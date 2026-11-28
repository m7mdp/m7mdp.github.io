"use strict";

const MAX_BYTES = 5 * 1024 * 1024;
const BLOCKED_KEYS = /pass(word)?|token|cookie|session|authorization|secret|api[_-]?key/i;
const $ = (id) => document.getElementById(id);
let draft = null;

function setStatus(message, ok) { const e = $("status"); e.textContent = message; e.className = ok ? "ok" : ""; }
function safeText(value, max = 12000) { return String(value ?? "").replace(/\u0000/g, "").slice(0, max); }
function scrub(value, depth = 0) {
  if (depth > 6) return "[تم اختصار بيانات متداخلة]";
  if (Array.isArray(value)) return value.slice(0, 100).map((x) => scrub(x, depth + 1));
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).filter(([k]) => !BLOCKED_KEYS.test(k)).slice(0, 100).map(([k, v]) => [safeText(k, 100), scrub(v, depth + 1)]));
  return typeof value === "string" ? safeText(value) : value;
}
function parseCsv(text) {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter(Boolean);
  if (!lines.length) return [];
  const row = (line) => line.split(",").map((x) => x.trim().replace(/^"|"$/g, ""));
  const headers = row(lines.shift()).map((x) => safeText(x, 100));
  return lines.slice(0, 100).map((line) => Object.fromEntries(row(line).map((cell, i) => [headers[i] || `column_${i + 1}`, safeText(cell, 2000)])));
}
function classify(value) {
  const text = JSON.stringify(value).toLowerCase();
  return /تقرير|report/.test(text) ? "report" : "preparation";
}
async function digest(text) {
  const bytes = new TextEncoder().encode(text);
  const result = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(result)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
$("file").addEventListener("change", async (event) => {
  const file = event.target.files[0]; draft = null; $("details").hidden = true; $("import").disabled = true;
  if (!file) return;
  if (file.size > MAX_BYTES) return setStatus("الحد الأقصى للملف 5 ميغابايت.");
  try {
    const raw = await file.text(); let parsed;
    if (/\.json$/i.test(file.name) || file.type === "application/json") parsed = JSON.parse(raw);
    else if (/\.csv$/i.test(file.name) || file.type === "text/csv") parsed = parseCsv(raw);
    else parsed = { text: safeText(raw) };
    parsed = scrub(parsed);
    const canonical = JSON.stringify(parsed);
    draft = { sourceFile: safeText(file.name, 180), fingerprint: await digest(canonical), data: parsed };
    $("kind").value = classify(parsed);
    $("title").value = file.name.replace(/\.[^.]+$/, "");
    $("preview").textContent = JSON.stringify(parsed, null, 2).slice(0, 5000);
    $("details").hidden = false; setStatus("راجع البيانات والتصنيف قبل الإرسال.", true);
  } catch (error) { setStatus(`تعذر قراءة الملف: ${error.message}`); }
});
$("consent").addEventListener("change", () => { $("import").disabled = !draft || !$("consent").checked; });
$("import").addEventListener("click", async () => {
  if (!draft || !$("consent").checked) return;
  const title = safeText($("title").value.trim(), 180);
  if (!title) return setStatus("اكتب عنوانًا للمسودة.");
  $("import").disabled = true; setStatus("يجري التحقق من جلسة موقع ملف الإنجاز…");
  const payload = { ...draft, title, kind: $("kind").value, importedAt: new Date().toISOString() };
  try {
    const allowed = await chrome.permissions.request({ origins: ["https://m7mdp.github.io/*"] });
    if (!allowed) { setStatus("يلزم منح الوصول لموقع ملف الإنجاز فقط حتى يُحفظ الاستيراد في حسابك."); return; }
    const tabs = await chrome.tabs.query({ url: ["https://m7mdp.github.io/*"] });
    const tab = tabs[0] || await chrome.tabs.create({ url: "https://m7mdp.github.io/" });
    if (!tabs.length) { setStatus("فُتح موقع ملف الإنجاز. سجّل الدخول ثم افتح الإضافة مرة أخرى لإتمام الإرسال."); return; }
    const result = await chrome.scripting.executeScript({ target: { tabId: tab.id }, world: "MAIN", func: importIntoPortfolio, args: [payload] });
    const answer = result[0] && result[0].result;
    setStatus(answer && answer.message || "تعذر إتمام الاستيراد.", answer && answer.ok);
  } catch (error) { setStatus(`تعذر الإرسال: ${error.message}`); }
  $("import").disabled = false;
});

async function importIntoPortfolio(payload) {
  const msg = (ok, message) => ({ ok, message });
  if (!window.CLOUD || !window.CLOUD.sb || !window.S) return msg(false, "افتح ملف الإنجاز وسجّل الدخول إلى حسابك أولاً، ثم أعد المحاولة.");
  const currentUser = await window.CLOUD.sb.auth.getUser();
  if (!currentUser || !currentUser.data || !currentUser.data.user) return msg(false, "انتهت جلسة موقع ملف الإنجاز أو لم تُسجّل الدخول بعد.");
  const meta = window.S.meta || (window.S.meta = {});
  const seen = Array.isArray(meta.extension_import_fingerprints) ? meta.extension_import_fingerprints : [];
  if (seen.includes(payload.fingerprint)) return msg(false, "لم يُستورد الملف لأنه مطابق لملف استوردته سابقًا.");
  const preview = JSON.stringify(payload.data, null, 2).slice(0, 1200);
  if (!window.confirm(`سيُحفَظ في حسابك عنصر استيراد بعنوان «${payload.title}» (${payload.kind === "report" ? "تقرير" : "تحضير"}).\n\nمعاينة:\n${preview}\n\nهل تريد المتابعة؟`)) return msg(false, "أُلغي الاستيراد.");
  const records = Array.isArray(meta.extension_imports) ? meta.extension_imports : [];
  records.push({ id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`, title: payload.title, kind: payload.kind, source_file: payload.sourceFile, fingerprint: payload.fingerprint, imported_at: payload.importedAt, data: payload.data });
  meta.extension_imports = records;
  meta.extension_import_fingerprints = [...seen, payload.fingerprint].slice(-500);
  if (typeof window.touch === "function") window.touch();
  if (typeof window.save !== "function") return msg(false, "تعذر الوصول إلى وظيفة الحفظ في الموقع؛ لم يكتمل الاستيراد.");
  try { await window.save(); } catch (error) { return msg(false, "تعذر حفظ المسودة في حسابك. لم تُؤكَّد عملية الاستيراد."); }
  return msg(true, "حُفظت مسودة الاستيراد في حسابك عبر جلسة الموقع. لم تُرسل أي كلمة مرور أو جلسة إلى الإضافة.");
}

