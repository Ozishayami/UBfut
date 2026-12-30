"use server";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { paymentsReady } from "@/lib/paystack";
import { requireStaff, signIn, signOut, type Staff } from "@/lib/auth";
import { NOMINEES, PER_SPOT, SPOTS } from "@/lib/best-xi";
import { getPitch } from "@/lib/bookings";
import { forgetLeague, queryLeague } from "@/lib/data";
import { getSql } from "@/lib/db";
import { isLive, titleOf } from "@/lib/football";
import { formatDay, formatTime } from "@/lib/format";
import { FORMATIONS, MIN_STARTERS, onPitch } from "@/lib/lineups";
import { guest } from "@/lib/guests";
import { clashWith, DEFAULT_HOURS, FRIENDLY, freeTimes, kickoffAt, pitchMinutes, type Hours, type Timing } from "@/lib/schedule";
import type { League, Match, Status } from "@/lib/types";

export type Result = { error?: string; done?: string } | null;

/** A problem the person can fix; its message is shown on the form. */
class Invalid extends Error {}

function text(form: FormData, key: string, label: string, max = 120) {
  const value = String(form.get(key) ?? "").trim();
  if (!value) throw new Invalid(`${label} is missing.`);
  if (value.length > max) throw new Invalid(`${label} is too long. Keep it under ${max} characters.`);
  return value;
}
function whole(form: FormData, key: string, label: string, min: number, max: number) {
  const raw = String(form.get(key) ?? "").trim();
  const value = Number(raw);
  if (!raw || !Number.isInteger(value) || value < min || value > max) throw new Invalid(`${label} must be a whole number from ${min} to ${max}.`);
  return value;
}
function oneOf<T extends string>(form: FormData, key: string, label: string, options: readonly T[]) {
  const value = form.get(key) as T;
  if (!options.includes(value)) throw new Invalid(`Choose a ${label}.`);
  return value;
}
/** datetime-local values are Benin City time, UTC+1 all year. */
function localTime(form: FormData, key: string, label: string) {
  const value = new Date(`${form.get(key)}:00+01:00`);
  if (Number.isNaN(value.getTime())) throw new Invalid(`Choose a ${label} date and time.`);
  return value;
}
const kickoff = (form: FormData) => localTime(form, "kickoff", "kick-off");
const slug = (name: string) => {
  const s = name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (!s) throw new Invalid("Use at least one letter or number in the name.");
  return s;
};

/** Checks sign-in, runs the write, turns expected failures into messages. */
async function write(run: (staff: Staff) => Promise<string>, adminOnly = false): Promise<Result> {
  const staff = await requireStaff();
  if (adminOnly && !staff.admin) return { error: "Only an admin can do this." };
  let done: string;
  try {
    done = await run(staff);
  } catch (e) {
    if (e instanceof Invalid) return { error: e.message };
    const code = (e as { code?: string }).code;
    if (code === "23505") return { error: "That already exists. Check the name, code or shirt number." };
    if (code === "23503") return { error: "Something else still uses this, or it was removed. Reload and check." };
    console.error(e);
    return { error: "That wasn’t saved. Check your connection and try again." };
  }
  forgetLeague();
  refresh();
  return { done };
}

export async function logIn(_: Result, form: FormData): Promise<Result> {
  let error: string | null;
  try {
    error = await signIn(String(form.get("email") ?? ""), String(form.get("password") ?? ""));
  } catch (e) {
    console.error(e);
    return { error: "Sign-in isn’t working right now. Try again shortly." };
  }
  if (error) return { error };
  redirect("/admin");
}
export async function logOut() {
  await signOut();
  redirect("/admin/login");
}

const timing = (form: FormData): Timing => ({
  halfMinutes: whole(form, "halfMinutes", "Minutes per half", 5, 45),
  breakMinutes: whole(form, "breakMinutes", "Minutes for the break", 0, 30),
});
const when = (at: string | Date) => `${formatDay(new Date(at).toISOString())} at ${formatTime(new Date(at).toISOString())}`;

