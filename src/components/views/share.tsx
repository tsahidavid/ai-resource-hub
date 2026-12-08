"use client";

import { Check, Inbox, Layers, Loader2, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SourceKindIcon } from "@/components/icons";
import { useStore, useStoreState } from "@/components/providers/store-provider";
import { useUI } from "@/components/providers/ui-provider";
import { Button } from "@/components/ui/button";
import { buildSource } from "@/lib/client/capture";
import { findDuplicate } from "@/lib/domain/backup";
import { SOURCE_KIND_LABEL } from "@/lib/domain/labels";
import type { ContentSource } from "@/lib/domain/types";
import { coerceUrl, detectSourceKind, extractUrls, hostnameOf } from "@/lib/domain/url";

const SOCIAL = new Set(["instagram_post", "instagram_reel", "youtube", "x_post"]);

/**
 * Landing page for the PWA share target (Android share sheet) and the
 * bookmarklet. Social posts go straight to the Inbox; tool websites open the
 * "add resource" flow, with the Inbox as an alternative.
 */
export function ShareView() {
  const params = useSearchParams();
  const store = useStore();
  const { status, library } = useStoreState();
  const ui = useUI();
  const router = useRouter();
  const started = useRef<string | null>(null);
  const [saved, setSaved] = useState<ContentSource | null>(null);
  const [savingManually, setSavingManually] = useState(false);

  const rawText = params.get("text") ?? "";
  const title = params.get("title") ?? "";
  const via = params.get("via") === "bookmarklet" ? "bookmarklet" : "share";
  const url = coerceUrl(params.get("url") ?? "") ?? extractUrls(`${rawText} ${title}`)[0] ?? null;
  const key = `${url}|${rawText}|${title}`;
  const kind = detectSourceKind(url);
  const route: "empty" | "inbox" | "choose" = !url && !rawText.trim() ? "empty" : !url || SOCIAL.has(kind) ? "inbox" : "choose";
  const dupe = useMemo(() => (url ? findDuplicate(library.resources, url) : undefined), [url, library.resources]);

  const toInbox = useCallback(async () => {
    const { source } = await buildSource({ url, text: rawText, title, via });
    store.dispatch({ type: "source.upsert", source });
    store.track("source.created", source.id, source.title);
    setSaved(source);
  }, [url, rawText, title, via, store]);

  // social posts and plain text are saved automatically — one tap from the share sheet
  useEffect(() => {
    if (status !== "ready" || route !== "inbox" || started.current === key) return;
    started.current = key;
    void toInbox();
  }, [status, route, key, toInbox]);

  const phase = saved ? "saved" : status !== "ready" || savingManually || route === "inbox" ? "saving" : route;

  return (
    <div className="mx-auto mt-6 max-w-md">
      <div className="rounded-xl border border-border bg-surface p-6 text-center shadow-card">
        {phase === "saving" ? (
          <div className="flex flex-col items-center gap-3 py-6" role="status">
            <Loader2 className="size-6 animate-spin text-accent-text" aria-hidden />
            <p className="text-sm text-text-2">שומר…</p>
          </div>
        ) : phase === "empty" ? (
          <div className="flex flex-col items-center gap-3 py-4">
            <p className="font-semibold">לא התקבל תוכן לשמירה</p>
            <p className="text-sm text-text-3">אפשר לשתף שוב קישור או טקסט.</p>
            <Button asChild>
              <Link href="/">לדף הבית</Link>
            </Button>
          </div>
        ) : phase === "saved" && saved ? (
          <div className="flex flex-col items-center gap-3">
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-success/15 text-success">
              <Check className="size-6" aria-hidden />
            </span>
            <h1 className="text-lg font-semibold">נשמר ב-Inbox</h1>
            <p className="flex items-center gap-2 text-sm text-text-2">
              <SourceKindIcon kind={saved.kind} /> {SOURCE_KIND_LABEL[saved.kind]}
            </p>
            <p dir="auto" className="line-clamp-2 text-sm text-text-3">
              {saved.title}
            </p>
            {saved.notes && <p className="rounded-md bg-warning/10 px-3 py-2 text-xs text-warning">{saved.notes}</p>}
            <div className="mt-2 flex w-full flex-col gap-2">
              <Button variant="primary" asChild>
                <Link href={`/inbox/${saved.id}`}>פתח ומיין עכשיו</Link>
              </Button>
              <Button variant="ghost" asChild>
                <Link href="/inbox">ל-Inbox</Link>
              </Button>
            </div>
          </div>
        ) : phase === "choose" && url ? (
          <div className="flex flex-col items-center gap-3">
            <h1 className="text-lg font-semibold">מה לעשות עם הקישור?</h1>
            <p className="ltr text-sm text-text-3">{hostnameOf(url)}</p>
            {dupe ? (
              <>
                <p className="text-sm text-text-2">הכלי כבר נמצא בספרייה: {dupe.name}</p>
                <Button variant="primary" className="w-full" asChild>
                  <Link href={`/resources/${dupe.id}`}>
                    <Layers aria-hidden /> פתח בספרייה
                  </Link>
                </Button>
              </>
            ) : (
              <Button
                variant="primary"
                size="lg"
                className="w-full"
                onClick={() => {
                  ui.openAdd({ url });
                  router.replace("/resources");
                }}
              >
                <Plus aria-hidden /> הוסף כמשאב לספרייה
              </Button>
            )}
            <Button
              size="lg"
              className="w-full"
              onClick={() => {
                setSavingManually(true);
                void toInbox().finally(() => setSavingManually(false));
              }}
            >
              <Inbox aria-hidden /> שמור ל-Inbox למיון מאוחר
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
