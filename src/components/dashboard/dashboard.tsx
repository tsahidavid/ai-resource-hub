"use client";

import { ArrowLeft, Clock, Inbox, Layers, ListChecks, Plus, Search, Sparkles, Star, Workflow } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CategoryIcon, SourceKindIcon } from "@/components/icons";
import { EmptyState, Section } from "@/components/page";
import { useStore, useStoreState } from "@/components/providers/store-provider";
import { useUI } from "@/components/providers/ui-provider";
import { Favicon, Name } from "@/components/resource/bits";
import { ResourceCard } from "@/components/resource/resource-views";
import { Kbd } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/misc";
import { SOURCE_KIND_LABEL } from "@/lib/domain/labels";
import type { Resource } from "@/lib/domain/types";
import { hostnameOf } from "@/lib/domain/url";
import { cn, timeAgo } from "@/lib/utils";

function Stat({ href, label, value, icon, tone }: { href: string; label: string; value: number; icon: React.ReactNode; tone?: "accent" }) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-3 rounded-lg border border-border bg-surface p-3.5 transition-colors hover:border-border-strong"
    >
      <span className={cn("hidden size-9 shrink-0 items-center justify-center rounded-md bg-surface-2 text-text-2 sm:inline-flex [&_svg]:size-4", tone === "accent" && "bg-accent-subtle text-accent-text")} aria-hidden>
        {icon}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="text-xl font-semibold tabular-nums leading-tight">{value.toLocaleString("he-IL")}</span>
        <span className="text-sm leading-tight text-text-3">{label}</span>
      </span>
      <ArrowLeft className="ms-auto size-4 text-text-3 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
    </Link>
  );
}

function CompactRow({ r, meta }: { r: Resource; meta: React.ReactNode }) {
  return (
    <li>
      <Link href={`/resources/${r.id}`} className="group flex items-center gap-3 rounded-md px-2 py-2 transition-colors hover:bg-surface-2">
        <Favicon src={r.faviconUrl} name={r.name} size={24} />
        <span className="flex min-w-0 flex-1 flex-col">
          <Name className="truncate text-sm">{r.name}</Name>
          <span className="ltr truncate text-end text-xs text-text-3">{hostnameOf(r.url)}</span>
        </span>
        <span className="shrink-0 text-xs text-text-3">{meta}</span>
      </Link>
    </li>
  );
}

function Panel({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("rounded-lg border border-border bg-surface p-2", className)}>{children}</div>;
}

