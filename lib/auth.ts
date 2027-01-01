import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getSql } from "./db";
import { checkPassword, hashPassword } from "./password";

const COOKIE = "ubfut_staff";
const SESSION_DAYS = 14;
const MAX_FAILURES = 10;
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export type Staff = { id: string; name: string; admin: boolean; /** Set for a faculty's Director of Sports. */ facultyId: string | null };

const currentStaff = cache(async (): Promise<Staff | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || !process.env.DATABASE_URL) return null;
  const [staff] = await getSql()<Staff[]>`
    select staff.id, staff.name, staff.admin, staff.faculty_id from sessions join staff on staff.id = sessions.staff_id
    where token_hash = ${hashToken(token)} and expires_at > now()`;
  return staff ?? null;
});

const signedIn = async () => (await currentStaff()) ?? redirect("/admin/login");

/** Call first in every admin page and action. A Director of Sports is sent to their own faculty instead. */
export async function requireStaff(): Promise<Staff> {
  const staff = await signedIn();
  return staff.facultyId ? redirect(`/admin/squads/${staff.facultyId}`) : staff;
}
/** For a faculty's players and team cards: its own Director of Sports, or an admin. */
export async function requireFaculty(facultyId: string): Promise<Staff> {
  const staff = await signedIn();
  if (staff.admin || staff.facultyId === facultyId) return staff;
  return redirect(staff.facultyId ? `/admin/squads/${staff.facultyId}` : "/admin");
}

let decoy: Promise<string> | undefined;

/** Returns an error message, or null once signed in. */
export async function signIn(email: string, password: string): Promise<string | null> {
  const sql = getSql();
  const [staff] = await sql<{ id: string; passwordHash: string; locked: boolean }[]>`
    select id, password_hash, coalesce(locked_until > now(), false) as locked from staff where email = ${email.trim().toLowerCase()}`;
  if (staff?.locked) return "Too many attempts. Wait 15 minutes, then try again.";
  // Unknown emails do the same work, so timing does not reveal who has an account.
  const ok = await checkPassword(password, staff?.passwordHash ?? (await (decoy ??= hashPassword("decoy"))));
  if (!staff || !ok) {
    if (staff) {
      await sql`
        update staff set
          locked_until = case when failed_sign_ins + 1 >= ${MAX_FAILURES} then now() + interval '15 minutes' end,
          failed_sign_ins = case when failed_sign_ins + 1 >= ${MAX_FAILURES} then 0 else failed_sign_ins + 1 end
        where id = ${staff.id}`;
    }
    return "That email and password don’t match a staff account.";
  }
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await sql`update staff set failed_sign_ins = 0, locked_until = null where id = ${staff.id}`;
  await sql`delete from sessions where expires_at < now()`;
  await sql`insert into sessions (token_hash, staff_id, expires_at) values (${hashToken(token)}, ${staff.id}, ${expires})`;
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", expires });
  return null;
}

export async function signOut() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await getSql()`delete from sessions where token_hash = ${hashToken(token)}`;
  jar.delete(COOKIE);
}
