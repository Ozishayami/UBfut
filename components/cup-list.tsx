"use client";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";

export type Cup = { id: string; href: string; name: string; status: React.ReactNode; /** Listed only when searched for. */ found?: boolean };

const KEY = "following";
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  // Keeps other open tabs in step.
  addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    removeEventListener("storage", listener);
  };
}
let unsaved = "[]";
const read = () => {
  try {
    return localStorage.getItem(KEY) ?? "[]";
  } catch {
    return unsaved;
  }
};
function parse(saved: string): string[] {
  try {
    const ids = JSON.parse(saved);
    return Array.isArray(ids) ? ids : [];
  } catch {
    return [];
  }
}
function toggle(id: string) {
  const ids = parse(read());
  unsaved = JSON.stringify(ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]);
  try {
    localStorage.setItem(KEY, unsaved);
  } catch {
    // Storage is blocked; the choice lasts until the page is closed.
  }
  for (const listener of listeners) listener();
}

/** "deans" finds "Dean’s". */
const plain = (s: string) => s.toLowerCase().replace(/[’']/g, "");

export function CupList({ cups }: { cups: Cup[] }) {
  const following = parse(useSyncExternalStore(subscribe, read, () => "[]"));
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState(false);
  const terms = plain(search).split(/\s+/).filter(Boolean);
  const matches = cups.filter((c) => terms.every((t) => plain(c.name).includes(t)));
  const followed = following.flatMap((id) => cups.find((c) => c.id === id) ?? []);
  const rest = cups.filter((c) => !c.found && !following.includes(c.id));

  const row = (cup: Cup, button: boolean) => {
    const on = following.includes(cup.id);
    return (
      <li key={cup.id}>
        <Link href={cup.href}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 4h9v5.5a4.5 4.5 0 01-9 0zM7.5 6H4.2c0 3.4 1.2 5.5 4 6M16.5 6h3.3c0 3.4-1.2 5.5-4 6M12 14v5.5M8.5 20h7" /></svg>
          <span><b>{cup.name}</b><small>{cup.status}</small></span>
        </Link>
        {button && <button type="button" onClick={() => toggle(cup.id)} aria-label={`${on ? "Unfollow" : "Follow"} ${cup.name}`}>{on ? "Unfollow" : "Follow"}</button>}
      </li>
    );
  };

  return (
    <>
      <label className="find">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.5 4a6.5 6.5 0 100 13 6.5 6.5 0 000-13zM15.5 15.5L20 20" /></svg>
        <span className="sr">Find tournaments</span>
        <input type="search" placeholder="Find tournaments" value={search} onChange={(e) => setSearch(e.target.value)} />
      </label>
      {terms.length > 0 ? (
        <section aria-live="polite">
          {matches.length ? <ul className="cups">{matches.map((c) => row(c, true))}</ul> : <p className="empty">No tournament matches “{search.trim()}”.</p>}
        </section>
      ) : (
        <>
          {followed.length > 0 && (
            <section>
              <div className="head"><h2>Following</h2><button type="button" className="text-button" onClick={() => setEditing(!editing)}>{editing ? "Done" : "Edit"}</button></div>
              <ul className="cups">{followed.map((c) => row(c, editing))}</ul>
            </section>
          )}
          {rest.length > 0 && (
            <section>
              <h2>{followed.length ? "More tournaments" : "All tournaments"}</h2>
              <ul className="cups">{rest.map((c) => row(c, true))}</ul>
            </section>
          )}
        </>
      )}
    </>
  );
}
