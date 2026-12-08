"use client";

import { Clock, ListChecks, Star } from "lucide-react";
import { useMemo, useState } from "react";
import { EmptyState, PageHeader, Ready, Section } from "@/components/page";
import { useLibrary, useStore } from "@/components/providers/store-provider";
import { useUI } from "@/components/providers/ui-provider";
import { ResourceExplorer } from "@/components/resource/explorer";
import { ResourceList } from "@/components/resource/resource-views";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/misc";
import { STATUS_LABEL } from "@/lib/domain/labels";
import { RESOURCE_STATUS, type Resource, type ResourceStatus } from "@/lib/domain/types";

const FAV = { favoritesOnly: true } as const;

export function FavoritesPage() {
  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader title="מועדפים" description="הכלים שחוזרים אליהם שוב ושוב. כוכב על כרטיס מוסיף אותו לכאן." icon={<Star />} />
      <Ready>
        <ResourceExplorer
          prefKey="favorites"
          fixed={FAV}
          defaultSort="used"
          empty={<EmptyState icon={<Star />} title="אין עדיין מועדפים" description="לחיצה על הכוכב בכרטיס של כלי שומרת אותו כאן." />}
        />
      </Ready>
    </div>
  );
}

const PERIODS: { label: string; days: number }[] = [
  { label: "היום", days: 1 },
  { label: "השבוע האחרון", days: 7 },
  { label: "החודש האחרון", days: 31 },
  { label: "קודם", days: Infinity },
];

export function RecentPage() {
  const lib = useLibrary();
  const ui = useUI();
  const [mode, setMode] = useState<"created" | "used">("created");
  const [now] = useState(Date.now);
  const groups = useMemo(() => {
    const key = (r: Resource) => (mode === "created" ? r.createdAt : r.lastUsedAt);
    const list = lib.resources.filter((r) => key(r)).sort((a, b) => key(b)!.localeCompare(key(a)!));
    const out: { label: string; items: Resource[] }[] = PERIODS.map((p) => ({ label: p.label, items: [] }));
    for (const r of list) {
      const age = (now - new Date(key(r)!).getTime()) / 86_400_000;
      const i = PERIODS.findIndex((p) => age < p.days);
      out[i === -1 ? PERIODS.length - 1 : i].items.push(r);
    }
    return out.filter((g) => g.items.length);
  }, [lib.resources, mode, now]);

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title={mode === "created" ? "נוספו לאחרונה" : "בשימוש לאחרונה"}
        description="ציר זמן של הספרייה שלך."
        icon={<Clock />}
        actions={
          <SegmentedControl
            label="סדר לפי"
            value={mode}
            onValueChange={(v) => setMode(v as typeof mode)}
            items={[
              { value: "created", label: "תאריך הוספה" },
              { value: "used", label: "שימוש אחרון" },
            ]}
          />
        }
      />
      <Ready>
        {groups.length === 0 ? (
          <EmptyState
            icon={<Clock />}
            title={mode === "created" ? "עוד לא נוספו משאבים" : "עוד לא פתחת אף כלי"}
            description={mode === "used" ? "כלי שהאתר שלו נפתח מתוך הספרייה יופיע כאן." : undefined}
            action={mode === "created" ? <Button variant="primary" onClick={() => ui.openAdd()}>הוסף משאב</Button> : undefined}
          />
        ) : (
          <div className="flex flex-col gap-8">
            {groups.map((g) => (
              <Section key={g.label} title={`${g.label} · ${g.items.length}`}>
                <ResourceList resources={g.items} />
              </Section>
            ))}
          </div>
        )}
      </Ready>
    </div>
  );
}

export const REVIEW_STATUSES: ResourceStatus[] = ["untested", "want_to_try", "testing"];

export function ReviewPage() {
  const lib = useLibrary();
  const store = useStore();
  const [tab, setTab] = useState<ResourceStatus | "all">("all");
  const pool = lib.resources.filter((r) => REVIEW_STATUSES.includes(r.status));
  const list = (tab === "all" ? pool : pool.filter((r) => r.status === tab)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const counts = Object.fromEntries(REVIEW_STATUSES.map((s) => [s, pool.filter((r) => r.status === s).length]));

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="רשימת כלים לבדיקה"
        description="כלים שעוד לא בדקת לעומק. כדאי לעבור עליהם אחד אחד ולעדכן סטטוס — הם יעברו לספרייה המסודרת."
        icon={<ListChecks />}
      />
      <Ready>
        <div className="mb-4">
          <SegmentedControl
            label="סינון לפי סטטוס"
            value={tab}
            onValueChange={(v) => setTab(v as typeof tab)}
            items={[
              { value: "all", label: `הכל (${pool.length})` },
              ...REVIEW_STATUSES.map((s) => ({ value: s, label: `${STATUS_LABEL[s]} (${counts[s]})` })),
            ]}
          />
        </div>
        {list.length === 0 ? (
          <EmptyState icon={<ListChecks />} title="הכל נבדק" description="אין כלים שממתינים לבדיקה בסטטוס הזה. כלים חדשים שתוסיף יופיעו כאן." />
        ) : (
          <ResourceList
            resources={list}
            trailing={(r) => (
              <>
                <label className="sr-only" htmlFor={`st-${r.id}`}>
                  סטטוס עבור {r.name}
                </label>
                <NativeSelect
                  id={`st-${r.id}`}
                  className="me-1 h-8 w-32 text-sm"
                  value={r.status}
                  onChange={(e) => store.dispatch({ type: "resource.patch", id: r.id, patch: { status: e.target.value as ResourceStatus } })}
                >
                  {RESOURCE_STATUS.map((s) => (
                    <option key={s} value={s}>
                      {STATUS_LABEL[s]}
                    </option>
                  ))}
                </NativeSelect>
              </>
            )}
          />
        )}
      </Ready>
    </div>
  );
}
