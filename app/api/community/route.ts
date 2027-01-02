import { chatResponse, getCommunity } from "@/lib/chat";

// GET /api/community -> the newest community messages, for whoever is signed in
export const GET = (request: Request) => chatResponse(request, getCommunity);
