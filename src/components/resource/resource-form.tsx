"use client";

import { Sparkles, X } from "lucide-react";
import { useId, useState } from "react";
import { CategoryIcon } from "@/components/icons";
import { Field, Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/misc";
import { COMPAT_LABEL, PRICING_LABEL, STATUS_LABEL, TYPE_LABEL } from "@/lib/domain/labels";
import { COMPAT, PRICING, RESOURCE_STATUS, RESOURCE_TYPES, type Category, type Compat, type Resource } from "@/lib/domain/types";
import { cn } from "@/lib/utils";
import { FavoriteButton, Rating } from "./bits";

export function ChipToggle({
  pressed,
  onClick,
  children,
  hint,
}: {
  pressed: boolean;
  onClick: () => void;
  children: React.ReactNode;
  hint?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors [&_svg]:size-3.5",
        pressed
          ? "border-accent/40 bg-accent-subtle text-accent-text"
          : "border-border bg-surface text-text-2 hover:border-border-strong hover:text-text",
      )}
    >
      {children}
      {hint && pressed ? <Sparkles aria-label="הוצע אוטומטית" className="text-accent-text" /> : null}
    </button>
  );
}

export function CategoryPicker({
  categories,
  value,
  onChange,
  suggested = [],
}: {
  categories: Category[];
  value: string[];
  onChange: (ids: string[]) => void;
  suggested?: string[];
}) {
  return (
    <div role="group" aria-label="קטגוריות" className="flex flex-wrap gap-1.5">
      {categories.map((c) => {
        const on = value.includes(c.id);
        return (
          <ChipToggle
            key={c.id}
            pressed={on}
            hint={suggested.includes(c.id)}
            onClick={() => onChange(on ? value.filter((x) => x !== c.id) : [...value, c.id])}
          >
            <CategoryIcon name={c.icon} />
            {c.name}
          </ChipToggle>
        );
      })}
    </div>
  );
}

export function CompatPicker({ value, onChange }: { value: Compat[]; onChange: (v: Compat[]) => void }) {
  return (
    <div role="group" aria-label="תאימות" className="flex flex-wrap gap-1.5">
      {COMPAT.map((c) => {
        const on = value.includes(c);
        return (
          <ChipToggle key={c} pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== c) : [...value, c])}>
            <span className="ltr">{COMPAT_LABEL[c]}</span>
          </ChipToggle>
        );
      })}
    </div>
  );
}

/** Free-text token input (tags, pros, cons, use cases). Enter or comma adds. */
export function TokenInput({
  value,
  onChange,
  placeholder,
  label,
  lowercase,
  ltr,
}: {
  value: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
  label: string;
  lowercase?: boolean;
  ltr?: boolean;
}) {
  const [draft, setDraft] = useState("");
  const id = useId();
  const add = (raw: string) => {
    const items = raw
      .split(/[,\n]/)
      .map((s) => (lowercase ? s.trim().toLowerCase() : s.trim()))
      .filter(Boolean);
    if (!items.length) return;
    onChange([...new Set([...value, ...items])]);
    setDraft("");
  };
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-text-2">
        {label}
      </label>
      <div className="flex min-h-9 flex-wrap items-center gap-1.5 rounded-md border border-border bg-surface px-2 py-1.5 focus-within:border-ring focus-within:ring-3 focus-within:ring-accent/20">
        {value.map((t) => (
          <span key={t} className={cn("inline-flex items-center gap-1 rounded-full bg-surface-2 py-0.5 ps-2 pe-1 text-sm", ltr && "ltr")}>
            {t}
            <button
              type="button"
              aria-label={`הסר ${t}`}
              onClick={() => onChange(value.filter((x) => x !== t))}
              className="relative inline-flex size-4 items-center justify-center rounded-full text-text-3 after:absolute after:-inset-1 after:content-[''] hover:bg-surface-3 hover:text-text"
            >
              <X className="size-3" aria-hidden />
            </button>
          </span>
        ))}
        <input
          id={id}
          value={draft}
          dir={ltr ? "ltr" : undefined}
          onChange={(e) => {
            if (e.target.value.endsWith(",")) add(e.target.value);
            else setDraft(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add(draft);
            } else if (e.key === "Backspace" && !draft && value.length) {
              onChange(value.slice(0, -1));
            }
          }}
          onBlur={() => add(draft)}
          placeholder={value.length ? "" : placeholder}
          className="min-w-24 flex-1 bg-transparent py-0.5 text-base outline-none placeholder:text-text-3"
        />
      </div>
    </div>
  );
}

