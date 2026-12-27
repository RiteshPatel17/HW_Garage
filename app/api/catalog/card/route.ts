import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { takeQuota, USED_UP } from "@/lib/quota";
import { findByCardText } from "@/lib/catalog";

// The first match of the day reads many wiki lists; after that they come from the cache
export const maxDuration = 60;

// POST /api/catalog/card { text } -> cars matching the text read off the front of a card
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });

  const body = (await request.json().catch(() => null)) as { text?: unknown } | null;
  const text = typeof body?.text === "string" ? body.text.slice(0, 2000) : "";
  if (!/[A-Za-z]{3}|\d+\s*\/\s*\d+/.test(text))
    return NextResponse.json({ error: "Couldn't read any text on that card." }, { status: 400 });

  const quota = await takeQuota(supabase, "lookup");
  if (quota === "used_up") return NextResponse.json({ error: USED_UP }, { status: 429 });

  try {
    return NextResponse.json({ cars: await findByCardText(text) });
  } catch (error) {
    console.error("catalog card match:", error);
    return NextResponse.json({ error: "The Hot Wheels wiki didn't respond. Please try again." }, { status: 502 });
  }
}
