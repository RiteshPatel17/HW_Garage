import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

// Sign-in check on every page (security headers are in next.config.ts)
export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    // Run on everything except static files and images
    "/((?!_next/static|_next/image|favicon.ico|apple-icon|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
