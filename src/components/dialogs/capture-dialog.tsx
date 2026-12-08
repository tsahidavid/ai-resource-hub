"use client";

import { ImagePlus, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { useStore } from "@/components/providers/store-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/input";
import { buildSource } from "@/lib/client/capture";

export interface CapturePrefill {
  url?: string;
  text?: string;
  files?: File[];
}

/** Quick capture into the Content Inbox: a link, a caption/transcript, screenshots — or all three. */
export function CaptureDialog({ open, onOpenChange, prefill }: { open: boolean; onOpenChange: (v: boolean) => void; prefill?: CapturePrefill }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby="cap-desc">{open && <CaptureForm prefill={prefill} onClose={() => onOpenChange(false)} />}</DialogContent>
    </Dialog>
  );
}

function CaptureForm({ prefill, onClose }: { prefill?: CapturePrefill; onClose: () => void }) {
  const store = useStore();
  const router = useRouter();
  const [url, setUrl] = useState(prefill?.url ?? "");
  const [text, setText] = useState(prefill?.text ?? "");
  const [files, setFiles] = useState<File[]>(prefill?.files ?? []);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      const { source } = await buildSource({ url, text, via: "web" });
      const screenshotIds: string[] = [];
      for (const f of files.slice(0, 10)) {
        if (!f.type.startsWith("image/") || f.size > 8_000_000) continue;
        screenshotIds.push(await store.blobs.put(f, f.name));
      }
      const final = { ...source, screenshotIds, kind: !url && !text && screenshotIds.length ? ("screenshot" as const) : source.kind };
      if (!final.url && !final.text && !screenshotIds.length) {
        toast.error("אין מה לשמור — הוסף קישור, טקסט או צילום מסך");
        return;
      }
      store.dispatch({ type: "source.upsert", source: final });
      store.track("source.created", final.id, final.title);
      toast.success("נשמר ב-Inbox", { action: { label: "פתח", onClick: () => router.push(`/inbox/${final.id}`) } });
      onClose();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
        <DialogHeader>
          <DialogTitle>שמירה ל-Inbox</DialogTitle>
          <DialogDescription id="cap-desc">רילס, פוסט, סרטון, מאמר או צילום מסך — שומרים עכשיו, מחלצים כלים אחר כך.</DialogDescription>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-4">
          <Field label="קישור" htmlFor="cap-url">
            <Input id="cap-url" dir="ltr" inputMode="url" autoFocus placeholder="https://www.instagram.com/reel/…" value={url} onChange={(e) => setUrl(e.target.value)} />
          </Field>
          <Field label="טקסט, כיתוב או תמלול (לא חובה)" htmlFor="cap-text" hint="כשהפלטפורמה חוסמת קריאה אוטומטית — אפשר להדביק כאן את הכיתוב.">
            <Textarea id="cap-text" dir="auto" rows={4} value={text} onChange={(e) => setText(e.target.value)} />
          </Field>
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium text-text-2">צילומי מסך</span>
            <label className="flex cursor-pointer items-center gap-2 rounded-md border border-dashed border-border-strong px-3 py-3 text-sm text-text-2 hover:border-accent focus-within:outline-2 focus-within:outline-ring">
              <ImagePlus className="size-4" aria-hidden />
              {files.length ? `${files.length} תמונות נבחרו` : "בחר תמונות (או הדבק עם ⌘V)"}
              <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => setFiles([...(e.target.files ?? [])])} />
            </label>
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            ביטול
          </Button>
          <Button variant="primary" onClick={save} disabled={busy}>
            {busy && <Loader2 className="animate-spin" aria-hidden />}
            שמור ל-Inbox
          </Button>
        </DialogFooter>
    </>
  );
}
