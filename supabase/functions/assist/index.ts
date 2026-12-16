import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

/* المساعد الذكي لملف الأداء — Gemini أساسي، و Groq احتياطي.
   الأسرار المطلوبة في Supabase: GEMINI_API_KEY (أساسي) و/أو GROQ_API_KEY (احتياطي).
   اختياري: GEMINI_MODEL لتغيير نموذج Gemini دون تعديل الكود. */

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const J = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const S = (v: unknown, n: number) => String(v ?? "").slice(0, n);

type R = { out?: any; err?: Response; rate?: boolean };

async function gemini(key: string, sys: string, user: string, temp: number, signal: AbortSignal, low = true): Promise<R> {
  const model = Deno.env.get("GEMINI_MODEL") || "gemini-flash-latest";
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: sys }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
      generationConfig: { temperature: temp, responseMimeType: "application/json", ...(low ? { thinkingConfig: { thinkingLevel: "low" } } : {}) },
    }),
  });
  // نموذج لا يدعم ضبط التفكير: أعد المحاولة دونه
  if (r.status === 400 && low) { await r.body?.cancel(); return gemini(key, sys, user, temp, signal, false); }
  if (r.status === 429) return { rate: true, err: J({ error: "rate_limited" }, 429) };
  if (!r.ok) return { err: J({ error: "upstream", status: r.status }, 502) };
  const d = await r.json();
  const t = (d?.candidates?.[0]?.content?.parts || []).map((p: any) => p?.text || "").join("");
  try { return { out: JSON.parse(t || "{}") }; } catch { return { out: {} }; }
}

async function groq(key: string, sys: string, user: string, temp: number, signal: AbortSignal): Promise<R> {
  const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({ model: "openai/gpt-oss-120b", temperature: temp, response_format: { type: "json_object" }, messages: [{ role: "system", content: sys }, { role: "user", content: user }] }),
  });
  if (r.status === 429) return { rate: true, err: J({ error: "rate_limited" }, 429) };
  if (!r.ok) return { err: J({ error: "upstream", status: r.status }, 502) };
  const d = await r.json();
  try { return { out: JSON.parse(d?.choices?.[0]?.message?.content || "{}") }; } catch { return { out: {} }; }
}

/* Gemini أولاً؛ إن فشل، أو لم يرد خلال 12 ثانية، يعمل Groq بالتوازي ويُؤخذ أول رد صالح. الحد الكلي 50 ثانية */
const HEDGE_MS = 12000, TOTAL_MS = 50000;
async function ask(sys: string, user: string, temp = 0.4): Promise<R> {
  const gk = Deno.env.get("GEMINI_API_KEY"), qk = Deno.env.get("GROQ_API_KEY");
  const ac = new AbortController();
  const t0 = Date.now();
  return await new Promise<R>((resolve) => {
    let done = false, pending = 0, groqStarted = false, last: R = { err: J({ error: "not_configured" }, 503) };
    const timers: number[] = [];
    const finish = (r: R, who: string) => {
      if (done) return; done = true; timers.forEach(clearTimeout);
      console.log(`assist ${who} ${r.err ? "error " + r.err.status : "ok"} ${Date.now() - t0}ms`);
      resolve(r); ac.abort();
    };
    const run = (who: string, p: Promise<R>) => {
      pending++;
      p.catch((): R => ({ err: J({ error: "upstream" }, 502) })).then((r) => {
        pending--; if (done) return;
        if (!r.err && r.out && Object.keys(r.out).length) return finish(r, who);
        console.log(`assist ${who} failed ${r.err ? r.err.status : "empty"} ${Date.now() - t0}ms`);
        last = r.err ? r : { err: J({ error: "empty_reply" }, 502) };
        startGroq();
        if (!pending) finish(last, who);
      });
    };
    const startGroq = () => { if (groqStarted || done || !qk) return; groqStarted = true; run("groq", groq(qk, sys, user, temp, ac.signal)); };
    timers.push(setTimeout(() => finish({ err: J({ error: "timeout" }, 504) }, "timeout"), TOTAL_MS));
    if (gk) { run("gemini", gemini(gk, sys, user, temp, ac.signal)); timers.push(setTimeout(startGroq, HEDGE_MS)); }
    else if (qk) startGroq();
    else finish(last, "none");
  });
}

