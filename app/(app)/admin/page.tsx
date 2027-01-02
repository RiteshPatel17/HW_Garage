import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { PersonButtons, PostButtons, UnmuteButton } from "@/components/admin";
import { PageHeader } from "@/components/ui";
import { getOverview } from "@/lib/admin";
import { REPORT_REASONS } from "@/lib/safety";

export const metadata: Metadata = { title: "Admin" };

const STATE = { shown: "Still visible", hidden: "Hidden after 3 reports", kept: "Kept", gone: "Already deleted" };
const day = (at: string) => new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const people = (n: number) => `${n} ${n === 1 ? "person" : "people"}`;

// For everyone else this page doesn't exist
export default async function AdminPage() {
  const data = await getOverview();
  if (!data) notFound();
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Admin" subtitle="Reports from the community and about people. Nobody is told who reported them." />
      <div className="space-y-8">
        <Section title="Reported messages" count={data.messages.length} empty="No reported messages.">
          {data.messages.map((m) => (
            <li key={m.id} className="card p-4 sm:p-5">
              <p className="text-sm text-muted">
                <strong className="text-fg">@{m.username}</strong> · {STATE[m.state]} · {people(m.reports)}: {m.reasons.map((r) => REPORT_REASONS[r]).join(", ")}
              </p>
              <blockquote className="mt-2 whitespace-pre-wrap rounded-xl bg-raised px-3 py-2 [overflow-wrap:anywhere]">{m.body}</blockquote>
              <PostButtons id={m.id} user={m.user_id} muted={m.muted} gone={m.state === "gone"} />
            </li>
          ))}
        </Section>

        <Section title="Reported people" count={data.people.length} empty="No reported people.">
          {data.people.map((p) => {
            const said = [
              ...(p.seen.chat ?? []).map((x) => ({ at: x.at, text: [x.text, x.car && `[car: ${x.car}]`].filter(Boolean).join(" ") })),
              ...(p.seen.messages ?? []).map((x) => ({ at: x.at, text: `With a trade: ${x.text}` })),
              ...(p.seen.requests ?? []).map((x) => ({ at: x.at, text: `Asking for: ${[x.name, x.note].filter(Boolean).join(" - ")}` })),
            ].sort((a, b) => b.at.localeCompare(a.at));
            return (
              <li key={p.id} className="card p-4 sm:p-5">
                <p className="text-sm text-muted">
                  <strong className="text-fg">@{p.username}</strong>
                  {p.seen.username !== p.username && ` (was @${p.seen.username})`} · {REPORT_REASONS[p.reason]} · {day(p.at)} · open reports from {people(p.reporters)}
                </p>
                {p.details && <p className="mt-2 whitespace-pre-wrap [overflow-wrap:anywhere]">{p.details}</p>}
                {said.length > 0 && (
                  <details className="mt-3 rounded-xl bg-raised px-3 py-2">
                    <summary className="cursor-pointer text-sm font-medium">What they sent the reporter · {said.length}</summary>
                    <ul className="mt-2 max-h-80 space-y-1.5 overflow-y-auto text-sm">
                      {said.map((x, i) => (
                        <li key={i} className="whitespace-pre-wrap [overflow-wrap:anywhere]">
                          <span className="text-subtle">{day(x.at)}</span> {x.text}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
                <p className="mt-3 text-xs text-subtle [overflow-wrap:anywhere]">To ban them from the app, search this in Supabase under Authentication: {p.user_id}</p>
                <PersonButtons id={p.id} user={p.user_id} muted={p.muted} />
              </li>
            );
          })}
        </Section>

        <Section title="Muted" count={data.muted.length} empty="Nobody is muted.">
          {data.muted.map((m) => (
            <li key={m.user_id} className="card p-4 sm:p-5">
              <p className="text-sm text-muted">
                <strong className="text-fg">@{m.username}</strong> · {m.until ? `until ${day(m.until)}` : "for good"}
              </p>
              <UnmuteButton user={m.user_id} />
            </li>
          ))}
        </Section>
      </div>
    </div>
  );
}

function Section({ title, count, empty, children }: { title: string; count: number; empty: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-3 font-semibold">
        {title} <span className="text-subtle">· {count}</span>
      </h2>
      {count ? <ul className="space-y-3">{children}</ul> : <p className="text-sm text-muted">{empty}</p>}
    </section>
  );
}
