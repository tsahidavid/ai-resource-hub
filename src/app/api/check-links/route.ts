import { z } from "zod";
import { guard, readJson } from "@/lib/server/guard";
import { checkLink } from "@/lib/server/metadata";

const body = z.object({ urls: z.array(z.string().url().max(2048)).min(1).max(25) });

export async function POST(req: Request) {
  const blocked = await guard(req, { limit: 10 });
  if (blocked) return blocked;
  const parsed = body.safeParse(await readJson(req));
  if (!parsed.success) return Response.json({ error: "רשימת כתובות לא תקינה (עד 25)" }, { status: 400 });
  // small concurrency so we stay polite and inside serverless time limits
  const urls = [...new Set(parsed.data.urls)];
  const results: Awaited<ReturnType<typeof checkLink>>[] = [];
  for (let i = 0; i < urls.length; i += 5) {
    results.push(...(await Promise.all(urls.slice(i, i + 5).map(checkLink))));
  }
  return Response.json({ results, checkedAt: new Date().toISOString() }, { headers: { "cache-control": "no-store" } });
}
