import { createClient as createSupabaseClient } from '@supabase/supabase-js';

// SERVICE-ROLE client. Used ONLY in server-side API routes for the public
// review page (anonymous visitors never touch the DB directly).
// Bypasses RLS — so every route that uses it MUST validate input and rate-limit.
// NEVER import this into a client component.
export function createServiceClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );
}
