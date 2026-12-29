import type { Competition, League, Match, MatchEvent } from "./types";

export const teamOf = (league: League, id: string) => (league.teams.find((t) => t.id === id) ?? league.guests.find((t) => t.id === id))!;
/** What a match belongs to: "VC Cup, Final", or "Friendly". */
export function contextOf(league: League, m: Match) {
  const competition = league.competitions.find((c) => c.id === m.competitionId);
  return competition ? `${competition.name}, ${m.round}` : "Friendly";
}
export const titleOf = (league: League, m: Match) => `${teamOf(league, m.homeTeamId).name} v ${teamOf(league, m.awayTeamId).name}`;

export const isLive = (m: Match) => m.status === "first_half" || m.status === "half_time" || m.status === "second_half";
export const isGoal = (e: MatchEvent) => e.kind === "goal" || e.kind === "penalty" || e.kind === "own_goal";

/** The side an event counts for: own goals go to the opponent. */
export function creditedTeam(m: Match, e: MatchEvent) {
  if (e.kind !== "own_goal") return e.teamId;
  return e.teamId === m.homeTeamId ? m.awayTeamId : m.homeTeamId;
}

/** Scores are always derived from goal events, so the two can never disagree. */
export function score(m: Match, events: MatchEvent[]) {
  let home = 0;
  let away = 0;
  for (const e of events) {
    if (e.matchId !== m.id || !isGoal(e)) continue;
    if (creditedTeam(m, e) === m.homeTeamId) home++;
    else away++;
  }
  return { home, away };
}

/** Elapsed match minute, capped at the end of the current half. */
export function clock(m: Match, now: Date): { minute: number; label: string } | null {
  const { halfMinutes } = m;
  if (m.status === "half_time") return { minute: halfMinutes, label: "HT" };
  if ((m.status !== "first_half" && m.status !== "second_half") || !m.periodStartedAt) return null;
  const start = m.status === "first_half" ? 0 : halfMinutes;
  const end = start + halfMinutes;
  const minute = start + Math.max(0, Math.floor((now.getTime() - Date.parse(m.periodStartedAt)) / 60_000)) + 1;
  return minute <= end ? { minute, label: `${minute}'` } : { minute: end, label: `${end}+${minute - end}'` };
}

export type Row = { teamId: string; played: number; won: number; drawn: number; lost: number; gf: number; ga: number; points: number };

/** Finished matches only. Ties break on goal difference, goals scored, then name. */
export function standings(competition: Competition, league: League): Row[] {
  const rows = new Map<string, Row>(
    competition.teamIds.map((teamId) => [teamId, { teamId, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0 }]),
  );
  for (const m of league.matches) {
    if (m.competitionId !== competition.id || m.status !== "finished") continue;
    const { home, away } = score(m, league.events);
    for (const [teamId, gf, ga] of [[m.homeTeamId, home, away], [m.awayTeamId, away, home]] as const) {
      const row = rows.get(teamId);
      if (!row) continue;
      row.played++;
      row.gf += gf;
      row.ga += ga;
      if (gf > ga) row.won++;
      else if (gf === ga) row.drawn++;
      else row.lost++;
      row.points = row.won * 3 + row.drawn;
    }
  }
  const name = new Map(league.teams.map((t) => [t.id, t.name]));
  return [...rows.values()].sort(
    (a, b) => b.points - a.points || b.gf - b.ga - (a.gf - a.ga) || b.gf - a.gf || (name.get(a.teamId) ?? "").localeCompare(name.get(b.teamId) ?? ""),
  );
}

/** The winning team once every match is finished, or null while it is undecided. */
export function champion(competition: Competition, league: League): string | null {
  const matches = league.matches.filter((m) => m.competitionId === competition.id && m.status !== "void").sort(byKickoff);
  if (!matches.length || matches.some((m) => m.status !== "finished")) return null;
  if (competition.format === "league") return standings(competition, league)[0]?.teamId ?? null;
  // A cup is only won in a match called the final; earlier rounds may still be waiting for a draw.
  const final = matches.findLast((m) => /^(grand )?finals?$/i.test(m.round.trim()));
  if (!final) return null;
  const s = score(final, league.events);
  const margin = s.home - s.away || (final.homePens ?? 0) - (final.awayPens ?? 0);
  return margin > 0 ? final.homeTeamId : margin < 0 ? final.awayTeamId : null;
}

/** Sessions of a tournament, newest first; only one faculty's when given. */
export const sessionsOf = (tournamentId: string, league: League, facultyId?: string) =>
  league.competitions
    .filter((c) => c.tournamentId === tournamentId && (!facultyId || c.facultyId === facultyId))
    .sort((a, b) => b.season.localeCompare(a.season) || a.name.localeCompare(b.name));

/**
 * The session to open a tournament on: one still being played, else the last one
 * won, so a cup between sessions shows its holders.
 */
export function currentSession(tournamentId: string, league: League, facultyId?: string) {
  const sessions = sessionsOf(tournamentId, league, facultyId);
  const inPlay = (c: Competition) => league.matches.some((m) => m.competitionId === c.id && (isLive(m) || m.status === "scheduled" || m.status === "postponed"));
  return sessions.find(inPlay) ?? sessions.find((c) => champion(c, league)) ?? sessions[0];
}

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
export const facultiesOf = (league: League) => league.teams.filter((t) => !t.facultyId).sort(byName);
export const departmentsOf = (facultyId: string, league: League) => league.teams.filter((t) => t.facultyId === facultyId).sort(byName);

/** Every match a team finished in one session, first to last. */
export const runOf = (teamId: string, competitionId: string, league: League) =>
  league.matches.filter((m) => m.competitionId === competitionId && m.status === "finished" && (m.homeTeamId === teamId || m.awayTeamId === teamId)).sort(byKickoff);

/** Whether any tournament has a match under way or still to play. */
export const hasMatches = (league: League) => league.matches.some((m) => m.competitionId && (isLive(m) || m.status === "scheduled"));

export type Outcome = "W" | "D" | "L";

/** Last five results, oldest first. A shoot-out win counts as a draw. */
export function form(teamId: string, league: League, competitionId?: string): Outcome[] {
  return league.matches
    .filter((m) => m.status === "finished" && (m.homeTeamId === teamId || m.awayTeamId === teamId) && (!competitionId || m.competitionId === competitionId))
    .sort(byKickoff)
    .slice(-5)
    .map((m) => {
      const s = score(m, league.events);
      const diff = m.homeTeamId === teamId ? s.home - s.away : s.away - s.home;
      return diff > 0 ? "W" : diff < 0 ? "L" : "D";
    });
}

export function topScorers(league: League, competitionId?: string) {
  const inScope = new Set(league.matches.filter((m) => m.status !== "void" && (!competitionId || m.competitionId === competitionId)).map((m) => m.id));
  const goals = new Map<string, number>();
  for (const e of league.events) {
    if ((e.kind === "goal" || e.kind === "penalty") && e.playerId && inScope.has(e.matchId)) goals.set(e.playerId, (goals.get(e.playerId) ?? 0) + 1);
  }
  return league.players
    .filter((p) => goals.has(p.id))
    .map((player) => ({ player, goals: goals.get(player.id)! }))
    .sort((a, b) => b.goals - a.goals || a.player.name.localeCompare(b.player.name));
}

export const byKickoff = (a: Match, b: Match) => a.kickoff.localeCompare(b.kickoff);
