import type { Tournament } from "./types";

/**
 * Always on the Tournament screen, played or not. `npm run db:setup` adds any that
 * are missing and never overwrites what staff have since written about them.
 */
export const PERMANENT: Tournament[] = [
  { id: "vc-cup", name: "VC Cup", played: "Once every 2 sessions", openTo: "Every faculty", squadSize: 20, about: "The tournament for the whole school. Each faculty puts together a 20-man squad to play for it." },
  { id: "sophomore-cup", name: "Sophomore Cup", played: "", openTo: "", squadSize: null, about: "" },
  { id: "deans-cup", name: "Dean’s Cup", played: "", openTo: "", squadSize: null, about: "" },
  { id: "hod-cup", name: "HOD Cup", played: "", openTo: "", squadSize: null, about: "" },
];
