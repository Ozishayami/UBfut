"use client";
export default function Error({ retry }: { error: unknown; retry: () => void }) {
  return <><h1>Scores didn’t load</h1><p className="empty">The site couldn’t reach its data. Check your connection, then <button type="button" onClick={() => retry()}>Try again</button></p></>;
}
