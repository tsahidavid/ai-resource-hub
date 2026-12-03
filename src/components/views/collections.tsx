"use client";

import { Bookmark, MoreHorizontal, Pencil, Plus, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { CategoryIcon } from "@/components/icons";
import { EmptyState, NotFoundCard, PageHeader, Ready } from "@/components/page";
import { useLibrary, useStore } from "@/components/providers/store-provider";
import { Favicon } from "@/components/resource/bits";
import { ResourcePicker } from "@/components/resource/resource-picker";
import { ResourceGrid, ResourceList } from "@/components/resource/resource-views";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/menu";
import { SegmentedControl } from "@/components/ui/misc";
import { usePersistentState } from "@/hooks/use-persistent-state";
import { makeCollection, nowIso } from "@/lib/domain/factory";
import type { Collection, Resource } from "@/lib/domain/types";
import { timeAgo } from "@/lib/utils";
import { IconPicker } from "./categories";

function CollectionDialog({ open, onOpenChange, collection, onCreated }: { open: boolean; onOpenChange: (v: boolean) => void; collection?: Collection; onCreated?: (c: Collection) => void }) {
  const store = useStore();
  const [name, setName] = useState(collection?.name ?? "");
  const [description, setDescription] = useState(collection?.description ?? "");
  const [icon, setIcon] = useState(collection?.icon ?? "bookmark");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form
          className="flex min-h-0 flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            const next = collection
              ? { ...collection, name: name.trim(), description: description.trim(), icon, updatedAt: nowIso() }
              : makeCollection({ name: name.trim(), description: description.trim(), icon });
            store.dispatch({ type: "collection.upsert", collection: next });
            if (!collection) {
              store.track("collection.created", next.id, next.name);
              onCreated?.(next);
            }
            onOpenChange(false);
          }}
        >
          <DialogHeader>
            <DialogTitle>{collection ? "עריכת אוסף" : "אוסף חדש"}</DialogTitle>
            <DialogDescription>אוסף מקבץ כלים לפרויקט או לנושא — למשל &quot;אתר נדל״ן יוקרתי&quot; או &quot;כלי וידאו לרילס&quot;.</DialogDescription>
          </DialogHeader>
          <DialogBody className="flex flex-col gap-4">
            <Field label="שם האוסף" htmlFor="col-name">
              <Input id="col-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} required />
            </Field>
            <Field label="תיאור" htmlFor="col-desc">
              <Textarea id="col-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
            </Field>
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium text-text-2">אייקון</span>
              <IconPicker value={icon} onChange={setIcon} />
            </div>
          </DialogBody>
          <DialogFooter>
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              ביטול
            </Button>
            <Button type="submit" variant="primary" disabled={!name.trim()}>
              {collection ? "שמור" : "צור אוסף"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function CollectionsPage() {
  const lib = useLibrary();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const byId = useMemo(() => new Map(lib.resources.map((r) => [r.id, r])), [lib.resources]);
  const cols = [...lib.collections].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="אוספים אישיים"
        description="קבוצות כלים לפי פרויקט, לקוח או נושא."
        icon={<Bookmark />}
        actions={
          <Button variant="primary" onClick={() => setOpen(true)}>
            <Plus aria-hidden /> אוסף חדש
          </Button>
        }
      />
      <Ready>
        {cols.length === 0 ? (
          <EmptyState
            icon={<Bookmark />}
            title="עוד אין אוספים"
            description="צור אוסף לפרויקט הבא שלך ואסוף אליו את הכלים הרלוונטיים."
            action={<Button variant="primary" onClick={() => setOpen(true)}><Plus aria-hidden /> צור אוסף ראשון</Button>}
          />
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {cols.map((c) => {
              const items = c.resourceIds.map((id) => byId.get(id)).filter(Boolean) as Resource[];
              return (
                <li key={c.id} className="group relative flex flex-col gap-3 rounded-lg border border-border bg-surface p-4 transition-colors hover:border-border-strong focus-within:border-border-strong">
                  <div className="flex items-start gap-3">
                    <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent-subtle text-accent-text">
                      <CategoryIcon name={c.icon} className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h2 className="font-semibold">
                        <Link href={`/collections/${c.id}`} className="outline-none after:absolute after:inset-0 after:content-[''] focus-visible:underline">
                          {c.name}
                        </Link>
                      </h2>
                      <p className="line-clamp-2 text-sm text-text-3">{c.description || "ללא תיאור"}</p>
                    </div>
                  </div>
                  <div className="mt-auto flex items-center justify-between">
                    <span className="flex -space-x-1.5 rtl:space-x-reverse" aria-hidden>
                      {items.slice(0, 6).map((r) => (
                        <Favicon key={r.id} src={r.faviconUrl} name={r.name} size={22} className="ring-2 ring-surface" />
                      ))}
                    </span>
                    <span className="text-xs text-text-3">
                      {items.length} כלים · עודכן {timeAgo(c.updatedAt)}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Ready>
      {open && <CollectionDialog open onOpenChange={setOpen} onCreated={(c) => router.push(`/collections/${c.id}`)} />}
    </div>
  );
}

export function CollectionDetailRoute() {
  const { id } = useParams<{ id: string }>();
  return (
    <Ready>
      <CollectionDetail id={id} />
    </Ready>
  );
}

function CollectionDetail({ id }: { id: string }) {
  const lib = useLibrary();
  const store = useStore();
  const router = useRouter();
  const [edit, setEdit] = useState(false);
  const [del, setDel] = useState(false);
  const [view, setView] = usePersistentState<"grid" | "list">("collection:view", "list");
  const c = lib.collections.find((x) => x.id === id);
  const byId = useMemo(() => new Map(lib.resources.map((r) => [r.id, r])), [lib.resources]);
  if (!c) return <NotFoundCard what="האוסף" backHref="/collections" backLabel="לכל האוספים" />;
  const items = c.resourceIds.map((rid) => byId.get(rid)).filter(Boolean) as Resource[];
  const setIds = (resourceIds: string[]) => store.dispatch({ type: "collection.upsert", collection: { ...c, resourceIds, updatedAt: nowIso() } });

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        crumbs={[{ href: "/collections", label: "אוספים" }]}
        title={c.name}
        description={c.description}
        icon={<CategoryIcon name={c.icon} />}
        actions={
          <>
            <ResourcePicker value={c.resourceIds} onChange={setIds} label="הוסף כלים לאוסף" align="end" trigger={<Button variant="primary"><Plus aria-hidden /> הוסף כלים</Button>} />
            <SegmentedControl
              label="תצוגה"
              value={view}
              onValueChange={(v) => setView(v as "grid" | "list")}
              items={[
                { value: "list", label: "רשימה" },
                { value: "grid", label: "כרטיסים" },
              ]}
            />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="secondary" size="icon" aria-label="פעולות אוסף">
                  <MoreHorizontal aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onSelect={() => setEdit(true)}>
                  <Pencil aria-hidden /> עריכת פרטים
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem destructive onSelect={() => setDel(true)}>
                  <Trash2 aria-hidden /> מחיקת האוסף
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        }
      />
      {items.length === 0 ? (
        <EmptyState
          icon={<Bookmark />}
          title="האוסף ריק"
          description="הוסף כלים מהספרייה, או סמן את האוסף מתוך עמוד של כלי."
          action={<ResourcePicker value={c.resourceIds} onChange={setIds} label="הוסף כלים" />}
        />
      ) : view === "grid" ? (
        <ResourceGrid resources={items} />
      ) : (
        <ResourceList
          resources={items}
          trailing={(r) => (
            <Button variant="ghost" size="icon-sm" aria-label={`הסר את ${r.name} מהאוסף`} onClick={() => setIds(c.resourceIds.filter((x) => x !== r.id))}>
              <X aria-hidden />
            </Button>
          )}
        />
      )}
      {edit && <CollectionDialog open onOpenChange={setEdit} collection={c} />}
      <ConfirmDialog
        open={del}
        onOpenChange={setDel}
        title={`למחוק את האוסף "${c.name}"?`}
        description="הכלים עצמם יישארו בספרייה."
        confirmLabel="מחק אוסף"
        destructive
        onConfirm={() => {
          store.dispatch({ type: "collection.delete", id: c.id });
          toast(`האוסף "${c.name}" נמחק`);
          router.push("/collections");
        }}
      />
    </div>
  );
}
