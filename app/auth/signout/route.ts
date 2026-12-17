import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// POST /auth/signout -> ends the session and returns to the landing page
export async function POST(request: Request) {
  const { origin } = new URL(request.url);

  // Only accept sign-out from our own pages (stops other sites logging you out)
  const from = request.headers.get("origin");
  if (from && from !== origin) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  const supabase = await createClient();
  await supabase.auth.signOut();
  return NextResponse.redirect(`${origin}/`, { status: 303 });
}
