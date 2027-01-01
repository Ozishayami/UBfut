import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { fullName, MatchRow, teamOf } from "@/components/match";
import { getLeague } from "@/lib/data";
import { POSITIONS } from "@/lib/format";
import { statsOf } from "@/lib/squads";

export async function generateMetadata({ params }: PageProps<"/players/[id]">): Promise<Metadata> {
  const [league, { id }] = await Promise.all([getLeague(), params]);
  return { title: league.players.find((p) => p.id === id)?.name ?? "Player not found" };
}

export default async function PlayerPage({ params }: PageProps<"/players/[id]">) {
  const [league, { id }] = await Promise.all([getLeague(), params]);
  const player = league.players.find((p) => p.id === id);
  if (!player) notFound();
  const { matches, tournaments, goals, yellow, red } = statsOf(id, league);
  const sides = [...new Set([player.teamId, ...league.squads.filter((s) => s.playerId === id).map((s) => s.teamId)])].map((t) => teamOf(league, t));
  return (
    <>
      <h1>{player.name}</h1>
      <p className="lede">{POSITIONS[player.position]}, {player.level} level</p>
      <dl className="facts">
        <div><dt>Matches</dt><dd>{matches.length}</dd></div>
        <div><dt>Goals</dt><dd>{goals}</dd></div>
        <div><dt>Tournaments</dt><dd>{tournaments.length}</dd></div>
        <div><dt>Yellow cards</dt><dd>{yellow}</dd></div>
        <div><dt>Red cards</dt><dd>{red}</dd></div>
      </dl>
      <div className="split even">
        <div><section>
          <h2>{sides.length > 1 ? "Plays for" : "Team"}</h2>
          <ul className="list more">{sides.map((t) => <li key={t.id}><Link href={`/teams/${t.id}`}>{fullName(t, league)}</Link></li>)}</ul>
          </section>
          {tournaments.length > 0 && <section>
            <h2>Tournaments played</h2>
            <ul className="list more">{tournaments.map((c) => <li key={c.id}><Link href={`/tournaments/${c.tournamentId}${c.facultyId ? `/${c.facultyId}` : ""}`}><b>{c.name}</b><small>{c.season}</small></Link></li>)}</ul>
          </section>}</div>
        <section><h2>Matches played</h2>{matches.length ? <ul className="list">{matches.map((m) => <MatchRow key={m.id} match={m} league={league} showDay />)}</ul> : <p className="empty">No matches yet.</p>}</section>
      </div>
    </>
  );
}
