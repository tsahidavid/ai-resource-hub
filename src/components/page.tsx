"use client";

import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { useStoreState } from "@/components/providers/store-provider";
import { Skeleton } from "@/components/ui/misc";
import { cn } from "@/lib/utils";

export function PageHeader({
  title,
  description,
  actions,
  actionsClassName,
  icon,
  crumbs,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  /** e.g. `max-sm:hidden` when every action is hidden on phones, so the empty row takes no space */
  actionsClassName?: string;
  icon?: React.ReactNode;
  crumbs?: { href: string; label: string }[];
  className?: string;
}) {
  return (
    <header className={cn("mb-5 flex flex-col gap-2 sm:mb-8 sm:gap-3", className)}>
      {crumbs?.length ? (
        <nav aria-label="פירורי לחם">
          <ol className="flex flex-wrap items-center gap-1 text-sm text-text-3">
            {crumbs.map((c) => (
              <li key={c.href} className="flex items-center gap-1">
                <Link href={c.href} className="rounded hover:text-text">
                  {c.label}
                </Link>
                <ChevronLeft className="size-3.5" aria-hidden />
              </li>
            ))}
          </ol>
        </nav>
      ) : null}
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2.5 sm:gap-y-3">
        <div className="flex min-w-0 items-start gap-3">
          {icon ? (
            <span className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-accent-text sm:size-9 [&_svg]:size-4 sm:[&_svg]:size-[18px]">
              {icon}
            </span>
          ) : null}
          <div className="min-w-0">
            <h1 className="text-xl font-semibold tracking-tight text-balance sm:text-2xl">{title}</h1>
            {description ? <p className="mt-0.5 max-w-2xl text-sm text-text-2 text-pretty sm:mt-1 sm:text-md">{description}</p> : null}
          </div>
        </div>
        {actions ? <div className={cn("flex flex-wrap items-center gap-2", actionsClassName)}>{actions}</div> : null}
      </div>
    </header>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center rounded-xl border border-dashed border-border-strong px-6 py-14 text-center", className)}>
      {icon ? (
        <span className="mb-4 inline-flex size-11 items-center justify-center rounded-xl bg-surface-2 text-text-3 [&_svg]:size-5" aria-hidden>
          {icon}
        </span>
      ) : null}
      <p className="text-md font-semibold">{title}</p>
      {description ? <p className="mt-1 max-w-sm text-sm text-text-3 text-pretty">{description}</p> : null}
      {action ? <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div> : null}
    </div>
  );
}

export function Section({ title, action, children, className, id }: { title: string; action?: React.ReactNode; children: React.ReactNode; className?: string; id?: string }) {
  const hid = id ? `${id}-title` : undefined;
  return (
    <section aria-labelledby={hid} id={id} className={cn("flex flex-col gap-3", className)}>
      <div className="flex items-center justify-between gap-3">
        <h2 id={hid} className="text-sm font-semibold text-text-2">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function GridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true" aria-label="טוען…">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="overflow-hidden rounded-lg border border-border bg-surface">
          <Skeleton className="aspect-[16/9] rounded-none" />
          <div className="flex flex-col gap-2 p-3.5">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-3/4" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Renders children only once the library is loaded; shows a skeleton before that. */
export function Ready({ children, fallback }: { children: React.ReactNode; fallback?: React.ReactNode }) {
  const { status } = useStoreState();
  if (status === "loading") return <>{fallback ?? <GridSkeleton />}</>;
  return <>{children}</>;
}

export function NotFoundCard({ what, backHref, backLabel }: { what: string; backHref: string; backLabel: string }) {
  return (
    <EmptyState
      className="mt-10"
      title={`${what} לא נמצא`}
      description="ייתכן שהפריט נמחק, או שהקישור שגוי."
      action={
        <Link href={backHref} className="text-sm font-medium text-accent-text underline underline-offset-4">
          {backLabel}
        </Link>
      }
    />
  );
}
