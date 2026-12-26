// Visitors who haven't signed in can look around: they see the sample garage in lib/demo.ts.
// The proxy knows whether someone is signed in and marks a visitor's request with a header
// (and removes it from everyone else's), so pages don't have to ask Supabase again.
import { cache } from "react";
import { headers } from "next/headers";
import { GUEST_HEADER } from "./guest-pages";

export const isGuest = cache(async () => (await headers()).get(GUEST_HEADER) === "1");
