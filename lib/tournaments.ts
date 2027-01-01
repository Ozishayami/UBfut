import type { Tournament } from "./types";

/**
 * Always on the Tournament screen, played or not. `npm run db:setup` adds any that
 * are missing and never overwrites what staff have since written about them.
 */
export const PERMANENT: Tournament[] = [
  { id: "vc-cup", name: "VC Cup", played: "Once every 2 sessions", openTo: "Every faculty", perFaculty: false, squadSize: 20, level: null, about: "The tournament for the whole school. Each faculty puts together a 20-man squad to play for it." },
  { id: "sophomore-cup", name: "Sophomore Cup", played: "Once every 2 sessions", openTo: "Year 2 students, every faculty", perFaculty: false, squadSize: 20, level: 200, about: "The whole-school tournament for year 2 students. Each faculty puts together a 20-man squad from its 200 level." },
  { id: "deans-cup", name: "Dean’s Cup", played: "", openTo: "Departments in each faculty", perFaculty: true, squadSize: null, level: null, about: "Every faculty runs its own Dean’s Cup, played between its departments." },
  { id: "hod-cup", name: "HOD Cup", played: "", openTo: "", perFaculty: false, squadSize: null, level: null, about: "" },
];
