# 🏁 Hot Wheels Garage

Track your Hot Wheels collection, manage inventory and get ready to sell, from your phone or desktop.

Find any car from the Hot Wheels Wiki catalog, add it with one tap, and keep quantity, condition, prices and notes for every car. Dark by default, with a light mode.

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-38BDF8?logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Auth_%26_Postgres-3FCF8E?logo=supabase&logoColor=white)

---

## ✨ Features

**Collection**
- 🔍 **Catalog lookup**: pick a line (Mainline, Car Culture, Boulevard, Pop Culture, Team Transport, Fast & Furious, RLC…), a year and a case or series. Photos, toy numbers and details fill in for you.
- ⚡ **Quick add**: the catalog is a wall of cards. Tap **Add** on as many as you like without leaving the page; adding the same car again counts one more.
- 🏆 **TH / STH first**: Treasure Hunts and Super Treasure Hunts sit at the top of each mainline year, with case letters (A, B, C…).
- 📸 **Photos**: from the wiki, from your camera, or found on the wiki by name.
- 📊 **Charts**: the dashboard shows what you added over time, by type and by series, in cars or money.
- 📦 **Inventory**: quantity, condition (carded, loose, damaged card), purchase price and notes.
- 💰 **Selling**: mark cars for sale or sold, with asking and sold prices.
- ❤️ **Wishlist**: every car you're hunting is an empty peg with a ghost of its photo. Tap the heart on a car in Add car to hunt for it, and Found it to fill its card in. Shows which friends have it, with priorities.
- 📈 **eBay price log**: open a car's sold or listed prices on eBay and log what you saw, by date. Live listings show in the app with optional eBay keys.
- 🤝 **Friends**: add collectors by username and see what they share: cars for trade or sale, and their wishlist.
- 🔁 **Trades**: offer your cars for a friend's. They accept, decline or counter; once you've met up and both tapped Done, the cars change garages. Wishlist matches show who has what you want.
- 🙋 **Car requests**: ask your friends for a car. Whoever has it offers theirs, you pick what to give, and it becomes a normal trade.
- 💬 **Chat**: private messages between friends, with cars from your garage attached. Delete what you sent for both of you.
- 🌍 **Community**: one room for everyone. Links, contact details and slurs are refused, three reports hide a message, and blocking works here too.
- 🛡️ **Admin panel**: handle reports, remove messages and mute people. Only for accounts added with `supabase/make-admin.sql`.

**Settings**
- 💱 **Currency per user**: USD, CAD, INR, EUR, GBP and more.
- 🏷️ **Default prices per series**, filled in when you add a car (e.g. Mainline $2, Car Culture $8).

**Also**
- 👋 **For newcomers**: a landing page that shows every feature, a guided tour of the real pages, and a Get started checklist for the first two weeks.
- 📰 **News**: the latest Hot Wheels news from collector sites.
- 🌗 **Dark / light mode** with an animated switch, skeleton loading screens, and a sliding background pattern.
- 📱 **Works on phone and desktop**, and respects "reduce motion".

## 🧰 Tech stack

| Part | Used |
|---|---|
| Framework | [Next.js 16](https://nextjs.org) (App Router, Server Actions) |
| UI | React 19, Tailwind CSS 4 |
| Auth and database | [Supabase](https://supabase.com): Google sign-in, Postgres with Row Level Security, Storage for photos |
| Car data | [Hot Wheels Wiki](https://hotwheels.fandom.com) (CC BY-SA), case letters from [164custom](https://164custom.com) |
| Hosting | [Vercel](https://vercel.com) |

## 🚀 Run it on your computer

**You need:** [Node.js](https://nodejs.org) 20 or newer, and a free [Supabase](https://supabase.com) project.

1. **Install packages**
   ```bash
   npm install
   ```

2. **Add your keys.** Copy `.env.example` to `.env.local` and fill in the two values from Supabase (Project Settings → API):
   ```bash
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```
   > ⚠️ Use the **publishable** key only. Never put the secret key in this app, and never commit `.env.local`.

3. **Set up the database.** In Supabase → SQL Editor, run:
   - `supabase/schema.sql` (tables, security rules, photo storage)
   - `supabase/migrations/002_profile_currency.sql` (currency and default prices)
   - `supabase/migrations/003_account_deletion.sql` (delete account, photo upload limits)
   - `supabase/migrations/004_case_letter.sql` to `015_wishlist.sql`, in order (cases, usernames, friends, sharing, car values, trades, security limits, block and report, car requests, chat, community, wishlist photos). In 010, put in your own Supabase project id
   - To get the admin panel, put your username in `supabase/make-admin.sql` and run it

4. **Turn on Google sign-in.** In Supabase → Authentication → Sign In / Providers → Google, add your Google OAuth client.

5. **Start it**
   ```bash
   npm run dev
   ```
   Then open <http://localhost:3000>.

## 🗂️ Project structure

```
app/
  page.tsx            Landing page (sign in)
  (app)/              Signed-in pages: dashboard, collection, wishlist, news, profile, cars
  (app)/actions.ts    Server actions: save, quick add, quantity, settings
  api/catalog/        Catalog, years and photo lookups (wiki)
  auth/               Google sign-in callback and sign out
components/           UI: car form, catalog picker, navbar, skeletons…
lib/                  Data helpers: catalog parsing, prices, news, Supabase clients
supabase/             Database schema and migrations
```

## 🔒 Privacy and security

- Each user sees **only their own** cars, wishlist and photos. This is enforced in the database with Row Level Security, not only in the app.
- Uploaded photos go to a folder that belongs to the signed-in user.
- Server actions check who is signed in and validate every field.

## 🙏 Credits

- Car names, details and photos: [Hot Wheels Wiki](https://hotwheels.fandom.com), licensed CC BY-SA.
- Case letters: [164custom.com](https://164custom.com).
- News: Orange Track Diecast, Diecast Society and Google News feeds.

Hot Wheels is a trademark of Mattel, Inc. This is an unofficial fan project and is not affiliated with or endorsed by Mattel.
