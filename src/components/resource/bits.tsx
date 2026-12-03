"use client";

import { ShieldAlert, ShieldCheck, ShieldQuestion, Star } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Tooltip } from "@/components/ui/menu";
import { COMPAT_LABEL, PRICING_LABEL, STATUS_LABEL, VERIFICATION_LABEL } from "@/lib/domain/labels";
import type { Compat, Pricing, Resource, ResourceStatus, Verification } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

export function Favicon({ src, name, size = 20, className }: { src: string | null; name: string; size?: number; className?: string }) {
  const [failed, setFailed] = useState(false);
  const letter = name.trim().charAt(0).toUpperCase() || "?";
  return (
    <span
      className={cn("inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[6px] border border-border bg-surface-2", className)}
      style={{ width: size, height: size }}
      aria-hidden
    >
      {src && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" width={size} height={size} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} className="size-full object-contain p-[2px]" />
      ) : (
        <span className="font-semibold text-text-3" style={{ fontSize: Math.max(10, size * 0.5) }}>
          {letter}
        </span>
      )}
    </span>
  );
}

export function PreviewImage({ resource, className, hideIfMissing }: { resource: Resource; className?: string; hideIfMissing?: boolean }) {
  const [failed, setFailed] = useState(false);
  if (!resource.imageUrl || failed) {
    if (hideIfMissing) return null;
    // Generated cover: favicon on a soft tinted field, so cards without an og:image still feel designed.
    return (
      <div className={cn("relative flex items-center justify-center overflow-hidden bg-surface-2", className)} aria-hidden>
        <div className="absolute inset-0 opacity-60 [background-image:radial-gradient(var(--border-strong)_1px,transparent_1px)] [background-size:14px_14px] [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_75%)]" />
        <div className="absolute inset-0 [background:radial-gradient(50%_70%_at_50%_100%,color-mix(in_srgb,var(--accent)_10%,transparent),transparent)]" />
        <span className="relative inline-flex size-14 items-center justify-center rounded-2xl border border-border bg-surface shadow-card-hover">
          <Favicon src={resource.faviconUrl} name={resource.name} size={32} className="rounded-lg border-0 bg-transparent" />
        </span>
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={resource.imageUrl}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={cn("object-cover", className)}
    />
  );
}

export const STATUS_TONE: Record<ResourceStatus, string> = {
  untested: "bg-text-3",
  want_to_try: "bg-info",
  testing: "bg-warning",
  in_use: "bg-success",
  recommended: "bg-accent",
  not_relevant: "bg-danger",
};

export function StatusDot({ status, className }: { status: ResourceStatus; className?: string }) {
  return <span className={cn("inline-block size-2 shrink-0 rounded-full", STATUS_TONE[status], className)} aria-hidden />;
}

export function StatusBadge({ status }: { status: ResourceStatus }) {
  return (
    <Badge variant="outline" className="gap-1.5">
      <StatusDot status={status} />
      {STATUS_LABEL[status]}
    </Badge>
  );
}

export function PricingBadge({ pricing }: { pricing: Pricing }) {
  return (
    <Badge variant={pricing === "free" ? "success" : pricing === "paid" ? "warning" : pricing === "freemium" ? "info" : "neutral"}>
      {PRICING_LABEL[pricing]}
    </Badge>
  );
}

export function VerificationBadge({ verification, note, compact }: { verification: Verification; note?: string | null; compact?: boolean }) {
  const Icon = verification === "verified" ? ShieldCheck : verification === "partial" ? ShieldQuestion : ShieldAlert;
  const variant = verification === "verified" ? "success" : verification === "partial" ? "warning" : "danger";
  const badge = (
    <Badge variant={variant} tabIndex={note ? 0 : undefined}>
      <Icon />
      {!compact && VERIFICATION_LABEL[verification]}
      {compact && <span className="sr-only">{VERIFICATION_LABEL[verification]}</span>}
    </Badge>
  );
  return note ? <Tooltip label={<span className="block max-w-72 leading-relaxed">{note}</span>}>{badge}</Tooltip> : badge;
}

export function CompatChips({ compat, max = 4 }: { compat: Compat[]; max?: number }) {
  if (!compat.length) return null;
  return (
    <span className="flex flex-wrap gap-1">
      {compat.slice(0, max).map((c) => (
        <Badge key={c} variant="outline" className="ltr">
          {COMPAT_LABEL[c]}
        </Badge>
      ))}
    </span>
  );
}

export function Rating({
  value,
  onChange,
  size = 14,
  label = "דירוג אישי",
}: {
  value: number | null;
  onChange?: (v: number | null) => void;
  size?: number;
  label?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const shown = hover ?? value ?? 0;
  if (!onChange) {
    if (!value) return null;
    return (
      <span className="inline-flex items-center gap-0.5 text-warning" aria-label={`${label}: ${value} מתוך 5`} role="img">
        <Star style={{ width: size, height: size }} className="fill-current" aria-hidden />
        <span className="text-xs font-medium text-text-2 tabular-nums">{value}</span>
      </span>
    );
  }
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex items-center gap-0.5" onMouseLeave={() => setHover(null)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} כוכבים`}
          onMouseEnter={() => setHover(n)}
          onClick={() => onChange(value === n ? null : n)}
          className="inline-flex min-h-6 min-w-6 items-center justify-center rounded text-text-3 transition-colors hover:text-warning"
        >
          <Star style={{ width: size, height: size }} className={cn(n <= shown ? "fill-warning text-warning" : "")} aria-hidden />
        </button>
      ))}
    </div>
  );
}

export function FavoriteButton({ active, onToggle, name, className }: { active: boolean; onToggle: () => void; name: string; className?: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={active ? `הסר את ${name} מהמועדפים` : `הוסף את ${name} למועדפים`}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onToggle();
      }}
      className={cn(
        "inline-flex size-8 items-center justify-center rounded-md text-text-3 transition-colors hover:bg-surface-2 hover:text-warning",
        active && "text-warning",
        className,
      )}
    >
      <Star className={cn("size-4 transition-transform", active && "fill-current")} aria-hidden />
    </button>
  );
}

export function Name({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <bdi dir="auto" className={cn("font-semibold text-text", className)}>
      {children}
    </bdi>
  );
}
