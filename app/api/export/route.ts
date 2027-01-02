import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getSettings } from "@/lib/currency";

// GET /api/export -> everything the signed-in user has added, as a JSON file (Profile -> Download my data)
export async function GET() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });

  // Row Level Security already limits these to the user's own rows; the filter makes it explicit
  const [cars, wishlist, values, trades, requests, messages, community, blocks, profile, settings] = await Promise.all([
    supabase.from("cars").select("*").eq("user_id", auth.user.id).order("created_at"),
    supabase.from("wishlist").select("*").eq("user_id", auth.user.id).order("created_at"),
    supabase.from("car_values").select("car_id, value, noted_on").eq("user_id", auth.user.id).order("noted_on"),
    supabase.rpc("my_trades"),
    supabase.rpc("my_requests"),
    supabase.rpc("my_messages"),
    supabase.rpc("my_community"),
    supabase.rpc("my_blocks"),
    supabase.from("profiles").select("*").eq("id", auth.user.id).maybeSingle(),
    getSettings(),
  ]);
  if (cars.error || wishlist.error) {
    console.error("export:", cars.error?.message ?? wishlist.error?.message);
    return NextResponse.json({ error: "Couldn't export right now. Please try again." }, { status: 500 });
  }

  const body = {
    exported_at: new Date().toISOString(),
    account: {
      email: auth.user.email,
      name: profile.data?.display_name ?? null,
      username: profile.data?.username ?? null,
      avatar: profile.data?.avatar ?? null,
      joined: profile.data?.created_at ?? null,
    },
    settings,
    cars: cars.data,
    wishlist: wishlist.data,
    car_values: values.data ?? [], // empty until migration 008 is run
    trades: trades.data ?? [], // open ones and the last 20 finished; empty until migration 009 is run
    car_requests: requests.data?.mine ?? [], // cars you're asking friends for; empty until migration 012 is run
    messages_sent: messages.data ?? [], // empty until migration 013 is run
    community_messages: community.data ?? [], // empty until migration 014 is run
    blocked: (blocks.data as { username: string; since: string }[] | null)?.map((b) => ({ username: b.username, since: b.since })) ?? [],
  };
  const day = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="hot-wheels-garage-${day}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}
