import Link from "next/link";
import { formatDay, formatTime } from "@/lib/format";
import type { League, Match } from "@/lib/types";

/** Why the match is on when it is, and what happened to it if it was voided. */
export function Moves({ match, league }: { match: Match; league: League }) {
  const moves = league.moves.filter((m) => m.matchId === match.id);
  const when = (iso: string) => `${formatDay(iso)}, ${formatTime(iso)}`;
  const replay = league.matches.find((m) => m.replayOf === match.id);
  if (!moves.length && !match.replayOf && !replay) return null;
  return (
    <ul className="notes">
      {moves.map((m) => <li key={m.id}>{m.kind === "voided" ? "Voided, so this result doesn’t count." : m.to ? `Moved from ${when(m.from)} to ${when(m.to)}.` : `Postponed from ${when(m.from)}.`} {m.reason}</li>)}
      {replay && <li><Link href={`/matches/${replay.id}`}>{replay.status === "postponed" ? "Replay, time to come" : `Replay on ${when(replay.kickoff)}`}</Link></li>}
      {match.replayOf && <li>This is a replay. <Link href={`/matches/${match.replayOf}`}>See the voided match</Link></li>}
    </ul>
  );
}
