"use client";

import {
  AlertTriangle,
  Bookmark,
  Check,
  Copy,
  ExternalLink,
  GitBranch,
  Link2,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Workflow,
  X,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { SourceKindIcon } from "@/components/icons";
import { NotFoundCard, Ready } from "@/components/page";
import { useLibrary, useStore } from "@/components/providers/store-provider";
import { CompatChips, Favicon, FavoriteButton, Name, PreviewImage, PricingBadge, Rating, StatusBadge, VerificationBadge } from "@/components/resource/bits";
import { ResourceFields, TokenInput } from "@/components/resource/resource-form";
import { ResourcePicker } from "@/components/resource/resource-picker";
import { MiniResourceLink } from "@/components/resource/resource-views";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm";
import { Field, Input, NativeSelect, Textarea } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/menu";
import { Checkbox, Skeleton } from "@/components/ui/misc";
import { useAutosave } from "@/hooks/use-autosave";
import { checkLinks } from "@/lib/client/api";
import { findDuplicate } from "@/lib/domain/backup";
import { makeCollection, nowIso } from "@/lib/domain/factory";
import { LINK_STATUS_LABEL, SOURCE_KIND_LABEL, TYPE_LABEL, VERIFICATION_LABEL } from "@/lib/domain/labels";
import { VERIFICATION, type Resource, type Verification } from "@/lib/domain/types";
import { coerceUrl, hostnameOf } from "@/lib/domain/url";
import { cn, formatDate, timeAgo } from "@/lib/utils";

function Card({ title, children, className, action }: { title?: string; children: React.ReactNode; className?: string; action?: React.ReactNode }) {
  return (
    <section className={cn("rounded-lg border border-border bg-surface p-4", className)}>
      {title && (
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-text-2">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

function MetaRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 py-2 text-sm">
      <dt className="shrink-0 text-text-3">{label}</dt>
      <dd className="min-w-0 text-end text-text">{children}</dd>
    </div>
  );
}

function ReadDetails({ r, categories }: { r: Resource; categories: { id: string; name: string }[] }) {
  return (
    <div className="flex flex-col gap-4">
      {r.descriptionHe || r.descriptionOriginal ? (
        <p dir="auto" className="max-w-[70ch] text-md leading-relaxed text-text">
          {r.descriptionHe || r.descriptionOriginal}
        </p>
      ) : (
        <p className="text-sm text-text-3">אין עדיין תיאור.</p>
      )}
      <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
        {categories.length > 0 && (
          <div>
            <dt className="mb-1 text-text-3">קטגוריות</dt>
            <dd className="flex flex-wrap gap-x-3 gap-y-1">
              {categories.map((c) => (
                <Link key={c.id} href={`/categories/${c.id}`} className="text-accent-text hover:underline">
                  {c.name}
                </Link>
              ))}
            </dd>
          </div>
        )}
        {r.compat.length > 0 && (
          <div>
            <dt className="mb-1 text-text-3">עובד עם</dt>
            <dd>
              <CompatChips compat={r.compat} max={12} />
            </dd>
          </div>
        )}
        {r.tags.length > 0 && (
          <div>
            <dt className="mb-1 text-text-3">תגיות</dt>
            <dd className="ltr text-end text-text-2">{r.tags.map((t) => `#${t}`).join(" ")}</dd>
          </div>
        )}
        {(r.rating || r.openSource) && (
          <div>
            <dt className="mb-1 text-text-3">עוד</dt>
            <dd className="flex items-center gap-3 text-text-2">
              <Rating value={r.rating} />
              {r.openSource && <span>קוד פתוח</span>}
            </dd>
          </div>
        )}
      </dl>
    </div>
  );
}

export function ResourceDetailRoute() {
  const { id } = useParams<{ id: string }>();
  return (
    <Ready fallback={<DetailSkeleton />}>
      <ResourceDetailLoader id={id} />
    </Ready>
  );
}

function DetailSkeleton() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4" aria-busy="true">
      <Skeleton className="h-10 w-1/3" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

function ResourceDetailLoader({ id }: { id: string }) {
  const lib = useLibrary();
  const r = lib.resources.find((x) => x.id === id);
  if (!r) return <NotFoundCard what="המשאב" backHref="/resources" backLabel="חזרה לכל המשאבים" />;
  return <ResourceDetail key={r.id} resource={r} />;
}

function ResourceDetail({ resource }: { resource: Resource }) {
  const store = useStore();
  const lib = useLibrary();
  const router = useRouter();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [checking, setChecking] = useState(false);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  const save = useAutosave<Resource>((patch) => {
    const clean = { ...patch };
    if ("name" in clean && !clean.name?.trim()) delete clean.name;
    if ("url" in clean) {
      const u = coerceUrl(clean.url ?? "");
      const dupe = u ? findDuplicate(store.getState().library.resources, u, resource.id) : undefined;
      if (!u || dupe) {
        setUrlError(!u ? "כתובת לא תקינה — לא נשמרה" : `הכתובת כבר קיימת אצל ${dupe!.name} — לא נשמרה`);
        delete clean.url;
      } else {
        setUrlError(null);
        clean.url = u;
      }
    }
    if (Object.keys(clean).length) store.dispatch({ type: "resource.patch", id: resource.id, patch: clean });
  });
  const r: Resource = { ...resource, ...save.pending };

  const related = useMemo(() => {
    const byId = new Map(lib.resources.map((x) => [x.id, x]));
    return {
      alternatives: r.alternativeIds.map((id) => byId.get(id)).filter(Boolean) as Resource[],
      referencedBy: lib.resources.filter((x) => x.alternativeIds.includes(r.id)),
      collections: lib.collections,
      workflows: lib.workflows.filter((w) => w.steps.some((s) => s.resourceIds.includes(r.id))),
      sources: lib.sources.filter((s) => s.links.some((l) => l.resourceId === r.id)),
      categories: lib.categories.filter((c) => r.categoryIds.includes(c.id)),
    };
  }, [lib, r.alternativeIds, r.id, r.categoryIds]);

  async function runCheck() {
    setChecking(true);
    try {
      const [res] = await checkLinks([r.url]);
      save.change({ linkStatus: res.linkStatus, lastVerifiedAt: nowIso() }, true);
      toast(res.linkStatus === "ok" ? "הקישור תקין" : `תוצאת הבדיקה: ${LINK_STATUS_LABEL[res.linkStatus]}`, {
        description: res.finalUrl && hostnameOf(res.finalUrl) !== hostnameOf(r.url) ? `מפנה אל ${hostnameOf(res.finalUrl)}` : undefined,
      });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setChecking(false);
    }
  }

  function remove() {
    const before = store.getState().library;
    const touchedCollections = before.collections.filter((c) => c.resourceIds.includes(r.id));
    const touchedWorkflows = before.workflows.filter((w) => w.steps.some((s) => s.resourceIds.includes(r.id)));
    const touchedSources = before.sources.filter((s) => s.links.some((l) => l.resourceId === r.id));
    const touchedResources = before.resources.filter((x) => x.alternativeIds.includes(r.id));
    const original = before.resources.find((x) => x.id === r.id)!;
    save.flush();
    store.dispatch({ type: "resource.delete", id: r.id });
    store.track("resource.deleted", null, r.name);
    router.push("/resources");
    toast(`${r.name} נמחק`, {
      duration: 8000,
      action: {
        label: "בטל",
        onClick: () => {
          store.dispatch({ type: "resource.upsert", resource: original });
          for (const x of touchedResources) {
            const cur = store.getState().library.resources.find((y) => y.id === x.id);
            if (cur) store.dispatch({ type: "resource.patch", id: x.id, patch: { alternativeIds: [...new Set([...cur.alternativeIds, r.id])] } });
          }
          for (const c of touchedCollections) store.dispatch({ type: "collection.upsert", collection: c });
          for (const w of touchedWorkflows) store.dispatch({ type: "workflow.upsert", workflow: w });
          for (const s of touchedSources) store.dispatch({ type: "source.upsert", source: s });
          toast.success("המשאב שוחזר");
        },
      },
    });
  }

  function toggleCollection(collectionId: string, on: boolean) {
    const c = store.getState().library.collections.find((x) => x.id === collectionId);
    if (!c) return;
    const resourceIds = on ? [...new Set([...c.resourceIds, r.id])] : c.resourceIds.filter((x) => x !== r.id);
    store.dispatch({ type: "collection.upsert", collection: { ...c, resourceIds, updatedAt: nowIso() } });
  }

  const [newLink, setNewLink] = useState({ label: "", url: "" });
  const [newCollection, setNewCollection] = useState("");

  return (
    <div className="mx-auto max-w-6xl">
      <nav aria-label="פירורי לחם" className="mb-4 text-sm text-text-3">
        <Link href="/resources" className="hover:text-text">
          כל המשאבים
        </Link>
        {related.categories[0] && (
          <>
            {" / "}
            <Link href={`/categories/${related.categories[0].id}`} className="hover:text-text">
              {related.categories[0].name}
            </Link>
          </>
        )}
      </nav>

      <header className="mb-6 flex flex-wrap items-start gap-4">
        <Favicon src={r.faviconUrl} name={r.name} size={48} className="rounded-xl" />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            <Name>{r.name || "ללא שם"}</Name>
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-text-3">
            <a href={r.url} target="_blank" rel="noopener noreferrer" onClick={() => store.markUsed(r.id)} className="ltr hover:text-accent-text hover:underline">
              {hostnameOf(r.url)}
            </a>
            <span aria-hidden>·</span>
            <span>{TYPE_LABEL[r.type]}</span>
            <PricingBadge pricing={r.pricing} />
            <StatusBadge status={r.status} />
            <VerificationBadge verification={r.verification} note={r.verificationNote} />
          </div>
        </div>
        <div className="flex w-full items-center gap-1.5 sm:w-auto">
          <FavoriteButton active={r.favorite} name={r.name} onToggle={() => save.change({ favorite: !r.favorite }, true)} className="size-9 border border-border" />
          <Button
            variant="secondary"
            aria-pressed={editing}
            onClick={() => {
              if (editing) save.flush();
              setEditing(!editing);
            }}
          >
            {editing ? <Check aria-hidden /> : <Pencil aria-hidden />} {editing ? "סיום עריכה" : "עריכה"}
          </Button>
          <Button asChild variant="primary">
            <a href={r.url} target="_blank" rel="noopener noreferrer" onClick={() => store.markUsed(r.id)}>
              <ExternalLink aria-hidden /> פתח אתר
            </a>
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="secondary" size="icon" aria-label="פעולות נוספות">
                <MoreHorizontal aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem
                onSelect={() => {
                  void navigator.clipboard.writeText(r.url).then(() => toast.success("הכתובת הועתקה"));
                }}
              >
                <Copy aria-hidden /> העתק כתובת
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void runCheck()}>
                <RefreshCw aria-hidden /> בדוק קישור
              </DropdownMenuItem>
              {r.githubUrl && (
                <DropdownMenuItem asChild>
                  <a href={r.githubUrl} target="_blank" rel="noopener noreferrer">
                    <GitBranch aria-hidden /> פתח ב-GitHub
                  </a>
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem destructive onSelect={() => setConfirmDelete(true)}>
                <Trash2 aria-hidden /> מחק משאב
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-6">
          {r.imageUrl && <PreviewImage resource={r} hideIfMissing className="aspect-[2/1] max-h-80 w-full rounded-lg border border-border" />}

          {urlError && (
            <p role="alert" className="flex items-center gap-2 rounded-md bg-danger-subtle px-3 py-2 text-sm text-danger">
              <AlertTriangle className="size-4" aria-hidden /> {urlError}
            </p>
          )}

          <Card title="פרטים">
            {editing ? (
              <ResourceFields value={r} categories={[...lib.categories].sort((a, b) => a.sortOrder - b.sortOrder)} onChange={(p) => save.change(p)} />
            ) : (
              <ReadDetails r={r} categories={related.categories} />
            )}
          </Card>

          <Card title="הערות אישיות">
            {editing ? (
              <>
                <label htmlFor="notes" className="sr-only">
                  הערות אישיות
                </label>
                <Textarea
                  id="notes"
                  dir="auto"
                  rows={5}
                  value={r.notes}
                  onChange={(e) => save.change({ notes: e.target.value })}
                  onBlur={save.flush}
                  placeholder="איך השתמשת בכלי, טיפים, פרומפטים שעבדו, למי זה מתאים…"
                />
              </>
            ) : r.notes ? (
              <p dir="auto" className="max-w-[70ch] whitespace-pre-wrap text-sm leading-relaxed">
                {r.notes}
              </p>
            ) : (
              <p className="text-sm text-text-3">אין עדיין הערות. אפשר להוסיף אותן במצב עריכה.</p>
            )}
          </Card>

          {editing ? (
            <Card title="יתרונות וחסרונות">
              <div className="grid gap-4 sm:grid-cols-2">
                <TokenInput label="יתרונות" value={r.pros} onChange={(pros) => save.change({ pros }, true)} placeholder="הקלדה ואז Enter" />
                <TokenInput label="חסרונות" value={r.cons} onChange={(cons) => save.change({ cons }, true)} placeholder="הקלדה ואז Enter" />
              </div>
            </Card>
          ) : (
            (r.pros.length > 0 || r.cons.length > 0) && (
              <Card title="יתרונות וחסרונות">
                <div className="grid gap-4 text-sm sm:grid-cols-2">
                  {[
                    { title: "יתרונות", items: r.pros },
                    { title: "חסרונות", items: r.cons },
                  ].map((g) => (
                    <div key={g.title}>
                      <h3 className="mb-1.5 text-text-3">{g.title}</h3>
                      {g.items.length ? (
                        <ul className="flex list-disc flex-col gap-1 ps-5">
                          {g.items.map((t) => (
                            <li key={t} dir="auto">
                              {t}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-text-3">—</p>
                      )}
                    </div>
                  ))}
                </div>
              </Card>
            )
          )}

          <Card title="קישורים נוספים">
            <ul className="mb-3 flex flex-col gap-1">
              {r.links.length === 0 && <li className="text-sm text-text-3">אין עדיין קישורים — תיעוד, מדריך, דוגמאות…</li>}
              {r.links.map((l, i) => (
                <li key={`${l.url}-${i}`} className="flex items-center gap-2 text-sm">
                  <Link2 className="size-3.5 shrink-0 text-text-3" aria-hidden />
                  <a href={l.url} target="_blank" rel="noopener noreferrer" className="truncate text-accent-text hover:underline">
                    {l.label || hostnameOf(l.url)}
                  </a>
                  <span className="ltr truncate text-xs text-text-3">{hostnameOf(l.url)}</span>
                  {editing && (
                    <button
                      aria-label={`הסר קישור ${l.label || hostnameOf(l.url)}`}
                      className="ms-auto inline-flex size-7 items-center justify-center rounded-md text-text-3 hover:bg-surface-2 hover:text-danger"
                      onClick={() => save.change({ links: r.links.filter((_, n) => n !== i) }, true)}
                    >
                      <X className="size-3.5" aria-hidden />
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {editing && (
              <form
                className="flex flex-col gap-2 sm:flex-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  const u = coerceUrl(newLink.url);
                  if (!u) return toast.error("כתובת לא תקינה");
                  save.change({ links: [...r.links, { label: newLink.label.trim(), url: u }] }, true);
                  setNewLink({ label: "", url: "" });
                }}
              >
                <Input aria-label="תיאור הקישור" placeholder="תיאור (תיעוד, מדריך…)" value={newLink.label} onChange={(e) => setNewLink({ ...newLink, label: e.target.value })} className="sm:w-48" />
                <Input aria-label="כתובת הקישור" dir="ltr" placeholder="https://…" value={newLink.url} onChange={(e) => setNewLink({ ...newLink, url: e.target.value })} />
                <Button type="submit" disabled={!newLink.url.trim()}>
                  <Plus aria-hidden /> הוסף
                </Button>
              </form>
            )}
          </Card>

          <Card
            title="חלופות דומות"
            action={editing && <ResourcePicker value={r.alternativeIds} exclude={[r.id]} onChange={(alternativeIds) => save.change({ alternativeIds }, true)} label="בחר חלופות" align="end" />}
          >
            {related.alternatives.length || related.referencedBy.length ? (
              <div className="grid gap-1 sm:grid-cols-2">
                {[...related.alternatives, ...related.referencedBy.filter((x) => !r.alternativeIds.includes(x.id))].map((a) => (
                  <MiniResourceLink key={a.id} resource={a} />
                ))}
              </div>
            ) : (
              <p className="text-sm text-text-3">אין עדיין חלופות. במצב עריכה אפשר לקשר כלים דומים להשוואה.</p>
            )}
          </Card>
        </div>

        <aside className="flex flex-col gap-4" aria-label="מידע נוסף">
          <Card title="מידע">
            <dl className="divide-y divide-border">
              <MetaRow label="תמחור">
                <span className="flex flex-col items-end gap-1">
                  <PricingBadge pricing={r.pricing} />
                  {r.pricingNote && <span className="text-xs text-text-3">{r.pricingNote}</span>}
                </span>
              </MetaRow>
              {r.compat.length > 0 && (
                <MetaRow label="עובד עם">
                  <CompatChips compat={r.compat} max={6} />
                </MetaRow>
              )}
              {r.license && (
                <MetaRow label="רישיון">
                  <span className="ltr">{r.license}</span>
                </MetaRow>
              )}
              {r.githubUrl && (
                <MetaRow label="GitHub">
                  <a href={r.githubUrl} target="_blank" rel="noopener noreferrer" className="ltr text-accent-text hover:underline">
                    {r.githubUrl.replace("https://github.com/", "")}
                  </a>
                </MetaRow>
              )}
              <MetaRow label="מצב הקישור">
                <span className="flex items-center gap-2">
                  <span className={cn(r.linkStatus === "ok" ? "text-success" : r.linkStatus === "broken" ? "text-danger" : r.linkStatus === "unknown" ? "text-text-3" : "text-warning")}>
                    {LINK_STATUS_LABEL[r.linkStatus]}
                  </span>
                  <Button variant="ghost" size="icon-sm" onClick={() => void runCheck()} disabled={checking} aria-label="בדוק קישור עכשיו">
                    {checking ? <Loader2 className="animate-spin" aria-hidden /> : <RefreshCw aria-hidden />}
                  </Button>
                </span>
              </MetaRow>
              <MetaRow label="נבדק לאחרונה">{r.lastVerifiedAt ? timeAgo(r.lastVerifiedAt) : "—"}</MetaRow>
              <MetaRow label="נוסף">{formatDate(r.createdAt)}</MetaRow>
              <MetaRow label="עודכן">{timeAgo(r.updatedAt)}</MetaRow>
              <MetaRow label="שימוש אחרון">{r.lastUsedAt ? timeAgo(r.lastUsedAt) : "—"}</MetaRow>
            </dl>
          </Card>

          <Card title="אימות המידע">
            {editing ? (
              <div className="flex flex-col gap-3">
                <Field label="סטטוס אימות" htmlFor="verification">
                  <NativeSelect id="verification" value={r.verification} onChange={(e) => save.change({ verification: e.target.value as Verification }, true)}>
                    {VERIFICATION.map((v) => (
                      <option key={v} value={v}>
                        {VERIFICATION_LABEL[v]}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
                <Field label="מה נבדק ומתי" htmlFor="vnote">
                  <Textarea id="vnote" rows={3} value={r.verificationNote ?? ""} onChange={(e) => save.change({ verificationNote: e.target.value || null })} onBlur={save.flush} placeholder="למשל: נבדק מול האתר הרשמי ב-…" />
                </Field>
              </div>
            ) : (
              <div className="flex flex-col gap-2 text-sm">
                <VerificationBadge verification={r.verification} note={r.verificationNote} />
                {r.verificationNote && (
                  <p dir="auto" className="text-text-2">
                    {r.verificationNote}
                  </p>
                )}
              </div>
            )}
          </Card>

          <Card title="אוספים">
            <ul className="flex flex-col gap-1">
              {related.collections.length === 0 && <li className="text-sm text-text-3">עוד אין אוספים.</li>}
              {related.collections.map((c) => {
                const on = c.resourceIds.includes(r.id);
                return (
                  <li key={c.id}>
                    <label className="flex cursor-pointer items-center gap-2.5 rounded-md px-1 py-1.5 text-sm hover:bg-surface-2">
                      <Checkbox checked={on} onCheckedChange={(v) => toggleCollection(c.id, v === true)} />
                      <Bookmark className="size-3.5 text-text-3" aria-hidden />
                      <span className="flex-1 truncate">{c.name}</span>
                      <span className="text-xs text-text-3 tabular-nums">{c.resourceIds.length}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
            <form
              className="mt-2 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!newCollection.trim()) return;
                const c = makeCollection({ name: newCollection.trim(), resourceIds: [r.id] });
                store.dispatch({ type: "collection.upsert", collection: c });
                store.track("collection.created", c.id, c.name);
                setNewCollection("");
                toast.success(`נוצר האוסף "${c.name}"`);
              }}
            >
              <Input aria-label="שם אוסף חדש" placeholder="אוסף חדש…" value={newCollection} onChange={(e) => setNewCollection(e.target.value)} className="h-8" />
              <Button type="submit" size="sm" disabled={!newCollection.trim()} aria-label="צור אוסף והוסף אליו">
                <Plus aria-hidden />
              </Button>
            </form>
          </Card>

          {related.workflows.length > 0 && (
            <Card title="מופיע בתהליכי עבודה">
              <ul className="flex flex-col gap-1">
                {related.workflows.map((w) => (
                  <li key={w.id}>
                    <Link href={`/workflows/${w.id}`} className="flex items-center gap-2 rounded-md px-1 py-1.5 text-sm hover:bg-surface-2">
                      <Workflow className="size-3.5 text-accent-text" aria-hidden />
                      <span className="truncate">{w.name}</span>
                      <span className="ms-auto text-xs text-text-3">
                        שלב {w.steps.findIndex((s) => s.resourceIds.includes(r.id)) + 1}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {related.sources.length > 0 && (
            <Card title="הוזכר במקורות">
              <ul className="flex flex-col gap-1">
                {related.sources.map((s) => {
                  const link = s.links.find((l) => l.resourceId === r.id)!;
                  return (
                    <li key={s.id}>
                      <Link href={`/inbox/${s.id}`} className="flex items-center gap-2 rounded-md px-1 py-1.5 text-sm hover:bg-surface-2">
                        <SourceKindIcon kind={s.kind} className="text-text-3" />
                        <span dir="auto" className="min-w-0 flex-1 truncate">{s.title}</span>
                        {link.verified ? (
                          <Badge variant="success">
                            <Check /> מאומת
                          </Badge>
                        ) : (
                          <Badge variant="warning">קשר משוער</Badge>
                        )}
                      </Link>
                      <span className="sr-only">{SOURCE_KIND_LABEL[s.kind]}</span>
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}
        </aside>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`למחוק את ${r.name}?`}
        description="המשאב יוסר גם מאוספים, מתהליכי עבודה ומקישורים במקורות. אפשר לבטל מיד אחרי המחיקה."
        confirmLabel="מחק"
        destructive
        onConfirm={remove}
      />
    </div>
  );
}
