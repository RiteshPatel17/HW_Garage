"use server";

// Community chat and the admin panel (supabase/migrations/014_community.sql).
// The database checks everything again, also that you're an admin.
import { revalidatePath } from "next/cache";
import { call, INVALID, type Result } from "@/lib/call";
import { blockUser } from "@/app/(app)/friends/actions";
import { isUuid } from "@/lib/cars";
import { MAX_POST } from "@/lib/chat-types";

const SCRIPT = "014_community.sql";
const ERRORS: Record<string, string> = {
  rules: "Agree to the rules first.",
  muted: "You can't post right now.",
  invalid: `Write something first, up to ${MAX_POST} characters.`,
  link: "Links aren't allowed here.",
  personal: "Keep emails and phone numbers private. Everyone can read this.",
  rude: "Please say that without the rude words.",
  repeat: "You just said that.",
  limit: "You're doing that a lot. Wait a bit, then try again.",
  gone: "That message is already gone.",
  self: "That's your own message. You can delete it.",
  already: "You already reported this message.",
  reviewed: "We already checked this message and it can stay. You can block them instead.",
};

export const postMessage = async (body: string) => call("community_post", { body: String(body ?? "") }, SCRIPT, ERRORS);
export const agreeToRules = async () => call("community_agree", {}, SCRIPT);
export const deletePost = async (id: string) => (isUuid(String(id)) ? call("community_delete", { message: id }, SCRIPT) : INVALID);

// block: who to block as well, also when you had already reported it
export async function reportPost(id: string, reason: string, block?: string): Promise<Result> {
  if (!isUuid(String(id))) return INVALID;
  const r = await call("community_report", { message: id, reason: String(reason) }, SCRIPT, { ...ERRORS, invalid: "Pick what's wrong first." });
  return block && (r.ok || r.error === ERRORS.already) ? blockUser(block) : r;
}

async function admin(fn: string, id: string, args: Record<string, unknown>): Promise<Result> {
  if (!isUuid(String(id))) return INVALID;
  const r = await call(fn, args, SCRIPT);
  if (r.ok) revalidatePath("/", "layout"); // the panel and its count
  return r;
}
export const reviewPost = async (id: string, keep: boolean) => admin("admin_message", id, { message: id, keep: keep === true });
export const closeReport = async (id: string) => admin("admin_close_report", id, { report: id });
// days: 0 for good, null to let them post again
export const mutePerson = async (id: string, days: number | null) => admin("admin_mute", id, { who: id, days });
