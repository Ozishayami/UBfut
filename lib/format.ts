const TZ = "Africa/Lagos";
const time = new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" });
const day = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" });
const date = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, day: "numeric", month: "short", year: "numeric" });

export const formatTime = (iso: string) => time.format(new Date(iso));
export const formatDay = (iso: string) => day.format(new Date(iso));
/** With the year, for matches from past sessions. */
export const formatDate = (iso: string) => date.format(new Date(iso));
/** Lets a name such as "Electrical/Electronic" wrap after its slash. */
export const wrappable = (name: string) => name.replaceAll("/", "/\u200b");
export const POSITIONS = { GK: "Goalkeeper", DF: "Defender", MF: "Midfielder", FW: "Forward" } as const;

/** Value for a datetime-local input, in Benin City time (UTC+1 all year). */
export const toLocalInput = (iso: string) => new Date(Date.parse(iso) + 3_600_000).toISOString().slice(0, 16);

export const LEVELS = [100, 200, 300, 400, 500, 600, 700, 800, 900];
