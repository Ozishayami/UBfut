import "server-only";
import { connection } from "next/server";
import type { ISql } from "postgres";
import { usingSampleData } from "./data";
import { getSql } from "./db";
import type { Booking, Pitch } from "./slots";

/** Made up, so the sample has something to show. */
const SAMPLE: Pitch = { opens: 7, closes: 19, price: 5000 };

/** The university's pitch, or null until staff set its hours and price. */
export async function getPitch(sql?: ISql): Promise<Pitch | null> {
  await connection();
  if (usingSampleData()) return SAMPLE;
  const [pitch] = await (sql ?? getSql())<Pitch[]>`select opens, closes, price from pitch`;
  return pitch ?? null;
}

/** Hours already promised to someone. Holds no names or numbers, so it is safe to show publicly. */
export async function confirmedHours(day: string, sql?: ISql): Promise<number[]> {
  // The sample shows a couple of booked hours each day.
  if (usingSampleData()) return [8 + (Number(day.slice(-2)) % 4), 16];
  const rows = await (sql ?? getSql())<{ hour: number }[]>`select hour from bookings where day = ${day} and status = 'confirmed'`;
  return rows.map((r) => r.hour);
}

/** For staff only: includes the names and phone numbers people left. */
export async function bookingsFrom(day: string): Promise<Booking[]> {
  return [...(await getSql()<Booking[]>`
    select id, to_char(day, 'YYYY-MM-DD') as day, hour, name, phone, purpose, price, status
    from bookings where day >= ${day} and status <> 'declined' order by day, hour, created_at`)];
}
