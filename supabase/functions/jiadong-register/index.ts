import { createClient } from "npm:@supabase/supabase-js@2.95.3";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const url = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

function response(status: number, payload: object) {
  return Response.json(payload, { status, headers: { ...cors, "Cache-Control": "no-store" } });
}

async function hash(value: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), (n) => n.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (request.method !== "POST") return response(405, { error: "無法處理這個請求。" });
  const body = await request.json().catch(() => null);
  const name = typeof body?.name === "string" && body.name.length <= 64
    ? body.name.normalize("NFKC").trim().replace(/\s+/gu, " ").toLowerCase() : "";
  const password = body?.password;
  if (!/^[\p{L}\p{M}\p{N} ._·-]{2,32}$/u.test(name)
    || !/[\p{L}\p{N}]/u.test(name)
    || typeof password !== "string" || password.length < 8 || new TextEncoder().encode(password).length > 72) {
    return response(400, { error: "請輸入 2–32 個字的姓名和至少 8 字的密碼。" });
  }
  const network = request.headers.get("cf-connecting-ip")
    || request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "unknown";
  const attempt = await admin.rpc("jiadong_registration_attempt", { network_hash: await hash(serviceKey + ":" + network) });
  if (attempt.error) return response(503, { error: "註冊服務暫時無法使用。" });
  if (attempt.data !== true) return response(429, { error: "註冊嘗試太多，請稍後再試。" });

  const email = (await hash(name)).slice(0, 48) + "@accounts.jiadong-island.example.com";
  const { error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error?.code === "email_exists" || error?.code === "user_already_exists") {
    return response(409, { error: "這個姓名已註冊，請登入或使用另一個姓名。" });
  }
  if (error) return response(400, { error: "無法建立帳號，請確認密碼後再試。" });
  return response(201, { ok: true });
});
