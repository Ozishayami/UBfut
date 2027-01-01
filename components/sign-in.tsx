"use client";
import { useState } from "react";
import { askCode, enterCode } from "@/app/squad-actions";
import { ActionForm } from "./action-form";

/** Email first, then the code sent to it. */
export function SignIn() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  return (
    <>
      <ActionForm
        action={async (previous, form) => {
          const result = await askCode(previous, form);
          if (result?.done) setSent(true);
          return result;
        }}
        submit={sent ? "Send another code" : "Send me a code"} quiet={sent} className="stack" keep
      >
        <label>Email<input type="email" name="email" autoComplete="email" required maxLength={200} value={email} onChange={(e) => { setEmail(e.target.value); setSent(false); }} /></label>
      </ActionForm>
      {sent && (
        <ActionForm action={enterCode} submit="Continue" className="stack" keep>
          <input type="hidden" name="email" value={email} />
          <label>6-digit code<input name="code" inputMode="numeric" autoComplete="one-time-code" required maxLength={7} /></label>
        </ActionForm>
      )}
    </>
  );
}
