"use client";
import { startTransition, useActionState, useEffect, useRef } from "react";
import type { Result } from "@/app/admin/actions";

type Props = {
  action: (previous: Result, form: FormData) => Promise<Result>;
  submit: string;
  /** Ask this before sending. */
  confirm?: string;
  quiet?: boolean;
  /** Leave the fields as they are after saving. */
  keep?: boolean;
  className?: string;
  children?: React.ReactNode;
};

/** A form that shows what its server action returned. Clears once saved, keeps input on error. */
export function ActionForm({ action, submit, confirm, quiet, keep, className = "", children }: Props) {
  const [result, run, pending] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (result?.done && !keep) ref.current?.reset();
  }, [result, keep]);
  return (
    <form
      ref={ref}
      className={`action ${className}`}
      onSubmit={(e) => {
        e.preventDefault();
        if (confirm && !window.confirm(confirm)) return;
        const data = new FormData(e.currentTarget);
        // Submitting by hand avoids React resetting the fields when the action reports an error.
        startTransition(() => run(data));
      }}
    >
      {children}
      <button type="submit" className={quiet ? "quiet" : undefined} disabled={pending}>{pending ? "Saving…" : submit}</button>
      <p role="status" className={result?.error ? "bad" : "good"}>{result?.error ?? result?.done}</p>
    </form>
  );
}
