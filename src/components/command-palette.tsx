"use client";

import { Command } from "cmdk";
import { ArrowUpRight, Inbox, Moon, Plus, Search, Sun } from "lucide-react";
import { Dialog as D } from "radix-ui";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useMemo, useState } from "react";
import { useLibrary, useStore } from "@/components/providers/store-provider";
import { Favicon, StatusDot } from "@/components/resource/bits";
import { NAV } from "@/components/shell/nav";
import { Kbd } from "@/components/ui/badge";
import { normalizeText, searchResources } from "@/lib/domain/search";
import { coerceUrl } from "@/lib/domain/url";

const itemCls =
  "flex cursor-pointer select-none items-center gap-3 rounded-md px-3 py-2 text-sm outline-none data-[selected=true]:bg-surface-2 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-text-3";
const groupCls = "[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-text-3";

export function CommandPalette({
  open,
  onOpenChange,
  onAdd,
  onCapture,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onAdd: (url?: string) => void;
  onCapture: () => void;
}) {
  const router = useRouter();
  const store = useStore();
  const lib = useLibrary();
  const { resolvedTheme, setTheme } = useTheme();
  const [q, setQ] = useState("");

  const results = useMemo(() => {
    if (!q.trim()) {
      return [...lib.resources]
        .filter((r) => r.lastUsedAt)
        .sort((a, b) => (b.lastUsedAt ?? "").localeCompare(a.lastUsedAt ?? ""))
        .slice(0, 5);
    }
    return searchResources(lib.resources, lib.categories, q).slice(0, 8);
  }, [q, lib.resources, lib.categories]);

  const nq = normalizeText(q);
  const nav = NAV.filter((n) => !nq || normalizeText(`${n.label} ${n.keywords ?? ""}`).includes(nq));
  const urlLike = coerceUrl(q) && /\.\w{2,}/.test(q) ? q.trim() : null;

  const go = (fn: () => void) => {
    onOpenChange(false);
    setQ("");
    fn();
  };

  return (
    <D.Root open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) setQ(""); }}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-overlay data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <D.Content
          aria-label="חיפוש ופקודות"
          className="fixed top-[12vh] left-1/2 z-50 w-[calc(100vw-1.5rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-xl border border-border bg-surface shadow-overlay data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-[0.98]"
        >
          <D.Title className="sr-only">חיפוש ופקודות</D.Title>
          <D.Description className="sr-only">חפש משאב, עבור לעמוד או הפעל פעולה. חצים לניווט, Enter לבחירה.</D.Description>
          <Command shouldFilter={false} loop label="חיפוש ופקודות">
            <div className="flex items-center gap-2 border-b border-border px-4">
              <Search className="size-4 text-text-3" aria-hidden />
              <Command.Input
                value={q}
                onValueChange={setQ}
                placeholder="חיפוש כלי, קטגוריה, תגית או פקודה…"
                className="h-12 flex-1 bg-transparent text-md outline-none placeholder:text-text-3"
              />
              <Kbd>Esc</Kbd>
            </div>
            <Command.List className="max-h-[60vh] overflow-y-auto p-2">
              <Command.Empty className="px-3 py-6 text-center text-sm text-text-3">לא נמצאו תוצאות עבור “{q}”</Command.Empty>

              {urlLike && (
                <Command.Group heading="הוספה" className={groupCls}>
                  <Command.Item value="add-url" onSelect={() => go(() => onAdd(urlLike))} className={itemCls}>
                    <Plus aria-hidden /> הוסף את <span className="ltr font-medium">{urlLike}</span> לספרייה
                  </Command.Item>
                </Command.Group>
              )}

              {results.length > 0 && (
                <Command.Group heading={q ? "משאבים" : "בשימוש לאחרונה"} className={groupCls}>
                  {results.map((r) => (
                    <Command.Item key={r.id} value={`res-${r.id}`} onSelect={() => go(() => router.push(`/resources/${r.id}`))} className={itemCls}>
                      <Favicon src={r.faviconUrl} name={r.name} size={18} />
                      <bdi dir="auto" className="font-medium">{r.name}</bdi>
                      <span className="truncate text-text-3">{r.descriptionHe || r.descriptionOriginal}</span>
                      <StatusDot status={r.status} className="ms-auto" />
                    </Command.Item>
                  ))}
                  {q && (
                    <Command.Item value="search-all" onSelect={() => go(() => router.push(`/resources?q=${encodeURIComponent(q)}`))} className={itemCls}>
                      <Search aria-hidden /> הצג את כל התוצאות עבור “{q}”
                    </Command.Item>
                  )}
                </Command.Group>
              )}

              <Command.Group heading="פעולות" className={groupCls}>
                <Command.Item value="action-add" onSelect={() => go(() => onAdd())} className={itemCls}>
                  <Plus aria-hidden /> הוסף משאב חדש <Kbd className="ms-auto">N</Kbd>
                </Command.Item>
                <Command.Item value="action-capture" onSelect={() => go(onCapture)} className={itemCls}>
                  <Inbox aria-hidden /> שמור ל-Inbox (רילס, פוסט, צילום מסך)
                </Command.Item>
                <Command.Item value="action-theme" onSelect={() => go(() => setTheme(resolvedTheme === "dark" ? "light" : "dark"))} className={itemCls}>
                  {resolvedTheme === "dark" ? <Sun aria-hidden /> : <Moon aria-hidden />} החלף למצב {resolvedTheme === "dark" ? "בהיר" : "כהה"}
                </Command.Item>
              </Command.Group>

              {nav.length > 0 && (
                <Command.Group heading="ניווט" className={groupCls}>
                  {nav.map((n) => (
                    <Command.Item key={n.href} value={`nav-${n.href}`} onSelect={() => go(() => router.push(n.href))} className={itemCls}>
                      <n.icon aria-hidden /> {n.label}
                    </Command.Item>
                  ))}
                  {lib.categories
                    .filter((c) => nq && normalizeText(c.name).includes(nq))
                    .slice(0, 5)
                    .map((c) => (
                      <Command.Item key={c.id} value={`cat-${c.id}`} onSelect={() => go(() => router.push(`/categories/${c.id}`))} className={itemCls}>
                        <ArrowUpRight aria-hidden /> קטגוריה: {c.name}
                      </Command.Item>
                    ))}
                </Command.Group>
              )}
            </Command.List>
          </Command>
          <div className="hidden items-center gap-3 border-t border-border px-4 py-2 text-xs text-text-3 sm:flex">
            <span className="flex items-center gap-1"><Kbd>↑</Kbd><Kbd>↓</Kbd> ניווט</span>
            <span className="flex items-center gap-1"><Kbd>↵</Kbd> בחירה</span>
            <span className="ms-auto">{store.getState().library.resources.length} משאבים בספרייה</span>
          </div>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
