import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { LiveRefresh } from "@/components/live-refresh";
import { competitionOf, eventText, Scoreboard, teamOf } from "@/components/match";
import { requireStaff } from "@/lib/auth";
import { getLeague } from "@/lib/data";
import { clock, isLive, score } from "@/lib/football";
import { toLocalInput } from "@/lib/format";
import { addEvent, moveMatch, removeEvent, saveMatchDetails, savePenalties } from "../../actions";

export const metadata: Metadata = { title: "Score match" };

const NEXT = {
  scheduled: [["kick_off", "Start first half"], ["postpone", "Postpone"]],
  first_half: [["half_time", "Half-time"], ["undo_kick_off", "Undo kick-off"]],
  half_time: [["second_half", "Start second half"], ["undo_half_time", "Undo half-time"]],
  second_half: [["full_time", "Full time"], ["undo_second_half", "Undo second half"]],
  finished: [["undo_full_time", "Reopen match"]],
  postponed: [["reinstate", "Put back on"]],
} as const;
const KINDS = { goal: "Goal", penalty: "Penalty scored", own_goal: "Own goal", yellow: "Yellow card", red: "Red card" };

export default async function ScoreMatch({ params }: PageProps<"/admin/matches/[id]">) {
  await requireStaff();
  const [league, { id }] = await Promise.all([getLeague(), params]);
  const match = league.matches.find((m) => m.id === id);
  if (!match) notFound();
  const competition = competitionOf(league, match);
  const events = league.events.filter((e) => e.matchId === id).sort((a, b) => b.minute - a.minute);
  const s = score(match, events);
  const started = isLive(match) || match.status === "finished";
  const minute = clock(match, competition.halfMinutes, new Date())?.minute;
  const matchId = <input type="hidden" name="matchId" value={id} />;
  return (
    <>
      {isLive(match) && <LiveRefresh />}
      <Scoreboard match={match} league={league} />
      <div className="steps">
        {NEXT[match.status].map(([step, label], i) => (
          <ActionForm key={step} action={moveMatch} submit={label} quiet={step.startsWith("undo") || i > 0} confirm={step.startsWith("undo") || step === "full_time" ? `${label}?` : undefined}>
            {matchId}<input type="hidden" name="step" value={step} />
          </ActionForm>
        ))}
      </div>
      {started && (
        <div className="split even">
          <section>
            <h2>Add goal or card</h2>
            <ActionForm action={addEvent} submit="Add event" className="stack">
              {matchId}
              <label>What happened<select name="kind">{Object.entries(KINDS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}</select></label>
              <label>Player
                <select name="who" required defaultValue="">
                  <option value="" disabled>Choose a player</option>
                  {[match.homeTeamId, match.awayTeamId].map((t) => (
                    <optgroup key={t} label={teamOf(league, t).name}>
                      {league.players.filter((p) => p.teamId === t).map((p) => <option key={p.id} value={p.id}>{p.shirtNumber} {p.name}</option>)}
                      <option value={`team:${t}`}>Player not known ({teamOf(league, t).name})</option>
                    </optgroup>
                  ))}
                </select>
              </label>
              <label>Minute<input type="number" name="minute" min={1} max={130} required defaultValue={minute} /></label>
            </ActionForm>
          </section>
          <section>
            <h2>Events</h2>
            {events.length ? <ul className="list">{events.map((e) => (
              <li key={e.id} className="event">
                <b className="event-min">{e.minute}&#39;</b>
                <span><b>{KINDS[e.kind]}</b><small>{eventText(e, league)}, {teamOf(league, e.teamId).name}</small></span>
                <ActionForm action={removeEvent} submit="Remove" quiet confirm="Remove this event?"><input type="hidden" name="id" value={e.id} /></ActionForm>
              </li>
            ))}</ul> : <p className="empty">No goals or cards yet.</p>}
          </section>
        </div>
      )}
      {competition.format === "knockout" && match.status === "finished" && s.home === s.away && (
        <section>
          <h2>Penalty shoot-out</h2>
          <ActionForm action={savePenalties} submit="Save shoot-out" className="stack">
            {matchId}
            <label>{teamOf(league, match.homeTeamId).name}<input type="number" name="homePens" min={0} max={50} required defaultValue={match.homePens ?? undefined} /></label>
            <label>{teamOf(league, match.awayTeamId).name}<input type="number" name="awayPens" min={0} max={50} required defaultValue={match.awayPens ?? undefined} /></label>
          </ActionForm>
        </section>
      )}
      <section>
        <h2>Match details</h2>
        <ActionForm action={saveMatchDetails} submit="Save details" className="stack" key={match.kickoff + match.venue + match.round}>
          {matchId}
          <label>Kick-off<input type="datetime-local" name="kickoff" required defaultValue={toLocalInput(match.kickoff)} /></label>
          <label>Venue<input name="venue" required defaultValue={match.venue} /></label>
          <label>Round<input name="round" required defaultValue={match.round} /></label>
        </ActionForm>
      </section>
      <p className="back"><Link href="/admin">Staff area</Link></p>
    </>
  );
}
