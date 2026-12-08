"use client";

import { LayoutGrid, List, Search, SlidersHorizontal, Table2, X } from "lucide-react";
import { useMemo, useState } from "react";
import { CategoryIcon } from "@/components/icons";
import { EmptyState } from "@/components/page";
import { useLibrary } from "@/components/providers/store-provider";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/menu";
import { SegmentedControl, Switch } from "@/components/ui/misc";
import { usePersistentState } from "@/hooks/use-persistent-state";
import { COMPAT_LABEL, PRICING_LABEL, STATUS_LABEL, TYPE_LABEL, VERIFICATION_LABEL } from "@/lib/domain/labels";
import { activeFilterCount, EMPTY_FILTERS, filterResources, type ResourceFilters, type SortKey } from "@/lib/domain/search";
import { COMPAT, PRICING, RESOURCE_STATUS, RESOURCE_TYPES, VERIFICATION, type Resource } from "@/lib/domain/types";
import { cn } from "@/lib/utils";
import { ChipToggle } from "./resource-form";
import { ResourceGrid, ResourceList, ResourceTable } from "./resource-views";

type View = "grid" | "list" | "table";
type ArrayFacet = "pricing" | "categoryIds" | "statuses" | "types" | "compat" | "verification";

const SORTS: { value: SortKey; label: string }[] = [
  { value: "relevance", label: "רלוונטיות" },
  { value: "recent", label: "נוסף לאחרונה" },
  { value: "used", label: "שימוש אחרון" },
  { value: "rating", label: "דירוג" },
  { value: "name", label: "שם (א–ת)" },
];

function toggle<T>(list: T[], v: T) {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

function FacetGroup<T extends string>({
  label,
  options,
  value,
  onChange,
  render,
}: {
  label: string;
  options: readonly T[];
  value: T[];
  onChange: (v: T[]) => void;
  render: (v: T) => React.ReactNode;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-xs font-medium text-text-3">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <ChipToggle key={o} pressed={value.includes(o)} onClick={() => onChange(toggle(value, o))}>
            {render(o)}
          </ChipToggle>
        ))}
      </div>
    </fieldset>
  );
}

export interface ExplorerProps {
  /** Resources to explore (defaults to the whole library). */
  resources?: Resource[];
  /** Filters applied before the user's own and hidden from the UI. */
  fixed?: Partial<ResourceFilters>;
  hideFacets?: ArrayFacet[];
  initialQuery?: string;
  onQueryChange?: (q: string) => void;
  defaultSort?: SortKey;
  /** key for persisting view + sort per page */
  prefKey: string;
  empty?: React.ReactNode;
  searchLabel?: string;
}

