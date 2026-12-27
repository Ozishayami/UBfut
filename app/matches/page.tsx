import type { Metadata } from "next";
import Link from "next/link";
import { LiveRefresh } from "@/components/live-refresh";
import { MatchDays, MatchRow } from "@/components/match";
import { getLeague } from "@/lib/data";
import { byKickoff, isLive } from "@/lib/football";

export const metadata: Metadata = { title: "Matches" };

const UPCOMING = 12;

export default async function Matches() {
  const league = await getLeague();
  const live = league.matches.filter(isLive).sort(byKickoff);
  const toPlay = league.matches.filter((m) => m.status === "scheduled").sort(byKickoff);
  return (
    <>
      {/* Also polls before kick-off, so a match moves to Live on its own. */}
      <LiveRefresh />
      <div className="head"><h1>Matches</h1><Link href="/fixtures?show=results">Results</Link></div>
      {live.length > 0 && (
        <section>
          <h2>Live</h2>
          <ul className="list">{live.map((m) => <MatchRow key={m.id} match={m} league={league} />)}</ul>
        </section>
      )}
      <section>
        <h2>To be played</h2>
        {toPlay.length ? <MatchDays matches={toPlay.slice(0, UPCOMING)} league={league} /> : <p className="empty">No matches scheduled right now. New fixtures will show here.</p>}
      </section>
      {toPlay.length > UPCOMING && <section className="head"><Link href="/fixtures">See all {toPlay.length} fixtures</Link></section>}
    </>
  );
}
