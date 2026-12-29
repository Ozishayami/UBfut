"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

/** Swipeable row of days; the chosen one is brought to the middle. */
export function DayStrip({ days, chosen }: { days: { key: string; label: string; number: number; weekday: string; href: string }[]; chosen: string }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const strip = ref.current;
    const link = strip?.querySelector<HTMLElement>("[aria-current]");
    if (strip && link) strip.scrollLeft = link.offsetLeft - (strip.clientWidth - link.offsetWidth) / 2;
  }, [chosen]);
  return (
    <nav className="days" aria-label="Day" ref={ref}>
      {days.map((d) => <Link key={d.key} href={d.href} scroll={false} aria-label={d.label} aria-current={d.key === chosen ? "date" : undefined}><b>{d.number}</b>{d.weekday}</Link>)}
    </nav>
  );
}

/** Date button for Matches; the field sits invisibly on top so the phone's own calendar opens. */
export function DayPicker({ value, label, today, tournament }: { value: string; label: string; today: string; tournament?: string }) {
  const router = useRouter();
  return (
    <label className="chip picker">
      <span><span className="sr">Date: </span>{label}</span>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5h16V20H4zM4 9.5h16M8 3v3M16 3v3" /></svg>
      <input
        type="date"
        key={value}
        defaultValue={value}
        onClick={(e) => { try { e.currentTarget.showPicker(); } catch { /* older browsers open it themselves */ } }}
        onChange={(e) => {
          const day = e.target.value;
          if (!day) return;
          const q = new URLSearchParams({ day });
          // A day that has gone only has results.
          if (day < today) q.set("show", "completed");
          if (tournament) q.set("tournament", tournament);
          router.push(`/matches?${q}`, { scroll: false });
        }}
      />
    </label>
  );
}
