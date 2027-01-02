// Private chat between friends (migrations/013_chat.sql) and community chat (014_community.sql)
import { cache } from "react";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ask } from "@/lib/ask";
import type { ChatPage, CommunityPage } from "@/lib/chat-types";

// closed: not friends (any more), or nobody by that name. setup: the migration isn't run yet
type Problem = "closed" | "setup" | "error";

async function load<P>(fn: string, args: Record<string, unknown>): Promise<P | Problem> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(fn, args);
  if (error) {
    console.error(`${fn}:`, error.message);
    return error.code === "PGRST202" ? "setup" : "error";
  }
  return (data as P | null) ?? "closed";
}

export const getChat = (username: string, before: string | null = null) => load<ChatPage>("chat_with", { name: username, before });
export const getCommunity = (before: string | null = null) => load<CommunityPage>("community_page", { before });

const STATUS = { closed: 404, setup: 503, error: 502 };

// Answers a browser looking for new messages; ?before=<time> asks for earlier ones
export async function chatResponse(request: Request, get: (before: string | null) => Promise<ChatPage | Problem>) {
  const before = new URL(request.url).searchParams.get("before");
  if (before && Number.isNaN(Date.parse(before))) return NextResponse.json({ error: "Unknown time." }, { status: 400 });
  const page = await get(before);
  const headers = { "Cache-Control": "private, no-store" };
  return typeof page === "string" ? NextResponse.json({ error: page }, { status: STATUS[page], headers }) : NextResponse.json(page, { headers });
}

// {username: unread messages}. null when chat isn't set up yet or can't be loaded: the app hides it
export const getUnread = cache(() => ask<Record<string, number>>("chat_unread"));
