import "server-only";
import { isSupabaseConfigured } from "@/lib/config";
import { supabaseServer } from "./supabase";

/**
 * Access policy for server routes that fetch external URLs:
 *  - cloud mode (Supabase configured): a signed-in user is required.
 *  - local mode: open, but rate-limited per IP (the routes only return parsed
 *    metadata, never raw page content, and are SSRF-guarded).
 *  - both: browsers calling from another site are refused (Sec-Fetch-Site), so a
 *    third-party page can't use the deployment as a fetch proxy via visitors.
 */
export async function guard(req: Request, opts: { limit: number; windowMs?: number }): Promise<Response | null> {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") {
    return Response.json({ error: "cross-site request refused" }, { status: 403 });
  }
  if (!rateLimit(clientIp(req), opts.limit, opts.windowMs ?? 60_000)) {
    return Response.json({ error: "יותר מדי בקשות — נסה שוב בעוד דקה" }, { status: 429 });
  }
  if (!isSupabaseConfigured) return null;
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return Response.json({ error: "נדרשת התחברות" }, { status: 401 });
  if (!isAllowedEmail(data.user.email)) return Response.json({ error: "החשבון אינו מורשה" }, { status: 403 });
  return null;
}

/**
 * Optional owner allowlist (server-only env, comma separated). When set, only
 * these signed-in emails may use the server routes. Pair it with turning off
 * open sign-ups in Supabase Auth — see README.
 */
export function isAllowedEmail(email: string | undefined | null): boolean {
  const list = (process.env.ALLOWED_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (!list.length) return true;
  return Boolean(email && list.includes(email.toLowerCase()));
}

export function clientIp(req: Request): string {
  return req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}

// Best-effort, per-instance sliding window. Good enough for a personal app;
// swap for Upstash/Vercel KV if this ever becomes multi-user.
const hits = new Map<string, number[]>();
export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (list.length >= limit) {
    hits.set(key, list);
    return false;
  }
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) hits.clear();
  return true;
}

export async function readJson<T = unknown>(req: Request, maxBytes = 64_000): Promise<T | null> {
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > maxBytes) return null;
  const text = await req.text();
  if (text.length > maxBytes) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}