export function ResourceExplorer({
  resources: given,
  fixed,
  hideFacets = [],
  initialQuery = "",
  onQueryChange,
  defaultSort = "recent",
  prefKey,
  empty,
  searchLabel = "חיפוש בספרייה",
}: ExplorerProps) {
  const lib = useLibrary();
  const resources = given ?? lib.resources;
  const [view, setView] = usePersistentState<View>(`${prefKey}:view`, "table");
  const [sort, setSort] = usePersistentState<SortKey>(`${prefKey}:sort`, defaultSort);
  const [filters, setFilters] = useState<ResourceFilters>({ ...EMPTY_FILTERS, query: initialQuery });

  const effective = useMemo<ResourceFilters>(
    () => ({
      ...filters,
      ...Object.fromEntries(Object.entries(fixed ?? {}).filter(([, v]) => v !== undefined)),
    }),
    [filters, fixed],
  );
  const results = useMemo(
    () => filterResources(resources, lib.categories, effective, sort),
    [resources, lib.categories, effective, sort],
  );
  const set = (patch: Partial<ResourceFilters>) => setFilters((f) => ({ ...f, ...patch }));
  const count = activeFilterCount(filters);
  const catName = new Map(lib.categories.map((c) => [c.id, c.name]));
  const sortedCats = [...lib.categories].sort((a, b) => a.sortOrder - b.sortOrder);
  const hasQuery = filters.query.trim().length > 0;

  const chips: { key: string; label: string; remove: () => void }[] = [
    ...filters.categoryIds.map((id) => ({ key: `c${id}`, label: catName.get(id) ?? "קטגוריה", remove: () => set({ categoryIds: filters.categoryIds.filter((x) => x !== id) }) })),
    ...filters.pricing.map((p) => ({ key: `p${p}`, label: PRICING_LABEL[p], remove: () => set({ pricing: filters.pricing.filter((x) => x !== p) }) })),
    ...filters.statuses.map((s) => ({ key: `s${s}`, label: STATUS_LABEL[s], remove: () => set({ statuses: filters.statuses.filter((x) => x !== s) }) })),
    ...filters.types.map((t) => ({ key: `t${t}`, label: TYPE_LABEL[t], remove: () => set({ types: filters.types.filter((x) => x !== t) }) })),
    ...filters.compat.map((c) => ({ key: `x${c}`, label: COMPAT_LABEL[c], remove: () => set({ compat: filters.compat.filter((x) => x !== c) }) })),
    ...filters.verification.map((v) => ({ key: `v${v}`, label: VERIFICATION_LABEL[v], remove: () => set({ verification: filters.verification.filter((x) => x !== v) }) })),
    ...(filters.favoritesOnly ? [{ key: "fav", label: "מועדפים בלבד", remove: () => set({ favoritesOnly: false }) }] : []),
    ...(filters.openSourceOnly ? [{ key: "os", label: "קוד פתוח", remove: () => set({ openSourceOnly: false }) }] : []),
    ...(filters.brokenOnly ? [{ key: "br", label: "קישור שבור", remove: () => set({ brokenOnly: false }) }] : []),
    ...(filters.minRating ? [{ key: "rt", label: `דירוג ${filters.minRating}+`, remove: () => set({ minRating: 0 }) }] : []),
  ];

  const countText = `${results.length.toLocaleString("he-IL")} ${results.length === 1 ? "תוצאה" : "תוצאות"}${hasQuery || count ? ` מתוך ${resources.length.toLocaleString("he-IL")}` : ""}`;

  const updateQuery = (q: string) => {
    set({ query: q });
    onQueryChange?.(q);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex min-w-0 flex-[1_1_20rem] items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-text-3" aria-hidden />
            <Input
              type="search"
              aria-label={searchLabel}
              placeholder="חיפוש בשם, בתיאור ובתגיות"
              value={filters.query}
              onChange={(e) => updateQuery(e.target.value)}
              className="ps-9"
            />
          </div>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="secondary" aria-label={count ? `סינון — ${count} פעילים` : "סינון"}>
                <SlidersHorizontal aria-hidden />
                סינון
                {count > 0 && <span className="rounded-full bg-accent px-1.5 text-2xs font-semibold text-accent-fg tabular-nums">{count}</span>}
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="flex max-h-[min(70vh,640px)] w-[min(92vw,560px)] flex-col gap-5 overflow-y-auto p-4">
              {!hideFacets.includes("categoryIds") && (
                <fieldset className="flex flex-col gap-2">
                  <legend className="mb-2 text-xs font-medium text-text-3">קטגוריה</legend>
                  <div className="flex flex-wrap gap-1.5">
                    {sortedCats.map((c) => (
                      <ChipToggle key={c.id} pressed={filters.categoryIds.includes(c.id)} onClick={() => set({ categoryIds: toggle(filters.categoryIds, c.id) })}>
                        <CategoryIcon name={c.icon} />
                        {c.name}
                      </ChipToggle>
                    ))}
                  </div>
                </fieldset>
              )}
              {!hideFacets.includes("pricing") && <FacetGroup label="תמחור" options={PRICING} value={filters.pricing} onChange={(pricing) => set({ pricing })} render={(p) => PRICING_LABEL[p]} />}
              {!hideFacets.includes("statuses") && <FacetGroup label="סטטוס" options={RESOURCE_STATUS} value={filters.statuses} onChange={(statuses) => set({ statuses })} render={(s) => STATUS_LABEL[s]} />}
              {!hideFacets.includes("types") && <FacetGroup label="סוג משאב" options={RESOURCE_TYPES} value={filters.types} onChange={(types) => set({ types })} render={(t) => TYPE_LABEL[t]} />}
              {!hideFacets.includes("compat") && (
                <FacetGroup label="עובד עם (כולם יחד)" options={COMPAT} value={filters.compat} onChange={(compat) => set({ compat })} render={(c) => <span className="ltr">{COMPAT_LABEL[c]}</span>} />
              )}
              {!hideFacets.includes("verification") && (
                <FacetGroup label="אימות מידע" options={VERIFICATION} value={filters.verification} onChange={(verification) => set({ verification })} render={(v) => VERIFICATION_LABEL[v]} />
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                {fixed?.favoritesOnly === undefined && (
                  <label className="flex items-center justify-between gap-3 text-sm">
                    מועדפים בלבד
                    <Switch checked={filters.favoritesOnly} onCheckedChange={(favoritesOnly) => set({ favoritesOnly })} />
                  </label>
                )}
                <label className="flex items-center justify-between gap-3 text-sm">
                  קוד פתוח בלבד
                  <Switch checked={filters.openSourceOnly} onCheckedChange={(openSourceOnly) => set({ openSourceOnly })} />
                </label>
                <label className="flex items-center justify-between gap-3 text-sm">
                  קישורים שבורים בלבד
                  <Switch checked={filters.brokenOnly} onCheckedChange={(brokenOnly) => set({ brokenOnly })} />
                </label>
                <label className="flex items-center justify-between gap-3 text-sm">
                  דירוג מינימלי
                  <NativeSelect className="h-8 w-24" value={filters.minRating} onChange={(e) => set({ minRating: Number(e.target.value) })}>
                    <option value={0}>הכל</option>
                    {[3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n}+ ★
                      </option>
                    ))}
                  </NativeSelect>
                </label>
              </div>
              {count > 0 && (
                <Button variant="ghost" size="sm" className="self-start" onClick={() => setFilters({ ...EMPTY_FILTERS, query: filters.query })}>
                  נקה את כל הסינונים
                </Button>
              )}
            </PopoverContent>
          </Popover>
        </div>
        {/* On phones this group takes its own row and carries the result count, so no extra row is spent on it. */}
        <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
          <span className="me-auto text-sm text-text-3 sm:hidden" aria-hidden>
            {countText}
          </span>
          <label className="sr-only" htmlFor={`${prefKey}-sort`}>
            מיון
          </label>
          <NativeSelect id={`${prefKey}-sort`} className="w-auto" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
            {SORTS.map((s) => (
              <option key={s.value} value={s.value} disabled={s.value === "relevance" && !hasQuery}>
                {s.label}
              </option>
            ))}
          </NativeSelect>
          <SegmentedControl
            label="תצוגה"
            value={view}
            onValueChange={(v) => setView(v as View)}
            items={[
              { value: "grid", label: "כרטיסים", icon: <LayoutGrid aria-hidden /> },
              { value: "list", label: "רשימה", icon: <List aria-hidden /> },
              { value: "table", label: "טבלה", icon: <Table2 aria-hidden /> },
            ]}
          />
        </div>
      </div>

      {/* sr-only on phones takes the row out of the flex flow (no gap) but keeps the live region announced */}
      <div className={cn("flex min-h-6 flex-wrap items-center gap-1.5 text-sm", chips.length === 0 && !hasQuery && "max-sm:sr-only")}>
        <span className="text-text-3 max-sm:sr-only" role="status" aria-live="polite">
          {countText}
        </span>
        {chips.map((c) => (
          <button
            key={c.key}
            onClick={c.remove}
            aria-label={`הסר סינון: ${c.label}`}
            className="inline-flex h-6 items-center gap-1 rounded-full border border-accent/30 bg-accent-subtle ps-2.5 pe-1.5 text-xs text-accent-text hover:border-accent/60"
          >
            {c.label}
            <X className="size-3" aria-hidden />
          </button>
        ))}
        {(count > 0 || hasQuery) && (
          <button className="ms-1 text-xs text-text-3 underline-offset-4 hover:text-text hover:underline" onClick={() => {
            setFilters(EMPTY_FILTERS);
            onQueryChange?.("");
          }}>
            איפוס
          </button>
        )}
      </div>

      {results.length === 0 ? (
        resources.length === 0 && empty ? (
          empty
        ) : (
          <EmptyState
            icon={<Search />}
            title="לא נמצאו משאבים"
            description={hasQuery ? `אין התאמה ל"${filters.query}". נסה מילה אחרת, באנגלית או בעברית, או הסר סינונים.` : "אין משאבים שעונים על הסינון הנוכחי."}
            action={
              <Button variant="secondary" onClick={() => setFilters(EMPTY_FILTERS)}>
                נקה חיפוש וסינון
              </Button>
            }
          />
        )
      ) : view === "grid" ? (
        <ResourceGrid resources={results} />
      ) : view === "list" ? (
        <ResourceList resources={results} />
      ) : (
        <>
          {/* A wide table scrolls sideways on phones, so small screens get the dense list instead. */}
          <div className="md:hidden">
            <ResourceList resources={results} />
          </div>
          <div className="hidden md:block">
            <ResourceTable resources={results} />
          </div>
        </>
      )}
    </div>
  );
}

export function ViewIconFor({ view, className }: { view: View; className?: string }) {
  const I = view === "grid" ? LayoutGrid : view === "list" ? List : Table2;
  return <I className={cn("size-4", className)} aria-hidden />;
}
