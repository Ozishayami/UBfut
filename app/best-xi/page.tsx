import type { Metadata } from "next";
import Link from "next/link";
import { Ballot } from "@/components/ballot";
import { XiPitch } from "@/components/xi";
import { NOMINEES, outcome, SPOTS, stageOf, VOTE_PRICE, type Election, type Nominee } from "@/lib/best-xi";
import { getLeague } from "@/lib/data";
import { countVotes, getElections } from "@/lib/elections";
import { formatDate, formatTime } from "@/lib/format";
import { naira } from "@/lib/slots";
import type { League } from "@/lib/types";

export const metadata: Metadata = { title: "Seasonal Best XI" };

const when = (iso: string) => `${formatDate(iso)}, ${formatTime(iso)}`;
/** Badge details, which still work if the team has since been removed. */
function shirt(n: Nominee, league: League) {
  const team = league.teams.find((t) => t.id === n.teamId);
  return { name: n.name, code: team?.code ?? n.teamName.slice(0, 3).toUpperCase(), color: team?.color ?? "#555555" };
}

/** What to say when someone comes back from paying. */
const PAYMENT: Record<string, string | undefined> = {
  paid: "Payment received. Your votes are in.",
  late: "Voting closed before your payment went through, so those votes don’t count. An admin will refund you.",
  waiting: "Your payment hasn’t been confirmed. If you were charged, your votes will count once it is. If you cancelled, nothing was charged.",
};

export default async function BestXi({ searchParams }: PageProps<"/best-xi">) {
  const [league, elections, query] = await Promise.all([getLeague(), getElections(), searchParams]);
  const now = new Date();
  // Being put together isn't public yet.
  const shown = elections.filter((e) => stageOf(e, now) !== "nominating");
  const election = shown.find((e) => e.id === query.session) ?? shown[0];
  const payment = typeof query.payment === "string" ? PAYMENT[query.payment] : undefined;
  return (
    <>
      <h1>Seasonal Best XI</h1>
      {payment && <p className="empty" role="status">{payment}</p>}
      {shown.length > 1 && (
        <nav className="filters" aria-label="Session">
          {shown.map((e) => <Link key={e.id} href={`/best-xi?session=${e.id}`} scroll={false} aria-current={e === election ? "true" : undefined}>{e.season}</Link>)}
        </nav>
      )}
      {!election ? <p className="empty">Voting opens at the end of the second semester. {NOMINEES} players are nominated, three for each position. Anyone can vote, and each vote costs {naira(VOTE_PRICE)}.</p>
        : stageOf(election, now) === "voting" ? <Voting election={election} league={league} /> : <Result election={election} league={league} />}
    </>
  );
}

function Voting({ election, league }: { election: Election; league: League }) {
  return (
    <section>
      <p className="lede">Vote for the best players of {election.season}. Each vote costs {naira(VOTE_PRICE)}, and you can vote as many times as you like. Voting closes {when(election.closesAt!)}, and the result shows then.</p>
      <Ballot key={election.id} electionId={election.id} choices={election.nominees.map((n) => ({ ...shirt(n, league), id: n.id, slot: n.slot, team: n.teamName }))} />
    </section>
  );
}

async function Result({ election, league }: { election: Election; league: League }) {
  const places = outcome(election, await countVotes(election.id));
  const total = places.reduce((sum, p) => sum + p.votes, 0);
  const picks = Object.fromEntries(places.flatMap((p) => (p.winner ? [[p.slot, shirt(p.winner, league)]] : [])));
  return (
    <section>
      <p className="lede">The best eleven of {election.season}, from {total.toLocaleString("en-NG")} {total === 1 ? "vote" : "votes"}. Voting closed {formatDate(election.closesAt!)}.</p>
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
