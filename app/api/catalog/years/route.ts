import { NextResponse } from "next/server";
import { availableYears } from "@/lib/catalog";
import { findLine } from "@/lib/catalog-lines";

// Open to visitors too, so they can browse before signing up.
// GET /api/catalog/years?line=car-culture -> years the wiki has a list for, newest first
export async function GET(request: Request) {
  const line = findLine(new URL(request.url).searchParams.get("line"));
  if (!line) return NextResponse.json({ error: "Unknown line." }, { status: 400 });

  try {
    const years = await availableYears(line);
    return NextResponse.json({ years }, { headers: { "Cache-Control": "private, max-age=3600" } });
  } catch (error) {
    console.error("catalog years:", line.id, error);
    return NextResponse.json({ error: "The Hot Wheels wiki didn't respond. Please try again." }, { status: 502 });
  }
}
