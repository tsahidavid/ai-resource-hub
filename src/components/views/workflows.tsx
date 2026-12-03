"use client";

import { ArrowDown, ArrowUp, Check, Copy, MoreHorizontal, Pencil, Plus, Trash2, Workflow as WorkflowIcon, X } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { EmptyState, NotFoundCard, PageHeader, Ready } from "@/components/page";
import { useLibrary, useStore } from "@/components/providers/store-provider";
import { useUI } from "@/components/providers/ui-provider";
import { Favicon, Name, PricingBadge } from "@/components/resource/bits";
import { TokenInput } from "@/components/resource/resource-form";
import { ResourcePicker } from "@/components/resource/resource-picker";
import { OpenSiteButton } from "@/components/resource/resource-views";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger, Tooltip } from "@/components/ui/menu";
import { useAutosave } from "@/hooks/use-autosave";
import { makeStep, makeWorkflow, newId, nowIso } from "@/lib/domain/factory";
import type { Resource, Workflow, WorkflowStep } from "@/lib/domain/types";
import { hostnameOf } from "@/lib/domain/url";
import { cn, timeAgo } from "@/lib/utils";

export function WorkflowsPage() {
  const lib = useLibrary();
  const store = useStore();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const byId = useMemo(() => new Map(lib.resources.map((r) => [r.id, r])), [lib.resources]);

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="תהליכי עבודה"
        description="מתכונים חוזרים: אילו כלים משמשים בכל שלב של פרויקט."
        icon={<WorkflowIcon />}
        actions={
          <Button variant="primary" onClick={() => setOpen(true)}>
            <Plus aria-hidden /> תהליך חדש
          </Button>
        }
      />
      <Ready>
        {lib.workflows.length === 0 ? (
          <EmptyState icon={<WorkflowIcon />} title="עוד אין תהליכי עבודה" action={<Button variant="primary" onClick={() => setOpen(true)}>צור תהליך</Button>} />
        ) : (
          <ul className="flex flex-col gap-3">
            {lib.workflows.map((w) => {
              const tools = [...new Set(w.steps.flatMap((s) => s.resourceIds))].map((id) => byId.get(id)).filter(Boolean) as Resource[];
              return (
                <li key={w.id} className="group relative rounded-lg border border-border bg-surface p-4 transition-colors hover:border-border-strong focus-within:border-border-strong">
                  <div className="flex flex-wrap items-start gap-3">
                    <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent-subtle text-accent-text">
                      <WorkflowIcon className="size-5" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h2 className="font-semibold">
                        <Link href={`/workflows/${w.id}`} className="outline-none after:absolute after:inset-0 after:content-[''] focus-visible:underline">
                          {w.name}
                        </Link>
                      </h2>
                      <p className="line-clamp-2 text-sm text-text-3">{w.description || "ללא תיאור"}</p>
                    </div>
                    <span className="text-xs text-text-3">עודכן {timeAgo(w.updatedAt)}</span>
                  </div>
                  <ol className="mt-4 flex flex-wrap items-center gap-1.5 text-xs text-text-2">
                    {w.steps.map((s, i) => (
                      <li key={s.id} className="flex items-center gap-1.5">
                        <span className="rounded-full bg-surface-2 px-2 py-0.5">
                          <span className="text-text-3 tabular-nums">{i + 1}.</span> {s.title || "שלב ללא שם"}
                        </span>
                        {i < w.steps.length - 1 && <span className="text-text-3" aria-hidden>←</span>}
                      </li>
                    ))}
                  </ol>
                  {tools.length > 0 && (
                    <div className="mt-3 flex items-center gap-2 text-xs text-text-3">
                      <span className="flex -space-x-1.5 rtl:space-x-reverse" aria-hidden>
                        {tools.slice(0, 10).map((r) => (
                          <Favicon key={r.id} src={r.faviconUrl} name={r.name} size={20} className="ring-2 ring-surface" />
                        ))}
                      </span>
                      {tools.length} כלים
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Ready>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <form
            className="flex min-h-0 flex-col"
            onSubmit={(e) => {
              e.preventDefault();
              if (!name.trim()) return;
              const w = makeWorkflow({ name: name.trim(), steps: [makeStep({ title: "מחקר" })] });
              store.dispatch({ type: "workflow.upsert", workflow: w });
              store.track("workflow.created", w.id, w.name);
              setOpen(false);
              setName("");
              router.push(`/workflows/${w.id}?edit=1`);
            }}
          >
            <DialogHeader>
              <DialogTitle>תהליך עבודה חדש</DialogTitle>
              <DialogDescription>תן שם לתהליך — את השלבים והכלים מוסיפים בעמוד הבא.</DialogDescription>
            </DialogHeader>
            <DialogBody>
              <Field label="שם התהליך" htmlFor="wf-name">
                <Input id="wf-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="למשל: הפקת רילס ללקוח" />
              </Field>
            </DialogBody>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setOpen(false)}>
                ביטול
              </Button>
              <Button type="submit" variant="primary" disabled={!name.trim()}>
                צור והמשך
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function WorkflowDetailRoute() {
  const { id } = useParams<{ id: string }>();
  return (
    <Ready>
      <WorkflowLoader id={id} />
    </Ready>
  );
}

function WorkflowLoader({ id }: { id: string }) {
  const lib = useLibrary();
  const w = lib.workflows.find((x) => x.id === id);
  if (!w) return <NotFoundCard what="תהליך העבודה" backHref="/workflows" backLabel="לכל התהליכים" />;
  return <WorkflowDetail key={w.id} workflow={w} />;
}

function ToolTile({ r, onRemove }: { r: Resource; onRemove?: () => void }) {
  return (
    <li className="group relative flex items-center gap-2.5 rounded-md border border-border bg-surface px-2.5 py-2 transition-colors hover:border-border-strong">
      <Favicon src={r.faviconUrl} name={r.name} size={24} />
      <span className="min-w-0 flex-1">
        <Link href={`/resources/${r.id}`} className="block truncate text-sm outline-none after:absolute after:inset-0 after:content-[''] focus-visible:underline">
          <Name>{r.name}</Name>
        </Link>
        <span className="ltr block truncate text-xs text-text-3">{hostnameOf(r.url)}</span>
      </span>
      <PricingBadge pricing={r.pricing} />
      {onRemove ? (
        <Button variant="ghost" size="icon-sm" className="relative z-10" aria-label={`הסר את ${r.name} מהשלב`} onClick={onRemove}>
          <X aria-hidden />
        </Button>
      ) : (
        <OpenSiteButton resource={r} />
      )}
    </li>
  );
}

function WorkflowDetail({ workflow }: { workflow: Workflow }) {
  const store = useStore();
  const lib = useLibrary();
  const ui = useUI();
  const router = useRouter();
  const [editing, setEditing] = useState(() => typeof window !== "undefined" && new URLSearchParams(window.location.search).has("edit"));
  const [del, setDel] = useState(false);
  const save = useAutosave<Workflow>((patch) => {
    const cur = store.getState().library.workflows.find((x) => x.id === workflow.id);
    if (cur) store.dispatch({ type: "workflow.upsert", workflow: { ...cur, ...patch, updatedAt: nowIso() } });
  });
  const w: Workflow = { ...workflow, ...save.pending };
  const byId = useMemo(() => new Map(lib.resources.map((r) => [r.id, r])), [lib.resources]);

  const setSteps = (steps: WorkflowStep[], immediate = true) => save.change({ steps }, immediate);
  const patchStep = (i: number, patch: Partial<WorkflowStep>, immediate = false) => setSteps(w.steps.map((s, n) => (n === i ? { ...s, ...patch } : s)), immediate);
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= w.steps.length) return;
    const next = w.steps.slice();
    [next[i], next[j]] = [next[j], next[i]];
    setSteps(next);
  };

  function duplicate() {
    save.flush();
    const copy = makeWorkflow({ name: `${w.name} (עותק)`, description: w.description, steps: w.steps.map((s) => ({ ...s, id: newId() })) });
    store.dispatch({ type: "workflow.upsert", workflow: copy });
    store.track("workflow.created", copy.id, copy.name);
    toast.success("נוצר עותק של התהליך");
    router.push(`/workflows/${copy.id}`);
  }

  return (
    <div className="mx-auto max-w-4xl">
      <nav aria-label="פירורי לחם" className="mb-4 text-sm text-text-3">
        <Link href="/workflows" className="hover:text-text">
          תהליכי עבודה
        </Link>
      </nav>
      <header className="mb-8 flex flex-wrap items-start gap-4">
        <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent-subtle text-accent-text">
          <WorkflowIcon className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          {editing ? (
            <div className="flex flex-col gap-2">
              <label htmlFor="wf-title" className="sr-only">
                שם התהליך
              </label>
              <Input id="wf-title" value={w.name} onChange={(e) => save.change({ name: e.target.value })} onBlur={save.flush} className="h-10 text-lg font-semibold" />
              <label htmlFor="wf-desc" className="sr-only">
                תיאור התהליך
              </label>
              <Textarea id="wf-desc" rows={2} value={w.description} onChange={(e) => save.change({ description: e.target.value })} onBlur={save.flush} placeholder="תיאור קצר — מתי משתמשים בתהליך הזה" />
            </div>
          ) : (
            <>
              <h1 className="text-2xl font-semibold tracking-tight">{w.name}</h1>
              {w.description && <p className="mt-1 text-md text-text-2">{w.description}</p>}
            </>
          )}
        </div>
        <div className="flex w-full items-center gap-1.5 sm:w-auto">
          <Button
            variant={editing ? "primary" : "secondary"}
            onClick={() => {
              save.flush();
              setEditing(!editing);
            }}
          >
            {editing ? <Check aria-hidden /> : <Pencil aria-hidden />}
            {editing ? "סיום עריכה" : "עריכה"}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="secondary" size="icon" aria-label="פעולות תהליך">
                <MoreHorizontal aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onSelect={duplicate}>
                <Copy aria-hidden /> שכפל תהליך
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem destructive onSelect={() => setDel(true)}>
                <Trash2 aria-hidden /> מחק תהליך
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <ol className="relative flex flex-col gap-4">
        {w.steps.map((s, i) => {
          const tools = s.resourceIds.map((id) => byId.get(id)).filter(Boolean) as Resource[];
          return (
            <li key={s.id} className="relative flex gap-4">
              <div className="flex flex-col items-center">
                <span className="z-10 inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-sm font-semibold tabular-nums text-accent-text">
                  {i + 1}
                </span>
                {i < w.steps.length - 1 && <span className="w-px flex-1 bg-border" aria-hidden />}
              </div>
              <section aria-label={`שלב ${i + 1}: ${s.title}`} className={cn("mb-2 min-w-0 flex-1 rounded-lg border border-border bg-surface p-4", editing && "border-dashed")}>
                {editing ? (
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center gap-2">
                      <label htmlFor={`st-${s.id}`} className="sr-only">
                        כותרת שלב {i + 1}
                      </label>
                      <Input id={`st-${s.id}`} value={s.title} placeholder="כותרת השלב" onChange={(e) => patchStep(i, { title: e.target.value })} onBlur={save.flush} className="font-semibold" />
                      <Button variant="ghost" size="icon-sm" aria-label="הזז שלב למעלה" disabled={i === 0} onClick={() => move(i, -1)}>
                        <ArrowUp aria-hidden />
                      </Button>
                      <Button variant="ghost" size="icon-sm" aria-label="הזז שלב למטה" disabled={i === w.steps.length - 1} onClick={() => move(i, 1)}>
                        <ArrowDown aria-hidden />
                      </Button>
                      <Button variant="ghost" size="icon-sm" aria-label={`מחק שלב ${i + 1}`} onClick={() => setSteps(w.steps.filter((_, n) => n !== i))}>
                        <Trash2 aria-hidden />
                      </Button>
                    </div>
                    <label htmlFor={`sd-${s.id}`} className="sr-only">
                      תיאור שלב {i + 1}
                    </label>
                    <Textarea id={`sd-${s.id}`} rows={2} value={s.description} placeholder="מה עושים בשלב הזה" onChange={(e) => patchStep(i, { description: e.target.value })} onBlur={save.flush} />
                    <ul className="grid gap-2 sm:grid-cols-2">
                      {tools.map((r) => (
                        <ToolTile key={r.id} r={r} onRemove={() => patchStep(i, { resourceIds: s.resourceIds.filter((x) => x !== r.id) }, true)} />
                      ))}
                    </ul>
                    <div>
                      <ResourcePicker value={s.resourceIds} onChange={(resourceIds) => patchStep(i, { resourceIds }, true)} label="שייך כלים לשלב" />
                    </div>
                    <TokenInput
                      label="כלים שעוד לא בספרייה"
                      value={s.pendingToolNames}
                      onChange={(pendingToolNames) => patchStep(i, { pendingToolNames }, true)}
                      placeholder="שם כלי ו-Enter"
                    />
                  </div>
                ) : (
                  <>
                    <h2 className="font-semibold">{s.title || "שלב ללא שם"}</h2>
                    {s.description && <p className="mt-1 text-sm text-text-2">{s.description}</p>}
                    {tools.length > 0 && (
                      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                        {tools.map((r) => (
                          <ToolTile key={r.id} r={r} />
                        ))}
                      </ul>
                    )}
                    {s.pendingToolNames.length > 0 && (
                      <div className="mt-3 flex flex-wrap items-center gap-1.5">
                        <span className="text-xs text-text-3">עוד לא בספרייה:</span>
                        {s.pendingToolNames.map((n) => (
                          <Tooltip key={n} label="הכלי הוזכר בתהליך אך טרם נוסף לספרייה — לחץ כדי להוסיף">
                            <button onClick={() => ui.openAdd()} className="rounded-full border border-dashed border-border-strong px-2 py-0.5 text-xs text-text-2 hover:border-accent hover:text-accent-text">
                              <bdi>{n}</bdi> +
                            </button>
                          </Tooltip>
                        ))}
                      </div>
                    )}
                    {tools.length === 0 && s.pendingToolNames.length === 0 && <p className="mt-2 text-sm text-text-3">אין כלים בשלב הזה עדיין.</p>}
                  </>
                )}
              </section>
            </li>
          );
        })}
      </ol>
      {editing && (
        <Button variant="secondary" className="ms-12" onClick={() => setSteps([...w.steps, makeStep({ title: "" })])}>
          <Plus aria-hidden /> הוסף שלב
        </Button>
      )}
      {w.steps.length === 0 && !editing && <EmptyState title="אין שלבים" action={<Button onClick={() => setEditing(true)}>הוסף שלבים</Button>} />}
      <p className="mt-8 text-xs text-text-3">
        <Badge variant="outline">טיפ</Badge> תהליך הוא תבנית — שכפל אותו לפרויקט חדש ושנה כלים לפי הצורך.
      </p>
      <ConfirmDialog
        open={del}
        onOpenChange={setDel}
        title={`למחוק את התהליך "${w.name}"?`}
        description="הכלים עצמם יישארו בספרייה."
        confirmLabel="מחק תהליך"
        destructive
        onConfirm={() => {
          store.dispatch({ type: "workflow.delete", id: w.id });
          toast(`התהליך "${w.name}" נמחק`);
          router.push("/workflows");
        }}
      />
    </div>
  );
}
