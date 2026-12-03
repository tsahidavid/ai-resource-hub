/**
 * Public runtime configuration. Only NEXT_PUBLIC_* values may be read here —
 * this module is imported by client code. Server secrets live in lib/server/env.ts.
 */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** When false the app runs in local mode (browser storage only). */
export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export const APP_NAME = "i link u – AI Resource Hub";
export const APP_SHORT_NAME = "AI Hub";
