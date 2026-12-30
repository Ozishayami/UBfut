import { getLeague } from "@/lib/data";
import { matchPicture, SHARE_SIZE, sitePicture } from "@/lib/share";

export const alt = "The teams and the score";
export const size = SHARE_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const [league, { id }] = await Promise.all([getLeague(), params]);
  const match = league.matches.find((m) => m.id === id);
  return match ? matchPicture(league, match) : sitePicture(league);
}
