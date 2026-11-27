"use client";

import { useState } from "react";
import { archivePiece, markPieceSoldAction, restorePieceAction, undoSaleAction } from "../../app/admin/products/actions.ts";
import type { Item } from "../../lib/types.ts";
import { PieceDialog } from "./PieceDialog.tsx";
import { PieceArt } from "../Art.tsx";

const naira = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 });

// What the admin sees about the outside sale behind a sold piece. Worked out on the server,
// which also re-checks the undo rules when the button is pressed.
export interface OutsideSaleView {
  saleId: string;
  priceNgn: number;
  orderCode?: string;
  recordedBy: string;
  soldAt: string;
  canUndo: boolean;
  undoBlockedReason?: string;
}

export function ProductManager({ items, canEdit, outsideSales = {} }: { items: Item[]; canEdit: boolean; outsideSales?: Record<string, OutsideSaleView> }) {
  const [editing, setEditing] = useState<Item | null>(null);
  const [open, setOpen] = useState(false);

  const openNew = () => { setEditing(null); setOpen(true); };
  const openEdit = (item: Item) => { setEditing(item); setOpen(true); };

  return (
    <>
      {canEdit && (
        <button className="btn" onClick={openNew}>Add a piece</button>
      )}

      <ul className="admin-grid">
        {items.map((item) => (
          <li key={item.id} className={`admin-card admin-card--${item.status}`}>
            <div className="admin-card__media">
              <PieceArt src={item.imageUrls[0]} name={item.name} colour={item.colour} size={item.size} />
              <span className="pill">{item.status}</span>
            </div>
            <div className="admin-card__body">
              <strong>{item.name}</strong>
              <span style={{ color: "var(--ink-soft)", fontSize: "var(--text-sm)" }}>
                {item.colour} · {item.size} · {naira.format(item.singlePriceNgn)}
              </span>
              {item.status === "sold" && !outsideSales[item.id] && item.soldInOrderCode && (
                <span style={{ fontSize: "var(--text-sm)" }}>Sold in {item.soldInOrderCode}</span>
              )}
              {item.status === "sold" && outsideSales[item.id] && (
                <span style={{ fontSize: "var(--text-sm)" }}>
                  Sold outside the app{outsideSales[item.id].orderCode ? ` in ${outsideSales[item.id].orderCode}` : ""} for {naira.format(outsideSales[item.id].priceNgn)}, recorded by {outsideSales[item.id].recordedBy}
                </span>
              )}
              {canEdit && (
                <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.5rem", flexWrap: "wrap" }}>
                  <button className="btn btn--ghost" onClick={() => openEdit(item)}>
                    Edit<span className="visually-hidden"> {item.name}</span>
                  </button>
                  {item.status === "available" && (
                    <form action={archivePiece.bind(null, item.id)}>
                      <button className="btn btn--ghost" type="submit">Take off shop</button>
                    </form>
                  )}
                  {item.status === "archived" && (
                    <form action={restorePieceAction.bind(null, item.id)}>
                      <button className="btn btn--ghost" type="submit">Put back on shop</button>
                    </form>
                  )}
                  {item.status === "sold" && outsideSales[item.id]?.canUndo && (
                    <form action={undoSaleAction.bind(null, outsideSales[item.id].saleId)}>
                      <button className="btn btn--ghost" type="submit">Undo sale<span className="visually-hidden"> of {item.name}</span></button>
                    </form>
                  )}
                </div>
              )}
              {canEdit && item.status === "sold" && outsideSales[item.id] && !outsideSales[item.id].canUndo && (
                <small className="field-hint">{outsideSales[item.id].undoBlockedReason}</small>
              )}
              {canEdit && item.status === "available" && (
                <details className="admin-edit">
                  <summary>Mark as sold<span className="visually-hidden"> {item.name}</span></summary>
                  {/* For sales made outside the app. The server runs the same checks as a confirmed payment. */}
                  <form action={markPieceSoldAction.bind(null, item.id)} className="admin-edit__form">
                    <label className="field">
                      <span>Price received (₦)</span>
                      <input className="field-input" name="priceNgn" type="number" min={1} step={1} required defaultValue={item.singlePriceNgn} aria-describedby={`price-hint-${item.id}`} />
                      <small id={`price-hint-${item.id}`} className="field-hint">What you were actually paid. This goes in the monthly file.</small>
                    </label>
                    <label className="field">
                      <span>Order code (optional)</span>
                      <input className="field-input" name="orderCode" minLength={3} maxLength={40} aria-describedby={`sold-hint-${item.id}`} />
                      <small id={`sold-hint-${item.id}`} className="field-hint">Your own reference for this sale, for example IG-0412.</small>
                    </label>
                    <button className="btn" type="submit">Mark as sold</button>
                  </form>
                </details>
              )}
            </div>
          </li>
        ))}
      </ul>

      {/* Keyed by piece so every field, including Trending, starts from that piece's saved values. */}
      {canEdit && <PieceDialog key={editing?.id ?? "new"} piece={editing} open={open} onClose={() => setOpen(false)} />}
    </>
  );
}
