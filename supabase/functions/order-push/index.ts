import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { encrypt, newKeys, okHost, vapid } from "./webpush.ts";

// إشعار مدير النظام بطلب جديد. ثلاثة أوضاع:
//  order: من قاعدة البيانات فقط (كلمة سر في x-hook)، key و test: من لوحة المدير بجلسته.
// verify_jwt مطفأ لأن قاعدة البيانات تستدعيها بلا جلسة، والتحقق هنا.
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const J = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" } });
const SITE = "https://m7mdp.github.io";
const PLAN: Record<string, string> = { quick: "السريعة، ٢٩ ريالًا", full: "المفصّلة، ٤٩ ريالًا" };
const same = (a: string, b: string) => { if (!a || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return J({ error: "method" }, 405);
  let b: any;
  try { b = await req.json(); } catch { return J({ error: "bad_json" }, 400); }
  const url = Deno.env.get("SUPABASE_URL")!;
  const sb = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const conf = async () => { const r = await sb.from("push_conf").select("*").eq("id", 1).maybeSingle(); if (r.error || !r.data) throw new Error("conf"); return r.data; };
  // المفتاح يتولد أول مرة هنا ويبقى في جدول لا يصله إلا الخادم
  const keys = async () => { let c = await conf(); if (!c.pub) { const k = await newKeys(); await sb.from("push_conf").update(k).eq("id", 1).is("pub", null); c = await conf(); } return c; };
  const send = async (subs: any[], msg: Record<string, string>) => {
    const c = await keys(), text = JSON.stringify(msg);
    return await Promise.all(subs.map(async (s) => {
      if (!okHost(s.endpoint)) return 0;
      try {
        const r = await fetch(s.endpoint, { method: "POST", redirect: "error", signal: AbortSignal.timeout(10000), body: await encrypt(s.p256dh, s.auth, text),
          headers: { "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "86400", Urgency: "high", Topic: msg.tag, Authorization: await vapid(s.endpoint, c.pub, c.priv, SITE) } });
        if (r.status === 404 || r.status === 410) await sb.from("admin_push").delete().eq("endpoint", s.endpoint);
        else if (!r.ok) console.error("push", r.status, (await r.text()).slice(0, 200));
        return r.status;
      } catch (e) { console.error("push", String(e)); return 0; }
    }));
  };
  try {
    if (b?.mode === "order") {
      if (!same(req.headers.get("x-hook") || "", (await conf()).hook)) return J({ error: "forbidden" }, 403);
      const p = await sb.from("profiles").select("id,full_name,email,plan_asked,status").eq("id", String(b.user_id || "")).maybeSingle();
      if (!p.data || p.data.status !== "pending") return J({ ok: true, sent: 0 });
      const ad = await sb.from("profiles").select("id").eq("role", "super_admin").eq("status", "approved");
      const s = await sb.from("admin_push").select("*").in("user_id", (ad.data || []).map((x) => x.id));
      const n = p.data.full_name || p.data.email, k = PLAN[p.data.plan_asked || ""];
      const r = await send(s.data || [], { title: k ? "طلب اشتراك جديد" : "تسجيل جديد", body: k ? n + " يبي " + k : n + " سجّل وما اختار نسخته بعد", url: "./admin.html#req", tag: p.data.id.replace(/-/g, "") });
      return J({ ok: true, sent: r.filter((x) => x >= 200 && x < 300).length });
    }
    const me = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } }, auth: { persistSession: false } });
    const u = await me.auth.getUser((req.headers.get("Authorization") || "").replace(/^Bearer /i, "")), a = await me.rpc("is_admin");
    if (u.error || !u.data.user || a.data !== true) return J({ error: "NOT_ADMIN" }, 403);
    if (b?.mode === "key") return J({ key: (await keys()).pub });
    if (b?.mode === "test") {
      const s = await sb.from("admin_push").select("*").eq("user_id", u.data.user.id).eq("endpoint", String(b.endpoint || ""));
      if (!s.data?.length) return J({ error: "NO_SUB" }, 404);
      const r = await send(s.data, { title: "الإشعارات شغالة", body: "كذا يوصلك كل طلب اشتراك جديد.", url: "./admin.html#req", tag: "test" });
      return J({ ok: r[0] >= 200 && r[0] < 300, status: r[0] });
    }
    return J({ error: "bad_mode" }, 400);
  } catch (e) { console.error(String(e)); return J({ error: "server" }, 500); }
});
