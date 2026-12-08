import { cn } from "@/lib/utils";

/** SRC.HUB brand green, sampled from the logo artwork. */
export const BRAND_GREEN = "#5ec06a";

/**
 * The SRC.HUB mark: two interlocking pixel brackets and a spark, redrawn as vector
 * from the supplied logo so it stays sharp at any size and in both color schemes.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 271 264" className={cn("shrink-0", className)} aria-hidden focusable="false">
      <g fill={BRAND_GREEN}>
        <rect x="216" y="0" width="55" height="55" />
        <path d="M57 57h149v138h-55v-84H57z" />
        <path d="M0 124h55v84h95v55H0z" />
      </g>
    </svg>
  );
}

/** Mark + wordmark. The wordmark uses the text color, so it reads in light and dark. */
export function Logo({ className, size = "md" }: { className?: string; size?: "md" | "lg" }) {
  return (
    <span className={cn("ltr inline-flex items-center", size === "lg" ? "gap-3" : "gap-2", className)}>
      <LogoMark className={size === "lg" ? "h-8 w-auto" : "h-6 w-auto"} />
      <span
        className={cn(
          "font-extrabold leading-none tracking-tight text-text",
          size === "lg" ? "text-2xl" : "text-lg",
        )}
      >
        SRC.HUB
      </span>
    </span>
  );
}
