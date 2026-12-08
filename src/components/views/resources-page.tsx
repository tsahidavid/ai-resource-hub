"use client";

import { Layers, Plus, Upload } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useRef } from "react";
import { EmptyState, PageHeader, Ready } from "@/components/page";
import { useLibrary } from "@/components/providers/store-provider";
import { useUI } from "@/components/providers/ui-provider";
import { ResourceExplorer } from "@/components/resource/explorer";
import { Button } from "@/components/ui/button";
import type { ResourceFilters } from "@/lib/domain/search";
import { VERIFICATION, type Verification } from "@/lib/domain/types";

export function ResourcesPage() {
  const ui = useUI();
  const lib = useLibrary();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const initialQuery = params.get("q") ?? "";
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // deep-link filters (?verification=partial,unverified) are applied as fixed filters with a clear link
  const fixed = useMemo<Partial<ResourceFilters> | undefined>(() => {
    const v = (params.get("verification") ?? "").split(",").filter((x): x is Verification => (VERIFICATION as readonly string[]).includes(x));
    return v.length ? { verification: v } : undefined;
  }, [params]);

  const syncQuery = (q: string) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const next = new URLSearchParams(params.toString());
      if (q.trim()) next.set("q", q.trim());
      else next.delete("q");
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    }, 350);
  };

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title="כל המשאבים"
        description={fixed ? "מוצגים רק משאבים שלא אומתו במלואם מול המקור." : "כל מה שנאסף, עם חיפוש בעברית ובאנגלית."}
        icon={<Layers />}
        actionsClassName={fixed ? undefined : "max-sm:hidden"}
        actions={
          <>
            {fixed && (
              <Button variant="ghost" onClick={() => router.replace("/resources")}>
                הצג הכל
              </Button>
            )}
            {/* On phones both live behind the global + (top bar and bottom nav); the add dialog has a bulk tab. */}
            <Button variant="secondary" className="max-sm:hidden" onClick={() => ui.openAdd({ tab: "bulk" })}>
              <Upload aria-hidden /> ייבוא מרובה
            </Button>
            <Button className="max-sm:hidden" onClick={() => ui.openAdd()}>
              <Plus aria-hidden /> הוסף משאב
            </Button>
          </>
        }
      />
      <Ready>
        <h2 className="sr-only">משאבים</h2>
        <ResourceExplorer
          key={fixed ? "fixed" : "all"}
          prefKey="resources"
          fixed={fixed}
          hideFacets={fixed ? ["verification"] : []}
          initialQuery={initialQuery}
          onQueryChange={syncQuery}
          defaultSort="recent"
          empty={
            <EmptyState
              icon={<Layers />}
              title="הספרייה ריקה"
              description={lib.categories.length ? "הכלי הראשון מתחיל מקישור — המערכת תמלא את הפרטים." : "אפשר להתחיל בהוספת משאב או בייבוא גיבוי."}
              action={<Button onClick={() => ui.openAdd()}><Plus aria-hidden /> הוסף משאב</Button>}
            />
          }
        />
      </Ready>
    </div>
  );
}
