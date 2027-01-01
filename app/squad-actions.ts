"use server";
import { currentAccount, checkCode, sendCode, signOutPlayer } from "@/lib/account";
import { requireFaculty } from "@/lib/auth";
import { cardBy, isOpen, newToken, publishLineup, release, sendCard } from "@/lib/cards";
import { queryLeague, usingSampleData } from "@/lib/data";
import { getSql } from "@/lib/db";
import { emailIn, Invalid, oneOf, save, text, whole, type Result } from "@/lib/forms";
import { mailReady } from "@/lib/mail";

const POSITIONS = ["GK", "DF", "MF", "FW"] as const;
const level = (form: FormData) => {
  const value = whole(form, "level", "Level", 100, 900);
  if (value % 100) throw new Invalid("Choose a level.");
  return value;
};
const closed = (): Result => (usingSampleData() ? { error: "This is the sample version, so nothing was saved." } : null);

// Players. Each can only reach the details tied to their own email.

export async function askCode(_: Result, form: FormData): Promise<Result> {
  if (usingSampleData()) return closed();
  return save(async () => {
    if (!mailReady()) throw new Invalid("Sign-up isn’t open yet.");
    await sendCode(emailIn(form));
    return "Code sent. It can take a minute, so check your spam folder too.";
  });
}
export async function enterCode(_: Result, form: FormData): Promise<Result> {
  if (usingSampleData()) return closed();
  return save(async () => {
    await checkCode(emailIn(form), text(form, "code", "Code", 12).replace(/\D/g, ""));
    return "Signed in.";
  });
}
async function account() {
  const me = await currentAccount();
  if (!me) throw new Invalid("You’ve been signed out. Reload the page and sign in again.");
  return me;
}
export async function saveProfile(_: Result, form: FormData): Promise<Result> {
  return save(async () => {
    const me = await account();
    const position = oneOf(form, "position", "position", POSITIONS);
    await getSql().begin(async (tx) => {
      const [now] = await tx`select player_id from player_accounts where email = ${me.email} for update`;
      const [player] = now?.playerId ? await tx`select id, approved from players where id = ${now.playerId} for update` : [];
      if (player?.approved) {
        // The DOS vouched for the rest, so only they can change it.
        await tx`update players set position = ${position} where id = ${player.id}`;
        return;
      }
      const details = { name: text(form, "name", "Name", 80).replace(/\s+/g, " "), teamId: text(form, "teamId", "Department"), position, level: level(form) };
      if (!(await tx`select 1 from teams where id = ${details.teamId} and not guest`).length) throw new Invalid("Choose your department.");
      if (player) await tx`update players set ${tx(details)} where id = ${player.id}`;
      else {
        const [{ id }] = await tx`insert into players ${tx(details)} returning id`;
        await tx`update player_accounts set player_id = ${id} where email = ${me.email}`;
      }
      await tx`update player_accounts set declined = false where email = ${me.email}`;
    });
    return "Saved.";
  });
}
export async function leave() {
  await signOutPlayer();
}
export async function deleteProfile(): Promise<Result> {
  return save(async () => {
    const me = await account();
    await getSql().begin(async (tx) => {
      if (me.player) await tx`delete from players where id = ${me.player.id}`;
      await tx`delete from player_codes where email = ${me.email}`;
      await tx`delete from player_accounts where email = ${me.email}`;
    });
    await signOutPlayer();
    return "Your profile and email were deleted.";
  });
}

// Coaches. Whoever holds a card's link may fill in that one card, and nothing else.

export async function submitCard(_: Result, form: FormData): Promise<Result> {
  if (usingSampleData()) return closed();
  return save(async () => sendCard(String(form.get("token")), String(form.get("card")), await queryLeague(getSql())));
}
export async function coachLineup(_: Result, form: FormData): Promise<Result> {
  if (usingSampleData()) return closed();
  return save(async () => {
    const card = await cardBy(String(form.get("token")));
    if (!card || !isOpen(card.competitionId, await queryLeague(getSql()))) throw new Invalid("This card has closed. Ask your DOS for a new link.");
    return publishLineup(form, String(form.get("matchId")), card.teamId, card);
  });
}

// Directors of Sports, each for their own faculty, and admins.

/** Checks the person may act for the team's faculty. */
async function forTeam(teamId: string) {
  const [team] = await getSql()<{ facultyId: string }[]>`select coalesce(faculty_id, id) as faculty_id from teams where id = ${teamId} and not guest`;
  if (!team) throw new Invalid("That team no longer exists.");
  return requireFaculty(team.facultyId);
}
async function forPlayer(id: string) {
  const [player] = await getSql()<{ teamId: string; name: string; approved: boolean }[]>`select team_id, name, approved from players where id = ${id}`;
  if (!player) throw new Invalid("That player is no longer registered. Reload the page.");
  return { player, staff: await forTeam(player.teamId) };
}
/** Redirects thrown by the sign-in check have to pass through `save`, so that runs first. */
async function guarded<T>(check: () => Promise<T>, run: (who: T) => Promise<string>): Promise<Result> {
  let who: T;
  try {
    who = await check();
  } catch (e) {
    if (e instanceof Invalid) return { error: e.message };
    throw e;
  }
  return save(() => run(who));
}

