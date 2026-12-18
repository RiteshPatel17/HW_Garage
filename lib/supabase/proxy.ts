import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
 
// Runs on every request: refreshes the login session and protects private pages
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
 
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const cookie of cookiesToSet) {
            request.cookies.set(cookie.name, cookie.value);
          }
          response = NextResponse.next({ request });
          for (const cookie of cookiesToSet) {
            response.cookies.set(cookie.name, cookie.value, cookie.options);
          }
        },
      },
    }
  );
 
  const { data } = await supabase.auth.getUser();
  const user = data.user;
 
  const path = request.nextUrl.pathname;
  const isPublicPage = path === "/" || path.startsWith("/auth") || path === "/privacy" || path === "/terms";
 
  // Not signed in and opening a private page -> back to the landing page
  if (!user && !isPublicPage) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }
 
  // Already signed in and on the landing page -> go to the dashboard
  if (user && path === "/") {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    return NextResponse.redirect(url);
  }
 
  return response;
}
