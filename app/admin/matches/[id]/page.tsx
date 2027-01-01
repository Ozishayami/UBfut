import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { TimingFields } from "@/components/timing-fields";
import { LiveRefresh } from "@/components/live-refresh";
import { eventText, nameOf, Scoreboard, teamOf } from "@/components/match";
import { Moves } from "@/components/moves";
import { requireStaff } from "@/lib/auth";
import { TimeOptions } from "@/components/time-options";
import { getPitch } from "@/lib/bookings";
import { getLeague } from "@/lib/data";
import { dayKey } from "@/lib/days";
import { clock, isLive, score } from "@/lib/football";
import { toLocalInput } from "@/lib/format";
import { onPitch } from "@/lib/lineups";
import { DEFAULT_HOURS, freeTimes } from "@/lib/schedule";
import { numberIn, squadFor } from "@/lib/squads";
import { addEvent, addSubstitution, moveMatch, postponeMatch, removeEvent, removeSubstitution, saveMatchDetails, savePenalties, voidMatch } from "../../actions";

export const metadata: Metadata = { title: "Score match" };

const NEXT = {
  scheduled: [["kick_off", "Start first half"]],
  first_half: [["half_time", "Half-time"], ["undo_kick_off", "Undo kick-off"]],
  half_time: [["second_half", "Start second half"], ["undo_half_time", "Undo half-time"]],
  second_half: [["full_time", "Full time"], ["undo_second_half", "Undo second half"]],
  finished: [["undo_full_time", "Reopen match"]],
  postponed: [],
  void: [],
} as const;
const KINDS = { goal: "Goal", penalty: "Penalty scored", own_goal: "Own goal", yellow: "Yellow card", red: "Red card" };

