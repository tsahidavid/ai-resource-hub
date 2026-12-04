"use client";

import { Command } from "cmdk";
import { Check, Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { useLibrary } from "@/components/providers/store-provider";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/menu";
import { searchResources } from "@/lib/domain/search";
import { hostnameOf } from "@/lib/domain/url";
import { cn } from "@/lib/utils";
import { Favicon, Name } from "./bits";

/** Multi-select of library resources, searchable with the same Hebrew/English search as the library. */
export function ResourcePicker({
  value,
  onChange,
  exclude = [],
  label = "הוסף כלים",
  trigger,
  align = "start",
}: {
  value: string[];
  onChange: (ids: string[]) => void;
  exclude?: string[];
  label?: string;
  trigger?: React.ReactNode;
  align?: "start" | "end" | "center";
}) {
  const lib = useLibrary();
  const [q, setQ] = useState("");
  const pool = useMemo(() => lib.resources.filter((r) => !exclude.includes(r.id)), [lib.resources, exclude]);
  const list = useMemo(
    () => (q.trim() ? searchResources(pool, lib.categories, q) : [...pool].sort((a, b) => a.name.localeCompare(b.name))).slice(0, 60),
    [pool, lib.categories, q],
  );
  return (
    <Popover onOpenChange={(o) => !o && setQ("")}>
      <PopoverTrigger asChild>
        {trigger ?? (
          <Button variant="secondary" size="sm">
            <Plus aria-hidden /> {label}
          </Button>
        )}
      </PopoverTrigger>
      <PopoverContent align={align} className="w-[min(92vw,380px)] p-0">
        <Command shouldFilter={false} label={label}>
          <div className="flex items-center gap-2 border-b border-border px-3">
            <Search className="size-4 text-text-3" aria-hidden />
            <Command.Input value={q} onValueChange={setQ} placeholder="חיפוש בספרייה…" className="h-10 flex-1 bg-transparent text-base outline-none placeholder:text-text-3" />
          </div>
          <Command.List className="max-h-72 overflow-y-auto p-1">
            <Command.Empty className="px-3 py-5 text-center text-sm text-text-3">לא נמצא</Command.Empty>
            {list.map((r) => {
              const on = value.includes(r.id);
              return (
                <Command.Item
                  key={r.id}
                  value={r.id}
                  onSelect={() => onChange(on ? value.filter((x) => x !== r.id) : [...value, r.id])}
                  className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm outline-none data-[selected=true]:bg-surface-2"
                >
                  <span
                    className={cn("inline-flex size-4 items-center justify-center rounded border", on ? "border-accent bg-accent text-accent-fg" : "border-border-strong")}
                    aria-hidden
                  >
                    {on && <Check className="size-3" />}
                  </span>
                  <Favicon src={r.faviconUrl} name={r.name} size={18} />
                  <Name className="truncate font-medium">{r.name}</Name>
                  <span className="ltr ms-auto truncate text-xs text-text-3">{hostnameOf(r.url)}</span>
                  <span className="sr-only">{on ? "נבחר" : "לא נבחר"}</span>
                </Command.Item>
              );
            })}
          </Command.List>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
