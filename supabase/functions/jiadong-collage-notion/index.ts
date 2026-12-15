// 把玩家的拼貼作品備份到 Notion「茄苳島拼貼作品」資料庫，一人一頁，重新儲存就更新同一頁。
// 遊戲在儲存作品後呼叫，登入時再呼叫一次補送尚未備份的作品。
// 需要的 Secret：NOTION_TOKEN（和 jiadong-checkin-notion 共用；資料庫要連到同一個 Notion 整合）。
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
const databaseId = Deno.env.get("NOTION_COLLAGE_DATABASE_ID") ?? "437a4ff580c381de959ae8191dc6407e";
const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
const bucket = "jiadong-checkins";
const landmarks = ["茄苳社區活動中心", "杏林宮", "福林宮", "劍門", "夫妻樹", "再發商店", "淑女祠"];

type Collage = {
  player_id: string;
  image_path: string;
  spots: number[];
  shared: boolean;
  updated_at: string;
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

function taipeiTime(iso: string) {
  return new Date(new Date(iso).getTime() + 8 * 3600 * 1000).toISOString().slice(0, 19);
}

async function uploadImage(path: string, filename: string) {
  const file = await admin.storage.from(bucket).download(path);
  if (file.error || !file.data) throw new Error("image download failed");
  const created = await notion("file_uploads", json("POST", { filename, content_type: "image/jpeg" }));
  const form = new FormData();
  form.append("file", new Blob([await file.data.arrayBuffer()], { type: "image/jpeg" }), filename);
  await notion("file_uploads/" + created.id + "/send", { method: "POST", body: form });
  return created.id as string;
}

async function syncRow(row: Collage, nickname: string) {
  const filename = "jiadong-collage-" + row.player_id.slice(0, 8) + "-" + Date.now() + ".jpg";
  const uploadId = await uploadImage(row.image_path, filename);
  const spots = [...new Set((row.spots ?? []).map((spot) => landmarks[spot]).filter(Boolean))];
  const properties = {
    "作品": { title: [{ text: { content: nickname + "｜茄苳拼貼" } }] },
    "作者": { rich_text: [{ text: { content: nickname } }] },
    "作品圖": { files: [{ type: "file_upload", file_upload: { id: uploadId }, name: filename }] },
    "使用景點": { multi_select: spots.map((name) => ({ name })) },
    "分享到作品牆": { checkbox: !!row.shared },
    "更新時間": { date: { start: taipeiTime(row.updated_at), time_zone: "Asia/Taipei" } },
    "玩家代碼": { rich_text: [{ text: { content: row.player_id } }] },
  };
  let pageId = row.notion_page_id;
  if (pageId) {
    try { await notion("pages/" + pageId, json("PATCH", { properties, archived: false })); }
    catch { pageId = null; }
  }
  if (!pageId) {
    const page = await notion("pages", json("POST", { parent: { database_id: databaseId }, properties }));
    pageId = page.id as string;
  }
  // 記下這次備份的是哪個版本；玩家在備份途中又存了一次的話，下次會再補送。
  await admin.from("jiadong_collages")
    .update({ notion_page_id: pageId, notion_synced_at: row.updated_at, notion_claimed_at: null })
    .eq("player_id", row.player_id);
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (request.method !== "POST") return response(405, { error: "method not allowed" });

  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const { data: auth, error: authError } = await admin.auth.getUser(token);
  if (authError || !auth.user) return response(401, { error: "sign in required" });
  if (!notionToken) return response(503, { error: "notion not configured" });

  const claimed = await admin.rpc("jiadong_claim_collage_sync", { account: auth.user.id });
  if (claimed.error) return response(503, { error: "claim failed" });
  const rows = (claimed.data ?? []) as Collage[];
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
      await admin.from("jiadong_collages").update({ notion_claimed_at: null }).eq("player_id", row.player_id);
    }
  }
  if (failed.length) console.error("notion collage sync failed", failed);
  return response(failed.length ? 502 : 200, { synced, failed: failed.length });
});
