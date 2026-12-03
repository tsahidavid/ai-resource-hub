"use client";

import { FileUp } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useStore } from "@/components/providers/store-provider";
import { Button } from "@/components/ui/button";
import { makeActivity } from "@/lib/domain/factory";
import { mergeLibraries, parseBackupJson, parseResourcesCsv, type ImportIssue, type MergeStats } from "@/lib/domain/backup";
import type { Library } from "@/lib/domain/types";

/** JSON backup or CSV import, with validation, preview and duplicate protection. */
export function ImportPanel({ onDone }: { onDone?: () => void }) {
  const store = useStore();
  const [preview, setPreview] = useState<{ library: Library; stats: MergeStats; issues: ImportIssue[]; file: string } | null>(null);
  const [error, setError] = useState<ImportIssue[] | null>(null);

  async function onFile(file: File) {
    setPreview(null);
    setError(null);
    if (file.size > 15_000_000) return setError([{ message: "הקובץ גדול מ-15MB" }]);
    const text = await file.text();
    const current = store.getState().library;
    let incoming: Library | null = null;
    let issues: ImportIssue[] = [];
    if (file.name.toLowerCase().endsWith(".csv")) {
      const csv = parseResourcesCsv(text, current.categories);
      issues = csv.issues;
      incoming = { ...current, resources: csv.resources, categories: [...current.categories, ...csv.newCategories], collections: [], workflows: [], sources: [] };
    } else {
      const parsed = parseBackupJson(text);
      if (!parsed.library) return setError(parsed.issues);
      incoming = parsed.library;
    }
    const { library, stats } = mergeLibraries(current, incoming);
    setPreview({ library, stats, issues, file: file.name });
  }

  function confirm() {
    if (!preview) return;
    store.dispatch({ type: "library.replace", library: preview.library });
    store.dispatch({ type: "activity.add", entry: makeActivity("library.imported", null, `${preview.file}: ${preview.stats.added} משאבים`) });
    toast.success(`יובאו ${preview.stats.added} משאבים חדשים`, { description: preview.stats.duplicates ? `${preview.stats.duplicates} כפילויות דולגו` : undefined });
    setPreview(null);
    onDone?.();
  }

  return (
    <div className="flex flex-col gap-4">
      <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border-strong bg-surface-2/50 px-4 py-8 text-center transition-colors hover:border-accent hover:bg-accent-subtle/40 focus-within:outline-2 focus-within:outline-ring">
        <FileUp className="size-6 text-text-3" aria-hidden />
        <span className="font-medium">בחר קובץ גיבוי JSON או CSV</span>
        <span className="text-sm text-text-3">כפילויות מזוהות לפי כתובת ולא ייובאו פעמיים</span>
        <input type="file" accept=".json,.csv,application/json,text/csv" className="sr-only" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
      </label>

      {error && (
        <div role="alert" className="rounded-md border border-danger/30 bg-danger-subtle p-3 text-sm text-danger">
          <p className="font-medium">הקובץ לא עבר אימות:</p>
          <ul className="mt-1 list-disc ps-5">
            {error.map((i, n) => (
              <li key={n}>{i.message}</li>
            ))}
          </ul>
        </div>
      )}

      {preview && (
        <div className="flex flex-col gap-3 rounded-lg border border-border p-4" aria-live="polite">
          <p className="font-medium">
            תצוגה מקדימה: <span className="ltr text-text-2">{preview.file}</span>
          </p>
          <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
            {[
              ["משאבים חדשים", preview.stats.added],
              ["כפילויות שידולגו", preview.stats.duplicates],
              ["קטגוריות חדשות", preview.stats.categoriesAdded],
              ["אוספים", preview.stats.collectionsAdded],
              ["תהליכי עבודה", preview.stats.workflowsAdded],
              ["מקורות תוכן", preview.stats.sourcesAdded],
            ].map(([k, v]) => (
              <div key={k as string} className="rounded-md bg-surface-2 px-3 py-2">
                <dt className="text-text-3">{k}</dt>
                <dd className="text-lg font-semibold tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
          {preview.issues.length > 0 && (
            <ul className="list-disc ps-5 text-sm text-warning">
              {preview.issues.map((i, n) => (
                <li key={n}>{i.row ? `שורה ${i.row}: ` : ""}{i.message}</li>
              ))}
            </ul>
          )}
          <div className="flex gap-2">
            <Button variant="primary" onClick={confirm} disabled={preview.stats.added + preview.stats.categoriesAdded + preview.stats.collectionsAdded + preview.stats.workflowsAdded + preview.stats.sourcesAdded === 0}>
              ייבא
            </Button>
            <Button variant="ghost" onClick={() => setPreview(null)}>
              ביטול
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
