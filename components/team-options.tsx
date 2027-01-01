import { departmentsOf, facultiesOf } from "@/lib/football";
import type { League } from "@/lib/types";

/** Select options for every team, departments grouped under their faculty. */
export function TeamOptions({ league, withPlayers, departmentsOnly }: { league: League; withPlayers?: boolean; /** Leave out a faculty that has departments. */ departmentsOnly?: boolean }) {
  const listed = (id: string) => !withPlayers || league.players.some((p) => p.teamId === id);
  return facultiesOf(league).map((f) => {
    const departments = departmentsOf(f.id, league).filter((d) => listed(d.id));
    if (!listed(f.id) && !departments.length) return null;
    return (
      <optgroup key={f.id} label={f.name}>
        {listed(f.id) && !(departmentsOnly && departments.length) && <option value={f.id}>{departmentsOnly ? f.name : `${f.name} faculty team`}</option>}
        {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
      </optgroup>
    );
  });
}
