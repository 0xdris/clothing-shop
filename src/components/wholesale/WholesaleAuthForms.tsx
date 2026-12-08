"use client";

import { useActionState } from "react";
import { logInWholesaler, signUpWholesaler, type FormState } from "../../app/wholesale/actions.ts";

const initial: FormState = {};

export function WholesaleLoginForm() {
  const [state, action, pending] = useActionState(logInWholesaler, initial);

  return (
    <form action={action} className="account-form">
      <label className="field"><span>Email</span><input className="field-input" name="email" type="email" autoComplete="email" required /></label>
      <label className="field"><span>Password</span><input className="field-input" name="password" type="password" autoComplete="current-password" required /></label>
      {state.error && <p role="alert" className="error">{state.error}</p>}
      <button className="btn btn--lg btn--block" type="submit" disabled={pending}>{pending ? "Signing in" : "Sign in"}</button>
    </form>
  );
}

export function WholesaleSignupForm() {
  const [state, action, pending] = useActionState(signUpWholesaler, initial);
  const err = (k: string) => state.fieldErrors?.[k];

  const input = (name: string, label: string, props: Record<string, string | number> = {}) => (
    <label className="field">
      <span>{label}</span>
      <input
        className="field-input"
        name={name}
        required
        aria-invalid={Boolean(err(name))}
        aria-describedby={err(name) ? `${name}-error` : undefined}
        {...props}
      />
      {err(name) && <small id={`${name}-error`} role="alert" className="field-error">{err(name)}</small>}
    </label>
  );

  return (
    <form action={action} className="account-form">
      {input("shopName", "Shop or business name")}
      {input("fullName", "Your full name", { autoComplete: "name" })}
      {input("phone", "Phone number", { type: "tel", autoComplete: "tel" })}
      {input("email", "Email", { type: "email", autoComplete: "email" })}
      {input("location", "City or area you sell from")}
      {input("password", "Choose a password (at least 10 characters)", { type: "password", minLength: 10, autoComplete: "new-password" })}
      {state.error && <p role="alert" className="error">{state.error}</p>}
      <button className="btn btn--lg btn--block" type="submit" disabled={pending}>{pending ? "Sending" : "Send application"}</button>
    </form>
  );
}
