import type { Metadata } from "next";
import Link from "next/link";
import { LiveRefresh } from "@/components/live-refresh";
import { teamOf } from "@/components/match";
import { getLeague } from "@/lib/data";
import { byKickoff, champion, isLive, sessionsOf } from "@/lib/football";
import { formatDay } from "@/lib/format";
import type { League, Tournament } from "@/lib/types";

export const metadata: Metadata = { title: "Tournament" };

/** The one thing worth knowing about a cup right now. */
function status(tournament: Tournament, league: League) {
  const sessions = sessionsOf(tournament.id, league);
  const ids = new Set(sessions.map((c) => c.id));
  const matches = league.matches.filter((m) => ids.has(m.competitionId)).sort(byKickoff);
  const live = matches.filter(isLive).length;
  if (live) return <span className="live">{live} live now</span>;
  const next = matches.find((m) => m.status === "scheduled");
  if (next) return `Next match ${formatDay(next.kickoff)}`;
  for (const c of sessions) {
    const winner = champion(c, league);
    if (winner) return `${c.season} winners: ${teamOf(league, winner).name}`;
  }
  return sessions.length ? "No matches scheduled" : "Not started yet";
}

export default async function Tournaments() {
  const league = await getLeague();
  return (
    <>
      <LiveRefresh />
      <h1>Tournament</h1>
      <ul className="cups">
        {league.tournaments.map((t) => (
          <li key={t.id}>
            <Link href={`/tournaments/${t.id}`}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 4h9v5.5a4.5 4.5 0 01-9 0zM7.5 6H4.2c0 3.4 1.2 5.5 4 6M16.5 6h3.3c0 3.4-1.2 5.5-4 6M12 14v5.5M8.5 20h7" /></svg>
              <span><b>{t.name}</b>{t.played && <small>{t.played}</small>}</span>
              <span className="cup-status">{status(t, league)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
