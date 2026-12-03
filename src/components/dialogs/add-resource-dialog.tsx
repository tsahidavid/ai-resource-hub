"use client";

import { AlertTriangle, ArrowRight, Link2, ListPlus, Loader2, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useLibrary, useStore } from "@/components/providers/store-provider";
import { Favicon, Name, PreviewImage } from "@/components/resource/bits";
import { ResourceFields } from "@/components/resource/resource-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/misc";
import { fetchMetadata } from "@/lib/client/api";
import { findDuplicate } from "@/lib/domain/backup";
import { draftFromMetadata, type Draft } from "@/lib/domain/draft";
import type { Resource } from "@/lib/domain/types";
import { coerceUrl, extractUrls, hostnameOf, normalizeUrl } from "@/lib/domain/url";
import { ImportPanel } from "./import-panel";

export interface AddPrefill {
  url?: string;
  text?: string;
  /** link the new resource to this inbox source */
  sourceId?: string;
  tab?: "single" | "bulk" | "file";
}

export function AddResourceDialog({ open, onOpenChange, prefill }: { open: boolean; onOpenChange: (v: boolean) => void; prefill?: AddPrefill }) {
  const [tab, setTab] = useState<"single" | "bulk" | "file">("single");
  // reset the tab whenever the dialog opens with a new prefill (state adjusted during render, not in an effect)
  const [seen, setSeen] = useState<{ open: boolean; prefill?: AddPrefill }>({ open: false });
  if (seen.open !== open || seen.prefill !== prefill) {
    setSeen({ open, prefill });
    if (open) setTab(prefill?.tab ?? (prefill?.text ? "bulk" : "single"));
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl" aria-describedby="add-desc">
        <DialogHeader>
          <DialogTitle>הוספת משאב</DialogTitle>
          <DialogDescription id="add-desc">הדבק כתובת — המערכת תחלץ שם, תיאור, לוגו ותמונה ותציע קטגוריות. הכל ניתן לעריכה לפני השמירה.</DialogDescription>
        </DialogHeader>
        <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)} className="flex min-h-0 flex-1 flex-col">
          <TabsList className="px-5">
            <TabsTrigger value="single">
              <Link2 aria-hidden /> כתובת אחת
            </TabsTrigger>
            <TabsTrigger value="bulk">
              <ListPlus aria-hidden /> כמה כתובות
            </TabsTrigger>
            <TabsTrigger value="file">
              <Upload aria-hidden /> ייבוא קובץ
            </TabsTrigger>
          </TabsList>
          <TabsContent value="single" className="flex min-h-0 flex-1 flex-col">
            {open && <SingleAdd prefill={prefill} onClose={() => onOpenChange(false)} />}
          </TabsContent>
          <TabsContent value="bulk" className="flex min-h-0 flex-1 flex-col">
            {open && <BulkAdd initialText={prefill?.text} sourceId={prefill?.sourceId} onClose={() => onOpenChange(false)} />}
          </TabsContent>
          <TabsContent value="file">
            <DialogBody>
              <ImportPanel onDone={() => onOpenChange(false)} />
            </DialogBody>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

