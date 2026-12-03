"use client";

import { Checkbox as C, Switch as S, Tabs as Tb, ToggleGroup as TG } from "radix-ui";
import { Check } from "lucide-react";
import * as React from "react";
import { cn } from "@/lib/utils";

export function Switch({ className, ...props }: React.ComponentProps<typeof S.Root>) {
  return (
    <S.Root
      className={cn(
        "peer inline-flex h-5 w-9 shrink-0 items-center rounded-full border border-transparent bg-surface-3 transition-colors data-[state=checked]:bg-accent focus-visible:outline-2 focus-visible:outline-ring",
        className,
      )}
      {...props}
    >
      <S.Thumb className="pointer-events-none block size-4 rounded-full bg-white shadow-sm transition-transform data-[state=unchecked]:-translate-x-0.5 data-[state=checked]:-translate-x-[18px]" />
    </S.Root>
  );
}

export function Checkbox({ className, ...props }: React.ComponentProps<typeof C.Root>) {
  return (
    <C.Root
      className={cn(
        "peer inline-flex size-4 shrink-0 items-center justify-center rounded-[4px] border border-border-strong bg-surface transition-colors data-[state=checked]:border-accent data-[state=checked]:bg-accent data-[state=checked]:text-accent-fg focus-visible:outline-2 focus-visible:outline-ring",
        className,
      )}
      {...props}
    >
      <C.Indicator>
        <Check className="size-3" strokeWidth={3} />
      </C.Indicator>
    </C.Root>
  );
}

export const Tabs = Tb.Root;
export function TabsList({ className, ...props }: React.ComponentProps<typeof Tb.List>) {
  return <Tb.List className={cn("inline-flex items-center gap-1 border-b border-border", className)} {...props} />;
}
export function TabsTrigger({ className, ...props }: React.ComponentProps<typeof Tb.Trigger>) {
  return (
    <Tb.Trigger
      className={cn(
        "-mb-px inline-flex h-9 items-center gap-1.5 border-b-2 border-transparent px-2.5 text-sm text-text-3 transition-colors hover:text-text data-[state=active]:border-accent data-[state=active]:font-medium data-[state=active]:text-text [&_svg]:size-4",
        className,
      )}
      {...props}
    />
  );
}
export const TabsContent = Tb.Content;

export function SegmentedControl({
  value,
  onValueChange,
  items,
  label,
  className,
}: {
  value: string;
  onValueChange: (v: string) => void;
  items: { value: string; label: string; icon?: React.ReactNode }[];
  label: string;
  className?: string;
}) {
  return (
    <TG.Root
      type="single"
      value={value}
      onValueChange={(v) => v && onValueChange(v)}
      aria-label={label}
      className={cn("inline-flex items-center gap-0.5 rounded-md border border-border bg-surface p-0.5", className)}
    >
      {items.map((it) => (
        <TG.Item
          key={it.value}
          value={it.value}
          aria-label={it.label}
          title={it.label}
          className="inline-flex h-7 items-center gap-1.5 rounded-[5px] px-2 text-sm text-text-3 transition-colors hover:text-text data-[state=on]:bg-surface-2 data-[state=on]:text-text [&_svg]:size-4"
        >
          {it.icon}
          {!it.icon && it.label}
        </TG.Item>
      ))}
    </TG.Root>
  );
}

export function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("animate-pulse rounded-md bg-surface-2", className)} {...props} />;
}

export function Separator({ className }: { className?: string }) {
  return <div role="separator" className={cn("h-px w-full bg-border", className)} />;
}
