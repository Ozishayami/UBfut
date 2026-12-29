import { dayKey, dayLabel } from "@/lib/days";
import { formatTime } from "@/lib/format";

/** Free kick-off times, grouped by day, for a select. */
export function TimeOptions({ times, today }: { times: string[]; today: string }) {
  return [...Map.groupBy(times, (t) => dayKey(t))].map(([day, list]) => (
    <optgroup key={day} label={dayLabel(day, today)}>{list.map((t) => <option key={t} value={t}>{dayLabel(day, today)}, {formatTime(t)}</option>)}</optgroup>
  ));
}
