"use client";

import { ThemeProvider } from "next-themes";
import { Direction } from "radix-ui";
import { Toaster } from "sonner";
import { AppShell } from "@/components/shell/app-shell";
import { TooltipProvider } from "@/components/ui/menu";
import { isSupabaseConfigured } from "@/lib/config";
import { CloudGate } from "./cloud-gate";
import { StoreProvider } from "./store-provider";
import { UIProvider } from "./ui-provider";

function Inner({ children }: { children: React.ReactNode }) {
  return (
    <UIProvider>
      <AppShell>{children}</AppShell>
    </UIProvider>
  );
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <Direction.Provider dir="rtl">
        <TooltipProvider delayDuration={350}>
          {isSupabaseConfigured ? (
            <CloudGate>
              <Inner>{children}</Inner>
            </CloudGate>
          ) : (
            <StoreProvider>
              <Inner>{children}</Inner>
            </StoreProvider>
          )}
          <Toaster dir="rtl" position="bottom-left" toastOptions={{ className: "font-sans" }} closeButton />
        </TooltipProvider>
      </Direction.Provider>
    </ThemeProvider>
  );
}
