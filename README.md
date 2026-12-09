# FaithTech LA portal

One home for FaithTech LA events: a public page for each event, sign in and sign up, the files and pages ("artifacts") that go with each event, and an admin area for organizers.

## What's in it

| Page | What it shows | Who sees it |
| --- | --- | --- |
| `/` | Community home: upcoming and past events, the Create Cycle, ways to plug in, leaders | Everyone |
| `/events/<slug>` | One event: date, venue, register button, agenda, artifacts | Everyone (admin-only files hidden) |
| `/login` | Sign in with Google or email, and create an account | Everyone |
| `/hub` | The attendee hub (see below) | Anyone signed in |
| `/[org]/admin/leads` | Everyone ticked as Lead, with their titles | Organization team |
| `/c/<code>` | Someone's contact card, opened from their QR code | Everyone (only the fields they chose to share) |

### The attendee hub

After signing in, people land in `/hub`, which works like the DevFest LA attendee hub. A sidebar switches between events and pages:

- **Overview**: announcements, a pre-event checklist, the event card and quick links
- **Agenda** and **My Schedule**: every session, with Add to Schedule (saved to your account)
- **Event Experience**: Registration, Getting here (map, transit, parking), Food & drinks (meal preferences), Perks, On the day
- **Community**: My contacts (saved from people's QR codes, downloadable as a vCard) and Community groups
- **My profile**: photo, contact details, sharing switches and your share QR code
- **Hub Guide**: video guides and FAQs
- **Admin Panel**: publish or schedule announcements, and give people roles (volunteer, speaker, organizer, admin)

What each event's hub shows (sessions, parking, perks and so on) lives in [`lib/hub.ts`](lib/hub.ts). Events without an entry there still get a basic hub.

## Organizations and events (in the browser)

Any signed-in person can **start an organization** at `/manage/new` (it asks whether it's a nonprofit, and if so, for donate links). The front page (`/`) explains Community Hub and offers Log in and Set up your organization. Each organization manages everything in its admin at `/{org}/admin` (for example `/ftla/admin`), which has a left sidebar like the attendee hub. Open an event from the Events list to reach its details, Planning and Attendees report. **Homepage** in the admin builds the organization's page from sections (banner, upcoming events, text, cards, links, team, donate, custom HTML) that can be added, hidden, removed and reordered. Old `/manage/{org}` links forward. Each organization's public page is `/{org}` and its events are `/{org}/events/{event}` (for example `/ftla/events/devfest-la-2026`). Old `/o/...` and `/events/...` links forward to the new ones.

- **Events**: add, edit, publish, delete. Deleting moves an event to **Recently deleted** (bottom of the Events page), where it can be restored or deleted forever. **Use as a template** copies an event (and its planning lists) to a new date.
- **Event types**: like post types in WordPress. Each type picks the sections its events get: location, parking, registration, agenda, speakers, food, hackathon, perks, on the day, announcements, activity forms (sign-up form links) and connect cards (QR contact cards). The **Social** type is the light one, for dinners and parties: just announcements, activity forms and connect cards.
- **Planning** (team only, per event): to-do list, budget, venues, date options, promotion plan, shopping list, volunteers, partners and outreach. Admins choose which of these each event uses.
- **Look and feel**: everyone picks a preset theme and accent color. The Custom branding add-on unlocks any colors, a font, a logo and extra CSS.
- **Add-ons** (paid extras, switched on by a site admin until billing is connected): Participant hub, Luma and webhooks, Reporting, Custom branding.

Members can opt in to the **member directory** (`/hub/directory`) from My profile, and are found by skills and interests.

FaithTech LA's built-in events start in [`lib/events.ts`](lib/events.ts). The first time someone on the team opens `/manage/ftla`, they are copied into the database, and from then on they are ordinary events you can edit or remove in the browser. **Restore built-in events** on that page brings back any you removed.

## The stack, in plain words

- **Next.js** (React) builds the pages. Code in `app/` maps straight to URLs.
- **Vercel** hosts it for free at `something.vercel.app`, and redeploys every time a pull request is merged into `main`.
- **Supabase** handles accounts (Google sign in, or email and password). Free plan.
- **Luma**'s API supplies guest numbers. Optional.

The site works without Supabase or Luma keys. Sign in and guest numbers just show a "not set up yet" note until the keys are added.

## One-time setup

### 1. Put it online with Vercel (about 5 minutes)

1. Go to [vercel.com](https://vercel.com) and sign up with GitHub.
2. Click **Add New → Project**, pick `ftla-portal`, and click **Deploy**. Leave the settings as they are.
3. You get a link like `common-hub.vercel.app`. From now on, merging a pull request updates it.

### 2. Turn on sign in with Supabase (about 10 minutes)

1. Go to [supabase.com](https://supabase.com), sign up, and create a new project (any name, free plan).
2. In the project, open **Project Settings → API** and copy the **Project URL** and the **anon public** key.
3. Open **Authentication → URL Configuration**. Set **Site URL** to your Vercel link (for example `https://common-hub.vercel.app`) and add `https://common-hub.vercel.app/auth/confirm` under **Redirect URLs**.
4. In Vercel, open your project → **Settings → Environment Variables** and add:
   - `NEXT_PUBLIC_SUPABASE_URL` = the Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = the anon key
   - `PLATFORM_OWNER_EMAILS` = the site admin (platform) account's email. It runs the site from `/ch-admin` and belongs to no community.
     (`ADMIN_EMAILS` is no longer used to pick the site admin.)
5. In Vercel, go to **Deployments**, open the menu on the latest one, and click **Redeploy**.

### 3. Turn on "Continue with Google" (about 10 minutes)

Do step 2 first. Google needs to know your Supabase project before it will let people sign in through it.

**In Supabase:**
1. Open **Authentication → Sign In / Providers → Google** and switch it on.
2. Copy the **Callback URL** shown there. It looks like `https://<your-project>.supabase.co/auth/v1/callback`. Leave this tab open.

**In Google Cloud** ([console.cloud.google.com](https://console.cloud.google.com)), signed in with any Google account:
1. Create a project (top bar → project picker → **New project**, name it `FaithTech LA portal`).
2. Open **APIs & Services → OAuth consent screen** (Google may call it **Google Auth Platform → Branding**). Fill in the app name `FaithTech LA`, your email as support and developer contact, and choose **External** as the audience. Save.
3. Open **Clients** (or **Credentials → Create credentials → OAuth client ID**). Pick **Web application**.
   - Under **Authorized JavaScript origins**, add `https://common-hub.vercel.app`.
   - Under **Authorized redirect URIs**, paste the Supabase **Callback URL** from above.
   - Click **Create** and copy the **Client ID** and **Client secret**.
4. If the consent screen says **Testing**, click **Publish app** so anyone can sign in, not only listed test users.

**Back in Supabase:** paste the Client ID and Client secret into the Google provider and click **Save**.

That's it, with no redeploy needed. The **Continue with Google** button on `/login` now works. The site admin is the email in `PLATFORM_OWNER_EMAILS`. Community admins are set on each community's Members page.

### 4. Create the hub's database tables (about 3 minutes)

The hub saves schedules, profiles, contacts, announcements and roles in Supabase. Do this once:

1. Open [`supabase/schema.sql`](supabase/schema.sql) and change `you@example.com` near the bottom to the email you sign in with. That makes you an admin.
2. In Supabase, open **SQL Editor**, click **New query**, paste the whole file and click **Run**.
3. Sign out of the portal and back in. You'll see the Admin Panel in the hub sidebar, and **Manage events** at the top. You're the owner of the FaithTech LA organization.

Running it again later is safe. To make someone else an admin, tick their Admin box in the Admin Panel.

### 5. Optional: live guest numbers from Luma

Luma gives out API keys only on calendars with **Luma Plus**. If you have it:

1. In Luma, open the calendar → **Settings → Developer** and create an API key.
2. Add `LUMA_API_KEY` in Vercel's Environment Variables, then redeploy.

### 6. Install as an app, and push notifications

The site installs as an app (Install, or Share → Add to Home Screen on iPhone). Signed-in people see an Install banner.
Notifications: each person turns them on per device under **My Settings → Notifications**. When an admin posts an
announcement with **Show now**, it goes to that event's registered attendees and team as a phone or computer banner.

1. Run `supabase/updates/2026-12-push-notifications.sql` in the Supabase SQL Editor.
2. In Vercel → **Settings → Environment Variables**, add `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT`
   (copy them from your `.env.local`; make new ones with `npx web-push generate-vapid-keys`). Then redeploy.
3. Keep the same keys: changing them makes every device turn notifications on again.

Files: `public/sw.js` (shows notifications), `app/manifest.ts`, `public/icons/`, `components/InstallBanner.tsx`,
`components/NotificationsPanel.tsx`, `app/hub/push-actions.ts`, `lib/push.ts`.

### 7. Community Prayers and notifications

**Community Prayers** in the hub has two tabs. **My Requests**: share a request (with or without your name), read the prayers
people send you (only you can), thank them (with or without your name) and mark a request as an answered prayer. **Prayer Requests**:
other members' requests with who prayed (names only); tap Send My Prayers and add a prayer only the requester reads.
The **bell** at the top lists notifications: someone prayed for you, a prayer you prayed for was answered ("Your prayers for a
<Community> member: <Name> has been marked as answered."), and thank-you notes. They also go out as push notifications.

1. Run `supabase/updates/2026-12-prayer-bank.sql`, then `supabase/updates/2026-12-notifications.sql`, in the Supabase SQL Editor.

Files: `app/hub/prayer/`, `app/hub/notifications/`, `app/hub/prayer-actions.ts`, `components/hub/PrayButton.tsx`, `components/Bell.tsx`, `lib/prayer.ts`.

### 8. Leaders, leaders' email domain and deleting users

- **Meet our leaders** (the Team section on a community's homepage) lists the members ticked as Lead on the
  Members page, with their titles from the Leads page and their profile photos. Nobody types names by hand.
- **Leaders' email domain** (Community Settings, or when starting a community): with one set, like `faithtech.com`,
  only members signed in with that kind of email can be ticked as Lead and shown as leaders.
- **Site admin** at `/ch-admin` (site admins only; not linked anywhere, type the address). The platform account belongs to no
  community and has no member hub. It lists every community (counts only), starts a community and hands it to its leader's
  account, gives a community an admin, deletes a community, finds and deletes users, and sets its own password under **My sign-in**.
  Only a community's own admins and leads manage the community.

1. Run `supabase/updates/2026-12-leaders-and-users.sql` in the Supabase SQL Editor.
2. Run `supabase/updates/2026-12-platform-admin.sql`.
3. Give the platform account the admin role with the two lines at the end of that file, using its email.

## Running it on your own computer (optional)

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev                  # open http://localhost:3000
```

Your computer uses the same Supabase project as the live site, so there's no local database. For Google sign in to come back to your computer, add `http://localhost:3000/auth/confirm` under Supabase → Authentication → URL Configuration → Redirect URLs.

## Planned next

- Post-event retros and admin reports over time
- Online payment (Stripe) for add-ons
