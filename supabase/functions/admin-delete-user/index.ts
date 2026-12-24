import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

// حذف حساب نهائياً: الصور، ثم الحساب (وتُحذف بياناته معه تلقائياً). يعمل لمدير النظام فقط.
// التحقق (مدير، ليس حسابه، ليس مديراً، البريد مطابق) يتم في قاعدة البيانات بجلسة المدير نفسه.
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const J = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" } });
const BUCKET = "evidence";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return J({ error: "method" }, 405);
  let b: any;
  try { b = await req.json(); } catch { return J({ error: "bad_json" }, 400); }
  const target = String(b?.target || ""), email = String(b?.email || "");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(target)) return J({ error: "bad_target" }, 400);
  const auth = req.headers.get("Authorization") || "";
  const url = Deno.env.get("SUPABASE_URL")!;
  const me = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const sb = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  const chk = await me.rpc("admin_delete_check", { target, confirm_email: email });
  if (chk.error) return J({ error: chk.error.message }, 403);
  const pr = await me.from("profiles").select("full_name").eq("id", target).maybeSingle();

  // كل ملفات هذا المعلم: المسار يبدأ دائماً برقم حسابه
  const files: string[] = [];
  async function walk(dir: string, d = 0) {
    for (let off = 0; ; off += 1000) {
      const r = await sb.storage.from(BUCKET).list(dir, { limit: 1000, offset: off });
      if (r.error) throw new Error("list: " + r.error.message);
      for (const x of r.data) { if (x.id) files.push(dir + "/" + x.name); else if (d < 5) await walk(dir + "/" + x.name, d + 1); }
      if (r.data.length < 1000) break;
    }
  }
  try {
    await walk(target);
    for (let i = 0; i < files.length; i += 100) { const r = await sb.storage.from(BUCKET).remove(files.slice(i, i + 100)); if (r.error) throw new Error("remove: " + r.error.message); }
  } catch (e) { console.error(String(e)); return J({ error: "FILES_FAILED" }, 500); }
  const del = await sb.auth.admin.deleteUser(target);
  if (del.error) { console.error("deleteUser", del.error.message); return J({ error: "USER_FAILED" }, 500); }
  const lg = await me.rpc("admin_delete_log", { who: pr.data?.full_name || "", files: files.length });
  if (lg.error) console.error("log", lg.error.message);
  return J({ ok: true, files: files.length });
});
