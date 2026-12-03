"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { CommandPalette } from "@/components/command-palette";
import { AddResourceDialog, type AddPrefill } from "@/components/dialogs/add-resource-dialog";
import { CaptureDialog, type CapturePrefill } from "@/components/dialogs/capture-dialog";
import { coerceUrl } from "@/lib/domain/url";

interface UI {
  openAdd: (prefill?: AddPrefill) => void;
  openCapture: (prefill?: CapturePrefill) => void;
  openPalette: () => void;
}

const UIContext = createContext<UI | null>(null);

const isTyping = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));

export function UIProvider({ children }: { children: React.ReactNode }) {
  const [add, setAdd] = useState<{ open: boolean; prefill?: AddPrefill }>({ open: false });
  const [capture, setCapture] = useState<{ open: boolean; prefill?: CapturePrefill }>({ open: false });
  const [palette, setPalette] = useState(false);

  const openAdd = useCallback((prefill?: AddPrefill) => setAdd({ open: true, prefill }), []);
  const openCapture = useCallback((prefill?: CapturePrefill) => setCapture({ open: true, prefill }), []);
  const openPalette = useCallback(() => setPalette(true), []);
  const anyOpen = add.open || capture.open || palette;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((v) => !v);
        return;
      }
      if (anyOpen || isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "n" || e.key === "מ") {
        e.preventDefault();
        openAdd();
      } else if (e.key === "/") {
        e.preventDefault();
        setPalette(true);
      }
    };
    // Paste anywhere (outside inputs): a URL opens "add", an image opens Inbox capture.
    const onPaste = (e: ClipboardEvent) => {
      if (anyOpen || isTyping(e.target)) return;
      const files = [...(e.clipboardData?.files ?? [])].filter((f) => f.type.startsWith("image/"));
      if (files.length) {
        e.preventDefault();
        openCapture({ files });
        return;
      }
      const text = e.clipboardData?.getData("text")?.trim() ?? "";
      if (!text) return;
      e.preventDefault();
      if (coerceUrl(text) && !/\s/.test(text)) openAdd({ url: text });
      else openCapture({ text });
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("paste", onPaste);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("paste", onPaste);
    };
  }, [anyOpen, openAdd, openCapture]);

  const value = useMemo(() => ({ openAdd, openCapture, openPalette }), [openAdd, openCapture, openPalette]);

  return (
    <UIContext.Provider value={value}>
      {children}
      <AddResourceDialog open={add.open} prefill={add.prefill} onOpenChange={(open) => setAdd((s) => ({ ...s, open }))} />
      <CaptureDialog open={capture.open} prefill={capture.prefill} onOpenChange={(open) => setCapture((s) => ({ ...s, open }))} />
      <CommandPalette open={palette} onOpenChange={setPalette} onAdd={(url) => openAdd(url ? { url } : undefined)} onCapture={() => openCapture()} />
    </UIContext.Provider>
  );
}

export function useUI(): UI {
  const ui = useContext(UIContext);
  if (!ui) throw new Error("useUI must be used inside <UIProvider>");
  return ui;
}
