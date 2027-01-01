import "server-only";
import { createHash, randomBytes, randomInt } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { getSql } from "./db";
import { rememberDevice } from "./device";
import { Invalid } from "./forms";
import { sendMail } from "./mail";
import type { Player } from "./types";

// Players sign in with a code sent to their email. The email is the only private thing kept about them.
const COOKIE = "ubfut_player";
const SESSION_DAYS = 90;
const CODE_MINUTES = 10;
const MAX_TRIES = 5;
/** Codes sent in an hour: to one email, from one phone, and in all, so the form can't be used to send junk. */
const LIMITS = { email: 5, device: 5, all: 500 };
const hash = (s: string) => createHash("sha256").update(s).digest("hex");

export type Account = { email: string; declined: boolean; player: (Player & { approved: boolean }) | null };

export const currentAccount = cache(async (): Promise<Account | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || !process.env.DATABASE_URL) return null;
  const sql = getSql();
  const [account] = await sql<{ email: string; declined: boolean; playerId: string | null }[]>`
    select a.email, a.declined, a.player_id from player_sessions s join player_accounts a using (email) where s.token_hash = ${hash(token)} and s.expires_at > now()`;
  if (!account) return null;
  const [player] = account.playerId ? await sql<NonNullable<Account["player"]>[]>`select id, team_id, name, position, level, approved from players where id = ${account.playerId}` : [];
  return { email: account.email, declined: account.declined, player: player ?? null };
});

export async function sendCode(email: string) {
  const sql = getSql();
  const device = await rememberDevice();
  const code = String(randomInt(1_000_000)).padStart(6, "0");
  const id = await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(2)`;
    await tx`delete from player_codes where sent_at < now() - interval '1 day'`;
    // Sign-ups nobody ever vouched for aren't kept.
    await tx`delete from players p where not approved and registered_at < now() - interval '1 year' and not exists (select 1 from card_players c where c.player_id = p.id)`;
    const [n] = await tx<{ email: number; device: number; all: number }[]>`
      select count(*) filter (where email = ${email})::int as email, count(*) filter (where device = ${device})::int as device, count(*)::int as all
      from player_codes where sent_at > now() - interval '1 hour'`;
    if (n.email >= LIMITS.email || n.device >= LIMITS.device || n.all >= LIMITS.all) throw new Invalid("Too many codes were sent. Wait an hour, then try again.");
    const [row] = await tx<{ id: string }[]>`insert into player_codes ${tx({ email, device, codeHash: hash(email + code) })} returning id`;
    return row.id;
  });
  try {
    await sendMail(email, `${code} is your UBfut code`, `Your UBfut code is ${code}. It works for ${CODE_MINUTES} minutes.\n\nIf you didn’t ask for it, ignore this email.`);
  } catch (e) {
    await sql`delete from player_codes where id = ${id}`;
    console.error(e);
    throw new Invalid("The email couldn’t be sent. Check the address, then try again.");
  }
}

export async function checkCode(email: string, code: string) {
  const sql = getSql();
  // Counting the try in the same statement means guesses sent together still run out.
  const [tried] = await sql<{ id: string; codeHash: string }[]>`
    update player_codes set tries = tries + 1
    where id = (select id from player_codes where email = ${email} order by sent_at desc limit 1) and tries < ${MAX_TRIES} and sent_at > now() - make_interval(mins => ${CODE_MINUTES})
    returning id, code_hash`;
  if (!tried) throw new Invalid("That code has expired. Ask for a new one.");
  if (tried.codeHash !== hash(email + code)) throw new Invalid("That code isn’t right. Check the latest email.");
  // Only one sign-in per code.
  if (!(await sql`delete from player_codes where id = ${tried.id} returning id`).length) throw new Invalid("That code has been used. Ask for a new one.");
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await sql`insert into player_accounts ${sql({ email })} on conflict do nothing`;
  await sql`delete from player_sessions where expires_at < now()`;
  await sql`insert into player_sessions ${sql({ tokenHash: hash(token), email, expiresAt: expires })}`;
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", expires });
}

export async function signOutPlayer() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await getSql()`delete from player_sessions where token_hash = ${hash(token)}`;
  jar.delete(COOKIE);
}
