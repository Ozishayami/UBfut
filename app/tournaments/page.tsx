import type { Metadata } from "next";
import Link from "next/link";
import { MatchDays } from "@/components/match";
import { LeagueTable } from "@/components/table";
import { getLeague } from "@/lib/data";
import { byKickoff } from "@/lib/football";

export const metadata: Metadata = { title: "Tournament" };

export default async function Competitions() {
  const league = await getLeague();
  return (
    <>
      <h1>Tournament</h1>
      {!league.competitions.length && <p className="empty">No tournaments have been set up yet.</p>}
      {league.competitions.map((c) => {
        const upcoming = league.matches.filter((m) => m.competitionId === c.id && m.status !== "finished").sort(byKickoff).slice(0, 4);
        return (
          <section key={c.id}>
            <div className="head"><h2>{c.name} <span className="muted">{c.season}</span></h2><Link href={`/tournaments/${c.id}`}>{c.format === "league" ? "Table, scorers and matches" : "Rounds and scorers"}</Link></div>
            {c.format === "league" ? <LeagueTable competition={c} league={league} /> : upcoming.length ? <MatchDays matches={upcoming} league={league} /> : <p className="empty">No matches left to play.</p>}
          </section>
        );
      })}
    </>
  );
}
