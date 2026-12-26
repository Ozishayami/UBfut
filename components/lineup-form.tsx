"use client";
import { useState } from "react";
import { saveLineup } from "@/app/admin/actions";
import { FORMATIONS, linesOf } from "@/lib/lineups";
import type { Lineup, Player } from "@/lib/types";
import { ActionForm } from "./action-form";

const LINE_NAMES: Record<number, string[]> = {
  4: ["Goalkeeper", "Defence", "Midfield", "Attack"],
  5: ["Goalkeeper", "Defence", "Defensive midfield", "Attacking midfield", "Attack"],
};

export function LineupForm({ matchId, teamId, squad, lineup }: { matchId: string; teamId: string; squad: Player[]; lineup?: Lineup }) {
  const [formation, setFormation] = useState(lineup?.formation ?? FORMATIONS[0]);
  const [starters, setStarters] = useState<string[]>(() => Array.from({ length: 11 }, (_, i) => lineup?.starters[i] ?? ""));
  // Everyone not starting is on the bench unless left out.
  const [leftOut, setLeftOut] = useState<string[]>(() => (lineup ? squad.filter((p) => !lineup.bench.includes(p.id) && !lineup.starters.includes(p.id)).map((p) => p.id) : []));
  const lines = linesOf(formation);
  const names = LINE_NAMES[lines.length];
  const rest = squad.filter((p) => !starters.includes(p.id));
  return (
    <ActionForm action={saveLineup} submit="Publish lineup" className="stack" keep>
      <input type="hidden" name="matchId" value={matchId} />
      <input type="hidden" name="teamId" value={teamId} />
      <label>Formation
        <select name="formation" value={formation} onChange={(e) => setFormation(e.target.value)}>{FORMATIONS.map((f) => <option key={f}>{f}</option>)}</select>
      </label>
      {lines.map((count, line) => {
        const first = lines.slice(0, line).reduce((a, b) => a + b, 0);
        return (
          <fieldset key={line} className="line">
            <legend>{names[line]}{count > 1 && <span className="muted">, right to left</span>}</legend>
            {Array.from({ length: count }, (_, i) => first + i).map((slot, i) => (
              <select key={slot} name={`slot${slot + 1}`} aria-label={count > 1 ? `${names[line]} ${i + 1}` : names[line]} value={starters[slot]} onChange={(e) => setStarters(starters.map((s, j) => (j === slot ? e.target.value : s)))}>
                <option value="">Choose a player</option>
                {squad.map((p) => <option key={p.id} value={p.id} disabled={starters.includes(p.id) && starters[slot] !== p.id}>{p.shirtNumber} {p.name}</option>)}
              </select>
            ))}
          </fieldset>
        );
      })}
      <fieldset>
        <legend>Bench</legend>
        {rest.map((p) => (
          <label key={p.id} className="check">
            <input type="checkbox" name="bench" value={p.id} checked={!leftOut.includes(p.id)} onChange={(e) => setLeftOut(e.target.checked ? leftOut.filter((id) => id !== p.id) : [...leftOut, p.id])} /> {p.shirtNumber} {p.name}
          </label>
        ))}
        {!rest.length && <p className="muted">Everyone is starting.</p>}
      </fieldset>
    </ActionForm>
  );
}
