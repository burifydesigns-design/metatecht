import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });
  const path = request.nextUrl.pathname;
  const protectedPath = path.startsWith("/app") || path.startsWith("/admin");
  const authPath = path.startsWith("/login") || path.startsWith("/register");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    if (protectedPath || authPath) {
      return new NextResponse("Authentication service is not configured.", {
        status: 503,
        headers: { "Cache-Control": "private, no-store" },
      });
    }
    return supabaseResponse;
  }

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options),
        );
        Object.entries(headers ?? {}).forEach(([name, value]) =>
          supabaseResponse.headers.set(name, value),
        );
      },
    },
  });

  // Verify the JWT claims without an extra Auth network request.
  let isAuthenticated = false;
  try {
    const { data: claimsData, error } = await supabase.auth.getClaims();
    if (error) throw error;
    isAuthenticated = Boolean(claimsData?.claims?.sub);
  } catch {
    if (protectedPath || authPath) {
      return new NextResponse("Authentication service is temporarily unavailable.", {
        status: 503,
        headers: { "Cache-Control": "private, no-store" },
      });
    }
    return supabaseResponse;
  }

  if (!isAuthenticated && protectedPath) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/login";
    redirectUrl.searchParams.set("next", path);
    const response = NextResponse.redirect(redirectUrl);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  }

  if (isAuthenticated && authPath) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/app";
    const response = NextResponse.redirect(redirectUrl);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  }

  if (protectedPath) {
    supabaseResponse.headers.set("Cache-Control", "private, no-store");
  }
  return supabaseResponse;
}
