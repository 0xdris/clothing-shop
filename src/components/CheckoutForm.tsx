"use client";

import { useActionState, useEffect, type InputHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { useRouter } from "next/navigation";
import { placeOrder, type CheckoutState } from "../app/actions.ts";
import { useCart } from "./CartContext";
import { PieceArt } from "./Art.tsx";

const naira = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 });
const initial: CheckoutState = {};

// `defaults` comes from the server when a retail customer is signed in. Only plain
// delivery details are passed, never anything about the session itself.
export interface CheckoutDefaults { fullName: string; phone: string; deliveryAddress: string }

type FieldName = "fullName" | "phone" | "deliveryAddress";

// A labelled field with its error directly below it, tied together for screen readers.
function CheckoutField({ name, label, error, multiline, ...props }: {
  name: FieldName;
  label: string;
  error?: string;
  multiline?: boolean;
} & InputHTMLAttributes<HTMLInputElement> & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const shared = {
    name,
    required: true,
    className: "field-input",
    "aria-invalid": Boolean(error),
    "aria-describedby": error ? `${name}-error` : undefined,
  };
  return (
    <label className="field">
      <span>{label}</span>
      {multiline ? (
        <textarea {...shared} {...(props as TextareaHTMLAttributes<HTMLTextAreaElement>)} />
      ) : (
        <input {...shared} {...(props as InputHTMLAttributes<HTMLInputElement>)} />
      )}
      {error && (
        <small id={`${name}-error`} role="alert" className="field-error">
          {error}
        </small>
      )}
    </label>
  );
}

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
      <div className="empty-state">
        <p>Your bag is empty. Pick a piece and come back here to check out.</p>
        <a href="/#pieces" className="btn">See the pieces</a>
      </div>
    );
  }

  const err = (k: FieldName) => state.errors?.[k];

  return (
    <div className="checkout">
      {/* First in the page, so it sits above the form on phones; beside it on desktop. */}
      <aside className="checkout__summary" aria-labelledby="summary-title">
        <h2 id="summary-title" className="checkout__summary-title">Your order</h2>
        <ul className="checkout__lines">
          {lines.map((l) => (
            <li key={l.id}>
              <span className="checkout__thumb" aria-hidden="true">
                <PieceArt src={l.imageUrl} name={l.name} colour={l.colour ?? ""} alt="" />
              </span>
              <span className="checkout__line-name">{l.name}</span>
              <span className="checkout__line-price">{naira.format(l.priceNgn)}</span>
            </li>
          ))}
        </ul>
        <div className="checkout__total">
          <span>Total</span>
          <span className="checkout__total-amount">{naira.format(totalNgn)}</span>
        </div>
      </aside>

      <form action={formAction} className="checkout__form">
        {lines.map((l) => (
          <input key={l.id} type="hidden" name="itemId" value={l.id} />
        ))}

        {state.errors?.bag && (
          <p role="alert" className="error" style={{ margin: 0 }}>
            {state.errors.bag}
          </p>
        )}

        <fieldset className="checkout__group">
          <legend>Your details</legend>
          <CheckoutField name="fullName" label="Full name" autoComplete="name" defaultValue={defaults?.fullName} error={err("fullName")} />
          <CheckoutField name="phone" label="Phone number" type="tel" autoComplete="tel" placeholder="0801 234 5678" defaultValue={defaults?.phone} error={err("phone")} />
        </fieldset>

        <fieldset className="checkout__group">
          <legend>Delivery</legend>
          <CheckoutField
            name="deliveryAddress"
            label="Delivery address"
            multiline
            rows={3}
            autoComplete="street-address"
            defaultValue={defaults?.deliveryAddress}
            error={err("deliveryAddress")}
          />
        </fieldset>

        <button className="btn btn--lg btn--block" type="submit" disabled={pending} aria-busy={pending}>
          {pending ? "Placing order" : "Place order"}
        </button>
        <p className="checkout__note">Next you&apos;ll see the bank details and your delivery day.</p>
      </form>
    </div>
  );
}
