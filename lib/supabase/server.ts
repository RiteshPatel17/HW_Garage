import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
 
// Supabase client for use in server components, route handlers and server actions
export async function createClient() {
  const cookieStore = await cookies();
 
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookieOptions: { secure: process.env.NODE_ENV === "production" }, // only sent over HTTPS
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            for (const cookie of cookiesToSet) {
              cookieStore.set(cookie.name, cookie.value, cookie.options);
            }
          } catch {
            // Called from a Server Component: the proxy refreshes the session instead
          }
        },
      },
    }
  );
}
