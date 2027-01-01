"use client";
import { useState } from "react";
import { saveLineup } from "@/app/admin/actions";
import { coachLineup } from "@/app/squad-actions";
import { FORMATIONS } from "@/lib/lineups";
import type { Member } from "@/lib/squads";
import type { Lineup } from "@/lib/types";
import { ActionForm } from "./action-form";
import { StartingEleven } from "./starting-eleven";

type Props = { matchId: string; teamId: string; squad: Member[]; lineup?: Pick<Lineup, "formation" | "starters" | "bench">; /** Set when a coach is choosing, from their card's link. */ token?: string };

export function LineupForm({ matchId, teamId, squad, lineup, token }: Props) {
  const here = (id: string | null | undefined) => (id && squad.some((p) => p.id === id) ? id : "");
  const [formation, setFormation] = useState(lineup?.formation ?? FORMATIONS[0]);
  const [starters, setStarters] = useState<string[]>(() => Array.from({ length: 11 }, (_, i) => here(lineup?.starters[i])));
  // Everyone not starting is on the bench unless left out.
  const [leftOut, setLeftOut] = useState<string[]>(() => (lineup ? squad.filter((p) => !lineup.bench.includes(p.id) && !lineup.starters.includes(p.id)).map((p) => p.id) : []));
  const rest = squad.filter((p) => !starters.includes(p.id));
  return (
    <ActionForm action={token ? coachLineup : saveLineup} submit="Publish lineup" className="stack" keep>
      {token && <input type="hidden" name="token" value={token} />}
      <input type="hidden" name="matchId" value={matchId} />
      <input type="hidden" name="teamId" value={teamId} />
      <StartingEleven squad={squad} formation={formation} starters={starters} onFormation={setFormation} onStarters={setStarters} />
      <fieldset>
        <legend>Bench</legend>
        {rest.map((p) => (
          <label key={p.id} className="check">
            <input type="checkbox" name="bench" value={p.id} checked={!leftOut.includes(p.id)} onChange={(e) => setLeftOut(e.target.checked ? leftOut.filter((id) => id !== p.id) : [...leftOut, p.id])} /> {p.number} {p.name}
          </label>
        ))}
        {!rest.length && <p className="muted">Everyone is starting.</p>}
      </fieldset>
    </ActionForm>
  );
}
