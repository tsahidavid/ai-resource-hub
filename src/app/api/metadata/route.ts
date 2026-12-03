import { z } from "zod";
import { coerceUrl } from "@/lib/domain/url";
import { guard, readJson } from "@/lib/server/guard";
import { extractMetadata } from "@/lib/server/metadata";
import { UnsafeUrlError } from "@/lib/server/net";

const body = z.object({ url: z.string().min(3).max(2048) });

export async function POST(req: Request) {
  const blocked = await guard(req, { limit: 40 });
  if (blocked) return blocked;
  const parsed = body.safeParse(await readJson(req));
  const url = parsed.success ? coerceUrl(parsed.data.url) : null;
  if (!url) return Response.json({ error: "כתובת URL לא תקינה" }, { status: 400 });
  try {
    const result = await extractMetadata(url);
    return Response.json(result, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    if (e instanceof UnsafeUrlError) return Response.json({ error: e.message }, { status: 422 });
    return Response.json({ error: "חילוץ המידע נכשל" }, { status: 500 });
  }
}
