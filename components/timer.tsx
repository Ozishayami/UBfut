"use client";
import { useEffect, useState } from "react";
import type { Match } from "@/lib/types";

const text = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/** The running match clock, and a countdown through the break. `now` is the server's time, so a wrong phone clock doesn't matter. */
export function Timer({ match, now }: { match: Pick<Match, "status" | "periodStartedAt" | "breakStartedAt" | "halfMinutes" | "breakMinutes">; now: number }) {
  const [time, setTime] = useState(now);
  useEffect(() => {
    const ahead = Date.now() - now;
    const tick = () => setTime(Date.now() - ahead);
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [now]);
  const since = (at: string | null) => (at ? Math.max(0, Math.floor((time - Date.parse(at)) / 1000)) : 0);
  if (match.status === "half_time") {
    const left = match.breakMinutes * 60 - since(match.breakStartedAt);
    return <p className="timer"><b role="timer">{text(Math.max(0, left))}</b><span>{left > 0 ? "Break, time left" : "Break is over"}</span></p>;
  }
  const second = match.status === "second_half";
  const half = match.halfMinutes * 60;
  const gone = since(match.periodStartedAt);
  return (
    <p className="timer">
      <b role="timer">{text((second ? half : 0) + Math.min(gone, half))}</b>
      {gone > half && <i>+{text(gone - half)}</i>}
      <span>{second ? "Second half" : "First half"}{gone > half ? ", added time" : ` of ${match.halfMinutes} minutes`}</span>
    </p>
  );
}
