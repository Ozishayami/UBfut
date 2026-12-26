import Link from "next/link";
import { LiveRefresh } from "@/components/live-refresh";
import { MatchRow, Scoreboard } from "@/components/match";
import { Scorers } from "@/components/players";
import { LeagueTable } from "@/components/table";
import { getLeague } from "@/lib/data";
import { byKickoff, isLive, topScorers } from "@/lib/football";

export default async function Matches() {
  const league = await getLeague();
  const live = league.matches.filter(isLive).sort(byKickoff);
  const next = league.matches.filter((m) => m.status === "scheduled").sort(byKickoff);
  const results = league.matches.filter((m) => m.status === "finished").sort(byKickoff).reverse();
  const lead = live[0] ?? next[0] ?? results[0];
  const table = league.competitions.find((c) => c.format === "league");
  if (!lead) return <><h1>Matches</h1><p className="empty">No fixtures yet. They will show here once the season is drawn up.</p></>;
  const otherLive = live.filter((m) => m !== lead);
  const upcoming = next.filter((m) => m !== lead).slice(0, 4);
  const latest = results.filter((m) => m !== lead).slice(0, 4);
  return (
    <>
      {/* Also polls before kick-off so the page flips to live on its own. */}
      <LiveRefresh />
      <Scoreboard match={lead} league={league} link />
      <div className="split">
        <div>
          {otherLive.length > 0 && <section><h2>Also live</h2><ul className="list">{otherLive.map((m) => <MatchRow key={m.id} match={m} league={league} />)}</ul></section>}
          {upcoming.length > 0 && <section><div className="head"><h2>Next up</h2><Link href="/fixtures">All fixtures</Link></div><ul className="list">{upcoming.map((m) => <MatchRow key={m.id} match={m} league={league} showDay />)}</ul></section>}
          {latest.length > 0 && <section><div className="head"><h2>Latest results</h2><Link href="/fixtures?show=results">All results</Link></div><ul className="list">{latest.map((m) => <MatchRow key={m.id} match={m} league={league} showDay />)}</ul></section>}
        </div>
        <div>
          {table && <section><div className="head"><h2>{table.name}</h2><Link href={`/tournaments/${table.id}`}>Full table</Link></div><LeagueTable competition={table} league={league} compact /></section>}
          <section><h2>Top scorers</h2><Scorers rows={topScorers(league).slice(0, 5)} league={league} /></section>
        </div>
      </div>
    </>
  );
}