function SingleAdd({ prefill, onClose }: { prefill?: AddPrefill; onClose: () => void }) {
  const store = useStore();
  const lib = useLibrary();
  const router = useRouter();
  const [url, setUrl] = useState(prefill?.url ?? "");
  const [phase, setPhase] = useState<"input" | "loading" | "review">("input");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const duplicate = useMemo(() => {
    const u = coerceUrl(url);
    return u ? findDuplicate(lib.resources, u) : undefined;
  }, [url, lib.resources]);

  async function analyze() {
    const u = coerceUrl(url);
    if (!u) return setError("זו לא נראית כתובת אתר תקינה");
    if (duplicate) return;
    setError(null);
    setPhase("loading");
    abort.current = new AbortController();
    let meta = null;
    try {
      meta = await fetchMetadata(u, abort.current.signal);
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      setError(`${(e as Error).message} — אפשר למלא את הפרטים ידנית.`);
    }
    setDraft(draftFromMetadata(u, meta, lib.categories));
    setPhase("review");
  }

  useEffect(() => {
    // deferred so StrictMode's mount→unmount→mount runs the extraction once
    const t = setTimeout(() => {
      if (prefill?.url && coerceUrl(prefill.url) && !findDuplicate(store.getState().library.resources, prefill.url)) void analyze();
    }, 0);
    return () => {
      clearTimeout(t);
      abort.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function save(another: boolean) {
    if (!draft) return;
    const r = draft.resource;
    const u = coerceUrl(r.url);
    if (!r.name.trim() || !u) return setError("שם וכתובת תקינה הם שדות חובה");
    const dupe = findDuplicate(lib.resources, u, r.id);
    if (dupe) return setError(`הכתובת כבר קיימת בספרייה: ${dupe.name}`);
    const resource: Resource = { ...r, url: u, name: r.name.trim() };
    store.dispatch({ type: "resource.upsert", resource });
    store.track("resource.created", resource.id, resource.name);
    if (prefill?.sourceId) linkToSource(store, prefill.sourceId, resource.id);
    toast.success(`${resource.name} נוסף לספרייה`, { action: { label: "פתח", onClick: () => router.push(`/resources/${resource.id}`) } });
    if (another) {
      setUrl("");
      setDraft(null);
      setPhase("input");
    } else onClose();
  }

  if (phase === "review" && draft) {
    const r = draft.resource;
    return (
      <>
        <DialogBody className="flex flex-col gap-5">
          <div className="flex gap-4 rounded-lg border border-border p-3">
            <PreviewImage resource={r} className="aspect-[16/10] w-36 shrink-0 rounded-md border border-border" />
            <div className="flex min-w-0 flex-col gap-1">
              <div className="flex items-center gap-2">
                <Favicon src={r.faviconUrl} name={r.name} />
                <Name className="truncate">{r.name || hostnameOf(r.url)}</Name>
              </div>
              <span className="ltr truncate text-sm text-text-3">{hostnameOf(r.url)}</span>
              {r.descriptionOriginal && <p dir="auto" className="line-clamp-2 text-sm text-text-2">{r.descriptionOriginal}</p>}
            </div>
          </div>
          {(draft.warning || error) && (
            <p role="status" className="flex items-start gap-2 rounded-md bg-warning/10 px-3 py-2 text-sm text-warning">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
              {error ?? draft.warning}
            </p>
          )}
          <ResourceFields
            value={r}
            categories={lib.categories}
            suggestedCategoryIds={draft.suggestedCategoryIds}
            onChange={(patch) => setDraft({ ...draft, resource: { ...r, ...patch } })}
          />
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setPhase("input")}>
            <ArrowRight aria-hidden /> חזרה
          </Button>
          <Button onClick={() => save(true)}>שמור והוסף עוד</Button>
          <Button variant="primary" onClick={() => save(false)}>
            שמור לספרייה
          </Button>
        </DialogFooter>
      </>
    );
  }

  return (
    <>
      <DialogBody>
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void analyze();
          }}
        >
          <label htmlFor="add-url" className="text-sm font-medium text-text-2">
            כתובת האתר או הריפו
          </label>
          <div className="flex gap-2">
            <Input
              id="add-url"
              dir="ltr"
              autoFocus
              inputMode="url"
              autoComplete="off"
              placeholder="https://…"
              value={url}
              aria-invalid={Boolean(error || duplicate)}
              aria-describedby="add-url-msg"
              onChange={(e) => {
                setUrl(e.target.value);
                setError(null);
              }}
              className="h-11 text-md"
            />
            <Button type="submit" variant="primary" size="lg" disabled={!url.trim() || phase === "loading" || Boolean(duplicate)}>
              {phase === "loading" ? <Loader2 className="animate-spin" aria-hidden /> : null}
              {phase === "loading" ? "מחלץ…" : "המשך"}
            </Button>
          </div>
          <div id="add-url-msg" aria-live="polite" className="min-h-5 text-sm">
            {duplicate ? (
              <span className="flex flex-wrap items-center gap-2 text-warning">
                <AlertTriangle className="size-4" aria-hidden /> כבר קיים בספרייה:
                <button type="button" className="font-medium text-accent-text underline-offset-4 hover:underline" onClick={() => { onClose(); router.push(`/resources/${duplicate.id}`); }}>
                  {duplicate.name}
                </button>
              </span>
            ) : error ? (
              <span className="text-danger">{error}</span>
            ) : phase === "loading" ? (
              <span className="text-text-3">קורא את האתר בצורה מאובטחת…</span>
            ) : (
              <span className="text-text-3">טיפ: אפשר גם להדביק כתובת בכל מקום במערכת (⌘V) כדי להתחיל.</span>
            )}
          </div>
          {phase === "input" && error && (
            <Button
              variant="link"
              className="self-start"
              onClick={() => {
                const u = coerceUrl(url);
                if (u) {
                  setDraft(draftFromMetadata(u, null, lib.categories));
                  setPhase("review");
                }
              }}
            >
              המשך להזנה ידנית
            </Button>
          )}
        </form>
      </DialogBody>
    </>
  );
}

function linkToSource(store: ReturnType<typeof useStore>, sourceId: string, resourceId: string) {
  const src = store.getState().library.sources.find((s) => s.id === sourceId);
  if (!src || src.links.some((l) => l.resourceId === resourceId)) return;
  store.dispatch({
    type: "source.upsert",
    source: { ...src, links: [...src.links, { resourceId, verified: true, note: null }], updatedAt: new Date().toISOString() },
  });
}

