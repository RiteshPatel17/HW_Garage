import { NextResponse } from "next/server";
import { getChat } from "@/lib/chat";

const STATUS = { closed: 404, setup: 503, error: 502 } as const;

// GET /api/chat/ben -> the newest messages with a friend; ?before=<time> for earlier ones.
// The database only answers for the signed-in user's own friends.
export async function GET(request: Request, ctx: RouteContext<"/api/chat/[username]">) {
  const before = new URL(request.url).searchParams.get("before");
  if (before && Number.isNaN(Date.parse(before))) return NextResponse.json({ error: "Unknown time." }, { status: 400 });
  const chat = await getChat((await ctx.params).username, before);
  const headers = { "Cache-Control": "private, no-store" };
  if (typeof chat === "string") return NextResponse.json({ error: chat }, { status: STATUS[chat], headers });
  return NextResponse.json(chat, { headers });
}
