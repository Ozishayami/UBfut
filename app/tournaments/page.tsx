import type { Metadata } from "next";
import { CupList, type Cup } from "@/components/cup-list";
import { LiveRefresh } from "@/components/live-refresh";
import { CupStatus } from "@/components/tournament";
import { getLeague } from "@/lib/data";
import { facultiesOf } from "@/lib/football";

export const metadata: Metadata = { title: "Tournament" };

export default async function Tournaments() {
  const league = await getLeague();
  const cups: Cup[] = league.tournaments.flatMap((t) => [
    { id: t.id, href: `/tournaments/${t.id}`, name: t.name, status: <CupStatus tournament={t} league={league} fallback={t.perFaculty ? "One in every faculty" : "Not started yet"} /> },
    // Each faculty's own cup can be searched for and followed too.
    ...(t.perFaculty ? facultiesOf(league) : []).map((f) => ({
      id: `${t.id}/${f.id}`,
      href: `/tournaments/${t.id}/${f.id}`,
      name: `${f.name} ${t.name}`,
      status: <CupStatus tournament={t} league={league} facultyId={f.id} fallback="Not started yet" />,
      found: true,
    })),
  ]);
  return (
    <>
      <LiveRefresh />
      <h1>Tournament</h1>
      <CupList cups={cups} />
    </>
  );
}
