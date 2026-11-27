"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { placeOrder, type CheckoutState } from "../app/actions.ts";
import { useCart } from "./CartContext";

const naira = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 });
const initial: CheckoutState = {};

// `defaults` comes from the server when a retail customer is signed in. Only plain
// delivery details are passed, never anything about the session itself.
export interface CheckoutDefaults { fullName: string; phone: string; deliveryAddress: string }

export function CheckoutForm({ defaults }: { defaults?: CheckoutDefaults }) {
  const { lines, totalNgn, clear } = useCart();
  const router = useRouter();
  const [state, formAction, pending] = useActionState(placeOrder, initial);

  // Once the server has accepted the order, empty the bag and go to the confirmation.
  useEffect(() => {
    if (state.orderCode) {
      clear();
      router.push(`/orders/${state.orderCode}`);
    }
  }, [state.orderCode, clear, router]);

  if (lines.length === 0 && !state.orderCode) {
    return (
      <p style={{ color: "var(--ink-soft)" }}>
        Your bag is empty. <a href="/#pieces">Pick a piece to get started.</a>
      </p>
    );
  }

  const field = (name: string, label: string, props: Record<string, string | undefined> = {}) => (
    <label style={{ display: "grid", gap: "0.35rem" }}>
      <span style={{ fontWeight: 600, fontSize: "var(--text-sm)" }}>{label}</span>
      <input
        name={name}
        required
        aria-invalid={Boolean(state.errors?.[name as keyof typeof state.errors])}
        aria-describedby={state.errors?.[name as keyof typeof state.errors] ? `${name}-error` : undefined}
        style={{
          font: "inherit",
          padding: "0.8rem 0.95rem",
          borderRadius: "var(--radius)",
          border: `1px solid ${state.errors?.[name as keyof typeof state.errors] ? "#b42318" : "var(--line)"}`,
          background: "var(--paper)",
          transition: "border-color 200ms var(--ease-out), box-shadow 200ms var(--ease-out)",
        }}
        {...props}
      />
      {state.errors?.[name as keyof typeof state.errors] && (
        <span id={`${name}-error`} role="alert" style={{ color: "#b42318", fontSize: "var(--text-sm)" }}>
          {state.errors[name as keyof typeof state.errors]}
        </span>
      )}
    </label>
  );

  return (
    <form action={formAction} style={{ display: "grid", gap: "1.1rem", maxWidth: "520px" }}>
      {lines.map((l) => (
        <input key={l.id} type="hidden" name="itemId" value={l.id} />
      ))}

      {state.errors?.bag && (
        <p role="alert" style={{ color: "#b42318", padding: "0.8rem 1rem", background: "#fdecea", borderRadius: "var(--radius)" }}>
          {state.errors.bag}
        </p>
      )}

      {field("fullName", "Full name", { autoComplete: "name", defaultValue: defaults?.fullName })}
      {field("phone", "Phone number", { type: "tel", autoComplete: "tel", placeholder: "0801 234 5678", defaultValue: defaults?.phone })}

      <label style={{ display: "grid", gap: "0.35rem" }}>
        <span style={{ fontWeight: 600, fontSize: "var(--text-sm)" }}>Delivery address</span>
        <textarea
          name="deliveryAddress"
          defaultValue={defaults?.deliveryAddress}
          required
          rows={3}
          autoComplete="street-address"
          aria-invalid={Boolean(state.errors?.deliveryAddress)}
          style={{ font: "inherit", padding: "0.8rem 0.95rem", borderRadius: "var(--radius)", border: "1px solid var(--line)", background: "var(--paper)" }}
        />
        {state.errors?.deliveryAddress && (
          <span role="alert" style={{ color: "#b42318", fontSize: "var(--text-sm)" }}>
            {state.errors.deliveryAddress}
          </span>
        )}
      </label>

      <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 600, borderTop: "1px solid var(--line)", paddingTop: "1rem" }}>
        <span>Total</span>
        <span style={{ fontVariantNumeric: "tabular-nums" }}>{naira.format(totalNgn)}</span>
      </div>

      <button className="btn" type="submit" disabled={pending} style={{ opacity: pending ? 0.7 : 1 }}>
        {pending ? "Placing order" : "Place order"}
      </button>
    </form>
  );
}
