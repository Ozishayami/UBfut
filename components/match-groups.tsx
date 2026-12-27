"use client";
import { useEffect, useRef, useState } from "react";

/** Wraps the collapsible tournaments and adds one button that folds or unfolds them all. */
export function MatchGroups({ children, count }: { children: React.ReactNode; count: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [anyOpen, setAnyOpen] = useState(true);
  const groups = () => [...(ref.current?.querySelectorAll("details") ?? [])];
  useEffect(() => {
    const box = ref.current;
    const update = () => setAnyOpen([...(box?.querySelectorAll("details") ?? [])].some((g) => g.open));
    // "toggle" doesn't bubble, so catch it on the way down.
    box?.addEventListener("toggle", update, true);
    return () => box?.removeEventListener("toggle", update, true);
  }, []);
  return (
    <div className="groups" ref={ref}>
      {children}
      {count > 1 && (
        <button type="button" className="fold-all" onClick={() => { for (const g of groups()) g.open = !anyOpen; }}>
          {anyOpen ? "Hide all" : "Show all"}
          <svg viewBox="0 0 24 24" aria-hidden="true" className={anyOpen ? undefined : "down"}><path d="M6 15l6-6 6 6" /></svg>
        </button>
      )}
    </div>
  );
}
