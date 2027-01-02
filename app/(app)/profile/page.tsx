import { Suspense } from "react";
import { getNavUser } from "@/lib/user";
import { ThemePicker } from "@/components/theme";
import { Avatar, PageHeader, SignOutButton } from "@/components/ui";
import { AccountSkeleton, Bar } from "@/components/skeletons";
import { CurrencyPicker } from "@/components/currency-picker";
import { SharingForm } from "@/components/sharing-form";
import { getSharing } from "@/lib/sharing-data";
import { DefaultPricesForm } from "@/components/default-prices-form";
import { AccountData } from "@/components/account-data";
import Link from "next/link";
import { getCurrency, getSettings } from "@/lib/currency";
import { IdentityForm } from "@/components/identity-form";
import { USERNAME_CHANGE_DAYS } from "@/lib/username";

export default function ProfilePage() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Profile" />
      <div className="space-y-4">
        <Suspense fallback={<AccountSkeleton />}>
          <Account />
        </Suspense>

        <section id="sharing" className="card scroll-mt-20 p-4 sm:p-6">
          <h2 className="font-semibold">Share with friends</h2>
          <p className="mt-1 text-sm text-muted">
            Only people you&apos;ve accepted as friends. They never see what you paid, your notes or cars you&apos;ve sold.
          </p>
          <Suspense fallback={<Bar className="mt-4 h-40 w-full rounded-xl" />}>
            <Sharing />
          </Suspense>
        </section>

        <section className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <h2 className="font-semibold">Appearance</h2>
            <p className="mt-1 text-sm text-muted">Choose how the app looks on this device.</p>
          </div>
          <ThemePicker />
        </section>

        <section className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <h2 className="font-semibold">Currency</h2>
            <p className="mt-1 text-sm text-muted">Used for every price. Saved prices keep their numbers and aren&apos;t converted.</p>
          </div>
          <Suspense fallback={<Bar className="h-11 w-full sm:w-64" />}>
            <Currency />
          </Suspense>
        </section>

        <section className="card p-4 sm:p-6">
          <h2 className="font-semibold">Default prices</h2>
          <p className="mt-1 text-sm text-muted">
            Filled in as the purchase price when you add a car, including with one tap. Pick a series and set what it costs in
            store. THs and STHs use the Mainline price.
          </p>
          <Suspense fallback={<Bar className="mt-4 h-32 w-full rounded-xl" />}>
            <Prices />
          </Suspense>
        </section>

        <section className="card p-4 sm:p-6">
          <h2 className="font-semibold">Your data</h2>
          <p className="mt-1 text-sm text-muted">
            Your collection is private unless you share it with friends. Read how it&apos;s handled in the{" "}
            <Link href="/privacy" className="text-accent underline underline-offset-4">
              Privacy Policy
            </Link>
            .
          </p>
          <div className="mt-4">
            <AccountData />
          </div>
        </section>

        <section className="card flex items-center justify-between gap-4 p-4 sm:p-6">
          <div>
            <h2 className="font-semibold">Sign out</h2>
            <p className="mt-1 text-sm text-muted">You can sign back in any time with Google.</p>
          </div>
          <SignOutButton className="btn btn-ghost" />
        </section>
      </div>
    </div>
  );
}

async function Account() {
  const user = await getNavUser();
  const changeAfter = user?.usernameChangedAt
    ? new Date(new Date(user.usernameChangedAt).getTime() + USERNAME_CHANGE_DAYS * 86_400_000).toISOString()
    : null;
  return (
    <section className="card p-4 sm:p-6">
      <div className="flex items-center gap-4">
        <Avatar user={user} size={56} />
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold">{user?.username ? `@${user.username}` : user?.name}</p>
          {user?.username && user.name && <p className="truncate text-sm text-muted">{user.name}</p>}
          <p className="truncate text-sm text-subtle">{user?.email} · only you can see this</p>
        </div>
      </div>
      {user && !user.needsUsername && user.username && (
        <details className="group mt-4 border-t border-line pt-4">
          <summary className="cursor-pointer list-none text-sm font-medium text-accent">
            <span className="group-open:hidden">Change username or avatar</span>
            <span className="hidden group-open:inline">Close</span>
          </summary>
          <div className="mt-4">
            <IdentityForm
              mode="profile"
              username={user.username}
              avatar={user.avatar}
              googlePhoto={user.avatarUrl}
              changeAfter={changeAfter}
            />
          </div>
        </details>
      )}
    </section>
  );
}

async function Sharing() {
  return <SharingForm initial={await getSharing()} />;
}

async function Currency() {
  return <CurrencyPicker current={await getCurrency()} />;
}

async function Prices() {
  const { prices, currency } = await getSettings();
  return <DefaultPricesForm prices={prices} currency={currency} />;
}
