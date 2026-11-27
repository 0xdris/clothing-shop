"use client";

import { useActionState } from "react";
import { signUpWholesaler, type FormState } from "../actions.ts";

const initial: FormState = {};

export default function WholesaleSignup() {
  const [state, action, pending] = useActionState(signUpWholesaler, initial);
  const err = (k: string) => state.fieldErrors?.[k];

  const input = (name: string, label: string, props: Record<string, string | number> = {}) => (
    <label className="field">
      <span>{label}</span>
      <input className="field-input" name={name} required aria-invalid={Boolean(err(name))} {...props} />
      {err(name) && <small role="alert" style={{ color: "#b42318" }}>{err(name)}</small>}
    </label>
  );

  return (
    <main className="container" style={{ paddingBlock: "3rem 5rem", maxWidth: "560px" }}>
      <h1 style={{ fontSize: "var(--text-xl)" }}>Apply for a wholesale account</h1>
      <p style={{ color: "var(--ink-soft)", margin: "0.6rem 0 2rem" }}>We check each application before opening wholesale prices.</p>
      <form action={action} style={{ display: "grid", gap: "1rem" }}>
        {input("shopName", "Shop or business name")}
        {input("fullName", "Your full name", { autoComplete: "name" })}
        {input("phone", "Phone number", { type: "tel", autoComplete: "tel" })}
        {input("email", "Email", { type: "email", autoComplete: "email" })}
        {input("location", "City or area you sell from")}
        {input("password", "Choose a password (at least 10 characters)", { type: "password", minLength: 10, autoComplete: "new-password" })}
        {state.error && <p role="alert" className="error">{state.error}</p>}
        <button className="btn" type="submit" disabled={pending}>{pending ? "Sending" : "Send application"}</button>
      </form>
    </main>
  );
}
