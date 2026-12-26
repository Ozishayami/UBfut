import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "More" };

const LINKS = [
  ["/teams", "Teams", "Every faculty side, with squad and form"],
  ["/players", "Players", "Search the registered players"],
  ["/fixtures", "Fixtures", "Everything still to be played"],
  ["/fixtures?show=results", "Results", "Every finished match"],
  ["/admin", "Staff area", "Score matches and manage teams, players and news"],
] as const;

export default function More() {
  return (
    <>
      <h1>More</h1>
      <ul className="list more">
        {LINKS.map(([href, title, text]) => <li key={href}><Link href={href}><b>{title}</b><small>{text}</small></Link></li>)}
      </ul>
    </>
  );
}
