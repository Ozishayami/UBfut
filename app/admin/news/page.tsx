import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { requireStaff } from "@/lib/auth";
import { getLeague } from "@/lib/data";
import { formatDay } from "@/lib/format";
import { publishNews, removeNews } from "../actions";

export const metadata: Metadata = { title: "Manage news" };

export default async function ManageNews() {
  await requireStaff();
  const { news, tournaments } = await getLeague();
  return (
    <>
      <h1>News</h1>
      <div className="split even">
        <section>
          <h2>Write a story</h2>
          <ActionForm action={publishNews} submit="Publish story" className="stack">
            <label>Headline<input name="title" required maxLength={120} /></label>
            <label>Tournament<select name="tournamentId"><option value="">None, general news</option>{tournaments.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
            <label>Story<textarea name="body" required rows={9} /></label>
          </ActionForm>
          <p className="muted">Leave a blank line between paragraphs. Stories go live straight away.</p>
        </section>
        <section>
          <h2>Published</h2>
          {news.length ? <ul className="list">{news.map((n) => (
            <li key={n.id} className="event">
              <span><b><Link href={`/news/${n.id}`}>{n.title}</Link></b><small>{formatDay(n.publishedAt)}</small></span>
              <ActionForm action={removeNews} submit="Remove" quiet confirm="Remove this story?"><input type="hidden" name="id" value={n.id} /></ActionForm>
            </li>
          ))}</ul> : <p className="empty">No stories yet.</p>}
        </section>
      </div>
      <p className="back"><Link href="/admin">Staff area</Link></p>
    </>
  );
}
