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

Import the repository, add `DATABASE_URL` (the pooled connection string) and deploy. No other settings are needed.

## How it fits together

- `db/schema.sql`: tables. Scores are never stored; they are counted from `match_events`.
- `lib/data.ts`: loads the season from Postgres or the sample.
- `app/route.ts`: opens the site on Matches when there is one live or to play, otherwise on News.
- `lib/days.ts`: what each Matches tab lists, day by day.
- `lib/slots.ts`, `lib/bookings.ts`: which hours of the pitch are free, and booking requests. Anyone can ask; staff confirm.
- `lib/faculties.ts`: the faculties and departments a new database starts with.
- `lib/tournaments.ts`: the cups that are always listed. Each session of a cup is a row in `competitions`.
- `lib/lineups.ts`: formations, pitch positions, who is on the pitch.
- `lib/football.ts`: scores, match clock, standings, form, top scorers.
- `components/intro.tsx`: opening animation, played once per tab. Its words are at the top.
- `app/`: pages. Live pages refresh every 20 seconds.

## Staff area

`/admin` needs a database and a staff account. From there staff publish lineups, start and stop each half, make substitutions, record goals and cards, and manage fixtures, players, teams, tournaments, news and pitch bookings. Public pages pick up changes within about 20 seconds. Run `db:staff` again with the same email to reset a password and sign that account out everywhere.

- `lib/auth.ts`: sign-in and sessions. Every admin page and action calls `requireStaff()`.
- `app/admin/actions.ts`: every write.

## Checks

`npm test`, `npm run lint`, `npm run typecheck`, `npm run build`
