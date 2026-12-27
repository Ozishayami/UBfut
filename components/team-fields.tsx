import type { Team } from "@/lib/types";

export function TeamFields({ team }: { team?: Team }) {
  return (
    <>
      <label>Name<input name="name" required maxLength={60} defaultValue={team?.name} /></label>
      <label>Short code<input name="code" required minLength={2} maxLength={4} placeholder="ENG" defaultValue={team?.code} /></label>
      <label>Colour<input type="color" name="color" defaultValue={team?.color ?? "#1f5fbf"} /></label>
    </>
  );
}
