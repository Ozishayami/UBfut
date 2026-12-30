import type { Hours } from "./schedule";
import type { Status } from "./types";

export type Pitch = Hours & { /** Naira for one hour. */ price: number };
export type Booking = {
  id: string;
  day: string;
  hour: number;
  home: string;
  away: string;
  name: string;
  phone: string;
  price: number;
  status: "requested" | "confirmed" | "declined" | "cancelled";
  /** The friendly it became, once confirmed. */
  matchId: string | null;
  matchStatus: Status | null;
  /** When that friendly is now, in case it was moved. */
  kickoff: Date | null;
};
export type Postponement = { id: string; matchId: string; team: string; name: string; phone: string; reason: string; preferred: Date; status: "requested" | "approved" | "declined"; createdAt: Date };

/** How far ahead a pitch can be booked. */
export const DAYS_AHEAD = 14;

const format = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", currencyDisplay: "narrowSymbol", maximumFractionDigits: 0 });
export const naira = (amount: number) => format.format(amount);
export const priceLabel = (price: number) => (price ? naira(price) : "Free");
export const hourLabel = (hour: number) => `${hour % 12 || 12}:00 ${hour % 24 < 12 ? "AM" : "PM"}`;

/** What to call a booking, going by the friendly it became. */
export function bookingState(b: Booking) {
  if (b.status !== "confirmed") return { requested: "Waiting for staff", declined: "Declined", cancelled: "Cancelled" }[b.status];
  if (b.matchStatus === "finished") return "Played";
  if (b.matchStatus === "postponed") return "Postponed, new time to come";
  return b.matchStatus === "scheduled" || !b.matchStatus ? "Confirmed" : "On now";
}

/** A Nigerian number as 0XXXXXXXXXX, or null. */
export function phoneNumber(raw: string) {
  const digits = raw.replace(/[\s()-]/g, "").replace(/^\+?234/, "0");
  return /^0[7-9]\d{9}$/.test(digits) ? digits : null;
}
