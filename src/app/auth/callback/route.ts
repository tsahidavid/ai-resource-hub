import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/config";
import { supabaseServer } from "@/lib/server/supabase";

/** Only same-origin relative paths are allowed as the post-login destination (no open redirect). */
export function safeNext(next: string | null): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/";
  return next;
}

/** Magic-link landing: exchanges the one-time code for a session cookie. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const next = safeNext(url.searchParams.get("next"));
  const code = url.searchParams.get("code");
  if (!isSupabaseConfigured || !code) return NextResponse.redirect(new URL("/", url.origin));
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(new URL("/?auth_error=1", url.origin));
  return NextResponse.redirect(new URL(next, url.origin));
}
