"use client";

import { useActionState } from "react";
import { logInWholesaler, type FormState } from "../actions.ts";

export default function WholesaleLogin() {
  const [state, action, pending] = useActionState(logInWholesaler, {} as FormState);

  return (
    <main className="container" style={{ paddingBlock: "4rem 5rem", maxWidth: "420px" }}>
      <h1 style={{ fontSize: "var(--text-xl)" }}>Wholesale sign in</h1>
      <form action={action} style={{ display: "grid", gap: "1rem", marginTop: "1.6rem" }}>
        <label className="field"><span>Email</span><input className="field-input" name="email" type="email" autoComplete="email" required /></label>
        <label className="field"><span>Password</span><input className="field-input" name="password" type="password" autoComplete="current-password" required /></label>
        {state.error && <p role="alert" className="error">{state.error}</p>}
        <button className="btn" type="submit" disabled={pending}>{pending ? "Signing in" : "Sign in"}</button>
      </form>
    </main>
  );
}
