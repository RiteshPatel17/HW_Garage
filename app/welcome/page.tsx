import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getNavUser } from "@/lib/user";
import { usernameIdeas } from "@/lib/username";
import { Logo } from "@/components/ui";
import { IdentityForm } from "@/components/identity-form";

export const metadata: Metadata = { title: "Pick your username" };

// First sign-in: pick a unique @username and a car avatar before entering the app
export default async function WelcomePage() {
  const user = await getNavUser();
  if (!user) redirect("/");
  if (!user.needsUsername) redirect("/dashboard");

  return (
    <main id="main" className="mx-auto w-full max-w-xl flex-1 px-4 py-8 sm:py-14">
      <Logo />
      <div className="anim-rise mt-8">
        <h1 className="font-display text-3xl font-bold leading-none sm:text-4xl">Set up your garage</h1>
        <p className="mt-2 text-muted">
          Pick a username so other collectors can find you, and a car to show next to it.
        </p>
        <section className="card mt-6 p-4 sm:p-6">
          <IdentityForm mode="welcome" username={null} avatar={null} googlePhoto={user.avatarUrl} ideas={usernameIdeas(user.name)} />
        </section>
      </div>
    </main>
  );
}
