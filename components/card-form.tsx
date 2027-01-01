"use client";
import { useState } from "react";
import { submitCard } from "@/app/squad-actions";
import { LEVELS, POSITIONS } from "@/lib/format";
import type { Position } from "@/lib/types";
import { ActionForm } from "./action-form";
import { StartingEleven } from "./starting-eleven";

export type Choice = { id: string; name: string; position: Position; level: number; team: string | null; approved: boolean; /** Set when another account has the same name. */ code: string | null };
type Added = { key: string; name: string; position: Position; level: number };
type Props = {
  token: string;
  choices: Choice[];
  /** The card as last sent. */
  sent: { formation: string; players: { id: string; number: number; slot: number | null }[] };
  squadSize: number | null;
  level: number | null;
};

const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** The coach's team card: who is in the squad, their numbers, and who starts. */
export function CardForm({ token, choices, sent, squadSize, level }: Props) {
  // Squad numbers by player; being in here is being in the squad.
  const [numbers, setNumbers] = useState<Record<string, string>>(() => Object.fromEntries(sent.players.map((p) => [p.id, String(p.number)])));
  const [added, setAdded] = useState<Added[]>([]);
  const [draft, setDraft] = useState({ name: "", position: "GK" as Position, level: level ?? 100 });
  const [formation, setFormation] = useState(sent.formation);
  const [starters, setStarters] = useState<string[]>(() => Array.from({ length: 11 }, (_, i) => sent.players.find((p) => p.slot === i + 1)?.id ?? ""));
  const [find, setFind] = useState("");

  const everyone = [...choices, ...added.map((a) => ({ ...a, id: a.key, team: null, approved: false, code: null }))];
  const squad = everyone.filter((p) => p.id in numbers);
  const shown = everyone.filter((p) => p.id in numbers || plain(p.name).includes(plain(find.trim())));
  const nextNumber = () => {
    const used = new Set(Object.values(numbers).map(Number));
    let n = 1;
    while (used.has(n)) n++;
    return String(n);
  };
  const toggle = (id: string, on: boolean) => {
    if (on) return setNumbers({ ...numbers, [id]: nextNumber() });
    setNumbers(Object.fromEntries(Object.entries(numbers).filter(([k]) => k !== id)));
    setStarters(starters.map((s) => (s === id ? "" : s)));
    setAdded(added.filter((a) => a.key !== id));
  };
  const add = () => {
    const name = draft.name.trim();
    if (!name) return;
    const key = `new-${crypto.randomUUID()}`;
    setAdded([...added, { ...draft, name, key }]);
    setNumbers({ ...numbers, [key]: nextNumber() });
    setDraft({ ...draft, name: "" });
  };
  const card = {
    formation,
    players: squad.map((p) => ({ id: p.id.startsWith("new-") ? null : p.id, name: p.name, position: p.position, level: p.level, number: Number(numbers[p.id]), slot: starters.includes(p.id) ? starters.indexOf(p.id) + 1 : null })),
  };
  return (
    <ActionForm action={submitCard} submit="Publish squad" className="stack" keep>
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="card" value={JSON.stringify(card)} />
      <fieldset>
        <legend>Squad <span className="muted">{squadSize ? `${squad.length} of ${squadSize}` : squad.length}</span></legend>
        {choices.length > 12 && <input type="search" className="pick-find" aria-label="Find a player" placeholder="Find a player" value={find} onChange={(e) => setFind(e.target.value)} />}
        <ul className="picks">
          {shown.map((p) => (
            <li key={p.id}>
              <label className="check">
                <input type="checkbox" checked={p.id in numbers} onChange={(e) => toggle(p.id, e.target.checked)} />
                <span><b>{p.name}</b><small>{[p.team, POSITIONS[p.position], `${p.level} level`].filter(Boolean).join(", ")}{p.approved && ". Called up before"}</small>{p.code && <small className="new">Two accounts have this name. This one’s code is {p.code}</small>}</span>
              </label>
              {p.id in numbers && <input type="number" min={1} max={99} required aria-label={`Shirt number for ${p.name}`} value={numbers[p.id]} onChange={(e) => setNumbers({ ...numbers, [p.id]: e.target.value })} />}
            </li>
          ))}
        </ul>
        {!choices.length && !added.length && <p className="muted">Nobody has registered yet. Share the sign-up link, or add players below.</p>}
      </fieldset>
      <details>
        <summary>Add someone who hasn’t registered</summary>
        <div className="adder">
          <label>Full name<input value={draft.name} maxLength={80} autoComplete="off" onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></label>
          <label>Position<select value={draft.position} onChange={(e) => setDraft({ ...draft, position: e.target.value as Position })}>{Object.entries(POSITIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label>Level<select value={draft.level} onChange={(e) => setDraft({ ...draft, level: Number(e.target.value) })}>{(level ? [level] : LEVELS).map((l) => <option key={l}>{l}</option>)}</select></label>
          <button type="button" className="quiet" onClick={add}>Add to squad</button>
        </div>
      </details>
      <h3>Starting 11</h3>
      <StartingEleven squad={squad.map((p) => ({ id: p.id, name: p.name, number: Number(numbers[p.id]) || null }))} formation={formation} starters={starters} onFormation={setFormation} onStarters={setStarters} />
      <p className="muted">Everyone else in the squad is shortlisted.</p>
    </ActionForm>
  );
}
