import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { requireStaff } from "@/lib/auth";
import { bookingsFrom, getPitch } from "@/lib/bookings";
import { dayKey, dayLabel } from "@/lib/days";
import { hourLabel, priceLabel } from "@/lib/slots";
import { answerBooking, savePitch } from "../actions";

export const metadata: Metadata = { title: "Pitch bookings" };

export default async function ManageBookings() {
  await requireStaff();
  const today = dayKey(new Date());
  const [pitch, bookings] = await Promise.all([getPitch(), bookingsFrom(today)]);
  const groups = [["Waiting for an answer", "requested"], ["Confirmed", "confirmed"]] as const;
  return (
    <>
      <h1>Pitch bookings</h1>
      <div className="split">
        <div>
          {groups.map(([title, status]) => {
            const list = bookings.filter((b) => b.status === status);
            return (
              <section key={status}>
                <h2>{title}</h2>
                {list.length ? (
                  <ul className="list">
                    {list.map((b) => (
                      <li key={b.id} className="request">
                        <div><b>{dayLabel(b.day, today)} at {hourLabel(b.hour)}</b><small>{b.purpose}, {priceLabel(b.price)}. {b.name}, <a href={`tel:${b.phone}`}>{b.phone}</a></small></div>
                        {status === "requested" && <ActionForm action={answerBooking} submit="Confirm"><input type="hidden" name="id" value={b.id} /><input type="hidden" name="answer" value="confirmed" /></ActionForm>}
                        <ActionForm action={answerBooking} submit={status === "requested" ? "Decline" : "Cancel"} quiet confirm={status === "requested" ? "Decline this request?" : "Cancel this booking?"}><input type="hidden" name="id" value={b.id} /><input type="hidden" name="answer" value="declined" /></ActionForm>
                      </li>
                    ))}
                  </ul>
                ) : <p className="empty">{status === "requested" ? "No requests waiting." : "Nothing confirmed yet."}</p>}
              </section>
            );
          })}
          <p className="muted">The site doesn’t message anyone. Call or text them with your answer and how to pay.</p>
        </div>
        <section>
          <h2>The pitch</h2>
          <ActionForm action={savePitch} submit="Save" keep className="stack">
            <label>Opens, hour from 0 to 23<input type="number" name="opens" min={0} max={23} defaultValue={pitch?.opens} required /></label>
            <label>Closes, hour from 1 to 24<input type="number" name="closes" min={1} max={24} defaultValue={pitch?.closes} required /></label>
            <label>Price for one hour, in naira<input type="number" name="price" min={0} max={1000000} defaultValue={pitch?.price} required /></label>
          </ActionForm>
          <p className="muted">{!pitch && "Booking opens once you save these. "}Every fixture blocks the pitch for two hours from kick-off.</p>
        </section>
      </div>
      <p className="back"><Link href="/admin">Staff area</Link></p>
    </>
  );
}