type Tx = Parameters<Parameters<ReturnType<typeof getSql>["begin"]>[1]>[0];
/** Runs anything that uses pitch time one at a time, on fresh data, so two people can't take the same hour. */
async function withPitch<T>(run: (sql: Tx, now: { league: League; hours: Hours }) => Promise<T>) {
  return getSql().begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(1)`;
    return run(tx, { league: await queryLeague(tx), hours: (await getPitch(tx)) ?? DEFAULT_HOURS });
  });
}
function refuseClash(league: League, hours: Hours, at: Date, length: Timing, exceptId?: string) {
  const other = clashWith(league.matches, at.getTime(), pitchMinutes(length), exceptId);
  if (!other) return;
  const [free] = freeTimes(league.matches, hours, length, at, 30, exceptId);
  throw new Invalid(`${titleOf(league, other)} has the pitch then, from ${when(other.kickoff)}.${free ? ` The next free time is ${when(free)}.` : ""}`);
}
/** The time asked for if the pitch is free, else the next one that is. */
function settle(league: League, hours: Hours, match: Match, wanted: string) {
  const at = new Date(wanted);
  if (Number.isNaN(at.getTime())) throw new Invalid("Choose a new time.");
  if (at > new Date() && !clashWith(league.matches, at.getTime(), pitchMinutes(match), match.id)) return at.toISOString();
  const [free] = freeTimes(league.matches, hours, match, at, 30, match.id);
  if (!free) throw new Invalid("The pitch has no free time in the next 30 days.");
  return free;
}
const LATER = "later";

const STEPS: Record<string, { from: Status; to: Status; starts?: boolean; done: string }> = {
  kick_off: { from: "scheduled", to: "first_half", starts: true, done: "First half started." },
  half_time: { from: "first_half", to: "half_time", done: "Half-time." },
  second_half: { from: "half_time", to: "second_half", starts: true, done: "Second half started." },
  full_time: { from: "second_half", to: "finished", done: "Full time." },
  undo_kick_off: { from: "first_half", to: "scheduled", done: "Back to not started." },
  undo_half_time: { from: "half_time", to: "first_half", done: "First half resumed." },
  undo_second_half: { from: "second_half", to: "half_time", done: "Back to half-time." },
  undo_full_time: { from: "finished", to: "second_half", done: "Match reopened." },
};

export async function moveMatch(_: Result, form: FormData) {
  return write(async () => {
    const step = STEPS[String(form.get("step"))];
    if (!step) throw new Invalid("Choose what happened.");
    const matchId = String(form.get("matchId"));
    await withPitch(async (sql, { league }) => {
      const other = step.from === "scheduled" || step.from === "finished" ? league.matches.find((m) => isLive(m) && m.id !== matchId) : undefined;
      if (other) throw new Invalid(`${titleOf(league, other)} is still on the pitch. End that match first.`);
      // Matching on the old status makes a double tap, or two officials at once, harmless.
      const rows = await sql`
        update matches set status = ${step.to}, period_started_at = ${step.starts ? sql`now()` : sql`period_started_at`}
          ${step.to === "half_time" && step.from === "first_half" ? sql`, break_started_at = now()` : sql``}
          ${step.to === "finished" ? sql`` : sql`, home_pens = null, away_pens = null`}
        where id = ${matchId} and status = ${step.from} returning id`;
      if (!rows.length) throw new Invalid("The match has already moved on. Reload to see where it is.");
    });
    return step.done;
  });
}

export async function addEvent(_: Result, form: FormData) {
  return write(async () => {
    const sql = getSql();
    const kind = oneOf(form, "kind", "type of event", ["goal", "penalty", "own_goal", "yellow", "red"]);
    const who = text(form, "who", "Player");
    const matchId = String(form.get("matchId"));
    const [match] = await sql`select home_team_id, away_team_id, status from matches where id = ${matchId}`;
    if (!match) throw new Invalid("That match no longer exists.");
    if (["scheduled", "postponed", "void"].includes(match.status)) throw new Invalid("Start the match before adding events.");
    let teamId = who.startsWith("team:") ? who.slice(5) : null;
    const playerId = teamId ? null : who;
    if (playerId) teamId = (await sql`select team_id from players where id = ${playerId}`)[0]?.teamId;
    if (!teamId || ![match.homeTeamId, match.awayTeamId].includes(teamId)) throw new Invalid("Choose a player from one of these two teams.");
    await sql`insert into match_events ${sql({ matchId, teamId, playerId, kind, minute: whole(form, "minute", "Minute", 1, 130) })}`;
    return kind === "yellow" || kind === "red" ? "Card added." : "Goal added.";
  });
}
export async function removeEvent(_: Result, form: FormData) {
  return write(async () => {
    await getSql()`delete from match_events where id = ${String(form.get("id"))}`;
    return "Event removed.";
  });
}
export async function savePenalties(_: Result, form: FormData) {
  return write(async () => {
    const homePens = whole(form, "homePens", "Home penalties", 0, 50);
    const awayPens = whole(form, "awayPens", "Away penalties", 0, 50);
    if (homePens === awayPens) throw new Invalid("A shoot-out needs a winner.");
    const rows = await getSql()`update matches set home_pens = ${homePens}, away_pens = ${awayPens} where id = ${String(form.get("matchId"))} and status = 'finished' returning id`;
    if (!rows.length) throw new Invalid("Record full time first.");
    return "Shoot-out saved.";
  });
}
export async function saveMatchDetails(_: Result, form: FormData) {
  return write(async (staff) => {
    const matchId = String(form.get("matchId"));
    const details = { venue: text(form, "venue", "Venue"), ...timing(form) };
    await withPitch(async (sql, { league, hours }) => {
      const match = league.matches.find((m) => m.id === matchId);
      if (!match) throw new Invalid("That match no longer exists.");
      // A match without a time yet gets one by rescheduling it, below.
      const at = match.status === "postponed" || !form.has("kickoff") ? new Date(match.kickoff) : kickoff(form);
      if (!staff.admin && at.getTime() !== Date.parse(match.kickoff)) throw new Invalid("Only an admin can change when a match is played.");
      if (match.status === "scheduled") refuseClash(league, hours, at, details, matchId);
      await sql`update matches set ${sql({ ...details, kickoff: at, round: match.competitionId ? text(form, "round", "Round") : "" })} where id = ${matchId}`;
      // Recorded, so the match page says so and followers hear about it.
      if (match.status === "scheduled" && at.getTime() !== Date.parse(match.kickoff)) await sql`insert into moves ${sql({ matchId, kind: "postponed", fromKickoff: match.kickoff, toKickoff: at, reason: "" })}`;
    });
    return "Details saved.";
  });
}

export async function saveLineup(_: Result, form: FormData) {
  return write(async () => {
    const sql = getSql();
    const matchId = String(form.get("matchId"));
    const teamId = String(form.get("teamId"));
    const formation = oneOf(form, "formation", "formation", FORMATIONS);
    const starters = Array.from({ length: 11 }, (_, i) => ({ playerId: String(form.get(`slot${i + 1}`) ?? ""), slot: i + 1 })).filter((s) => s.playerId);
    const named = [...starters, ...form.getAll("bench").map((id) => ({ playerId: String(id), slot: null }))].map((p) => ({ ...p, matchId, teamId }));
    const ids = named.map((p) => p.playerId);
    if (starters.length < MIN_STARTERS) throw new Invalid(`Choose at least ${MIN_STARTERS} starters.`);
    if (new Set(ids).size !== ids.length) throw new Invalid("A player is named twice. Each can start or be on the bench, not both.");
    await sql.begin(async (tx) => {
      // Locking the match stops a substitution landing while the lineup is replaced.
      const [match] = await tx`select id from matches where id = ${matchId} and ${teamId} in (home_team_id, away_team_id) for update`;
      if (!match) throw new Invalid("That team isn’t in this match.");
      if ((await tx`select 1 from substitutions where match_id = ${matchId} and team_id = ${teamId}`).length) throw new Invalid("Remove the substitutions before changing this lineup.");
      const squad = await tx`select id from players where team_id = ${teamId} and id in ${tx(ids)}`;
      if (squad.length !== ids.length) throw new Invalid("Someone in this lineup is no longer registered with the team. Reload and check.");
      await tx`delete from lineups where match_id = ${matchId} and team_id = ${teamId}`;
      await tx`insert into lineups ${tx({ matchId, teamId, formation })}`;
      await tx`insert into lineup_players ${tx(named)}`;
    });
    return "Lineup published.";
  });
}
export async function addSubstitution(_: Result, form: FormData) {
  return write(async () => {
    const matchId = String(form.get("matchId"));
    const teamId = String(form.get("teamId"));
    const offId = text(form, "offId", "Player going off");
    const onId = text(form, "onId", "Player coming on");
    const minute = whole(form, "minute", "Minute", 1, 130);
    await getSql().begin(async (tx) => {
      const [match] = await tx`select status from matches where id = ${matchId} for update`;
      if (!match || ["scheduled", "postponed", "void"].includes(match.status)) throw new Invalid("Start the match before making substitutions.");
      const league = await queryLeague(tx);
      const lineup = league.lineups.find((l) => l.matchId === matchId && l.teamId === teamId);
      if (!lineup) throw new Invalid("Set this team’s lineup first.");
      if (!onPitch(lineup, league.substitutions, league.events).includes(offId)) throw new Invalid("The player going off isn’t on the pitch.");
      if (!lineup.bench.includes(onId) || league.substitutions.some((s) => s.matchId === matchId && s.onId === onId)) throw new Invalid("The player coming on isn’t available on the bench.");
      await tx`insert into substitutions ${tx({ matchId, teamId, offId, onId, minute })}`;
    });
    return "Substitution made.";
  });
}
export async function removeSubstitution(_: Result, form: FormData) {
  return write(async () => {
    const id = String(form.get("id"));
    const rows = await getSql()`
      delete from substitutions s where id = ${id}
        and not exists (select 1 from substitutions later where later.match_id = s.match_id and later.off_id = s.on_id)
      returning id`;
    if (!rows.length) throw new Invalid("The player who came on was later taken off. Remove that substitution first.");
    return "Substitution removed.";
  });
}

export async function addFixture(_: Result, form: FormData) {
  return write(async () => {
    const sql = getSql();
    const fixture = {
      competitionId: text(form, "competitionId", "Tournament"),
      round: text(form, "round", "Round"),
      homeTeamId: text(form, "homeTeamId", "Home team"),
      awayTeamId: text(form, "awayTeamId", "Away team"),
      kickoff: kickoff(form),
      venue: text(form, "venue", "Venue"),
    };
    if (fixture.homeTeamId === fixture.awayTeamId) throw new Invalid("Choose two different teams.");
    const entered = await sql`select team_id from competition_teams where competition_id = ${fixture.competitionId} and team_id in ${sql([fixture.homeTeamId, fixture.awayTeamId])}`;
    if (entered.length < 2) throw new Invalid("Both teams must be entered in that tournament. Add teams when you set up its session, under Tournaments.");
    const [length] = await sql<Timing[]>`select half_minutes, break_minutes from competitions where id = ${fixture.competitionId}`;
    await withPitch(async (tx, { league, hours }) => {
      refuseClash(league, hours, fixture.kickoff, length);
      await tx`insert into matches ${tx({ ...fixture, ...length })}`;
    });
    return "Fixture added.";
  });
}
export async function removeFixture(_: Result, form: FormData) {
  return write(async () => {
    const rows = await getSql()`delete from matches where id = ${String(form.get("id"))} and status in ('scheduled', 'postponed') and competition_id is not null returning id`;
    if (!rows.length) throw new Invalid("Only matches that haven’t started can be removed.");
    return "Fixture removed.";
  });
}

export async function addPlayer(_: Result, form: FormData) {
  return write(async () => {
    const sql = getSql();
    const player = {
      name: text(form, "name", "Name", 80),
      teamId: text(form, "teamId", "Team"),
      shirtNumber: whole(form, "shirtNumber", "Shirt number", 1, 99),
      position: oneOf(form, "position", "position", ["GK", "DF", "MF", "FW"]),
      level: whole(form, "level", "Level", 100, 900),
    };
    await sql`insert into players ${sql(player)}`;
    return `${player.name} registered.`;
  });
}
export async function removePlayer(_: Result, form: FormData) {
  return write(async () => {
    await getSql()`delete from players where id = ${String(form.get("id"))}`;
    return "Player removed.";
  });
}

function teamDetails(form: FormData) {
  const name = text(form, "name", "Name", 60);
  const code = text(form, "code", "Short code").toUpperCase();
  if (!/^[A-Z0-9]{2,4}$/.test(code)) throw new Invalid("The short code is 2 to 4 letters, such as ENG.");
  const color = String(form.get("color"));
  if (!/^#[0-9a-f]{6}$/i.test(color)) throw new Invalid("Choose a team colour.");
  return { name, code, color };
}
export async function addTeam(_: Result, form: FormData) {
  return write(async () => {
    const sql = getSql();
    const details = teamDetails(form);
    const facultyId = String(form.get("facultyId") ?? "") || null;
    if (facultyId && !(await sql`select 1 from teams where id = ${facultyId} and faculty_id is null`).length) throw new Invalid("That faculty no longer exists.");
    await sql`insert into teams ${sql({ id: slug(facultyId ? `${facultyId} ${details.name}` : details.name), ...details, facultyId })}`;
    return `${details.name} added.`;
  });
}
export async function saveTeam(_: Result, form: FormData) {
  return write(async () => {
    const sql = getSql();
    const rows = await sql`update teams set ${sql(teamDetails(form))} where id = ${String(form.get("id"))} returning id`;
    if (!rows.length) throw new Invalid("That team no longer exists.");
    return "Details saved.";
  });
}
export async function removeTeam(_: Result, form: FormData) {
  const result = await write(async () => {
    const sql = getSql();
    const id = String(form.get("id"));
    const [used] = await sql`
      select exists(select 1 from players where team_id = ${id}) as players,
        exists(select 1 from competition_teams where team_id = ${id}) or exists(select 1 from competitions where faculty_id = ${id}) as entered,
        exists(select 1 from teams where faculty_id = ${id}) as departments`;
    if (used.departments) throw new Invalid("Remove this faculty’s departments first.");
    if (used.players) throw new Invalid("Remove this team’s players first.");
    if (used.entered) throw new Invalid("This team has been entered in a tournament, so it can’t be removed.");
    await sql`delete from teams where id = ${id}`;
    return "Team removed.";
  });
  if (result?.done) redirect("/admin/teams");
  return result;
}
/** Free text that may be left blank. */
function optional(form: FormData, key: string, label: string, max: number) {
  const value = String(form.get(key) ?? "").replace(/\r\n/g, "\n").trim();
  if (value.length > max) throw new Invalid(`${label} is too long. Keep it under ${max} characters.`);
  return value;
}
const tournamentDetails = (form: FormData) => ({
  name: text(form, "name", "Name", 60),
  played: optional(form, "played", "How often it’s played", 80),
  openTo: optional(form, "openTo", "Who can play", 120),
  squadSize: String(form.get("squadSize") ?? "").trim() ? whole(form, "squadSize", "Players in each squad", 7, 50) : null,
  about: optional(form, "about", "About", 5_000),
});
export async function addTournament(_: Result, form: FormData) {
  return write(async () => {
    const sql = getSql();
    const details = tournamentDetails(form);
    await sql`insert into tournaments ${sql({ id: slug(details.name), ...details, perFaculty: form.get("perFaculty") === "on" })}`;
    return `${details.name} added.`;
  });
}
export async function saveTournament(_: Result, form: FormData) {
  return write(async () => {
    const sql = getSql();
    const rows = await sql`update tournaments set ${sql(tournamentDetails(form))} where id = ${String(form.get("id"))} returning id`;
    if (!rows.length) throw new Invalid("That tournament no longer exists.");
    return "Details saved.";
  });
}
export async function addSession(_: Result, form: FormData) {
  return write(async () => {
    const sql = getSql();
    const [tournament] = await sql`select id, name, per_faculty from tournaments where id = ${String(form.get("tournamentId"))}`;
    if (!tournament) throw new Invalid("That tournament no longer exists.");
    const facultyId = tournament.perFaculty ? text(form, "facultyId", "Faculty") : null;
    const [faculty] = facultyId ? await sql`select name from teams where id = ${facultyId} and faculty_id is null` : [];
    if (facultyId && !faculty) throw new Invalid("That faculty no longer exists.");
    const name = optional(form, "name", "Name", 60) || (faculty ? `${faculty.name} ${tournament.name}` : tournament.name);
    const season = text(form, "season", "Session", 20);
    const teamIds = form.getAll("teamIds").map(String);
    if (teamIds.length < 2) throw new Invalid("Choose at least two teams.");
    if (facultyId && (await sql`select id from teams where faculty_id = ${facultyId} and id in ${sql(teamIds)}`).length !== teamIds.length) throw new Invalid("Every team must be a department of this faculty.");
    const id = slug(`${name} ${season}`);
    const row = { id, tournamentId: tournament.id, facultyId, name, season, format: oneOf(form, "format", "format", ["league", "knockout"]), ...timing(form) };
    await sql.begin(async (tx) => {
      await tx`insert into competitions ${tx(row)}`;
      await tx`insert into competition_teams ${tx(teamIds.map((teamId) => ({ competitionId: id, teamId })))}`;
    });
    return `${name} ${season} added.`;
  });
}

export async function publishNews(_: Result, form: FormData) {
  return write(async () => {
    const sql = getSql();
    const title = text(form, "title", "Headline", 120);
    const story = { tournamentId: String(form.get("tournamentId") ?? "") || null, id: `${slug(title)}-${Date.now().toString(36)}`, title, body: text(form, "body", "Story", 20_000).replace(/\r\n/g, "\n") };
    await sql`insert into news ${sql(story)}`;
    return "Story published.";
  });
}
export async function removeNews(_: Result, form: FormData) {
  return write(async () => {
    await getSql()`delete from news where id = ${String(form.get("id"))}`;
    return "Story removed.";
  });
}

export async function savePitch(_: Result, form: FormData) {
  return write(async () => {
    const sql = getSql();
    const opens = whole(form, "opens", "Opening hour", 0, 23);
    const closes = whole(form, "closes", "Closing hour", 1, 24);
    const price = whole(form, "price", "Price", 0, 1_000_000);
    if (closes <= opens) throw new Invalid("The pitch must close after it opens.");
    await sql`insert into pitch ${sql({ opens, closes, price })} on conflict (id) do update set opens = excluded.opens, closes = excluded.closes, price = excluded.price`;
    return "Saved. People can book now.";
  });
}
export async function answerBooking(_: Result, form: FormData) {
  return write(async () => {
    const answer = oneOf(form, "answer", "answer", ["confirmed", "declined"]);
    return withPitch(async (tx, { league }) => {
      const [booking] = await tx<{ id: string; day: string; hour: number; home: string; away: string; status: string; matchId: string | null }[]>`
        select id, to_char(day, 'YYYY-MM-DD') as day, hour, home, away, status, match_id from bookings where id = ${String(form.get("id"))} for update`;
      if (booking?.status === "confirmed" && answer === "declined") {
        // The booking stays in the history; only the match that won't happen goes.
        const gone = await tx`delete from matches where id = ${booking.matchId} and status in ('scheduled', 'postponed') returning home_team_id, away_team_id`;
        if (!gone.length) throw new Invalid("That match has already started.");
        await tx`delete from teams where guest and id in ${tx([gone[0].homeTeamId, gone[0].awayTeamId])}`;
        await tx`update bookings set status = 'cancelled' where id = ${booking.id}`;
        return "Cancelled. Let them know.";
      }
      if (booking?.status !== "requested") throw new Invalid("That request was already answered.");
      if (answer === "declined") {
        await tx`update bookings set status = 'declined' where id = ${booking.id}`;
        return "Declined. Let them know.";
      }
      const kickoff = new Date(kickoffAt(booking.day, booking.hour));
      if (kickoff <= new Date()) throw new Invalid("That time has passed.");
      const other = clashWith(league.matches, kickoff.getTime(), pitchMinutes(FRIENDLY));
      if (other) throw new Invalid(`${titleOf(league, other)} has the pitch then. Decline this one and offer them another time.`);
      const sides = (["home", "away"] as const).map((side) => guest(`guest-${booking.id}-${side}`, booking[side], side));
      await tx`insert into teams ${tx(sides.map((t) => ({ ...t, guest: true })))}`;
      const [match] = await tx`insert into matches ${tx({ round: "", homeTeamId: sides[0].id, awayTeamId: sides[1].id, kickoff, venue: "University pitch", ...FRIENDLY })} returning id`;
      await tx`update bookings set status = 'confirmed', match_id = ${match.id} where id = ${booking.id}`;
      return "Confirmed. Let them know.";
    });
  });
}

/** Moves a match that hasn't started to another time, or takes it off until a time is chosen. */
export async function postponeMatch(_: Result, form: FormData) {
  return write(async () => {
    const reason = optional(form, "reason", "Reason", 200);
    const wanted = text(form, "when", "New time");
    return withPitch(async (tx, { league, hours }) => {
      const match = league.matches.find((m) => m.id === form.get("matchId"));
      if (match?.status !== "scheduled" && match?.status !== "postponed") throw new Invalid("Only a match that hasn’t started can be postponed.");
      const to = wanted === LATER ? null : settle(league, hours, match, wanted);
      await reschedule(tx, match, to, reason);
      return to ? `Moved to ${when(to)}. Let both teams know.` : "Postponed. Choose a new time when you’re ready.";
    });
  }, true);
}
async function reschedule(tx: Tx, match: Match, to: string | null, reason: string) {
  await tx`update matches set status = ${to ? "scheduled" : "postponed"}, kickoff = ${to ?? match.kickoff} where id = ${match.id}`;
  await tx`insert into moves ${tx({ matchId: match.id, kind: "postponed", fromKickoff: match.kickoff, toKickoff: to, reason })}`;
}

export async function answerPostponement(_: Result, form: FormData) {
  return write(async () => {
    const answer = oneOf(form, "answer", "answer", ["approved", "declined"]);
    return withPitch(async (tx, { league, hours }) => {
      const [request] = await tx<{ id: string; matchId: string; preferred: Date }[]>`
        update postponements set status = ${answer} where id = ${String(form.get("id"))} and status = 'requested' returning id, match_id, preferred`;
      if (!request) throw new Invalid("That request was already answered.");
      if (answer === "declined") return "Declined. Let them know.";
      const match = league.matches.find((m) => m.id === request.matchId);
      if (match?.status !== "scheduled" && match?.status !== "postponed") throw new Invalid("That match has already started.");
      const to = settle(league, hours, match, request.preferred.toISOString());
      await reschedule(tx, match, to, "");
      return `Approved. Moved to ${when(to)}. Let both teams know.`;
    });
  }, true);
}

/** Cancels a result. The match stays in the history and a replay takes its place. */
export async function voidMatch(_: Result, form: FormData) {
  return write(async () => {
    const reason = text(form, "reason", "Reason", 200);
    const wanted = text(form, "when", "New time");
    return withPitch(async (tx, { league, hours }) => {
      const match = league.matches.find((m) => m.id === form.get("matchId"));
      if (!match || (!isLive(match) && match.status !== "finished")) throw new Invalid("Only a match that has started can be voided.");
      const to = wanted === LATER ? null : settle(league, hours, match, wanted);
      const { competitionId, round, homeTeamId, awayTeamId, venue, halfMinutes, breakMinutes } = match;
      await tx`update matches set status = 'void' where id = ${match.id}`;
      const replay = { competitionId, round, homeTeamId, awayTeamId, venue, halfMinutes, breakMinutes, replayOf: match.id, kickoff: to ?? match.kickoff, status: to ? "scheduled" : "postponed" };
      const [{ id }] = await tx`insert into matches ${tx(replay)} returning id`;
      await tx`update bookings set match_id = ${id} where match_id = ${match.id}`;
      await tx`insert into moves ${tx({ matchId: match.id, kind: "voided", fromKickoff: match.kickoff, toKickoff: to, reason })}`;
      return to ? `Voided. The replay is ${when(to)}. Let both teams know.` : "Voided. Choose a time for the replay when you’re ready.";
    });
  }, true);
}

/** Changes how long a session's matches last, including those still to play. */
export async function saveSessionTiming(_: Result, form: FormData) {
  return write(async () => {
    const id = String(form.get("id"));
    const length = timing(form);
    await withPitch(async (tx, { league }) => {
      const matches = league.matches.map((m) => (m.competitionId === id && (m.status === "scheduled" || m.status === "postponed") ? { ...m, ...length } : m));
      for (const m of matches) {
        if (m.competitionId !== id || m.status !== "scheduled") continue;
        const other = clashWith(matches, Date.parse(m.kickoff), pitchMinutes(m), m.id);
        if (other) throw new Invalid(`At that length, ${titleOf(league, m)} on ${when(m.kickoff)} would run into ${titleOf(league, other)}. Move one of them first.`);
      }
      const rows = await tx`update competitions set ${tx(length)} where id = ${id} returning id`;
      if (!rows.length) throw new Invalid("That session no longer exists.");
      await tx`update matches set ${tx(length)} where competition_id = ${id} and status in ('scheduled', 'postponed')`;
    });
    return "Saved for every match still to play.";
  });
}

export async function setAdmin(_: Result, form: FormData) {
  return write(async (staff) => {
    const id = String(form.get("id"));
    // Nobody can drop their own access, so there is always an admin left.
    if (id === staff.id) throw new Invalid("Another admin has to change your access.");
    const admin = form.get("admin") === "yes";
    const [person] = await getSql()`update staff set admin = ${admin} where id = ${id} returning name`;
    if (!person) throw new Invalid("That account no longer exists.");
    return admin ? `${person.name} is now an admin.` : `${person.name} is no longer an admin.`;
  }, true);
}

export async function startElection(_: Result, form: FormData) {
  return write(async () => {
    const season = text(form, "season", "Session", 20);
    await getSql()`insert into elections ${getSql()({ id: slug(season), season })}`;
    return `${season} started. Add the nominees next.`;
  }, true);
}
/** Runs a change to an election's nominees while nobody else can change it or open voting. */
async function whileNominating<T>(electionId: string, run: (sql: Tx) => Promise<T>) {
  return getSql().begin(async (tx) => {
    const [election] = await tx`select closes_at from elections where id = ${electionId} for update`;
    if (!election) throw new Invalid("That session no longer exists.");
    if (election.closesAt) throw new Invalid("Voting has opened, so the nominees can’t change.");
    return run(tx);
  });
}
export async function addNominee(_: Result, form: FormData) {
  return write(async () => {
    const electionId = String(form.get("electionId"));
    const spot = SPOTS.find((s) => String(s.slot) === form.get("slot"));
    if (!spot) throw new Invalid("Choose a position.");
    return whileNominating(electionId, async (tx) => {
      const [player] = await tx`select p.id, p.name, p.position, t.id as team_id, t.name as team_name from players p join teams t on t.id = p.team_id where p.id = ${String(form.get("playerId"))}`;
      if (player?.position !== spot.plays) throw new Invalid("Choose a player registered in that position.");
      const nominees = await tx`select slot, player_id from nominees where election_id = ${electionId}`;
      if (nominees.some((n) => n.playerId === player.id)) throw new Invalid(`${player.name} is already nominated.`);
      if (nominees.filter((n) => n.slot === spot.slot).length >= PER_SPOT) throw new Invalid(`That position already has ${PER_SPOT} nominees.`);
      await tx`insert into nominees ${tx({ electionId, slot: spot.slot, playerId: player.id, name: player.name, teamId: player.teamId, teamName: player.teamName })}`;
      return `${player.name} nominated.`;
    });
  }, true);
}
export async function removeNominee(_: Result, form: FormData) {
  return write(async () => {
    const id = String(form.get("id"));
    const [nominee] = await getSql()`select election_id from nominees where id = ${id}`;
    if (!nominee) throw new Invalid("That nominee was already removed.");
    return whileNominating(nominee.electionId, async (tx) => {
      await tx`delete from nominees where id = ${id}`;
      return "Nominee removed.";
    });
  }, true);
}
/** Opens voting, or changes when it closes while it is still open. */
export async function openVoting(_: Result, form: FormData) {
  return write(async () => {
    const id = String(form.get("electionId"));
    const closes = localTime(form, "closes", "closing");
    if (closes <= new Date()) throw new Invalid("Voting has to close at a time still to come.");
    return getSql().begin(async (tx) => {
      const [election] = await tx`select closes_at from elections where id = ${id} for update`;
      if (!election || (election.closesAt && election.closesAt <= new Date())) throw new Invalid("Voting has already closed.");
      if (!paymentsReady()) throw new Invalid("Connect Paystack before opening voting, because votes are paid for.");
      const [{ count }] = await tx`select count(*)::int as count from nominees where election_id = ${id}`;
      if (count !== NOMINEES) throw new Invalid(`Voting needs all ${NOMINEES} nominees. There are ${count}.`);
      await tx`update elections set opens_at = coalesce(opens_at, now()), closes_at = ${closes} where id = ${id}`;
      return election.closesAt ? "Closing time changed." : "Voting is open.";
    });
  }, true);
}
export async function closeVoting(_: Result, form: FormData) {
  return write(async () => {
    const rows = await getSql()`update elections set closes_at = now() where id = ${String(form.get("electionId"))} and closes_at > now() returning id`;
    if (!rows.length) throw new Invalid("Voting isn’t open.");
    return "Voting closed.";
  }, true);
}
/** Names the winner of a place whose top nominees finished level. */
export async function settleLevel(_: Result, form: FormData) {
  return write(async () => {
    return getSql().begin(async (tx) => {
      const [nominee] = await tx`
        select n.election_id, n.slot, n.name from nominees n join elections e on e.id = n.election_id
        where n.id = ${String(form.get("id"))} and e.closes_at <= now()`;
      if (!nominee) throw new Invalid("Choose a winner once voting has closed.");
      // outcome() ignores this for anyone who isn't level at the top.
      await tx`update nominees set picked = (id = ${String(form.get("id"))}) where election_id = ${nominee.electionId} and slot = ${nominee.slot}`;
      return `${nominee.name} wins it.`;
    });
  }, true);
}
