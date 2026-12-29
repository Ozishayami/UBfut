import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { requireStaff } from "@/lib/auth";
import { allPostponements } from "@/lib/bookings";
import { getLeague } from "@/lib/data";
import { contextOf, titleOf } from "@/lib/football";
import { formatDay, formatTime } from "@/lib/format";
import { clashWith, pitchMinutes } from "@/lib/schedule";
import type { Postponement } from "@/lib/slots";
import type { Match } from "@/lib/types";
import { answerPostponement } from "../actions";

export const metadata: Metadata = { title: "Requests to postpone" };

export default async function Postponements() {
  const staff = await requireStaff();
  const [league, all] = await Promise.all([getLeague(), allPostponements()]);
  const rows = all.flatMap((request) => {
    const match = league.matches.find((m) => m.id === request.matchId);
    return match ? [{ request, match }] : [];
  });
  const open = rows.filter(({ request, match }) => request.status === "requested" && (match.status === "scheduled" || match.status === "postponed"));
  const past = rows.filter((r) => !open.includes(r));
  const when = (iso: string) => `${formatDay(iso)}, ${formatTime(iso)}`;
  const about = (request: Postponement, match: Match) => (
    <div>
      <b><Link href={`/admin/matches/${match.id}`}>{titleOf(league, match)}</Link></b>
      <small>{contextOf(league, match)}. {match.status === "postponed" ? "No time set" : `Now ${when(match.kickoff)}`}</small>
      <small>{request.team} asked: {request.reason}</small>
      <small>{request.name}, <a href={`tel:${request.phone}`}>{request.phone}</a></small>
    </div>
  );
  return (
    <>
      <h1>Requests to postpone</h1>
      {open.length ? (
        <ul className="list">
          {open.map(({ request, match }) => {
            const preferred = request.preferred.toISOString();
            const free = request.preferred > new Date() && !clashWith(league.matches, request.preferred.getTime(), pitchMinutes(match), match.id);
            const id = <input type="hidden" name="id" value={request.id} />;
            return (
              <li key={request.id} className="request">
                <div>{about(request, match)}<p>Prefers {when(preferred)}. {free ? "The pitch is free then." : "That’s taken now, so approving moves it to the next free time."}</p></div>
                {staff.admin && <><ActionForm action={answerPostponement} submit="Approve">{id}<input type="hidden" name="answer" value="approved" /></ActionForm>
                <ActionForm action={answerPostponement} submit="Decline" quiet confirm="Decline this request?">{id}<input type="hidden" name="answer" value="declined" /></ActionForm></>}
              </li>
            );
          })}
        </ul>
      ) : <p className="empty">No requests waiting.</p>}
      <p className="muted">{staff.admin ? "Approving moves the match straight away. The site doesn’t message anyone, so call both teams." : "Only an admin can approve or decline these."}</p>
      {past.length > 0 && <section><h2>Answered</h2><ul className="list">{past.map(({ request, match }) => <li key={request.id} className="request">{about(request, match)}<b>{{ requested: "Not answered", approved: "Approved", declined: "Declined" }[request.status]}</b></li>)}</ul></section>}
      <p className="back"><Link href="/admin">Staff area</Link></p>
    </>
  );
}
