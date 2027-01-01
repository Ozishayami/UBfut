import "server-only";
import { randomBytes } from "node:crypto";
import { getSql } from "./db";
import { Invalid, oneOf } from "./forms";
import { FORMATIONS, MIN_STARTERS } from "./lineups";
import { cardProblem } from "./squads";
import type { League, Player, Position } from "./types";

type Sql = ReturnType<typeof getSql>;
type Tx = Parameters<Parameters<Sql["begin"]>[1]>[0];

export type CardStatus = "open" | "sent" | "returned" | "approved";
export type Card = { competitionId: string; teamId: string; token: string; status: CardStatus; formation: string; note: string; sentAt: Date | null; approvedBy: string | null };
export type CardEntry = Player & { shirtNumber: number; slot: number | null; approved: boolean; signedUp: boolean };
export type Candidate = Player & { approved: boolean };

export const newToken = () => randomBytes(24).toString("base64url");

export async function cardBy(token: string) {
  const [card] = await getSql()<Card[]>`select * from cards where token = ${token}`;
  return card as Card | undefined;
}
export async function cardOf(competitionId: string, teamId: string) {
  const [card] = await getSql()<Card[]>`select * from cards where competition_id = ${competitionId} and team_id = ${teamId}`;
  return card as Card | undefined;
}
/** What the coach last sent, in shirt order. */
export const entriesOf = (card: Pick<Card, "competitionId" | "teamId">, sql: Sql | Tx = getSql()) => sql<CardEntry[]>`
  select p.id, p.team_id, p.name, p.position, p.level, p.approved, c.shirt_number, c.slot, exists (select 1 from player_accounts a where a.player_id = p.id) as signed_up
  from card_players c join players p on p.id = c.player_id
  where c.competition_id = ${card.competitionId} and c.team_id = ${card.teamId} order by c.shirt_number`;
/** Everyone registered with the team or, for a faculty team, with any of its departments. */
export const candidatesFor = (teamId: string, sql: Sql | Tx = getSql()) => sql<Candidate[]>`
  select p.id, p.team_id, p.name, p.position, p.level, p.approved from players p join teams t on t.id = p.team_id
  where t.id = ${teamId} or t.faculty_id = ${teamId} order by p.name`;

/** A session stays open to changes until every match in it is over. */
export function isOpen(competitionId: string, league: League) {
  const matches = league.matches.filter((m) => m.competitionId === competitionId && m.status !== "void");
  return !matches.length || matches.some((m) => m.status !== "finished");
}
export function rulesFor(competitionId: string, league: League) {
  const competition = league.competitions.find((c) => c.id === competitionId);
  const tournament = league.tournaments.find((t) => t.id === competition?.tournamentId);
  return competition && tournament ? { competition, squadSize: tournament.squadSize, level: tournament.level } : null;
}

export type Sent = { formation: string; players: { id: string | null; name: string; position: Position; level: number; number: number; slot: number | null }[] };
const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();

/** Reads the card a coach sent. Nothing in it is trusted: the page may have been changed by hand. */
function readCard(raw: string): Sent {
  let data: Sent;
  try {
    data = JSON.parse(raw);
    if (!Array.isArray(data.players) || data.players.length > 99) throw 0;
  } catch {
    throw new Invalid("The card didn’t come through. Reload the page and try again.");
  }
  if (!(FORMATIONS as readonly string[]).includes(data.formation)) throw new Invalid("Choose a formation.");
  const players = data.players.map((p) => {
    const name = String(p?.name ?? "").trim().replace(/\s+/g, " ");
    if (!p?.id && (!name || name.length > 80)) throw new Invalid("Give every added player a name of up to 80 characters.");
    if (!p.id && !["GK", "DF", "MF", "FW"].includes(p.position)) throw new Invalid(`Choose a position for ${name}.`);
    if (!p.id && (!Number.isInteger(p.level) || p.level < 100 || p.level > 900 || p.level % 100)) throw new Invalid(`Choose a level for ${name}.`);
    if (p.slot !== null && (!Number.isInteger(p.slot) || p.slot < 1 || p.slot > 11)) throw new Invalid("Choose the starting players again.");
    return { id: p.id ? String(p.id) : null, name, position: p.position, level: p.level, number: Number(p.number), slot: p.slot };
  });
  return { formation: data.formation, players };
}

/** Saves the coach's card and hands it to the DOS. The squad already approved stands until they answer. */
export async function sendCard(token: string, raw: string, league: League) {
  const sent = readCard(raw);
  await getSql().begin(async (tx) => {
    const [card] = await tx<Card[]>`select * from cards where token = ${token} for update`;
    if (!card || !isOpen(card.competitionId, league)) throw new Invalid("This card has closed. Ask your DOS for a new link.");
    const rules = rulesFor(card.competitionId, league)!;
    const known = new Map((await candidatesFor(card.teamId, tx)).map((p) => [p.id, p]));
    const names = new Map([...known.values()].map((p) => [plain(p.name), p.name]));
    const players = sent.players.map((p) => {
      if (p.id) {
        const found = known.get(p.id);
        if (!found) throw new Invalid("Someone on this card is no longer registered with the team. Reload and check.");
        return { ...p, name: found.name, level: found.level, teamId: found.teamId };
      }
      if (names.has(plain(p.name))) throw new Invalid(`${names.get(plain(p.name))} is already on the list. Tick the name there instead of adding it.`);
      names.set(plain(p.name), p.name);
      return { ...p, teamId: card.teamId };
    });
    if (new Set(players.filter((p) => p.id).map((p) => p.id)).size !== players.filter((p) => p.id).length) throw new Invalid("A player is on the card twice.");
    const problem = cardProblem(players, card.teamId, rules, league);
    if (problem) throw new Invalid(problem);
    await tx`delete from card_players where competition_id = ${card.competitionId} and team_id = ${card.teamId}`;
    for (const p of players) {
      const [{ id }] = p.id ? [{ id: p.id }] : await tx<{ id: string }[]>`insert into players ${tx({ name: p.name, teamId: p.teamId, position: p.position, level: p.level })} returning id`;
      await tx`insert into card_players ${tx({ competitionId: card.competitionId, teamId: card.teamId, playerId: id, shirtNumber: p.number, slot: p.slot })}`;
    }
    // Names typed on an earlier version and since dropped.
    await tx`
      delete from players p where not approved and team_id = ${card.teamId}
        and not exists (select 1 from player_accounts a where a.player_id = p.id) and not exists (select 1 from card_players c where c.player_id = p.id)`;
    await tx`update cards set status = 'sent', formation = ${sent.formation}, note = '', sent_at = now() where token = ${token}`;
  });
  return "Sent to your DOS. They’ll approve it or send it back with a note.";
}

