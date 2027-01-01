import "server-only";
import { refresh } from "next/cache";
import { forgetLeague } from "./data";

export type Result = { error?: string; done?: string } | null;

/** A problem the person can fix; its message is shown on the form. */
export class Invalid extends Error {}

export function text(form: FormData, key: string, label: string, max = 120) {
  const value = String(form.get(key) ?? "").trim();
  if (!value) throw new Invalid(`${label} is missing.`);
  if (value.length > max) throw new Invalid(`${label} is too long. Keep it under ${max} characters.`);
  return value;
}
export function whole(form: FormData, key: string, label: string, min: number, max: number) {
  const raw = String(form.get(key) ?? "").trim();
  const value = Number(raw);
  if (!raw || !Number.isInteger(value) || value < min || value > max) throw new Invalid(`${label} must be a whole number from ${min} to ${max}.`);
  return value;
}
export function oneOf<T extends string>(form: FormData, key: string, label: string, options: readonly T[]) {
  const value = form.get(key) as T;
  if (!options.includes(value)) throw new Invalid(`Choose a ${label}.`);
  return value;
}
/** Free text that may be left blank. */
export function optional(form: FormData, key: string, label: string, max: number) {
  const value = String(form.get(key) ?? "").replace(/\r\n/g, "\n").trim();
  if (value.length > max) throw new Invalid(`${label} is too long. Keep it under ${max} characters.`);
  return value;
}
export function emailIn(form: FormData) {
  const email = text(form, "email", "Email", 200).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Invalid("Enter an email address, such as name@example.com.");
  return email;
}

/** Runs a write and turns expected failures into messages. Check who is asking before calling it. */
export async function save(run: () => Promise<string>): Promise<Result> {
  let done: string;
  try {
    done = await run();
  } catch (e) {
    if (e instanceof Invalid) return { error: e.message };
    const code = (e as { code?: string }).code;
    if (code === "23505") return { error: "That already exists. Check the name, code or shirt number." };
    if (code === "23503") return { error: "Something else still uses this, or it was removed. Reload and check." };
    console.error(e);
    return { error: "That wasn’t saved. Check your connection and try again." };
  }
  forgetLeague();
  refresh();
  return { done };
}
