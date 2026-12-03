"use client";

import { getSupabaseBrowser } from "@/lib/supabase/browser";

export interface CaptureToken {
  id: string;
  name: string;
  token_prefix: string;
  created_at: string;
  last_used_at: string | null;
}

function base64url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function sha256Hex(text: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Creates a personal capture token. Only its sha256 hash is stored; the plain
 * token is returned once so the user can paste it into a Shortcut.
 */
export async function createCaptureToken(name: string): Promise<string> {
  const token = `aih_${base64url(crypto.getRandomValues(new Uint8Array(32)))}`;
  const { error } = await getSupabaseBrowser()
    .from("api_tokens")
    .insert({ name: name.slice(0, 80), token_hash: await sha256Hex(token), token_prefix: token.slice(0, 8) });
  if (error) throw new Error(error.message);
  return token;
}

export async function listCaptureTokens(): Promise<CaptureToken[]> {
  const { data, error } = await getSupabaseBrowser()
    .from("api_tokens")
    .select("id,name,token_prefix,created_at,last_used_at")
    .is("revoked_at", null)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function revokeCaptureToken(id: string) {
  const { error } = await getSupabaseBrowser().from("api_tokens").update({ revoked_at: new Date().toISOString() }).eq("id", id);
  if (error) throw new Error(error.message);
}
