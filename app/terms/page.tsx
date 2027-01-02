import type { Metadata } from "next";
import Link from "next/link";
import { H2, LegalPage } from "@/components/legal";
import { CONTACT_URL, MIN_AGE, SITE_NAME } from "@/lib/site";

export const metadata: Metadata = { title: `Terms of Service · ${SITE_NAME}` };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service">
      <p>By signing in to {SITE_NAME}, you agree to these terms. They&apos;re short and in plain words.</p>

      <H2>The service</H2>
      <p>
        {SITE_NAME} is a free tool for tracking your own Hot Wheels collection, wishlist and sales. It&apos;s an unofficial
        fan project. Hot Wheels is a trademark of Mattel, Inc., and this app isn&apos;t affiliated with or endorsed by
        Mattel.
      </p>

      <H2>Free, with no hidden fees</H2>
      <p>
        The app is free. There are no payments, subscriptions or in-app purchases, so there&apos;s nothing to refund. If
        that ever changes, we&apos;ll show prices clearly before anything is charged and update these terms.
      </p>

      <H2>Who can use it</H2>
      <p>
        You must be {MIN_AGE} or older and use your own Google account. Keep your account secure; you&apos;re responsible
        for what happens under it.
      </p>

      <H2>Your content</H2>
      <p>
        Everything you add (cars, notes, photos, messages) stays yours. You give us permission only to store it and show it
        to you, to the friends you share it with or send it to, and to everyone signed in when you post in the community, so the app works. Only upload photos you took or have the right to use, and nothing illegal, hateful or containing
        other people&apos;s personal information.
      </p>

      <H2>Car data, photos and prices</H2>
      <p>
        Car details and photos come from the community-run Hot Wheels Wiki (CC BY-SA licence), case letters from 164custom,
        and news from public feeds. They may be incomplete or wrong. Default prices are rough shelf-price estimates, not
        quotes or valuations. Check before buying or selling.
      </p>

      <H2>Trades and meetups</H2>
      <p>
        The app only helps you agree on a swap. Trades are between you and the other person: we don&apos;t check people or
        cars, handle money, or settle disputes. Meet somewhere public, check the cars first, and bring a parent or guardian
        if you&apos;re under 18.
      </p>

      <H2>Fair use</H2>
      <p>
        Don&apos;t try to access other people&apos;s data, overload the service, scrape it, or get around its security.
        Don&apos;t harass, threaten, scam or spam people in chat or anywhere else, ask anyone for private details or pictures,
        or use an offensive username. You can block or report anyone who
        does. We may remove messages, stop someone from posting, or suspend accounts that break these rules. Other people&apos;s
        messages are their own words, not ours, and we can&apos;t check them all before they appear.
      </p>

      <H2>No warranty</H2>
      <p>
        The app is provided &ldquo;as is&rdquo;, without guarantees that it will always be available or error-free. As far as
        the law allows, we aren&apos;t liable for lost data or decisions made using it, so keep your own copy of anything
        important (Profile → Download my data).
      </p>

      <H2>Ending</H2>
      <p>
        You can delete your account at any time from your Profile. We may change or stop the service; if we do, we&apos;ll
        give notice in the app where we can, so you can download your data first.
      </p>

      <H2>Changes and contact</H2>
      <p>
        We&apos;ll update the date at the top when these terms change. Questions:{" "}
        <a href={CONTACT_URL} target="_blank" rel="noreferrer" className="text-accent underline underline-offset-4">
          open an issue on GitHub
        </a>
        . See also the <Link href="/privacy" className="text-accent underline underline-offset-4">Privacy Policy</Link>.
      </p>
    </LegalPage>
  );
}
