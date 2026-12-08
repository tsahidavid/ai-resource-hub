"use client";

import { ArrowDown, ArrowUp, ArrowUpLeft, ExternalLink, Minus } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useLibrary, useStore } from "@/components/providers/store-provider";
import { Badge } from "@/components/ui/badge";
import { Tooltip } from "@/components/ui/menu";
import { PRICING_LABEL, STATUS_LABEL, TYPE_LABEL } from "@/lib/domain/labels";
import { DEFAULT_STATUS, type Category, type Resource } from "@/lib/domain/types";
import { hostnameOf } from "@/lib/domain/url";
import { cn, formatDate } from "@/lib/utils";
import { FavoriteButton, Favicon, Name, PreviewImage, PricingBadge, Rating, StatusDot, VerificationBadge } from "./bits";

function useCats() {
  const lib = useLibrary();
  return useMemo(() => new Map(lib.categories.map((c) => [c.id, c])), [lib.categories]);
}

export function OpenSiteButton({ resource, className, label }: { resource: Resource; className?: string; label?: string }) {
  const store = useStore();
  return (
    <a
      href={resource.url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => {
        e.stopPropagation();
        store.markUsed(resource.id);
      }}
      aria-label={label ?? `פתח את האתר של ${resource.name} בלשונית חדשה`}
      className={cn("relative z-10 inline-flex size-8 items-center justify-center rounded-md text-text-3 transition-colors hover:bg-surface-2 hover:text-text", className)}
    >
      <ExternalLink className="size-4" aria-hidden />
    </a>
  );
}

function CategoryChips({ ids, cats, max = 2 }: { ids: string[]; cats: Map<string, Category>; max?: number }) {
  const names = ids.map((id) => cats.get(id)?.name).filter(Boolean) as string[];
  if (!names.length) return null;
  return (
    <span className="flex min-w-0 flex-wrap gap-1">
      {names.slice(0, max).map((n) => (
        <Badge key={n} variant="neutral" className="max-w-40 truncate">
          {n}
        </Badge>
      ))}
      {names.length > max && <Badge variant="outline">+{names.length - max}</Badge>}
    </span>
  );
}

export function ResourceCard({ resource: r }: { resource: Resource }) {
  const store = useStore();
  const cats = useCats();
  const desc = r.descriptionHe || r.descriptionOriginal;
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-lg border border-border bg-surface shadow-card transition-[box-shadow,border-color,transform] duration-200 ease-out-soft hover:-translate-y-px hover:border-border-strong hover:shadow-card-hover focus-within:border-border-strong">
      <PreviewImage resource={r} className="aspect-[16/8] w-full border-b border-border" />
      <div className="flex flex-1 flex-col gap-2 p-3.5">
        <div className="flex items-start gap-2.5">
          <Favicon src={r.faviconUrl} name={r.name} size={22} className="mt-0.5" />
          <div className="min-w-0 flex-1">
            <h3 className="truncate leading-tight">
              <Link href={`/resources/${r.id}`} className="outline-none after:absolute after:inset-0 after:content-[''] focus-visible:underline">
                <Name>{r.name}</Name>
              </Link>
            </h3>
            <p className="ltr truncate text-xs text-text-3">{hostnameOf(r.url)}</p>
          </div>
          <FavoriteButton active={r.favorite} name={r.name} className="relative z-10 -me-1.5 -mt-1" onToggle={() => store.dispatch({ type: "resource.patch", id: r.id, patch: { favorite: !r.favorite } })} />
        </div>
        <p dir="auto" className={cn("line-clamp-2 min-h-10 text-sm text-text-2", !desc && "text-text-3 italic")}>
          {desc || "אין עדיין תיאור"}
        </p>
        <CategoryChips ids={r.categoryIds} cats={cats} />
        <div className="mt-auto flex items-center gap-2 pt-1">
          <PricingBadge pricing={r.pricing} />
          {r.status !== DEFAULT_STATUS && (
            <span className="flex items-center gap-1.5 text-xs text-text-3">
              <StatusDot status={r.status} />
              {STATUS_LABEL[r.status]}
            </span>
          )}
          {r.verification !== "verified" && (
            <span className="relative z-10">
              <VerificationBadge verification={r.verification} note={r.verificationNote} compact />
            </span>
          )}
          <span className="ms-auto flex items-center gap-1">
            <Rating value={r.rating} />
            <OpenSiteButton resource={r} />
          </span>
        </div>
      </div>
    </article>
  );
}

export function ResourceRow({ resource: r, trailing }: { resource: Resource; trailing?: React.ReactNode }) {
  const store = useStore();
  const cats = useCats();
  const desc = r.descriptionHe || r.descriptionOriginal;
  return (
    <li className="group relative flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-surface-2/70 focus-within:bg-surface-2/70">
      <Favicon src={r.faviconUrl} name={r.name} size={24} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <Link href={`/resources/${r.id}`} className="truncate outline-none after:absolute after:inset-0 after:content-[''] focus-visible:underline">
            <Name>{r.name}</Name>
          </Link>
          {r.status !== DEFAULT_STATUS && (
            <>
              <StatusDot status={r.status} />
              <span className="sr-only">{STATUS_LABEL[r.status]}</span>
            </>
          )}
        </div>
        <p dir="auto" className="truncate text-sm text-text-3">{desc || hostnameOf(r.url)}</p>
      </div>
      <div className="hidden w-56 md:block">
        <CategoryChips ids={r.categoryIds} cats={cats} max={1} />
      </div>
      <div className="hidden w-20 sm:block">
        <PricingBadge pricing={r.pricing} />
      </div>
      <div className="hidden w-10 sm:block">
        <Rating value={r.rating} />
      </div>
      <div className="relative z-10 flex items-center">
        {trailing}
        <FavoriteButton active={r.favorite} name={r.name} onToggle={() => store.dispatch({ type: "resource.patch", id: r.id, patch: { favorite: !r.favorite } })} />
        <OpenSiteButton resource={r} />
      </div>
    </li>
  );
}

