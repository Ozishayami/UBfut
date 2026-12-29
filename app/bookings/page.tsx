import type { Metadata } from "next";
import Link from "next/link";
import { bookingsOn, postponementsOn } from "@/lib/bookings";
import { getLeague, usingSampleData } from "@/lib/data";
import { knownDevice } from "@/lib/device";
import { titleOf } from "@/lib/football";
import { formatDate, formatTime } from "@/lib/format";
import { kickoffAt } from "@/lib/schedule";
import { bookingState, priceLabel } from "@/lib/slots";

export const metadata: Metadata = { title: "Your bookings" };

const ANSWER = { requested: "Waiting for staff", approved: "Approved", declined: "Declined" };

export default async function YourBookings() {
  const [league, device] = await Promise.all([getLeague(), knownDevice()]);
  const [bookings, asked] = device && !usingSampleData() ? await Promise.all([bookingsOn(device), postponementsOn(device)]) : [[], []];
  return (
    <div className="narrow">
      <h1>Your bookings</h1>
      {bookings.length ? (
        <ul className="list more">
          {bookings.map((b) => {
            const at = (b.kickoff ?? new Date(kickoffAt(b.day, b.hour))).toISOString();
            const text = <><b>{b.home} v {b.away}</b><small>{formatDate(at)}, {formatTime(at)}. {priceLabel(b.price)}. {bookingState(b)}</small></>;
            return <li key={b.id}>{b.matchId ? <Link href={`/matches/${b.matchId}`}>{text}</Link> : <div className="row">{text}</div>}</li>;
          })}
        </ul>
      ) : <p className="empty">Nothing booked on this phone yet. <Link href="/book">Book the pitch</Link></p>}
      {asked.length > 0 && (
        <section>
          <h2>Asked to postpone</h2>
          <ul className="list more">
            {asked.map((p) => {
              const match = league.matches.find((m) => m.id === p.matchId);
              return match && <li key={p.id}><Link href={`/matches/${match.id}`}><b>{titleOf(league, match)}</b><small>{ANSWER[p.status]}. {p.reason}</small></Link></li>;
            })}
          </ul>
        </section>
      )}
      <p className="muted">This lists what was booked on this phone. To postpone a match, open it here or on Matches.</p>
    </div>
  );
}
