"use client";

import { AlertTriangle, Check, CloudOff, Cloud, Command as CmdIcon, Inbox, Loader2, Menu, Monitor, Moon, Plus, Search, Sun, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { useState, useSyncExternalStore } from "react";
import { useLibrary, useStore, useStoreState } from "@/components/providers/store-provider";
import { useUI } from "@/components/providers/ui-provider";
import { Kbd } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog as D } from "radix-ui";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/brand/logo";
import { NAV } from "./nav";
import { REVIEW_STATUSES } from "@/components/views/simple-lists";

const noopSubscribe = () => () => {};

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

function Brand() {
  return (
    <Link href="/" className="group flex items-center rounded-md px-2 py-1.5">
      <Logo />
      <span className="sr-only"> — סקירה כללית</span>
    </Link>
  );
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const lib = useLibrary();
  const newInbox = lib.sources.filter((s) => s.status === "new").length;
  const toReview = lib.resources.filter((r) => REVIEW_STATUSES.includes(r.status)).length;
  return (
    <nav aria-label="ניווט ראשי">
      <ul className="flex flex-col gap-0.5">
        {NAV.map((item) => {
          const active = isActive(pathname, item.href);
          const count = item.href === "/inbox" ? newInbox : item.href === "/review" ? toReview : 0;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group flex h-8 items-center gap-2.5 rounded-md px-2 text-sm transition-colors",
                  active ? "bg-surface-3 font-medium text-text" : "text-text-2 hover:bg-surface-2 hover:text-text",
                )}
              >
                <item.icon className={cn("size-4", active ? "text-accent-text" : "text-text-3 group-hover:text-text-2")} aria-hidden />
                <span className="flex-1">{item.label}</span>
                {count > 0 && (
                  <span className="rounded-full bg-surface-3 px-1.5 text-2xs font-medium text-text-2 tabular-nums" aria-label={`${count} פריטים`}>
                    {count}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function SyncIndicator() {
  const { mode, sync, syncError } = useStoreState();
  const store = useStore();
  const Icon = sync === "saving" ? Loader2 : sync === "error" ? AlertTriangle : mode === "local" ? CloudOff : sync === "saved" ? Check : Cloud;
  const label =
    sync === "saving" ? "שומר…" : sync === "error" ? (syncError ?? "השמירה נכשלה") : mode === "local" ? "מצב מקומי · נשמר בדפדפן" : "מסונכרן לענן";
  return (
    <div className={cn("flex items-center gap-2 text-xs", sync === "error" ? "text-danger" : "text-text-3")} role="status" aria-live="polite">
      <Icon className={cn("size-3.5 shrink-0", sync === "saving" && "animate-spin")} aria-hidden />
      <span className="truncate">{label}</span>
      {mode === "local" && sync !== "error" && sync !== "saving" && (
        <Link href="/settings#cloud" className="ms-auto shrink-0 text-accent-text underline underline-offset-2">
          חיבור
        </Link>
      )}
      {sync === "error" && (
        <button className="underline underline-offset-2" onClick={() => void store.reload()}>
          טען מחדש
        </button>
      )}
    </div>
  );
}

function ThemeSwitch() {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const opts = [
    { v: "light", icon: Sun, label: "בהיר" },
    { v: "dark", icon: Moon, label: "כהה" },
    { v: "system", icon: Monitor, label: "לפי המערכת" },
  ];
  return (
    <div role="radiogroup" aria-label="ערכת צבעים" className="inline-flex items-center gap-0.5 rounded-md border border-border p-0.5">
      {opts.map((o) => (
        <button
          key={o.v}
          role="radio"
          aria-checked={mounted && theme === o.v}
          aria-label={o.label}
          title={o.label}
          onClick={() => setTheme(o.v)}
          className={cn(
            "inline-flex size-6 items-center justify-center rounded-[5px] text-text-3 transition-colors hover:text-text",
            mounted && theme === o.v && "bg-surface-3 text-text",
          )}
        >
          <o.icon className="size-3.5" aria-hidden />
        </button>
      ))}
    </div>
  );
}

function SearchTrigger({ className }: { className?: string }) {
  const ui = useUI();
  return (
    <button
      onClick={ui.openPalette}
      className={cn(
        "flex h-9 w-full items-center gap-2 rounded-md border border-border bg-surface px-2.5 text-sm text-text-3 transition-colors hover:border-border-strong hover:text-text-2",
        className,
      )}
    >
      <Search className="size-4" aria-hidden />
      <span className="flex-1 text-start">חיפוש בספרייה…</span>
      <span className="flex items-center gap-0.5">
        <Kbd>⌘</Kbd>
        <Kbd>K</Kbd>
      </span>
    </button>
  );
}

function SidebarActions({ withSearch = true }: { withSearch?: boolean }) {
  const ui = useUI();
  return (
    <div className="flex flex-col gap-1.5">
      <Button variant="primary" className="w-full justify-start" onClick={() => ui.openAdd()}>
        <Plus aria-hidden /> הוסף משאב <Kbd className="ms-auto border-accent-fg/20 bg-accent-fg/10 text-accent-fg">N</Kbd>
      </Button>
      {withSearch && <SearchTrigger />}
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const ui = useUI();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { mode, status, error } = useStoreState();

  return (
    <div className="flex min-h-dvh">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:start-2 focus:z-[60] focus:rounded-md focus:bg-accent focus:px-3 focus:py-2 focus:text-accent-fg">
        דלג לתוכן הראשי
      </a>

      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-4 border-e border-border bg-bg px-3 py-4 lg:flex">
        <SidebarActions withSearch={false} />
        <div className="-mx-1 flex-1 overflow-y-auto px-1">
          <NavList />
        </div>
        <div className="flex flex-col gap-3 border-t border-border pt-3">
          <SyncIndicator />
          <ThemeSwitch />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Desktop top bar: search at the start, the logo at the physical top-left
            (the app is RTL, so "end" is the left edge). */}
        <header className="sticky top-0 z-30 hidden h-14 items-center gap-6 border-b border-border bg-bg/85 px-10 backdrop-blur-md lg:flex">
          <SearchTrigger className="max-w-md" />
          <div className="ms-auto">
            <Brand />
          </div>
        </header>

        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border bg-bg/85 px-3 backdrop-blur-md lg:hidden">
          <Button variant="ghost" size="icon" aria-label="פתח תפריט" onClick={() => setMobileOpen(true)}>
            <Menu aria-hidden />
          </Button>
          <Button variant="ghost" size="icon" aria-label="חיפוש" onClick={ui.openPalette}>
            <Search aria-hidden />
          </Button>
          <Button variant="ghost" size="icon" aria-label="הוסף משאב" onClick={() => ui.openAdd()}>
            <Plus aria-hidden />
          </Button>
          <div className="ms-auto">
            <Brand />
          </div>
        </header>

        {mode === "local" && pathname !== "/settings" && (
          <aside aria-label="מצב מקומי" className="border-b border-border bg-surface-2/60 px-4 py-1.5 text-center text-xs text-text-3 lg:hidden">
            <CloudOff className="me-1 inline size-3.5 align-[-2px]" aria-hidden />
            מצב מקומי<span className="hidden sm:inline">: הנתונים נשמרים רק בדפדפן הזה</span>.{" "}
            <Link href="/settings#cloud" className="font-medium text-accent-text underline underline-offset-4">
              חיבור Supabase<span className="hidden sm:inline"> לסנכרון בין מכשירים</span>
            </Link>
          </aside>
        )}

        <main id="main" className="flex-1 px-4 pt-5 pb-28 sm:px-6 lg:px-10 lg:pt-8 lg:pb-12">
          {status === "error" ? (
            <div role="alert" className="mx-auto mt-16 max-w-md rounded-lg border border-danger/30 bg-danger-subtle p-5 text-danger">
              <p className="font-semibold">לא ניתן לטעון את הספרייה</p>
              <p className="mt-1 text-sm">{error}</p>
            </div>
          ) : (
            children
          )}
        </main>

        {/* Mobile bottom bar — thumb reach for the most common actions */}
        <nav aria-label="ניווט מהיר" className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-bg/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden">
          <ul className="grid grid-cols-5">
            {[NAV[0], NAV[1]].map((n) => (
              <li key={n.href}>
                <Link href={n.href} aria-current={isActive(pathname, n.href) ? "page" : undefined} className={cn("flex h-14 flex-col items-center justify-center gap-0.5 text-2xs", isActive(pathname, n.href) ? "text-accent-text" : "text-text-3")}>
                  <n.icon className="size-5" aria-hidden />
                  {n.label.split(" ")[0]}
                </Link>
              </li>
            ))}
            <li className="flex items-center justify-center">
              <button onClick={() => ui.openCapture()} aria-label="שמירה מהירה ל-Inbox" className="inline-flex size-11 items-center justify-center rounded-full bg-accent text-accent-fg shadow-card-hover">
                <Plus className="size-5" aria-hidden />
              </button>
            </li>
            {[NAV[8], NAV[2]].map((n) => (
              <li key={n.href}>
                <Link href={n.href} aria-current={isActive(pathname, n.href) ? "page" : undefined} className={cn("flex h-14 flex-col items-center justify-center gap-0.5 text-2xs", isActive(pathname, n.href) ? "text-accent-text" : "text-text-3")}>
                  {n.href === "/inbox" ? <Inbox className="size-5" aria-hidden /> : <n.icon className="size-5" aria-hidden />}
                  {n.href === "/inbox" ? "Inbox" : n.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      {/* Mobile drawer */}
      <D.Root open={mobileOpen} onOpenChange={setMobileOpen}>
        <D.Portal>
          <D.Overlay className="fixed inset-0 z-50 bg-overlay data-[state=open]:animate-in data-[state=open]:fade-in-0 lg:hidden" />
          <D.Content className="fixed inset-y-0 start-0 z-50 flex w-72 max-w-[85vw] flex-col gap-4 border-e border-border bg-bg px-3 py-4 shadow-overlay data-[state=open]:animate-in data-[state=open]:slide-in-from-right-8 lg:hidden">
            <D.Title className="sr-only">תפריט</D.Title>
            <D.Description className="sr-only">ניווט בין אזורי המערכת</D.Description>
            <div className="flex items-center justify-between">
              <Brand />
              <D.Close asChild>
                <Button variant="ghost" size="icon" aria-label="סגור תפריט">
                  <X aria-hidden />
                </Button>
              </D.Close>
            </div>
            <SidebarActions />
            <div className="flex-1 overflow-y-auto">
              <NavList onNavigate={() => setMobileOpen(false)} />
            </div>
            <div className="flex flex-col gap-3 border-t border-border pt-3">
              <SyncIndicator />
              <ThemeSwitch />
            </div>
          </D.Content>
        </D.Portal>
      </D.Root>
    </div>
  );
}

export { CmdIcon };
