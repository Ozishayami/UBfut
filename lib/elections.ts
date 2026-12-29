import "server-only";
import { connection } from "next/server";
import type { ISql } from "postgres";
import type { Election, Nominee } from "./best-xi";
import { usingSampleData } from "./data";
import { getSql } from "./db";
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

/** Votes for each nominee. Only show these once voting has closed. */
export async function countVotes(electionId: string): Promise<Map<string, number>> {
  if (usingSampleData()) return sampleElections().votes;
  const rows = await getSql()<{ nomineeId: string; votes: number }[]>`select nominee_id, count(*)::int as votes from votes where election_id = ${electionId} group by nominee_id`;
  return new Map(rows.map((r) => [r.nomineeId, r.votes]));
}

/** How many phones have voted. */
export async function countVoters(electionId: string): Promise<number> {
  if (usingSampleData()) return 412;
  const [{ count }] = await getSql()<{ count: number }[]>`select count(distinct device)::int as count from votes where election_id = ${electionId}`;
  return count;
}

/** What this phone voted for. */
export async function votesFrom(electionId: string, device: string | null): Promise<string[]> {
  if (!device || usingSampleData()) return [];
  const rows = await getSql()<{ nomineeId: string }[]>`select nominee_id from votes where election_id = ${electionId} and device = ${device}`;
  return rows.map((r) => r.nomineeId);
}
