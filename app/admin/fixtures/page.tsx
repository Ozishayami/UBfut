import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { competitionOf, teamOf } from "@/components/match";
import { TeamOptions } from "@/components/team-options";
import { requireStaff } from "@/lib/auth";
import { getLeague } from "@/lib/data";
import { byKickoff } from "@/lib/football";
import { formatDay, formatTime } from "@/lib/format";
import { addFixture, removeFixture } from "../actions";

export const metadata: Metadata = { title: "Manage fixtures" };

export default async function ManageFixtures() {
  await requireStaff();
  const league = await getLeague();
  const toPlay = league.matches.filter((m) => m.status === "scheduled" || m.status === "postponed").sort(byKickoff);
  const teams = <TeamOptions league={league} />;
  const blank = <option value="" disabled>Choose</option>;
  return (
    <>
      <h1>Fixtures</h1>
      <div className="split">
        <section>
          <h2>To play</h2>
          {toPlay.length ? <ul className="list">{toPlay.map((m) => (
            <li key={m.id} className="event">
              <span><b><Link href={`/admin/matches/${m.id}`}>{teamOf(league, m.homeTeamId).name} v {teamOf(league, m.awayTeamId).name}</Link></b><small>{formatDay(m.kickoff)}, {formatTime(m.kickoff)}. {competitionOf(league, m).name}, {m.round}</small></span>
              <ActionForm action={removeFixture} submit="Remove" quiet confirm="Remove this fixture?"><input type="hidden" name="id" value={m.id} /></ActionForm>
            </li>
          ))}</ul> : <p className="empty">No fixtures left to play.</p>}
        </section>
        <section>
          <h2>Add fixture</h2>
          <ActionForm action={addFixture} submit="Add fixture" className="stack">
            <label>Tournament<select name="competitionId" required defaultValue="">{blank}{league.competitions.map((c) => <option key={c.id} value={c.id}>{c.name} {c.season}</option>)}</select></label>
            <label>Round<input name="round" required placeholder="Round 5" /></label>
            <label>Home team<select name="homeTeamId" required defaultValue="">{blank}{teams}</select></label>
            <label>Away team<select name="awayTeamId" required defaultValue="">{blank}{teams}</select></label>
            <label>Kick-off<input type="datetime-local" name="kickoff" required /></label>
            <label>Venue<input name="venue" required defaultValue="University pitch" /></label>
          </ActionForm>
        </section>
      </div>
      <p className="back"><Link href="/admin">Staff area</Link></p>
    </>
  );
}
