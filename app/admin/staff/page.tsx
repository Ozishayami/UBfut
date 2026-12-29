import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { requireStaff, type Staff } from "@/lib/auth";
import { getSql } from "@/lib/db";
import { setAdmin } from "../actions";

export const metadata: Metadata = { title: "Staff" };

export default async function ManageStaff() {
  const me = await requireStaff();
  const staff = await getSql()<Staff[]>`select id, name, admin from staff order by name`;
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
      <p className="back"><Link href="/admin">Staff area</Link></p>
    </>
  );
}
