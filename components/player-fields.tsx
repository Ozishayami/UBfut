import { LEVELS, POSITIONS } from "@/lib/format";
import type { Player } from "@/lib/types";

export const PositionField = ({ value }: { value?: string }) => (
  <label>Position<select name="position" defaultValue={value}>{Object.entries(POSITIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
);
/** `teams` is the department choices, as select options. */
export function PlayerFields({ player, teams }: { player?: Player | null; teams: React.ReactNode }) {
  return (
    <>
      <label>Full name<input name="name" required maxLength={80} autoComplete="name" defaultValue={player?.name} /></label>
      <label>Department<select name="teamId" required defaultValue={player?.teamId ?? ""}><option value="" disabled>Choose</option>{teams}</select></label>
      <label>Level<select name="level" defaultValue={player?.level}>{LEVELS.map((l) => <option key={l}>{l}</option>)}</select></label>
      <PositionField value={player?.position} />
    </>
  );
}
