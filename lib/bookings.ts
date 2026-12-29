import "server-only";
import { connection } from "next/server";
import type { ISql } from "postgres";
import { usingSampleData } from "./data";
import { getSql } from "./db";
import type { Booking, Pitch, Postponement } from "./slots";

/** Made up, so the sample has something to show. */
const SAMPLE: Pitch = { opens: 7, closes: 19, price: 5000 };

/** The university's pitch, or null until staff set its hours and price. */
export async function getPitch(sql?: ISql): Promise<Pitch | null> {
  await connection();
  if (usingSampleData()) return SAMPLE;
  const [pitch] = await (sql ?? getSql())<Pitch[]>`select opens, closes, price from pitch`;
  return pitch ?? null;
}

/** Bookings hold names and phone numbers: pass a device to get only its own, or call requireStaff() first. */
const bookings = (sql: ISql, where: ReturnType<ISql>) => sql<Booking[]>`
  select b.id, to_char(b.day, 'YYYY-MM-DD') as day, b.hour, b.home, b.away, b.name, b.phone, b.price, b.status, b.match_id, m.status as match_status, m.kickoff
  from bookings b left join matches m on m.id = b.match_id
  where ${where}`;
/** For staff only. Requests still to come, soonest first. */
export const bookingRequests = async (today: string) => {
  const sql = getSql();
  return bookings(sql, sql`b.status = 'requested' and b.day >= ${today} order by b.day, b.hour, b.created_at`);
};
/** For staff only. */
export const upcomingBookings = async () => {
  const sql = getSql();
  return bookings(sql, sql`b.status = 'confirmed' and m.status <> 'finished' order by m.kickoff`);
};
/** For staff only. Everything played, declined, cancelled or never answered, newest first. */
export const bookingHistory = async (today: string, most: number) => {
  const sql = getSql();
  return bookings(sql, sql`not (b.status = 'requested' and b.day >= ${today}) and not (b.status = 'confirmed' and coalesce(m.status <> 'finished', false)) order by b.day desc, b.hour desc limit ${most}`);
};
export const bookingsOn = async (device: string) => {
  const sql = getSql();
  return bookings(sql, sql`b.device = ${device} order by coalesce(m.kickoff, (b.day + make_time(b.hour, 0, 0)) at time zone 'Africa/Lagos') desc limit 100`);
};

const postponements = (sql: ISql, where: ReturnType<ISql>) => sql<Postponement[]>`
  select id, match_id, team, name, phone, reason, preferred, status, created_at from postponements where ${where} order by created_at desc limit 100`;
/** For staff only. */
export const allPostponements = async () => {
  const sql = getSql();
  return postponements(sql, sql`true`);
};
export const postponementsOn = async (device: string) => {
  const sql = getSql();
  return postponements(sql, sql`device = ${device}`);
};
/** Counts of what staff still have to answer. */
export async function waiting(today: string) {
  const [counts] = await getSql()<{ bookings: number; postponements: number }[]>`
    select (select count(*)::int from bookings where status = 'requested' and day >= ${today}) as bookings,
      (select count(*)::int from postponements p join matches m on m.id = p.match_id where p.status = 'requested' and m.status in ('scheduled', 'postponed')) as postponements`;
  return counts;
}
