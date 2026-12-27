// Blocking and reporting people (supabase/migrations/011_block_report.sql). Used by the menu and the server.
export const REPORT_REASONS = {
  rude: "Rude or threatening",
  scam: "Scam, or a trade gone wrong",
  spam: "Spam",
  name: "Offensive username",
  underage: "Under 13",
  other: "Something else",
} as const;
export type ReportReason = keyof typeof REPORT_REASONS;
export const isReportReason = (v: unknown): v is ReportReason => typeof v === "string" && Object.hasOwn(REPORT_REASONS, v);
export const MAX_REPORT_DETAILS = 500; // also enforced in the database