export default async function ScoreMatch({ params }: PageProps<"/admin/matches/[id]">) {
  const staff = await requireStaff();
  const [league, { id }, pitch] = await Promise.all([getLeague(), params, getPitch()]);
  const match = league.matches.find((m) => m.id === id);
  if (!match) notFound();
  const competition = league.competitions.find((c) => c.id === match.competitionId);
  const events = league.events.filter((e) => e.matchId === id).sort((a, b) => b.minute - a.minute);
  const subs = league.substitutions.filter((x) => x.matchId === id);
  const sides = [match.homeTeamId, match.awayTeamId].map((teamId) => ({ team: teamOf(league, teamId), lineup: league.lineups.find((l) => l.matchId === id && l.teamId === teamId) }));
  const label = (playerId: string) => `${numberIn(league, match, playerId) ?? ""} ${nameOf(playerId, league)}`;
  const s = score(match, events);
  const started = isLive(match) || match.status === "finished";
  const minute = clock(match, new Date())?.minute;
  const matchId = <input type="hidden" name="matchId" value={id} />;
  const now = new Date();
  // Postponing offers later times than the one it has; a replay can be as soon as today.
  const after = match.status === "scheduled" ? new Date(Date.parse(match.kickoff) + 1) : now;
  const times = freeTimes(league.matches, pitch ?? DEFAULT_HOURS, match, after, 14, id, now);
  const newTime = <label>New time<select name="when" required><TimeOptions times={times} today={dayKey(now)} /><option value="later">Decide later</option></select></label>;
  return (
    <>
      {isLive(match) && <LiveRefresh />}
      <Scoreboard match={match} league={league} />
      <Moves match={match} league={league} />
      <div className="steps">
        {NEXT[match.status].map(([step, label], i) => (
          <ActionForm key={step} action={moveMatch} submit={label} quiet={step.startsWith("undo") || i > 0} confirm={step.startsWith("undo") || step === "full_time" ? `${label}?` : undefined}>
            {matchId}<input type="hidden" name="step" value={step} />
          </ActionForm>
        ))}
      </div>
      {competition && <section>
        <h2>Lineups</h2>
        <ul className="list more">
          {sides.map(({ team, lineup }) => <li key={team.id}><Link href={`/admin/matches/${id}/lineup/${team.id}`}><b>{team.name}</b><small>{lineup ? `${lineup.formation}, published` : "Not set. Choose the formation and players"}</small></Link></li>)}
        </ul>
      </section>}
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
                      {squadFor(league, match.competitionId, t).map((p) => <option key={p.id} value={p.id}>{p.number} {p.name}</option>)}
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
      {started && sides.some((x) => x.lineup) && (
        <section>
          <h2>Substitutions</h2>
          <div className="split even subs">
            {sides.map(({ team, lineup }) => {
              if (!lineup) return null;
              const bench = lineup.bench.filter((p) => !subs.some((x) => x.onId === p));
              return (
                <div key={team.id}>
                  <h3>{team.name}</h3>
                  {bench.length > 0 ? (
                    <ActionForm action={addSubstitution} submit="Make substitution" className="stack">
                      {matchId}<input type="hidden" name="teamId" value={team.id} />
                      <label>Going off<select name="offId" required defaultValue=""><option value="" disabled>Choose a player</option>{onPitch(lineup, subs, events).map((p) => <option key={p} value={p}>{label(p)}</option>)}</select></label>
                      <label>Coming on<select name="onId" required defaultValue=""><option value="" disabled>Choose a player</option>{bench.map((p) => <option key={p} value={p}>{label(p)}</option>)}</select></label>
                      <label>Minute<input type="number" name="minute" min={1} max={130} required defaultValue={minute} /></label>
                    </ActionForm>
                  ) : <p className="empty">No one left on the bench.</p>}
                  <ul className="list">{subs.filter((x) => x.teamId === team.id).map((x) => (
                    <li key={x.id} className="event">
                      <b className="event-min">{x.minute}&#39;</b>
                      <span><b>{nameOf(x.onId, league)}</b><small>on for {nameOf(x.offId, league)}</small></span>
                      <ActionForm action={removeSubstitution} submit="Remove" quiet confirm="Remove this substitution?"><input type="hidden" name="id" value={x.id} /></ActionForm>
                    </li>
                  ))}</ul>
                </div>
              );
            })}
          </div>
        </section>
      )}
      {competition?.format === "knockout" && match.status === "finished" && s.home === s.away && (
        <section>
          <h2>Penalty shoot-out</h2>
          <ActionForm action={savePenalties} submit="Save shoot-out" className="stack">
            {matchId}
            <label>{teamOf(league, match.homeTeamId).name}<input type="number" name="homePens" min={0} max={50} required defaultValue={match.homePens ?? undefined} /></label>
            <label>{teamOf(league, match.awayTeamId).name}<input type="number" name="awayPens" min={0} max={50} required defaultValue={match.awayPens ?? undefined} /></label>
          </ActionForm>
        </section>
      )}
      {staff.admin && match.status !== "void" && (
        <section>
          <h2>{started ? "Void this match" : match.status === "postponed" ? "Set a new time" : "Postpone"}</h2>
          <ActionForm action={started ? voidMatch : postponeMatch} submit={started ? "Void and replay" : match.status === "postponed" ? "Set new time" : "Postpone"} confirm={started ? "Void this match? Its result stops counting and this can’t be undone." : undefined} className="stack">
            {matchId}
            {newTime}
            <label>Reason{!started && ", if you want it shown"}<input name="reason" maxLength={200} required={started} /></label>
          </ActionForm>
          <p className="muted">Only times when the pitch is free are listed. {started ? "The voided match stays in the match history with its goals and cards." : "The reason shows on the match page."}</p>
        </section>
      )}
      {match.status !== "void" && <section>
        <h2>Match details</h2>
        <ActionForm action={saveMatchDetails} submit="Save details" className="stack" key={`${match.kickoff} ${match.venue} ${match.round} ${match.halfMinutes} ${match.breakMinutes}`}>
          {matchId}
          {staff.admin && match.status !== "postponed" && <label>Kick-off<input type="datetime-local" name="kickoff" required defaultValue={toLocalInput(match.kickoff)} /></label>}
          <TimingFields timing={match} />
          <label>Venue<input name="venue" required defaultValue={match.venue} /></label>
          {competition && <label>Round<input name="round" required defaultValue={match.round} /></label>}
        </ActionForm>
      </section>}
      <p className="back"><Link href="/admin">Staff area</Link></p>
    </>
  );
}
