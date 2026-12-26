import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Lineups, MatchStats } from "@/components/lineups";
import { LiveRefresh } from "@/components/live-refresh";
import { Badge, eventText, nameOf, Scoreboard, teamOf } from "@/components/match";
import { getLeague } from "@/lib/data";
import type { League } from "@/lib/types";

export async function generateMetadata({ params }: PageProps<"/matches/[id]">): Promise<Metadata> {
  const [league, { id }] = await Promise.all([getLeague(), params]);
  const m = league.matches.find((x) => x.id === id);
  return { title: m ? `${teamOf(league, m.homeTeamId).name} v ${teamOf(league, m.awayTeamId).name}` : "Match not found" };
}

const LABEL = { goal: "Goal", penalty: "Goal", own_goal: "Goal", yellow: "Yellow card", red: "Red card" };
const TABS = [["summary", "Summary"], ["lineups", "Lineups"], ["stats", "Stats"]] as const;

export default async function MatchPage({ params, searchParams }: PageProps<"/matches/[id]">) {
  const [league, { id }, query] = await Promise.all([getLeague(), params, searchParams]);
  const match = league.matches.find((m) => m.id === id);
  if (!match) notFound();
  const started = match.status !== "scheduled" && match.status !== "postponed";
  const tab = TABS.find(([key]) => key === query.tab)?.[0] ?? (started ? "summary" : "lineups");
  return (
    <>
      {match.status !== "finished" && <LiveRefresh />}
      <Scoreboard match={match} league={league} />
      <nav className="tabs" aria-label="Match">
        {TABS.map(([key, label]) => <Link key={key} href={`/matches/${id}?tab=${key}`} scroll={false} aria-current={key === tab ? "true" : undefined}>{label}</Link>)}
      </nav>
      {tab === "lineups" ? <Lineups match={match} league={league} />
        : !started ? <p className="empty">This fills in once the match kicks off.</p>
        : tab === "stats" ? <MatchStats match={match} league={league} />
        : <Summary id={id} league={league} />}
    </>
  );
}

function Summary({ id, league }: { id: string; league: League }) {
  const items = [
    ...league.events.filter((e) => e.matchId === id).map((e) => ({ ...e, title: LABEL[e.kind], text: eventText(e, league) })),
    ...league.substitutions.filter((s) => s.matchId === id).map((s) => ({ ...s, title: "Substitution", text: `${nameOf(s.onId, league)} on for ${nameOf(s.offId, league)}` })),
  ].sort((a, b) => b.minute - a.minute);
  if (!items.length) return <p className="empty">Nothing to report yet.</p>;
  return (
    <ul className="list">
      {items.map((e) => (
        <li key={e.id} className="event">
          <b className="event-min">{e.minute}&#39;</b>
          <Badge team={teamOf(league, e.teamId)} />
          <span><b>{e.title}</b><small>{e.text}, {teamOf(league, e.teamId).name}</small></span>
        </li>
      ))}
    </ul>
  );
}
