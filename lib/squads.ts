import { MIN_STARTERS } from "./lineups.ts";
import type { League, Match, Player } from "./types";

export type Member = { id: string; name: string; number: number | null };

/** Where a player may be picked: their own department, or the faculty it belongs to. */
export const canPlayFor = (player: { teamId: string }, teamId: string, league: Pick<League, "teams">) =>
  player.teamId === teamId || league.teams.find((t) => t.id === player.teamId)?.facultyId === teamId;

/** The called-up squad for one session, or everyone registered with the team while there isn't one. */
export function squadFor(league: League, competitionId: string | null, teamId: string): (Player & { number: number | null })[] {
  const places = league.squads.filter((s) => s.competitionId === competitionId && s.teamId === teamId).sort((a, b) => a.shirtNumber - b.shirtNumber);
  if (!places.length) return league.players.filter((p) => p.teamId === teamId).map((p) => ({ ...p, number: null }));
  return places.flatMap((s) => {
    const player = league.players.find((p) => p.id === s.playerId);
    return player ? [{ ...player, number: s.shirtNumber }] : [];
  });
}

/** What a player wore in a match, if their team had a squad. */
export const numberIn = (league: League, match: Match, playerId: string) =>
  league.squads.find((s) => s.competitionId === match.competitionId && s.playerId === playerId)?.shirtNumber ?? null;

/** Everything a player has done, across every team they have played for. Voided matches don't count. */
export function statsOf(playerId: string, league: League) {
  const begun = new Map(league.matches.filter((m) => !["scheduled", "postponed", "void"].includes(m.status)).map((m) => [m.id, m]));
  const events = league.events.filter((e) => e.playerId === playerId && begun.has(e.matchId));
  const count = (...kinds: string[]) => events.filter((e) => kinds.includes(e.kind)).length;
  // Someone who scored or was booked played, even if no lineup was entered.
  const ids = new Set([
    ...league.lineups.filter((l) => l.starters.includes(playerId)).map((l) => l.matchId),
    ...league.substitutions.filter((s) => s.onId === playerId).map((s) => s.matchId),
    ...events.map((e) => e.matchId),
  ]);
  const matches = [...ids].flatMap((id) => begun.get(id) ?? []).sort((a, b) => b.kickoff.localeCompare(a.kickoff));
  const played = new Set(matches.map((m) => m.competitionId));
  return {
    matches,
    tournaments: league.competitions.filter((c) => played.has(c.id)).sort((a, b) => b.season.localeCompare(a.season)),
    goals: count("goal", "penalty"),
    yellow: count("yellow"),
    red: count("red"),
  };
}

export type CardPlayer = { name: string; teamId: string; level: number; number: number; slot: number | null };
/** The first thing wrong with a team card, or null. */
export function cardProblem(players: CardPlayer[], teamId: string, rules: { squadSize: number | null; level: number | null }, league: Pick<League, "teams">): string | null {
  const starters = players.filter((p) => p.slot !== null);
  const most = rules.squadSize ?? 50;
  if (players.length > most) return `A squad can have up to ${most} players. This one has ${players.length}.`;
  if (starters.length < MIN_STARTERS) return `Choose at least ${MIN_STARTERS} players to start, and 11 if you have them.`;
  if (new Set(starters.map((p) => p.slot)).size !== starters.length) return "Two players are starting in the same place.";
  const worn = new Map<number, string>();
  for (const p of players) {
    if (!Number.isInteger(p.number) || p.number < 1 || p.number > 99) return `Give ${p.name} a shirt number from 1 to 99.`;
    if (worn.has(p.number)) return `${worn.get(p.number)} and ${p.name} both have number ${p.number}.`;
    worn.set(p.number, p.name);
    if (!canPlayFor(p, teamId, league)) return `${p.name} is registered with another department or faculty.`;
    if (rules.level && p.level !== rules.level) return `${p.name} is ${p.level} level. This tournament is for ${rules.level} level only.`;
  }
  return null;
}

/** A short code only the account's owner and their coach see, to tell two accounts with one name apart. */
export const accountCode = (playerId: string) => playerId.replace(/[^a-z0-9]/gi, "").slice(0, 5).toUpperCase();
