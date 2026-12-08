"use client";

import type { Session } from "@supabase/supabase-js";
import { Loader2, Mail } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { PendingAdapter } from "@/lib/storage/adapter";
import { SupabaseAdapter } from "@/lib/storage/supabase-adapter";
import { getSupabaseBrowser } from "@/lib/supabase/browser";
import { StoreProvider } from "./store-provider";
import { LogoMark } from "@/components/brand/logo";

/**
 * Cloud mode. The owner chose to run without a login: with no session the app
 * works as the anon role on the owner's rows (see the migration
 * 20261209000001_open_owner_access.sql), asking Supabase for the owner's id.
 * A session from an earlier sign-in still works as before. The magic-link form
 * only appears if the owner lookup fails, e.g. before that migration is applied.
 */
const PENDING = new PendingAdapter();

export function CloudGate({ children }: { children: React.ReactNode }) {
  const supabase = getSupabaseBrowser();
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [ownerId, setOwnerId] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    void supabase.auth.getSession().then(async ({ data }) => {
      if (!alive) return;
      setSession(data.session);
      if (data.session) return;
      const { data: id, error } = await supabase.rpc("owner_id");
      if (alive) setOwnerId(!error && typeof id === "string" ? id : null);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, [supabase]);

  const userId = session?.user.id ?? (session === null ? ownerId : undefined) ?? undefined;
  const adapter = useMemo(() => (userId ? new SupabaseAdapter(supabase, userId) : null), [supabase, userId]);

  // Still resolving (server render, first paint, owner lookup): render the app
  // itself in its loading state, so the shell and skeletons paint instantly.
  if (session === undefined || (session === null && ownerId === undefined)) {
    return (
      <StoreProvider key="pending" adapter={PENDING}>
        {children}
      </StoreProvider>
    );
  }
  if (!adapter) return <SignIn />;
  return (
    <StoreProvider key={userId} adapter={adapter}>
      {children}
    </StoreProvider>
  );
}

function SignIn() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const urlError = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("auth_error") : null;

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    setError(null);
    const next = window.location.pathname + window.location.search;
    const { error: err } = await getSupabaseBrowser().auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
    if (err) {
      setError(err.message);
      setState("error");
    } else setState("sent");
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-bg px-4">
      <div className="w-full max-w-sm rounded-xl border border-border bg-surface p-6 shadow-card">
        <div className="mb-6 flex items-center gap-2.5">
          <LogoMark className="h-9 w-auto" />
          <div>
            <h1 className="font-semibold">כניסה ל-SRC.HUB</h1>
            <p className="text-sm text-text-3">קישור כניסה יישלח למייל — בלי סיסמה.</p>
          </div>
        </div>
        {state === "sent" ? (
          <div role="status" className="flex flex-col items-center gap-2 py-4 text-center">
            <Mail className="size-8 text-accent-text" aria-hidden />
            <p className="font-medium">קישור כניסה נשלח למייל</p>
            <p className="text-sm text-text-3">
              שלחנו קישור כניסה ל-<span className="ltr">{email}</span>. אפשר לסגור את הלשונית הזו.
            </p>
            <Button variant="link" onClick={() => setState("idle")}>
              שלח שוב
            </Button>
          </div>
        ) : (
          <form onSubmit={send} className="flex flex-col gap-4">
            <Field label="אימייל" htmlFor="login-email">
              <Input id="login-email" type="email" dir="ltr" autoComplete="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            {(error || urlError) && (
              <p role="alert" className="text-sm text-danger">
                {error ?? "הקישור פג תוקף או כבר נוצל — שלח קישור חדש."}
              </p>
            )}
            <Button type="submit" variant="primary" disabled={state === "sending" || !email.trim()}>
              {state === "sending" && <Loader2 className="animate-spin" aria-hidden />}
              שלח קישור כניסה
            </Button>
          </form>
        )}
      </div>
    </main>
  );
}