type Col = "name" | "type" | "pricing" | "status" | "rating" | "createdAt" | "lastVerifiedAt";

type SortState = { col: Col; dir: 1 | -1 } | null;

function SortHead({ col, sort, setSort, children, className }: { col: Col; sort: SortState; setSort: (s: SortState) => void; children: React.ReactNode; className?: string }) {
  const active = sort?.col === col;
  const Icon = !active ? Minus : sort.dir === 1 ? ArrowUp : ArrowDown;
  return (
    <th scope="col" aria-sort={active ? (sort.dir === 1 ? "ascending" : "descending") : "none"} className={cn("px-3 py-2 text-start font-medium", className)}>
      <button className="inline-flex items-center gap-1 rounded hover:text-text" onClick={() => setSort(active ? (sort.dir === 1 ? { col, dir: -1 } : null) : { col, dir: 1 })}>
        {children}
        <Icon className={cn("size-3", !active && "opacity-0 group-hover:opacity-40")} aria-hidden />
      </button>
    </th>
  );
}

export function ResourceTable({ resources }: { resources: Resource[] }) {
  const cats = useCats();
  const [sort, setSort] = useState<SortState>(null);
  const rows = useMemo(() => {
    if (!sort) return resources;
    const val = (r: Resource): string | number => {
      switch (sort.col) {
        case "name":
          return r.name.toLowerCase();
        case "rating":
          return r.rating ?? 0;
        case "type":
          return TYPE_LABEL[r.type];
        case "pricing":
          return PRICING_LABEL[r.pricing];
        case "status":
          return STATUS_LABEL[r.status];
        default:
          return r[sort.col] ?? "";
      }
    };
    return [...resources].sort((a, b) => (val(a) > val(b) ? 1 : val(a) < val(b) ? -1 : 0) * sort.dir);
  }, [resources, sort]);

  const head = (col: Col, label: string) => <SortHead col={col} sort={sort} setSort={setSort}>{label}</SortHead>;

  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-surface">
      <table className="w-full min-w-[860px] border-collapse text-sm">
        <caption className="sr-only">טבלת משאבים — לחיצה על כותרת עמודה ממיינת</caption>
        <thead className="group border-b border-border bg-surface-2/60 text-xs text-text-3">
          <tr>
            {head("name", "שם")}
            <th scope="col" className="px-3 py-2 text-start font-medium">קטגוריות</th>
            {head("type", "סוג")}
            {head("pricing", "תמחור")}
            {head("status", "סטטוס")}
            {head("rating", "דירוג")}
            {head("createdAt", "נוסף")}
            {head("lastVerifiedAt", "אומת")}
            <th scope="col" className="px-3 py-2"><span className="sr-only">פעולות</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((r) => (
            <tr key={r.id} className="hover:bg-surface-2/60">
              <td className="px-3 py-2">
                <Link href={`/resources/${r.id}`} className="flex items-center gap-2 hover:underline">
                  <Favicon src={r.faviconUrl} name={r.name} size={18} />
                  <Name className="font-medium">{r.name}</Name>
                </Link>
              </td>
              <td className="px-3 py-2"><CategoryChips ids={r.categoryIds} cats={cats} max={2} /></td>
              <td className="px-3 py-2 text-text-2">{TYPE_LABEL[r.type]}</td>
              <td className="px-3 py-2"><PricingBadge pricing={r.pricing} /></td>
              <td className="px-3 py-2">
                {r.status === DEFAULT_STATUS ? (
                  <span className="text-text-3">
                    <span aria-hidden>—</span>
                    <span className="sr-only">{STATUS_LABEL[r.status]}</span>
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5 text-text-2"><StatusDot status={r.status} />{STATUS_LABEL[r.status]}</span>
                )}
              </td>
              <td className="px-3 py-2"><Rating value={r.rating} /></td>
              <td className="px-3 py-2 text-text-3 tabular-nums">{formatDate(r.createdAt)}</td>
              <td className="px-3 py-2">
                <Tooltip label={r.verificationNote ?? (r.lastVerifiedAt ? `נבדק ${formatDate(r.lastVerifiedAt)}` : "לא נבדק")}>
                  <span tabIndex={0} className="inline-flex"><VerificationBadge verification={r.verification} compact /></span>
                </Tooltip>
              </td>
              <td className="px-3 py-2"><OpenSiteButton resource={r} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ResourceGrid({ resources }: { resources: Resource[] }) {
  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
      {resources.map((r) => (
        <li key={r.id} className="flex">
          <div className="flex w-full flex-col [&>article]:flex-1">
            <ResourceCard resource={r} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function ResourceList({ resources, trailing }: { resources: Resource[]; trailing?: (r: Resource) => React.ReactNode }) {
  return (
    <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
      {resources.map((r) => (
        <ResourceRow key={r.id} resource={r} trailing={trailing?.(r)} />
      ))}
    </ul>
  );
}

export function MiniResourceLink({ resource: r }: { resource: Resource }) {
  return (
    <Link href={`/resources/${r.id}`} className="group flex items-center gap-2.5 rounded-md px-2 py-1.5 transition-colors hover:bg-surface-2">
      <Favicon src={r.faviconUrl} name={r.name} size={20} />
      <span className="min-w-0 flex-1">
        <Name className="block truncate text-sm font-medium">{r.name}</Name>
      </span>
      <ArrowUpLeft className="size-3.5 text-text-3 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
    </Link>
  );
}
