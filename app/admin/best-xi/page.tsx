import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { requireStaff } from "@/lib/auth";
import { NOMINEES, outcome, PER_SPOT, SPOTS, stageOf } from "@/lib/best-xi";
import { getLeague } from "@/lib/data";
import { countVotes, getElections, takings } from "@/lib/elections";
import { formatDate, formatTime, POSITIONS, toLocalInput } from "@/lib/format";
import { paymentsReady } from "@/lib/paystack";
import { naira } from "@/lib/slots";
import { addNominee, closeVoting, openVoting, removeNominee, settleLevel, startElection } from "../actions";

export const metadata: Metadata = { title: "Manage Best XI" };

export default async function ManageBestXi({ searchParams }: PageProps<"/admin/best-xi">) {
  const staff = await requireStaff();
  const [league, elections, query] = await Promise.all([getLeague(), getElections(), searchParams]);
  const now = new Date();
  const election = elections.find((e) => e.id === query.session) ?? elections[0];
  const stage = election && stageOf(election, now);
  const spot = SPOTS.find((s) => String(s.slot) === query.spot) ?? SPOTS.find((s) => (election?.nominees.filter((n) => n.slot === s.slot).length ?? 0) < PER_SPOT) ?? SPOTS[0];
  const id = <input type="hidden" name="electionId" value={election?.id} />;
  const back = <p className="back"><Link href="/admin">Staff area</Link></p>;
  if (!staff.admin) return <><h1>Best XI</h1><p className="empty">Only an admin can run the Best XI election.</p>{back}</>;
  const here = election?.nominees.filter((n) => n.slot === spot.slot) ?? [];
  const nominated = new Set(election?.nominees.map((n) => n.playerId));
  const eligible = league.players.filter((p) => p.position === spot.plays && !nominated.has(p.id));
  const complete = election?.nominees.length === NOMINEES;
  const level = stage === "closed" ? outcome(election, await countVotes(election.id)).filter((p) => p.level.length > 1) : [];
  const money = election && stage !== "nominating" ? await takings(election.id) : null;
  return (
    <>
      <h1>Best XI {election?.season}</h1>
      {elections.length > 1 && <nav className="filters" aria-label="Session">{elections.map((e) => <Link key={e.id} href={`/admin/best-xi?session=${e.id}`} aria-current={e === election ? "true" : undefined}>{e.season}</Link>)}</nav>}
      <div className="split even">
        {election && stage === "nominating" && (
          <section>
            <h2>Nominees <span className="muted">{election.nominees.length} of {NOMINEES}</span></h2>
            <nav className="spots" aria-label="Position">
              {SPOTS.map((s) => <Link key={s.slot} href={`/admin/best-xi?session=${election.id}&spot=${s.slot}`} scroll={false} aria-current={s === spot ? "true" : undefined}>{s.name}<small>{election.nominees.filter((n) => n.slot === s.slot).length} of {PER_SPOT}</small></Link>)}
            </nav>
            <h3>{spot.name}</h3>
            {here.length > 0 && <ul className="list">{here.map((n) => (
              <li key={n.id} className="event"><span><b>{n.name}</b><small>{n.teamName}</small></span><ActionForm action={removeNominee} submit="Remove" quiet><input type="hidden" name="id" value={n.id} /></ActionForm></li>
            ))}</ul>}
            {here.length < PER_SPOT && (
              <ActionForm key={spot.slot} action={addNominee} submit="Add nominee" className="stack">
                {id}<input type="hidden" name="slot" value={spot.slot} />
                <label>Player
                  <select name="playerId" required defaultValue="">
                    <option value="" disabled>Choose a player</option>
                    {league.teams.map((t) => {
                      const squad = eligible.filter((p) => p.teamId === t.id);
                      return squad.length > 0 && <optgroup key={t.id} label={t.name}>{squad.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup>;
                    })}
                  </select>
                </label>
              </ActionForm>
            )}
            <p className="muted">Only players registered as a {POSITIONS[spot.plays].toLowerCase()} are listed.</p>
          </section>
        )}
        {election && stage === "closed" && (
          <section>
            <h2>Voting closed</h2>
            <p>Closed {formatDate(election.closesAt!)}. <Link href={`/best-xi?session=${election.id}`}>See the result</Link></p>
            <p>{money!.votes.toLocaleString("en-NG")} votes, {naira(money!.naira)}.</p>
            {money!.late.length > 0 && <>
              <h3>Refund these</h3>
              <p className="muted">Paid after voting closed, so the votes don’t count. Refund them in Paystack.</p>
              <ul className="list">{money!.late.map((o) => <li key={o.id} className="event"><span><b>{naira(o.amount)}</b><small>{o.id}</small></span></li>)}</ul>
            </>}
            {level.map((p) => (
              <ActionForm key={p.slot} action={settleLevel} submit="Choose winner" className="stack">
                <p><b>{SPOTS.find((s) => s.slot === p.slot)!.name}</b> is level on votes.</p>
                <label>Winner<select name="id" required defaultValue=""><option value="" disabled>Choose</option>{p.level.map((n) => <option key={n.id} value={n.id}>{n.name}, {n.teamName}</option>)}</select></label>
              </ActionForm>
            ))}
          </section>
        )}
        {election && stage !== "closed" && (
          <section>
            <h2>Voting</h2>
            {stage === "voting" && <p>Open until {formatDate(election.closesAt!)}, {formatTime(election.closesAt!)}. {money!.votes.toLocaleString("en-NG")} votes so far, {naira(money!.naira)}. Who is ahead stays hidden until it closes.</p>}
            {!paymentsReady() ? <p className="empty">Votes are paid for, so voting can open once Paystack is connected.</p> : complete ? (
              <ActionForm key={stage} action={openVoting} submit={stage === "voting" ? "Change closing time" : "Open voting"} keep confirm={stage === "voting" ? undefined : "Open voting? The nominees can’t be changed after that."} className="stack">
                {id}<label>Voting closes<input type="datetime-local" name="closes" required defaultValue={election.closesAt ? toLocalInput(election.closesAt) : undefined} /></label>
              </ActionForm>
            ) : <p className="empty">Voting can open once every position has {PER_SPOT} nominees.</p>}
            {stage === "voting" && <ActionForm action={closeVoting} submit="Close voting now" quiet confirm="Close voting now? The result shows straight away and it can’t be reopened.">{id}</ActionForm>}
          </section>
        )}
        {stage !== "nominating" && stage !== "voting" && (
          <section>
            <h2>Start a session</h2>
            <ActionForm action={startElection} submit="Start nominations" className="stack"><label>Session<input name="season" required maxLength={20} placeholder="2026/27" /></label></ActionForm>
          </section>
        )}
      </div>
      {back}
    </>
  );
}
