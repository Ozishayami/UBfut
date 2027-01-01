import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Form, MatchRow, teamOf } from "@/components/match";
import { PlayerList } from "@/components/players";
import { Remind } from "@/components/remind";
import { getLeague } from "@/lib/data";
import { knownDevice } from "@/lib/device";
import { followedBy, pushKey } from "@/lib/push";
import { byKickoff, departmentsOf, form } from "@/lib/football";
import { squadFor } from "@/lib/squads";

export async function generateMetadata({ params }: PageProps<"/teams/[id]">): Promise<Metadata> {
  const [league, { id }] = await Promise.all([getLeague(), params]);
  return { title: league.teams.find((t) => t.id === id)?.name ?? "Team not found" };
}

export default async function TeamPage({ params }: PageProps<"/teams/[id]">) {
  const [league, { id }] = await Promise.all([getLeague(), params]);
  const team = league.teams.find((t) => t.id === id);
  if (!team) notFound();
  // The newest session with an approved card for this team.
  const session = league.competitions.filter((c) => league.squads.some((s) => s.competitionId === c.id && s.teamId === id)).sort((a, b) => b.season.localeCompare(a.season))[0];
  const squad = session ? squadFor(league, session.id, id) : [];
  const others = league.players.filter((p) => p.teamId === id && !squad.some((s) => s.id === p.id));
  const matches = league.matches.filter((m) => m.homeTeamId === id || m.awayTeamId === id).sort(byKickoff);
  const toPlay = matches.filter((m) => m.status !== "finished");
  const results = matches.filter((m) => m.status === "finished").reverse();
  const departments = departmentsOf(id, league);
  return (
    <>
      {team.facultyId && <p className="crumb"><Link href={`/teams/${team.facultyId}`}>{teamOf(league, team.facultyId).name}</Link></p>}
      <div className="title"><Badge team={team} large /><h1>{team.name}</h1><Form results={form(id, league)} /></div>
      {!team.facultyId && <Remind pushKey={pushKey()} kind="faculty" id={id} name={team.name} on={(await followedBy(await knownDevice())).faculties.includes(id)} />}
      {departments.length > 0 && (
        <section>
          <h2>Departments</h2>
          <ul className="departments">{departments.map((d) => <li key={d.id}><Link href={`/teams/${d.id}`}><Badge team={d} /><span>{d.name}</span></Link></li>)}</ul>
        </section>
      )}
      <div className="split">
        <div>
          {toPlay.length > 0 && <section><h2>Fixtures</h2><ul className="list">{toPlay.map((m) => <MatchRow key={m.id} match={m} league={league} showDay />)}</ul></section>}
          {results.length > 0 && <section><h2>Results</h2><ul className="list">{results.map((m) => <MatchRow key={m.id} match={m} league={league} showDay />)}</ul></section>}
          {!matches.length && <p className="empty">No matches scheduled yet.</p>}
        </div>
        <section>
          {session && <><h2>Squad</h2><p className="muted">{session.name} {session.season}</p><PlayerList players={squad} league={league} /></>}
          {(others.length > 0 || !session) && <><h2>{session ? "Other players" : "Players"}</h2>{others.length ? <PlayerList players={others} league={league} /> : <p className="empty">No players registered yet.</p>}</>}
        </section>
      </div>
    </>
  );
}
