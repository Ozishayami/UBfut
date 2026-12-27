import type { Tournament } from "@/lib/types";

export function TournamentFields({ tournament }: { tournament?: Tournament }) {
  return (
    <>
      <label>Name<input name="name" required maxLength={60} defaultValue={tournament?.name} /></label>
      <label>How often it’s played<input name="played" maxLength={80} placeholder="Once every session" defaultValue={tournament?.played} /></label>
      <label>Who can play<input name="openTo" maxLength={120} defaultValue={tournament?.openTo} /></label>
      <label>About<textarea name="about" rows={6} maxLength={5000} defaultValue={tournament?.about} /></label>
    </>
  );
}
