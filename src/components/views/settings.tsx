"use client";

import {
  AlertTriangle,
  Bookmark,
  Check,
  Cloud,
  CloudOff,
  Copy,
  Download,
  KeyRound,
  Keyboard,
  Link2,
  Loader2,
  LogOut,
  RefreshCw,
  Settings,
  Share2,
  Smartphone,
  Trash2,
  Upload,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ImportPanel } from "@/components/dialogs/import-panel";
import { PageHeader, Ready } from "@/components/page";
import { useStore, useStoreState } from "@/components/providers/store-provider";
import { Badge, Kbd } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm";
import { Input } from "@/components/ui/input";
import { checkLinks } from "@/lib/client/api";
import { createCaptureToken, listCaptureTokens, revokeCaptureToken, type CaptureToken } from "@/lib/client/tokens";
import { exportCsv, exportJson } from "@/lib/domain/backup";
import { EMPTY_LIBRARY } from "@/lib/domain/types";
import { getSupabaseBrowser } from "@/lib/supabase/browser";
import { cn, formatDate, timeAgo } from "@/lib/utils";

const noopSubscribe = () => () => {};

function Panel({ id, title, icon, description, children }: { id: string; title: string; icon: React.ReactNode; description?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-t`} className="scroll-mt-20 rounded-lg border border-border bg-surface">
      <div className="flex items-start gap-3 border-b border-border px-5 py-4">
        <span className="mt-0.5 text-text-3 [&_svg]:size-[18px]" aria-hidden>
          {icon}
        </span>
        <div>
          <h2 id={`${id}-t`} className="font-semibold">
            {title}
          </h2>
          {description && <p className="mt-0.5 text-sm text-text-3">{description}</p>}
        </div>
      </div>
      <div className="px-5 py-4">{children}</div>
    </section>
  );
}

function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function CopyField({ value, label, mono = true }: { value: string; label: string; mono?: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <div className="flex gap-2">
      <Input readOnly value={value} aria-label={label} dir="ltr" className={cn("text-sm", mono && "font-mono")} onFocus={(e) => e.target.select()} />
      <Button
        variant="secondary"
        size="icon"
        aria-label={`העתק ${label}`}
        onClick={() => {
          void navigator.clipboard.writeText(value).then(() => {
            setDone(true);
            setTimeout(() => setDone(false), 1500);
          });
        }}
      >
        {done ? <Check aria-hidden /> : <Copy aria-hidden />}
      </Button>
    </div>
  );
}

/** React 19 blocks `javascript:` hrefs in JSX, so the bookmarklet href is set on the DOM node directly. */
function BookmarkletLink({ origin }: { origin: string }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const code = `javascript:(()=>{const u=encodeURIComponent(location.href),t=encodeURIComponent(document.title),s=encodeURIComponent(String(getSelection()||'').slice(0,2000));window.open('${origin}/share?via=bookmarklet&url='+u+'&title='+t+'&text='+s,'_blank','noopener')})()`;
  useEffect(() => {
    ref.current?.setAttribute("href", code);
  }, [code]);
  return (
    <a
      ref={ref}
      onClick={(e) => {
        e.preventDefault();
        toast("יש לגרור את הכפתור לסרגל הסימניות — לא ללחוץ עליו כאן");
      }}
      className="inline-flex h-9 cursor-grab items-center gap-2 rounded-md border border-accent/40 bg-accent-subtle px-3 text-sm font-medium text-accent-text"
    >
      <Bookmark className="size-4" aria-hidden /> שמור ל-SRC.HUB
    </a>
  );
}

function CaptureTokens({ origin }: { origin: string }) {
  const [tokens, setTokens] = useState<CaptureToken[] | null>(null);
  const [name, setName] = useState("iPhone Shortcut");
  const [fresh, setFresh] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const load = () =>
    listCaptureTokens()
      .then(setTokens)
      .catch((e: Error) => setError(e.message));
  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="flex flex-col gap-4">
      {fresh && (
        <div role="status" className="rounded-md border border-success/40 bg-success/10 p-3">
          <p className="mb-2 text-sm font-medium text-success">הטוקן נוצר. כדאי להעתיק אותו עכשיו — הוא לא יוצג שוב.</p>
          <CopyField value={fresh} label="טוקן" />
        </div>
      )}
      <form
        className="flex flex-wrap gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            setFresh(await createCaptureToken(name.trim() || "Shortcut"));
            await load();
          } catch (err) {
            toast.error((err as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <Input aria-label="שם הטוקן" value={name} onChange={(e) => setName(e.target.value)} className="max-w-64" />
        <Button type="submit" variant="primary" disabled={busy}>
          {busy ? <Loader2 className="animate-spin" aria-hidden /> : <KeyRound aria-hidden />} צור טוקן
        </Button>
      </form>
      {error && <p className="text-sm text-danger">{error}</p>}
      {tokens && tokens.length > 0 && (
        <ul className="divide-y divide-border rounded-md border border-border">
          {tokens.map((t) => (
            <li key={t.id} className="flex items-center gap-3 px-3 py-2 text-sm">
              <KeyRound className="size-4 text-text-3" aria-hidden />
              <span className="font-medium">{t.name}</span>
              <span className="ltr font-mono text-xs text-text-3">{t.token_prefix}…</span>
              <span className="ms-auto text-xs text-text-3">
                נוצר {formatDate(t.created_at)} · {t.last_used_at ? `שימוש אחרון ${timeAgo(t.last_used_at)}` : "טרם נוצל"}
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={async () => {
                  await revokeCaptureToken(t.id).catch((e: Error) => toast.error(e.message));
                  await load();
                }}
              >
                בטל
              </Button>
            </li>
          ))}
        </ul>
      )}
      <div className="text-sm text-text-2">
        <p className="mb-1 font-medium">הגדרה באייפון (Shortcuts):</p>
        <ol className="list-decimal space-y-1 ps-5 text-text-3">
          <li>קיצור חדש ← הפעל &quot;Show in Share Sheet&quot; וקבל URLs וטקסט.</li>
          <li>
            פעולה &quot;Get Contents of URL&quot; לכתובת <span className="ltr font-mono">{origin}/api/capture</span>, שיטה POST.
          </li>
          <li>
            Header: <span className="ltr font-mono">Authorization: Bearer &lt;הטוקן&gt;</span>; גוף JSON עם השדות <span className="ltr font-mono">url</span> ו-<span className="ltr font-mono">text</span> מתוך Shortcut Input.
          </li>
          <li>מעכשיו: שיתוף ← &quot;SRC.HUB&quot; מכל אפליקציה, כולל אינסטגרם.</li>
        </ol>
        <p className="mt-2 text-xs text-text-3">
          אותו Endpoint עובד גם מ-Make, n8n, Zapier, HTTP Shortcuts באנדרואיד או curl. מדריך מלא: <span className="ltr font-mono">docs/CAPTURE.md</span>.
        </p>
      </div>
    </div>
  );
}

function AccountRow() {
  const router = useRouter();
  const [email, setEmail] = useState<string | null>(null);
  useEffect(() => {
    void getSupabaseBrowser()
      .auth.getUser()
      .then(({ data }) => setEmail(data.user?.email ?? null));
  }, []);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Badge variant="success">
        <Cloud /> מצב ענן פעיל
      </Badge>
      {email ? (
        <span className="ltr text-sm text-text-2">{email}</span>
      ) : (
        <span className="text-sm text-text-3">בלי התחברות: כל מי שיש לו את הכתובת יכול לפתוח ולשנות את הספרייה.</span>
      )}
      {email && (
      <Button
        variant="ghost"
        size="sm"
        className="ms-auto"
        onClick={async () => {
          await getSupabaseBrowser().auth.signOut();
          router.replace("/");
        }}
      >
        <LogOut aria-hidden /> התנתק
      </Button>
      )}
    </div>
  );
}

export function SettingsPage() {
  const store = useStore();
  const { library: lib, mode, lastSavedAt } = useStoreState();
  const origin = useSyncExternalStore(noopSubscribe, () => location.origin, () => "");
  const [linkRun, setLinkRun] = useState<{ done: number; total: number; broken: number; running: boolean } | null>(null);
  const [confirm, setConfirm] = useState<"starter" | "wipe" | null>(null);

  async function runLinkCheck() {
    const list = lib.resources.filter((r) => r.url);
    setLinkRun({ done: 0, total: list.length, broken: 0, running: true });
    try {
      const results = await checkLinks(
        list.map((r) => r.url),
        (done) => setLinkRun((s) => s && { ...s, done }),
      );
      const now = new Date().toISOString();
      const byUrl = new Map(results.map((x) => [x.url, x]));
      const patched = list
        .map((r) => {
          const res = byUrl.get(r.url);
          return res ? { ...r, linkStatus: res.linkStatus, lastVerifiedAt: now, updatedAt: now } : null;
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x));
      store.dispatch({ type: "resource.bulkUpsert", resources: patched });
      const broken = results.filter((x) => x.linkStatus === "broken").length;
      setLinkRun({ done: list.length, total: list.length, broken, running: false });
      toast(broken ? `נמצאו ${broken} קישורים שבורים` : "כל הקישורים נבדקו");
    } catch (e) {
      toast.error((e as Error).message);
      setLinkRun((s) => s && { ...s, running: false });
    }
  }

  const stamp = new Date().toISOString().slice(0, 10);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="הגדרות" description="אחסון, גיבוי, בדיקות ודרכי שליחה מכל מכשיר." icon={<Settings />} />
      <Ready>
        <div className="flex flex-col gap-5">
          <Panel
            id="cloud"
            title="אחסון וסנכרון"
            icon={mode === "local" ? <CloudOff /> : <Cloud />}
            description={mode === "local" ? "כרגע הכל נשמר בדפדפן הזה בלבד." : "הספרייה שמורה ב-Supabase ומסונכרנת בין מכשירים."}
          >
            {mode === "local" ? (
              <div className="flex flex-col gap-3 text-sm text-text-2">
                <p>
                  מצב מקומי עובד מלא, אבל הנתונים לא עוברים בין מכשירים, והשמירה מהטלפון דרך Shortcut דורשת ענן. כדי לחבר Supabase:
                </p>
                <ol className="list-decimal space-y-1 ps-5 text-text-3">
                  <li>צור פרויקט Supabase (יש שכבה חינמית).</li>
                  <li>
                    להריץ את קבצי ה-SQL שבתיקייה <span className="ltr font-mono">supabase/migrations</span>.
                  </li>
                  <li>
                    הגדר <span className="ltr font-mono">NEXT_PUBLIC_SUPABASE_URL</span> ו-<span className="ltr font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</span> (ב-Vercel או ב-<span className="ltr font-mono">.env.local</span>).
                  </li>
                  <li>כניסה עם קישור במייל, ואז ייבוא קובץ הגיבוי מכאן — הכל יעבור לענן.</li>
                </ol>
                <p className="text-xs text-text-3">
                  {lastSavedAt ? `נשמר מקומית ${timeAgo(new Date(lastSavedAt).toISOString())}` : "השמירה המקומית פעילה"} · מומלץ לייצא גיבוי מדי פעם.
                </p>
              </div>
            ) : (
              <AccountRow />
            )}
          </Panel>

          <Panel id="backup" title="גיבוי וייצוא" icon={<Download />} description="קובץ JSON הוא גיבוי מלא; CSV נוח לגיליון אלקטרוני.">
            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                onClick={async () => {
                  await store.flush();
                  download(`ai-resource-hub-${stamp}.json`, exportJson(store.getState().library), "application/json");
                }}
              >
                <Download aria-hidden /> ייצוא גיבוי מלא (JSON)
              </Button>
              <Button
                onClick={async () => {
                  await store.flush();
                  download(`ai-resources-${stamp}.csv`, exportCsv(store.getState().library), "text/csv;charset=utf-8");
                }}
              >
                <Download aria-hidden /> ייצוא משאבים (CSV)
              </Button>
            </div>
            <p className="mt-3 text-xs text-text-3">
              {lib.resources.length} משאבים · {lib.categories.length} קטגוריות · {lib.collections.length} אוספים · {lib.workflows.length} תהליכים · {lib.sources.length} פריטי Inbox. צילומי מסך לא נכללים בקובץ.
            </p>
          </Panel>

          <Panel id="import" title="ייבוא" icon={<Upload />} description="מיזוג קובץ גיבוי או CSV לספרייה הקיימת, בלי כפילויות.">
            <ImportPanel />
          </Panel>

          <Panel id="links" title="בדיקת קישורים" icon={<Link2 />} description="בודק שכל האתרים עדיין עונים. רץ בצד השרת דרך מנגנון מוגן.">
            <div className="flex flex-wrap items-center gap-3">
              <Button onClick={() => void runLinkCheck()} disabled={linkRun?.running || lib.resources.length === 0}>
                {linkRun?.running ? <Loader2 className="animate-spin" aria-hidden /> : <RefreshCw aria-hidden />}
                בדוק את כל {lib.resources.length} הקישורים
              </Button>
              {linkRun && (
                <span className="text-sm text-text-2" role="status" aria-live="polite">
                  {linkRun.running ? `${linkRun.done} / ${linkRun.total}` : `הסתיים · ${linkRun.broken} שבורים`}
                </span>
              )}
              {linkRun && !linkRun.running && linkRun.broken > 0 && (
                <Link href="/resources" className="text-sm text-accent-text underline underline-offset-4">
                  סנן &quot;קישורים שבורים&quot; בספרייה
                </Link>
              )}
            </div>
            <p className="mt-3 text-xs text-text-3">אתרים מסוימים חוסמים בדיקה אוטומטית — הם יסומנו &quot;חוסם בדיקה&quot; ולא &quot;שבור&quot;.</p>
          </Panel>

          <Panel id="capture" title="שליחה מכל מכשיר" icon={<Share2 />} description="כל הדרכים להכניס קישור, רילס או צילום מסך — בלי לפתוח את האתר.">
            <div className="flex flex-col gap-6 text-sm">
              <div>
                <h3 className="mb-1 flex items-center gap-2 font-medium">
                  <Smartphone className="size-4 text-text-3" aria-hidden /> אנדרואיד וכרום: התקנה כאפליקציה
                </h3>
                <p className="text-text-3">
                  בדפדפן: תפריט ← &quot;התקן אפליקציה&quot;. אחרי ההתקנה SRC.HUB מופיע בתפריט השיתוף של כל אפליקציה (אינסטגרם, יוטיוב, כרום) — שיתוף שומר ישר ל-Inbox או פותח הוספת משאב.
                </p>
              </div>
              <div>
                <h3 className="mb-1 flex items-center gap-2 font-medium">
                  <Bookmark className="size-4 text-text-3" aria-hidden /> מחשב: סימנייה בלחיצה אחת
                </h3>
                <p className="mb-2 text-text-3">גוררים את הכפתור לסרגל הסימניות. בכל אתר — לחיצה עליו שומרת את העמוד (וטקסט מסומן, אם יש).</p>
                {origin && <BookmarkletLink origin={origin} />}
              </div>
              <div>
                <h3 className="mb-1 flex items-center gap-2 font-medium">
                  <KeyRound className="size-4 text-text-3" aria-hidden /> אייפון, Make, n8n ו-API: טוקן שמירה אישי
                </h3>
                {mode === "supabase" ? (
                  <CaptureTokens origin={origin} />
                ) : (
                  <p className="text-text-3">
                    דורש מצב ענן: שרת לא יכול לכתוב לאחסון של הדפדפן שלך. אחרי חיבור Supabase יופיע כאן ניהול טוקנים, והוראות ל-Shortcut באייפון.
                  </p>
                )}
              </div>
              <div>
                <h3 className="mb-1 font-medium">בכל מקום במערכת</h3>
                <p className="text-text-3">הדבקת קישור (⌘V) פותחת הוספת משאב; הדבקת צילום מסך או טקסט שומרת ל-Inbox.</p>
              </div>
              <div className="rounded-md bg-surface-2 p-3 text-xs text-text-3">
                <span className="font-medium text-text-2">עוד לא מומש (מתוכנן):</span> בוט טלגרם/וואטסאפ מובנה וכתובת מייל ייעודית (בינתיים אפשר לחבר אותם דרך Make או n8n ל-Capture API, לפי <span className="ltr font-mono">docs/CAPTURE.md</span>), שרת MCP כדי ש-Claude יחפש ויוסיף לספרייה, ו-OCR לצילומי מסך. פירוט ב-<span className="ltr font-mono">docs/ROADMAP.md</span>.
              </div>
            </div>
          </Panel>

          <Panel id="shortcuts" title="קיצורי מקלדת" icon={<Keyboard />}>
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
              <dt><Kbd>⌘</Kbd> <Kbd>K</Kbd></dt>
              <dd className="text-text-2">חיפוש, ניווט ופקודות</dd>
              <dt><Kbd>/</Kbd></dt>
              <dd className="text-text-2">פתיחת חיפוש</dd>
              <dt><Kbd>N</Kbd></dt>
              <dd className="text-text-2">משאב חדש</dd>
              <dt><Kbd>⌘</Kbd> <Kbd>V</Kbd></dt>
              <dd className="text-text-2">הדבקת קישור / תמונה מחוץ לשדות טקסט</dd>
              <dt><Kbd>Esc</Kbd></dt>
              <dd className="text-text-2">סגירת חלון</dd>
            </dl>
          </Panel>

          <Panel id="danger" title="איפוס" icon={<AlertTriangle />} description="פעולות שלא ניתן לבטל. ייצא גיבוי לפני.">
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => setConfirm("starter")}>
                <RefreshCw aria-hidden /> החלף בספריית ההתחלה
              </Button>
              <Button variant="danger" onClick={() => setConfirm("wipe")}>
                <Trash2 aria-hidden /> מחק את כל הנתונים
              </Button>
            </div>
          </Panel>
        </div>
      </Ready>
      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(v) => !v && setConfirm(null)}
        title={confirm === "wipe" ? "למחוק את כל הספרייה?" : "להחליף את הספרייה בספריית ההתחלה?"}
        description={
          confirm === "wipe"
            ? "כל המשאבים, הקטגוריות, האוספים, התהליכים וה-Inbox יימחקו. מומלץ לייצא גיבוי קודם."
            : "הספרייה הנוכחית תוחלף ב-24 משאבים מאומתים, 14 קטגוריות ותהליך עבודה. מומלץ לייצא גיבוי קודם."
        }
        confirmLabel={confirm === "wipe" ? "מחק הכל" : "החלף"}
        destructive
        onConfirm={() => {
          if (confirm === "wipe") store.dispatch({ type: "library.replace", library: { ...EMPTY_LIBRARY } });
          else store.loadStarter();
          toast.success(confirm === "wipe" ? "הספרייה נמחקה" : "ספריית ההתחלה נטענה");
        }}
      />
    </div>
  );
}
