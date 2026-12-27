import type { Tournament } from "./types";

/**
 * Always on the Tournament screen, played or not. `npm run db:setup` adds any that
 * are missing and never overwrites what staff have since written about them.
 */
export const PERMANENT: Tournament[] = [
  { id: "vc-cup", name: "VC Cup", played: "Once every 2 sessions", openTo: "", about: "" },
  { id: "sophomore-cup", name: "Sophomore Cup", played: "", openTo: "", about: "" },
  { id: "deans-cup", name: "Dean’s Cup", played: "", openTo: "", about: "" },
  { id: "hod-cup", name: "HOD Cup", played: "", openTo: "", about: "" },
];
