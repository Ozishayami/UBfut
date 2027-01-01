# UBfut

Football at the University of Benin: fixtures, live scores, tables, news, teams and registered players. Built with Next.js and Postgres.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
```

Without a database the site runs on a made-up sample season and says so in a banner.

## Connect a database

Any Postgres works (Supabase, Neon).

```bash
cp .env.example .env.local   # fill in DATABASE_URL
npm run db:setup             # create the tables
npm run db:seed              # optional: load the sample season
npm run db:staff -- you@example.com Your Name   # staff account; prints a password
```

The sample banner goes away once `DATABASE_URL` is set, so don't seed a database the public site uses.

## Deploy on Vercel

Import the repository, add `DATABASE_URL` (the pooled connection string) and deploy.

Best XI votes are paid for with Paystack. Add `PAYSTACK_SECRET_KEY`, and in the Paystack dashboard set the webhook URL to `https://<your site>/api/paystack`. Until the key is set, voting can't be opened.

Match reminders are notifications sent to people's browsers. They need three settings and a timer:

- `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`: run `npx web-push generate-vapid-keys` once and keep them. Changing them drops everyone's reminders.
- `CRON_SECRET`: any long random text.
- Something that requests `https://<your site>/api/reminders` every 10 minutes with the header `Authorization: Bearer <CRON_SECRET>`. Vercel Cron does this on plans that allow it that often; otherwise use Supabase Cron or a similar scheduler.

On iPhones, notifications only work once the site is added to the home screen.

## How it fits together

- `db/schema.sql`: tables. Scores are never stored; they are counted from `match_events`.
- `lib/data.ts`: loads the season from Postgres or the sample.
- `app/route.ts`: opens the site on Matches when there is one live or to play, otherwise on News.
- `lib/days.ts`: what each Matches tab lists, day by day.
- `lib/schedule.ts`: how long matches last and who has the pitch when. There is one pitch, so friendlies and tournament matches share one calendar and can't overlap.
- `lib/bookings.ts`, `app/actions.ts`: booking and postponement requests. Anyone can ask; staff decide. A confirmed booking becomes a friendly in `matches`.
- `lib/best-xi.ts`, `lib/elections.ts`, `lib/paystack.ts`: the Seasonal Best XI, 33 nominees and paid votes. An order is saved before paying and counts only once Paystack itself confirms the amount. Payments made after voting closes are listed for staff to refund.
- `lib/share.tsx`: the pictures shown when a link is shared, one for the site and one for each match.
- `lib/notices.ts`, `lib/push.ts`: who hears about which match and when. Each run works out what is due, so a missed run catches up and nothing is sent twice.
- `lib/device.ts`: people have no accounts, so their history follows the phone they used.
- `lib/faculties.ts`: the faculties and departments a new database starts with.
- `lib/tournaments.ts`: the cups that are always listed. Each session of a cup is a row in `competitions`.
- `lib/lineups.ts`: formations, pitch positions, who is on the pitch.
- `lib/football.ts`: scores, match clock, standings, form, top scorers.
- `components/intro.tsx`: opening animation, played once per tab. Its words are at the top.
- `app/`: pages. Live pages refresh every 20 seconds.

## Players and team cards

1. A player registers at `/join` with a code sent to their email. They stay private until called up. No matric or phone number is asked for.
2. The DOS makes a card for each of their teams in a tournament and sends the coach its link (`/card/…`). A coach has no account.
3. The coach picks a squad and starting 11 from registered players, adding anyone who hasn't registered, and publishes it. Being called up is what verifies an account, and every stat goes to that account.
4. Accounts sharing a name show a short code, which the player can read out to their coach. If the wrong one was picked, the DOS can move the page and its record to the right account.
5. Before each match the coach chooses the starting 11 from the squad. A DOS can take someone off a card, or verify a player no coach has called up.

- `lib/squads.ts`: who may play for which team, the rules for a card, and a player's record, which is always counted from matches and never typed in.
- `lib/cards.ts`, `app/squad-actions.ts`: cards, and every write by players, coaches and a DOS.
- `lib/account.ts`, `lib/mail.ts`: email codes, sent with Resend. Sign-up stays closed until `RESEND_API_KEY` and `MAIL_FROM` are set.
- `requireStaff()` keeps a DOS out of the rest of the staff area; `requireFaculty()` lets in that faculty's DOS and admins.

## Staff area

`/admin` needs a database and a staff account. From there staff publish lineups, start and stop each half, make substitutions, record goals and cards, and manage fixtures, players, teams, tournaments, news and pitch bookings. Public pages pick up changes within about 20 seconds. The first account is an admin. Only admins can postpone, void or move matches, answer requests to postpone, and make other staff admins, under Staff. Admins also add each faculty's Director of Sports (DOS) there. Run `db:staff` again with the same email to reset a password and sign that account out everywhere.

- `lib/auth.ts`: sign-in and sessions. Every admin page and action calls `requireStaff()`.
- `app/admin/actions.ts`: every staff write. Anything that takes pitch time goes through `withPitch()`, one at a time.

Nothing is deleted when plans change: voided matches keep their goals and cards and get a replay, moves are listed in `moves`, and bookings stay as history. `bookings` and `postponements` hold names and phone numbers, so only staff pages may read them.

## Checks

`npm test`, `npm run lint`, `npm run typecheck`, `npm run build`
