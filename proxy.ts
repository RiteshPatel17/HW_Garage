import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

// Security headers on every response
const SECURITY_HEADERS: Record<string, string> = {
  // No framing (clickjacking), no MIME sniffing, private referrers
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(self), microphone=(), geolocation=(), payment=()",
  // HTTPS only for two years (browsers ignore this on http://localhost)
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains",
  // Keep other sites' windows from reaching into ours
  "Cross-Origin-Opener-Policy": "same-origin",
  // A Content Security Policy that blocks plugins, <base> hijacking, framing and forms posting to other sites.
  // (Scripts aren't restricted here: Next.js needs nonces for that, which would turn off static pages.)
  "Content-Security-Policy": "base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'",
};

export async function proxy(request: NextRequest) {
  const response = await updateSession(request);
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    response.headers.set(key, value);
  }
  return response;
}

export const config = {
  matcher: [
    // Run on everything except static files and images
    "/((?!_next/static|_next/image|favicon.ico|apple-icon|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
