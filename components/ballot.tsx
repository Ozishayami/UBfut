"use client";
import { useState } from "react";
import { buyVotes } from "@/app/actions";
import { MAX_VOTES, SPOTS, VOTE_PRICE } from "@/lib/best-xi";
import { naira } from "@/lib/slots";
import { ActionForm } from "./action-form";
import { XiPitch, type Pick } from "./xi";

type Choice = Pick & { id: string; slot: number; team: string };

/** The voting form: the pitch fills in and the price adds up as people choose. */
export function Ballot({ electionId, choices }: { electionId: string; choices: Choice[] }) {
  const [chosen, setChosen] = useState<Partial<Record<number, string>>>({});
  const [quantity, setQuantity] = useState("1");
  const picks = Object.fromEntries(choices.filter((c) => chosen[c.slot] === c.id).map((c) => [c.slot, c]));
  const count = Object.keys(picks).length;
  const each = Number(quantity);
  const total = Number.isInteger(each) && each > 0 && each <= MAX_VOTES ? count * each * VOTE_PRICE : 0;
  return (
    <div className="lineups ballot">
      <div className="ballot-side">
        <XiPitch picks={picks} label="Your choices" />
        <p className="muted">{count} of {SPOTS.length} chosen. You don’t have to fill every position.</p>
      </div>
      <ActionForm action={buyVotes} submit={total ? `Pay ${naira(total)}` : "Pay"} keep className="ballot-form">
        <input type="hidden" name="electionId" value={electionId} />
        {SPOTS.map(({ slot, name }) => (
          <fieldset key={slot}>
            <legend>{name}</legend>
            {choices.filter((c) => c.slot === slot).map((c) => (
              <label key={c.id}>
                {/* Checkboxes, so a choice can be taken back. Only one is ever on. */}
                <input type="checkbox" name={`slot${slot}`} value={c.id} checked={chosen[slot] === c.id} onChange={(e) => setChosen((now) => ({ ...now, [slot]: e.target.checked ? c.id : undefined }))} />
                <span><span className="badge" style={{ background: c.color }} aria-hidden="true">{c.code}</span><span><b>{c.name}</b><small>{c.team}</small></span></span>
              </label>
            ))}
          </fieldset>
        ))}
        <div className="stack">
          <label>Votes for each player<input type="number" name="quantity" min={1} max={MAX_VOTES} step={1} required inputMode="numeric" value={quantity} onChange={(e) => setQuantity(e.target.value)} /></label>
          <label>Email, for your receipt<input type="email" name="email" required maxLength={200} autoComplete="email" /></label>
          <p className="price"><span>{count} {count === 1 ? "player" : "players"}, {total ? each : 0} {each === 1 ? "vote" : "votes"} each</span><b>{naira(total)}</b></p>
          <p className="muted">You pay on Paystack. Votes can’t be changed after paying.</p>
        </div>
      </ActionForm>
    </div>
  );
}
