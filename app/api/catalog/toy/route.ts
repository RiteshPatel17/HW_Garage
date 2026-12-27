import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { takeQuota, USED_UP } from "@/lib/quota";
import { findByToyNumber, toToyNumber } from "@/lib/catalog";

// GET /api/catalog/toy?code=HRW33 -> the release(s) with that toy number, from any year or line
export async function GET(request: Request) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });

  const code = toToyNumber(new URL(request.url).searchParams.get("code") ?? "");
  if (!code) return NextResponse.json({ error: "That doesn't look like a toy number (like HRW33)." }, { status: 400 });

  const quota = await takeQuota(supabase, "lookup");
  if (quota === "used_up") return NextResponse.json({ error: USED_UP }, { status: 429 });

  try {
    const cars = await findByToyNumber(code);
    return NextResponse.json({ code, cars }, { headers: { "Cache-Control": "private, max-age=3600" } });
  } catch (error) {
    console.error("catalog toy lookup:", code, error);
    return NextResponse.json({ error: "The Hot Wheels wiki didn't respond. Please try again." }, { status: 502 });
  }
}
