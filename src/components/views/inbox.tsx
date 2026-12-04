"use client";

import {
  Archive,
  Check,
  ExternalLink,
  ImagePlus,
  Inbox,
  Link2,
  Loader2,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { SourceKindIcon } from "@/components/icons";
import { EmptyState, NotFoundCard, PageHeader, Ready } from "@/components/page";
import { useLibrary, useStore } from "@/components/providers/store-provider";
import { useUI } from "@/components/providers/ui-provider";
import { Favicon, Name } from "@/components/resource/bits";
import { ResourcePicker } from "@/components/resource/resource-picker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm";
import { Field, Input, NativeSelect, Textarea } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/menu";
import { Checkbox, SegmentedControl } from "@/components/ui/misc";
import { useAutosave } from "@/hooks/use-autosave";
import { fetchMetadata } from "@/lib/client/api";
import { findDuplicate } from "@/lib/domain/backup";
import { findMentions } from "@/lib/domain/classifier";
import { nowIso } from "@/lib/domain/factory";
import { SOURCE_KIND_LABEL, SOURCE_STATUS_LABEL } from "@/lib/domain/labels";
import { normalizeText } from "@/lib/domain/search";
import { SOURCE_STATUS, type ContentSource, type SourceStatus } from "@/lib/domain/types";
import { extractUrls, hostnameOf } from "@/lib/domain/url";
import { cn, timeAgo } from "@/lib/utils";

const VIA_LABEL: Record<ContentSource["capturedVia"], string> = {
  web: "נשמר מהאתר",
  share: "שיתוף מהטלפון",
  bookmarklet: "סימנייה בדפדפן",
  api: "קיצור דרך / API",
  import: "ייבוא",
  seed: "ספריית התחלה",
};

export function InboxPage() {
  const lib = useLibrary();
  const ui = useUI();
  const store = useStore();
  const [status, setStatus] = useState<SourceStatus | "all">("new");
  const [q, setQ] = useState("");
  const counts = useMemo(() => Object.fromEntries(SOURCE_STATUS.map((s) => [s, lib.sources.filter((x) => x.status === s).length])), [lib.sources]);
  const list = useMemo(() => {
    const nq = normalizeText(q);
    return lib.sources
      .filter((s) => status === "all" || s.status === status)
      .filter((s) => !nq || normalizeText(`${s.title} ${s.author ?? ""} ${s.text} ${s.notes} ${s.url ?? ""}`).includes(nq))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [lib.sources, status, q]);

  const setSourceStatus = (s: ContentSource, next: SourceStatus) => {
    store.dispatch({ type: "source.upsert", source: { ...s, status: next, updatedAt: nowIso() } });
    toast(next === "archived" ? "הועבר לארכיון" : next === "processed" ? "סומן כמעובד" : "הוחזר ל'חדש'", {
      action: { label: "בטל", onClick: () => store.dispatch({ type: "source.upsert", source: s }) },
    });
  };

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Content Inbox"
        description="רילס, פוסטים, סרטונים ומאמרים שמזכירים כלים. שומרים מהר — ממיינים וקושרים לספרייה אחר כך."
        icon={<Inbox />}
        actions={
          <Button variant="primary" onClick={() => ui.openCapture()}>
            <Plus aria-hidden /> שמירה חדשה
          </Button>
        }
      />
      <Ready>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <SegmentedControl
            label="סטטוס"
            value={status}
            onValueChange={(v) => setStatus(v as typeof status)}
            items={[
              ...SOURCE_STATUS.map((s) => ({ value: s, label: `${SOURCE_STATUS_LABEL[s]} (${counts[s]})` })),
              { value: "all", label: `הכל (${lib.sources.length})` },
            ]}
          />
          <div className="relative min-w-48 flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-text-3" aria-hidden />
            <Input type="search" aria-label="חיפוש ב-Inbox" placeholder="חיפוש בכותרות ובטקסט…" value={q} onChange={(e) => setQ(e.target.value)} className="ps-9" />
          </div>
        </div>
        {list.length === 0 ? (
          <EmptyState
            icon={<Inbox />}
            title={status === "new" ? "ה-Inbox נקי" : "אין פריטים"}
            description={
              <>
                שתף קישור מהטלפון (אחרי התקנת האפליקציה), הדבק קישור או צילום מסך כאן, או השתמש בסימנייה מהדפדפן.{" "}
                <Link href="/settings#capture" className="text-accent-text underline underline-offset-4">
                  כל דרכי השליחה
                </Link>
              </>
            }
            action={<Button onClick={() => ui.openCapture()}>שמירה חדשה</Button>}
          />
        ) : (
          <ul className="flex flex-col gap-2">
            {list.map((s) => (
              <li key={s.id} className="group relative flex gap-3 rounded-lg border border-border bg-surface p-3 transition-colors hover:border-border-strong focus-within:border-border-strong">
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-text-2">
                  <SourceKindIcon kind={s.kind} className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Link href={`/inbox/${s.id}`} dir="auto" className="truncate font-semibold outline-none after:absolute after:inset-0 after:content-[''] focus-visible:underline">
                      {s.title}
                    </Link>
                    {s.status === "new" && <span className="size-2 shrink-0 rounded-full bg-accent" role="img" aria-label="חדש" />}
                  </div>
                  <p className="mt-0.5 flex flex-wrap gap-x-2 text-xs text-text-3">
                    <span>{SOURCE_KIND_LABEL[s.kind]}</span>
                    {s.author && <bdi>{s.author}</bdi>}
                    <span>{timeAgo(s.createdAt)}</span>
                    <span>{VIA_LABEL[s.capturedVia]}</span>
                  </p>
                  {s.text && <p dir="auto" className="mt-1.5 line-clamp-2 text-sm text-text-2">{s.text}</p>}
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {s.links.length > 0 && <Badge variant="neutral"><Link2 /> {s.links.length} כלים מקושרים</Badge>}
                    {s.links.some((l) => !l.verified) && <Badge variant="warning"><ShieldAlert /> קשרים לא מאומתים</Badge>}
                    {s.screenshotIds.length > 0 && <Badge variant="outline">{s.screenshotIds.length} צילומי מסך</Badge>}
                  </div>
                </div>
                <div className="relative z-10 flex items-start gap-1">
                  {s.status !== "archived" && (
                    <Button variant="ghost" size="icon-sm" aria-label={`העבר לארכיון: ${s.title}`} onClick={() => setSourceStatus(s, "archived")}>
                      <Archive aria-hidden />
                    </Button>
                  )}
                  {s.status === "new" && (
                    <Button variant="ghost" size="icon-sm" aria-label={`סמן כמעובד: ${s.title}`} onClick={() => setSourceStatus(s, "processed")}>
                      <Check aria-hidden />
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Ready>
    </div>
  );
}

export function SourceDetailRoute() {
  const { id } = useParams<{ id: string }>();
  return (
    <Ready>
      <SourceLoader id={id} />
    </Ready>
  );
}

function SourceLoader({ id }: { id: string }) {
  const lib = useLibrary();
  const s = lib.sources.find((x) => x.id === id);
  if (!s) return <NotFoundCard what="הפריט" backHref="/inbox" backLabel="חזרה ל-Inbox" />;
  return <SourceDetail key={s.id} source={s} />;
}

function Screenshot({ id, onRemove }: { id: string; onRemove: () => void }) {
  const store = useStore();
  const [url, setUrl] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    store.blobs.url(id).then((u) => alive && setUrl(u)).catch(() => alive && setUrl(null));
    return () => {
      alive = false;
    };
  }, [id, store]);
  return (
    <li className="group relative overflow-hidden rounded-md border border-border bg-surface-2">
      {url ? (
        <a href={url} target="_blank" rel="noopener noreferrer" aria-label="פתח צילום מסך בגודל מלא">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt="צילום מסך שנשמר" className="aspect-[9/16] w-full object-cover" />
        </a>
      ) : (
        <div className="flex aspect-[9/16] items-center justify-center text-xs text-text-3">{url === null ? "התמונה לא זמינה במכשיר הזה" : "טוען…"}</div>
      )}
      <Button variant="secondary" size="icon-sm" className="absolute top-1.5 end-1.5 opacity-90" aria-label="הסר צילום מסך" onClick={onRemove}>
        <X aria-hidden />
      </Button>
    </li>
  );
}

function SourceDetail({ source }: { source: ContentSource }) {
  const store = useStore();
  const lib = useLibrary();
  const ui = useUI();
  const router = useRouter();
  const [del, setDel] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const save = useAutosave<ContentSource>((patch) => {
    const cur = store.getState().library.sources.find((x) => x.id === source.id);
    if (cur) store.dispatch({ type: "source.upsert", source: { ...cur, ...patch, updatedAt: nowIso() } });
  });
  const s: ContentSource = { ...source, ...save.pending };
  const byId = useMemo(() => new Map(lib.resources.map((r) => [r.id, r])), [lib.resources]);
  const linkedIds = s.links.map((l) => l.resourceId);

  const extracted = useMemo(() => {
    const urls = extractUrls(`${s.text}\n${s.notes}`).filter((u) => !s.url || hostnameOf(u) !== hostnameOf(s.url));
    const urlRows = urls.map((u) => ({ url: u, existing: findDuplicate(lib.resources, u) }));
    const mentions = findMentions(`${s.title}\n${s.text}\n${s.notes}`, lib.resources).filter((r) => !linkedIds.includes(r.id));
    return { urlRows, mentions };
  }, [s.text, s.notes, s.title, s.url, lib.resources, linkedIds]);

  // Unverified links are summarised once above the list; a note repeated on every row is shown there, not per row.
  const shownLinks = s.links.filter((l) => byId.has(l.resourceId));
  const unverified = shownLinks.filter((l) => !l.verified);
  const sharedNote = unverified.length > 1 && unverified.every((l) => l.note === unverified[0].note) ? unverified[0].note : null;

  const link = (resourceId: string, verified: boolean, note: string | null = null) => {
    if (linkedIds.includes(resourceId)) return;
    save.change({ links: [...s.links, { resourceId, verified, note }] }, true);
  };
  const newUrls = extracted.urlRows.filter((x) => !x.existing).map((x) => x.url);

  async function addScreenshots(files: FileList | null) {
    const ids: string[] = [];
    for (const f of [...(files ?? [])].slice(0, 10)) {
      if (!f.type.startsWith("image/") || f.size > 8_000_000) {
        toast.error(`${f.name}: רק תמונות עד 8MB`);
        continue;
      }
      ids.push(await store.blobs.put(f, f.name));
    }
    if (ids.length) save.change({ screenshotIds: [...s.screenshotIds, ...ids] }, true);
  }

  async function refresh() {
    if (!s.url) return;
    setRefreshing(true);
    try {
      const meta = await fetchMetadata(s.url);
      const patch: Partial<ContentSource> = {};
      if (meta.title && (!s.title || s.title === hostnameOf(s.url))) patch.title = meta.title;
      if (meta.author && !s.author) patch.author = meta.author;
      if (meta.image && !s.thumbnailUrl) patch.thumbnailUrl = meta.image;
      if (meta.text && !s.text.includes(meta.text.slice(0, 40))) patch.text = [s.text, meta.text].filter(Boolean).join("\n\n");
      save.change(patch, true);
      toast(meta.warning ?? (Object.keys(patch).length ? "הפרטים עודכנו" : "לא נמצא מידע חדש"));
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl">
      <nav aria-label="פירורי לחם" className="mb-4 text-sm text-text-3">
        <Link href="/inbox" className="hover:text-text">
          Content Inbox
        </Link>
      </nav>
      <header className="mb-6 flex flex-wrap items-start gap-4">
        <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-text-2">
          <SourceKindIcon kind={s.kind} className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <label htmlFor="src-title" className="sr-only">
            כותרת
          </label>
          <input
            id="src-title"
            dir="auto"
            value={s.title}
            onChange={(e) => save.change({ title: e.target.value })}
            onBlur={save.flush}
            className="w-full rounded-md bg-transparent text-right text-2xl font-semibold tracking-tight outline-none hover:bg-surface-2/60 focus-visible:bg-surface-2/60 focus-visible:ring-3 focus-visible:ring-accent/20"
          />
          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-text-3">
            <span>{SOURCE_KIND_LABEL[s.kind]}</span>
            {s.author && <bdi>{s.author}</bdi>}
            <span>נשמר {timeAgo(s.createdAt)}</span>
            <span>· {VIA_LABEL[s.capturedVia]}</span>
          </p>
        </div>
        <div className="flex w-full items-center gap-1.5 sm:w-auto">
          <label htmlFor="src-status" className="sr-only">
            סטטוס
          </label>
          <NativeSelect id="src-status" className="w-auto" value={s.status} onChange={(e) => save.change({ status: e.target.value as SourceStatus }, true)}>
            {SOURCE_STATUS.map((x) => (
              <option key={x} value={x}>
                {SOURCE_STATUS_LABEL[x]}
              </option>
            ))}
          </NativeSelect>
          {s.url && (
            <Button asChild variant="primary">
              <a href={s.url} target="_blank" rel="noopener noreferrer">
                <ExternalLink aria-hidden /> פתח מקור
              </a>
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="secondary" size="icon" aria-label="פעולות נוספות">
                <MoreHorizontal aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              {s.url && (
                <DropdownMenuItem onSelect={() => void refresh()}>
                  <RefreshCw aria-hidden /> משוך שוב פרטים מהקישור
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem destructive onSelect={() => setDel(true)}>
                <Trash2 aria-hidden /> מחק פריט
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-6">
          <section className="rounded-lg border border-border bg-surface p-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-text-2">תוכן המקור</h2>
              {refreshing && <Loader2 className="size-4 animate-spin text-text-3" aria-label="מושך פרטים" />}
            </div>
            <p className="mb-3 text-xs text-text-3">כיתוב, תמלול או טקסט שהודבק. זה תוכן חיצוני — הוא מוצג כטקסט בלבד ולא מבוצע.</p>
            <label htmlFor="src-text" className="sr-only">
              תוכן המקור
            </label>
            <Textarea
              id="src-text"
              dir="auto"
              rows={8}
              value={s.text}
              onChange={(e) => save.change({ text: e.target.value })}
              onBlur={save.flush}
              placeholder="הדבק כאן את הכיתוב או התמלול — המערכת תזהה קישורים ושמות כלים."
            />
          </section>

          <section className="rounded-lg border border-border bg-surface p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-text-2">צילומי מסך</h2>
              <label className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-md border border-border px-3 text-sm hover:bg-surface-2 focus-within:outline-2 focus-within:outline-ring">
                <ImagePlus className="size-4" aria-hidden /> הוסף
                <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => void addScreenshots(e.target.files)} />
              </label>
            </div>
            {s.screenshotIds.length ? (
              <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {s.screenshotIds.map((sid) => (
                  <Screenshot
                    key={sid}
                    id={sid}
                    onRemove={() => {
                      save.change({ screenshotIds: s.screenshotIds.filter((x) => x !== sid) }, true);
                      void store.blobs.remove(sid);
                    }}
                  />
                ))}
              </ul>
            ) : (
              <p className="text-sm text-text-3">אין צילומי מסך. אפשר להדביק תמונה (⌘V) בכל מקום במערכת.</p>
            )}
            <p className="mt-3 text-xs text-text-3">זיהוי טקסט אוטומטי מתמונות (OCR) עדיין לא מומש — כרגע יש להקליד את שמות הכלים שמופיעים בצילום בשדה התוכן.</p>
          </section>

          <section className="rounded-lg border border-border bg-surface p-4">
            <h2 className="mb-2 text-sm font-semibold text-text-2">הערות אישיות</h2>
            <label htmlFor="src-notes" className="sr-only">
              הערות אישיות
            </label>
            <Textarea id="src-notes" dir="auto" rows={3} value={s.notes} onChange={(e) => save.change({ notes: e.target.value })} onBlur={save.flush} placeholder="למה שמרת את זה, מה לבדוק…" />
          </section>
        </div>

        <aside className="flex flex-col gap-4" aria-label="כלים מהמקור">
          <section className="rounded-lg border border-border bg-surface p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-text-2">כלים מקושרים</h2>
              <ResourcePicker
                value={linkedIds}
                onChange={(ids) => {
                  const keep = s.links.filter((l) => ids.includes(l.resourceId));
                  const added = ids.filter((id) => !linkedIds.includes(id)).map((resourceId) => ({ resourceId, verified: false, note: null }));
                  save.change({ links: [...keep, ...added] }, true);
                }}
                label="קשר כלי"
                align="end"
              />
            </div>
            {shownLinks.length === 0 ? (
              <p className="text-sm text-text-3">עוד לא קושרו כלים למקור הזה.</p>
            ) : (
              <>
                {unverified.length > 0 && (
                  <p className="mb-2.5 flex items-start gap-1.5 rounded-md bg-warning/14 px-2.5 py-2 text-xs text-warning">
                    <ShieldAlert className="mt-px size-3.5 shrink-0" aria-hidden />
                    <span>
                      {unverified.length} מתוך {shownLinks.length} {unverified.length === 1 ? "לא אומת" : "לא אומתו"} מול המקור
                      {sharedNote ? ` · ${sharedNote}` : ""}
                    </span>
                  </p>
                )}
                <ul className="flex flex-col gap-1.5">
                  {shownLinks.map((l) => {
                    const r = byId.get(l.resourceId)!;
                    const note = !l.verified && l.note && l.note !== sharedNote ? l.note : null;
                    return (
                      <li key={l.resourceId} className="flex items-center gap-2 rounded-md border border-border py-1.5 ps-2.5 pe-1">
                        <Favicon src={r.faviconUrl} name={r.name} size={18} />
                        <div className="min-w-0 flex-1">
                          <Link href={`/resources/${r.id}`} className="block truncate text-sm hover:underline">
                            <Name>{r.name}</Name>
                          </Link>
                          {note && <p className="truncate text-xs text-text-3">{note}</p>}
                        </div>
                        <label className="flex min-h-6 shrink-0 cursor-pointer items-center gap-1.5 text-xs text-text-2">
                          <Checkbox
                            aria-label={`${r.name}: אומת שהמקור באמת מזכיר את הכלי`}
                            checked={l.verified}
                            onCheckedChange={(v) => save.change({ links: s.links.map((x) => (x.resourceId === l.resourceId ? { ...x, verified: v === true } : x)) }, true)}
                          />
                          אומת
                        </label>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`נתק את ${r.name}`}
                          onClick={() => save.change({ links: s.links.filter((x) => x.resourceId !== l.resourceId) }, true)}
                        >
                          <X aria-hidden />
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </section>

          <section className="rounded-lg border border-border bg-surface p-4">
            <h2 className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-text-2">
              <Sparkles className="size-3.5 text-accent-text" aria-hidden /> זוהו בטקסט
            </h2>
            <p className="mb-3 text-xs text-text-3">קישורים ושמות כלים שנמצאו בתוכן ובהערות. שום דבר לא נוסף בלי אישורך.</p>
            {extracted.urlRows.length === 0 && extracted.mentions.length === 0 ? (
              <p className="text-sm text-text-3">לא זוהו קישורים או כלים מוכרים. הדבק את הכיתוב בשדה התוכן.</p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {extracted.mentions.map((r) => (
                  <li key={r.id} className="flex items-center gap-2 text-sm">
                    <Favicon src={r.faviconUrl} name={r.name} size={18} />
                    <Name className="min-w-0 flex-1 truncate font-medium">{r.name}</Name>
                    <Badge variant="neutral">בספרייה</Badge>
                    <Button size="sm" variant="secondary" onClick={() => link(r.id, false, "זוהה לפי שם בטקסט — לא אומת")}>
                      קשר
                    </Button>
                  </li>
                ))}
                {extracted.urlRows.map(({ url, existing }) => (
                  <li key={url} className="flex items-center gap-2 text-sm">
                    <Link2 className="size-4 shrink-0 text-text-3" aria-hidden />
                    <span className="ltr min-w-0 flex-1 truncate text-text-2">{hostnameOf(url)}</span>
                    {existing ? (
                      linkedIds.includes(existing.id) ? (
                        <Badge variant="success">מקושר</Badge>
                      ) : (
                        <Button size="sm" variant="secondary" onClick={() => link(existing.id, true)}>
                          קשר ({existing.name})
                        </Button>
                      )
                    ) : (
                      <Button size="sm" variant="secondary" onClick={() => ui.openAdd({ url, sourceId: s.id })}>
                        <Plus aria-hidden /> לספרייה
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {newUrls.length > 1 && (
              <Button className="mt-3 w-full" variant="subtle" onClick={() => ui.openAdd({ text: newUrls.join("\n"), sourceId: s.id, tab: "bulk" })}>
                הוסף את כל {newUrls.length} הקישורים החדשים
              </Button>
            )}
          </section>

          {s.status === "new" && (
            <Button
              variant="secondary"
              onClick={() => {
                save.change({ status: "processed" }, true);
                toast.success("סומן כמעובד");
              }}
            >
              <Check aria-hidden /> סיימתי לעבד את הפריט
            </Button>
          )}
          <Field label="קישור המקור" htmlFor="src-url" className={cn(!s.url && "opacity-80")}>
            <Input id="src-url" dir="ltr" value={s.url ?? ""} placeholder="https://…" onChange={(e) => save.change({ url: e.target.value || null })} onBlur={save.flush} />
          </Field>
        </aside>
      </div>
      <ConfirmDialog
        open={del}
        onOpenChange={setDel}
        title="למחוק את הפריט מה-Inbox?"
        description="הכלים שקושרו אליו יישארו בספרייה. צילומי המסך יימחקו."
        confirmLabel="מחק"
        destructive
        onConfirm={() => {
          store.dispatch({ type: "source.delete", id: s.id });
          for (const sid of s.screenshotIds) void store.blobs.remove(sid);
          router.push("/inbox");
          toast("הפריט נמחק");
        }}
      />
    </div>
  );
}
