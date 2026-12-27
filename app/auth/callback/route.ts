import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
 
// Google redirects here after sign-in with a one-time code
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
 
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}/dashboard`);
    }
    console.error("auth callback:", error.code, error.message);
  } else {
    console.error("auth callback: no code", searchParams.get("error_code") ?? searchParams.get("error"));
  }
 
  return NextResponse.redirect(`${origin}/?error=auth`);
}
