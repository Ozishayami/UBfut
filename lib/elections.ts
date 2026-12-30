import "server-only";
import { connection } from "next/server";
import type { ISql } from "postgres";
import { VOTE_PRICE, type Election, type Nominee } from "./best-xi";
import { usingSampleData } from "./data";
import { getSql } from "./db";
import { checkPayment } from "./paystack";
import { sampleElections } from "./sample-xi";

/** Newest first. */
export async function getElections(sql?: ISql): Promise<Election[]> {
  await connection();
  if (usingSampleData()) return sampleElections().elections;
  const db = sql ?? getSql();
  const [elections, nominees] = await Promise.all([
    db<{ id: string; season: string; opensAt: Date | null; closesAt: Date | null }[]>`select id, season, opens_at, closes_at from elections order by season desc`,
    db<(Nominee & { electionId: string })[]>`select id, election_id, slot, player_id, name, team_id, team_name, picked from nominees order by slot, name`,
  ]);
  return elections.map((e) => ({ ...e, opensAt: e.opensAt?.toISOString() ?? null, closesAt: e.closesAt?.toISOString() ?? null, nominees: nominees.filter((n) => n.electionId === e.id) }));
}

/** Paid votes for each nominee. Only show these once voting has closed. */
export async function countVotes(electionId: string): Promise<Map<string, number>> {
  if (usingSampleData()) return sampleElections().votes;
  const rows = await getSql()<{ nomineeId: string; votes: number }[]>`
    select v.nominee_id, sum(o.quantity)::int as votes from votes v join vote_orders o on o.id = v.order_id
    where o.election_id = ${electionId} and o.status = 'paid' group by v.nominee_id`;
  return new Map(rows.map((r) => [r.nomineeId, r.votes]));
}

/** For staff: what has come in, and what has to go back. */
export async function takings(electionId: string) {
  const db = getSql();
  const [[{ naira }], late] = await Promise.all([
    db<{ naira: number }[]>`select coalesce(sum(amount), 0)::int as naira from vote_orders where election_id = ${electionId} and status = 'paid'`,
    db<{ id: string; amount: number }[]>`select id, amount from vote_orders where election_id = ${electionId} and status = 'late' order by paid_at`,
  ]);
  return { naira, votes: naira / VOTE_PRICE, late };
}

/**
 * Asks Paystack about an order and records the answer. Safe to call any number of times:
 * the voter coming back and the webhook both do.
 */
export async function settleOrder(id: string): Promise<"paid" | "late" | "waiting"> {
  if (usingSampleData()) return "waiting";
  const db = getSql();
  const [order] = await db<{ status: "pending" | "paid" | "late"; amount: number }[]>`select status, amount from vote_orders where id = ${id}`;
  if (!order) return "waiting";
  if (order.status !== "pending") return order.status;
  const payment = await checkPayment(id);
  if (!payment.paid) return "waiting";
  if (payment.naira !== order.amount) throw new Error(`Order ${id} cost ${order.amount} but ${payment.naira} was paid`);
  // The share lock waits for a change of closing time to finish.
  const [settled] = await db.begin(async (tx) => {
    const [election] = await tx`select closes_at from elections where id = (select election_id from vote_orders where id = ${id}) for share`;
    const at = payment.at ? new Date(payment.at) : new Date();
    return tx<{ status: "paid" | "late" }[]>`
      update vote_orders set status = ${at < election.closesAt ? "paid" : "late"}, paid_at = ${at}
      where id = ${id} and status = 'pending' returning status`;
  });
  return settled?.status ?? settleOrder(id);
}
