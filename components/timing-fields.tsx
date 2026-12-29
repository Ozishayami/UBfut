import type { Timing } from "@/lib/schedule";

export function TimingFields({ timing }: { timing: Timing }) {
  return (
    <>
      <label>Minutes per half<input type="number" name="halfMinutes" min={5} max={45} defaultValue={timing.halfMinutes} required /></label>
      <label>Minutes for the break<input type="number" name="breakMinutes" min={0} max={30} defaultValue={timing.breakMinutes} required /></label>
    </>
  );
}
