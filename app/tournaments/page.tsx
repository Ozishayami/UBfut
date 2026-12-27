import type { Metadata } from "next";
import Link from "next/link";
import { LiveRefresh } from "@/components/live-refresh";
import { CupStatus } from "@/components/tournament";
import { getLeague } from "@/lib/data";

export const metadata: Metadata = { title: "Tournament" };

export default async function Tournaments() {
  const league = await getLeague();
  return (
    <>
      <LiveRefresh />
      <h1>Tournament</h1>
      <ul className="cups">
        {league.tournaments.map((t) => (
          <li key={t.id}>
            <Link href={`/tournaments/${t.id}`}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 4h9v5.5a4.5 4.5 0 01-9 0zM7.5 6H4.2c0 3.4 1.2 5.5 4 6M16.5 6h3.3c0 3.4-1.2 5.5-4 6M12 14v5.5M8.5 20h7" /></svg>
              <span><b>{t.name}</b>{t.played && <small>{t.played}</small>}</span>
              <span className="cup-status"><CupStatus tournament={t} league={league} fallback={t.perFaculty ? "One in every faculty" : "Not started yet"} /></span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
