import type { Metadata } from "next";
import { connection } from "next/server";
import { ActionForm } from "@/components/action-form";
import { usingSampleData } from "@/lib/data";
import { logIn } from "../actions";

export const metadata: Metadata = { title: "Staff sign in", robots: { index: false } };

export default async function Login() {
  await connection();
  return (
    <div className="article">
      <h1>Staff sign in</h1>
      {usingSampleData() ? <p className="empty">The staff area opens once a database is connected. The README has the steps.</p> : (
        <ActionForm action={logIn} submit="Sign in" className="stack">
          <label>Email<input type="email" name="email" autoComplete="username" required /></label>
          <label>Password<input type="password" name="password" autoComplete="current-password" required /></label>
        </ActionForm>
      )}
    </div>
  );
}