type Row = { url: string; state: "new" | "duplicate" | "invalid" | "working" | "added" | "failed"; name?: string; dupeName?: string };

function BulkAdd({ initialText, sourceId, onClose }: { initialText?: string; sourceId?: string; onClose: () => void }) {
  const store = useStore();
  const lib = useLibrary();
  const [text, setText] = useState(initialText ?? "");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [running, setRunning] = useState(false);

  function parse() {
    const seen = new Set<string>();
    const out: Row[] = [];
    for (const u of extractUrls(text)) {
      const key = normalizeUrl(u);
      if (seen.has(key)) continue;
      seen.add(key);
      const dupe = findDuplicate(lib.resources, u);
      out.push(dupe ? { url: u, state: "duplicate", dupeName: dupe.name } : { url: u, state: "new" });
    }
    setRows(out);
  }

  async function run() {
    if (!rows) return;
    setRunning(true);
    const queue = rows.map((r, i) => ({ r, i })).filter(({ r }) => r.state === "new");
    const update = (i: number, patch: Partial<Row>) => setRows((prev) => prev && prev.map((row, n) => (n === i ? { ...row, ...patch } : row)));
    let added = 0;
    const worker = async () => {
      for (let job = queue.shift(); job; job = queue.shift()) {
        update(job.i, { state: "working" });
        let meta = null;
        try {
          meta = await fetchMetadata(job.r.url);
        } catch {
          /* add with what we have */
        }
        const lib2 = store.getState().library;
        if (findDuplicate(lib2.resources, job.r.url)) {
          update(job.i, { state: "duplicate" });
          continue;
        }
        const d = draftFromMetadata(job.r.url, meta, lib2.categories);
        store.dispatch({ type: "resource.upsert", resource: d.resource });
        if (sourceId) linkToSource(store, sourceId, d.resource.id);
        added++;
        update(job.i, { state: meta ? "added" : "failed", name: d.resource.name });
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    store.track("resource.created", null, `${added} משאבים בייבוא מרובה`);
    setRunning(false);
    toast.success(`נוספו ${added} משאבים`, { description: "כולם בסטטוס 'טרם בדקתי' — עבור עליהם ברשימת הבדיקה." });
  }

  const newCount = rows?.filter((r) => r.state === "new").length ?? 0;
  const done = rows?.every((r) => r.state !== "new" && r.state !== "working");
  const LABEL: Record<Row["state"], string> = { new: "חדש", duplicate: "כבר קיים", invalid: "לא תקין", working: "מחלץ…", added: "נוסף", failed: "נוסף בלי מטא-דאטה" };

  return (
    <>
      <DialogBody className="flex flex-col gap-3">
        <label htmlFor="bulk-text" className="text-sm font-medium text-text-2">
          הדבק כתובות — אחת בשורה, או כל טקסט שיש בו קישורים (כיתוב של פוסט, מייל, רשימה)
        </label>
        <Textarea id="bulk-text" dir="auto" rows={rows ? 3 : 8} value={text} onChange={(e) => { setText(e.target.value); setRows(null); }} placeholder={"https://beui.dev\nbencho.dev\nhttps://github.com/owner/repo"} />
        {rows && (
          <ul className="flex flex-col divide-y divide-border rounded-md border border-border" aria-live="polite">
            {rows.length === 0 && <li className="p-3 text-sm text-text-3">לא נמצאו כתובות בטקסט.</li>}
            {rows.map((r) => (
              <li key={r.url} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                <span className="ltr truncate text-text-2">{r.name ?? hostnameOf(r.url)}</span>
                <span className={r.state === "duplicate" ? "text-warning" : r.state === "added" ? "text-success" : r.state === "failed" ? "text-warning" : "text-text-3"}>
                  {r.state === "working" && <Loader2 className="me-1 inline size-3.5 animate-spin" aria-hidden />}
                  {LABEL[r.state]}
                  {r.dupeName ? ` (${r.dupeName})` : ""}
                </span>
              </li>
            ))}
          </ul>
        )}
      </DialogBody>
      <DialogFooter>
        {done && rows?.length ? (
          <Button variant="primary" onClick={onClose}>
            סיום
          </Button>
        ) : rows ? (
          <Button variant="primary" onClick={run} disabled={!newCount || running}>
            {running && <Loader2 className="animate-spin" aria-hidden />}
            הוסף {newCount} חדשים
          </Button>
        ) : (
          <Button variant="primary" onClick={parse} disabled={!text.trim()}>
            מצא כתובות
          </Button>
        )}
      </DialogFooter>
    </>
  );
}
