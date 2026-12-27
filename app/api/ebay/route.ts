import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { takeQuota, USED_UP } from "@/lib/quota";
import { getCar } from "@/lib/data";
import { getCurrency } from "@/lib/currency";
import { ebayReady, findListings } from "@/lib/ebay";

// GET /api/ebay?car=<id> -> what one of your own cars is listed for on eBay right now
export async function GET(request: Request) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  if (!ebayReady()) return NextResponse.json({ error: "eBay prices aren't set up." }, { status: 503 });

  const car = await getCar(new URL(request.url).searchParams.get("car") ?? "");
  if (!car) return NextResponse.json({ error: "Car not found." }, { status: 404 });
  const quota = await takeQuota(supabase, "ebay");
  if (quota === "used_up") return NextResponse.json({ error: USED_UP }, { status: 429 });

  try {
    return NextResponse.json(await findListings(car, await getCurrency()), { headers: { "Cache-Control": "private, max-age=600" } });
  } catch (error) {
    console.error("ebay:", error);
    return NextResponse.json({ error: "eBay didn't respond. Please try again." }, { status: 502 });
  }
}
