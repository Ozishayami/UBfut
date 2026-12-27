"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

type Day = { key: string; label: string };

/** Swipeable row of days, with the chosen one kept in the middle. */
export function DayStrip({ days, chosen }: { days: Day[]; chosen: string | null }) {
  const ref = useRef<HTMLElement>(null);
  const first = days[0].key;
  useEffect(() => {
    const strip = ref.current;
    const link = strip?.querySelector<HTMLElement>("[data-middle]");
    if (strip && link) strip.scrollLeft = link.offsetLeft - (strip.clientWidth - link.offsetWidth) / 2;
  }, [chosen, first]);
  const middle = days[Math.floor(days.length / 2)].key;
  return (
    <nav className="days" aria-label="Day" ref={ref}>
      {days.map((d) => (
        <Link key={d.key} href={`/matches?day=${d.key}`} scroll={false} data-middle={d.key === middle ? "" : undefined} aria-current={d.key === chosen ? "date" : undefined}>{d.label}</Link>
      ))}
    </nav>
  );
}

/** Calendar button; the date field sits invisibly on top so the phone's own picker opens. */
export function DayPicker({ value, today }: { value: string; today: string }) {
  const router = useRouter();
  return (
    <label className="picker">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5h16V20H4zM4 9h16M8 3v3M16 3v3" /></svg>
      <b aria-hidden="true">{Number(today.slice(8))}</b>
      <span className="sr">Choose a date</span>
      <input
        type="date"
        key={value}
        defaultValue={value}
        onClick={(e) => { try { e.currentTarget.showPicker(); } catch { /* older browsers open it themselves */ } }}
        onChange={(e) => { if (e.target.value) router.push(`/matches?day=${e.target.value}`, { scroll: false }); }}
      />
    </label>
  );
}
