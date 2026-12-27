import Link from "next/link";
export default function NotFound() {
  return <><h1>Page not found</h1><p className="empty">That match, team or player isn’t here. <Link href="/matches">Go to matches</Link></p></>;
}
