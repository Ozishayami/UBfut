import { contextOf, teamOf, titleOf } from "./football.ts";
import { formatDay, formatTime } from "./format.ts";
import type { League, Match } from "./types.ts";

const HOUR = 3_600_000;

export type Notice = {
  match: Match;
  /** Names this notice for good, so nobody gets it twice. A new kick-off time makes new ones. */
  kind: string;
  title: string;
  body: string;
  /** Only for people who were already following by then. Null for everyone following now. */
  since: string | null;
  /** Pointless after this. */
  until: string;
};
export type Follower = { device: string; faculties: { id: string; since: string }[]; matches: { id: string; since: string }[] };

const when = (iso: string) => `${formatDay(iso)}, ${formatTime(iso)}`;

/** Everything worth telling followers right now: the day before, the hour before, and any change. */
export function noticesAt(league: League, now: Date): Notice[] {
  const t = now.getTime();
  const coming = league.matches.flatMap((match): Notice[] => {
    const left = Date.parse(match.kickoff) - t;
    if (match.status !== "scheduled" || left <= 0) return [];
    const notice = { match, title: titleOf(league, match), until: match.kickoff };
    if (left <= HOUR) return [{ ...notice, kind: `hour ${match.kickoff}`, body: `Kicks off at ${formatTime(match.kickoff)}. ${contextOf(league, match)}`, since: null }];
    // Late runs still send this, but not once it stops being news.
    if (left <= 24 * HOUR && left > 18 * HOUR) return [{ ...notice, kind: `day ${match.kickoff}`, body: `${when(match.kickoff)}. ${contextOf(league, match)}`, since: new Date(Date.parse(match.kickoff) - 24 * HOUR).toISOString() }];
    return [];
  });
  const changes = league.moves.flatMap((move): Notice[] => {
    const match = league.matches.find((m) => m.id === move.matchId);
    const until = new Date(move.to ?? Date.parse(move.at) + 24 * HOUR).toISOString();
    // A later move has already replaced this one.
    const latest = league.moves.filter((m) => m.matchId === move.matchId).at(-1) === move;
    if (!match || !latest || Date.parse(until) <= t || (move.kind === "postponed" && match.status !== "scheduled" && match.status !== "postponed")) return [];
    const body = move.kind === "voided" ? "Voided, so the result doesn’t count." : move.to ? `Moved to ${when(move.to)}.` : "Postponed. The new time isn’t set yet.";
    return [{ match, kind: `move ${move.id} ${move.to ?? "later"}`, title: titleOf(league, match), body, since: move.at, until }];
  });
  return [...changes, ...coming];
}

/** The faculties a match belongs to, through a faculty side or one of its departments. */
export function facultiesIn(league: League, match: Match) {
  return [match.homeTeamId, match.awayTeamId].flatMap((id) => {
    const team = teamOf(league, id);
    return league.guests.includes(team) ? [] : [team.facultyId ?? team.id];
  });
}

/** Whether someone asked to hear this: they follow a faculty in it, or asked about the match or the one it replays. */
export function wants(follower: Follower, notice: Notice, league: League) {
  const faculties = facultiesIn(league, notice.match);
  const asked = [
    ...follower.faculties.filter((f) => faculties.includes(f.id)),
    ...follower.matches.filter((m) => m.id === notice.match.id || m.id === notice.match.replayOf),
  ];
  return asked.some((a) => !notice.since || a.since <= notice.since);
}
