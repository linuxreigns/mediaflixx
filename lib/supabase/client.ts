import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { getSupabaseConfigStatus } from "@/lib/supabase/config";

export function createClient() {
  const status = getSupabaseConfigStatus();

  if (!status.isConfigured) {
    throw new Error(status.message);
  }

  return createSupabaseClient(status.url!, status.anonKey!, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      lock: async (_name, _timeout, fn) => await fn(),
    },
  });
}
