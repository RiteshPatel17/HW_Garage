import type { Metadata } from "next";
import { Community } from "@/components/community";
import { getCommunity } from "@/lib/chat";

export const metadata: Metadata = { title: "Community" };

export default async function CommunityRoom() {
  const page = await getCommunity();
  if (typeof page !== "string") return (
      <div data-tour="community">
        <Community start={page} />
      </div>
    );
  return (
    <p className="card mx-auto max-w-2xl p-4 text-sm text-muted sm:p-6">
      {page === "setup" ? (
        <>
          Community chat isn&apos;t set up in the database yet. Run <code>supabase/migrations/014_community.sql</code> in Supabase.
        </>
      ) : (
        "Couldn't open the community right now. Please try again."
      )}
    </p>
  );
}
