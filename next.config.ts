import type { NextConfig } from "next";
import { version as tesseract } from "tesseract.js/package.json";
import { version as tesseractCore } from "tesseract.js-core/package.json";

const supabase = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://invalid.local").origin;
const dev = process.env.NODE_ENV === "development";

// Reading a card on the phone loads Tesseract from this host: exactly these packages, nothing else on it
const cdn = "https://cdn.jsdelivr.net/npm";
const reader = [`${cdn}/tesseract.js@v${tesseract}/`, `${cdn}/tesseract.js-core@v${tesseractCore}/`];

// What a page may load and where it may send data. Even if someone managed to slip code into a page,
// the browser wouldn't let it send anything to a site that isn't listed here.
// ('unsafe-inline' scripts: Next.js needs them unless every page is built per visit.)
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob: ${reader.join(" ")}${dev ? " 'unsafe-eval'" : ""}`,
  "worker-src 'self' blob:",
  `connect-src 'self' ${supabase} ${reader.join(" ")} ${cdn}/@tesseract.js-data/${dev ? " ws:" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https:${dev ? " http://localhost:*" : ""}`, // news pictures come from many publishers
  "font-src 'self'",
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const headers = {
  "Content-Security-Policy": csp,
  // No framing (clickjacking), no MIME sniffing, private referrers
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(self), microphone=(), geolocation=(), payment=()",
  // HTTPS only for two years (browsers ignore this on http://localhost)
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains",
  // Keep other sites' windows from reaching into ours
  "Cross-Origin-Opener-Policy": "same-origin",
};

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Security headers on every response, files included
  headers: async () => [{ source: "/:path*", headers: Object.entries(headers).map(([key, value]) => ({ key, value })) }],
};

export default nextConfig;