type Patch = Partial<Resource>;

/** The editable fields of a resource. Used by the add dialog and the detail page. */
export function ResourceFields({
  value,
  onChange,
  categories,
  suggestedCategoryIds,
  compact,
}: {
  value: Resource;
  onChange: (patch: Patch) => void;
  categories: Category[];
  suggestedCategoryIds?: string[];
  compact?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="שם הכלי" htmlFor={`${id}-name`}>
          <Input id={`${id}-name`} dir="auto" required value={value.name} onChange={(e) => onChange({ name: e.target.value })} />
        </Field>
        <Field label="כתובת" htmlFor={`${id}-url`}>
          <Input id={`${id}-url`} dir="ltr" type="url" required value={value.url} onChange={(e) => onChange({ url: e.target.value })} />
        </Field>
      </div>

      <Field label="תיאור קצר בעברית" htmlFor={`${id}-desc`} hint={value.descriptionOriginal ? <>מהאתר: <span dir="auto" className="text-text-2">{value.descriptionOriginal}</span></> : undefined}>
        <Textarea
          id={`${id}-desc`}
          rows={3}
          value={value.descriptionHe}
          placeholder="מה הכלי עושה ולמה הוא שימושי לך"
          onChange={(e) => onChange({ descriptionHe: e.target.value })}
        />
      </Field>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium text-text-2">
          קטגוריות{" "}
          {suggestedCategoryIds?.length ? (
            <span className="font-normal text-text-3">
              · <Sparkles className="inline size-3 text-accent-text" aria-hidden /> הוצעו אוטומטית — אשר או שנה
            </span>
          ) : null}
        </span>
        <CategoryPicker categories={categories} value={value.categoryIds} suggested={suggestedCategoryIds} onChange={(categoryIds) => onChange({ categoryIds })} />
      </div>

      <TokenInput label="תגיות" ltr lowercase value={value.tags} onChange={(tags) => onChange({ tags })} placeholder="react, landing-page…" />

      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="סוג" htmlFor={`${id}-type`}>
          <NativeSelect id={`${id}-type`} value={value.type} onChange={(e) => onChange({ type: e.target.value as Resource["type"] })}>
            {RESOURCE_TYPES.map((t) => (
              <option key={t} value={t}>
                {TYPE_LABEL[t]}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="תמחור" htmlFor={`${id}-pricing`}>
          <NativeSelect id={`${id}-pricing`} value={value.pricing} onChange={(e) => onChange({ pricing: e.target.value as Resource["pricing"] })}>
            {PRICING.map((p) => (
              <option key={p} value={p}>
                {PRICING_LABEL[p]}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="סטטוס" htmlFor={`${id}-status`}>
          <NativeSelect id={`${id}-status`} value={value.status} onChange={(e) => onChange({ status: e.target.value as Resource["status"] })}>
            {RESOURCE_STATUS.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium text-text-2">תאימות ותמיכה</span>
        <CompatPicker value={value.compat} onChange={(compat) => onChange({ compat })} />
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex items-center gap-2">
          <span className="text-sm text-text-2">דירוג</span>
          <Rating value={value.rating} onChange={(rating) => onChange({ rating })} />
        </div>
        <div className="flex items-center gap-1">
          <FavoriteButton active={value.favorite} name={value.name || "הכלי"} onToggle={() => onChange({ favorite: !value.favorite })} />
          <span className="text-sm text-text-2">מועדף</span>
        </div>
        <label className="flex items-center gap-2 text-sm text-text-2">
          <Switch checked={value.openSource === true} onCheckedChange={(v) => onChange({ openSource: v ? true : false })} />
          קוד פתוח
        </label>
      </div>

      {!compact && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="GitHub" htmlFor={`${id}-gh`}>
              <Input id={`${id}-gh`} dir="ltr" type="url" placeholder="https://github.com/…" value={value.githubUrl ?? ""} onChange={(e) => onChange({ githubUrl: e.target.value || null })} />
            </Field>
            <Field label="הערת תמחור" htmlFor={`${id}-pn`}>
              <Input id={`${id}-pn`} value={value.pricingNote ?? ""} placeholder="למשל: Pro $12 לחודש" onChange={(e) => onChange({ pricingNote: e.target.value || null })} />
            </Field>
          </div>
          <TokenInput label="סוגי משימות / שימושים" value={value.useCases} onChange={(useCases) => onChange({ useCases })} placeholder="דף נחיתה, אנימציות גלילה…" />
        </>
      )}
    </div>
  );
}
