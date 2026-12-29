"use client";
import { useState } from "react";
import { castVotes } from "@/app/actions";
import { SPOTS } from "@/lib/best-xi";
import { ActionForm } from "./action-form";
import { XiPitch, type Pick } from "./xi";

type Choice = Pick & { id: string; slot: number; team: string };

/** The voting form: the pitch fills in as people choose. */
export function Ballot({ electionId, choices, voted }: { electionId: string; choices: Choice[]; voted: string[] }) {
  const [chosen, setChosen] = useState<Partial<Record<number, string>>>(() => Object.fromEntries(choices.filter((c) => voted.includes(c.id)).map((c) => [c.slot, c.id])));
  const picks = Object.fromEntries(choices.filter((c) => chosen[c.slot] === c.id).map((c) => [c.slot, c]));
  const count = Object.keys(picks).length;
  return (
    <div className="lineups ballot">
      <div className="ballot-side">
        <XiPitch picks={picks} label="Your eleven" />
        <p className="muted">{count} of {SPOTS.length} chosen</p>
      </div>
      <ActionForm action={castVotes} submit={voted.length ? "Change my votes" : "Vote"} keep className="ballot-form">
        <input type="hidden" name="electionId" value={electionId} />
        {SPOTS.map(({ slot, name }) => (
          <fieldset key={slot}>
            <legend>{name}</legend>
            {choices.filter((c) => c.slot === slot).map((c) => (
              <label key={c.id}>
                <input type="radio" name={`slot${slot}`} value={c.id} checked={chosen[slot] === c.id} onChange={() => setChosen((now) => ({ ...now, [slot]: c.id }))} required />
                <span><span className="badge" style={{ background: c.color }} aria-hidden="true">{c.code}</span><span><b>{c.name}</b><small>{c.team}</small></span></span>
              </label>
            ))}
          </fieldset>
        ))}
      </ActionForm>
    </div>
  );
}
