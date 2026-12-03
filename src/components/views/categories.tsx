"use client";

import { ArrowDown, ArrowUp, Folder, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { CATEGORY_ICONS, CategoryIcon, ICON_CHOICES } from "@/components/icons";
import { EmptyState, NotFoundCard, PageHeader, Ready } from "@/components/page";
import { useLibrary, useStore } from "@/components/providers/store-provider";
import { ResourceExplorer } from "@/components/resource/explorer";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/menu";
import { makeCategory, slugify } from "@/lib/domain/factory";
import type { Category } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

export function IconPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div role="radiogroup" aria-label="אייקון" className="flex flex-wrap gap-1.5">
      {ICON_CHOICES.map((name) => {
        const Icon = CATEGORY_ICONS[name];
        const on = value === name;
        return (
          <button
            key={name}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={name}
            onClick={() => onChange(name)}
            className={cn(
              "inline-flex size-9 items-center justify-center rounded-md border transition-colors",
              on ? "border-accent bg-accent-subtle text-accent-text" : "border-border text-text-3 hover:border-border-strong hover:text-text",
            )}
          >
            <Icon className="size-4" aria-hidden />
          </button>
        );
      })}
    </div>
  );
}

export function CategoryDialog({ open, onOpenChange, category }: { open: boolean; onOpenChange: (v: boolean) => void; category?: Category }) {
  const store = useStore();
  const lib = useLibrary();
  const [name, setName] = useState(category?.name ?? "");
  const [description, setDescription] = useState(category?.description ?? "");
  const [icon, setIcon] = useState(category?.icon ?? "folder");
  const [error, setError] = useState<string | null>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return setError("שם הוא שדה חובה");
    if (lib.categories.some((c) => c.id !== category?.id && c.name.trim() === n)) return setError("כבר קיימת קטגוריה בשם הזה");
    const next: Category = category
      ? { ...category, name: n, description: description.trim(), icon }
      : makeCategory({ name: n, description: description.trim(), icon, slug: uniqueSlug(slugify(n), lib.categories), sortOrder: Math.max(0, ...lib.categories.map((c) => c.sortOrder)) + 1 });
    store.dispatch({ type: "category.upsert", category: next });
    toast.success(category ? "הקטגוריה עודכנה" : `נוצרה הקטגוריה "${n}"`);
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={submit} className="flex min-h-0 flex-col">
          <DialogHeader>
            <DialogTitle>{category ? "עריכת קטגוריה" : "קטגוריה חדשה"}</DialogTitle>
            <DialogDescription>קטגוריות עוזרות לסנן ולמצוא כלים. כלי יכול להשתייך לכמה קטגוריות.</DialogDescription>
          </DialogHeader>
          <DialogBody className="flex flex-col gap-4">
            <Field label="שם" htmlFor="cat-name">
              <Input id="cat-name" autoFocus value={name} onChange={(e) => { setName(e.target.value); setError(null); }} aria-invalid={Boolean(error)} />
            </Field>
            <Field label="תיאור" htmlFor="cat-desc">
              <Textarea id="cat-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
            </Field>
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium text-text-2">אייקון</span>
              <IconPicker value={icon} onChange={setIcon} />
            </div>
            {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          </DialogBody>
          <DialogFooter>
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              ביטול
            </Button>
            <Button type="submit" variant="primary">
              {category ? "שמור" : "צור קטגוריה"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function uniqueSlug(base: string, cats: Category[]) {
  let s = base;
  for (let i = 2; cats.some((c) => c.slug === s); i++) s = `${base}-${i}`;
  return s;
}

function useCategoryActions() {
  const store = useStore();
  return {
    move(cat: Category, dir: -1 | 1) {
      const sorted = [...store.getState().library.categories].sort((a, b) => a.sortOrder - b.sortOrder);
      const i = sorted.findIndex((c) => c.id === cat.id);
      const j = i + dir;
      if (j < 0 || j >= sorted.length) return;
      [sorted[i], sorted[j]] = [sorted[j], sorted[i]];
      sorted.forEach((c, n) => c.sortOrder !== n && store.dispatch({ type: "category.upsert", category: { ...c, sortOrder: n } }));
    },
    remove(cat: Category) {
      store.dispatch({ type: "category.delete", id: cat.id });
      toast(`הקטגוריה "${cat.name}" נמחקה`, { description: "המשאבים עצמם נשארו בספרייה." });
    },
  };
}

function CategoryMenu({ cat, onEdit, onDelete, first, last }: { cat: Category; onEdit: () => void; onDelete: () => void; first?: boolean; last?: boolean }) {
  const actions = useCategoryActions();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`פעולות עבור ${cat.name}`} className="relative z-10">
          <MoreHorizontal aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem onSelect={onEdit}>
          <Pencil aria-hidden /> עריכה
        </DropdownMenuItem>
        {first === undefined ? null : (
          <>
            <DropdownMenuItem disabled={first} onSelect={() => actions.move(cat, -1)}>
              <ArrowUp aria-hidden /> הזז למעלה
            </DropdownMenuItem>
            <DropdownMenuItem disabled={last} onSelect={() => actions.move(cat, 1)}>
              <ArrowDown aria-hidden /> הזז למטה
            </DropdownMenuItem>
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem destructive onSelect={onDelete}>
          <Trash2 aria-hidden /> מחיקה
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function CategoriesPage() {
  const lib = useLibrary();
  const actions = useCategoryActions();
  const [dialog, setDialog] = useState<{ open: boolean; cat?: Category }>({ open: false });
  const [toDelete, setToDelete] = useState<Category | null>(null);
  const cats = useMemo(() => [...lib.categories].sort((a, b) => a.sortOrder - b.sortOrder), [lib.categories]);
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of lib.resources) for (const c of r.categoryIds) m.set(c, (m.get(c) ?? 0) + 1);
    return m;
  }, [lib.resources]);
  const uncategorized = lib.resources.filter((r) => r.categoryIds.length === 0).length;

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="קטגוריות"
        description={`${cats.length} קטגוריות${uncategorized ? ` · ${uncategorized} משאבים ללא קטגוריה` : ""}`}
        icon={<Folder />}
        actions={
          <Button variant="primary" onClick={() => setDialog({ open: true })}>
            <Plus aria-hidden /> קטגוריה חדשה
          </Button>
        }
      />
      <Ready>
        {cats.length === 0 ? (
          <EmptyState icon={<Folder />} title="אין קטגוריות" action={<Button onClick={() => setDialog({ open: true })}>צור קטגוריה</Button>} />
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {cats.map((c, i) => (
              <li key={c.id} className="group relative flex items-start gap-3 rounded-lg border border-border bg-surface p-4 transition-colors hover:border-border-strong focus-within:border-border-strong">
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-text-2 group-hover:text-accent-text">
                  <CategoryIcon name={c.icon} className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-semibold">
                    <Link href={`/categories/${c.id}`} className="outline-none after:absolute after:inset-0 after:content-[''] focus-visible:underline">
                      {c.name}
                    </Link>
                  </h2>
                  <p className="mt-0.5 line-clamp-2 text-sm text-text-3">{c.description || "ללא תיאור"}</p>
                  <p className="mt-2 text-xs text-text-3 tabular-nums">{counts.get(c.id) ?? 0} משאבים</p>
                </div>
                <CategoryMenu cat={c} first={i === 0} last={i === cats.length - 1} onEdit={() => setDialog({ open: true, cat: c })} onDelete={() => setToDelete(c)} />
              </li>
            ))}
          </ul>
        )}
      </Ready>
      {dialog.open && <CategoryDialog key={dialog.cat?.id ?? "new"} open onOpenChange={(open) => setDialog((d) => ({ ...d, open }))} category={dialog.cat} />}
      <ConfirmDialog
        open={Boolean(toDelete)}
        onOpenChange={(v) => !v && setToDelete(null)}
        title={`למחוק את הקטגוריה "${toDelete?.name}"?`}
        description={`${counts.get(toDelete?.id ?? "") ?? 0} משאבים ישויכו מחדש — הם יישארו בספרייה, רק בלי הקטגוריה הזו.`}
        confirmLabel="מחק קטגוריה"
        destructive
        onConfirm={() => toDelete && actions.remove(toDelete)}
      />
    </div>
  );
}

export function CategoryDetailRoute() {
  const { id } = useParams<{ id: string }>();
  return (
    <Ready>
      <CategoryDetail id={id} />
    </Ready>
  );
}

function CategoryDetail({ id }: { id: string }) {
  const lib = useLibrary();
  const router = useRouter();
  const actions = useCategoryActions();
  const [edit, setEdit] = useState(false);
  const [del, setDel] = useState(false);
  const cat = lib.categories.find((c) => c.id === id);
  const fixed = useMemo(() => ({ categoryIds: [id] }), [id]);
  if (!cat) return <NotFoundCard what="הקטגוריה" backHref="/categories" backLabel="לכל הקטגוריות" />;
  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        crumbs={[{ href: "/categories", label: "קטגוריות" }]}
        title={cat.name}
        description={cat.description}
        icon={<CategoryIcon name={cat.icon} />}
        actions={<CategoryMenu cat={cat} onEdit={() => setEdit(true)} onDelete={() => setDel(true)} />}
      />
      <ResourceExplorer
        key={id}
        prefKey="category"
        fixed={fixed}
        hideFacets={["categoryIds"]}
        empty={<EmptyState icon={<CategoryIcon name={cat.icon} />} title="אין עדיין משאבים בקטגוריה" description="שייך משאבים לקטגוריה מעמוד המשאב או בזמן ההוספה." />}
      />
      {edit && <CategoryDialog open onOpenChange={setEdit} category={cat} />}
      <ConfirmDialog
        open={del}
        onOpenChange={setDel}
        title={`למחוק את הקטגוריה "${cat.name}"?`}
        description="המשאבים יישארו בספרייה, רק בלי הקטגוריה הזו."
        confirmLabel="מחק קטגוריה"
        destructive
        onConfirm={() => {
          actions.remove(cat);
          router.push("/categories");
        }}
      />
    </div>
  );
}
