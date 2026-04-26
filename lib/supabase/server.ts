import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabaseConfigStatus } from "@/lib/supabase/config";

export async function createClient() {
  const status = getSupabaseConfigStatus();

  if (!status.isConfigured) {
    throw new Error(status.message);
  }

  const cookieStore = await cookies();

  return createServerClient(
    status.url!,
    status.anonKey!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // The "setAll" method was called from a Server Component.
            // This can be ignored if you have proxy refreshing user sessions.
          }
        },
      },
    },
  );
}
