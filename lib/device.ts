import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";

// People don't have accounts, so their history follows the phone they booked on.
// Only a hash is stored: the table alone can't be used to see someone's bookings.
const COOKIE = "ubfut_device";
const hash = (token: string) => createHash("sha256").update(token).digest("hex");

export async function knownDevice() {
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? hash(token) : null;
}

/** For server actions only: remembers this phone if it is new. */
export async function rememberDevice() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value ?? randomBytes(32).toString("base64url");
  jar.set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 400 * 86_400 });
  return hash(token);
}
