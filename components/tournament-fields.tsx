import { LEVELS } from "@/lib/format";
import type { Tournament } from "@/lib/types";

export function TournamentFields({ tournament }: { tournament?: Tournament }) {
  return (
    <>
      <label>Name<input name="name" required maxLength={60} defaultValue={tournament?.name} /></label>
      <label>How often it’s played<input name="played" maxLength={80} placeholder="Once every session" defaultValue={tournament?.played} /></label>
      <label>Who can play<input name="openTo" maxLength={120} defaultValue={tournament?.openTo} /></label>
      <label>Players in each squad<input type="number" name="squadSize" min={7} max={50} placeholder="Leave blank if there’s no set number" defaultValue={tournament?.squadSize ?? undefined} /></label>
      <label>Level<select name="level" defaultValue={tournament?.level ?? ""}><option value="">Any level</option>{LEVELS.map((l) => <option key={l} value={l}>{l} level only</option>)}</select></label>
      {!tournament && <label className="check"><input type="checkbox" name="perFaculty" /> Every faculty runs its own</label>}
      <label>About<textarea name="about" rows={6} maxLength={5000} defaultValue={tournament?.about} /></label>
    </>
  );
}
