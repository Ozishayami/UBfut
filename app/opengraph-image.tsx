import { getLeague } from "@/lib/data";
import { SHARE_SIZE, sitePicture } from "@/lib/share";

export const alt = "UBfut: University of Benin football, with the latest match scores";
export const size = SHARE_SIZE;
export const contentType = "image/png";

export default async function Image() {
  return sitePicture(await getLeague());
}
