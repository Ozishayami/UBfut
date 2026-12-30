"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/news", label: "News", also: [], icon: "M4 4h16v16H4zM7.5 8h3.5v3.5H7.5zM14 8h2.5M14 11.5h2.5M7.5 14.5h9M7.5 17h5.5" },
  { href: "/matches", label: "Matches", also: [], icon: "M3 5h18v14H3zM12 5v4.2M12 14.8V19M12 9.2a2.8 2.8 0 100 5.6 2.8 2.8 0 000-5.6zM3 9.5h2.5v5H3M21 9.5h-2.5v5H21" },
  { href: "/tournaments", label: "Tournament", also: [], icon: "M7.5 4h9v5.5a4.5 4.5 0 01-9 0zM7.5 6H4.2c0 3.4 1.2 5.5 4 6M16.5 6h3.3c0 3.4-1.2 5.5-4 6M12 14v5.5M8.5 20h7" },
  { href: "/book", label: "Book pitch", also: ["/bookings"], icon: "M4 5.5h16V20H4zM4 9.5h16M8 3v3M16 3v3M9 14.8l2 2 4-4", action: true },
  { href: "/more", label: "More", also: ["/best-xi", "/teams", "/players", "/reminders", "/settings", "/admin"], icon: "M4 6h16M4 12h16M4 18h16" },
];

export function NavBar({ path }: { path: string | null }) {
  const within = (base: string) => path === base || !!path?.startsWith(`${base}/`);
  return (
    <nav className="nav" aria-label="Main">
      {TABS.map(({ href, label, also, icon, action }) => (
        <Link key={href} href={href} className={action ? "nav-action" : undefined} aria-current={within(href) || also.some(within) ? "page" : undefined}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon} /></svg>
          <span>{label}</span>
        </Link>
      ))}
    </nav>
  );
}

export function Nav() {
  return <NavBar path={usePathname()} />;
}
