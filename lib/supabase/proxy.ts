import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { GUEST_HEADER, guestCanOpen } from "@/lib/guest-pages";
 
// Runs on every request: refreshes the login session and protects private pages
export async function updateSession(request: NextRequest) {
  request.headers.delete(GUEST_HEADER); // only this file may set it
  let response = NextResponse.next({ request });
 
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookieOptions: { secure: process.env.NODE_ENV === "production" }, // only sent over HTTPS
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
 
  if (!user && !isPublicPage) {
    // Not signed in: a few pages open with a sample garage, the rest go back to the landing page
    if (!guestCanOpen(path)) {
      const url = request.nextUrl.clone();
      url.pathname = "/";
      url.search = "";
      return NextResponse.redirect(url);
    }
    request.headers.set(GUEST_HEADER, "1");
    const guest = NextResponse.next({ request });
    for (const cookie of response.cookies.getAll()) guest.cookies.set(cookie);
    return guest;
  }
 
  // Already signed in and on the landing page -> go to the dashboard
  if (user && path === "/") {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    return NextResponse.redirect(url);
  }
 
  return response;
}
