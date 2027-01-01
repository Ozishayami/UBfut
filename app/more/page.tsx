import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "More" };

const LINKS = [
  ["/best-xi", "Seasonal Best XI", "Vote for the best player in each position"],
  ["/teams", "Teams", "Every faculty and its departments"],
  ["/players", "Players", "Search the registered players"],
  ["/join", "Player sign-up", "Register to play, or see your profile"],
  ["/reminders", "Reminders", "Follow a faculty and hear about its matches"],
  ["/bookings", "Your bookings", "What you’ve booked, and requests to postpone"],
  ["/matches?show=completed", "Match history", "Every match played, with scores and lineups"],
  ["/settings", "Settings", "Switch between dark and light"],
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
