import { chatResponse, getChat } from "@/lib/chat";

// GET /api/chat/ben -> the newest messages with a friend.
// The database only answers for the signed-in user's own friends.
export async function GET(request: Request, ctx: RouteContext<"/api/chat/[username]">) {
  const { username } = await ctx.params;
  return chatResponse(request, (before) => getChat(username, before));
}
