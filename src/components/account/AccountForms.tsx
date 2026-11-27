"use client";

import { useActionState, useEffect, useState, type InputHTMLAttributes } from "react";
import { logInRetail, saveDetailsFromOrder, signUpRetail, type AccountFormState } from "../../app/account/actions.ts";

const initial: AccountFormState = {};

function Field({ name, label, error, hint, ...props }: { name: string; label: string; error?: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const describedBy = [error ? `${name}-error` : "", hint ? `${name}-hint` : ""].filter(Boolean).join(" ") || undefined;
  return (
    <label className="field">
      <span>{label}</span>
      <input className="field-input" name={name} aria-invalid={Boolean(error)} aria-describedby={describedBy} {...props} />
      {hint && <small id={`${name}-hint`} className="field-hint">{hint}</small>}
      {error && <small id={`${name}-error`} role="alert" className="field-error">{error}</small>}
    </label>
  );
}

export function RetailLoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(logInRetail, initial);
  return (
    <form action={action} className="account-form">
      {next && <input type="hidden" name="next" value={next} />}
      <Field name="identifier" label="Email or phone number" autoComplete="username" required />
      <Field name="password" label="Password" type="password" autoComplete="current-password" required />
      {state.error && <p role="alert" className="error">{state.error}</p>}
      <button className="btn" type="submit" disabled={pending}>{pending ? "Signing in" : "Sign in"}</button>
    </form>
  );
}

export function RetailSignupForm() {
  const [state, action, pending] = useActionState(signUpRetail, initial);
  const err = (k: string) => state.fieldErrors?.[k];
  return (
    <form action={action} className="account-form">
      <Field name="name" label="Your name" autoComplete="name" required error={err("name")} />
      <Field name="phone" label="Phone number" type="tel" autoComplete="tel" placeholder="0801 234 5678" required error={err("phone")} />
      <Field name="email" label="Email (optional)" type="email" autoComplete="email" error={err("email")} hint="Lets you sign in with your email as well as your phone." />
      <label className="field">
        <span>Delivery address</span>
        <textarea className="field-input" name="defaultAddress" rows={3} autoComplete="street-address" required aria-invalid={Boolean(err("defaultAddress"))} aria-describedby={err("defaultAddress") ? "defaultAddress-error" : undefined} />
        {err("defaultAddress") && <small id="defaultAddress-error" role="alert" className="field-error">{err("defaultAddress")}</small>}
      </label>
      <Field name="password" label="Choose a password" type="password" autoComplete="new-password" minLength={10} required error={err("password")} hint="At least 10 characters." />
      {state.error && <p role="alert" className="error">{state.error}</p>}
      <button className="btn" type="submit" disabled={pending}>{pending ? "Creating your account" : "Create account"}</button>
    </form>
  );
}

// The optional card on the order confirmation page. "No thanks" hides it for this order
// in this tab; nothing is saved unless the customer creates the account.
export function SaveDetailsCard({ code }: { code: string }) {
  const [state, action, pending] = useActionState(saveDetailsFromOrder.bind(null, code), initial);
  const [dismissed, setDismissed] = useState(false);
  const storageKey = `save-details-dismissed:${code}`;

  useEffect(() => {
    try {
      if (sessionStorage.getItem(storageKey) === "1") setDismissed(true);
    } catch {
      // Storage can be blocked; the card then simply shows.
    }
  }, [storageKey]);

  if (dismissed) return null;

  const dismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(storageKey, "1");
    } catch {
      // Ignore: dismissing still works for this view.
    }
  };

  return (
    <section className="panel save-card reveal" style={{ ["--delay" as string]: "320ms" }} aria-labelledby="save-card-title">
      <h2 id="save-card-title">Save your details for next time?</h2>
      <p>
        Add a password and we&apos;ll keep the name, phone number and address from this order, so checkout fills in for you.
        This order will show on your account. An account is optional.
      </p>
      <form action={action} className="account-form">
        <Field name="password" label="Password" type="password" autoComplete="new-password" minLength={10} required error={state.fieldErrors?.password} hint="At least 10 characters." />
        <Field name="email" label="Email (optional)" type="email" autoComplete="email" error={state.fieldErrors?.email} hint="Lets you sign in with your email as well as your phone." />
        {state.error && <p role="alert" className="error">{state.error}</p>}
        <div className="save-card__actions">
          <button className="btn" type="submit" disabled={pending}>{pending ? "Creating account" : "Create account"}</button>
          <button className="btn btn--ghost" type="button" onClick={dismiss}>No thanks</button>
        </div>
      </form>
    </section>
  );
}
