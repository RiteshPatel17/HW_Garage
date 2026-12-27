import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { takeQuota, USED_UP } from "@/lib/quota";
import { findModelPhoto, findReleasePhoto, toToyNumber } from "@/lib/catalog";

// GET /api/catalog/photo?name=Mod%20Rod&toy=JKY33 -> { photo } from the Hot Wheels wiki (null if nothing fits).
// The toy number finds that exact release, so the colour is right; without one, any photo of the model.
export async function GET(request: Request) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });

  const params = new URL(request.url).searchParams;
  const toy = toToyNumber(params.get("toy")?.slice(0, 20) ?? "");
  const name = params.get("name")?.trim().slice(0, 120);
  if (!name) return NextResponse.json({ error: "Type the car's name first." }, { status: 400 });

  const quota = await takeQuota(supabase, "lookup");
  if (quota === "used_up") return NextResponse.json({ error: USED_UP }, { status: 429 });

  try {
    const photo = (toy && (await findReleasePhoto(toy, name))) || (await findModelPhoto(name));
    return NextResponse.json({ photo }, { headers: { "Cache-Control": "private, max-age=3600" } });
  } catch (error) {
    console.error("catalog photo:", error);
    return NextResponse.json({ error: "The Hot Wheels wiki didn't respond. Please try again." }, { status: 502 });
  }
}
