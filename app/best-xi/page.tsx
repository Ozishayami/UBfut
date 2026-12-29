import type { Metadata } from "next";
import Link from "next/link";
import { Ballot } from "@/components/ballot";
import { XiPitch } from "@/components/xi";
import { NOMINEES, outcome, SPOTS, stageOf, type Election, type Nominee } from "@/lib/best-xi";
import { getLeague } from "@/lib/data";
import { knownDevice } from "@/lib/device";
import { countVoters, countVotes, getElections, votesFrom } from "@/lib/elections";
import { formatDate, formatTime } from "@/lib/format";
import type { League } from "@/lib/types";

export const metadata: Metadata = { title: "Seasonal Best XI" };

const when = (iso: string) => `${formatDate(iso)}, ${formatTime(iso)}`;
/** Badge details, which still work if the team has since been removed. */
function shirt(n: Nominee, league: League) {
  const team = league.teams.find((t) => t.id === n.teamId);
  return { name: n.name, code: team?.code ?? n.teamName.slice(0, 3).toUpperCase(), color: team?.color ?? "#555555" };
}

export default async function BestXi({ searchParams }: PageProps<"/best-xi">) {
  const [league, elections, query] = await Promise.all([getLeague(), getElections(), searchParams]);
  const now = new Date();
  // Being put together isn't public yet.
  const shown = elections.filter((e) => stageOf(e, now) !== "nominating");
  const election = shown.find((e) => e.id === query.session) ?? shown[0];
  return (
    <>
      <h1>Seasonal Best XI</h1>
      {shown.length > 1 && (
        <nav className="filters" aria-label="Session">
          {shown.map((e) => <Link key={e.id} href={`/best-xi?session=${e.id}`} scroll={false} aria-current={e === election ? "true" : undefined}>{e.season}</Link>)}
        </nav>
      )}
      {!election ? <p className="empty">Voting opens at the end of the second semester. {NOMINEES} players are nominated, three for each position, and you choose the best of them.</p>
        : stageOf(election, now) === "voting" ? <Voting election={election} league={league} /> : <Result election={election} league={league} />}
    </>
  );
}

async function Voting({ election, league }: { election: Election; league: League }) {
  const voted = await votesFrom(election.id, await knownDevice());
  return (
    <section>
      <p className="lede">Choose the best player in each position for {election.season}. Voting closes {when(election.closesAt!)}, and the result shows then.{voted.length > 0 && " You’ve voted, and can change it until it closes."}</p>
      <Ballot key={election.id} electionId={election.id} voted={voted} choices={election.nominees.map((n) => ({ ...shirt(n, league), id: n.id, slot: n.slot, team: n.teamName }))} />
    </section>
  );
}

async function Result({ election, league }: { election: Election; league: League }) {
  const [votes, voters] = await Promise.all([countVotes(election.id), countVoters(election.id)]);
  const places = outcome(election, votes);
  const picks = Object.fromEntries(places.flatMap((p) => (p.winner ? [[p.slot, shirt(p.winner, league)]] : [])));
  return (
    <section>
      <p className="lede">The best eleven of {election.season}, chosen by {voters} {voters === 1 ? "person" : "people"}. Voting closed {formatDate(election.closesAt!)}.</p>
      <div className="lineups ballot">
        <div><XiPitch picks={picks} label={`Best eleven of ${election.season}`} /></div>
        <ul className="list tally">
          {places.map(({ slot, votes: total, ranked, winner, level }) => (
            <li key={slot}>
              <h2>{SPOTS.find((s) => s.slot === slot)!.name}</h2>
              {level.length > 1 && <p>Level on votes. An admin will settle it.</p>}
              {ranked.map((n) => {
                const share = total ? Math.round((n.votes / total) * 100) : 0;
                const known = league.players.some((p) => p.id === n.playerId);
                return (
                  <p key={n.id} data-won={n.id === winner?.id ? "" : undefined}>
                    <span>{known ? <Link href={`/players/${n.playerId}`}>{n.name}</Link> : n.name}<small>{n.teamName}</small></span>
                    <b>{share}%<span className="sr">{n.id === winner?.id ? ", winner" : ""}</span></b>
                    <i style={{ width: `${share}%` }} aria-hidden="true" />
                  </p>
                );
              })}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
