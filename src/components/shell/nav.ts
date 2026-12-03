import { Clock, Folder, Home, Inbox, Layers, ListChecks, Settings, Star, Workflow, Bookmark, type LucideIcon } from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  keywords?: string;
}

export const NAV: NavItem[] = [
  { href: "/", label: "סקירה כללית", icon: Home, keywords: "dashboard home בית" },
  { href: "/resources", label: "כל המשאבים", icon: Layers, keywords: "resources library ספרייה" },
  { href: "/favorites", label: "מועדפים", icon: Star, keywords: "favorites" },
  { href: "/recent", label: "נוספו לאחרונה", icon: Clock, keywords: "recent חדשים" },
  { href: "/categories", label: "קטגוריות", icon: Folder, keywords: "categories" },
  { href: "/collections", label: "אוספים אישיים", icon: Bookmark, keywords: "collections פרויקטים" },
  { href: "/workflows", label: "תהליכי עבודה", icon: Workflow, keywords: "workflows תהליך" },
  { href: "/review", label: "רשימת כלים לבדיקה", icon: ListChecks, keywords: "review to try לבדוק" },
  { href: "/inbox", label: "Content Inbox", icon: Inbox, keywords: "inbox אינסטגרם רילס מקורות" },
  { href: "/settings", label: "הגדרות", icon: Settings, keywords: "settings backup גיבוי ייצוא" },
];
