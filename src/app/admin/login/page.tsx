"use client";

import { useActionState } from "react";
import { login } from "../actions.ts";

export default function LoginPage() {
  const [state, formAction, pending] = useActionState(login, undefined);

  return (
    <main className="container" style={{ paddingBlock: "5rem", maxWidth: "400px" }}>
      <h1 style={{ fontSize: "var(--text-xl)" }}>Sign in</h1>
      <p style={{ color: "var(--ink-soft)", margin: "0.6rem 0 1.6rem" }}>Enter your admin name and password.</p>
      <form action={formAction} style={{ display: "grid", gap: "1rem" }}>
        <label style={{ display: "grid", gap: "0.35rem" }}>
          <span style={{ fontWeight: 600, fontSize: "var(--text-sm)" }}>Name</span>
          <input className="field-input" name="name" autoComplete="username" required />
        </label>
        <label style={{ display: "grid", gap: "0.35rem" }}>
          <span style={{ fontWeight: 600, fontSize: "var(--text-sm)" }}>Password</span>
          <input className="field-input" name="password" type="password" autoComplete="current-password" required />
        </label>
        {state?.error && <p role="alert" className="error">{state.error}</p>}
        <button className="btn" type="submit" disabled={pending}>{pending ? "Signing in" : "Sign in"}</button>
      </form>
    </main>
  );
}
