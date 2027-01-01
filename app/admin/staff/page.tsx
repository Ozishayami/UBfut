import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { requireStaff, type Staff } from "@/lib/auth";
import { getSql } from "@/lib/db";
import { getLeague } from "@/lib/data";
import { facultiesOf } from "@/lib/football";
import { addDos, removeDos, resetDos, setAdmin } from "../actions";

export const metadata: Metadata = { title: "Staff" };

export default async function ManageStaff() {
  const me = await requireStaff();
  const [everyone, league] = await Promise.all([getSql()<(Staff & { email: string })[]>`select id, name, email, admin, faculty_id from staff order by name`, getLeague()]);
  const staff = everyone.filter((s) => !s.facultyId);
  const directors = everyone.filter((s) => s.facultyId);
  const faculties = facultiesOf(league);
  return (
    <>
      <h1>Staff</h1>
      <ul className="list">
        {staff.map((s) => (
          <li key={s.id} className="request">
            <div><b>{s.name}{s.id === me.id && " (you)"}</b><small>{s.admin ? "Admin" : "Scores matches and answers bookings"}</small></div>
            {me.admin && s.id !== me.id && (
              <ActionForm action={setAdmin} submit={s.admin ? "Remove admin" : "Make admin"} quiet={s.admin} confirm={s.admin ? `Stop ${s.name} being an admin?` : `Make ${s.name} an admin?`}>
                <input type="hidden" name="id" value={s.id} /><input type="hidden" name="admin" value={s.admin ? "no" : "yes"} />
              </ActionForm>
            )}
          </li>
        ))}
      </ul>
      <p className="muted">Only admins can postpone or void matches, change kick-off times, answer requests to postpone, and choose other admins.</p>
      <section>
        <h2>Directors of Sports</h2>
        <p className="muted">A DOS sends coaches their team cards and looks after players, only in their own faculty.</p>
        <ul className="list">
          {directors.map((s) => (
            <li key={s.id} className="request">
              <div><b>{faculties.find((f) => f.id === s.facultyId)?.name}</b><small>{s.name}{me.admin && `, ${s.email}`}</small></div>
              {me.admin && <>
                <ActionForm action={resetDos} submit="New password" quiet confirm={`Give ${s.name} a new password? The old one stops working.`}><input type="hidden" name="id" value={s.id} /></ActionForm>
                <ActionForm action={removeDos} submit="Remove" quiet confirm={`Remove ${s.name}’s account?`}><input type="hidden" name="id" value={s.id} /></ActionForm>
              </>}
            </li>
          ))}
        </ul>
        {!directors.length && <p className="empty">None added yet.</p>}
        {me.admin && (
          <ActionForm action={addDos} submit="Add DOS" className="stack">
            <label>Faculty<select name="facultyId" required defaultValue=""><option value="" disabled>Choose</option>{faculties.map((f) => <option key={f.id} value={f.id}>{f.name}{directors.some((s) => s.facultyId === f.id) ? " (has one)" : ""}</option>)}</select></label>
            <label>Name<input name="name" required maxLength={80} autoComplete="off" /></label>
            <label>Email<input type="email" name="email" required maxLength={200} autoComplete="off" /></label>
          </ActionForm>
        )}
      </section>
      <p className="back"><Link href="/admin">Staff area</Link></p>
    </>
  );
}
