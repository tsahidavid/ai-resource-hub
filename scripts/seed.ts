/**
 * Loads the starter library (24 resources, 14 categories, 3 Inbox sources,
 * 1 workflow) into ONE user's cloud account.
 *
 *   npm run seed              # refuses if the account already has data
 *   npm run seed -- --replace # wipes that user's library first
 *
 * Reads .env.local: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY,
 * SEED_USER_EMAIL. The service-role key bypasses RLS, so it stays on your
 * machine — never in Vercel, never in the browser. The user must have signed
 * in once (magic link) so the account exists.
 *
 * Alternative without any secret: sign in and press "טען ספריית פתיחה" on the
 * empty dashboard.
 */
import { createClient } from "@supabase/supabase-js";
import { EMPTY_LIBRARY } from "@/lib/domain/types";
import { buildStarterLibrary } from "@/lib/seed";
import { SupabaseAdapter } from "@/lib/storage/supabase-adapter";

const PARENT_TABLES = ["content_sources", "workflows", "collections", "resources", "categories", "activity"] as const;

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const email = process.env.SEED_USER_EMAIL?.trim().toLowerCase();
  const replace = process.argv.includes("--replace");
  if (!url || !key || !email) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY or SEED_USER_EMAIL in .env.local");
  }
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  let userId: string | undefined;
  for (let page = 1; !userId; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    userId = data.users.find((u) => u.email?.toLowerCase() === email)?.id;
    if (data.users.length < 200) break;
  }
  if (!userId) throw new Error(`No user ${email}. Open the app, sign in once with the magic link, then run again.`);

  const { count, error: countError } = await db.from("resources").select("id", { count: "exact", head: true }).eq("user_id", userId);
  if (countError) throw countError;
  if (count && !replace) throw new Error(`${email} already has ${count} resources. Re-run with --replace to wipe and reload.`);
  if (replace) {
    // service role sees every user's rows — always scope by user_id
    for (const t of PARENT_TABLES) {
      const { error } = await db.from(t).delete().eq("user_id", userId);
      if (error) throw error;
    }
  }

  const lib = buildStarterLibrary();
  await new SupabaseAdapter(db, userId).persist({ type: "library.replace", library: lib }, lib, EMPTY_LIBRARY);
  console.log(`Seeded ${lib.resources.length} resources, ${lib.categories.length} categories, ${lib.sources.length} Inbox items, ${lib.workflows.length} workflows for ${email}.`);
}

main().catch((e: unknown) => {
  console.error(`seed failed: ${e instanceof Error ? e.message : String(e)}`);
  process.exit(1);
});