/** Publishes the squad and verifies everyone in it. `sentAt` is the version the DOS read. */
export async function approveCard(competitionId: string, teamId: string, sentAt: string, by: string, league: League) {
  await getSql().begin(async (tx) => {
    const [card] = await tx<Card[]>`select * from cards where competition_id = ${competitionId} and team_id = ${teamId} for update`;
    if (!card || card.status !== "sent" || card.sentAt?.toISOString() !== sentAt) throw new Invalid("This card has changed since you opened it. Reload and read it again.");
    const entries = await entriesOf(card, tx);
    const problem = cardProblem(entries.map((p) => ({ ...p, number: p.shirtNumber })), teamId, rulesFor(competitionId, league)!, league);
    if (problem) throw new Invalid(`${problem} Send the card back.`);
    const ids = entries.map((p) => p.id);
    const [taken] = await tx<{ name: string; team: string }[]>`
      select p.name, t.name as team from squads s join players p on p.id = s.player_id join teams t on t.id = s.team_id
      where s.competition_id = ${competitionId} and s.team_id <> ${teamId} and s.player_id in ${tx(ids)}`;
    if (taken) throw new Invalid(`${taken.name} is already playing for ${taken.team} in this tournament. Send the card back.`);
    await tx`delete from squads where competition_id = ${competitionId} and team_id = ${teamId}`;
    await tx`insert into squads ${tx(entries.map((p) => ({ competitionId, teamId, playerId: p.id, shirtNumber: p.shirtNumber })))}`;
    await tx`update players set approved = true, approved_by = ${by} where id in ${tx(ids)} and not approved`;
    await tx`update cards set status = 'approved', note = '', approved_by = ${by} where competition_id = ${competitionId} and team_id = ${teamId}`;
  });
}

/** The approved card's starters, to begin a match lineup from. */
export async function usualLineup(competitionId: string | null, teamId: string) {
  const card = competitionId ? await cardOf(competitionId, teamId) : undefined;
  if (!card || card.status !== "approved") return undefined;
  const entries = await entriesOf(card);
  return {
    formation: card.formation,
    starters: Array.from({ length: 11 }, (_, i) => entries.find((p) => p.slot === i + 1)?.id ?? null),
    bench: entries.filter((p) => p.slot === null).map((p) => p.id),
  };
}

/** Sets one team's lineup for one match. A coach may only do this before it starts. */
export async function publishLineup(form: FormData, matchId: string, teamId: string, coach?: { competitionId: string }) {
  const formation = oneOf(form, "formation", "formation", FORMATIONS);
  const starters = Array.from({ length: 11 }, (_, i) => ({ playerId: String(form.get(`slot${i + 1}`) ?? ""), slot: i + 1 })).filter((s) => s.playerId);
  const named = [...starters, ...form.getAll("bench").map((id) => ({ playerId: String(id), slot: null }))].map((p) => ({ ...p, matchId, teamId }));
  const ids = named.map((p) => p.playerId);
  if (starters.length < MIN_STARTERS) throw new Invalid(`Choose at least ${MIN_STARTERS} starters.`);
  if (new Set(ids).size !== ids.length) throw new Invalid("A player is named twice. Each can start or be on the bench, not both.");
  await getSql().begin(async (tx) => {
    // Locking the match stops a substitution landing while the lineup is replaced.
    const [match] = await tx`select competition_id, status from matches where id = ${matchId} and ${teamId} in (home_team_id, away_team_id) for update`;
    if (!match || (coach && match.competitionId !== coach.competitionId)) throw new Invalid("That team isn’t in this match.");
    if (coach && !["scheduled", "postponed"].includes(match.status)) throw new Invalid("This match has started. Ask the match staff to change the lineup.");
    if ((await tx`select 1 from substitutions where match_id = ${matchId} and team_id = ${teamId}`).length) throw new Invalid("Remove the substitutions before changing this lineup.");
    const squad = new Set((await tx<{ id: string }[]>`select player_id as id from squads where competition_id = ${match.competitionId} and team_id = ${teamId}`).map((p) => p.id));
    if (!squad.size && !coach) for (const { id } of await tx<{ id: string }[]>`select id from players where team_id = ${teamId} and approved`) squad.add(id);
    if (!ids.every((id) => squad.has(id))) throw new Invalid("Someone in this lineup isn’t in the approved squad. Reload and check.");
    await tx`delete from lineups where match_id = ${matchId} and team_id = ${teamId}`;
    await tx`insert into lineups ${tx({ matchId, teamId, formation })}`;
    await tx`insert into lineup_players ${tx(named)}`;
  });
  return "Lineup published.";
}
