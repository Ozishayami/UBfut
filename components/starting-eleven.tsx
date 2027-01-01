"use client";
import { FORMATIONS, linesOf } from "@/lib/lineups";
import type { Member } from "@/lib/squads";

const LINE_NAMES: Record<number, string[]> = {
  4: ["Goalkeeper", "Defence", "Midfield", "Attack"],
  5: ["Goalkeeper", "Defence", "Defensive midfield", "Attacking midfield", "Attack"],
};
type Props = { squad: Member[]; formation: string; starters: string[]; onFormation: (f: string) => void; onStarters: (s: string[]) => void };

/** The formation and who stands where, chosen from a squad. */
export function StartingEleven({ squad, formation, starters, onFormation, onStarters }: Props) {
  const lines = linesOf(formation);
  const names = LINE_NAMES[lines.length];
  return (
    <>
      <label>Formation
        <select name="formation" value={formation} onChange={(e) => onFormation(e.target.value)}>{FORMATIONS.map((f) => <option key={f}>{f}</option>)}</select>
      </label>
      {lines.map((count, line) => {
        const first = lines.slice(0, line).reduce((a, b) => a + b, 0);
        return (
          <fieldset key={line} className="line">
            <legend>{names[line]}{count > 1 && <span className="muted">, right to left</span>}</legend>
            {Array.from({ length: count }, (_, i) => first + i).map((slot, i) => (
              <select key={slot} name={`slot${slot + 1}`} aria-label={count > 1 ? `${names[line]} ${i + 1}` : names[line]} value={starters[slot]} onChange={(e) => onStarters(starters.map((s, j) => (j === slot ? e.target.value : s)))}>
                <option value="">Choose a player</option>
                {squad.map((p) => <option key={p.id} value={p.id} disabled={starters.includes(p.id) && starters[slot] !== p.id}>{p.number} {p.name}</option>)}
              </select>
            ))}
          </fieldset>
        );
      })}
    </>
  );
}
