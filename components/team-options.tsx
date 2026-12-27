import { departmentsOf, facultiesOf } from "@/lib/football";
import type { League } from "@/lib/types";

/** Select options for every team, departments grouped under their faculty. */
export function TeamOptions({ league, withPlayers }: { league: League; withPlayers?: boolean }) {
  const listed = (id: string) => !withPlayers || league.players.some((p) => p.teamId === id);
  return facultiesOf(league).map((f) => {
    const departments = departmentsOf(f.id, league).filter((d) => listed(d.id));
    if (!listed(f.id) && !departments.length) return null;
    return (
      <optgroup key={f.id} label={f.name}>
        {listed(f.id) && <option value={f.id}>{f.name} faculty team</option>}
        {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
      </optgroup>
    );
  });
}
