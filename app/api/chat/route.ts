import { NextResponse } from "next/server";
import { getFriendsBadge } from "@/lib/friends";

// GET /api/chat -> {waiting: friend requests + unread messages}, for the count in the menu.
// Signed-out visitors never get here (lib/supabase/proxy.ts).
export async function GET() {
  return NextResponse.json({ waiting: await getFriendsBadge() }, { headers: { "Cache-Control": "private, no-store" } });
}
