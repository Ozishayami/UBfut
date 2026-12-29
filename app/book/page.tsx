import type { Metadata } from "next";
import Link from "next/link";
import { requestBooking } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { DayStrip } from "@/components/day-bar";
import { getPitch } from "@/lib/bookings";
import { getLeague, usingSampleData } from "@/lib/data";
import { dayKey, dayLabel, isDay, shiftDay } from "@/lib/days";
import { FRIENDLY, slots } from "@/lib/schedule";
import { DAYS_AHEAD, hourLabel, priceLabel } from "@/lib/slots";

export const metadata: Metadata = { title: "Book the pitch" };

const STATES = { free: "Free", booked: "Booked", match: "Match on" };
const weekday = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short" });

export default async function Book({ searchParams }: PageProps<"/book">) {
  const [league, pitch, query] = await Promise.all([getLeague(), getPitch(), searchParams]);
  const now = new Date();
  const today = dayKey(now);
  if (!pitch) return <><h1>Book the pitch</h1><p className="empty">The pitch isn’t open for booking yet.</p></>;
  const last = shiftDay(today, DAYS_AHEAD - 1);
  const day = isDay(query.day) && query.day >= today && query.day <= last ? query.day : today;
  const days = Array.from({ length: DAYS_AHEAD }, (_, i) => shiftDay(today, i)).map((key) => {
    const date = new Date(key);
    return { key, label: dayLabel(key, today), number: date.getUTCDate(), weekday: weekday.format(date), href: `/book?day=${key}` };
  });
  const hours = slots(pitch, day, league.matches, now);
  const sample = usingSampleData();
  return (
    <div className="narrow booking">
      <header className="field">
        <PitchLines />
        <h1>Book the pitch</h1>
      </header>
      <div className="sheet">
        <h2>Choose a date</h2>
        <DayStrip days={days} chosen={day} />
        {hours.length ? (
          <ActionForm key={day} action={requestBooking} submit="Book now">
            <input type="hidden" name="day" value={day} />
            <fieldset className="hours">
              <legend>Choose a time <span className="muted">{dayLabel(day, today)}</span></legend>
              {hours.map(({ hour, state }) => (
                <label key={hour}>
                  <input type="radio" name="hour" value={hour} disabled={state !== "free"} required />
                  <span><b>{hourLabel(hour)}</b> <small>{STATES[state]}</small></span>
                </label>
              ))}
            </fieldset>
            <div className="stack">
              <label>First team<input name="home" required maxLength={40} placeholder="Law 200 Level" /></label>
              <label>Second team<input name="away" required maxLength={40} placeholder="Hall 3 Lions" /></label>
              <label>Your name<input name="name" required maxLength={80} autoComplete="name" /></label>
              <label>Phone number<input name="phone" type="tel" required maxLength={20} autoComplete="tel" placeholder="0803 123 4567" /></label>
              <label className="trap" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
            </div>
            <p className="muted">Two halves of {FRIENDLY.halfMinutes} minutes with a {FRIENDLY.breakMinutes}-minute break.</p>
            <p className="price"><span>Price for one hour</span><b>{priceLabel(pitch.price)}</b></p>
            <p className="muted">{sample ? "This is the sample version: the price is made up, and nothing is booked or charged." : "You won’t be charged here yet. Staff will call to confirm and arrange payment. Team names show on Matches. Only staff see your name and number, which stay in the booking history."}</p>
          </ActionForm>
        ) : <p className="empty">No times left today. Try another day.</p>}
        <p className="muted"><Link href="/bookings">See your bookings</Link></p>
      </div>
    </div>
  );
}

/** The markings of a pitch seen from above. */
function PitchLines() {
  return (
    <svg viewBox="0 0 105 68" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {[0, 2, 4, 6, 8].map((i) => <rect key={i} x={i * 10.5} width="10.5" height="68" fill="#37743f" />)}
      <path className="chalk" d="M2 2h101v64H2zM52.5 2v64M52.5 24.85a9.15 9.15 0 100 18.3 9.15 9.15 0 000-18.3M2 14h16.5v40H2M2 25h5.5v18H2M103 14H86.5v40H103M103 25h-5.5v18h5.5M18.5 26.7a9.15 9.15 0 010 14.6M86.5 26.7a9.15 9.15 0 000 14.6" />
    </svg>
  );
}
