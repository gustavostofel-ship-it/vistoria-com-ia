import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const BUCKET = "inspections";

let client: SupabaseClient | null = null;

/** Cliente com service role. Usar SOMENTE no servidor (rotas /api). */
export function db(): SupabaseClient {
  if (!client) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error("Defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no .env.local");
    client = createClient(url, key, { auth: { persistSession: false } });
  }
  return client;
}