export function Dashboard() {
  const { library: lib, status, isEmpty, mode } = useStoreState();
  const store = useStore();
  const ui = useUI();
  const router = useRouter();
  const [q, setQ] = useState("");

  const data = useMemo(() => {
    const rs = lib.resources;
    const byCreated = [...rs].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const used = rs.filter((r) => r.lastUsedAt).sort((a, b) => b.lastUsedAt!.localeCompare(a.lastUsedAt!));
    const recommended = rs
      .filter((r) => r.status === "recommended" || r.status === "in_use" || (r.rating ?? 0) >= 4 || r.favorite)
      .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || Number(b.favorite) - Number(a.favorite));
    const counts = new Map<string, number>();
    for (const r of rs) for (const c of r.categoryIds) counts.set(c, (counts.get(c) ?? 0) + 1);
    return {
      recent: byCreated.slice(0, 6),
      used: used.slice(0, 6),
      recommended: recommended.slice(0, 3),
      counts,
      favorites: rs.filter((r) => r.favorite).length,
      toReview: rs.filter((r) => r.status === "untested" || r.status === "want_to_try").length,
      inboxNew: lib.sources.filter((s) => s.status === "new"),
      unverified: rs.filter((r) => r.verification !== "verified").length,
    };
  }, [lib]);

  if (status === "loading") {
    return (
      <div className="mx-auto flex max-w-6xl flex-col gap-6" aria-busy="true">
        <Skeleton className="h-28 w-full" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const cats = [...lib.categories].sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8">
      <section aria-labelledby="dash-title" className="relative overflow-hidden rounded-xl border border-border bg-surface px-5 py-6 sm:px-7 sm:py-7">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.55] [background:radial-gradient(60%_120%_at_100%_0%,color-mix(in_srgb,var(--accent)_14%,transparent),transparent_60%)]"
          aria-hidden
        />
        <div className="relative flex flex-col gap-4">
          <div>
            <h1 id="dash-title" className="text-2xl font-semibold tracking-tight sm:text-3xl">
              הספרייה שלך
            </h1>
            <p className="mt-1 text-md text-text-2">
              {lib.resources.length.toLocaleString("he-IL")} כלים ומשאבים · {lib.categories.length} קטגוריות · {lib.workflows.length} תהליכי עבודה
            </p>
          </div>
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              router.push(q.trim() ? `/resources?q=${encodeURIComponent(q.trim())}` : "/resources");
            }}
            className="flex flex-col gap-2 sm:flex-row"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute start-3.5 top-1/2 size-[18px] -translate-y-1/2 text-text-3" aria-hidden />
              <label htmlFor="dash-q" className="sr-only">
                חיפוש בספרייה
              </label>
              <input
                id="dash-q"
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder='מה אתה מחפש? למשל "אנימציות גלילה" או "landing page"'
                className="h-11 w-full rounded-lg border border-border bg-bg ps-10 pe-3 text-md outline-none transition-[border-color,box-shadow] placeholder:text-text-3 hover:border-border-strong focus-visible:border-accent focus-visible:ring-3 focus-visible:ring-accent/20"
              />
            </div>
            <div className="flex gap-2">
              <Button type="submit" variant="primary" size="lg" className="flex-1 sm:flex-none">
                חפש
              </Button>
              <Button type="button" size="lg" variant="secondary" onClick={() => ui.openAdd()} className="flex-1 sm:flex-none">
                <Plus aria-hidden /> הוסף
              </Button>
              <Button type="button" size="lg" variant="secondary" onClick={() => ui.openCapture()} className="flex-1 sm:flex-none" aria-label="שמור ל-Inbox">
                <Inbox aria-hidden /> <span className="hidden sm:inline">ל-Inbox</span>
              </Button>
            </div>
          </form>
          <p className="hidden text-xs text-text-3 sm:block">
            קיצורים: <Kbd>⌘K</Kbd> חיפוש ופקודות · <Kbd>N</Kbd> משאב חדש · <Kbd>/</Kbd> חיפוש · הדבקת קישור בכל מקום פותחת הוספה, הדבקת צילום מסך שומרת ל-Inbox
          </p>
        </div>
      </section>

      {isEmpty && mode === "supabase" && (
        <EmptyState
          icon={<Sparkles />}
          title="הספרייה בענן ריקה"
          description="אפשר להתחיל עם ספריית ההתחלה — 24 משאבים שאומתו מול המקור, 14 קטגוריות ותהליך עבודה מוכן — או לייבא גיבוי."
          action={
            <>
              <Button onClick={() => store.loadStarter()}>טען ספריית התחלה</Button>
              <Button variant="secondary" asChild>
                <Link href="/settings#import">ייבוא גיבוי</Link>
              </Button>
            </>
          }
        />
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat href="/resources" label="משאבים בספרייה" value={lib.resources.length} icon={<Layers />} />
        <Stat href="/favorites" label="מועדפים" value={data.favorites} icon={<Star />} />
        <Stat href="/review" label="ממתינים לבדיקה" value={data.toReview} icon={<ListChecks />} />
        <Stat href="/inbox" label="חדשים ב-Inbox" value={data.inboxNew.length} icon={<Inbox />} tone={data.inboxNew.length ? "accent" : undefined} />
      </div>

      {data.recommended.length > 0 && (
        <Section title="מומלצים ומועדפים" action={<Link href="/favorites" className="text-sm text-accent-text hover:underline">לכל המועדפים</Link>}>
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.recommended.map((r) => (
              <li key={r.id} className="flex [&>article]:flex-1">
                <ResourceCard resource={r} />
              </li>
            ))}
          </ul>
        </Section>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="נוספו לאחרונה" action={<Link href="/recent" className="text-sm text-accent-text hover:underline">הכל</Link>}>
          <Panel>
            {data.recent.length ? (
              <ul>
                {data.recent.map((r) => (
                  <CompactRow key={r.id} r={r} meta={timeAgo(r.createdAt)} />
                ))}
              </ul>
            ) : (
              <p className="p-4 text-sm text-text-3">עוד לא נוספו משאבים.</p>
            )}
          </Panel>
        </Section>
        <Section title="בשימוש לאחרונה">
          <Panel>
            {data.used.length ? (
              <ul>
                {data.used.map((r) => (
                  <CompactRow key={r.id} r={r} meta={timeAgo(r.lastUsedAt)} />
                ))}
              </ul>
            ) : (
              <div className="flex items-center gap-3 p-4 text-sm text-text-3">
                <Clock className="size-4 shrink-0" aria-hidden />
                כשתפתח אתר של כלי מתוך הספרייה, הוא יופיע כאן.
              </div>
            )}
          </Panel>
        </Section>
      </div>

      <Section title="גישה מהירה לקטגוריות" action={<Link href="/categories" className="text-sm text-accent-text hover:underline">ניהול קטגוריות</Link>}>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {cats.map((c) => (
            <li key={c.id}>
              <Link
                href={`/categories/${c.id}`}
                className="group flex h-full items-center gap-2.5 rounded-lg border border-border bg-surface px-3 py-2.5 transition-colors hover:border-border-strong"
              >
                <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-md bg-surface-2 text-text-2 group-hover:text-accent-text">
                  <CategoryIcon name={c.icon} />
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{c.name}</span>
                <span className="text-xs text-text-3 tabular-nums">{data.counts.get(c.id) ?? 0}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="ממתין במקורות (Inbox)" action={<Link href="/inbox" className="text-sm text-accent-text hover:underline">לכל ה-Inbox</Link>}>
          <Panel>
            {data.inboxNew.length ? (
              <ul>
                {data.inboxNew.slice(0, 5).map((s) => (
                  <li key={s.id}>
                    <Link href={`/inbox/${s.id}`} className="flex items-center gap-3 rounded-md px-2 py-2 transition-colors hover:bg-surface-2">
                      <span className="inline-flex size-7 items-center justify-center rounded-md bg-surface-2 text-text-2">
                        <SourceKindIcon kind={s.kind} />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span dir="auto" className="truncate text-sm font-medium">{s.title}</span>
                        <span className="text-xs text-text-3">{SOURCE_KIND_LABEL[s.kind]} · {timeAgo(s.createdAt)}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="p-4 text-sm text-text-3">אין פריטים חדשים. שתף רילס, פוסט או קישור מהטלפון כדי לשמור אותו לכאן.</p>
            )}
          </Panel>
        </Section>
        <Section title="תהליכי עבודה" action={<Link href="/workflows" className="text-sm text-accent-text hover:underline">הכל</Link>}>
          <Panel>
            {lib.workflows.length ? (
              <ul>
                {lib.workflows.slice(0, 4).map((w) => (
                  <li key={w.id}>
                    <Link href={`/workflows/${w.id}`} className="flex items-center gap-3 rounded-md px-2 py-2 transition-colors hover:bg-surface-2">
                      <span className="inline-flex size-7 items-center justify-center rounded-md bg-accent-subtle text-accent-text">
                        <Workflow className="size-4" aria-hidden />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate text-sm font-medium">{w.name}</span>
                        <span className="text-xs text-text-3">
                          {w.steps.length} שלבים · {new Set(w.steps.flatMap((s) => s.resourceIds)).size} כלים
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="p-4 text-sm text-text-3">עוד אין תהליכי עבודה.</p>
            )}
          </Panel>
        </Section>
      </div>

      {data.unverified > 0 && (
        <p className="text-sm text-text-3">
          {data.unverified} משאבים מסומנים כ&quot;לא אומת&quot; או &quot;אומת חלקית&quot; —{" "}
          <Link href="/resources?verification=partial,unverified" className="text-accent-text underline underline-offset-4">
            הצג אותם
          </Link>
          . {lib.resources.some((r) => r.pricing === "paid" || r.pricing === "freemium") && "מחירים נבדקו ב-3.12.2026 ועשויים להשתנות."}
        </p>
      )}
    </div>
  );
}
