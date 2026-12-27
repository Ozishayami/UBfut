import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getLeague } from "@/lib/data";
import { hasMatches } from "@/lib/football";

/** Opens on Matches while any tournament has something live or still to play, otherwise on News. */
export async function GET() {
  await connection();
  // If the data can't be read, Matches shows the error with a way to retry.
  const matches = await getLeague().then(hasMatches, () => true);
  redirect(matches ? "/matches" : "/news");
}
