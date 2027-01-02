// The admin panel's data (migrations/014_community.sql). The database gives nothing to anyone else.
import { ask } from "@/lib/ask";
import type { ReportReason } from "@/lib/safety";

type Reported = { id: string; user_id: string; username: string | null; at: string; muted: boolean };
type ReportedPost = Reported & { body: string; reports: number; reasons: ReportReason[]; state: "shown" | "hidden" | "kept" | "gone" };
type ReportedPerson = Reported & {
  reason: ReportReason;
  details: string | null;
  reporters: number;
  // How they looked when they were reported; older reports have fewer of these
  seen: {
    username: string;
    messages?: { at: string; text: string }[];
    chat?: { at: string; text: string | null; car: string | null }[];
    requests?: { at: string; name: string; note: string | null }[];
  };
};
type Overview = {
  messages: ReportedPost[];
  people: ReportedPerson[];
  muted: { user_id: string; username: string | null; until: string | null }[];
};

// null: not an admin
export const getAdminWaiting = () => ask<number>("admin_waiting");
export const getOverview = () => ask<Overview>("admin_overview");