const BASE = "أنت مساعد خبير لمعلم سعودي في المرحلة الابتدائية. اكتب بالعربية الفصحى السهلة، بصيغة المتكلم (المعلم) عند الحاجة. لا تختلق أرقاماً أو أسماء أو تواريخ غير موجودة في المدخلات، ولا تذكر أسماء طلاب أبداً (قد تصلك رموز مثل «طالب3» فلا تكررها). ";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return J({ error: "method" }, 405);
  if (!Deno.env.get("GEMINI_API_KEY") && !Deno.env.get("GROQ_API_KEY")) return J({ error: "not_configured" }, 503);
  // المعلمون المعتمدون فقط (يُتحقق في قاعدة البيانات لا في المتصفح)
  const auth = req.headers.get("Authorization") || "";
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
  const ap = await sb.rpc("is_approved");
  if (ap.error || ap.data !== true) return J({ error: "forbidden" }, 403);

  let body: any;
  try { body = await req.json(); } catch { return J({ error: "bad_json" }, 400); }
  const mode = String(body?.mode || "");

  /* ===== جديد: كتابة التقرير أو تحسين صياغته ===== */
  if (mode === "write" || mode === "polish") {
    const ctx = {
      item: S(body.item, 120), title: S(body.title, 150), type: S(body.type, 150), method: S(body.method, 150), field: S(body.field, 120),
      target: S(body.target, 120), subject: S(body.subject, 80), grade: S(body.grade, 60),
      captions: (Array.isArray(body.caps) ? body.caps : []).slice(0, 12).map((c: any) => S(c, 160)),
      goals: S(body.goals, 1500), axes: S(body.axes, 1500), res: S(body.res, 1500),
    };
    const sys = BASE + (mode === "write"
      ? "اكتب محتوى تقرير شاهد في ملف الأداء الوظيفي من بيانات التقرير ووصف صور الشواهد. goals: من 3 إلى 4 أهداف قصيرة واضحة قابلة للقياس. axes: من 3 إلى 5 محاور/خطوات تنفيذ عملية. res: فقرة النتائج المسجلة من جملتين إلى ثلاث، واقعية دون أرقام مختلقة. إن وُجد نص سابق فاستفد منه وحسّنه."
      : "حسّن صياغة ما كتبه المعلم في goals و axes و res فقط: صحح اللغة ووضّح العبارات واجعلها مهنية ومختصرة، دون إضافة معلومات جديدة أو أرقام، وأبقِ عدد البنود قريباً من الأصل. أعد الحقل فارغاً إن كان الأصل فارغاً.")
      + " أجب بـ JSON فقط بالمفاتيح: goals (مصفوفة نصوص), axes (مصفوفة نصوص), res (نص).";
    const g = await ask(sys, JSON.stringify(ctx), mode === "write" ? 0.5 : 0.2);
    if (g.err) return g.err;
    const o = g.out || {};
    const arr = (v: any) => (Array.isArray(v) ? v : String(v || "").split("\n")).map((x: any) => S(x, 220).replace(/^[\s\-•\d\)\(.]+/, "").trim()).filter(Boolean).slice(0, 6);
    return J({ goals: arr(o.goals), axes: arr(o.axes), res: S(o.res, 900) });
  }

  /* ===== جديد: أسئلة أوراق الطلاب من الدرس ===== */
  if (mode === "questions") {
    const n = Math.max(1, Math.min(8, Math.round(+body.n || 4)));
    const ctx = { kind: S(body.kind, 80), lesson: S(body.lesson, 120), subject: S(body.subject, 80), grade: S(body.grade, 60), count: n };
    const sys = BASE + "اكتب أسئلة ورقة للطلاب على الدرس المحدد، مناسبة لعمر الطالب ولمنهج المملكة العربية السعودية، واضحة وقصيرة وصحيحة علمياً وشرعياً. نوّع بين: اختيار من متعدد (ثلاثة خيارات في o)، وصح أو خطأ (يبدأ بـ «ضع ✓ أو ✗:»)، وأكمل، وسؤال قصير. لا تكتب الإجابات. لا تنسب حديثاً أو آية إلا بنص صحيح مشهور. " +
      `أجب بـ JSON فقط: {"questions":[{"t":"نص السؤال","o":["خيار","خيار","خيار"]}]} بعدد ${n} أسئلة، و o اختيارية لأسئلة الاختيار فقط.`;
    const g = await ask(sys, JSON.stringify(ctx), 0.6);
    if (g.err) return g.err;
    const Q = (Array.isArray(g.out?.questions) ? g.out.questions : []).slice(0, n).map((q: any) => ({ t: S(q?.t, 220), o: (Array.isArray(q?.o) ? q.o : []).slice(0, 3).map((x: any) => S(x, 60)).filter(Boolean) })).filter((q: any) => q.t);
    return J({ questions: Q });
  }

  /* ===== جديد: إجراء علاجي مقترح لكل طالب (بلا أسماء) ===== */
  if (mode === "rp") {
    const rows = (Array.isArray(body.rows) ? body.rows : []).slice(0, 20).map((r: any) => ({ id: Math.max(0, Math.min(200, Math.round(+r.id || 0))), skill: S(r.skill, 160), before: S(r.before, 10) }));
    if (!rows.length) return J({ error: "empty" }, 400);
    const sys = BASE + "لكل صف (طالب مجهول الاسم) مع المهارة الضعيفة ودرجته قبل العلاج، اقترح إجراءً علاجياً عملياً واحداً قصيراً (حتى 18 كلمة) يناسب المهارة ومادة " + S(body.subject, 60) + "، مثل: تدريب فردي، تعلم بالأقران، بطاقة قراءة، ورقة علاجية. أجب بـ JSON فقط: {\"rows\":[{\"id\":0,\"p\":\"الإجراء\"}]}";
    const g = await ask(sys, JSON.stringify({ rows }), 0.4);
    if (g.err) return g.err;
    const ids = new Set(rows.map((r: any) => r.id));
    const out = (Array.isArray(g.out?.rows) ? g.out.rows : []).filter((x: any) => ids.has(+x?.id)).map((x: any) => ({ id: +x.id, p: S(x.p, 200) })).filter((x: any) => x.p);
    return J({ rows: out });
  }

  /* ===== كما كان: قراءة ورقة رسمية، وتصنيف جملة المعلم إلى تقرير ===== */
  const paper = mode === "paper";
  const text = String(body?.text || "").slice(0, paper ? 2500 : 400).trim();
  const options = (Array.isArray(body?.options) ? body.options : []).slice(0, 120).map((o: any) => ({ id: String(o.id).slice(0, 120), l: String(o.l).slice(0, 120) }));
  if (!text || !options.length) return J({ error: "empty" }, 400);
  const ids = new Set(options.map((o: any) => o.id));

  if (paper) {
    const sys = "أنت مساعد لمعلم سعودي. ستصلك نصوص مقروءة آلياً من صورة ورقة رسمية (شهادة دورة، محضر اجتماع، خطاب شكر، تعميم، تقرير...) وقد تحتوي أخطاء قراءة. " +
      "اختر من قائمة التقارير المعطاة فقط معرّف التقرير الأنسب (id). استخرج: title عنواناً قصيراً واضحاً (حتى 9 كلمات)، org الجهة المصدرة أو المنفذة إن وُجدت، date التاريخ كما ورد (هجري أو ميلادي) بصيغة YYYY-MM-DD مع cal = h للهجري أو g للميلادي، hours عدد الساعات التدريبية إن وُجد رقماً، " +
      "body فقرة تقرير تربوية بالعربية الفصحى بصيغة المتكلم (المعلم) من جملتين إلى أربع جمل تصف ما تثبته الورقة دون اختلاق معلومات غير موجودة، ولا تذكر أسماء طلاب أو درجاتهم أبداً. " +
      "confidence من 0 إلى 1. أجب بـ JSON فقط بالمفاتيح: id, title, org, date, cal, hours, body, confidence.";
    const g = await ask(sys, JSON.stringify({ paper_text: text, reports: options }), 0.1);
    if (g.err) return g.err;
    const out: any = g.out || {};
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(out.date || "")) ? out.date : "";
    return J({ id: ids.has(out.id) ? out.id : "", title: String(out.title || "").slice(0, 90), org: String(out.org || "").slice(0, 90), date, cal: out.cal === "g" ? "g" : "h", hours: Math.max(0, Math.min(500, Math.round(+out.hours || 0))), body: String(out.body || "").slice(0, 900), confidence: Math.max(0, Math.min(1, +out.confidence || 0.7)) });
  }

  const strategies = (Array.isArray(body?.strategies) ? body.strategies : []).slice(0, 60).map((s: any) => String(s).slice(0, 80));
  const lessons = (Array.isArray(body?.lessons) ? body.lessons : []).slice(0, 80).map((s: any) => String(s).slice(0, 80));
  const sys = "أنت مساعد يصنّف ما نفّذه معلم سعودي إلى تقرير في ملف الأداء الوظيفي. اختر من القائمة المعطاة فقط معرّف التقرير الأنسب (id) لجملة المعلم. " +
    "إن ذكر استراتيجية تدريس فاختر strategy من قائمة الاستراتيجيات إن وُجدت مطابقة. إن ذكر درساً أو سورة فضع lesson بالاسم كما في قائمة الدروس إن وُجد وإلا كما ذكره. " +
    "title عنوان قصير للتقرير (لا يزيد عن 8 كلمات) بالعربية الفصحى. confidence رقم من 0 إلى 1. alternatives حتى معرّفين بديلين. أجب بـ JSON فقط بالمفاتيح: id, strategy, lesson, title, confidence, alternatives.";
  const g = await ask(sys, JSON.stringify({ sentence: text, reports: options, strategies, lessons }), 0.1);
  if (g.err) return g.err;
  const out: any = g.out || {};
  if (!ids.has(out.id)) return J({ error: "no_match" });
  return J({ id: out.id, strategy: strategies.includes(out.strategy) ? out.strategy : "", lesson: String(out.lesson || "").slice(0, 80), title: String(out.title || "").slice(0, 80), confidence: Math.max(0, Math.min(1, +out.confidence || 0.8)), alternatives: (Array.isArray(out.alternatives) ? out.alternatives : []).filter((a: string) => ids.has(a)).slice(0, 2) });
});
