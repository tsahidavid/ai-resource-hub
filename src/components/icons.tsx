import {
  BookOpen,
  Bot,
  Camera,
  Clapperboard,
  Component,
  FileText,
  Folder,
  GitBranch,
  Globe,
  Image as ImageIcon,
  LayoutTemplate,
  Megaphone,
  Orbit,
  Plug,
  Sparkles,
  Terminal,
  Type,
  Workflow,
  type LucideIcon,
  Bookmark,
  Rocket,
  Mic,
  Presentation,
  Palette,
  Briefcase,
  CalendarCheck,
} from "lucide-react";
import type { SourceKind } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  sparkles: Sparkles,
  component: Component,
  orbit: Orbit,
  type: Type,
  "layout-template": LayoutTemplate,
  terminal: Terminal,
  "git-branch": GitBranch,
  megaphone: Megaphone,
  workflow: Workflow,
  image: ImageIcon,
  clapperboard: Clapperboard,
  "book-open": BookOpen,
  bot: Bot,
  plug: Plug,
  folder: Folder,
  bookmark: Bookmark,
  rocket: Rocket,
  mic: Mic,
  presentation: Presentation,
  palette: Palette,
  briefcase: Briefcase,
  "calendar-check": CalendarCheck,
};
export const ICON_CHOICES = Object.keys(CATEGORY_ICONS);

export function CategoryIcon({ name, className }: { name: string; className?: string }) {
  const Icon = CATEGORY_ICONS[name] ?? Folder;
  return <Icon className={cn("size-4", className)} aria-hidden />;
}

/* Minimal brand glyphs (lucide v1 ships no brand icons). */
function InstagramGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className={className} aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" stroke="none" />
    </svg>
  );
}
function YoutubeGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className={className} aria-hidden>
      <rect x="2.5" y="5" width="19" height="14" rx="4" />
      <path d="M10 9.2v5.6l4.8-2.8z" fill="currentColor" stroke="none" />
    </svg>
  );
}
function XGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className={className} aria-hidden>
      <path d="M4 4l16 16M20 4L4 20" strokeLinecap="round" />
    </svg>
  );
}

export function SourceKindIcon({ kind, className }: { kind: SourceKind; className?: string }) {
  const cls = cn("size-4", className);
  switch (kind) {
    case "instagram_post":
    case "instagram_reel":
      return <InstagramGlyph className={cls} />;
    case "youtube":
      return <YoutubeGlyph className={cls} />;
    case "x_post":
      return <XGlyph className={cls} />;
    case "github":
      return <GitBranch className={cls} aria-hidden />;
    case "screenshot":
      return <Camera className={cls} aria-hidden />;
    case "text":
      return <FileText className={cls} aria-hidden />;
    default:
      return <Globe className={cls} aria-hidden />;
  }
}
