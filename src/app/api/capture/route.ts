import { createClient } from "@supabase/supabase-js";
import { isSupabaseConfigured, SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/config";
import { captureSchema } from "@/lib/domain/schema";
import { coerceUrl, detectSourceKind, extractUrls } from "@/lib/domain/url";
import { clientIp, rateLimit, readJson } from "@/lib/server/guard";

/**
 * Universal capture endpoint — iOS Shortcuts, Android HTTP Shortcuts, Make/n8n,
 * a Telegram bot relay, curl… anything that can POST JSON.
 *
 *   POST /api/capture
 *   Authorization: Bearer <personal capture token from Settings>
 *   { "url": "https://…", "text": "optional caption", "title": "optional" }
 *
 * The token is never stored in plain text: the database function
 * `capture_with_token` hashes it (sha256) and looks up the owner, then inserts
 * into that user's inbox. No service-role key is needed on the server.
 */
export async function POST(req: Request) {
  if (!isSupabaseConfigured) {
    return Response.json(
      { error: "Capture API זמין רק במצב ענן (Supabase). במצב מקומי השתמש בכפתור השיתוף או בבוקמרקלט." },
      { status: 501 },
    );
  }
  if (!rateLimit(`capture:${clientIp(req)}`, 30, 60_000)) {
    return Response.json({ error: "rate limited" }, { status: 429 });
  }
  const token = req.headers.get("authorization")?.match(/^Bearer\s+(\S{20,200})$/i)?.[1];
  if (!token) return Response.json({ error: "חסר טוקן (Authorization: Bearer …)" }, { status: 401 });

  const parsed = captureSchema.safeParse(await readJson(req, 40_000));
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0]?.message ?? "גוף בקשה לא תקין" }, { status: 400 });

  // iOS share sheets often send "caption text https://link" as one string
  const rawUrl = parsed.data.url?.trim() || extractUrls(parsed.data.text ?? "")[0] || "";
  const url = rawUrl ? coerceUrl(rawUrl) : null;
  if (rawUrl && !url) return Response.json({ error: "כתובת URL לא תקינה" }, { status: 400 });

  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const { data, error } = await supabase.rpc("capture_with_token", {
    p_token: token,
    p_url: url,
    p_text: parsed.data.text ?? "",
    p_title: parsed.data.title ?? "",
    p_kind: detectSourceKind(url),
  });
  if (error) {
    // SQLSTATEs raised by capture_with_token (supabase/migrations)
    if (error.code === "28000" || /invalid token/i.test(error.message)) return Response.json({ error: "טוקן לא תקין או בוטל" }, { status: 401 });
    if (error.code === "54000") return Response.json({ error: "יותר מדי שמירות בשעה האחרונה — נסה שוב מאוחר יותר" }, { status: 429 });
    if (error.code === "22023") return Response.json({ error: "צריך קישור תקין או טקסט לשמירה" }, { status: 400 });
    return Response.json({ error: "השמירה נכשלה" }, { status: 500 });
  }
  return Response.json({ ok: true, id: data }, { status: 201 });
}
