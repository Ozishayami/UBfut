import type { Lineup, MatchEvent, Substitution } from "./types";

export const FORMATIONS = ["4-4-2", "4-3-3", "4-2-3-1", "4-1-4-1", "4-5-1", "3-5-2", "3-4-3", "5-3-2", "5-4-1"] as const;
/** Fewest players a side may start with under the laws of the game. */
export const MIN_STARTERS = 7;

export const linesOf = (formation: string) => [1, ...formation.split("-").map(Number)];

/**
 * Where each starter stands, as percentages of a pitch with home at the top.
 * Slots run right to left as the team faces, so the away side is mirrored.
 */
export function place(lineup: Lineup, side: "home" | "away") {
  const lines = linesOf(lineup.formation);
  const spots: { playerId: string; x: number; y: number }[] = [];
  let slot = 0;
  lines.forEach((count, line) => {
    const depth = 5 + (line / (lines.length - 1)) * 38;
    for (let i = 0; i < count; i++) {
      const playerId = lineup.starters[slot++];
      const across = ((i + 0.5) / count) * 100;
      if (playerId) spots.push({ playerId, x: side === "home" ? across : 100 - across, y: side === "home" ? depth : 100 - depth });
    }
  });
  return spots;
}

/** Players currently on the pitch: starters and those brought on, less anyone taken or sent off. */
export function onPitch(lineup: Lineup, substitutions: Substitution[], events: MatchEvent[]) {
  const subs = substitutions.filter((s) => s.matchId === lineup.matchId && s.teamId === lineup.teamId);
  const gone = new Set([
    ...subs.map((s) => s.offId),
    ...events.filter((e) => e.matchId === lineup.matchId && e.kind === "red").map((e) => e.playerId),
  ]);
  return [...lineup.starters, ...subs.map((s) => s.onId)].filter((id): id is string => !!id && !gone.has(id));
}
