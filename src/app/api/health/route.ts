import { isSupabaseConfigured } from "@/lib/config";

export function GET() {
  return Response.json({ ok: true, mode: isSupabaseConfigured ? "supabase" : "local" });
}
