// 把玩家的現場打卡照片寫進 Notion「茄苳島打卡照片」資料庫。
// 遊戲在打卡成功後呼叫（帶 landmark），登入時再呼叫一次（不帶 landmark）補送尚未同步的打卡。
// 需要的 Secret：NOTION_TOKEN（Notion 內部整合的密鑰，並把資料庫連到這個整合）。
// 部署時關閉「Verify JWT」，改由下方 getUser 驗證玩家身分。
import { createClient } from "npm:@supabase/supabase-js@2.95.3";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const url = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const notionToken = Deno.env.get("NOTION_TOKEN") ?? "";
const databaseId = Deno.env.get("NOTION_DATABASE_ID") ?? "436a4ff580c3817fa54cd08931bed36c";
const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
const bucket = "jiadong-checkins";
const landmarks = ["茄苳社區活動中心", "杏林宮", "福林宮", "劍門", "夫妻樹", "再發商店", "淑女祠"];

type Checkin = {
  player_id: string;
  landmark: number;
  photo_path: string;
  distance_m: number;
  accuracy_m: number;
  checked_at: string;
  notion_page_id: string | null;
};

function response(status: number, payload: object) {
  return Response.json(payload, { status, headers: { ...cors, "Cache-Control": "no-store" } });
}

async function notion(path: string, init: RequestInit = {}) {
  const res = await fetch("https://api.notion.com/v1/" + path, {
    ...init,
    headers: { Authorization: "Bearer " + notionToken, "Notion-Version": "2022-06-28", ...(init.headers ?? {}) },
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error("Notion " + res.status + " " + (data?.code ?? "") + " " + (data?.message ?? ""));
  return data;
}

function json(method: string, body: object): RequestInit {
  return { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
}

// 台灣時間，讓 Notion 顯示當地打卡時刻。
function taipeiTime(iso: string) {
  return new Date(new Date(iso).getTime() + 8 * 3600 * 1000).toISOString().slice(0, 19);
}

async function uploadPhoto(path: string, filename: string) {
  const file = await admin.storage.from(bucket).download(path);
  if (file.error || !file.data) throw new Error("photo download failed");
  const created = await notion("file_uploads", json("POST", { filename, content_type: "image/jpeg" }));
  const form = new FormData();
  form.append("file", new Blob([await file.data.arrayBuffer()], { type: "image/jpeg" }), filename);
  await notion("file_uploads/" + created.id + "/send", { method: "POST", body: form });
  return created.id as string;
}

async function syncRow(row: Checkin, nickname: string) {
  const place = landmarks[row.landmark] ?? "景點 " + row.landmark;
  const filename = "jiadong-" + row.landmark + "-" + row.player_id.slice(0, 8) + "-" + Date.now() + ".jpg";
  const uploadId = await uploadPhoto(row.photo_path, filename);
  const properties = {
    "打卡": { title: [{ text: { content: nickname + "｜" + place } }] },
    "旅人": { rich_text: [{ text: { content: nickname } }] },
    "景點": { select: { name: place } },
    "照片": { files: [{ type: "file_upload", file_upload: { id: uploadId }, name: filename }] },
    "打卡時間": { date: { start: taipeiTime(row.checked_at), time_zone: "Asia/Taipei" } },
    "距離（公尺）": { number: row.distance_m },
    "定位誤差（公尺）": { number: row.accuracy_m },
    "玩家代碼": { rich_text: [{ text: { content: row.player_id } }] },
  };
  let pageId = row.notion_page_id;
  if (pageId) {
    // 重拍：更新同一頁。頁面若已在 Notion 被刪除，就改建新的一頁。
    try { await notion("pages/" + pageId, json("PATCH", { properties, archived: false })); }
    catch { pageId = null; }
  }
  if (!pageId) {
    const page = await notion("pages", json("POST", { parent: { database_id: databaseId }, properties }));
    pageId = page.id as string;
  }
  await admin.from("jiadong_checkins")
    .update({ notion_page_id: pageId, notion_photo_path: row.photo_path, notion_claimed_at: null })
    .eq("player_id", row.player_id).eq("landmark", row.landmark);
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (request.method !== "POST") return response(405, { error: "method not allowed" });

  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const { data: auth, error: authError } = await admin.auth.getUser(token);
  if (authError || !auth.user) return response(401, { error: "sign in required" });
  if (!notionToken) return response(503, { error: "notion not configured" });

  const body = await request.json().catch(() => ({}));
  const spot = Number.isInteger(body?.landmark) && body.landmark >= 0 && body.landmark <= 6 ? body.landmark : null;

  const claimed = await admin.rpc("jiadong_claim_notion_sync", { account: auth.user.id, spot });
  if (claimed.error) return response(503, { error: "claim failed" });
  const rows = (claimed.data ?? []) as Checkin[];
  if (!rows.length) return response(200, { synced: 0 });

  const character = await admin.from("jiadong_characters").select("nickname").eq("player_id", auth.user.id).maybeSingle();
  const nickname = character.data?.nickname || "旅人";

  let synced = 0;
  const failed: string[] = [];
  for (const row of rows) {
    try {
      await syncRow(row, nickname);
      synced++;
    } catch (error) {
      failed.push(String(error instanceof Error ? error.message : error).slice(0, 200));
      // 放開領取標記，下次登入時會再補送。
      await admin.from("jiadong_checkins").update({ notion_claimed_at: null })
        .eq("player_id", row.player_id).eq("landmark", row.landmark);
    }
  }
  if (failed.length) console.error("notion sync failed", failed);
  return response(failed.length ? 502 : 200, { synced, failed: failed.length });
});
