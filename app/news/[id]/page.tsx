import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLeague } from "@/lib/data";
import { formatDay } from "@/lib/format";

export async function generateMetadata({ params }: PageProps<"/news/[id]">): Promise<Metadata> {
  const [{ news }, { id }] = await Promise.all([getLeague(), params]);
  return { title: news.find((n) => n.id === id)?.title ?? "Story not found" };
}

export default async function Story({ params }: PageProps<"/news/[id]">) {
  const [{ news }, { id }] = await Promise.all([getLeague(), params]);
  const story = news.find((n) => n.id === id);
  if (!story) notFound();
  return (
    <article className="article">
      <h1>{story.title}</h1>
      <small>{formatDay(story.publishedAt)}</small>
      {story.body.split(/\n\s*\n/).map((p, i) => <p key={i}>{p}</p>)}
      <p><Link href="/news">All news</Link></p>
    </article>
  );
}
