import { SPOTS } from "@/lib/best-xi";

export type Pick = { name: string; code: string; color: string };

/** Eleven places on one pitch, attacking upwards. Empty places show what they are. */
export function XiPitch({ picks, label }: { picks: Partial<Record<number, Pick>>; label: string }) {
  return (
    <div className="pitch xi">
      <div className="pitch-lines" aria-hidden="true"><i /><i /><i /><i /><i /><i /></div>
      <ul aria-label={label}>
        {SPOTS.map(({ slot, name, x, y }) => {
          const pick = picks[slot];
          return (
            <li key={slot} style={{ left: `${x}%`, top: `${y}%` }}>
              <span className={pick ? "spot" : "spot open"} style={pick && { background: pick.color }} aria-hidden="true">{pick?.code}</span>
              <span className="spot-name"><span className="sr">{name}: {pick?.name ?? "not chosen"}</span><span aria-hidden="true">{pick ? pick.name.split(" ").at(-1) : name.split(/[ -]/).map((w) => w[0].toUpperCase()).join("")}</span></span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
