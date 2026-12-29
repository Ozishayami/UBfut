import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { requireStaff } from "@/lib/auth";
import { bookingHistory, bookingRequests, getPitch, upcomingBookings } from "@/lib/bookings";
import { dayKey } from "@/lib/days";
import { formatDate, formatTime } from "@/lib/format";
import { kickoffAt } from "@/lib/schedule";
import { bookingState, priceLabel, type Booking } from "@/lib/slots";
import { answerBooking, savePitch } from "../actions";

export const metadata: Metadata = { title: "Pitch bookings" };

/** Past bookings shown at once. */
const HISTORY = 100;

export default async function ManageBookings() {
  await requireStaff();
  const today = dayKey(new Date());
  const [pitch, requests, confirmed, history] = await Promise.all([getPitch(), bookingRequests(today), upcomingBookings(), bookingHistory(today, HISTORY)]);
  const about = (b: Booking) => {
    const at = (b.kickoff ?? new Date(kickoffAt(b.day, b.hour))).toISOString();
    const title = `${b.home} v ${b.away}`;
    return <div><b>{b.matchId ? <Link href={`/admin/matches/${b.matchId}`}>{title}</Link> : title}</b><small>{formatDate(at)}, {formatTime(at)}. {priceLabel(b.price)}</small><small>{b.name}, <a href={`tel:${b.phone}`}>{b.phone}</a></small></div>;
  };
  const answer = (b: Booking, value: string, label: string, confirm?: string) => (
    <ActionForm action={answerBooking} submit={label} quiet={!!confirm} confirm={confirm}><input type="hidden" name="id" value={b.id} /><input type="hidden" name="answer" value={value} /></ActionForm>
  );
  return (
    <>
      <h1>Pitch bookings</h1>
      <div className="split">
        <div>
          <section>
            <h2>Waiting for an answer</h2>
            {requests.length ? <ul className="list">{requests.map((b) => <li key={b.id} className="request">{about(b)}{answer(b, "confirmed", "Confirm")}{answer(b, "declined", "Decline", "Decline this request?")}</li>)}</ul> : <p className="empty">No requests waiting.</p>}
          </section>
          <section>
            <h2>Confirmed</h2>
            {confirmed.length ? <ul className="list">{confirmed.map((b) => <li key={b.id} className="request">{about(b)}{answer(b, "declined", "Cancel", "Cancel this booking?")}</li>)}</ul> : <p className="empty">Nothing confirmed yet.</p>}
          </section>
          <p className="muted">The site doesn’t message anyone. Call or text them with your answer and how to pay.</p>
          <section>
            <h2>History</h2>
            {history.length ? <ul className="list">{history.map((b) => <li key={b.id} className="request">{about(b)}<b>{b.status === "requested" ? "Not answered" : bookingState(b)}</b></li>)}</ul> : <p className="empty">Past bookings will show here.</p>}
            {history.length === HISTORY && <p className="muted">Showing the latest {HISTORY}.</p>}
          </section>
        </div>
        <section>
          <h2>The pitch</h2>
          <ActionForm action={savePitch} submit="Save" keep className="stack">
            <label>Opens, hour from 0 to 23<input type="number" name="opens" min={0} max={23} defaultValue={pitch?.opens} required /></label>
            <label>Closes, hour from 1 to 24<input type="number" name="closes" min={1} max={24} defaultValue={pitch?.closes} required /></label>
            <label>Price for one hour, in naira<input type="number" name="price" min={0} max={1000000} defaultValue={pitch?.price} required /></label>
          </ActionForm>
          <p className="muted">{!pitch && "Booking opens once you save these. "}Every match takes its own length off the times people can book.</p>
        </section>
      </div>
      <p className="back"><Link href="/admin">Staff area</Link></p>
    </>
  );
}
