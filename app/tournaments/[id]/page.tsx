import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LiveRefresh } from "@/components/live-refresh";
import { MatchRow } from "@/components/match";
import { Scorers } from "@/components/players";
import { LeagueTable } from "@/components/table";
import { getLeague } from "@/lib/data";
import { byKickoff, isLive, topScorers } from "@/lib/football";

export async function generateMetadata({ params }: PageProps<"/tournaments/[id]">): Promise<Metadata> {
  const [league, { id }] = await Promise.all([getLeague(), params]);
  return { title: league.competitions.find((c) => c.id === id)?.name ?? "Tournament not found" };
}

export default async function CompetitionPage({ params }: PageProps<"/tournaments/[id]">) {
  const [league, { id }] = await Promise.all([getLeague(), params]);
  const competition = league.competitions.find((c) => c.id === id);
  if (!competition) notFound();
  const matches = league.matches.filter((m) => m.competitionId === id).sort(byKickoff);
  const rounds = [...Map.groupBy(matches, (m) => m.round)];
  // Cups read latest round first; the final matters more than the opener.
  if (competition.format === "knockout") rounds.reverse();
  return (
    <>
      {matches.some(isLive) && <LiveRefresh />}
      <h1>{competition.name} <span className="muted">{competition.season}</span></h1>
      {competition.format === "league" && <section><LeagueTable competition={competition} league={league} /></section>}
      <div className="split">
        <div>
          {rounds.map(([round, list]) => (
            <section key={round}><h2>{round}</h2><ul className="list">{list.map((m) => <MatchRow key={m.id} match={m} league={league} showDay />)}</ul></section>
          ))}
          {!rounds.length && <p className="empty">No matches drawn yet.</p>}
        </div>
        <section><h2>Top scorers</h2><Scorers rows={topScorers(league, id).slice(0, 10)} league={league} /></section>
      </div>
    </>
  );
}
