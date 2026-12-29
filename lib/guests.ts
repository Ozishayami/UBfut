import type { Team } from "./types";

/** A side in a friendly: only a name, so its badge is worked out from that. */
export function guest(id: string, name: string, side: "home" | "away"): Team {
  const words = name.normalize("NFD").replace(/[^A-Za-z0-9\s]/g, "").toUpperCase().split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? words.map((w) => w[0]).join("") : (words[0] ?? "");
  return { id, name, code: letters.length > 1 ? letters.slice(0, 3) : "FC", color: side === "home" ? "#3f5b8c" : "#8c4a3f", facultyId: null };
}
