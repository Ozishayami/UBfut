"use client";
import { useSyncExternalStore } from "react";
import { BAR, THEME_KEY } from "@/lib/theme-script";

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
const current = () => (document.documentElement.dataset.theme === "light" ? "light" : "dark");

function choose(theme: "light" | "dark") {
  if (theme === "light") document.documentElement.dataset.theme = "light";
  else delete document.documentElement.dataset.theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", BAR[theme]);
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage is blocked; the choice lasts until the page is closed.
  }
  for (const listener of listeners) listener();
}

export function ThemeChoice() {
  const theme = useSyncExternalStore(subscribe, current, () => null);
  return (
    <fieldset className="themes">
      <legend>Theme</legend>
      {(["dark", "light"] as const).map((t) => (
        <label key={t}>
          <input type="radio" name="theme" value={t} checked={theme === t} onChange={() => choose(t)} />
          <span className={`swatch ${t}`} aria-hidden="true"><i /><i /><i /></span>
          {t === "dark" ? "Dark" : "Light"}
        </label>
      ))}
    </fieldset>
  );
}
