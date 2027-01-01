"use client";
import { useState } from "react";

/** Sends a link on this site to someone. `path` is made absolute where the page is open. */
export function ShareLink({ path, message, label }: { path: string; message: string; label: string }) {
  const [copied, setCopied] = useState("");
  const url = () => `${window.location.origin}${path}`;
  return (
    <span className="steps">
      <button type="button" onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`${message} ${url()}`)}`, "_blank", "noopener")}>{label}</button>
      <button type="button" className="quiet" onClick={() => navigator.clipboard.writeText(url()).then(() => setCopied("Copied."), () => setCopied(url()))}>Copy link</button>
      <span role="status">{copied}</span>
    </span>
  );
}
