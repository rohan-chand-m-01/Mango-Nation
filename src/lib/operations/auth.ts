import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

export function connection() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url && !key && !process.env.SUPABASE_SERVICE_ROLE_KEY) return null;
  if (!url || !key) throw new Error("The Supabase URL and public key must be configured together.");
  return { url, key };
}

export async function sessionClient() {
  const config = connection();
  if (!config) return null;
  const jar = await cookies();
  return createServerClient(config.url, config.key, { cookies: {
    getAll: () => jar.getAll(),
    setAll: (entries) => {
      try { for (const { name, value, options } of entries) jar.set(name, value, options); }
      catch { /* Server Components read cookies. The session refresh proxy persists them. */ }
    },
  } });
}

export function serviceClient() {
  const config = connection();
  if (!config) return null;
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw new Error("The Supabase service credential is required for this operation.");
  return createClient(config.url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function getIdentity() {
  const db = await sessionClient();
  if (!db) return null;
  const { data: { user } } = await db.auth.getUser();
  if (!user) return null;
  const { data: assurance } = await db.auth.mfa.getAuthenticatorAssuranceLevel();
  const { data, error } = await db.from("roles").select("role").eq("user_id", user.id);
  if (error) throw new Error("Unable to read account permissions.");
  return { id: user.id, email: user.email || "", roles: (data ?? []).map((r) => String(r.role)), aal: assurance?.currentLevel ?? null };
}
