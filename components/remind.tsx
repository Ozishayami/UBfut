"use client";
import { useState, useTransition } from "react";
import { setReminder } from "@/app/actions";

type Props = { /** Null while reminders aren't set up. */ pushKey: string | null; kind: "faculty" | "match"; id: string; name: string; on: boolean };

const LABELS = { faculty: ["Follow", "Following"], match: ["Remind me", "Reminder on"] } as const;

/** This phone's address for notifications, asking permission if it has to. Throws what to tell the person. */
async function address(pushKey: string) {
  if (!("serviceWorker" in navigator && "PushManager" in window && "Notification" in window)) {
    const apple = /iPhone|iPad|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
    throw new Error(apple ? "On an iPhone, add UBfut to your home screen first: open it in Safari, tap Share, then Add to Home Screen. Then open it from there and try again." : "This browser can’t show reminders. Open UBfut in Chrome and try again.");
  }
  if ((await Notification.requestPermission()) !== "granted") throw new Error("Notifications are turned off for UBfut. Allow them in your browser’s settings, then try again.");
  await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
  const worker = await navigator.serviceWorker.ready;
  const saved = await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: pushKey });
  const { endpoint, keys } = saved.toJSON();
  return { endpoint: endpoint!, p256dh: keys!.p256dh, auth: keys!.auth };
}

export function Remind({ pushKey, kind, id, name, on }: Props) {
  const [problem, setProblem] = useState("");
  const [pending, start] = useTransition();
  const toggle = () => {
    setProblem("");
    if (!pushKey) return setProblem("Reminders aren’t switched on yet.");
    // Asked for before anything else, because browsers only allow it straight after a tap.
    const asked = on ? Promise.resolve(null) : address(pushKey);
    start(async () => {
      let at;
      try {
        at = await asked;
      } catch (e) {
        // Browser errors aren't written for people.
        return setProblem(e instanceof DOMException ? "Your browser couldn’t turn on reminders. Try again." : (e as Error).message);
      }
      const error = await setReminder(kind, id, !on, at).catch(() => "That wasn’t saved. Check your connection and try again.");
      if (error) setProblem(error);
    });
  };
  return (
    <div className="remind">
      <button type="button" onClick={toggle} disabled={pending} aria-pressed={on} aria-label={`${LABELS[kind][0]}: ${name}`}>{pending ? "Saving…" : LABELS[kind][on ? 1 : 0]}</button>
      <p role="status">{problem}</p>
    </div>
  );
}
