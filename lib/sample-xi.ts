import { PER_SPOT, SPOTS, type Election, type Nominee } from "./best-xi.ts";
import { sampleLeague } from "./sample.ts";

const DAY = 86_400_000;

/** Made-up elections: one open for voting, one finished. */
export function sampleElections(now = new Date()): { elections: Election[]; votes: Map<string, number> } {
  const league = sampleLeague(now);
  const votes = new Map<string, number>();
  const nominate = (id: string, skip: number): Nominee[] => {
    const used = new Set<string>();
    return SPOTS.flatMap(({ slot, plays }) => {
      const free = league.players.filter((p) => p.position === plays && Number(p.id.split("-").at(-1)) < 21 && !used.has(p.id));
      return Array.from({ length: PER_SPOT }, (_, i) => {
        // Spread across teams.
        const p = free[(skip + slot * 7 + i * 11) % free.length];
        used.add(p.id);
        const nominee = { id: `${id}-${slot}-${i}`, slot, playerId: p.id, name: p.name, teamId: p.teamId, teamName: league.teams.find((t) => t.id === p.teamId)!.name, picked: false };
        votes.set(nominee.id, 90 + ((slot * 37 + i * 83 + skip) % 211));
        return nominee;
      });
    });
  };
  const at = (days: number) => new Date(now.getTime() + days * DAY).toISOString();
  return {
    elections: [
      { id: "2026-27", season: "2026/27", opensAt: at(-2), closesAt: at(5), nominees: nominate("a", 0) },
      { id: "2025-26", season: "2025/26", opensAt: at(-190), closesAt: at(-180), nominees: nominate("b", 5) },
    ],
    votes,
  };
}
