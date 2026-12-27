import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { takeQuota, USED_UP } from "@/lib/quota";
import { findByCardRead, findByToyNumber } from "@/lib/catalog";
import { cardReaderReady, readCardPhoto, type CardRead } from "@/lib/card-vision";

export const maxDuration = 60;

// A phone photo shrunk on the device to ~1500 px is well under this
const MAX_BASE64 = 3_000_000;

// POST /api/catalog/card-photo { image: base64 JPEG } -> { cars, sure, read }
// The photo is read by Claude and then dropped: nothing is saved.
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  // Not set up (e.g. local dev without a key): the app falls back to reading the card on the phone
  if (!cardReaderReady()) return NextResponse.json({ error: "Card reader isn't set up." }, { status: 503 });

  const body = (await request.json().catch(() => null)) as { image?: unknown } | null;
  const image = typeof body?.image === "string" ? body.image.replace(/^data:image\/jpeg;base64,/, "") : "";
  if (!image || image.length > MAX_BASE64 || !/^[A-Za-z0-9+/=]+$/.test(image))
    return NextResponse.json({ error: "That photo couldn't be sent. Please try again." }, { status: 400 });

  const quota = await takeQuota(supabase, "card_scan");
  if (quota === "off") return NextResponse.json({ error: "Card reader isn't set up." }, { status: 503 }); // it costs money: no count, no scan
  if (quota === "used_up") return NextResponse.json({ error: USED_UP }, { status: 429 });

  let read: CardRead;
  try {
    read = await readCardPhoto(image);
  } catch (error) {
    console.error("card reader:", error);
    return NextResponse.json({ error: "Couldn't read that photo right now. Please try again." }, { status: 502 });
  }

  try {
    if (read.toyCode) {
      const cars = await findByToyNumber(read.toyCode);
      if (cars.length) return NextResponse.json({ cars, sure: cars.length === 1, read });
    }
    const { cars, sure } = await findByCardRead(read.cars);
    return NextResponse.json({ cars, sure, read });
  } catch (error) {
    console.error("card match:", error);
    return NextResponse.json({ error: "The Hot Wheels wiki didn't respond. Please try again.", read }, { status: 502 });
  }
}
