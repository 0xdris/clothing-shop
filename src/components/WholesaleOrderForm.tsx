"use client";

import { useActionState, useState } from "react";
import { placeWholesaleOrder, type FormState } from "../app/wholesale/actions.ts";

const naira = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 });
const MIN = 12;

interface B { id: string; name: string; pieces: number; pricePerBundleNgn: number; inStock: boolean; description: string }

export function WholesaleOrderForm({ bundles }: { bundles: B[] }) {
  const [qty, setQty] = useState<Record<string, number>>({});
  const [state, action, pending] = useActionState(placeWholesaleOrder, {} as FormState & { orderCode?: string });

  const pieces = bundles.reduce((sum, b) => sum + (qty[b.id] ?? 0) * b.pieces, 0);
  const total = bundles.reduce((sum, b) => sum + (qty[b.id] ?? 0) * b.pricePerBundleNgn, 0);
  const remaining = Math.max(0, MIN - pieces);
  const set = (id: string, n: number) => setQty((q) => ({ ...q, [id]: Math.max(0, n) }));

  if (bundles.length === 0) {
    return (
      <div className="empty-state">
        <p>No bundles are listed right now. New stock goes up here first, so check back soon.</p>
        <a href="/#pieces" className="btn">See the retail pieces</a>
      </div>
    );
  }

  return (
    <form action={action} className="wholesale-order">
      <ul className="bundle-list">
        {bundles.map((b) => (
          <li key={b.id} className={`bundle-row${b.inStock ? "" : " bundle-row--out"}`}>
            <div className="bundle-row__info">
              <strong className="bundle-row__name">{b.name}</strong>
              <p className="bundle-row__meta">
                {b.pieces} pieces, {naira.format(b.pricePerBundleNgn)} a bundle
              </p>
              {!b.inStock && <span className="pill">Out of stock</span>}
              {b.description && <p className="bundle__desc">{b.description}</p>}
            </div>
            <div className="stepper" role="group" aria-label={`Quantity of ${b.name}`}>
              <button type="button" className="stepper__button" onClick={() => set(b.id, (qty[b.id] ?? 0) - 1)} disabled={!b.inStock || !qty[b.id]} aria-label={`Fewer ${b.name}`}>−</button>
              <output aria-live="polite" className="stepper__value">{qty[b.id] ?? 0}</output>
              <button type="button" className="stepper__button" onClick={() => set(b.id, (qty[b.id] ?? 0) + 1)} disabled={!b.inStock} aria-label={`More ${b.name}`}>+</button>
              <input type="hidden" name={`qty_${b.id}`} value={qty[b.id] ?? 0} />
            </div>
          </li>
        ))}
      </ul>

      <aside className="wholesale-summary" aria-label="Order total">
        <div className="wholesale-summary__row">
          <span>Pieces</span>
          <strong className="tabular">{pieces}</strong>
        </div>
        <p className={`wholesale-summary__min${remaining > 0 ? "" : " is-met"}`} aria-live="polite">
          {remaining > 0 ? `Add ${remaining} more pieces to reach the minimum of ${MIN}.` : "Minimum met."}
        </p>
        <div className="wholesale-summary__row wholesale-summary__total">
          <span>Total</span>
          <span className="wholesale-summary__amount">{naira.format(total)}</span>
        </div>

        <label className="field">
          <span>Delivery address</span>
          <textarea className="field-input" name="deliveryAddress" rows={3} required />
        </label>

        {state.error && <p role="alert" className="error" style={{ margin: 0 }}>{state.error}</p>}
        <button className="btn btn--lg btn--block" type="submit" disabled={pending || remaining > 0}>{pending ? "Placing order" : "Place wholesale order"}</button>
      </aside>
    </form>
  );
}
