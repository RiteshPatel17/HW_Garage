import type { Metadata } from "next";
import Link from "next/link";
import { H2, LegalPage } from "@/components/legal";
import { CONTACT_URL, MIN_AGE, SITE_NAME } from "@/lib/site";

export const metadata: Metadata = { title: `Privacy Policy · ${SITE_NAME}` };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy">
      <p>
        {SITE_NAME} is a free, personal tool for tracking a Hot Wheels collection. This page explains, in plain words, what
        we collect, why, and how you stay in control. We don&apos;t sell your data, show ads or track you across sites.
      </p>

      <H2>What we collect</H2>
      <ul className="list-disc space-y-1.5 pl-5">
        <li>
          <strong className="text-fg">From your Google account</strong>, when you sign in: your name, email address and
          profile picture. We never see your Google password.
        </li>
        <li>
          <strong className="text-fg">What you add</strong>: cars, wishlist items, prices, notes, photos you upload, messages to
          friends, and your settings (currency and default prices).
        </li>
        <li>
          <strong className="text-fg">Your username and avatar</strong>: the @username and car avatar you pick. These are
          how other collectors will find and recognise you, so treat them as public. Your email is never shown to anyone else.
          Friends you&apos;ve accepted also see your name from Google, and your Google photo if you don&apos;t pick a car avatar. Nobody else does. People can find you by typing your exact username, or
          when you post in the community. There&apos;s no list or search of users.
        </li>
        <li>
          <strong className="text-fg">Basic technical logs</strong> kept by our hosting provider (such as IP address and the
          page requested) to run the service and stop abuse.
        </li>
      </ul>
      <p>We don&apos;t collect payment details, location, contacts or anything else we don&apos;t need.</p>

      <p>
        You can look around with sample cars without an account. Until you sign up, we only keep the basic logs listed
        above.
      </p>

      <H2>How we use it</H2>
      <p>
        Only to run the app for you: to sign you in, save and show your collection, and keep the service secure (we count card scans and lookups per day to stop abuse). Your
        collection and wishlist are private unless you turn on sharing in your Profile. Then only friends you&apos;ve accepted
        can see what you chose: cars for trade or sale (with your asking price), your wishlist, or the cars in your
        collection, including their photos. They never see what you paid, your notes or cars you&apos;ve sold. You can turn
        sharing off at any time. This is enforced by the database itself, not only by the app.
      </p>

      <H2>Trades</H2>
      <p>
        When you send a friend a trade offer, they see the cars you offer (name, details, condition and photo) and your
        message, even if you don&apos;t share your collection. They never see what you paid or your notes. Offers are kept
        for both of you until one of you deletes their account. When a trade is done, the cars and their photos move to the
        other person&apos;s garage.
      </p>

      <H2>Asking for a car</H2>
      <p>
        When you ask for a car, all the friends you&apos;ve accepted see its name, series, year and your note for 30 days,
        or until you remove it. If you offer a car for a friend&apos;s request, that friend sees its name, details,
        condition and photo, even if you don&apos;t share your collection. They never see what you paid or your notes.
      </p>

      <H2>Chat</H2>
      <p>
        You can chat with friends you&apos;ve accepted. In the app, only the two of you can read a chat. Messages aren&apos;t
        end-to-end encrypted: like everything else here they&apos;re stored in our database, which the person who runs the
        app could technically open. They only look at messages that are part of a report, or when the law or keeping the
        service safe requires it. If you send a car, your friend sees its name, details, condition and photo, even if you
        don&apos;t share your collection, never what you paid or your notes.
      </p>
      <p>
        Messages stay until you delete them. Deleting one you sent removes it for both of you, and Profile → Delete my
        messages removes everything you ever sent. If you stop being friends, or one of you blocks the other, the chat closes
        for both but isn&apos;t deleted: it&apos;s back if you become friends again. If either of you deletes their account, the whole
        chat is deleted. We remember which messages you&apos;ve read to show you a count, and never tell the sender.
      </p>

      <H2>Community</H2>
      <p>
        Everyone who&apos;s signed in can read what you post in the community, with your username and car avatar. They
        don&apos;t see your name, email or Google photo, unless you become friends. Don&apos;t post anything private. Messages are checked automatically
        in our own database for links, emails, phone numbers and slurs. They show for 90 days and are then deleted, or
        sooner if you delete them. We remember that you agreed to the community rules, and if you were stopped from posting.
      </p>
      <p>
        If you report a community message, we keep your report and a copy of the message, even if its writer deletes it.
        When three people report a message it&apos;s hidden until we&apos;ve checked it. Once we&apos;ve dealt with a report, it&apos;s
        deleted after 90 days.
      </p>

      <H2>Blocking and reporting</H2>
      <p>
        If you block someone, only you can see that. If you report someone, we keep your report, their username, name and
        avatar at that moment, the last messages they sent you (up to 50 from chat and 10 from trade offers), and, if you were
        friends, the cars they were asking for. Messages in a report stay in it even if they&apos;re deleted from the chat. Only the person who runs the app can read it,
        to decide what to do. We don&apos;t tell the other person who reported them. If you delete your account, your
        reports stay but no longer say they came from you. If the reported person deletes theirs, reports about them are
        deleted. Reports aren&apos;t part of Download my data: contact us if you want a copy of yours.
      </p>

      <H2>Photos you upload</H2>
      <p>
        Before a photo leaves your phone or computer, we make a clean copy without its hidden details, such as where and when
        it was taken. Uploaded photos are stored in a folder that only your account can add to, change or delete. To keep the app fast,
        photos are served from a web link: anyone who has the exact link to a photo can open it, but links are random and
        aren&apos;t listed anywhere. When you remove a car or change its photo, the old photo is deleted
        unless it&apos;s part of a trade. Don&apos;t upload photos with personal information in them.
      </p>

      <H2>Scanning a card</H2>
      <p>
        When you scan a card, a smaller copy of the photo is sent to our server and read by Anthropic&apos;s Claude AI to
        find the car&apos;s name, series and numbers (or the toy number on the back). The photo is used only for that
        one read: we don&apos;t save it, and Anthropic doesn&apos;t use it to train its models. Only take photos of the
        card, not of people or anything private.
      </p>

      <H2>eBay prices</H2>
      <p>
        When you check eBay prices for a car, our server sends eBay only the car&apos;s name, year and toy number, never
        who you are. We don&apos;t save eBay&apos;s listings. Links to eBay open eBay&apos;s own site, where its privacy
        policy applies. The value you save for a car is private and never shown to friends.
      </p>

      <H2>Cookies and local storage</H2>
      <p>We only use what the app needs to work. There are no advertising or analytics cookies, so there&apos;s no cookie banner.</p>
      <ul className="list-disc space-y-1.5 pl-5">
        <li>
          <strong className="text-fg">Sign-in cookies</strong> (Supabase): keep you signed in. Essential.
        </li>
        <li>
          <strong className="text-fg">Theme</strong> (your browser&apos;s local storage): remembers dark or light mode.
        </li>
        <li>
          <strong className="text-fg">Small choices</strong> (local storage): remembers that you&apos;ve seen the quick tour, and what you folded or hid on the dashboard.
        </li>
        <li>
          <strong className="text-fg">The car you were adding</strong> (session storage): if you tap Add before signing up, we
          keep that car in your browser while you sign in, then remove it.
        </li>
        <li>
          <strong className="text-fg">Intro animation flag</strong> (session storage): removed as soon as it&apos;s used.
        </li>
      </ul>

      <H2>Services we rely on</H2>
      <ul className="list-disc space-y-1.5 pl-5">
        <li><strong className="text-fg">Supabase</strong>: sign-in, database and photo storage.</li>
        <li><strong className="text-fg">Vercel</strong>: hosting.</li>
        <li><strong className="text-fg">Anthropic</strong>: reads card photos when you scan a card.</li>
        <li><strong className="text-fg">Google</strong>: sign-in only.</li>
      </ul>
      <p>
        Car details and photos come from the Hot Wheels Wiki, case letters from 164custom and news from public news feeds.
        Our server fetches those, and looks up car names to find photos; your personal data is never sent to them. Images on the News page load from the
        publishers&apos; websites, which can see your IP address, like any website you visit.
      </p>

      <H2>Your choices and rights</H2>
      <ul className="list-disc space-y-1.5 pl-5">
        <li>
          <strong className="text-fg">See and correct</strong> your data any time in the app.
        </li>
        <li>
          <strong className="text-fg">Download</strong> everything you&apos;ve added: Profile → Download my data.
        </li>
        <li>
          <strong className="text-fg">Delete your account</strong>: Profile → Delete account. This permanently removes your
          account, cars, wishlist, settings, uploaded photos and messages.
        </li>
      </ul>

      <H2>Children</H2>
      <p>
        You must be {MIN_AGE} or older to create an account. If you&apos;re younger, ask a parent or guardian to use the app
        with you on their account. If you think a child under {MIN_AGE} has signed up, contact us and we&apos;ll delete the
        account.
      </p>

      <H2>Security</H2>
      <p>
        All traffic is encrypted (HTTPS), data is stored by Supabase with encryption at rest, every change is checked on the
        server, and each account can only reach its own data. No system is perfect, so please keep your Google account
        secure.
      </p>

      <H2>Changes and contact</H2>
      <p>
        If this policy changes, we&apos;ll update the date at the top. Questions or requests:{" "}
        <a href={CONTACT_URL} target="_blank" rel="noreferrer" className="text-accent underline underline-offset-4">
          open an issue on GitHub
        </a>
        . See also the <Link href="/terms" className="text-accent underline underline-offset-4">Terms of Service</Link>.
      </p>
    </LegalPage>
  );
}
