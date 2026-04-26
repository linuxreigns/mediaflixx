import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseConfigStatus } from "@/lib/supabase/config";

type CookieToSet = {
  name: string;
  value: string;
  options?: Parameters<NextResponse["cookies"]["set"]>[2];
};

export async function updateSession(request: NextRequest) {
  const status = getSupabaseConfigStatus();

  if (!status.isConfigured) {
    return NextResponse.next({
      request,
    });
  }

  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    status.url!,
    status.anonKey!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: CookieToSet[]) {
          cookiesToSet.forEach(({ name, value }: CookieToSet) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }: CookieToSet) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  let user = null;

  try {
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();

    user = authUser;
  } catch {
    return supabaseResponse;
  }

  // Protected routes (solo secciones de consumo de contenido)
  if (
    (request.nextUrl.pathname.startsWith("/browse") ||
      request.nextUrl.pathname.startsWith("/watch")) &&
    !user
  ) {
    const url = request.nextUrl.clone();
    // El proyecto actualmente usa selección de perfiles como puerta de entrada.
    url.pathname = "/profiles";
    return NextResponse.redirect(url);
  }

  // Redirect authenticated users away from auth pages
  if (request.nextUrl.pathname.startsWith("/auth/") && user) {
    const url = request.nextUrl.clone();
    url.pathname = "/profiles";
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}
