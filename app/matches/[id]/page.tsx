import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LiveRefresh } from "@/components/live-refresh";
import { Badge, eventText, Scoreboard, teamOf } from "@/components/match";
import { PlayerList } from "@/components/players";
import { getLeague } from "@/lib/data";

export async function generateMetadata({ params }: PageProps<"/matches/[id]">): Promise<Metadata> {
  const [league, { id }] = await Promise.all([getLeague(), params]);
  const m = league.matches.find((x) => x.id === id);
  return { title: m ? `${teamOf(league, m.homeTeamId).name} v ${teamOf(league, m.awayTeamId).name}` : "Match not found" };
}

const LABEL = { goal: "Goal", penalty: "Goal", own_goal: "Goal", yellow: "Yellow card", red: "Red card" };

export default async function MatchPage({ params }: PageProps<"/matches/[id]">) {
  const [league, { id }] = await Promise.all([getLeague(), params]);
  const match = league.matches.find((m) => m.id === id);
  if (!match) notFound();
  const events = league.events.filter((e) => e.matchId === id).sort((a, b) => b.minute - a.minute);
  return (
    <>
      {match.status !== "finished" && <LiveRefresh />}
      <Scoreboard match={match} league={league} />
      {match.status !== "scheduled" && match.status !== "postponed" && (
        <section>
          <h2>Match events</h2>
          {events.length ? (
            <ul className="list">
              {events.map((e) => (
                <li key={e.id} className="event">
                  <b className="event-min">{e.minute}&#39;</b>
                  <Badge team={teamOf(league, e.teamId)} />
                  <span><b>{LABEL[e.kind]}</b><small>{eventText(e, league)}, {teamOf(league, e.teamId).name}</small></span>
                </li>
              ))}
            </ul>
          ) : <p className="empty">Nothing to report yet.</p>}
        </section>
      )}
      <div className="split even">
        {[match.homeTeamId, match.awayTeamId].map((teamId) => (
          <section key={teamId}>
            <div className="head"><h2>{teamOf(league, teamId).name} squad</h2><Link href={`/teams/${teamId}`}>Team page</Link></div>
            <PlayerList players={league.players.filter((p) => p.teamId === teamId)} league={league} />
          </section>
        ))}
      </div>
    </>
  );
}
