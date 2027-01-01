// node scripts/db.mjs setup   create the tables
// node scripts/db.mjs seed    load the sample season into an empty database
// node scripts/db.mjs staff <email> <name>   add a staff account, or reset its password
import { readFile } from "node:fs/promises";
import postgres from "postgres";
import { randomBytes } from "node:crypto";
import { hashPassword } from "../lib/password.ts";
import { defaultTeams } from "../lib/faculties.ts";
import { PERMANENT } from "../lib/tournaments.ts";
import { sampleLeague } from "../lib/sample.ts";

try {
  process.loadEnvFile(".env.local");
} catch {
  // No .env.local; use the environment as is.
}
// Faculties first: departments refer to them.
const byFaculty = (teams) => [...teams].sort((a, b) => Number(!!a.facultyId) - Number(!!b.facultyId));
const command = process.argv[2];
if (!["setup", "seed", "staff"].includes(command)) throw new Error("Usage: node scripts/db.mjs setup|seed|staff");
if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL in .env.local first");

const sql = postgres(process.env.DATABASE_URL, { prepare: false, max: 1, onnotice: () => {}, transform: { column: { to: postgres.fromCamel } } });
try {
  if (command === "setup") {
    await sql.unsafe(await readFile(new URL("../db/schema.sql", import.meta.url), "utf8"));
    // One at a time, so display order follows the list.
    for (const t of PERMANENT) await sql`insert into tournaments ${sql(t)} on conflict do nothing`;
    // Only into an empty table, so teams staff rename or remove stay that way.
    const [{ count }] = await sql`select count(*)::int as count from teams`;
    if (!count) await sql`insert into teams ${sql(byFaculty(defaultTeams()))}`;
    console.log("Tables are ready.");
  } else if (command === "staff") {
    const email = process.argv[3]?.trim().toLowerCase();
    const name = process.argv.slice(4).join(" ").trim();
    if (!email?.includes("@") || !name) throw new Error("Usage: npm run db:staff -- <email> <name>");
    const password = randomBytes(12).toString("base64url");
    const passwordHash = await hashPassword(password);
    const [{ id, admin }] = await sql`
      insert into staff (email, name, password_hash, admin) values (${email}, ${name}, ${passwordHash}, not exists (select 1 from staff where admin))
      on conflict (email) do update set name = excluded.name, password_hash = excluded.password_hash, failed_sign_ins = 0, locked_until = null
      returning id, admin`;
    await sql`delete from sessions where staff_id = ${id}`;
    if (admin) console.log("This account is an admin: it can postpone and void matches, and choose other admins.");
    console.log(`${email} can sign in at /admin with this password (shown once): ${password}`);
  } else {
    const [{ count }] = await sql`select count(*)::int as count from competitions`;
    if (count) throw new Error("The database already has tournaments under way; not adding sample data.");
    const s = sampleLeague();
    await sql.begin(async (tx) => {
      await tx`insert into teams ${tx(byFaculty(s.teams))} on conflict do nothing`;
      await tx`insert into teams ${tx(s.guests.map((t) => ({ ...t, guest: true })))}`;
      await tx`insert into competitions ${tx(s.competitions, "id", "tournamentId", "facultyId", "name", "format", "season", "halfMinutes", "breakMinutes")}`;
      await tx`insert into competition_teams ${tx(s.competitions.flatMap((c) => c.teamIds.map((teamId) => ({ competitionId: c.id, teamId }))))}`;
      await tx`insert into players ${tx(s.players.map((p) => ({ ...p, approved: true })))}`;
      await tx`insert into cards ${tx(s.competitions.flatMap((c) => c.teamIds.map((teamId) => ({ competitionId: c.id, teamId, token: randomBytes(24).toString("base64url"), status: "approved" }))))}`;
      await tx`insert into card_players ${tx(s.squads.map((p) => ({ ...p, slot: p.shirtNumber < 12 ? p.shirtNumber : null })))}`;
      await tx`insert into squads ${tx(s.squads)}`;
      await tx`insert into matches ${tx(s.matches)}`;
      await tx`insert into moves ${tx(s.moves.map(({ from, to, ...m }) => ({ ...m, fromKickoff: from, toKickoff: to })))}`;
      await tx`insert into match_events ${tx(s.events)}`;
      await tx`insert into lineups ${tx(s.lineups, "matchId", "teamId", "formation")}`;
      const named = s.lineups.flatMap(({ matchId, teamId, starters, bench }) => [
        ...starters.map((playerId, i) => ({ matchId, teamId, playerId, slot: i + 1 })),
        ...bench.map((playerId) => ({ matchId, teamId, playerId, slot: null })),
      ]);
      await tx`insert into lineup_players ${tx(named)}`;
      await tx`insert into substitutions ${tx(s.substitutions)}`;
      await tx`insert into news ${tx(s.news)}`;
    });
    console.log(`Added ${s.players.length} players and ${s.matches.length} matches.`);
  }
} finally {
  await sql.end();
}