export async function makeCards(_: Result, form: FormData): Promise<Result> {
  const facultyId = String(form.get("facultyId"));
  const competitionId = String(form.get("competitionId"));
  return guarded(() => requireFaculty(facultyId), async () => {
    const sql = getSql();
    const teams = await sql<{ teamId: string }[]>`
      select ct.team_id from competition_teams ct join teams t on t.id = ct.team_id left join cards c using (competition_id, team_id)
      where ct.competition_id = ${competitionId} and c.token is null and ${facultyId} in (t.id, t.faculty_id)`;
    if (teams.length) await sql`insert into cards ${sql(teams.map((t) => ({ competitionId, teamId: t.teamId, token: newToken() })))} on conflict do nothing`;
    return "Cards ready. Send each coach their link.";
  });
}
export async function replaceLink(_: Result, form: FormData): Promise<Result> {
  const teamId = String(form.get("teamId"));
  return guarded(() => forTeam(teamId), async () => {
    await getSql()`update cards set token = ${newToken()} where competition_id = ${String(form.get("competitionId"))} and team_id = ${teamId}`;
    return "New link ready. The old one has stopped working.";
  });
}
/** Undoes a call-up. Matches they already played stay on their page. */
export async function takeOff(_: Result, form: FormData): Promise<Result> {
  const [teamId, competitionId, id] = ["teamId", "competitionId", "id"].map((k) => String(form.get(k)));
  return guarded(() => forTeam(teamId), async () => {
    await getSql().begin(async (tx) => {
      // Locked like a card being sent, so the two can't overlap.
      await tx`select 1 from cards where competition_id = ${competitionId} and team_id = ${teamId} for update`;
      await tx`delete from squads where competition_id = ${competitionId} and team_id = ${teamId} and player_id = ${id}`;
      await tx`delete from card_players where competition_id = ${competitionId} and team_id = ${teamId} and player_id = ${id}`;
      await release([id], tx);
    });
    return "Taken off the card.";
  });
}
export async function approvePlayers(_: Result, form: FormData): Promise<Result> {
  const facultyId = String(form.get("facultyId"));
  return guarded(() => requireFaculty(facultyId), async (staff) => {
    const ids = form.getAll("playerId").map(String);
    if (!ids.length) throw new Invalid("Tick at least one player.");
    const sql = getSql();
    const rows = await sql`
      update players p set approved = true, approved_by = ${staff.name} from teams t
      where t.id = p.team_id and ${facultyId} in (t.id, t.faculty_id) and p.id in ${sql(ids)} and not approved returning p.id`;
    return rows.length === 1 ? "1 player approved." : `${rows.length} players approved.`;
  });
}
export async function declinePlayer(_: Result, form: FormData): Promise<Result> {
  const id = String(form.get("id"));
  return guarded(() => forPlayer(id), async ({ player }) => {
    await getSql().begin(async (tx) => {
      await tx`update player_accounts set declined = true where player_id = ${id}`;
      if (!(await tx`delete from players where id = ${id} and not approved returning id`).length) throw new Invalid("This player has already been approved.");
    });
    return `${player.name} declined.`;
  });
}
/**
 * Gives a sign-up the page a coach already called up, with its whole record: one the coach typed in,
 * or one that turned out to belong to somebody else, whose account then loses it.
 */
export async function samePlayer(_: Result, form: FormData): Promise<Result> {
  const [id, existing] = [String(form.get("id")), String(form.get("existing"))];
  return guarded(async () => [await forPlayer(id), await forPlayer(existing)] as const, async ([{ staff }]) => {
    await getSql().begin(async (tx) => {
      const [mine] = await tx`select p.team_id, p.position, p.level, a.email from players p join player_accounts a on a.player_id = p.id where p.id = ${id} and not p.approved for update of p`;
      const [free] = await tx`select id from players p where id = ${existing} and id <> ${id} for update`;
      if (!mine || !free) throw new Invalid("That has already been answered. Reload the page.");
      await tx`
        update card_players c set player_id = ${existing} where player_id = ${id}
          and not exists (select 1 from card_players o where o.competition_id = c.competition_id and o.team_id = c.team_id and o.player_id = ${existing})`;
      await tx`delete from players where id = ${id}`;
      await tx`update player_accounts set player_id = null, declined = true where player_id = ${existing}`;
      await tx`update players set team_id = ${mine.teamId}, position = ${mine.position}, level = ${mine.level}, approved = true, approved_by = ${staff.name} where id = ${existing}`;
      await tx`update player_accounts set player_id = ${existing} where email = ${mine.email}`;
    });
    return "Done. Their matches and goals are on this account now.";
  });
}
export async function savePlayer(_: Result, form: FormData): Promise<Result> {
  const id = String(form.get("id"));
  const teamId = String(form.get("teamId"));
  return guarded(async () => [await forPlayer(id), await forTeam(teamId)], async () => {
    const sql = getSql();
    await sql`update players set ${sql({ name: text(form, "name", "Name", 80), teamId, position: oneOf(form, "position", "position", POSITIONS), level: level(form) })} where id = ${id}`;
    return "Details saved.";
  });
}
export async function dropPlayer(_: Result, form: FormData): Promise<Result> {
  const id = String(form.get("id"));
  return guarded(() => forPlayer(id), async ({ player }) => {
    await getSql()`delete from players where id = ${id}`;
    return `${player.name} removed.`;
  });
}
