import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { fullName, MatchRow, teamOf } from "@/components/match";
import { getLeague } from "@/lib/data";
import { byKickoff } from "@/lib/football";
import { POSITIONS } from "@/lib/format";

export async function generateMetadata({ params }: PageProps<"/players/[id]">): Promise<Metadata> {
  const [league, { id }] = await Promise.all([getLeague(), params]);
  return { title: league.players.find((p) => p.id === id)?.name ?? "Player not found" };
}

export default async function PlayerPage({ params }: PageProps<"/players/[id]">) {
  const [league, { id }] = await Promise.all([getLeague(), params]);
  const player = league.players.find((p) => p.id === id);
  if (!player) notFound();
  const team = teamOf(league, player.teamId);
  const voided = new Set(league.matches.filter((m) => m.status === "void").map((m) => m.id));
  const events = league.events.filter((e) => e.playerId === id && !voided.has(e.matchId));
  const count = (...kinds: string[]) => events.filter((e) => kinds.includes(e.kind)).length;
  const scoredIn = league.matches.filter((m) => events.some((e) => e.matchId === m.id && (e.kind === "goal" || e.kind === "penalty"))).sort(byKickoff).reverse();
  return (
    <>
      <div className="title">
        <span className="shirt shirt-l">{player.shirtNumber}</span>
        <h1>{player.name}</h1>
      </div>
      <dl className="facts">
        <div><dt>Team</dt><dd><Link href={`/teams/${team.id}`}>{fullName(team, league)}</Link></dd></div>
        <div><dt>Position</dt><dd>{POSITIONS[player.position]}</dd></div>
        <div><dt>Level</dt><dd>{player.level}</dd></div>
        <div><dt>Goals</dt><dd>{count("goal", "penalty")}</dd></div>
        <div><dt>Yellow cards</dt><dd>{count("yellow")}</dd></div>
        <div><dt>Red cards</dt><dd>{count("red")}</dd></div>
      </dl>
      <section><h2>Scored in</h2>{scoredIn.length ? <ul className="list">{scoredIn.map((m) => <MatchRow key={m.id} match={m} league={league} showDay />)}</ul> : <p className="empty">No goals yet.</p>}</section>
    </>
  );
}
