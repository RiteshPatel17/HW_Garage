import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { fetchLineYear, FIRST_YEAR, latestYear } from "@/lib/catalog";
import { findLine } from "@/lib/catalog-lines";

// GET /api/catalog/2024?line=car-culture -> every car of that line and year (default line: mainline)
export async function GET(request: Request, ctx: RouteContext<"/api/catalog/[year]">) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });

  const year = Number((await ctx.params).year);
  if (!Number.isInteger(year) || year < FIRST_YEAR || year > latestYear()) {
    return NextResponse.json({ error: "Unknown year." }, { status: 400 });
  }

  const line = findLine(new URL(request.url).searchParams.get("line") ?? "mainline");
  if (!line) return NextResponse.json({ error: "Unknown line." }, { status: 400 });

  try {
    const cars = await fetchLineYear(line, year);
    return NextResponse.json({ cars }, { headers: { "Cache-Control": "private, max-age=3600" } });
  } catch (error) {
    console.error("catalog:", line.id, year, error);
    return NextResponse.json({ error: "The Hot Wheels wiki didn't respond. Please try again." }, { status: 502 });
  }
}
