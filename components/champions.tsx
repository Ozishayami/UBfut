import Link from "next/link";
import { champion, runOf, score } from "@/lib/football";
import { formatDate } from "@/lib/format";
import type { Competition, League } from "@/lib/types";
import { Badge, teamOf } from "./match";

/** Who won a session and every match they played on the way. Renders nothing while it is undecided. */
export function Champions({ competition, league, current }: { competition: Competition; league: League; current: boolean }) {
  const winnerId = champion(competition, league);
  if (!winnerId) return null;
  const winner = teamOf(league, winnerId);
  return (
    <>
      <section className="winners">
        <Badge team={winner} large />
        <div>
          <p>{current ? `Last winners, ${competition.season}` : `Winners, ${competition.season}`}</p>
          <h2><Link href={`/teams/${winner.id}`}>{winner.name}</Link></h2>
        </div>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 4h9v5.5a4.5 4.5 0 01-9 0zM7.5 6H4.2c0 3.4 1.2 5.5 4 6M16.5 6h3.3c0 3.4-1.2 5.5-4 6M12 14v5.5M8.5 20h7" /></svg>
      </section>
      <section>
        <h2>Road to the cup</h2>
        <ol className="road">
          {runOf(winnerId, competition.id, league).map((m) => {
            const home = m.homeTeamId === winnerId;
            const s = score(m, league.events);
            const [own, other] = home ? [s.home, s.away] : [s.away, s.home];
            const [pens, otherPens] = home ? [m.homePens, m.awayPens] : [m.awayPens, m.homePens];
            const opponent = teamOf(league, home ? m.awayTeamId : m.homeTeamId);
            const verb = own > other ? "Beat" : own < other ? "Lost to" : "Drew with";
            return (
              <li key={m.id}>
                <Link href={`/matches/${m.id}`}>
                  <span>
                    <small>{m.round}, {formatDate(m.kickoff)}</small>
                    <b>{verb} {opponent.name}</b>
                    {pens !== null && otherPens !== null && <small>{pens > otherPens ? "Won" : "Lost"} {pens}–{otherPens} on penalties</small>}
                  </span>
                  <strong>{own}–{other}</strong>
                </Link>
              </li>
            );
          })}
        </ol>
      </section>
    </>
  );
}
