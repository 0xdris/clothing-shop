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

  return (
    <form action={action} style={{ display: "grid", gap: "1.4rem" }}>
      <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: "0.7rem" }}>
        {bundles.map((b) => (
          <li key={b.id} className="panel" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem", flexWrap: "wrap", opacity: b.inStock ? 1 : 0.55, transition: "opacity 260ms var(--ease-out)" }}>
            <div style={{ flex: "1 1 260px" }}>
              <strong>{b.name}</strong>
              <p style={{ color: "var(--ink-soft)", fontSize: "var(--text-sm)" }}>
                {b.pieces} pieces · {naira.format(b.pricePerBundleNgn)} a bundle {b.inStock ? "" : "· out of stock"}
              </p>
              {b.description && <p className="bundle__desc">{b.description}</p>}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }} role="group" aria-label={`Quantity of ${b.name}`}>
              <button type="button" className="btn btn--ghost" onClick={() => set(b.id, (qty[b.id] ?? 0) - 1)} disabled={!b.inStock || !qty[b.id]} aria-label={`Fewer ${b.name}`}>−</button>
              <output aria-live="polite" style={{ minWidth: "2ch", textAlign: "center", fontVariantNumeric: "tabular-nums" }}>{qty[b.id] ?? 0}</output>
              <button type="button" className="btn btn--ghost" onClick={() => set(b.id, (qty[b.id] ?? 0) + 1)} disabled={!b.inStock} aria-label={`More ${b.name}`}>+</button>
              <input type="hidden" name={`qty_${b.id}`} value={qty[b.id] ?? 0} />
            </div>
          </li>
        ))}
      </ul>

      <div className="panel" style={{ display: "grid", gap: "0.4rem" }}>
        <p>{pieces} pieces in this order</p>
        <p style={{ color: remaining > 0 ? "var(--ink-soft)" : "var(--indigo)", fontWeight: 600 }} aria-live="polite">
          {remaining > 0 ? `Add ${remaining} more pieces to reach the minimum of ${MIN}.` : "Minimum met."}
        </p>
        <p style={{ fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>Total {naira.format(total)}</p>
      </div>

      <label className="field">
        <span>Delivery address</span>
        <textarea className="field-input" name="deliveryAddress" rows={3} required />
      </label>

      {state.error && <p role="alert" className="error">{state.error}</p>}
      <button className="btn" type="submit" disabled={pending || remaining > 0}>{pending ? "Placing order" : "Place wholesale order"}</button>
    </form>
  );
}
