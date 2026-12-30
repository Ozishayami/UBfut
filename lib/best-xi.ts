import type { Position } from "./types";

/** The eleven places, keeper first. x and y are percentages of a pitch attacking upwards. */
export const SPOTS: { slot: number; name: string; plays: Position; x: number; y: number }[] = [
  { slot: 1, name: "Goalkeeper", plays: "GK", x: 50, y: 91 },
  { slot: 2, name: "Right-back", plays: "DF", x: 86, y: 69 },
  { slot: 3, name: "Right centre-back", plays: "DF", x: 62, y: 73 },
  { slot: 4, name: "Left centre-back", plays: "DF", x: 38, y: 73 },
  { slot: 5, name: "Left-back", plays: "DF", x: 14, y: 69 },
  { slot: 6, name: "Right midfielder", plays: "MF", x: 78, y: 42 },
  { slot: 7, name: "Central midfielder", plays: "MF", x: 50, y: 47 },
  { slot: 8, name: "Left midfielder", plays: "MF", x: 22, y: 42 },
  { slot: 9, name: "Right winger", plays: "FW", x: 82, y: 17 },
  { slot: 10, name: "Striker", plays: "FW", x: 50, y: 11 },
  { slot: 11, name: "Left winger", plays: "FW", x: 18, y: 17 },
];
export const PER_SPOT = 3;
/** Naira for one vote for one player. */
export const VOTE_PRICE = 150;
/** Most votes one payment can give each player. */
export const MAX_VOTES = 1000;
export const NOMINEES = SPOTS.length * PER_SPOT;

export type Nominee = {
  id: string;
  slot: number;
  playerId: string | null;
  /** Copied when nominated, so past elections still read right if a player leaves. */
  name: string;
  teamId: string | null;
  teamName: string;
  /** Settled by an admin when votes were level. */
  picked: boolean;
};
export type Election = { id: string; season: string; /** ISO; null until voting opens. */ opensAt: string | null; closesAt: string | null; nominees: Nominee[] };
export type Stage = "nominating" | "voting" | "closed";

export const stageOf = (e: Election, now: Date): Stage => (!e.closesAt ? "nominating" : now.toISOString() < e.closesAt ? "voting" : "closed");

export type Outcome = { slot: number; votes: number; ranked: (Nominee & { votes: number })[]; /** Null when nobody voted, or the top is level and not settled. */ winner: Nominee | null; level: Nominee[] };
/** Each place's nominees by votes, and who won it. */
export function outcome(election: Election, votes: Map<string, number>): Outcome[] {
  return SPOTS.map(({ slot }) => {
    const ranked = election.nominees.filter((n) => n.slot === slot).map((n) => ({ ...n, votes: votes.get(n.id) ?? 0 })).sort((a, b) => b.votes - a.votes || a.name.localeCompare(b.name));
    const total = ranked.reduce((sum, n) => sum + n.votes, 0);
    const top = total ? ranked.filter((n) => n.votes === ranked[0].votes) : [];
    const winner = top.length === 1 ? top[0] : (top.find((n) => n.picked) ?? null);
    return { slot, votes: total, ranked, winner, level: winner ? [] : top };
  });
}
