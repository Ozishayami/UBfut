import type { Metadata } from "next";
import Link from "next/link";
import { getLeague } from "@/lib/data";
import { formatDay } from "@/lib/format";

export const metadata: Metadata = { title: "News" };

export default async function News() {
  const { news } = await getLeague();
  return (
    <>
      <h1>News</h1>
      {news.length ? (
        <ul className="list">
          {news.map((n) => (
            <li key={n.id}>
              <Link href={`/news/${n.id}`} className="story"><b>{n.title}</b><span>{n.body.split(/\n\s*\n/)[0]}</span><small>{formatDay(n.publishedAt)}</small></Link>
            </li>
          ))}
        </ul>
      ) : <p className="empty">No news yet.</p>}
    </>
  );
}
